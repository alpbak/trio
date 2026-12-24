import fs from 'node:fs'
import path from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {parseEnv} from 'node:util'
import {demand} from './files.mjs'
import {routes,apiRequest,quote} from './api-client.mjs'

const usd=1000000
const day=()=>new Date().toISOString().slice(0,10)
const month=()=>day().slice(0,7)
const fingerprint=k=>k&&createHash('sha256').update(k).digest('hex')
const validDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)
function amount(n){
 demand(typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=10000&&Math.abs(n*100-Math.round(n*100))<1e-7,'API_AMOUNT')
 return Math.round(n*usd)
}
function readKey(file,id){
 try{
  const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK)
  try{
   const stat=fs.fstatSync(fd)
   if(!stat.isFile()||stat.uid!==process.getuid()||stat.nlink!==1||stat.size>65536||(stat.mode&0o077))return
   const key=parseEnv(fs.readFileSync(fd,'utf8'))[routes[id].variable]
   if((id==='codex'?/^sk-(?!ant-)[a-zA-Z0-9_-]{25,}$/:/^sk-ant-(?!admin)[a-zA-Z0-9_-]{25,512}$/).test(key||''))return key
  }finally{fs.closeSync(fd)}
 }catch{}
}
export function scope(s){
 return s?.mode==='chat'&&s.webStart!=null&&!s.webCompare?'':s?.project?.root||''
}
export class Hybrid{
 constructor(dir,notify,transport){
  this.dir=dir;this.notify=notify;this.transport=transport
  try{
   const {DatabaseSync}=createRequire(import.meta.url)('node:sqlite')
   const db=new DatabaseSync(path.join(dir,'Hybrid.sqlite'))
   db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS settings(name TEXT PRIMARY KEY,value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS calls(id TEXT PRIMARY KEY, session TEXT, slot TEXT, project TEXT, provider TEXT,
      model TEXT, month TEXT, created INTEGER, cost INTEGER, state TEXT, input INTEGER, output INTEGER);
    CREATE INDEX IF NOT EXISTS byMonth ON calls(month);`)
   this.db=db
  }catch{this.db=null}
 }
 transaction(fn){
  demand(this.db,'API_DB')
  this.db.exec('BEGIN IMMEDIATE')
  try{const result=fn();this.db.exec('COMMIT');return result}
  catch(e){this.db.exec('ROLLBACK');throw e}
 }
 get(name,def){
  const v=this.db.prepare('SELECT value FROM settings WHERE name=?').get(name)
  return v?JSON.parse(v.value):def
 }
 set(name,v){
  this.db.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').run(name,JSON.stringify(v))
 }
 sum(where,...args){
  return this.db.prepare('SELECT coalesce(sum(cost),0) AS total FROM calls WHERE '+where).get(...args).total
 }
 key(id){
  return readKey(this.get('file:'+id,path.join(this.dir,'.env.local')),id)
 }
 pick(id,file){
  demand(Object.hasOwn(routes,id)&&typeof file==='string'&&path.isAbsolute(file)&&readKey(file,id),'API_KEY')
  this.set('file:'+id,file)
 }
 // Local provisioning only. No renderer command may create, extend or clear a grant.
 // Only provision a key after checking the provider stops at zero with no paid balance.
 includedOnly(grants={}){
  this.transaction(()=>{
   const prev=this.get('included',{}),rules={}
   for(const [id,g] of Object.entries(grants)){
    demand(Object.hasOwn(routes,id)&&g.stopsAtZero===true,'API_PROTECTED')
    const key=this.key(id),limit=amount(g.limit)
    demand(key&&limit>0,'API_KEY')
    demand(validDay(g.until)&&g.until>day(),'API_DATE')
    const old=prev.rules?.[id]
    // Rechecking the current grant must never reset its usage.
    const baseline=old&&old.until>day()?old.baseline:this.sum('provider=?',id)
    rules[id]={limit,until:g.until,baseline,key:fingerprint(key)}
   }
   const cap=Object.values(rules).reduce((n,g)=>n+g.limit,0)
   this.set('included',{rules,cap})
   this.set('included:global',{enabled:true,limit:cap})
   // Older releases must not share these allowances.
   this.set('global',{enabled:false,limit:0})
   for(const id of Object.keys(routes))this.set('credit:'+id,{limit:0,until:'',baseline:0})
  })
 }
 provider(id,policy){
  const key=this.key(id)
  const grant=policy?.rules?.[id]
  const row=(policy?grant:this.get('credit:'+id,null))||{limit:0,until:'',baseline:0}
  const blocked=!policy?'':!grant?'fallback':!key||grant.key!==fingerprint(key)?'key':
   !validDay(grant.until)||Date.parse(grant.until)<=Date.now()+480000?'expiry':''
  const used=Math.max(0,this.sum('provider=?',id)-row.baseline)
  const left=!blocked&&row.until>day()?Math.max(0,row.limit-used):0
  return {model:routes[id].model,provider:routes[id].provider,configured:!!key,blocked,limit:row.limit,until:row.until,used,left}
 }
 status(project='',session=''){
  if(!this.db)return {available:false,enabled:false}
  try{
   const policy=this.get('included',null),prefix=policy?'included:':''
   const period=month(),settings=this.get(prefix+'global',{enabled:true,limit:0})
   const projectLimit=this.get(prefix+'project:'+project,policy?.cap??0)
   const used=this.sum('month=?',period),spent=this.sum('month=? AND project=?',period,project)
   const history=this.db.prepare('SELECT slot,provider,model,cost,state,input,output FROM calls WHERE session=? ORDER BY rowid DESC LIMIT 50').all(session)
   return {available:true,includedOnly:!!policy,cap:policy?.cap,enabled:settings.enabled,limit:settings.limit,projectLimit,project,period,used,spent,
    remaining:Math.max(0,Math.min(settings.limit-used,projectLimit-spent)),
    providers:{codex:this.provider('codex',policy),claude:this.provider('claude',policy)},history,sessionTotal:this.sum('session=?',session),
    held:this.sum("month=? AND state='held'",period),pending:this.pending?.details}
  }catch{return {available:false,enabled:false}}
 }
 save(project,v){
  return this.transaction(()=>{
   demand(v&&typeof v.enabled==='boolean'&&v.project===project,'API_SCOPE')
   const policy=this.get('included',null)
   if(policy){
    const limit=amount(v.limit),projectLimit=amount(v.projectLimit)
    demand(limit<=policy.cap&&projectLimit<=policy.cap&&!v.providers,'API_PROTECTED')
    this.set('included:global',{enabled:v.enabled,limit})
    this.set('included:project:'+project,projectLimit)
    return
   }
   this.set('global',{enabled:v.enabled,limit:amount(v.limit)})
   this.set('project:'+project,amount(v.projectLimit))
   for(const id of Object.keys(routes)){
    const item=v.providers?.[id],limit=amount(item?.limit),until=item?.until||''
    const prev=this.get('credit:'+id,{})
    demand(!until||validDay(until),'API_DATE')
    demand(!limit||until>day()||prev.until===until&&prev.limit===limit,'API_DATE')
    const baseline=prev.until&&prev.until<=day()&&until>day()?this.sum('provider=?',id):prev.baseline||0
    this.set('credit:'+id,{limit,until,baseline})
   }
  })
 }
 check(s,q,key){
  const d=this.status(scope(s),s.id)
  demand(d.available&&d.enabled,'API_OFF')
  const p=d.providers[q.id]
  demand(!p?.blocked&&(!d.includedOnly||this.get('included',null)?.rules?.[q.id]?.key===fingerprint(key)),'API_PROTECTED')
  demand(p?.configured,'API_KEY')
  demand(p.left>=q.reserve,'API_CREDIT')
  demand(d.remaining>=q.reserve,'API_BUDGET')
  return d
 }
 decide(v){
  const p=this.pending
  demand(p&&v?.token===p.details.token,'API_EXPIRED')
  p.finish(v.allow===true&&v.verified===true)
 }
 ask(details,signal){
  demand(!this.pending,'API_BUSY')
  signal.throwIfAborted()
  return new Promise((resolve,reject)=>{
   const abort=()=>finish(false)
   const finish=ok=>{
    if(this.pending?.details!==details)return
    this.pending=null
    clearTimeout(timer);signal.removeEventListener('abort',abort)
    if(ok)resolve();else reject(Error('API_DECLINED'))
   }
   const timer=setTimeout(abort,300000)
   signal.addEventListener('abort',abort,{once:true})
   this.pending={details,finish}
   this.notify()
  })
 }
 async call(s,slot,id,prompt,signal,images,progress,effort='medium'){
  demand(!s.demo,'API_ROUTE')
  const q=quote(id,prompt,images,effort),token=randomUUID(),project=scope(s)
  const key=this.key(id)
  const info=this.check(s,q,key)
  demand(key,'API_KEY')
  progress('approval')
  await this.ask({...q,token,project,slot,period:info.period,until:info.providers[id].until},signal)
  signal.throwIfAborted()
  this.transaction(()=>{
   const now=this.check(s,q,key)
   demand(scope(s)===project&&this.key(id)===key&&info.period===now.period&&info.providers[id].until===now.providers[id].until,'API_EXPIRED')
   this.db.prepare('INSERT INTO calls VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(token,s.id,slot,project,id,q.model,now.period,Date.now(),q.reserve,'held',null,null)
  })
  this.notify()
  const result=await apiRequest({id,key,prompt,images,progress,signal,effort},this.transport)
  if(result.rejected){
   this.db.prepare("UPDATE calls SET state='rejected',cost=0 WHERE id=?").run(token)
   throw result.rejected
  }
  const u=result.usage
  if(!u)throw Error('API_UNCERTAIN')
  this.db.prepare("UPDATE calls SET state='measured',cost=?,input=?,output=? WHERE id=?").run(u.cost,u.input,u.output,token)
  signal.throwIfAborted()
  progress('tokens',{input:u.input,output:u.output,model:q.model})
  progress('validating')
  demand(result.complete,'API_INCOMPLETE')
  let reply
  try{reply=JSON.parse(result.output.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))}catch{}
  demand(typeof reply?.type==='string','API_FORMAT')
  return reply
 }
}

