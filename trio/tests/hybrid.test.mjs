import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync,chmodSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {Hybrid,scope} from '../hybrid.mjs'
import {measure,quote} from '../api-client.mjs'
import {newChat,Conversation} from '../conversation.mjs'
import {Pipeline,newRun} from '../pipeline.mjs'
import {setTimeout as delay} from 'node:timers/promises'

const data='{"type":"answer","text":"Hello"}'
const until='2099-01-01'
const defaults=()=>({enabled:true,limit:1,projectLimit:.5,project:'/p',providers:{codex:{limit:1,until},claude:{limit:1,until}}})
const usage={input_tokens:1000,output_tokens:100}
const sse=(...rows)=>new Response(rows.map(x=>'data: '+JSON.stringify(x)+'\r\n\r\n').join(''),{headers:{'Content-Type':'text/event-stream'}})
function mock(id){
 if(id==='claude')return sse({type:'message_start',message:{usage:{input_tokens:1000}}},
 {type:'content_block_delta',delta:{type:'text_delta',text:data}},
 {type:'message_delta',usage:{output_tokens:100},delta:{stop_reason:'end_turn'}},{type:'message_stop'})
 return sse({type:'response.output_text.delta',delta:data},{type:'response.completed',response:{status:'completed',usage}})
}
function fixture(t,reply){
 const dir=mkdtempSync(join(tmpdir(),'trio-hybrid-')),file=join(dir,'.env.local')
 const fake=randomUUID()
 writeFileSync(file,'OPENAI_API_KEY=sk-proj-'+fake+'\nANTHROPIC_API_KEY=sk-ant-'+fake,{mode:0o600})
 const sent=[],traces=[],s={project:{root:'/p'},id:randomUUID()}
 const api=new Hybrid(dir,()=>{},async(url,opts)=>{
  sent.push({url,body:JSON.parse(opts.body),redirect:opts.redirect})
  return reply?reply(opts):mock(url.includes('anthropic')?'claude':'codex')
 })
 t.after(()=>{api.db?.close();rmSync(dir,{recursive:true,force:true})})
 const ac=new AbortController()
 const call=(id='codex',images=[])=>api.call(s,'chat',id,'Question',ac.signal,images,stage=>traces.push(stage))
 const approve=(a=api)=>a.decide({token:a.pending.details.token,verified:true,allow:true})
 const state=()=>api.status('/p',s.id)
 return {api,dir,s,ac,call,sent,traces,approve,state,file,fake}
}
test('new installations default to zero spend. Subscription mode, missing keys, expiry, budgets and Grok block transport',async t=>{
 const {api,call,sent,state,file,dir}=fixture(t)
 assert.equal(state().remaining,0)
 await assert.rejects(call(),/API_CREDIT/)
 api.save('/p',{...defaults(),enabled:false})
 await assert.rejects(call(),/API_OFF/)
 api.save('/p',{...defaults(),projectLimit:.01})
 await assert.rejects(call(),/API_BUDGET/)
 api.save('/p',{...defaults(),limit:.01})
 await assert.rejects(call(),/API_BUDGET/)
 const bad=defaults();bad.providers.codex.until='2010-01-01'
 assert.throws(()=>api.save('/p',bad),/API_DATE/)
 assert.throws(()=>api.save('/q',defaults()),/API_SCOPE/)
 assert.throws(()=>api.save('/p',{...defaults(),limit:-1}),/API_AMOUNT/)
 api.save('/p',defaults())
 await assert.rejects(call('grok'),/API_ROUTE/)
 await assert.rejects(call('claude',['untrusted']),/API_IMAGE/)
 chmodSync(file,0o644)
 await assert.rejects(call(),/API_KEY/)
 chmodSync(file,0o600)
 const link=join(dir,'link');symlinkSync(file,link)
 assert.throws(()=>api.pick('codex',link),/API_KEY/)
 assert.equal(sent.length,0)
})
test('a stale, unverified, declined or aborted approval never sends a request',async t=>{
 const {api,call,ac,sent,state}=fixture(t)
 api.save('/p',defaults())
 const req=call()
 const token=api.pending.details.token
 assert.throws(()=>api.decide({token:'wrong',allow:true,verified:true}),/API_EXPIRED/)
 api.decide({token,allow:true});await assert.rejects(req,/API_DECLINED/)
 const next=call();api.decide({token:api.pending.details.token,allow:false});await assert.rejects(next,/API_DECLINED/)
 const last=call();ac.abort();await assert.rejects(last,/API_DECLINED/)
 assert.equal(api.pending,null);assert.equal(sent.length,0);assert.equal(state().used,0)
})
test('both streaming adapters settle once using measured usage. No secrets in the UI, request body or session',async t=>{
 const {api,s,call,sent,traces,state,approve,fake,dir}=fixture(t)
 api.save('/p',defaults())
 for(const id of ['codex','claude']){
  const req=call(id,['/9j/AAAA'])
  assert(!JSON.stringify(state()).includes(fake))
  const token=api.pending.details.token
  approve();assert.deepEqual(await req,JSON.parse(data))
  assert.throws(()=>api.decide({token,verified:true,allow:true}),/API_EXPIRED/)
 }
 assert.equal(sent.length,2);assert.equal(sent[0].url,'https://api.openai.com/v1/responses')
 assert.equal(sent[0].body.store,false);assert.equal(sent[0].body.input[0].content[1].type,'input_image')
 assert.equal(sent[1].url,'https://api.anthropic.com/v1/messages')
 assert.equal(sent[1].body.messages[0].content[0].type,'image')
 assert(sent.every(x=>x.redirect==='error'&&x.body.stream&&!x.body.tools))
 assert(!JSON.stringify([s,state(),sent]).includes(fake))
 assert(traces.includes('receiving'));assert.equal(state().sessionTotal,6000);assert.equal(state().held,0)
 const reopened=new Hybrid(dir,()=>{})
 try{assert.equal(reopened.status('/p').spent,6000);assert.equal(reopened.status('/q').spent,0);assert.equal(reopened.status('/q').remaining,0)}finally{reopened.db.close()}
})
test('budget is rechecked atomically if another session spends while approval is pending',async t=>{
 const {api,call,dir,sent,approve}=fixture(t)
 const other=new Hybrid(dir,()=>{},()=>mock('codex'))
 try{
  api.save('/p',{...defaults(),projectLimit:.4})
  const first=call(),second=other.call({id:'another',project:{root:'/p'}},'plan','codex','Question',new AbortController().signal,[],()=>{})
  approve();approve(other)
  const results=await Promise.allSettled([first,second])
  assert.equal(results[0].status,'fulfilled')
  assert.match(results[1].reason.message,/API_BUDGET/)
  assert.equal(sent.length,1)
 }finally{other.db.close()}
})
test('uncertain charges retain a reserve. Explicit 429 is unbilled and never retries',async t=>{
 const a=fixture(t,()=>{throw Error('raw trace must not escape')})
 a.api.save('/p',defaults());const req=a.call();a.approve()
 await assert.rejects(req,/^Error: API_UNCERTAIN$/)
 assert.equal(a.state().held,quote('codex','Question').reserve)
 const b=fixture(t,()=>new Response('no',{status:429}))
 b.api.save('/p',defaults());const other=b.call();b.approve()
 await assert.rejects(other,e=>e.code==='QUOTA');assert.equal(b.sent.length,1);assert.equal(b.state().used,0)
})
test('rates include cache accounting. Site-only requests use their own budget',()=>{
 assert.equal(measure('codex',{...usage,input_tokens_details:{cached_tokens:500,cache_write_tokens:300}}).cost,2200)
 assert.equal(measure('claude',{...usage,cache_read_input_tokens:500}).cost,3050)
 assert.equal(measure('codex',{}),null)
 assert.equal(scope({mode:'chat',project:{root:'/p'},webStart:0,webCompare:false}),'')
 assert.throws(()=>quote('codex','x'.repeat(250000)),/API_SIZE/)
})
test('API approval is bound to exactly one turn, including quota recovery and chat follow-ups',async()=>{
 const p={name:'example',root:'/p',files:[]},s=newChat(p,'Hello','codex'),calls=[]
 const a=new Conversation(s,()=>{},async(...args)=>{calls.push(args.slice(-2));return JSON.parse(data)})
 a.start('chat');await delay(10);a.act('followup','Question');await delay(10)
 assert.deepEqual(calls,[['chat',true],['chat',false]])
 const r=newRun(p,'Build')
 const b=new Pipeline(r,()=>{},async(...args)=>{
  const [slot,api]=args.slice(-2);calls.push([slot,api])
  if(slot==='plan')return {type:'plan',contract:'One',tasks:[{agent:'codex',job:'Check',files:[]}]}
  if(slot==='review')return {type:'review',summary:'Successful'}
  if(!api)throw Error('429 too many requests')
  return {type:'work',summary:'checked',changes:[]}
 })
 b.start();await delay(10);b.act('accept',r.plan);await delay(10)
 assert.equal(r.state,'error');b.act('continue',{apiSlot:'0'});await delay(10)
 assert.equal(r.state,'ready')
 assert.deepEqual(calls.slice(2),[['plan',false],['0',false],['0',true],['review',false]])
})


