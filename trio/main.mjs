import {modelChoices} from './activity.mjs'
import {cleanInterrupted} from './worktrees.mjs'
import {ProjectMemory,memoryProject} from './memory.mjs'
import {newChat,toChat,canAnswer,Conversation} from './conversation.mjs'
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import {Hybrid} from './hybrid.mjs'
import {dataDir,login,status,names,generate} from './providers.mjs'
import {project,changed,diff,demand,conflictPatch} from './files.mjs'
import {Pipeline,newRun,sample,independent} from './pipeline.mjs'
process.umask(0o077)
const dir=path.join(dataDir,'Sessions')
fs.mkdirSync(dir,{recursive:true,mode:0o700})
let engine, picked, accounts={}, auth, checked=false, syncing=false, locked=false
const catalog=new Map()
const hybrid=new Hybrid(dataDir,()=>render())
const languagePath=path.join(dataDir,'Language')
let lang='tr'
try{if(fs.readFileSync(languagePath,'utf8')==='en')lang='en'}catch{}
const available=()=>Object.keys(names).filter(id=>accounts[id]?.ok)
function prepare(s){s.lang=lang;s.available=available();return s}
const memory=new ProjectMemory(path.join(dataDir,'Memory'))
const lastPath=path.join(dataDir,'LastProject.json')
const activeProject=()=>engine?memoryProject(engine.s):picked
const readSession=id=>JSON.parse(fs.readFileSync(filename(id),'utf8'))
function rememberSelection(p){
 if(!p){if(fs.existsSync(lastPath))fs.unlinkSync(lastPath);return}
 const stat=fs.statSync(p.root,{bigint:true})
 fs.writeFileSync(lastPath+'.tmp',JSON.stringify({root:p.root,dev:String(stat.dev),ino:String(stat.ino)}),{mode:0o600})
 fs.renameSync(lastPath+'.tmp',lastPath)
}
function openMemory(p){
 if(!p?.root)return
 memory.open(p,()=>[...catalog.values()].filter(item=>item.root===p.root).sort((a,b)=>a.time-b.time).slice(-100).map(item=>readSession(item.id)))
}
function select(p){
 openMemory(p)
 rememberSelection(p)
 picked=p
}
function memoryView(p,full=false){
 if(!p?.root)return null
 try{
  const db=memory.read(p)
  if(!db)return null
  return {name:p.name,root:p.root,rev:db.rev,enabled:db.enabled,auto:db.auto,count:db.rows.length,
   rows:full?db.rows.map(({key,...r})=>({...r,available:catalog.has(r.session)})):undefined}
 }catch(e){return {name:p.name,root:p.root,error:e.message}}
}
const send=obj=>process.stdout.write(JSON.stringify(obj)+'\n')
const filename=id=>path.join(dir,id+'.json')
// Index both forms so Turkish I/İ and English words like API work in either UI.
function searchForms(value){
 const text=value.normalize('NFC')
 return [text.toLocaleLowerCase('tr-TR'),text.toLowerCase()]
}
function interrupted(s){
 if(s.localPending)return 'ready'
 if(s.opinionPending)return 'answered'
 return s.asks?.length?'ask':'paused'
}
function summary(s){
 const name=s.site?new URL(s.site.url).hostname:s.project.name
 return {root:s.project?.root,mode:s.mode,id:s.id,time:s.time,name,prompt:s.prompt.slice(0,70),state:s.state,
  search:searchForms([name,s.prompt,s.messages?.[0]?.text||''].join('\n')),quota:Object.values(s.issues||{}).some(x=>x.quota)}
}
for(const file of fs.readdirSync(dir)){
 if(/^[0-9a-f-]{36}\.json$/.test(file)){
  try{const s=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));if(s.id+'.json'===file){
   if(s.state==='running')s.state=interrupted(s)
   catalog.set(s.id,summary(s))
  }}catch{}
 }
}
// Reopen the last explicitly selected folder only if it is still the same directory.
try{
 if(fs.existsSync(lastPath)){
  const last=JSON.parse(fs.readFileSync(lastPath,'utf8'))
  const stat=fs.statSync(last.root,{bigint:true})
  if(String(stat.dev)===last.dev&&String(stat.ino)===last.ino&&fs.realpathSync(last.root)===last.root){
   const p=project(last.root);openMemory(p);picked=p
  }
 }
}catch{}
function write(event){
 const s=engine?.s
 if(event?.type==='activity'){
  if(s)send({kind:'activity',id:s.id,...event})
  return
 }
 if(s&&!s.demo){
  const f=filename(s.id)
  fs.writeFileSync(f+'.tmp',JSON.stringify(s),{mode:0o600})
  fs.renameSync(f+'.tmp',f);catalog.set(s.id,summary(s))
  if(event)try{memory.record(s,event)}catch(e){send({kind:'error',text:'Hafıza güncellenemedi. '+e.message})}
 }
 render()
}
const describe=p=>p&&{...p,files:undefined,count:p.files.length}
function render(){
 const s=engine?.s
 send({kind:'state',lang,accounts,modelChoices,hybrid:hybrid.status(activeProject()?.root||'',s?.id),checked,syncing,login:auth?.id||null,locked,
  memory:memoryView(activeProject()),recent:[...catalog.values()].sort((a,b)=>b.time-a.time).slice(0,80).map(({root,search,...info})=>info),project:describe(picked)||null,
  run:s?{...s,chat:undefined,canAnswer:canAnswer(s),conflicts:Object.keys(s.conflicts||{}),unavailable:Object.keys(s.conflicts||{}).filter(n=>s.conflicts[n].unavailable),sharedFailure:undefined,previousReview:undefined,project:describe(s.project),base:undefined,draft:undefined,beforeDelete:undefined,patches:undefined,patchNames:Object.fromEntries(Object.entries(s.patches||{}).map(([k,patches])=>[k,patches.map(p=>p.name)])),trees:undefined,reads:undefined,notes:undefined,
   changes:changed(s).map(n=>({name:n,added:s.base[n]===null,deleted:s.draft[n]===null}))}:null})
}
async function refresh(){
 syncing=true;render()
 try{
  const arr=await Promise.all(Object.keys(names).map(async id=>[id,await status(id)]))
  accounts=Object.fromEntries(arr)
 }finally{syncing=false;render()}
}
function allowed(agent){
 demand(checked,'Önce abonelik ve ek kullanım ayarlarını doğrula.')
 demand(!syncing&&!auth&&(agent?[agent]:Object.keys(names)).every(id=>accounts[id]?.ok),agent?'Seçili hesabı bağla ve durumunu yenile.':'Önce üç hesabı da bağla ve durumlarını yenile.')
}
const idle=()=>demand(engine?.s.state!=='running'&&!locked,'Önce çalışan görevi duraklat.')
function attach(s){
 const caller=(agent,prompt,signal,images,progress,slot,api)=>{
  const pref=s.plan?.tasks?.[slot]||{}
  const update=(stage,data)=>{
   if(stage!=='tokens')return progress(stage,data)
   if(signal.aborted||engine?.s!==s)return
   s.tokens??={}
   const t=s.tokens[agent]??={input:0,output:0}
   t.input+=data.input;t.output+=data.output
   if(pref.agent===agent){
    const u=pref.tokens??={input:0,output:0}
    u.input+=data.input;u.output+=data.output
    if(data.model)u.model=data.model
   }
  }
  if(!api)return generate(agent,prompt,signal,images,update,pref)
  demand(checked&&engine?.s===s&&!s.allAgents,'API_EXPIRED')
  return hybrid.call(s,slot,agent,prompt,signal,images,update,pref.effort||'medium')
 }
 engine=s.mode==='chat'?new Conversation(s,write,caller,undefined,memory,start=>{
  attach(s)
  if(start)engine.start()
  else engine.mark('trio','Plan hazır. Görevleri ve dosyaları değiştirebilirsin.',{type:'progress'})
 }):new Pipeline(s,write,caller,memory)
}
// Re-read the folder before planning. A changed list needs a fresh look at the scope.
function rescan(s){
 const src=s.project
 demand(src.root,'Plan için önce projeni bu sohbete ekle.')
 const now=project(src.root,src.others),same=now.files.join('\n')===src.files.join('\n')
 s.project=now
 if(!same){render();throw Error('Dosya listesi değişti. Yeni kapsamı kontrol edip tekrar başlat.')}
}
function load(s){
 engine?.halt()
 if(!s){engine=null;render();return}
 openMemory(s.project)
 prepare(s)
 cleanInterrupted(s)
 attach(s)
 if(s.state==='running'){
  s.state=interrupted(s);s.active=[]
  if(s.opinionPending)s.opinionError='Yanıt durduruldu.'
  delete s.localPending;delete s.opinionPending
  engine.mark('trio',s.state==='ready'?'Yerel kontrol durdu. Önceki taslak korundu.':'Kesilen çalışma duraklatıldı.',s.mode==='chat'?null:{type:'progress'})
 }else render()
}
async function handle({action:a,value:v}){
 if(a==='apiDecision'){hybrid.decide(v);render();return}
 if(a==='apiSettings'||a==='apiFile'){
  idle()
  if(a==='apiFile')hybrid.pick(v.id,v.file)
  else hybrid.save(activeProject()?.root||'',v)
  render();send({kind:'apiSaved',file:a==='apiFile'});return
 }
 if(a==='language'){
  demand(v==='tr'||v==='en','Language')
  fs.writeFileSync(languagePath+'.tmp',v,{mode:0o600});fs.renameSync(languagePath+'.tmp',languagePath)
  lang=v
  if(engine)engine.s.lang=lang
  render();return
 }
 if(a==='init'||a==='refresh'){if(!syncing&&!auth)await refresh();return}
 if(a==='authCancel'){auth?.control.abort();return}
 if(a==='login'){
  idle();demand(!auth&&!syncing&&Object.hasOwn(names,v),'Bir bağlantı işlemi sürüyor.')
  checked=false;auth={id:v,control:new AbortController()};render()
  try{await login(v,auth.control.signal)}finally{auth=null;await refresh()}
  return
 }
 if(a==='consent'){idle();checked=v===true;render();return}
 if(a==='memory'){
  const p=activeProject()
  demand(p?.root&&p.root===v?.root,'Önce hafızasını açmak istediğin projeyi seç.')
  if(v.op!=='list'){
   memory.change(p,v)
   render()
  }
  send({kind:'memory',data:memoryView(p,true),op:v.op});return
 }
 if(a==='detach'){idle();select(null);load(null);return}
 if(a==='pick'){
  idle();select(project(v))
  if(engine?.s.mode==='chat')render()
  else load(null)
  return
 }
 if(a==='others'){idle();picked=project(picked.root,v===true);render();return}
 if(a==='files'){const p=engine?.s.project||picked;send({kind:'files',list:p?.files||[]});return}
 if(a==='new'){
  idle()
  const active=activeProject()
  if(engine&&active?.root){
   try{select(project(active.root,active.others))}catch{select(null)}
  }
  load(null);return
 }
 if(a==='open'){
  idle();demand(catalog.has(v),'Kayıt bulunamadı.')
  const s=readSession(v),p=memoryProject(s)
  load(s)
  if(p?.root&&fs.existsSync(p.root)&&fs.realpathSync(p.root)===p.root)rememberSelection(p)
  return
 }
 if(a==='history'){
  idle()
  const query=searchForms(String(v?.query||'').trim().slice(0,200))
  const rows=[...catalog.values()].filter(x=>x.search.some((form,i)=>form.includes(query[i]))).sort((a,b)=>b.time-a.time)
  const offset=Math.min(Math.max(0,Math.trunc(Number(v?.offset)||0)),Math.max(0,Math.floor((rows.length-1)/50)*50))
  send({kind:'history',query:v?.query||'',offset,total:rows.length,rows:rows.slice(offset,offset+50).map(({root,search,...info})=>info)});return
 }
 if(a==='delete'){
  idle();demand(catalog.has(v),'Kayıt bulunamadı.')
  const record=readSession(v);cleanInterrupted(record);demand(!Object.keys(record.trees||{}).length,'Çalışma ağacı değişti. Kopya korundu.');memory.forgetSession(record);fs.unlinkSync(filename(v));catalog.delete(v);if(engine?.s.id===v)engine=null;render();return
 }
 if(a==='demo'){idle();load(sample(lang));engine.start();return}
 if(a==='chat'||a==='start'){
  idle();demand(!engine,'Önce yeni bir çalışma aç.')
  const chat=a==='chat'
  allowed(chat&&v.allAgents===true?null:v.leader||'claude')
  demand(!(chat&&v.allAgents&&v.apiOnce),'API_ROUTE')
  demand(chat||picked,'Önce bir proje seç.')
  const include=!chat||!v.web||v.web.compare===true
  const now=include&&picked?project(picked.root,picked.others):null
  if(now&&now.files.join('\n')!==picked.files.join('\n')){picked=now;render();throw Error('Dosya listesi değişti. Yeni kapsamı kontrol edip tekrar başlat.')}
  load(chat?newChat(now,v.prompt,v.leader,v.web,v.allAgents,{route:v.mode||'chat',strict:v.strict,taskCount:v.taskCount}):newRun(now,v.prompt,{leader:v.leader,strict:v.strict,taskCount:v.taskCount}))
  engine.start(v.apiOnce===true?(chat?'chat':'plan'):null);return
 }
 demand(engine,'Çalışma seçilmedi.')
 prepare(engine.s)
 if(engine.s.mode==='chat'){
  if(a==='preparePlan'){
   idle();const src=engine.s.project
   if(src.root)select(project(src.root,src.others))
   load(null);return
  }
  if(a==='opinion'){allowed(v.reviewer);engine.act(a,v);return}
  if(a==='toPlan'||a==='followup'&&v?.mode==='plan'){
   idle();allowed(engine.s.leader);rescan(engine.s);engine.act(a,v);return
  }
  if(a!=='pause'&&a!=='extend'){
   const next=a==='continue'?v.leader||engine.s.leader:engine.s.leader
   allowed(next)
   if(engine.s.allAgents){
    for(const id of Object.keys(names)){
     if(a==='continue'&&!v.note?.trim()&&(engine.s.panelAnswers?.[id]||v.partial&&Object.keys(engine.s.panelAnswers||{}).length>=2))continue
     allowed(id)
    }
   }
  }
  if(a==='followup')demand(engine.s.limit-engine.s.calls>=(engine.s.allAgents?4:1),'İstek sınırına ulaşıldı. Devam için onayın gerekli.')
  if(a==='followup'&&(v?.compare===true||v?.web?.compare===true)){
   const src=engine.s.project.root?engine.s.project:picked
   demand(src?.root&&src.root===v.projectRoot,'Onayladığın proje klasörü seçilmedi.')
   const fresh=project(src.root,src.others)
   if(fresh.files.join('\n')!==src.files.join('\n')){
    if(!engine.s.project.root)picked=fresh
    render();throw Error('Dosya kapsamı değişti. Klasörü yeniden seç veya yeni bir sohbet aç.')
   }
   openMemory(fresh)
   engine.s.project=fresh
  }
  engine.act(a,v);return
 }
 if(a==='justAnswer'){
  idle()
  const s=engine.s
  demand(canAnswer(s)&&s.id===v,'Bu çalışma sohbete çevrilemez.')
  if(s.messages.at(-1).who==='you')allowed(s.chat.allAgents?null:s.leader)
  const waiting=toChat(s)
  attach(s)
  if(waiting)engine.start();else write()
  return
 }
 if(a==='conflict'){
  demand(typeof v==='string','Dosya taslakta yok.')
  send({kind:'diff',name:v,patch:conflictPatch(engine.s,v)});return
 }
 if(a==='patch'){
  const patch=engine.s.patches?.[v?.slot]?.[v?.index]
  demand(typeof patch?.patch==='string','Dosya taslakta yok.')
  send({kind:'diff',...patch});return
 }
 if(a==='diff'){send({kind:'diff',name:v,patch:diff(engine.s,v)});return}
 const saveOnly=a==='answer'&&engine.s.state==='ask'&&(engine.s.error||engine.s.asks.length>1)
 if(a==='reviewOnly'){allowed(v.reviewer);engine.act(a,v);return}
 if(!engine.s.demo&&!saveOnly&&!['pause','cancel','apply','undo','unstage','mergeLocal','keepLocal'].includes(a)){
  const s=engine.s
  allowed((a==='continue'||a==='accept')&&v?.leader||s.phase==='review'&&a!=='replan'&&s.reviewer||s.leader)
  if(a==='accept')allowed(v.reviewer||independent(s,v,v.leader||s.leader))
  if(a==='continue'&&v.reviewer)allowed(v.reviewer)
  const pending=a==='accept'?v.tasks:s.phase==='work'&&a!=='replan'?s.plan.tasks:[]
  pending.forEach((t,i)=>{
   if(a!=='accept'&&s.done[i])return
   const id=a==='continue'?v.assignments?.[i]||t.agent:t.agent
   demand(Object.hasOwn(names,id)&&accounts[id]?.ok,'Bağlı bir ajan seç • '+(names[id]||''))
  })
 }
 if(a==='apply'||a==='undo'){
  locked=true;try{engine.act(a,v)}finally{locked=false;render()}
 }else engine.act(a,v)
}
function close(){
 auth?.control.abort()
 if(engine?.s.state==='running')engine.pause('Pencere kapatıldı. Çalışma duraklatıldı.')
 setTimeout(()=>process.exit(),1700).unref()
}
const input=readline.createInterface({input:process.stdin,crlfDelay:Infinity})
input.on('line',line=>{try{
 const msg=JSON.parse(line)
 handle(msg).catch(e=>send({kind:'error',text:e.message}))
}catch(e){send({kind:'error',text:e.message})}})
input.on('close',close)
process.on('SIGTERM',close)
process.on('SIGINT',close)
process.stdout.on('error',()=>{engine?.halt();auth?.control.abort();process.exit()})
