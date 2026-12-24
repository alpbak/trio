import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {sensible,project,snapshot,current,edit} from '../files.mjs'
import {context,request,newRun,Pipeline} from '../pipeline.mjs'
import {newChat,Conversation} from '../conversation.mjs'

function fixture(t){
 const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'trio-privacy-')))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 fs.writeFileSync(path.join(dir,'deploy.sh'),'echo clean')
 fs.writeFileSync(path.join(dir,'index.ts'),'const version = 1')
 return newRun(project(dir),'Explain the files')
}
const reopen=s=>JSON.parse(JSON.stringify(s))
const secret='export API_TOKEN=abcdef0123456789abcd'
const inspect=(s,slot='plan')=>JSON.parse(request(s,slot,context(s,slot)).split('\n').at(-1))

test('quoted credential values stay blocked in ordinary JSON, shell, config and prompts',t=>{
 const cases=[
  ['settings.json','{"database":{"password":"password"}}'],
  ['config.json','{"password":"Password 123 for test"}'],
  ['app.json','{"token":"Required"}'],
  ['config.ini','password="Optional"'],
  ['settings.json','{"password":"a long example"}'],
  ['deploy.sh','export DB_PASSWORD="test"'],
  ['seed.js','const user = {password:"password"}'],
  ['deploy.sh','export DB_PASSWORD="password"'],
  ['tools.sh',"export TOKEN='Required'"],
  ['Dockerfile','ENV PASSWORD="Password"'],
  ['locales/scripts.sh','DB_PASSWORD="Sunshine"'],
  ['seeds.ts','const password = "password"'],
  ['locales/en.json','{"api_key":"Password"}'],
  ['credentials.yml','password: Required'],
  ['README.md','password: "Password"'],
  [undefined,'password: "Password"']
 ]
 for(const [file,text] of cases)assert(sensible(text,file),file??'prompt')
 const s=fixture(t)
 assert.throws(()=>edit(s,[{path:'deploy.sh',before:'echo clean',after:'export DB_PASSWORD="password"'}],['deploy.sh']))
 assert.throws(()=>newChat(null,cases.at(-1)[1],'claude'))
})

test('label exceptions stay scoped to form fields, schemas and localization resources',()=>{
 for(const [file,text] of [
  ['form.ts','{password: "Required"}'],['auth.tsx','errors.password = "required"'],
  ['forms/signup.schema.json','{"password":"Password"}'],
  ['schema.json','{"password":"Password"}'],['de.json','{"password":"Passwort"}'],
  ['locales/tr/common.json','{"password":"Şifreniz"}'],['config/locales/de.yml','password: Passwort'],
  ['en.lproj/Localizable.strings','"password" = "Password";']
 ])assert(!sensible(text,file),file)
 assert(sensible('{password: "Required", token: "private-value"}','form.ts'))
 assert(sensible('{"password":"Passwort", "api_key":"private-value"}','de.json'))
})

test('numbered identifiers work in questions and documentation without exempting literal settings',()=>{
 for(const name of ['oauth2Token','sha256Digest','base64EncodedToken']){
  for(const text of [`Why is token: ${name}, used here?`,`token = ${name}`,`token: ${name}.`]){
   for(const file of [undefined,'README.md','guide.mdx','notes.txt'])assert(!sensible(text,file),text)
   assert.doesNotThrow(()=>newChat(null,text,'claude'))
  }
  assert(sensible(`token: ${name}`,'settings.yaml'))
  assert(sensible(`export API_TOKEN=${name}`,'deploy.sh'))
  assert(sensible(`API_TOKEN=${name}`))
 }
 for(const value of ['Xk29fjQ0zz81','abcdef0123456789abcd']){
  for(const file of [undefined,'README.md','deploy.sh'])assert(sensible('token: '+value,file))
 }
})

