import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {setTimeout as delay} from 'node:timers/promises'
import {newRun,Pipeline} from '../pipeline.mjs'
import {Conversation,newChat} from '../conversation.mjs'
import {project,stageFiles} from '../files.mjs'
import {parseReply,providerReply} from '../providers.mjs'
import {preferences,modelChoices} from '../activity.mjs'

const wait=async(s,state)=>{
 for(let i=0;i<400&&s.state!==state;i++)await delay(10)
 assert.equal(s.state,state,s.error)
}
const original='{\n "title":"old",\n "id":1,\n "active":true,\n "footer":"initial"\n}\n'
function fixture(t){
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'trio18-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 fs.writeFileSync(root+'/a.json',original)
 fs.writeFileSync(root+'/b.js','let b=1')
 const s=newRun(project(root),'Update title',{lang:'en'})
 s.plan={contract:'Update',tasks:[{agent:'codex',job:'Change title',files:['a.json']}]}
 s.phase='review';s.state='ready';s.reviewer='grok'
 s.base={'a.json':original};s.draft={'a.json':original.replace('old','new')}
 s.done={0:{files:['a.json'],summary:'done'}}
 s.review={summary:'Original review',issues:['Verify title'],checks:[]}
 s.patches={0:[{name:'a.json',patch:'OLD PATCH'}]}
 return s
}
const payload=p=>JSON.parse(p.split('\n').at(-1))
const merge=s=>({id:s.id,check:'syntax'})
const answer={type:'answer',text:'Short explanation'}
const comparison={type:'comparison',summary:'Main finding',agreement:'A and B agree',differences:'C disagrees'}
const secret='sk-proj-'+'x'.repeat(35)
const review={type:'review',summary:'Merged review',issues:[],checks:[]}

