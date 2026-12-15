// SPDX-License-Identifier: AGPL-3.0-only
// A single-use, loopback-only exhibit. The ordinary server never imports this file.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join,resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { createHost } from '../../server/app.mjs'
import { openStore } from '../../server/store.mjs'
import { openRooms } from '../../server/rooms.mjs'
import { restore } from '../../src/game/engine.ts'

export function exhibit(dist) {
  const snapshot=JSON.parse(readFileSync(new URL('ulvila.json',import.meta.url),'utf8'))
  const scratch=mkdtempSync(join(tmpdir(),'opendynasty-mars-'))
  const cleanup=()=>rmSync(scratch,{recursive:true,force:true})
  const database=join(scratch,'campaigns.sqlite')
  try {
    const store=openStore(database)
    let code,token
    try {
      const guest=store.guest()
      token=store.issue(guest,'')
      const rooms=openRooms(store.db)
      code=rooms('POST','/api/rooms',guest,{civ:'finland',bots:1,difficulty:'easy'}).code
      store.db.prepare("UPDATE rooms SET game=?, status='active', turn=?, revision=? WHERE code=?")
        .run(JSON.stringify(snapshot),snapshot.turn,snapshot.turn,code)
    } finally {store.close()}
    const server=createHost({dist,database,restore,cookiePath:'/api/',previewMars:true,signup:false,guest:false})
    // Only the first local HTML navigation receives this disposable guest.
    // The URL contains no credentials. All game requests use the regular API.
    server.prependListener('request',(req,res)=>{
      if(token && req.method==='GET' && req.url==='/' && req.headers.host==='127.0.0.1:'+req.socket.localPort) {
        res.setHeader('Set-Cookie','od_preview_mars='+token+'; Path=/api/; HttpOnly; SameSite=Strict')
        token=undefined
      }
    })
    server.once('close',cleanup)
    return {server,code}
  } catch(error) {
    cleanup()
    throw error
  }
}

if(import.meta.main) {
  process.umask(0o077)
  const {server,code}=exhibit(resolve(import.meta.dirname,'../../dist'))
  server.listen(0,'127.0.0.1',()=>{
    const url='http://127.0.0.1:'+server.address().port+'/#'+code
    console.log('Suomi · Turn 260 · 2179 AD\nVisit Ulvila → City panorama, then close the city and choose End turn.')
    console.log('This game is temporary. Press Control-C to stop. Relaunch Visit-Mars.command to start again.\n'+url)
    if(process.env.OD_NO_OPEN!=='1'&&process.platform==='darwin') spawnSync('/usr/bin/open',[url])
  })
  for(const name of ['SIGINT','SIGTERM','SIGHUP']) process.once(name,()=>server.close())
}
