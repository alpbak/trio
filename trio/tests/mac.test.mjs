import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {newRun,Pipeline} from '../pipeline.mjs'
import {project} from '../files.mjs'
import {verify} from '../verify.mjs'
const mac=process.platform==='darwin'
function temp(t){
 const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'trio-mac-')))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 return dir
}
test('Mac notices distinguish live results, retries, failures, approvals and history', {skip:!mac},t=>{
 const dir=temp(t)
 const code=fs.readFileSync(new URL('../RunAlerts.swift',import.meta.url),'utf8')
 fs.writeFileSync(dir+'/test.swift',code+`
var alerts = RunAlerts()
func show(_ state:String, _ id:String = "run", _ token:String? = nil) -> RunNotice? {
    alerts.update(id:id, state:state, approvalToken:token)
}
precondition(show("ready") == nil)
precondition(show("error", "old") == nil)
precondition(show("running") == nil)
precondition(show("approve") == .approval)
precondition(show("approve") == nil)
precondition(show("running") == .clear)
precondition(show("running", "run", "one") == .api("one"))
precondition(show("running", "run", "one") == nil)
precondition(show("running", "run", "two") == .api("two"))
precondition(show("running") == .clear)
precondition(show("ask") == .decision)
precondition(show("running") == .clear)
precondition(show("ready") == .ready)
precondition(show("ready") == nil)
precondition(show("applied") == .clear)
precondition(show("running") == nil)
precondition(show("error") == .stopped)
precondition(show("error") == nil)
precondition(show("running") == .clear)
precondition(show("error") == .stopped)
precondition(show("running") == .clear)
precondition(show("answered") == .answered)
precondition(show("running") == .clear)
precondition(show("paused") == nil)
precondition(show("ready", "old") == nil)
precondition(RunNotice.ready.message(english:true).contains("ready for review"))
precondition(RunNotice.stopped.message(english:false).contains("durdu"))
`)
 execFileSync('/usr/bin/swift',['-module-cache-path',dir+'/modules',dir+'/test.swift'],{timeout:30000})
})
test('isolated Node test can read a draft but not the real project', {skip:!mac},async t=>{
 const dir=temp(t)
 fs.writeFileSync(dir+'/x.js','const x=1')
 const src='import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";test("isolation",()=>{assert.throws(()=>fs.readFileSync('+JSON.stringify(dir+'/x.js')+'));assert.equal(fs.readFileSync("x.js","utf8"),"const x=2")})'
 fs.writeFileSync(dir+'/x.test.mjs',src)
 const s=newRun(project(dir),'Test')
 s.draft={'x.js':'const x=2'};s.base={'x.js':'const x=1'}
 const result=await verify(s,'node',new AbortController().signal)
 assert(result.ok,result.output)
 assert.equal(fs.readFileSync(dir+'/x.js','utf8'),'const x=1')
})
test('isolated Python rejects failures and reports zero tests', {skip:!mac},async t=>{
 const dir=temp(t)
 const run=()=>verify(newRun(project(dir),'Test'),'python',new AbortController().signal)
 assert(!(await run()).ok)
 fs.writeFileSync(dir+'/test_a.py','import unittest\nclass Case(unittest.TestCase):\n def test_n(self): self.assertEqual(2,3)\n')
 assert(!(await run()).ok)
 fs.writeFileSync(dir+'/test_a.py','import unittest\nclass Case(unittest.TestCase):\n def test_n(self): self.assertEqual(2,2)\n')
 assert((await run()).ok)
})
test('approved local checks feed only their status into review', {skip:!mac},async t=>{
 const dir=temp(t)
 const s=newRun(project(dir),'İki dosya ekle')
 let final=''
 const e=new Pipeline(s,()=>{},async(id,prompt)=>{
  if(s.phase==='plan')return {type:'plan',contract:'Dene',parallel:true,tasks:['codex','grok'].map(agent=>({job:'Ekle',agent,files:[agent+'.js']}))}
  if(s.phase==='review'){final=prompt;return {type:'review',summary:'Kontrol edildi.',issues:[]}}
  return {type:'work',changes:[{path:id+'.js',before:'',after:'export const count = 2;'}],summary:'Tamam'}
 })
 e.start();await wait(15);assert.equal(s.state,'approve')
 e.act('accept',{...s.plan,check:'syntax'})
 for(let i=0;i<300&&s.state==='running';i++)await wait(25)
 assert.equal(s.state,'ready');assert(s.validation.ok,s.validation.output)
 assert.equal(s.validation.ran,2);assert(final.includes('"ok":true'));assert.deepEqual(fs.readdirSync(dir),[])
})
