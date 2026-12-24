import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {Pipeline,newRun,context} from '../pipeline.mjs'
import {newChat,Conversation} from '../conversation.mjs'
import {project,install,safe,sensible,stageFiles,snapshot,changed,refreshDraft,edit} from '../files.mjs'
import {apiRequest,quote} from '../api-client.mjs'
import {preferences} from '../activity.mjs'
import {cliOutput} from '../providers.mjs'
import {verify} from '../verify.mjs'

const fixture=(t,files={'one.ts':'original','two.ts':'second'})=>{
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'trio-recovery-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 for(const [n,value] of Object.entries(files))fs.writeFileSync(root+'/'+n,value)
 return newRun(project(root),'Test this',{lang:'en'})
}
const wait=async (s,state)=>{
 for(let i=0;i<250&&s.state!==state;i++)await delay(8)
 assert.equal(s.state,state,s.error)
}
const task=(files,agent='claude')=>({agent,files,job:'Update files'})
const plan=(...tasks)=>({type:'plan',contract:'Test plan',tasks})
const review={type:'review',summary:'Look again',issues:['Check the separator'],checks:['Verify with two records']}
const work=(...changes)=>({type:'work',summary:'Done',changes})
const one=(before,after)=>({path:'one.ts',before,after})
const payload=body=>JSON.parse(body.split('\n').at(-1))

test('history finds Turkish dotted and dotless I in prompts and project names in either UI language',t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'trio-search-'))
 t.after(()=>fs.rmSync(home,{recursive:true,force:true}))
 const dir=path.join(home,'Library/Application Support/Trio/Sessions')
 fs.mkdirSync(dir,{recursive:true})
 const s=newRun({name:'IŞIK',root:'',files:[]},'İstanbul API')
 fs.writeFileSync(path.join(dir,s.id+'.json'),JSON.stringify(s))
 for(const lang of ['tr','en']){
  fs.writeFileSync(path.join(dir,'../Language'),lang)
  const queries=['istanbul','ışık','I\u0307STANBUL','api','izmir']
  const input=queries.map(query=>JSON.stringify({action:'history',value:{query}})+'\n').join('')
  const out=execFileSync(process.execPath,['main.mjs'],{input,encoding:'utf8',cwd:path.resolve(import.meta.dirname,'..'),
   env:{HOME:home,PATH:'/usr/bin:/bin'},timeout:8000})
  const history=out.trim().split('\n').map(row=>JSON.parse(row))
  assert.deepEqual(history.map(h=>h.total),[1,1,1,1,0])
  assert.equal(history[0].rows[0].prompt,s.prompt)
  assert(!Object.hasOwn(history[0].rows[0],'search'))
 }
})

