import {demand} from './files.mjs'
export const isLimit=message=>/(?:^limit$|rate[ _-]?limit|too many requests|\b429\b|usage.{0,25}(?:exceeded|limit|cap)|limit.{0,20}(?:reached|exceeded|reset|abonelik)|(?:exceeded|reached|hit).{0,36}limit|out of (?:extra usage|credits)|credit balance is too low|no (?:more )?credits (?:left|remaining)|insufficient[_ ](?:quota|credits)|quota|kota.{0,18}(?:doldu|aşıldı))/i.test(message||'')
export function count(s,id){
 s.usage??={}
 s.usage[id]=(s.usage[id]||0)+1
 s.calls++
}
export function fail(s,slot,agent,error){
 s.issues??={}
 s.issues[slot]={agent,quota:error.code==='QUOTA'||isLimit(error.message),message:error.message}
}
export function agent(id){
 demand(['claude','codex','grok'].includes(id),'Geçersiz ajan.')
 return id
}
export function reporter(notify,signal,slot,id){
 const started=Date.now()
 let last=0,previous
 return (stage,bytes=0)=>{
  if(signal.aborted)return
  const now=Date.now()
  if(stage===previous&&now-last<450)return
  last=now;previous=stage
  notify({type:'activity',slot,agent:id,stage,bytes,started})
 }
}

// Only first-party model identifiers are accepted. Empty means the signed-in default.
export const modelChoices={claude:['sonnet','opus','haiku'],codex:['gpt-6.3-astra','gpt-6.2-astra','gpt-6.2-sol','gpt-6.1-sol','gpt-6-luna'],grok:['grok-4.7','grok-4.6','grok-4.5']}
export function preferences(agent,model='',effort=''){
 demand((!model||modelChoices[agent]?.includes(model))&&['','low','medium','high'].includes(effort),'Geçersiz model veya efor.')
 return {model:model||'',effort}
}

// Only generated reply failures are eligible. Never retain or echo rejected text.
export function repairOnce(s,slot,error,api,signal,reserved=0){
 signal.throwIfAborted()
 const {code}=error
 if(!['EDIT_MATCH','REPLY_JSON','REPLY_FILTER'].includes(code))throw error
 s.repairs??={}
 const repair=code==='EDIT_MATCH'?{path:error.path,reason:error.reason,changeNumber:error.index+1}
  :{reason:code==='REPLY_JSON'?'Return one complete, valid JSON object matching the requested schema.':'Remove credential-like values. Use safe references and never include secrets.'}
 repair.attempted=!!s.repairs[slot]?.attempted||api
 s.repairs[slot]=repair
 if(repair.attempted||s.calls+reserved>=s.limit)throw error
 repair.attempted=true
 return code==='EDIT_MATCH'?'Düzenleme eşleşmedi. Bir kez düzeltiliyor • '+error.path:
  code==='REPLY_JSON'?'Yanıt biçimi geçersiz. Bir kez düzeltiliyor.':'Hassas yanıt reddedildi. Bir kez düzeltiliyor.'
}
