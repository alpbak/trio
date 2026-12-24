import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {newChat,Conversation} from '../conversation.mjs'
import {project} from '../files.mjs'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
const wait=async (s,state)=>{
 for(let i=0;i<100;i++){if(s.state===state)return;await delay(5)}
 assert.fail('Expected '+state+', got '+s.state+' '+s.error)
}
function fixture(t){
 const d=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'trioqa-')))
 t.after(()=>fs.rmSync(d,{force:true,recursive:true}))
 for(const app of ['alpha','beta']){
  fs.mkdirSync(d+'/'+app)
  fs.writeFileSync(d+'/'+app+'/package.json',JSON.stringify({name:app}))
 }
 fs.writeFileSync(d+'/beta/config.ts','export const id=99')
 fs.writeFileSync(d+'/alpha/.env','no-sharing')
 return d
}
test('a general question uses a single agent with no project or task actions',async()=>{
 const s=newChat(null,'Nasılsın?','codex')
 const c=new Conversation(s,()=>{},async(id,p)=>{
  assert.equal(id,'codex');assert.match(p,/read-only question/)
  assert.match(p,/no commands/i);assert.equal(JSON.parse(p.split('\n').at(-1)).project,null)
  return {type:'answer',text:'İyiyim.'}
 })
 c.start();await wait(s,'answered')
 assert.equal(s.messages[1].text,'İyiyim.');assert.equal(s.calls,1)
 for(const a of ['apply','accept','undo','replan','note','start'])assert.throws(()=>c.act(a,s.id))
 assert.equal(s.plan,undefined)
})
test('two applications receive balanced context in a 3,678 file repository',async t=>{
 const d=fixture(t),p=project(d)
 p.files.push(...Array.from({length:3675},(_,i)=>'alpha/files/'+i+'/main.js'))
 const s=newChat(p,'Look at both folders and tell me what you see','claude')
 const c=new Conversation(s,()=>{},async(id,question)=>{
  const info=JSON.parse(question.split('\n').at(-1))
  assert.equal(id,'claude');assert.equal(Object.keys(info.files).filter(x=>x.endsWith('/package.json')).length,2)
  assert(!question.includes('no-sharing'));assert(!question.includes('.env'))
  if(s.calls===1)return {type:'read',paths:['beta/config.ts']}
  assert.equal(info.files['beta/config.ts'],'export const id=99')
  return {type:'answer',text:'İki proje var.',sources:['alpha/package.json','beta/config.ts','other/fake.js']}
 })
 c.start();await wait(s,'answered')
 assert.deepEqual(s.messages[1].sources,['alpha/package.json','beta/config.ts'])
 assert.deepEqual(s.base,{});assert.deepEqual(s.draft,{})
 assert.equal(s.calls,2)
})
test('saved conversations accept follow-ups, using current contents and prior replies',async t=>{
 const d=fixture(t),s=newChat(project(d),'Birinci soru','grok')
 const c=new Conversation(s,()=>{},async()=>({type:'answer',text:'Birinci yanıt'}))
 c.start();await wait(s,'answered')
 const restored=JSON.parse(JSON.stringify(s))
 fs.writeFileSync(d+'/beta/config.ts','export const id=111')
 const more=new Conversation(restored,()=>{},async(id,body)=>{
  assert.equal(id,'grok');assert(body.includes('Birinci yanıt'));assert(body.includes('Takip sorusu'))
  assert(body.includes('id=111'));assert(!body.includes('id=99'))
  return {type:'answer',text:'İkinci yanıt'}
 })
 more.act('followup','Takip sorusu');await wait(restored,'answered')
 assert.equal(restored.messages.length,4);assert.equal(restored.messages[3].text,'İkinci yanıt')
})
test('reject plan, patch, unknown source, and empty output in chat',async t=>{
 const d=fixture(t)
 for(const payload of [{type:'work',changes:[]},{type:'plan',tasks:[]},{type:'read',paths:['../off.ts']},{type:'answer',text:''},{type:'answer',text:'ok',changes:[{path:'beta/config.ts',before:'99',after:'0'}]}]){
  const s=newChat(project(d),'Explain','claude')
  const c=new Conversation(s,()=>{},async()=>payload)
  c.start();await wait(s,'error');assert.equal(s.calls,1)
  assert.equal(fs.readFileSync(d+'/beta/config.ts','utf8'),'export const id=99')
 }
})
test('a stopped response cannot overwrite a replacement question',async()=>{
 const s=newChat(null,'Neden?','codex')
 const c=new Conversation(s,()=>{},async()=>{if(s.calls===1){await delay(50);return {type:'answer',text:'Geç yanıt'}}return {type:'answer',text:'Yeni yanıt'}})
 c.start();c.act('pause');c.act('followup','Başka bir soru')
 await wait(s,'answered');await delay(65)
 assert.equal(s.messages.at(-1).text,'Yeni yanıt');assert.equal(s.messages.length,2)
})
test('reject credentials, unapproved models and excess reads',async()=>{
 assert.throws(()=>newChat(null,'sk-proj-'+'a'.repeat(23),'codex'))
 assert.throws(()=>newChat(null,'Selam','other'))
 const s=newChat(null,'hi','grok');s.calls=s.limit
 const c=new Conversation(s,()=>{},async()=>({type:'answer',text:'ok'}))
 c.start();await wait(s,'error');assert.equal(s.calls,14)
 c.act('more');await wait(s,'answered');assert.equal(s.calls,15)
})
