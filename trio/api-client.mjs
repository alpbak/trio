// Model rates are in microdollars per token, standard processing, short contexts.
// No tools, user-defined endpoints, redirects, automatic retries or background jobs.
import {demand} from './files.mjs'
export const routes=Object.freeze({
 codex:{provider:'OpenAI',model:'gpt-6.2-sol',url:'https://api.openai.com/v1/responses',variable:'OPENAI_API_KEY'},
 claude:{provider:'Anthropic',model:'claude-sonnet-5-6',url:'https://api.anthropic.com/v1/messages',variable:'ANTHROPIC_API_KEY'}
})
const maxOutput=32768
const integer=n=>Number.isSafeInteger(n)&&n>=0&&n<10000000
export function quote(id,prompt,images=[],effort='medium'){
 demand(['low','medium','high'].includes(effort),'API_ROUTE')
 demand(Object.hasOwn(routes,id)&&typeof prompt==='string'&&prompt.length>0,'API_ROUTE')
 demand(Array.isArray(images)&&images.length<=2&&images.every(x=>typeof x==='string'&&x.length<2e6&&x.startsWith('/9j/')&&/^[a-zA-Z0-9+/=]+$/.test(x)),'API_IMAGE')
 const bytes=Buffer.byteLength(prompt)
 // Reserve a byte per text token plus allowances for message framing and Trio captures.
 const bound=bytes+4096+images.length*16000
 demand(bound<=240000,'API_SIZE')
 const rate=id==='codex'?2.5:2
 return {id,effort,provider:routes[id].provider,model:routes[id].model,images:images.length,bytes,
  estimate:Math.ceil((bytes/3+images.length*2500)*rate+2000*10),
  reserve:Math.ceil(bound*rate+maxOutput*10),maxOutput}
}
export function measure(id,u){
 if(!integer(u?.input_tokens)||!integer(u.output_tokens)||u.input_tokens+u.output_tokens===0)return null
 const input=u.input_tokens,output=u.output_tokens
 const cache=id==='codex'?u.input_tokens_details?.cached_tokens??0:u.cache_read_input_tokens??0
 const writes=id==='codex'?u.input_tokens_details?.cache_write_tokens??0:u.cache_creation_input_tokens??0
 if(!integer(cache)||!integer(writes))return null
 const ordinary=id==='codex'?input-cache-writes:input
 if(ordinary<0||input>272000||output>maxOutput)return null
 return {input:ordinary+cache+writes,output,cache,writes,cost:Math.ceil(ordinary*2+cache*.1+writes*(id==='codex'?2.5:4)+output*10)}
}
function request(id,key,prompt,images,effort){
 const {model,url}=routes[id]
 const headers={'content-type':'application/json',accept:'text/event-stream'}
 let body
 if(id==='codex'){
  headers.authorization='Bearer '+key
  const content=[{type:'input_text',text:prompt},...images.map(data=>({type:'input_image',image_url:'data:image/jpeg;base64,'+data,detail:'low'}))]
  body={model,store:false,reasoning:{effort},stream:true,service_tier:'default',input:[{role:'user',content}],max_output_tokens:maxOutput}
 }else{
  headers['x-api-key']=key;headers['anthropic-version']='2023-06-01'
  const content=[...images.map(data=>({type:'image',source:{type:'base64',media_type:'image/jpeg',data}})),{type:'text',text:prompt}]
  body={model,max_tokens:maxOutput,output_config:{effort},stream:true,messages:[{role:'user',content}]}
 }
 return {url,headers,body:JSON.stringify(body)}
}
function openAIText(r){
 return (r?.output||[]).filter(x=>x.type==='message').flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('')
}
async function decode(id,body,progress){
 const decoder=new TextDecoder()
 let buffer='',total=0,output='',usage={},complete=false,endReason
 function event(line){
  if(!line.startsWith('data:'))return
  const data=line.slice(5).trim()
  if(!data||data==='[DONE]')return
  const j=JSON.parse(data)
  if(j.type==='error'||j.type==='response.failed')throw Error('API_STREAM')
  if(id==='codex'){
   if(j.type==='response.output_text.delta')output+=j.delta||''
   if(['response.completed','response.incomplete'].includes(j.type)){
    usage=j.response?.usage
    complete=j.type==='response.completed'&&j.response?.status==='completed'
    output=openAIText(j.response)||output
   }
  }else{
   if(j.type==='message_start')usage={...j.message?.usage}
   if(j.type==='content_block_delta'&&j.delta?.type==='text_delta')output+=j.delta.text
   if(j.type==='message_delta'){usage={...usage,...j.usage};endReason=j.delta?.stop_reason}
   if(j.type==='message_stop')complete=endReason==='end_turn'
  }
 }
 for await(const chunk of body){
  total+=chunk.length
  demand(total<8e6,'API_STREAM')
  buffer+=decoder.decode(chunk,{stream:true})
  const lines=buffer.split('\n');buffer=lines.pop()
  for(const line of lines)event(line)
  progress('receiving',total)
 }
 event(buffer+decoder.decode())
 return {output,complete,usage:measure(id,usage)}
}
export async function apiRequest({id,key,prompt,images,signal,progress,effort='medium'},transport=fetch){
 quote(id,prompt,images,effort)
 const {url,headers,body}=request(id,key,prompt,images,effort)
 const timeout=AbortSignal.timeout(480000)
 const stop=AbortSignal.any([signal,timeout])
 try{
  stop.throwIfAborted()
  progress('waiting')
  const res=await transport(url,{method:'POST',headers,body,signal:stop,redirect:'error',credentials:'omit'})
  if(!res.ok){
   await res.body?.cancel().catch(()=>{})
   // Definitive rejections have no generated usage. Ambiguous failures retain the reserve.
   const err=Error(res.status===429?'API_LIMIT':res.status===401||res.status===403?'API_AUTH':'API_REJECTED')
   if(res.status===429)err.code='QUOTA'
   err.unbilled=[400,401,403,404,413,422,429].includes(res.status)
   throw err
  }
  const result=await decode(id,res.body,progress)
  stop.throwIfAborted()
  return result
 }catch(e){
  if(e.unbilled===true)return {rejected:e}
  throw Error(signal.aborted?'API_STOPPED':'API_UNCERTAIN')
 }
}