test('replan merges nonoverlap, refreshes snapshots and preserves user edits through undo',async t=>{
 const original='first\nmiddle\nother\nlast\n'
 const s=fixture(t,{'one.ts':original,'two.ts':'old'})
 const file=s.project.root+'/one.ts'
 let attempts=0
 const e=new Pipeline(s,()=>{},async(id,p)=>{
  if(s.phase==='plan'){
   if(s.round===2){
    const d=payload(p)
    assert.equal(d.files['one.ts'],'first!\nmiddle\nother\nlast!\n')
    assert.equal(d.files['two.ts'],'new')
    assert.deepEqual(d.previousReview.issues,review.issues)
    assert.equal(d.failedTestOutput,undefined)
   }
   return plan(task(['one.ts']))
  }
  if(s.phase==='review'){assert.notEqual(id,'claude');return review}
  return attempts++?work():work(one('first','first!'))
 })
 e.start();await wait(s,'approve');e.act('accept',s.plan);await wait(s,'ready')
 fs.writeFileSync(file,original.replace('last','last!'))
 fs.writeFileSync(s.project.root+'/two.ts','new')
 assert.throws(()=>e.act('apply',s.id))
 e.act('replan','Keep my edits');await wait(s,'approve')
 e.act('accept',s.plan);await wait(s,'ready');e.act('apply',s.id)
 assert.match(fs.readFileSync(file,'utf8'),/^first![\s\S]+last!/)
 e.act('undo',s.id);assert.equal(fs.readFileSync(file,'utf8'),original.replace('last','last!'))
})
test('overlap keeps both versions, carries review and discloses test output only on opt-in',async t=>{
 const s=fixture(t),f=s.project.root+'/one.ts'
 snapshot(s,'one.ts');s.draft['one.ts']='draft'
 s.state='ready';s.review=review;s.validation={ok:false,output:'actual 4 expected 5'};s.check='syntax'
 fs.writeFileSync(f,'disk')
 const e=new Pipeline(s,()=>{},async(id,p)=>{
  const d=payload(p)
  if(s.phase==='plan'){
   assert.match(d.conflicts[0].previousProposal,/\+draft/);assert.equal(d.files['one.ts'],'disk')
   assert.equal(d.failedTestOutput,'actual 4 expected 5');return plan(task(['one.ts']))
  }
  return s.phase==='review'?review:work(one('disk','disk and draft'))
 })
 e.act('replan',{note:'Resolve',shareFailure:true});await wait(s,'approve')
 assert.equal(s.plan.check,'syntax')
 assert.throws(()=>install(s))
 assert.throws(()=>e.act('accept',plan(task([]))))
 e.act('accept',{...s.plan,check:'none'});await wait(s,'ready')
 e.act('apply',s.id);assert.equal(fs.readFileSync(f,'utf8'),'disk and draft')
 e.act('undo',s.id);assert.equal(fs.readFileSync(f,'utf8'),'disk')
})
test('failed test text stays private by default',async t=>{
 const s=fixture(t);s.state='ready';s.validation={ok:false,output:'LOCAL_ONLY_TEST_DETAILS'}
 const e=new Pipeline(s,()=>{},async(_,p)=>{assert(!p.includes('LOCAL_ONLY_TEST_DETAILS'));return plan(task([]))})
 e.act('replan','retry');await wait(s,'approve')
})
test('reject an entire bad batch and send exactly one repair, then keep the reason on a manual retry',async t=>{
 const s=fixture(t);let n=0
 const e=new Pipeline(s,()=>{},async(id,p)=>{
  if(s.phase==='plan')return plan(task(['one.ts']))
  if(s.phase==='review')return review
  if(n++)assert.deepEqual(payload(p).repair,{attempted:true,path:'one.ts',reason:'not found',changeNumber:2})
  return n<=2?work(one('original','middle'),one('wrong','new')):work(one('original','fixed'))
 })
 e.start();await wait(s,'approve');e.act('accept',s.plan);await wait(s,'error')
 assert.equal(n,2);assert.deepEqual(s.draft,{})
 e.act('continue',{});await wait(s,'ready');assert.equal(s.draft['one.ts'],'fixed')
})
test('out of scope edits and direct API mismatches never auto-retry',async t=>{
 for(const direct of [false,true]){
  const s=fixture(t);s.phase='work';s.plan=plan(task(['one.ts']))
  const e=new Pipeline(s,()=>{},async()=>work(direct?one('wrong','edited'):{path:'two.ts',before:'second',after:'x'}))
  e.start(direct?'0':null);await wait(s,'error')
  assert.equal(s.calls,1);assert.deepEqual(s.draft,{})
 }
})
test('safe source names, Apple and Unity formats coexist with credential file and content checks',async t=>{
 for(const n of ['reset-password.tsx','design-tokens.ts','tokens.css','x.xcconfig','App.entitlements','Main.storyboard','Effect.shader','Game.asmdef'])assert(safe(n),n)
 assert(!sensible('const password = form.password; const token = response.access_token;'))
 for(const n of ['tokens.json','oauth.json','password.txt','.env','secret.ts','secrets/ok.ts','../outside.js','key.json','auth-token.yml'])assert(!safe(n),n)
 for(const n of ['API_KEY = some_secret_material','<key>ClientSecret</key><string>someSecretValue</string>','TOKEN = 0123456789abc','access_token: "really-private"'])assert(sensible(n),n)
 const s=fixture(t)
 const e=new Pipeline(s,()=>{},async()=>plan(task(['one.ts','secret.json','../oops.ts'])))
 e.start();await wait(s,'approve')
 assert.deepEqual(s.plan.tasks[0].files,['one.ts']);assert.equal(s.excluded.length,2)
})
test('assigned files take priority and the 180 KB limit is enforced across task files before starting',async t=>{
 const s=fixture(t,{'one.ts':'é'.repeat(89000),'two.ts':'x'.repeat(3000)})
 s.state='approve';const e=new Pipeline(s,()=>{},async()=>work())
 assert.throws(()=>e.act('accept',plan(task(['one.ts','two.ts']))),/180 KB/)
 assert.equal(s.state,'approve')
 s.plan=plan(task(['one.ts']));s.reads[0]=['two.ts']
 const ctx=context(s,'0')
 assert.equal(Buffer.byteLength(ctx.files['one.ts']),178000)
 assert(ctx.skipped.includes('two.ts'))
})
test('12 tasks include capacity for two reads per step and the review',async t=>{
 const s=fixture(t);s.state='approve';s.calls=3
 const e=new Pipeline(s,()=>{},async(_,p)=>{
  if(s.phase==='review')return review
  const n=(s.calls-4)%3
  return n===2?work():{type:'read',paths:[n?'two.ts':'one.ts']}
 })
 e.act('accept',plan(...Array.from({length:12},()=>task([]))))
 await wait(s,'ready');assert.equal(s.calls,40);assert.equal(s.limit,42)
})
test('chat can add six approved calls without repeating a message',async()=>{
 const s=newChat(null,'Hi','codex');let n=0
 s.calls=13;const e=new Conversation(s,()=>{},async()=>({type:'answer',text:'answer '+ ++n}))
 e.start();await wait(s,'answered')
 assert.throws(()=>e.act('followup','Again'))
 e.act('extend');assert.equal(n,1);assert.equal(s.limit,20)
 e.act('followup','Again');await wait(s,'answered');assert.equal(n,2)
})
test('only explicit file operations rename or delete, keep modes, detect races and undo under umask 077',t=>{
 const s=fixture(t),root=s.project.root,from=root+'/one.ts'
 fs.chmodSync(from,0o751)
 for(const to of ['two.ts','ONE.ts','../bad.ts','secret.json',''])assert.throws(()=>stageFiles(s,[{from:'one.ts',to}]))
 Object.assign(s,stageFiles(s,[{from:'one.ts',to:'lib/new.ts'},{from:'two.ts',to:null}]))
 assert.equal(changed(s).length,3)
 const mask=process.umask(0o077)
 try{install(s)}finally{process.umask(mask)}
 assert.equal(fs.statSync(root+'/lib').mode&0o777,0o755)
 assert.equal(fs.statSync(root+'/lib/new.ts').mode&0o777,0o751)
 assert(!fs.existsSync(root+'/two.ts'));assert(!fs.existsSync(from))
 fs.writeFileSync(from,'other');assert.throws(()=>install(s,true));fs.unlinkSync(from)
 install(s,true);assert.equal(fs.statSync(from).mode&0o777,0o751);assert.equal(fs.readFileSync(root+'/two.ts','utf8'),'second')
})
test('replanning a deletion invalidates approval if the source was changed',t=>{
 const s=fixture(t)
 Object.assign(s,stageFiles(s,[{from:'one.ts',to:null}]))
 fs.writeFileSync(s.project.root+'/one.ts','user version');refreshDraft(s)
 assert.deepEqual(s.operations,[]);assert.deepEqual(changed(s),[])
})
test('password reset references and the Swift API key picker survive reading, editing and apply',async t=>{
 const swift=fs.readFileSync(new URL('../Trio.swift',import.meta.url),'utf8')
 const fields='  password: newPassword,\n  token: accessToken,'
 assert(!sensible(fields))
 assert(!sensible('"OPENAI_API_KEY" : "ANTHROPIC_API_KEY"','Trio.swift'))
 const s=fixture(t,{'reset-password.tsx':'submit({\n  ...values,\n})','Trio.swift':swift,'client.py':'token = accessToken\n'})
 assert.equal(snapshot(s,'Trio.swift'),swift)
 assert.equal(snapshot(s,'client.py'),'token = accessToken\n')
 const e=new Pipeline(s,()=>{},async()=>{
  if(s.phase==='plan')return plan(task(['reset-password.tsx','Trio.swift']))
  if(s.phase==='review')return review
  return work({path:'reset-password.tsx',before:'  ...values,',after:fields},
   {path:'Trio.swift',before:'import Cocoa',after:'import Cocoa // test'})
 })
 e.start();await wait(s,'approve');e.act('accept',s.plan);await wait(s,'ready')
 assert.equal(s.calls,3)
 e.act('apply',s.id)
 assert.equal(fs.readFileSync(s.project.root+'/reset-password.tsx','utf8'),'submit({\n'+fields+'\n})')
 assert.match(fs.readFileSync(s.project.root+'/Trio.swift','utf8'),/^import Cocoa \/\/ test/)
})
test('plain settings are file-aware and real credential formats stay blocked',t=>{
 const setting='password: newPassword'
 for(const name of ['app.py','app.tsx','App.swift','notes.md'])assert.equal(sensible(setting,name),false,name)
 for(const name of ['.env','.env.local','test.ini','test.yaml','test.yml','test.properties','test.xcconfig','test.toml']){
  assert(sensible(setting,name),name)
 }
 for(const name of ['app.py','App.swift','test.yml']){
  assert(sensible('const password = "private-value"',name))
  assert(sensible('data.password = "private-value"',name))
  assert(sensible('let value = "sk-proj-'+'x'.repeat(25)+'"',name))
  assert(sensible('"OPENAI_API_KEY": "actual-private-value"',name))
 }
 const s=fixture(t,{'app.py':setting,'config.yml':setting,'app.ini':'mode=local'})
 assert.throws(()=>snapshot(s,'config.yml'))
 assert.throws(()=>edit(s,[{path:'app.ini',before:'mode=local',after:'TOKEN = 0123456789abc'}],['app.ini'],['app.ini']))
 assert.throws(()=>stageFiles(s,[{from:'app.py',to:'copy.yaml'}]))
})
test('unquoted secrets stay blocked in scripts, notes and prompts while variable names pass',t=>{
 const files={'deploy.sh':'export API_TOKEN=abcdef0123456789abcd','README.md':'DB_PASSWORD=Xk29fjQ0zz81','notes.txt':'password: Xk29fjQ0zz81',
  Makefile:'API_TOKEN = abcdef0123456789abcd',Dockerfile:'ENV API_KEY=abcdef0123456789abcd'}
 const s=fixture(t,files)
 for(const [name,text] of Object.entries(files)){
  assert(sensible(text,name),name);assert(sensible(text),'prompt '+name)
  assert.throws(()=>snapshot(s,name))
 }
 assert.deepEqual(Object.keys(context(s,'plan').files),[])
 assert(sensible('my password: Xk29fjQ0zz81 please'))
 for(const text of ['password: newPassword2,','password: user1.password','token: $API_TOKEN_2024','API_TOKEN=$(get-token 12345678)']){
  for(const name of ['deploy.sh','notes.md',undefined])assert(!sensible(text,name),text)
 }
 assert(!sensible('token = sha256Digest','app.py'))
})
test('form labels and translations pass without exposing quoted credentials',()=>{
 for(const [text,name] of [['{password: "Required"}','form.ts'],['errors.password = "required"','form.ts'],['{"password":"Password"}','schema.json'],
  ['{"password": "Passwort"}','de.json'],['{"token": "Anahtarı", "password": "Şifreniz"}','locales/tr/common.json'],
  ['password: Passwort','config/locales/de.yml'],['"password" = "Contraseña";','es.lproj/Localizable.strings']])assert(!sensible(text,name),text)
 for(const [text,name] of [['{password: "Required", token: "private-value"}','form.ts'],['{"password": "Sunshine"}','settings.json'],
  ['password: "Password"','compose.yaml'],['password: Sunshine','db.yml'],['{"password": "Sunshine"}','db.json'],['password=password','app.ini'],['{"password": "Xk29fjQ0zz81"}','de.json'],['{"password": "xKqPzRtYw"}','locales/de.json'],
  ['{"password": "Passwort", "api_key": "abcd-efgh-ijkl"}','de.json'],['password = "Sunshine"','app.py']])assert(sensible(text,name),text)
})
test('the secret filter stays fast on repeated addresses, blank lines and long tokens',()=>{
 const start=performance.now()
 for(const [text,name] of [['postgres://a:','app.ts'],['\n','app.yml'],['\n',undefined],['password_','notes.md'],['a.b-','app.yml'],['token = ','notes.md']]){
  sensible(text.repeat(Math.floor(180000/text.length)),name)
 }
 assert(performance.now()-start<5000)
 assert(sensible('postgres://admin:pa/ss:word@db.example/app','app.ts'))
 assert(!sensible('postgres://localhost:5432/app','app.ts'))
})
test('a rename with no content edits leaves no draft or destination when removed',t=>{
 const s=fixture(t),op={from:'one.ts',to:'dest.ts'}
 Object.assign(s,stageFiles(s,[op]))
 s.state='approve';s.plan=plan(task([]))
 const e=new Pipeline(s,()=>{})
 e.act('unstage',{...op,id:s.id,round:s.round})
 assert.deepEqual(changed(s),[])
 assert.deepEqual(s.operations,[])
 assert.throws(()=>install(s),/Uygulanacak/)
 assert.equal(fs.readFileSync(s.project.root+'/one.ts','utf8'),'original')
 assert(!fs.existsSync(s.project.root+'/'+op.to))
})
test('remove a staged deletion during replan, keep other edits and apply safely after reopening',async t=>{
 let s=fixture(t)
 const op={from:'two.ts',to:null}
 const caller=async()=>s.phase==='plan'?plan(task(['one.ts'])):s.phase==='review'?review:
  s.round===1?work(one('original','edited')):work()
 let e=new Pipeline(s,()=>{},caller)
 e.start();await wait(s,'approve')
 e.act('accept',{...s.plan,operations:[op]});await wait(s,'ready')
 assert.throws(()=>e.act('unstage',{...op,id:s.id,round:s.round}))
 e.act('replan','keep two.ts after all');await wait(s,'approve')
 s=JSON.parse(JSON.stringify(s));e=new Pipeline(s,()=>{},caller)
 const cancel={...op,id:s.id,round:s.round}
 assert.throws(()=>e.act('unstage',{...cancel,round:1}))
 assert.throws(()=>e.act('unstage',{...cancel,to:'other.ts'}))
 const calls=s.calls
 e.act('unstage',cancel)
 assert.equal(s.calls,calls);assert.equal(s.state,'approve')
 assert.deepEqual(s.operations,[]);assert.deepEqual(changed(s),['one.ts'])
 assert.throws(()=>e.act('unstage',cancel))
 s=JSON.parse(JSON.stringify(s));e=new Pipeline(s,()=>{},caller)
 e.act('accept',s.plan);await wait(s,'ready');e.act('apply',s.id)
 assert.equal(fs.readFileSync(s.project.root+'/two.ts','utf8'),'second')
 assert.equal(fs.readFileSync(s.project.root+'/one.ts','utf8'),'edited')
})
test('removing a rename restores edits to the original path, independent of other actions',t=>{
 const s=fixture(t),op={from:'one.ts',to:'lib/name.ts'},del={from:'two.ts',to:null}
 snapshot(s,'two.ts');s.draft['two.ts']='earlier draft'
 Object.assign(s,stageFiles(s,[op,del]))
 s.draft[op.to]='edited after rename';refreshDraft(s)
 s.state='approve';s.plan=plan(task([op.to]));const e=new Pipeline(s,()=>{})
 e.act('unstage',{...op,id:s.id,round:s.round})
 assert.deepEqual(s.operations,[del]);assert.deepEqual(s.plan.tasks[0].files,[op.from])
 assert(!Object.hasOwn(s.draft,op.to));assert(!Object.hasOwn(s.base,op.to))
 assert(!Object.hasOwn(s.fileModes,op.to));assert.equal(s.draft[op.from],'edited after rename')
 e.act('unstage',{...del,id:s.id,round:s.round})
 assert.equal(s.draft[del.from],'earlier draft')
 install(s)
 assert(!fs.existsSync(s.project.root+'/'+op.to))
 assert.equal(fs.readFileSync(s.project.root+'/one.ts','utf8'),'edited after rename')
 install(s,true);assert.equal(fs.readFileSync(s.project.root+'/two.ts','utf8'),'second')
})
const compare={type:'comparison',summary:'Summary',agreement:'Common',differences:'Different'}
test('ask all preserves independent answers through restart and retries only the missing response',async t=>{
 const s=newChat(fixture(t).project,'Compare','claude',null,true)
 const calls=[]
 const caller=async(id,p,signal,images,progress,slot,api)=>{
  assert.equal(api,false);calls.push(slot)
  if(slot==='comparison'){
   assert.equal(payload(p).answers.length,3);return compare
  }
  assert(!p.includes('independent reply'))
  if(id==='grok'&&calls.filter(x=>x==='grok').length===1)throw Error('429')
  return {type:'answer',text:'independent reply '+id,sources:['one.ts']}
 }
 const e=new Conversation(s,()=>{},caller)
 e.start();await wait(s,'error')
 assert(s.issues.grok.quota);assert.equal(Object.keys(s.panelAnswers).length,2)
 const saved=JSON.parse(JSON.stringify(s)),again=new Conversation(saved,()=>{},caller)
 again.act('continue',{leader:'codex'});await wait(saved,'answered')
 assert.deepEqual(calls,['claude','codex','grok','grok','comparison'])
 assert.equal(saved.messages[1].answers.length,3);assert.equal(saved.messages[1].comparison.differences,'Different')
 assert.deepEqual(saved.draft,{})
})
test('partial comparison is explicit and shows the available respondents',async()=>{
 const s=newChat(null,'Explain','claude',null,true)
 const e=new Conversation(s,()=>{},async(id,p,signal,images,progress,slot)=>{
  if(slot==='comparison'){assert.equal(payload(p).answers.length,2);return compare}
  if(id==='grok')throw Error('429')
  return {type:'answer',text:id}
 })
 e.start();await wait(s,'error');e.act('continue',{partial:true});await wait(s,'answered')
 assert.equal(s.messages.at(-1).answers.length,2);assert.equal(s.calls,4)
})
test('subscription model choices are bounded and reported token counts are parsed from CLI envelopes',()=>{
 assert.throws(()=>preferences('codex','custom-endpoint','low'))
 assert.throws(()=>preferences('grok','grok-4.7','max'))
 const usage=[]
 const result=cliOutput('codex',[{type:'item.completed',item:{type:'agent_message',text:'response'}},{type:'turn.completed',usage:{input_tokens:20,output_tokens:5}}].map(x=>JSON.stringify(x)).join('\n'),(k,v)=>usage.push(v))
 assert.equal(result.result,'response')
 cliOutput('claude',JSON.stringify({type:'result',result:'ok',usage:{input_tokens:10,cache_read_input_tokens:3,output_tokens:6}}),(k,v)=>usage.push(v))
 assert.deepEqual(usage.map(u=>[u.input,u.output]),[[20,5],[13,6]])
})
test('API effort and 32K output reservation match the wire request, including thinking usage',async()=>{
 for(const id of ['claude','codex']){
  const q=quote(id,'test',[],'low')
  assert.equal(q.maxOutput,32768);assert(q.reserve>=327680)
  let body
  const result=await apiRequest({id,prompt:'test',key:'fixture',images:[],signal:new AbortController().signal,progress:()=>{},effort:'low'},async(_,opts)=>{
   body=JSON.parse(opts.body)
   const usage={input_tokens:90,output_tokens:14000}
   const rows=id==='claude'?[{type:'message_start',message:{usage}},{type:'message_delta',delta:{stop_reason:'max_tokens'}},{type:'message_stop'}]:[{type:'response.incomplete',response:{usage}}]
   return new Response(rows.map(r=>'data: '+JSON.stringify(r)+'\n\n').join(''))
  })
  assert.equal((body.output_config||body.reasoning).effort,'low')
  assert.equal(body.max_tokens||body.max_output_tokens,q.maxOutput)
  assert.equal(result.complete,false);assert.equal(result.usage.output,14000)
 }
})
test('Swift parser and Xcode property and storyboard checks are offline and isolated',{skip:process.platform!=='darwin'},async t=>{
 const s=fixture(t)
 s.draft={'Test.swift':'struct Example { var id: Int }','App.entitlements':'<?xml version="1.0"?><plist version="1.0"><dict/></plist>','Main.storyboard':'<document/>'}
 for(const n of Object.keys(s.draft))s.base[n]=null
 const go=()=>verify(s,'swift',new AbortController().signal)
 const good=await go()
 assert(good.ok,good.output);assert.equal(good.ran,3)
 s.draft['Test.swift']='struct Bad {'
 const bad=await go()
 assert.equal(bad.ok,false);assert.match(bad.output,/Test.swift|expected/i)
})


