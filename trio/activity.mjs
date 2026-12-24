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
export function preferences(agent,model='',effort=''){
 const choices={claude:['sonnet','opus','haiku'],codex:['gpt-6.3-astra','gpt-6.2-astra','gpt-6.2-sol','gpt-6.1-sol','gpt-6-luna'],grok:['grok-4.7','grok-4.6','grok-4.5']}
 demand((!model||choices[agent]?.includes(model))&&['','low','medium','high'].includes(effort),'Geçersiz model veya efor.')
 return {model:model||'',effort}
}
