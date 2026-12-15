// SPDX-License-Identifier: AGPL-3.0-only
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
export class Server {
  user:string|null=null
  managed=false
  private offset=0
  now() {return Date.now()+this.offset}
  get guest() { return this.user?.startsWith('Guest-') && this.user.length===18 }
  private async request<T>(path:string,body?:object):Promise<T> {
    const headers:Record<string,string>={Accept:'application/json','X-OpenDynasty-Map':MAP_VERSION}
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
    return data
  }
  async identify(action:'session'|'guest'|'login'|'register'|'logout',account?:object) {
    const data=await this.request<{user:string|null,managed?:boolean}>(action,action==='session'?undefined:account??{})
    this.user=data.user
    this.managed=!!data.managed
  }
  async list() {
    return this.user ? (await this.request<{rooms:RoomSummary[]}>('rooms')).rooms : []
  }
  async create(civ:string,bots:number,mapSeed?:number,difficulty:Difficulty='normal',clockMinutes=0) {
    if(!this.user) await this.identify('guest')
    return this.request<Room>('rooms',{civ,bots,mapSeed,difficulty,clockMinutes})
  }
  async join(civ:string,code:string) {
    if(!this.user) await this.identify('guest')
    return this.request<Room>('rooms/join',{civ,code})
  }
  async saves() {
    return this.user && !this.managed ? (await this.request<{saves:Checkpoint[]}>('checkpoints')).saves : []
  }
  save({code,revision}:Room,name:string) {return this.request('checkpoints',{code,revision,name})}
  restore(id:number) {return this.request<Room>('checkpoints/restore',{id})}
  remove(id:number) {return this.request('checkpoints/delete',{id})}
  read(code:string) {return this.request<Room>('rooms/'+code)}
  poll(room:Room) {
    return this.request<Room|{unchanged:true}>('rooms/'+room.code+'?since='+room.revision)
  }
  start({code,revision}:Room,frontier=false) {
    return this.request<Room>('rooms/start',{code,revision,...(frontier?{frontier}: {})})
  }
  change({code,revision}:Room,command:Command) {
    return this.request<Room>('rooms/command',{code,revision,command})
  }
  clock({code,revision}:Room,pause:boolean) {
    return this.request<Room>('rooms/clock',{code,revision,pause})
  }
  leave({code,revision}:Room) {return this.request('rooms/leave',{code,revision})}
}
