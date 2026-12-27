import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {newChat,Conversation,toChat,canAnswer} from '../conversation.mjs'
import {Pipeline,choicesOf,askOf,newRun} from '../pipeline.mjs'
import {project} from '../files.mjs'

const ok={type:'answer',text:'Yanıt hazır.'}
const plan=(decisions=[{choice:'Yeni düğme üstte.',reason:'Yer belirtilmedi.'}])=>({type:'plan',contract:'Düğme ekle',parallel:false,tasks:[{agent:'codex',job:'Düğmeyi ekle',files:['app.js']}],decisions})
const ask={type:'ask',question:'Hangi ekrana?',options:['Giriş','Sepet'],recommended:1,reason:'Daha sık kullanılıyor.'}
const data=body=>JSON.parse(body.split('\n').at(-1))
async function until(s,state){
 for(let i=0;i<200&&s.state!==state;i++)await delay(5)
 assert.equal(s.state,state,s.error)
}
function fixture(t){
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'trio-auto-')))
 t.after(()=>fs.rmSync(root,{force:true,recursive:true}))
 fs.writeFileSync(root+'/app.js','export const a=1\n')
 return project(root)
}
// Same engine swap as main.mjs, without its process and storage.
function run(s,caller){
 const box={}
 const attach=()=>box.engine=s.mode==='chat'?new Conversation(s,()=>{},caller,undefined,null,start=>{attach();if(start)box.engine.start()}):new Pipeline(s,()=>{},caller)
 attach()
 return box
}
test('auto answers a question in one request without creating a plan',async t=>{
 const s=newChat(fixture(t),'Bu proje ne yapıyor?','claude',null,false,{route:'auto'})
 const {engine}=run(s,async(id,body)=>{assert.match(body,/decide what it needs/);assert.match(body,/"type":"plan"/);return ok})
 engine.start();await until(s,'answered')
 assert.equal(s.calls,1);assert.equal(s.plan,undefined);assert.equal(s.mode,'chat')
})
test('auto turns a change request into an unapproved plan in the same request',async t=>{
 const s=newChat(fixture(t),'Düğme ekle','claude',null,false,{route:'auto'}),root=s.project.root
 const box=run(s,async(id,body)=>s.plan?{type:'ask',question:'Renk?'}:plan())
 box.engine.start();await until(s,'approve')
 assert.equal(s.calls,1);assert.equal(s.mode,undefined);assert.equal(s.prompt,'Düğme ekle')
 assert.equal(s.choices.plan[0].choice,'Yeni düğme üstte.')
 assert.equal(fs.readFileSync(root+'/app.js','utf8'),'export const a=1\n')
 assert.throws(()=>box.engine.act('apply',s.id))
 assert(box.engine instanceof Pipeline)
 box.engine.act('accept',s.plan);await until(s,'ask')
 assert.equal(canAnswer(s),false)
})
test('plans are refused in Ask mode, without a project, for site-only chats and in panels',async t=>{
 const p=fixture(t)
 const site={url:'https://example.com/',at:Date.now(),desktop:{jpeg:'/9j/A',data:{text:'x'}},mobile:{jpeg:'/9j/B',data:{text:'x'}}}
 for(const s of [newChat(p,'Ekle','claude'),newChat(null,'Ekle','claude',null,false,{route:'auto'}),newChat(p,'Ekle','claude',{url:'example.com'},false,{route:'auto'}),newChat(p,'Ekle','claude',null,true,{route:'auto'})]){
  const c=new Conversation(s,()=>{},async(id,body)=>{assert(!body.includes('"contract"'));return plan()},async()=>site)
  c.start();await until(s,'error');assert.equal(s.plan,undefined)
 }
 const s=newChat(null,'Ekle','claude',null,false,{route:'auto'})
 const c=new Conversation(s,()=>{},async()=>ok)
 c.start();await until(s,'answered')
 assert.throws(()=>c.act('toPlan'));assert.throws(()=>c.act('followup',{text:'Ekle',mode:'plan'}))
 assert.throws(()=>c.act('followup',{text:'Ekle',mode:'write'}))
 assert.equal(s.messages.length,2)
})
test('an agent question waits for the user, and the answer reaches the next plan as a decision',async t=>{
 const s=newChat(fixture(t),'Düğme ekle','grok',null,false,{route:'auto'})
 const box=run(s,async(id,body)=>{
  if(s.calls===1)return ask
  assert.equal(data(body).question,'Sepet');assert(body.includes('Hangi ekrana?'))
  return plan()
 })
 box.engine.start();await until(s,'ask')
 assert.deepEqual(s.asks,[{agent:'grok',slot:'chat',question:'Hangi ekrana?',options:['Giriş','Sepet'],recommended:1,reason:'Daha sık kullanılıyor.'}])
 assert.throws(()=>box.engine.act('answer','  '));assert.equal(s.asks.length,1)
 box.engine.act('answer','Sepet');await until(s,'approve')
 assert.equal(s.prompt,'Düğme ekle');assert.deepEqual(s.notes,['Hangi ekrana?\nYanıt • Sepet'])
})
test('a plan from a chat can return to an answer, and an answer can become a plan',async t=>{
 const s=newChat(fixture(t),'Düğme eklemek zor mu?','claude',null,false,{route:'auto'})
 const box=run(s,async(id,body)=>{
  if(s.mode==='chat'&&s.route==='auto')return plan()
  if(s.mode==='chat'){assert(!body.includes('"contract"'));return ok}
  assert.deepEqual(data(body).conversation,[{who:'claude',text:'Yanıt hazır.'}])
  return plan([])
 })
 box.engine.start();await until(s,'approve')
 assert.equal(toChat(s),true);assert.equal(s.plan,undefined)
 const back=run(s,box.engine.caller);back.engine.start();await until(s,'answered')
 assert.equal(s.route,'auto')
 back.engine.act('toPlan');await until(s,'approve')
 assert.equal(s.calls,3);assert.equal(s.messages.length,2)
 assert.equal(toChat(s),false);assert.equal(s.state,'answered')
})
test('a Plan follow-up uses the new message as its goal and keeps the chat',async t=>{
 const s=newChat(fixture(t),'Ne yapıyor?','claude',null,false,{route:'auto'})
 const box=run(s,async(id,body)=>{
  if(s.mode==='chat')return ok
  assert.equal(data(body).goal,'Şimdi düğme ekle');return plan()
 })
 box.engine.start();await until(s,'answered')
 box.engine.act('followup',{text:'Şimdi düğme ekle',mode:'plan'});await until(s,'approve')
 assert.equal(s.messages.length,3);assert.equal(canAnswer(s),true)
})
test('malformed suggestions and decisions never block a run or keep secrets',()=>{
 assert.equal(askOf({question:'A?',options:['x'],recommended:4},'claude','0').recommended,null)
 assert.deepEqual(choicesOf({decisions:'none'}),[])
 assert.deepEqual(choicesOf({decisions:[null,{choice:7},{choice:'sk-proj-'+'a'.repeat(24)},{choice:'Mavi'}]}),[{choice:'Mavi',reason:''}])
 assert.equal(choicesOf({decisions:Array(9).fill({choice:'x'})}).length,6)
 assert.deepEqual(newRun({files:[]},'x').asks,[])
})