const covered=()=>({claude:{limit:1,until,stopsAtZero:true}})
test('included-only blocks open-ended billing, older versions and unverified grants, even with a valid key',async t=>{
 const {api,state,call,sent,dir,fake}=fixture(t)
 api.save('/p',defaults())
 assert.throws(()=>api.includedOnly({codex:{limit:1,until}}),/API_PROTECTED/)
 api.includedOnly(covered())
 assert.equal(state().includedOnly,true)
 assert.equal(state().providers.codex.blocked,'fallback')
 assert.equal(state().providers.codex.left,0)
 assert.equal(state().providers.claude.left,1000000)
 assert.equal(api.get('global').enabled,false)
 assert.equal(api.get('credit:claude').limit,0)
 assert.throws(()=>api.save('/p',defaults()),/API_PROTECTED/)
 const config={project:'/p',limit:1,projectLimit:.5,enabled:true}
 assert.throws(()=>api.save('/p',{...config,limit:2}),/API_PROTECTED/)
 api.save('/p',{...config,enabled:false})
 await assert.rejects(call('claude'),/API_OFF/)
 api.save('/p',config)
 await assert.rejects(call(),/API_PROTECTED/)
 assert(!JSON.stringify(state()).includes(fake))
 assert(!JSON.stringify(state()).includes(api.get('included').rules.claude.key))
 const reopened=new Hybrid(dir,()=>{})
 try{assert.equal(reopened.status('/other').providers.codex.blocked,'fallback')}finally{reopened.db.close()}
 assert.equal(sent.length,0)
})
test('a replacement key cannot use the verified grant while approval is pending or on a later request',async t=>{
 const {api,call,state,sent,approve,file}=fixture(t)
 api.includedOnly(covered())
 const pending=call('claude')
 writeFileSync(file,'ANTHROPIC_API_KEY=sk-ant-'+randomUUID())
 approve();await assert.rejects(pending,/API_PROTECTED/)
 assert.equal(state().providers.claude.blocked,'key')
 await assert.rejects(call('claude'),/API_PROTECTED/)
 assert.equal(sent.length,0)
})
test('grant exhaustion spans all folders, months and reopened sessions',async t=>{
 const {api,call,state,sent,approve,s}=fixture(t)
 const grant=covered();grant.claude.limit=.4
 api.includedOnly(grant)
 const req=call('claude');approve();await req
 assert.equal(state().providers.claude.left,397000)
 api.db.exec("UPDATE calls SET month='2000-01',cost=399000")
 s.project.root='/other'
 api.includedOnly(grant)
 assert.equal(api.status('/other').remaining,400000)
 assert.equal(api.status('').providers.claude.left,1000)
 await assert.rejects(call('claude'),/API_CREDIT/)
 assert.equal(sent.length,1)
})
test('grant expiry, including the in-flight cutoff, cancels a stale approval',async t=>{
 const {api,call,state,sent,approve}=fixture(t)
 api.includedOnly(covered())
 const req=call('claude')
 const now=Date.now
 try{
  Date.now=()=>Date.parse(until)-470000
  approve();await assert.rejects(req,/API_PROTECTED/)
  assert.equal(state().providers.claude.blocked,'expiry')
  Date.now=()=>Date.parse(until)+1
  await assert.rejects(call('claude'),/API_PROTECTED/)
  assert.equal(sent.length,0)
 }finally{Date.now=now}
})

