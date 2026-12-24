import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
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