test('local recheck at the cap spends zero requests, preserves live edits and undo restores the live version',async t=>{
 const s=fixture(t),file=s.project.root+'/a.json',live=original.replace('initial','external')
 s.calls=s.limit
 fs.writeFileSync(file,live)
 const engine=new Pipeline(s,()=>{},()=>assert.fail('unexpected model request'))
 assert.throws(()=>engine.act('apply',s.id))
 engine.act('mergeLocal',merge(s));await wait(s,'ready')
 assert.equal(s.calls,14);assert.equal(s.limit,14);assert.equal(s.round,1)
 assert.equal(s.oldReview.summary,'Original review');assert.equal(s.review,null)
 assert.equal(s.validation.ran,1);assert(s.validation.ok,s.validation.output)
 assert.deepEqual(s.patches,{});assert(s.localOnly)
 assert.equal(fs.readFileSync(file,'utf8'),live)
 engine.act('apply',s.id);assert.equal(fs.readFileSync(file,'utf8'),live.replace('old','new'))
 engine.act('undo',s.id);assert.equal(fs.readFileSync(file,'utf8'),live)
})
test('local merge stops on overlap, changed staged actions or private live contents and leaves state intact',t=>{
 for(const kind of ['overlap','delete','rename','secret']){
  const s=fixture(t)
  if(['delete','rename'].includes(kind)){
   Object.assign(s,stageFiles(s,[{from:'b.js',to:kind==='delete'?null:'c.js'}]))
   fs.writeFileSync(s.project.root+'/b.js','let b=2')
  }else fs.writeFileSync(s.project.root+'/a.json',kind==='secret'?secret:original.replace('old','mine'))
  const e=new Pipeline(s,()=>{},()=>assert.fail())
  const saved=JSON.stringify(s)
  assert.throws(()=>e.act('mergeLocal',merge(s)),/birleştirme/)
  assert.equal(JSON.stringify(s),saved)
 }
})
test('rechecking can be stopped, and a failed optional AI review can return to local results',async t=>{
 const s=fixture(t),before=structuredClone(s.draft)
 const e=new Pipeline(s,()=>{},async()=>{throw Error('429')})
 e.act('mergeLocal',merge(s));e.act('pause')
 await delay(30);assert.equal(s.state,'ready');assert.deepEqual(s.draft,before)
 assert(!s.localOnly);assert.equal(s.calls,0)
 s.draft['a.json']='{bad JSON'
 e.act('mergeLocal',merge(s));await wait(s,'ready')
 assert.equal(s.validation.ok,false)
 e.act('reviewOnly',{id:s.id,reviewer:'codex'});await wait(s,'error')
 e.act('keepLocal',s.id);assert.equal(s.state,'ready');assert(s.localOnly)
 assert.equal(s.calls,1);assert.equal(s.validation.ok,false)
})
test('optional review alone uses the chosen reviewer and a fresh diff, with no task reruns',async t=>{
 const s=fixture(t)
 s.sharedFailure='PREVIOUS_TEST_LOG'
 const seen=[]
 const e=new Pipeline(s,()=>{},async(id,p,signal,images,emit,slot,api)=>{
  seen.push([id,slot,api]);assert(!p.includes('PREVIOUS_TEST_LOG'))
  assert.equal(payload(p).localCheck.ok,true)
  assert.match(payload(p).priorDraft[0].patch,/new/)
  return review
 })
 const request={id:s.id,reviewer:'claude'}
 assert.throws(()=>e.act('reviewOnly',request))
 e.act('mergeLocal',merge(s));await wait(s,'ready')
 e.act('reviewOnly',request);await wait(s,'ready')
 assert.deepEqual(seen,[['claude','review',false]])
 assert(!s.localOnly);assert(!s.oldReview);assert.equal(s.review.summary,review.summary)
 assert.equal(s.calls,1);assert.equal(s.done[0].summary,'done')
})
test('successful CLI results distinguish broken JSON from failed login, quota and transport errors',()=>{
 for(const id of ['claude','grok','codex']){
  const out=id==='codex'?JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'bad'}}):JSON.stringify({type:'result',result:'bad'})
  for(const broken of [out,'{"type":',''])assert.throws(()=>providerReply(id,{out:broken,code:0,err:''}),{code:'REPLY_JSON'})
  assert.throws(()=>providerReply(id,{out:'rate limit reached',code:0,err:''}),{code:'QUOTA'})
  assert.throws(()=>providerReply(id,{out:'authentication failed',code:0,err:''}),/oturumu/)
  assert.throws(()=>providerReply(id,{out:'',code:1,err:'timeout'}),e=>!e.code)
 }
})
test('plans and edits can repair JSON or filtered content once without replaying rejected text',async t=>{
 for(const failure of ['json','filtered','summary']){
  const s=fixture(t)
  s.state='paused';s.phase='work';s.done={};s.draft={};s.review=null
  const e=new Pipeline(s,()=>{},async(id,p,signal,images,emit,slot,api)=>{
   assert(!api);assert(!p.includes(secret))
   if(slot==='review')return review
   if(s.calls===1&&failure==='json')return parseReply('{"type":"work",'+secret)
   if(s.calls===2)assert.match(payload(p).repair.reason,failure==='json'?/JSON/:/credential/)
   const bad=s.calls===1
   return {type:'work',summary:bad&&failure==='summary'?secret:'Good',changes:[{path:'a.json',before:'old',after:bad&&failure==='filtered'?secret:'new'}]}
  })
  e.start();await wait(s,'ready')
  assert.equal(s.calls,3);assert.equal(s.draft['a.json'],original.replace('old','new'))
  assert(!JSON.stringify(s).includes(secret))
 }
 const s=fixture(t);s.phase='plan';s.state='paused'
 const e=new Pipeline(s,()=>{},async()=>s.calls===1?parseReply('{}'):{type:'plan',...s.plan})
 e.start();await wait(s,'approve');assert.equal(s.calls,2)
})
test('JSON, filters and exact-text mismatch share one repair and API calls never auto-repair',async t=>{
 for(const api of [false,true]){
  const s=fixture(t);s.phase='work';s.state='paused';s.done={};s.draft={}
  const e=new Pipeline(s,()=>{},async()=>s.calls===1?parseReply('{'):{type:'work',summary:'failed',changes:[{path:'a.json',before:'missing',after:'ok'}]})
  e.start(api?'0':null);await wait(s,'error')
  assert.equal(s.calls,api?1:2);assert.deepEqual(s.draft,{})
 }
})
test('chat rejects sensitive replies, retries only subscriptions and never sends rejected text',async()=>{
 for(const api of [false,true]){
  const s=newChat(null,'Hi','claude')
  const e=new Conversation(s,()=>{},async(id,p)=>{
   assert(!p.includes(secret))
   return s.calls===1?{type:'answer',text:secret}:answer
  })
  e.start(api?'chat':null);await wait(s,api?'error':'answered')
  assert.equal(s.calls,api?1:2);assert(!JSON.stringify(s).includes(secret))
 }
})
const panel=()=>newChat(null,'Compare approaches','claude',null,true)
test('blind comparison and optional independent verdict share letter labels and reveal originals only locally',async()=>{
 const s=panel(),prompts=[]
 const call=async(id,p,signal,images,emit,slot,api)=>{
  assert(!api)
  if(slot===id)return {...answer,text:'I am '+id+'. My point is '+s.calls}
  assert(!/claude|grok|codex|Main finding/i.test(p))
  const {answers}=payload(p)
  assert.deepEqual(answers.map(a=>a.label),['A','B','C'])
  assert(answers.every(a=>Object.keys(a).sort().join()==='label,text'))
  prompts.push([slot,id,p])
  return slot==='comparison'?comparison:{...comparison,summary:'Alternative'}
 }
 const e=new Conversation(s,()=>{},call)
 e.start();await wait(s,'answered')
 assert.equal(s.calls,4);assert.equal(s.limit,24)
 const req={id:s.id,index:1,reviewer:'codex'}
 assert.throws(()=>e.act('opinion',{...req,reviewer:s.leader}))
 const saved=JSON.parse(JSON.stringify(s))
 const resumed=new Conversation(saved,()=>{},call)
 resumed.act('opinion',req);await wait(saved,'answered')
 const m=saved.messages[1]
 assert(m.answers.every(a=>a.text.includes(a.who)))
 assert.equal(m.comparison.summary,comparison.summary);assert.equal(m.secondOpinion.comparison.summary,'Alternative')
 assert.equal(m.secondOpinion.who,'codex');assert.equal(saved.calls,5)
 assert.equal(prompts[0][2],prompts[1][2]);assert.equal(prompts[1][0],'opinion')
 assert.throws(()=>resumed.act('opinion',req))
})
test('failed and interrupted second opinions preserve answers and never repeat the comparison',async()=>{
 const s=panel()
 let stop=false
 const e=new Conversation(s,()=>{},async(id,p,signal,images,emit,slot)=>{
  if(slot==='opinion'){if(!stop)throw Error('429');await delay(40);return comparison}
  if(slot==='comparison'&&s.calls===4)return parseReply('bad')
  return slot===id?answer:comparison
 })
 e.start();await wait(s,'answered')
 assert.equal(s.calls,5)
 const before=JSON.stringify(s.messages),req={id:s.id,index:1,reviewer:'grok'}
 e.act('opinion',req);await wait(s,'answered')
 assert.equal(s.calls,6);assert.equal(s.opinionError,'429')
 stop=true;e.act('opinion',req);e.act('pause');await delay(60)
 assert.equal(s.state,'answered');assert.equal(JSON.stringify(s.messages),before)
 e.act('followup','Next');await wait(s,'answered');assert.equal(s.calls,11)
})
test('six ordinary comparisons fit, and a short budget blocks a new question before any requests',async()=>{
 const s=panel(),e=new Conversation(s,()=>{},async(id,p,signal,images,emit,slot)=>slot===id?answer:comparison)
 e.start();await wait(s,'answered')
 for(let i=0;i<5;i++){e.act('followup','Next');await wait(s,'answered')}
 assert.equal(s.calls,24);assert.equal(s.messages.length,12)
 s.limit=26
 assert.throws(()=>e.act('followup','Too early'))
 assert.equal(s.calls,24);assert.equal(s.messages.length,12)
 e.act('extend');assert.equal(s.limit,32)
 e.act('followup','Now');await wait(s,'answered');assert.equal(s.calls,28)
 assert.equal(newChat(null,'Hi','codex').limit,14)
})
test('extra file reads cannot consume the comparison slot',async t=>{
 const s=newChat(fixture(t).project,'What does this do?','claude',null,true)
 s.calls=19
 const e=new Conversation(s,()=>{},async(id,p,signal,images,emit,slot)=>{
  if(slot==='comparison')return comparison
  return p.includes('Remaining read rounds')?{type:'read',paths:['b.js']}:answer
 })
 e.start();await wait(s,'answered')
 assert.equal(s.calls,24);assert.equal(s.messages[1].answers.length,3)
})
test('the UI consumes the same subscription models as the backend',()=>{
 const ui=fs.readFileSync(new URL('../ui/features.js',import.meta.url),'utf8')
 assert.match(ui,/S\.modelChoices/)
 for(const [agent,list] of Object.entries(modelChoices)){
  for(const model of list){
   assert.equal(preferences(agent,model).model,model)
   assert(!ui.includes("'"+model+"'"))
  }
 }
})
