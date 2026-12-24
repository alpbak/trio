import {isLimit,preferences} from './activity.mjs'
import {spawn} from 'node:child_process'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import {demand} from './files.mjs'

const home=os.homedir()
export const dataDir=path.join(home,'Library/Application Support/Trio')
const gHome=path.join(dataDir,'Grok')
export const names={claude:'Claude',codex:'Codex',grok:'Grok Build'}
const dir=import.meta.dirname
const find=paths=>paths.find(f=>{try{fs.accessSync(f,fs.constants.X_OK);return true}catch{return false}})
function binary(id){
 const user=['/opt/homebrew/bin','/usr/local/bin',home+'/.local/bin'].map(d=>d+'/'+id)
 if(id==='claude')return find([home+'/Library/Application Support/Claude/claude-code-fixed/a/claude.app/Contents/MacOS/claude',...user])
 if(id==='codex')return find(['/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex','/Applications/Codex.app/Contents/Resources/codex',...user])
 if(id==='grok')return find([path.resolve(dir,'../Helpers/grok'),path.join(dir,'grok'),path.resolve(dir,'../grok'),home+'/.grok/bin/grok',...user])
}
export function environment(id){
 const env={HOME:home,USER:os.userInfo().username,LOGNAME:os.userInfo().username,PATH:'/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:/usr/local/bin',LANG:'en_US.UTF-8',TMPDIR:os.tmpdir(),SHELL:'/bin/zsh',TERM:'dumb',NO_COLOR:'1'}
 if(id==='grok')Object.assign(env,{GROK_HOME:gHome,GROK_WORKFLOWS:'0',GROK_PROMPT_SUGGESTIONS:'0'})
 if(id==='claude')Object.assign(env,{DISABLE_AUTOUPDATER:'1',CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1'})
 return env
}
export function execute(exe,args,{cwd,env,input='',signal,ms=20000,progress}){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted)return reject(Error('Durduruldu.'))
  const child=spawn(exe,args,{cwd,env,detached:true,stdio:'pipe',shell:false})
  let out='',err='',failure
  function stop(why){
   if(failure)return
   failure=why
   if(child.pid){
    try{process.kill(-child.pid,'SIGTERM')}catch{}
    const hard=setTimeout(()=>{if(child.exitCode===null&&child.signalCode===null)try{process.kill(-child.pid,'SIGKILL')}catch{}},1400)
    hard.unref()
   }
  }
  const cancel=()=>stop('Durduruldu.')
  signal?.addEventListener('abort',cancel,{once:true})
  const timer=setTimeout(()=>stop('Süre sınırı doldu. Oturumu ve bağlantıyı kontrol et.'),ms)
  child.stdout.setEncoding('utf8').on('data',d=>{out+=d;progress?.('receiving',Buffer.byteLength(out));if(out.length>3e6)stop('Yanıt çok uzun.')})
  child.stderr.setEncoding('utf8').on('data',d=>{err=(err+d).slice(-8000)})
  child.on('error',e=>{failure=e.message})
  child.on('close',code=>{
   clearTimeout(timer);signal?.removeEventListener('abort',cancel)
   if(failure)reject(Error(failure));else resolve({code,out:out.trim(),err:err.trim()})
  })
  child.stdin.on('error',()=>{});child.stdin.end(input)
 })
}
async function cli(id,args,opts={}){
 const exe=binary(id);demand(exe,names[id]+' aracı bulunamadı.')
 let temp
 if(id==='grok'){
  fs.mkdirSync(gHome,{recursive:true,mode:0o700})
  for(const p of [path.join(gHome,'config.toml'),'/etc/grok/requirements.toml','/etc/grok/config.toml']){
   if(fs.existsSync(p))demand(!/api[_-]?key\s*=|env_key\s*=|auth_provider_command|base_url\s*=|\[model\.|\[hooks\b|\[mcp_servers/i.test(fs.readFileSync(p,'utf8')),'Özel Grok sağlayıcısı veya yapılandırması bulundu. İşlem durdu.')
  }
 }
 try{
  temp=fs.mkdtempSync(path.join(os.tmpdir(),'trio-task-'))
  const {images,...rest}=opts
  if(id==='codex'&&images?.length){
   const attachments=[]
   images.forEach((image,i)=>{
    const file=path.join(temp,'view-'+i+'.jpg')
    fs.writeFileSync(file,Buffer.from(image,'base64'),{mode:0o600,flag:'wx'})
    attachments.push('--image',file)
   })
   args=[...args.slice(0,-1),...attachments,'-']
  }
  return await execute(exe,args,{cwd:temp,env:environment(id),...rest})
 }finally{if(temp)fs.rmSync(temp,{recursive:true,force:true})}
}
export function validAuth(id,{code,out,err}){
 if(code!==0)return false
 if(id==='codex')return /Logged in using ChatGPT/i.test(out+' '+err)&&!/API key/i.test(out+' '+err)
 let j;try{j=JSON.parse(out)}catch{return false}
 if(id==='claude')return j.loggedIn===true&&j.authMethod==='claude.ai'&&j.apiProvider==='firstParty'&&/^(pro|max|ultra|team|enterprise)$/i.test(j.subscriptionType)
 if(id==='grok')return j.isAuthenticated===true&&j.hasAccessToken===true&&j.hasRefreshToken===true&&!/api.?key|bedrock/i.test([j.status,j.authType,j.authMethod,j.message].join(' '))
 return false
}
export async function status(id,signal){
 try{
  const cmd={claude:['auth','status','--json'],codex:['login','status'],grok:['whoami','--format','json']}[id]
  const r=await cli(id,cmd,{signal})
  const ok=validAuth(id,r)
  const label=id==='claude'&&ok?'Claude '+JSON.parse(r.out).subscriptionType.replace(/^./,s=>s.toUpperCase()):id==='codex'?'ChatGPT':'Grok OAuth'
  return {ok,label:ok?label:'Giriş gerekli'}
 }catch(e){return {ok:false,label:e.message}}
}
export async function login(id,signal){
 demand(Object.hasOwn(names,id),'Geçersiz hesap.')
 const cmd={claude:['auth','login','--claudeai'],codex:['login'],grok:['login','--oauth']}[id]
 const r=await cli(id,cmd,{signal,ms:240000})
 demand(r.code===0,'Tarayıcıda giriş tamamlanamadı. Tekrar dene.')
}
export function flags(id,model){
 if(id==='claude')return ['--safe-mode','--setting-sources','','--strict-mcp-config','--no-session-persistence','--disable-slash-commands','--permission-mode','dontAsk','--output-format','json','--tools','','-p']
 if(id==='codex')return ['exec','--ignore-user-config','--ignore-rules','--disable','shell_tool','--disable','unified_exec','--disable','apps','--disable','plugins','--no-subagents','--no-read-memories','--web-search','disabled','--sandbox','read-only','--ephemeral','--skip-git-repo-check','--color','never','-c','forced_login_method="chatgpt"','-']
 demand(id==='grok'&&/^grok-\d+(?:\.\d+)?(?:-build|-code)?$/.test(model),'Abonelik kapsamında doğrulanabilen bir Grok modeli yok.')
 return ['--model',model,'--permission-mode','dontAsk','--tools','list_dir','--disallowed-tools','run_terminal_cmd,write,search_replace,task,CallMcpTool,GetMcpTools,FetchMcpResource,ListMcpResources,Execute,GenerateImage,GenerateVideo','--deny','Bash,Edit,Write,Read,MCPTool,WebFetch','--no-memory','--no-subagents','--disable-web-search','--sandbox','strict','--max-turns','2','--output-format','json','-p']
}
export function modelFrom(text){
 const ids=text.replace(/\x1b\[[0-9;]*m/g,'').split('\n').map(x=>x.match(/^\s*(?:[-*•>✓]\s*)?(grok-\d+(?:\.\d+)?(?:-build|-code)?)(?=\s|$)/i)?.[1]?.toLowerCase()).filter(Boolean)
 return ids.sort((a,b)=>b.localeCompare(a,'en',{numeric:true}))[0]
}
export function parseReply(text){
 const t=(typeof text==='string'?text:'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')
 let answer;try{answer=JSON.parse(t)}catch{throw Object.assign(Error('Yanıt JSON biçiminde değil. Talimat ekleyip yeniden dene.'),{code:'REPLY_JSON'})}
 if(!answer||typeof answer.type!=='string'||!answer.type.trim())throw Object.assign(Error('Eksik ajan yanıtı.'),{code:'REPLY_JSON'})
 return answer
}
export function visionOptions(id,prompt,model,images=[]){
 const args=flags(id,model)
 if(!images.length||id==='grok')return {args,input:prompt,images:[]}
 demand(images.length<=2&&images.every(x=>typeof x==='string'&&x.length<2000000&&x.startsWith('/9j/')&&/^[a-zA-Z0-9+/=]+$/.test(x)),'Sayfa görüntüleri kullanılamıyor.')
 if(id==='codex')return {args,input:prompt,images}
 const content=[{type:'text',text:prompt},...images.map(data=>({type:'image',source:{type:'base64',media_type:'image/jpeg',data}}))]
 args.splice(args.indexOf('--output-format')+1,1,'stream-json','--input-format','stream-json','--verbose')
 return {args,images:[],input:JSON.stringify({type:'user',message:{role:'user',content}})+'\n'}
}
export function cliOutput(id,text,report){
 let result=text,usage,model,failed=false
 if(id==='codex'){
  let answer
  for(const line of text.split('\n')){
   let row;try{row=JSON.parse(line)}catch{continue}
   if(row.type==='item.completed'&&row.item?.type==='agent_message')answer=row.item.text
   if(row.type==='turn.completed')usage=row.usage
   if(row.type==='turn.failed'){failed=true;answer=row.error?.message}
  }
  result=answer??text
 }else{
  const j=id==='claude'?text.split('\n').reverse().map(line=>{try{return JSON.parse(line)}catch{return {}}}).find(row=>row.type==='result')||JSON.parse(text):JSON.parse(text)
  failed=!!j.is_error||j.type==='error';result=j.result??j.text??j.error?.message??text
  usage=j.usage??j.token_usage;model=j.model||Object.keys(j.modelUsage||{})[0]
 }
 const input=usage?.input_tokens??usage?.prompt_tokens,output=usage?.output_tokens??usage?.completion_tokens
 const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<1e9
 if(valid(input)&&valid(output)){
  const extra=id==='claude'?[usage.cache_read_input_tokens,usage.cache_creation_input_tokens].filter(valid).reduce((a,b)=>a+b,0):0
  report('tokens',{input:input+extra,output,model:typeof model==='string'&&/^(?:gpt-|claude-|grok-)[a-z0-9._-]{1,48}$/.test(model)?model:undefined})
 }
 return {result,failed}
}
export async function generate(id,prompt,signal,images=[],progress=()=>{},settings={}){
 const choice=preferences(id,settings.model,settings.effort)
 progress('auth')
 const check=await status(id,signal)
 demand(check.ok,names[id]+' • '+check.label+'. Abonelik girişi doğrulanmadı.')
 let model
 if(id==='grok'){
  const list=await cli(id,['models'],{signal,ms:35000})
  if(list.code===0){
   model=modelFrom(list.out)
   if(choice.model){
    demand(list.out.split('\n').some(line=>modelFrom(line)===choice.model),'Geçersiz model veya efor.')
    model=choice.model
   }
  }
 }
 progress('waiting')
 const options=visionOptions(id,prompt,model,images)
 const extra=[]
 if(choice.model&&id!=='grok')extra.push('--model',choice.model)
 if(choice.effort)extra.push(id==='grok'?'--reasoning-effort':'--effort',choice.effort)
 if(id==='codex')extra.push('--json')
 options.args.splice(id==='codex'?1:0,0,...extra)
 const res=await cli(id,options.args,{signal,input:options.input,images:options.images,ms:480000,progress})
 progress('validating')
 return providerReply(id,res,progress)
}
export function providerReply(id,res,progress=()=>{}){
 let out=res.out,failed=res.code!==0,malformed=false
 try{
  const parsed=cliOutput(id,out,progress)
  failed ||= parsed.failed
  out=parsed.result
 }catch{malformed=true}
 if((failed||malformed||!out||!/^\s*(?:```(?:json)?\s*)?\{/.test(out))&&isLimit(String(out)+' '+res.err)){
  throw Object.assign(Error(names[id]+' • Limit veya abonelik sorunu. Otomatik tekrar yapılmayacak.'),{code:'QUOTA'})
 }
 if((failed||malformed||!out||!String(out).trim().startsWith('{'))&&/authenticat|not logged|login required|sign in|unauthorized|invalid api key/i.test(out+' '+res.err))throw Error(names[id]+' oturumu yenilenmeli.')
 if(failed||malformed&&/^(?:error:|unknown (?:option|flag)|invalid value|unexpected argument)/im.test(out+'\n'+res.err)){
  let hint=(res.err+'\n'+out).split('\n').find(l=>/^(?:error:|unknown (?:option|flag)|invalid value|unexpected argument)/i.test(l.trim()))||''
  if(/token|key|http|auth|@/i.test(hint))hint=''
  throw Error(names[id]+' yanıt vermedi. '+hint.slice(0,160)+' Oturum ve araç sürümünü kontrol et.')
 }
 try{
  const reply=parseReply(out)
  if(reply.type==='error'&&isLimit(reply.message||reply.error?.message))throw Error('quota')
  return reply
 }catch(e){
  if(isLimit(out+' '+res.err))throw Object.assign(Error(names[id]+' • Limit veya abonelik sorunu. Otomatik tekrar yapılmayacak.'),{code:'QUOTA'})
  throw e
 }
}
