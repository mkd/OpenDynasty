// SPDX-License-Identifier: AGPL-3.0-only
import { unpack } from './transfer.ts'
import { MAP_VERSION } from './geography.ts'
import type { Command, Difficulty, Room, RoomSummary } from './types.ts'

export type Checkpoint={frontier?:true,difficulty?:Difficulty,mapSeed?:number,id:number,name:string,civ:string,turn:number,saved:number}

export class Failure extends Error {
  status:number
  constructor(message:string,status:number) {
    super(message)
    this.status=status
  }
}
type Pending = {code:string,revision:number,requestId:string,command:Command}

export class Server {
  user:string|null=null
  managed=false
  guestExpiresAt?:number
  guestEnded=false
  registrationOpen=true
  private offset=0
  now() {return Date.now()+this.offset}
  get guest() { return this.user?.startsWith('Guest-') && this.user.length===18 }
  private async request<T>(path:string,body?:object,base?:Room):Promise<T> {
    const headers:Record<string,string>={Accept:'application/json','X-OpenDynasty-Map':MAP_VERSION}
    if(this.user) headers['X-OpenDynasty-View']=base?.viewToken??'full'
    if(this.user) headers['X-OpenDynasty-User']=this.user
    if(body) headers['Content-Type']='application/json'
    const result=await fetch('./api/'+path,{
      method:body?'POST':'GET',headers,body:JSON.stringify(body),credentials:'same-origin',mode:'same-origin',
      cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)
    })
    const time=Date.parse(result.headers.get('date')??'')
    if(Number.isFinite(time)) this.offset=time-Date.now()
    if(!result.headers.get('Content-Type')?.includes('application/json'))
      throw new Failure('Start the OpenDynasty game server to connect.',503)
    const data=await result.json()
    if(!result.ok) throw new Failure(data.error||'Server unavailable',result.status)
    if(data.viewToken) {
      const room=unpack(data,base)
      if(room) return room as T
      if(!base || data.code!==base.code) throw new Failure('Invalid world update. Reload this game.',503)
      const snapshot=await this.read(base.code)
      return {...snapshot,...(data.ack?{ack:data.ack}:{})} as T
    }
    return data
  }
  async identify(action:'session'|'guest'|'login'|'register'|'logout',account?:object) {
    const data=await this.request<{user:string|null,managed?:boolean,guestExpiresAt?:number,registrationOpen?:boolean}>(action,action==='session'?undefined:account??{})
    this.user=data.user
    this.managed=!!data.managed
    this.guestExpiresAt=data.guestExpiresAt
    if(action==='session'||action==='guest') this.registrationOpen=!this.managed&&data.registrationOpen!==false
    this.guestEnded=false
    // Save only a timestamp, never a username, cookie or world identifier.
    try {
      const key='opendynasty:guest-expiry:'+location.pathname
      this.guestEnded=action==='session'&&!data.user&&!data.managed&&!!localStorage.getItem(key)
      if(this.guestExpiresAt) localStorage.setItem(key,String(this.guestExpiresAt))
      else localStorage.removeItem(key)
    } catch { /* private browsing can disable local storage */ }
  }
  async list() {
    return this.user ? (await this.request<{rooms:RoomSummary[]}>('rooms')).rooms : []
  }
  async create(civ:string,bots:number,mapSeed?:number,difficulty:Difficulty='normal',clockMinutes=0,displayName='') {
    if(!this.user) await this.identify('guest')
    return this.request<Room>('rooms',{civ,bots,mapSeed,difficulty,clockMinutes,displayName})
  }
  async join(civ:string,code:string,displayName='') {
    if(!this.user) await this.identify('guest')
    return this.request<Room>('rooms/join',{civ,code,displayName})
  }
  renamePlayer({code,revision}:Room,displayName:string) {
    return this.request<Room>('rooms/name',{code,revision,displayName})
  }
  async saves() {
    return this.user && !this.managed ? (await this.request<{saves:Checkpoint[]}>('checkpoints')).saves : []
  }
  save({code,revision}:Room,name:string) {return this.request('checkpoints',{code,revision,name})}
  title({code,revision}:Room,title:string) {return this.request<Room>('rooms/title',{code,revision,title})}
  restore(id:number) {return this.request<Room>('checkpoints/restore',{id})}
  remove(id:number) {return this.request('checkpoints/delete',{id})}
  read(code:string) {return this.request<Room>('rooms/'+code)}
  poll(room:Room) {
    return this.request<Room|{unchanged:true}>('rooms/'+room.code+'?since='+room.revision,undefined,room)
  }
  start({code,revision}:Room,frontier=false) {
    return this.request<Room>('rooms/start',{code,revision,...(frontier?{frontier}: {})})
  }
  private readonly pendingOrders=new Map<string,Pending>()
  private key(code:string) {return 'opendynasty:pending:'+this.user+':'+code}
  pending(room:Room): Pending|undefined {
    const key=this.key(room.code)
    if(this.pendingOrders.has(key)) return this.pendingOrders.get(key)
    try {
      const entry=JSON.parse(sessionStorage.getItem(key)??'null')
      if(entry?.code===room.code && typeof entry.command?.type==='string' && /^[a-f0-9]{32}$/.test(entry.requestId))
        return entry as Pending
    } catch { /* storage disabled */ }
  }
  private async submit(order:Pending,base:Room) {
    const key=this.key(order.code)
    this.pendingOrders.set(key,order)
    try {sessionStorage.setItem(key,JSON.stringify(order))} catch { /* memory only */ }
    const clear=()=>{
      this.pendingOrders.delete(key)
      try {sessionStorage.removeItem(key)} catch { /* memory only */ }
    }
    try {
      const next=await this.request<Room&{ack?:{id:string,revision:number}}>('rooms/command',order,base)
      if(next.ack?.id!==order.requestId || next.ack.revision!==order.revision+1 || next.revision<next.ack.revision)
        throw new Failure('Confirmation unavailable. Check this order again.',503)
      clear()
      return next
    } catch(error) {
      // Only a definitive rejection can clear a pending request.
      if(error instanceof Failure && error.status<500 && ![408,429].includes(error.status)) clear()
      throw error
    }
  }
  change(room:Room,command:Command) {
    if(this.pending(room)) throw new Failure('Check your previous order first.',425)
    const requestId=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
    return this.submit({code:room.code, revision:room.revision, requestId, command},room)
  }
  retry(room:Room) {
    const order=this.pending(room)
    if(!order) throw new Failure('No order awaits confirmation.',400)
    return this.submit(order,room)
  }
  clock({code,revision}:Room,pause:boolean) {
    return this.request<Room>('rooms/clock',{code,revision,pause})
  }
  leave({code,revision}:Room) {return this.request('rooms/leave',{code,revision})}
}
