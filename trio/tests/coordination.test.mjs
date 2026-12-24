import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {newRun,Pipeline,normalize,nextBatch,request} from '../pipeline.mjs'
import {project} from '../files.mjs'
import {Conversation,newChat} from '../conversation.mjs'
import {isLimit} from '../activity.mjs'
const task=(agent,file,serial=false)=>({agent,job:'Edit '+file,files:[file],serial})
const make=(...tasks)=>({type:'plan',parallel:true,contract:'Together',tasks})
const plan=make(task('claude','a.js'),task('codex','b.js'),task('grok','c.js'),task('codex','d.js'))
const review={type:'review',summary:'review',checks:[],issues:[]}
const complete=(changes=[])=>({type:'work',summary:'Done',changes})
const wait=async(s,state)=>{
 for(let i=0;i<300&&s.state!==state;i++)await delay(8)
 assert.equal(s.state,state,s.error||s.history?.at(-1)?.msg)
}
function fixture(t,repo=false){
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'trio-run-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const git=(...a)=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null','-c','user.name=Test','-c','user.email=test@example.invalid','-c','commit.gpgsign=false','-C',root,...a],{encoding:'utf8',env:{PATH:'/usr/bin:/bin',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null'}})
 for(const f of ['a','b','c'])fs.writeFileSync(path.join(root,f+'.js'),'old')
 if(repo){git('init','-q');git('add','.');git('commit','-qm','Fixture')}
 return {s:newRun(project(root),'Test',{lang:'en'}),root,git}
}
test('task bounds, explicit order, case collisions, same-agent queue, barriers and three-way batch',()=>{
 for(const n of [1,2,3,12])assert.equal(normalize(make(...Array(n).fill(plan.tasks[0]))).tasks.length,n)
 for(const n of [0,13])assert.throws(()=>normalize(make(...Array(n).fill(plan.tasks[0]))))
 const p=normalize(make(...plan.tasks,task('grok','E.js',true),task('claude','f.js')))
 const s={plan:p,done:{}}
 assert.deepEqual(nextBatch(s),['0','1','2'])
 s.done={0:{},1:{},2:{}};assert.deepEqual(nextBatch(s),['3'])
 s.done[3]={};assert.deepEqual(nextBatch(s),['4'])
 s.done[4]={};assert.deepEqual(nextBatch(s),['5'])
 const q=normalize(make(task('grok','a.js'),task('codex','A.js'),task('claude','b.js')))
 assert.deepEqual(nextBatch({plan:q,done:{}}),['0','2'])
})
test('a quota failure completes independent work and reassigns only pending tasks with a note, even after reload',async t=>{
 const {s}=fixture(t)
 const calls=[]
 const stub=async(id,body)=>{
  calls.push(id)
  if(s.phase==='plan')return plan
  if(id==='codex')throw Error('429 too many requests')
  await delay(15);return complete()
 }
 const pipe=new Pipeline(s,()=>{},stub)
 pipe.start();await wait(s,'approve')
 pipe.act('accept',s.plan);await wait(s,'error')
 assert(s.issues[1].quota);assert.deepEqual(Object.keys(s.done),['0','2'])
 const saved=JSON.parse(JSON.stringify(s))
 const p=new Pipeline(saved,()=>{},async(id,body)=>{
  calls.push(id);assert.match(body,/preserve data/)
  return saved.phase==='review'?review:complete()
 })
 assert.throws(()=>p.act('continue',{assignments:{0:'codex'}}))
 p.act('continue',{leader:'grok',assignments:{1:'claude',3:'grok'},note:'preserve data'})
 await wait(saved,'ready')
 assert.equal(saved.calls,7);assert.equal(calls.filter(x=>x==='codex').length,1)
 assert.deepEqual(saved.usage,{claude:3,codex:1,grok:3})
})
test('limit detection and leader switching also work for chat after interruption',async t=>{
 assert(isLimit('Rate limit reached'));assert(isLimit('429 Too Many Requests'));assert(isLimit('usage cap exceeded'))
 assert(!isLimit('File limit is 3 MB'))
 const {s}=fixture(t)
 const r=newChat(s.project,'Say hello','claude');r.lang='en'
 const events=[]
 const e=new Conversation(r,x=>{if(x?.type==='activity')events.push(x.stage)},async(id,p,signal,images,progress)=>{
  if(id==='claude')throw Error('Rate limit reached')
  assert.equal(id,'codex');assert.match(p,/in English/);assert.match(p,/politely/)
  progress('waiting');progress('receiving',90)
  return {type:'answer',text:'Hello'}
 })
 e.start();await wait(r,'error')
 assert.equal(r.calls,1);assert(r.issues.chat.quota)
 e.act('continue',{leader:'codex',note:'politely'});await wait(r,'answered')
 assert.deepEqual(r.usage,{claude:1,codex:1})
 assert.deepEqual(events,['auth','auth','waiting','receiving'])
 s.taskCount=5;s.available=['grok','claude']
 const text=request(s,'plan',{})
 assert.match(text,/exactly 5/);assert.match(text,/in English/);assert.match(text,/grok, claude/)
})
test('parallel Git tasks run in different registered worktrees and leave the working tree clean through review',async t=>{
 const {s,root,git}=fixture(t,true)
 const before=git('rev-parse','HEAD')
 const proposal=make(task('claude','a.js'),task('grok','d.js'),task('codex','a.js',true))
 const paths=new Set()
 const e=new Pipeline(s,()=>{},async(id,body)=>{
  if(s.phase==='plan')return proposal
  if(s.phase==='review')return review
  const active=Object.values(s.trees)
  for(const p of active){paths.add(p);assert(fs.existsSync(path.join(p,'.git')));assert(git('worktree','list').includes(p))}
  assert.equal(fs.readFileSync(root+'/a.js','utf8'),'old')
  const n=id==='grok'?'d.js':'a.js'
  if(id==='codex')assert.equal(JSON.parse(body.split('\n').at(-1)).files[n],'new')
  await delay(15)
  return complete([{path:n,before:id==='codex'?'new':id==='grok'?'':'old',after:id==='codex'?'final':'new'}])
 })
 e.start();await wait(s,'approve')
 e.act('accept',{...s.plan,worktrees:true});await wait(s,'ready')
 assert.equal(paths.size,3)
 assert.match(s.patches[0][0].patch,/\+new/)
 assert.match(s.patches[2][0].patch,/-new/)
 assert.equal(s.draft['a.js'],'final')
 assert.equal(git('status','--porcelain'),'')
 assert.equal(git('worktree','list','--porcelain').match(/^worktree /gm).length,1)
 e.act('apply',s.id);assert.equal(fs.readFileSync(root+'/a.js','utf8'),'final')
 e.act('undo',s.id);assert.equal(git('status','--porcelain'),'');assert.equal(before,git('rev-parse','HEAD'))
})
test('Git checkout refuses dirty state, and pause releases active trees without waiting for a late model',async t=>{
 const {s,root,git}=fixture(t,true)
 const e=new Pipeline(s,()=>{},async()=>s.phase==='plan'?make(plan.tasks[0]):new Promise(resolve=>setTimeout(()=>resolve(complete()),60)))
 e.start();await wait(s,'approve')
 fs.writeFileSync(root+'/a.js','unrelated')
 assert.throws(()=>e.act('accept',{...s.plan,worktrees:true}),/temiz/)
 assert.equal(s.state,'approve')
 fs.writeFileSync(root+'/a.js','old');e.act('accept',{...s.plan,worktrees:true})
 assert.equal(Object.keys(s.trees).length,1)
 e.pause();await delay(80)
 assert.equal(git('worktree','list','--porcelain').match(/^worktree /gm).length,1)
 assert.equal(s.state,'paused');assert.deepEqual(s.done,{})
})

test('a retry after a local request cap needs approval and accepts a new leader',async t=>{
 const {s}=fixture(t)
 const calls=[]
 s.calls=s.limit
 const e=new Pipeline(s,()=>{},async(id,body)=>{
  calls.push(id);assert.match(body,/narrow scope/);return make(plan.tasks[2])
 })
 e.start();await wait(s,'error')
 assert.equal(s.issues.plan.quota,false)
 assert.throws(()=>e.act('continue',{leader:'grok',note:'narrow scope'}))
 assert.deepEqual(s.notes,[]);assert.deepEqual(calls,[])
 e.act('continue',{leader:'grok',note:'narrow scope',more:true})
 await wait(s,'approve')
 assert.equal(s.limit,20);assert.deepEqual(calls,['grok'])
})
test('reviewed worktree drafts cannot be applied on a different commit',async t=>{
 const {s,git,root}=fixture(t,true)
 const e=new Pipeline(s,()=>{},async()=>s.phase==='plan'?make(plan.tasks[0]):s.phase==='review'?review:complete([{path:'a.js',before:'old',after:'new'}]))
 e.start();await wait(s,'approve')
 e.act('accept',{...s.plan,worktrees:true});await wait(s,'ready')
 git('commit','--allow-empty','-qm','New HEAD')
 assert.throws(()=>e.act('apply',s.id),/HEAD/)
 assert.equal(s.state,'ready')
 assert.equal(fs.readFileSync(root+'/a.js','utf8'),'old')
})
test('a later task restoring original content has its own review patch',async t=>{
 const {s,git}=fixture(t,true)
 const e=new Pipeline(s,()=>{},async id=>{
  if(s.phase==='plan')return make(plan.tasks[0],task('grok','a.js'))
  if(s.phase==='review')return review
  return complete([{path:'a.js',before:id==='claude'?'old':'new',after:id==='claude'?'new':'old'}])
 })
 e.start();await wait(s,'approve')
 e.act('accept',{...s.plan,worktrees:true});await wait(s,'ready')
 assert.match(s.patches[1][0].patch,/\+old/)
 assert.equal(git('status','--porcelain'),'')
})