test('a file created outside the approved scope cannot strand other proposals or leak content',async t=>{
 const s=fixture(t)
 snapshot(s,'fresh.ts');snapshot(s,'one.ts')
 s.draft={'fresh.ts':'draft','one.ts':'safe edit'}
 fs.writeFileSync(s.project.root+'/fresh.ts','PRIVATE_ON_DISK')
 s.state='ready'
 const e=new Pipeline(s,()=>{},async(_,body)=>{
  assert(!body.includes('PRIVATE_ON_DISK'))
  if(s.phase==='plan')return plan(task([]))
  return s.phase==='work'?work():review
 })
 e.act('replan','Recheck');await wait(s,'approve')
 assert(s.conflicts['fresh.ts'].unavailable)
 e.act('accept',{...s.plan,keepDisk:['fresh.ts']});await wait(s,'ready')
 e.act('apply',s.id)
 assert.equal(fs.readFileSync(s.project.root+'/fresh.ts','utf8'),'PRIVATE_ON_DISK')
 assert.equal(fs.readFileSync(s.project.root+'/one.ts','utf8'),'safe edit')
})
test('failed check, approved sharing, correction and rerun finish before applying',{skip:process.platform!=='darwin'},async t=>{
 const s=fixture(t,{'x.json':'{"id":1}'})
 const e=new Pipeline(s,()=>{},async(_,body)=>{
  const data=payload(body)
  if(s.round===1)assert.equal(data.failedTestOutput,undefined)
  else assert.match(data.failedTestOutput,/JSON/)
  if(s.phase==='plan')return plan(task(['x.json']))
  if(s.phase==='review')return review
  return work({path:'x.json',before:data.files['x.json'],after:s.round===1?'{"id":}':'{"id":2}'})
 })
 e.start();await wait(s,'approve');e.act('accept',{...s.plan,check:'syntax'});await wait(s,'ready')
 assert.equal(s.validation.ok,false)
 e.act('replan',{note:'Fix',shareFailure:true});await wait(s,'approve')
 e.act('accept',s.plan);await wait(s,'ready')
 assert.equal(s.validation.ok,true)
 assert.equal(fs.readFileSync(s.project.root+'/x.json','utf8'),'{"id":1}')
})