test('reopened snapshots are rescanned in context without rewriting safe snapshots or prior work',t=>{
 const saved=fixture(t)
 saved.base={'deploy.sh':secret,'index.ts':'prior version'}
 const s=reopen(saved)
 assert.throws(()=>snapshot(s,'deploy.sh'))
 const p=inspect(s)
 assert.deepEqual(p.skipped,['deploy.sh'])
 assert.equal(p.files['index.ts'],'prior version')
 assert(!JSON.stringify(p).includes(secret))
 assert.deepEqual(s.base,saved.base)
 s.plan={tasks:[{agent:'claude',files:['deploy.sh'],job:'Check'}]}
 assert.throws(()=>context(s,'0'))
})

test('older drafts, removed lines and conflicts cannot reintroduce filtered material in outgoing patches',t=>{
 for(const [before,after] of [['echo clean',secret],[secret,'echo clean'],[secret,null]]){
  const s=fixture(t)
  s.base['deploy.sh']=before;s.draft['deploy.sh']=after
  if(after===secret)assert.throws(()=>current(s,'deploy.sh'))
  for(const slot of ['plan','review'])assert.throws(()=>inspect(reopen(s),slot),/hassas|gizli/i)
 }
 for(const [before,proposed] of [[secret,'clean'],['clean',secret]]){
  const s=fixture(t)
  s.conflicts={'deploy.sh':{before,proposed}}
  assert.throws(()=>inspect(reopen(s)),/hassas|gizli/i)
 }
})

test('saved text and review evidence are checked before any subscription or API call',async t=>{
 const cases=[{prompt:secret},{notes:[secret]},{sharedFailure:secret},{previousReview:{issues:[secret]}},{done:{0:{summary:secret}}}]
 for(const fields of cases){
  const s=reopen({...fixture(t),...fields})
  let calls=0
  const e=new Pipeline(s,()=>{},async()=>{calls++;throw Error('unexpected provider')})
  e.start('plan')
  await delay(10)
  assert.equal(s.state,'error')
  assert.equal(calls,0);assert.equal(s.calls,0)
  assert(!s.error.includes(secret))
 }
})

test('old chat messages and stored panel answers are checked before reuse',async()=>{
 for(const panel of [false,true]){
  const s=reopen(newChat(null,'Help','claude',null,panel))
  if(panel)s.panelAnswers=Object.fromEntries(['claude','codex','grok'].map(who=>[who,{who,text:secret}]))
  else s.messages.unshift({who:'you',text:secret})
  let calls=0
  const chat=new Conversation(s,()=>{},async()=>{calls++;throw Error('unexpected provider')})
  chat.start()
  await delay(10)
  assert.equal(s.state,'error')
  assert.equal(calls,0);assert.equal(s.calls,0)
 }
})

test('resuming a file-backed session skips filtered context and blocks assigned sensitive files',async t=>{
 for(const assigned of [false,true]){
  const run=fixture(t)
  run.base={'deploy.sh':secret,'index.ts':'prior version'}
  if(assigned){
   run.phase='work'
   run.plan={tasks:[{agent:'claude',job:'Review',files:['deploy.sh']}]}
  }
  const file=path.join(run.project.root,'saved.json')
  fs.writeFileSync(file,JSON.stringify(run))
  const s=JSON.parse(fs.readFileSync(file,'utf8'))
  const outbound=[]
  const engine=new Pipeline(s,()=>{},async(_,prompt)=>{
   outbound.push(prompt)
   return {type:'plan',contract:'Explain the code',tasks:[{agent:'codex',job:'Explain',files:[]}]}
  })
  engine.act('continue',{})
  await delay(10)
  if(assigned){
   assert.equal(s.state,'error')
   assert.equal(s.calls,0)
   assert.deepEqual(outbound,[])
  }else{
   assert.equal(s.state,'approve',s.error)
   assert.equal(outbound.length,1)
   assert(!outbound[0].includes(secret))
   const sent=JSON.parse(outbound[0].split('\n').at(-1))
   assert.deepEqual(sent.files,{'index.ts':'prior version'})
   assert.deepEqual(sent.skipped,['deploy.sh'])
  }
  assert.equal(s.base['deploy.sh'],secret)
 }
})
