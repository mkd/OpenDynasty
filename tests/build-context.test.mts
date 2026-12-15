// SPDX-License-Identifier: AGPL-3.0-only
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'

const root=new URL('../',import.meta.url)
// The Docker build stage and downloaded source ZIP have no Git checkout.
// Their art.test.mts still verifies every real sheet's format and dimensions.
test('Docker receives committed artwork and never starts with a missing sheet',{
  skip:process.platform==='win32'||!existsSync(new URL('.git',root))
},t=>{
  const dir=mkdtempSync(join(tmpdir(),'OD build '))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const cwd=join(dir,'checkout'),out=join(dir,'context')
  const env={PATH:dir+':'+process.env.PATH,HOME:dir,TMPDIR:dir,OUT:out,GIT_CONFIG_NOSYSTEM:'1'}
  const git=(...args:string[])=>execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.invalid',...args],{cwd,env})
  // Small stand-ins keep the test independent of artwork size and local edits.
  const paths=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean)
  for(const path of paths) {
    const file=join(cwd,path)
    mkdirSync(dirname(file),{recursive:true})
    writeFileSync(file,path)
  }
  copyFileSync(new URL('deploy/build.sh',root),join(cwd,'deploy/build.sh'))
  writeFileSync(join(dir,'docker'),'#!/bin/sh\nset -eu\nmkdir "$OUT"\ntar -xf - -C "$OUT"\n',{mode:0o700})
  git('init','-q')
  git('add','-f','.')
  git('commit','-qm','Fixture')
  const sheet='public/art/nature.webp'
  writeFileSync(join(cwd,sheet),'uncommitted change')
  execFileSync('sh',['deploy/build.sh'],{cwd,env})
  assert.equal(readFileSync(join(out,'.gitattributes'),'utf8'),'.gitattributes')
  for(const path of paths.filter(p=>/^public\/(art|audio)\//.test(p)||p==='docs/audio-sources.py'))
    assert.equal(readFileSync(join(out,path),'utf8'),path)

  rmSync(out,{recursive:true})
  git('rm','--cached',sheet)
  git('commit','-qm','Remove one sheet')
  const result=spawnSync('sh',['deploy/build.sh'],{cwd,env,encoding:'utf8'})
  assert.notEqual(result.status,0)
  assert.match(result.stderr,/nature\.webp/)
  assert.equal(existsSync(out),false)
})
