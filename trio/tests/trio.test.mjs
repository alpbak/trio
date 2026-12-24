import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {validAuth,flags,environment,execute,parseReply,modelFrom} from '../providers.mjs'
import {project,safe,sensible,edit,diff,install,snapshot} from '../files.mjs'
import {newRun,context,normalize,Pipeline} from '../pipeline.mjs'
const sandbox=t=>{
 const d=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'trio-test-')))
 t.after(()=>fs.rmSync(d,{recursive:true,force:true}))
 fs.writeFileSync(d+'/x.js','export const x=1;\n',{mode:0o755})
 fs.writeFileSync(d+'/y.js','let y=1;\n')
 return d
}
const plan={type:'plan',contract:'Paylaşılan kural',parallel:true,tasks:[{agent:'codex',job:'Değer ekle',files:['x.js']},{agent:'grok',job:'Yeni test ekle',files:['test/y.js']}]}
const work={type:'work',summary:'Güncellendi',changes:[{path:'x.js',before:'x=1',after:'x=2'}]}
const second={type:'work',summary:'Eklendi',changes:[{path:'test/y.js',before:'',after:'const y=5;\n'}]}
const review={type:'review',summary:'İnceleme tamamlandı',issues:[],checks:['test']}
const get=async (s,state)=>{
 for(let i=0;i<120;i++){if(s.state===state)return;await wait(6)}
 assert.fail(s.state+' instead of '+state+' • '+s.error)
}
test('only subscription login types can pass',()=>{
 const j=d=>({code:0,out:JSON.stringify(d)})
 assert(validAuth('codex',{code:0,out:'',err:'Logged in using ChatGPT'}))
 assert(!validAuth('codex',{code:0,out:'Logged in using an API key'}))
 assert(!validAuth('claude',j({loggedIn:true,authMethod:'api_key',apiProvider:'firstParty'})))
 assert(validAuth('claude',j({loggedIn:true,authMethod:'claude.ai',apiProvider:'firstParty',subscriptionType:'max'})))
 assert(!validAuth('grok',j({isAuthenticated:true,hasAccessToken:true})))
 assert(validAuth('grok',j({isAuthenticated:true,hasAccessToken:true,hasRefreshToken:true})))
 assert(!validAuth('grok',j({isAuthenticated:true,hasAccessToken:true,hasRefreshToken:true,authType:'api_key'})))
})
test('credential environment and paid routers excluded',()=>{
 for(const id of ['claude','grok','codex'])assert(!Object.keys(environment(id)).some(k=>/key|token|api|auth|secret|endpoint|node_options/i.test(k)))
 assert.throws(()=>flags('grok','auto'))
 assert.throws(()=>flags('grok','claude'))
 assert.throws(()=>flags('grok','grok-4.7-fast'))
 assert.equal(modelFrom('Available models:\n  * default (default)\n  grok-4.6\n  grok-4.7 (Grok)\n  gpt-5'), 'grok-4.7')
 assert.equal(modelFrom('  * default (default)\n  grok-4.7-fast'),undefined)
 assert(flags('grok','grok-4.7').includes('--no-subagents'))
 assert(flags('codex').includes('read-only'))
 assert(flags('claude').includes('--safe-mode'))
})
test('invalid assistant data and instruction-like content cannot become commands',()=>{
 assert.throws(()=>parseReply('please run this'))
 assert.throws(()=>parseReply('{}'))
 assert.equal(parseReply('{"type":"ask","question":"<b>?"}').type,'ask')
 assert.throws(()=>normalize({...plan,tasks:[{...plan.tasks[0],agent:'shell'},plan.tasks[1]]}))
 assert.throws(()=>normalize({...plan,tasks:[{...plan.tasks[0],files:['../../outside.md']},plan.tasks[1]]}))
})
test('Git scope, ignored files, links and potential secrets',t=>{
 const d=sandbox(t)
 const git=(...args)=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null','-C',d,...args],{stdio:'pipe'})
 git('init','-q')
 fs.writeFileSync(d+'/.env','not shared');fs.writeFileSync(d+'/.gitignore','ignored.js\n')
 fs.writeFileSync(d+'/ignored.js','1')
 fs.writeFileSync(d+'/keys.json','{}')
 fs.writeFileSync(d+'/conf.js','const password = "verylongpassword";')
 git('add','x.js')
 assert.deepEqual(project(d).files,['x.js'])
 const p=project(d,true)
 assert.deepEqual(p.files,['conf.js','x.js','y.js'])
 const s=newRun(p,'İncele')
 assert(!Object.hasOwn(context(s,'plan').files,'conf.js'))
 assert(sensible('sk-proj-'+'a'.repeat(23)))
 for(const n of ['../outside.js','.git/hooks/x.js','~/.env','/path.md','stuff/../x.txt','private.pem','a\\b.ts','node_modules/t.ts','secret.json'])assert(!safe(n),n)
 fs.symlinkSync(d,d+'/link')
 assert.throws(()=>snapshot(s,'link/z.js'))
 fs.symlinkSync(d+'/x.js',d+'/z.js')
 assert.throws(()=>snapshot(s,'z.js'))
})
test('shared files force sequential work',()=>{
 assert(!normalize({...plan,tasks:[plan.tasks[0],{...plan.tasks[1],files:['X.js']}]}).parallel)
 assert(!normalize({...plan,tasks:[plan.tasks[0],{...plan.tasks[1],agent:'codex'}]}).parallel)
})
test('parallel tasks ask, resume, share prior results, review and undo on disk',async t=>{
 const d=sandbox(t),s=newRun(project(d),'Küçük bir görev')
 let asked=false,concurrent=0,high=0,reviewed=false
 const e=new Pipeline(s,()=>{assert(s.state!=='ask'||s.asks.length)},async (id,prompt)=>{
  if(s.phase==='plan')return plan
  if(s.phase==='review'){
   reviewed=prompt.includes('x=2')&&prompt.includes('const y=5')&&prompt.includes('Benim kararım')
   return review
  }
  concurrent++;high=Math.max(high,concurrent);await wait(12);concurrent--
  if(id==='grok')return second
  if(!asked){asked=true;return {type:'ask',question:'Nasıl?',options:['Örnek']}}
  return work
 })
 e.start();await get(s,'approve')
 assert.throws(()=>e.act('apply',s.id))
 e.act('accept',s.plan);await get(s,'ask')
 assert.equal(high,2);assert(s.done[1]);assert(!fs.existsSync(d+'/test/y.js'))
 e.act('answer','Benim kararım');await get(s,'ready')
 assert(reviewed);assert(diff(s,'x.js').includes('+export const x=2;'));assert.equal(s.calls,5)
 assert.equal(fs.readFileSync(d+'/x.js','utf8'),'export const x=1;\n')
 e.act('apply',s.id)
 assert.equal(fs.readFileSync(d+'/x.js','utf8'),'export const x=2;\n')
 assert(fs.existsSync(d+'/test/y.js'));assert(fs.statSync(d+'/x.js').mode&0o100)
 e.act('undo',s.id)
 assert.equal(fs.readFileSync(d+'/x.js','utf8'),'export const x=1;\n');assert(!fs.existsSync(d+'/test/y.js'))
})
test('apply and undo stop for concurrent edits; no partial write',t=>{
 const d=sandbox(t),s=newRun(project(d),'Düzenle')
 const seen=Object.keys(context(s,'0').files)
 Object.assign(s.draft,edit(s,[...second.changes,...work.changes],seen))
 fs.writeFileSync(d+'/x.js','Elle değişti')
 assert.throws(()=>install(s));assert(!fs.existsSync(d+'/test/y.js'))
 fs.writeFileSync(d+'/x.js',s.base['x.js']);install(s)
 fs.writeFileSync(d+'/test/y.js','sonraki sürüm')
 assert.throws(()=>install(s,true))
 assert.equal(fs.readFileSync(d+'/test/y.js','utf8'),'sonraki sürüm')
})
test('stale, empty, unapproved and ambiguous replacements rejected',t=>{
 const d=sandbox(t),s=newRun(project(d),'Düzenle')
 assert.throws(()=>edit(s,work.changes,[]))
 assert.throws(()=>edit(s,work.changes,['x.js'],['y.js']))
 for(const before of ['absent','x',''])assert.throws(()=>edit(s,[{path:'x.js',before,after:'z'}],['x.js']))
 assert.throws(()=>edit(s,[{path:'x.js',before:s.base['x.js'],after:''}],['x.js']))
})
test('paused generations with late replies cannot advance a run',async t=>{
 const s=newRun(project(sandbox(t)),'Durdur')
 const e=new Pipeline(s,()=>{},async()=>{await wait(30);return plan})
 e.start();e.pause();await wait(55);assert.equal(s.state,'paused');assert(!s.plan)
 e.act('note','Değişen gereksinim');await get(s,'approve');assert(s.notes.length===1)
 e.act('cancel');assert.equal(s.state,'cancelled');assert.throws(()=>e.act('resume'))
})
test('rate limit errors do not trigger a retry or provider fallback',async t=>{
 const s=newRun(project(sandbox(t)),'Limit'),e=new Pipeline(s,()=>{},async()=>{throw Error('Limit')})
 e.start();await get(s,'error');assert.equal(s.calls,1);assert.equal(s.error,'Limit')
 s.calls=s.limit;e.act('resume');await get(s,'error');assert.equal(s.calls,14)
})
test('pausing terminates a live child process',async t=>{
 const cwd=sandbox(t),c=new AbortController()
 const r=execute(process.execPath,['-e','setTimeout(()=>{},5000)'],{cwd,signal:c.signal,env:environment('codex')})
 setTimeout(()=>c.abort(),70);await assert.rejects(r,/Durduruldu/)
})
