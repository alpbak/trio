import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {execFileSync} from 'node:child_process'
import {randomUUID} from 'node:crypto'

export const demand=(ok,message)=>{if(!ok) throw Error(message)}
export const dict=()=>Object.create(null)
const ignored=/^(?:\..*|node_modules|vendor|dist|build|target|coverage|DerivedData|__pycache__|Pods|venv|env|tmp|logs?|out|bin|obj|secrets?|credentials?|keys?|private|public_html\.bak|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|.*\.lock)$/i
const secret=/(?:^|[._-])(?:auth\.json|oauth\.json|keys?\.json|keystore|google-services|googleservice-info|service.?account|id_rsa|id_ed25519|private.?key|api.?keys?|secrets?|credentials?|wp-config|kubeconfig)(?:[._-]|$)/i
const sensitiveName=n=>secret.test(n)||/(?:^|[._-])(?:tokens?|passwords?|passwds?|bearer|access[-_]?token|refresh[-_]?token)(?:[._-]|$)/i.test(n)&&!/\.(?:[cm]?[jt]sx?|css|less|scss|vue|astro|svelte|swift|m|mm|h|py|rb|php|cs|go|rs|kt|java|dart|html?|jsx|tsx)$/i.test(n)
const source=/^(?:Makefile|Dockerfile|Gemfile|Procfile|CMakeLists\.txt|LICENSE|README|Rakefile|.*\.(?:txt|mdx?|rst|js|cjs|mjs|jsx|ts|tsx|mts|cts|html?|css|scss|less|vue|svelte|astro|elm|rs|go|pyi?|java|kt|kts|swift|h|hpp|m|mm|metal|c|cc|cpp|cs|fs|zig|rb|php|dart|scala|lua|sh|zsh|bash|gradle|properties|gql|graphql|prisma|proto|ex|exs|json|jsonc|xml|ya?ml|toml|ini|sql|twig|liquid|erb|tf|mod|plist|strings|xcscheme|pbxproj|xcconfig|entitlements|storyboard|xib|shader|asmdef|asmref|cginc|hlsl|compute))$/i
const credentialPattern=/(?:-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY|\b(?:sk-(?:proj-|ant-)?|gh[pousr]_|github_pat_|xai-|AKIA|AIza)[a-zA-Z0-9_-]{15,}|\bBearer\s+[a-z0-9._-]{16,}|\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^\s@:/]{1,256}:[^\s@]{1,512}@)/i
const configFile=/(?:^|\/)\.env(?:\.|$)|\.(?:env|ini|cfg|conf|ya?ml|properties|toml|xcconfig|jsonc?|plist|entitlements|pbxproj)$/i
const scriptFile=/(?:^|\/)(?:Makefile|Dockerfile|Procfile)$|\.(?:sh|zsh|bash)$/i
const proseFile=/(?:^|\/)(?:README|LICENSE)$|\.(?:mdx?|txt|rst)$/i
const keyChoice=/"[A-Z][A-Z0-9_]*_API_KEY"\s*:\s*"[A-Z][A-Z0-9_]*_API_KEY"/g
// All three assignment patterns capture the field name first. Keep the optional
// prefix bounded, and use horizontal space for line-oriented settings.
const field=/((?:[\w.-]{1,96}[_-])?(?:api[_-]?key|(?:access|refresh|auth)[_-]?token|token|password|(?:client[_-]?)?secret|private[_-]?key|authorization))/.source
const assignedSecret=new RegExp(/(?:^|[^\w])/.source+field+
 /["']?\s*(?:([=:])\s*(["'])|<\/key>\s*<string>)(?!\$\(|\$\{)([^<"'\s]{8,})(?=["'<\s]|$)/.source,'gim')
// Literal settings must also cover short values and passphrases with spaces.
const quotedSetting=new RegExp(/(?:^|[^\w])/.source+field+
 /["']?\s*[:=]\s*["'](?!\$\(|\$\{)[^"'\r\n]+/.source,'im')
const plainSetting=new RegExp(/^[ \t]*(?:export[ \t]+|-[ \t]+)?/.source+field+
 /[ \t]*[:=][ \t]*(?!\$\(|\$\{|process\.env\.|import\.meta\.env\.|[a-z_]\w*(?:\.[a-z_]\w*)+\s*[;,])([A-Za-z0-9_+/=.:!@%-]{8,})(?=[\s;,]|$)/.source,'gim')
const literalSetting=new RegExp(/(?:^|[^\w$])/.source+field+
 /[ \t]*([:=])[ \t]*([A-Za-z0-9_+/=.:!@%-]{8,})/.source,'gim')
const looksRandom=v=>/\d/.test(v)&&!/^[a-z_]+\d{0,2}[.:!]*$/i.test(v)&&!/^[a-z_]\w*(?:\.[a-z_]\w*)+[.:!]*$/i.test(v)
// Require a camel-case word after a short numeric component, e.g. sha256Digest.
// This exception is for code examples in prose, never literal shell/config values.
const numberedName=/^[a-z][a-zA-Z]{1,48}\d{1,3}(?:[A-Z][a-z]+)+[.:!]*$/
const labelWord=/^(?:password|passwort|required|optional|forgotten|incorrect|mismatch|too_short|too_long)[.,:;!?…*]*$/i
const translatedWord=/^\p{L}\p{Ll}+[.,:;!?…*]*$/u
const translation=/(?:^|\/)(?:locales?|i18n|l10n|translations?|[^/]+\.lproj)\/.*\.(?:jsonc?|ya?ml|strings)$|(?:^|\/)(?!(?:db|ci|qa)\.)[a-z]{2}(?:[-_][a-z]{2})?\.jsonc?$|\.strings$/i
const schema=/(?:^|[./_-])(?:schema|forms?|validation)\.jsonc?$/i
const formSource=/\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/i
function isLabel(file,key,value,op,prefix){
 if(!/^(?:password|token)$/i.test(key))return false
 if(translation.test(file))return labelWord.test(value)||translatedWord.test(value)
 if(!labelWord.test(value))return false
 if(schema.test(file))return op===':'
 if(!formSource.test(file))return false
 if(op==='=')return /\b(?:errors|labels|messages)\.$/i.test(prefix)
 return op===':'&&!/^(?:password|passwort)\b/i.test(value)
}
export function sensible(text,file){
 if(credentialPattern.test(text))return true
 const name=file||'',config=configFile.test(name),script=scriptFile.test(name)
 if((script||config&&!schema.test(name)&&!translation.test(name))&&quotedSetting.test(text))return true
 const source=config||script?text:text.replace(keyChoice,'')
 for(const match of source.matchAll(assignedSecret)){
  const [full,key,op,quote,value]=match
  // A label must occupy the entire quoted value, never just its first word.
  if(!quote||source[match.index+full.length]!==quote||
    !isLabel(name,key,value,op,source.slice(Math.max(0,match.index-16),match.index+1)))return true
 }
 if(config){
  for(const [,key,value] of text.matchAll(plainSetting))if(!isLabel(name,key,value))return true
  return false
 }
 if(file==null||script||proseFile.test(name)){
  for(const [,key,op,value] of text.matchAll(literalSetting)){
   if(!script&&numberedName.test(value)&&(op===':'||/^(?:token|password)$/.test(key)))continue
   if(looksRandom(value))return true
  }
 }
 // Keep protecting pasted environment settings in prompts and diagnostic logs.
 if(file==null)for(const line of text.split('\n')){
  if(!/^\s*(?:export\s+)?[\w.-]+\s*=\s*[^,;]+$/.test(line))continue
  for(const [,key,value] of line.matchAll(plainSetting)){
   if(/^(?:token|password)$/.test(key)&&numberedName.test(value)&&!line.trimStart().startsWith('export '))continue
   return true
  }
 }
 return false
}
export function safe(name){
 if(typeof name!=='string'||!name||name.length>490||/[\\:\u0000-\u001f\u007f]/.test(name)||name!==name.trim())return false
 let bits=name.split('/')
 return bits.every(x=>x&&x.length<230&&!ignored.test(x)&&!sensitiveName(x)&&x!=='__proto__'&&x!=='constructor')&&source.test(bits.at(-1))
}
export function project(dir,others=false) {
 const root=fs.realpathSync(dir)
 demand(root!==os.homedir()&&root!=='/'&&fs.statSync(root).isDirectory(),'Lütfen yalnızca bir proje klasörü seç.')
 const args=['-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null','-C',root]
 const git=(...a)=>execFileSync('/usr/bin/git',[...args,...a],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:8000,maxBuffer:12e6,env:{PATH:'/usr/bin:/bin',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_OPTIONAL_LOCKS:'0'}})
 let repo=false, branch='',all=[]
 try{repo=git('rev-parse','--is-inside-work-tree').trim()==='true'}catch{}
 if(repo){
  all=git('ls-files','-z','--cached',...(others?['--others','--exclude-standard']:[]),'--','.').split('\0').filter(Boolean)
  try{branch=git('branch','--show-current').trim()}catch{}
 }else{
  let visits=0
  const walk=rel=>{
   for(const a of fs.readdirSync(path.join(root,rel),{withFileTypes:true})){
    demand(++visits<65000,'Bu klasör çok büyük. Daha küçük bir proje klasörü seç.')
    if(a.isSymbolicLink()||ignored.test(a.name)||sensitiveName(a.name)) continue
    const sub=path.join(rel,a.name)
    if(a.isDirectory())walk(sub)
    else if(a.isFile())all.push(sub)
   }
  };walk('')
 }
 const files=[...new Set(all.filter(safe))].sort()
 demand(files.length<=30000,'30.000 dosyadan az içeren bir alt klasör seç.')
 return {root,others,repo,branch,files,name:path.basename(root)}
}
export const lower=x=>x.normalize('NFD').toLowerCase()
const stat=f=>fs.lstatSync(f,{throwIfNoEntry:false})
function locate(root,name,create=false,dirs=[]){
 demand(safe(name),'İzin verilmeyen dosya yolu • '+String(name).slice(0,255))
 demand(fs.realpathSync(root)===root,'Proje konumu değişti.')
 let p=root
 for(const item of name.split('/').slice(0,-1)){
  p=path.join(p,item)
  if(!stat(p)&&create){
   fs.mkdirSync(p,{mode:0o755});dirs.push(p)
   const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_DIRECTORY|fs.constants.O_NOFOLLOW)
   try{fs.fchmodSync(fd,0o755)}finally{fs.closeSync(fd)}
  }
  if(stat(p)) demand(stat(p).isDirectory()&&fs.realpathSync(p)===p,'Bağlantılı dizin kullanılamaz • '+name)
 }
 const target=path.join(root,name)
 if(stat(target))demand(stat(target).isFile()&&stat(target).nlink===1,'Bağlantılı dosya atlandı • '+name)
 return target
}
function readLocal(f,original){
 if(!stat(f))return null
 demand(stat(f).size<=180000,'Dosya 180 KB sınırını aşıyor • '+path.basename(f))
 const fd=fs.openSync(f,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW)
 let buf;try{buf=fs.readFileSync(fd)}finally{fs.closeSync(fd)}
 const t=buf.toString('utf8')
 demand(!t.includes('\0')&&Buffer.from(t).equals(buf)&&!sensible(t,original),'İkili veri veya olası anahtar içeren dosya atlandı • '+path.basename(f))
 return t
}
// Text for local ranking only. It skips the secret filter, so never send, show or store it.
export function peek(root,name){
 try{
  const f=locate(root,name)
  if(!(stat(f)?.size<=180000))return null
  const fd=fs.openSync(f,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW)
  try{
   const t=fs.readFileSync(fd,'utf8')
   return t.includes('\0')?null:t
  }finally{fs.closeSync(fd)}
 }catch{return null}
}
// A saved session may predate the current filter. Leave its local snapshots
// untouched and validate each version before using it in model context.
export function checkedSource(name,value){
 demand(safe(name)&&(value===null||typeof value==='string'&&Buffer.byteLength(value)<=180000&&
  !value.includes('\0')&&!sensible(value,name)),'Kayıtlı dosya hassas veya kapsam dışında • '+name)
 return value
}
export function checkSavedText(value){
 if(typeof value==='string')demand(!sensible(value),'Kayıtlı içerikte olası bir gizli bilgi bulundu. Yeni bir çalışma aç.')
 else if(value&&typeof value==='object')for(const part of Object.values(value))checkSavedText(part)
}
export function snapshot(s,name){
 if(Object.hasOwn(s.base,name))return checkedSource(name,s.base[name])
 const f=locate(s.project.root,name)
 if(stat(f))demand(s.project.files.includes(name),'Bu dosya seçilen kaynakların dışında • '+name)
 const t=readLocal(f,name)
 s.base[name]=t
 return t
}
export const current=(s,name)=>Object.hasOwn(s.draft,name)?checkedSource(name,s.draft[name]):snapshot(s,name)
export const changed=s=>Object.keys(s.draft).filter(k=>s.draft[k]!==s.base[k])
export function edit(s,items,seen,owned){
 demand(Array.isArray(items)&&items.length<=70,'Değişiklik listesi okunamadı.')
 const next=dict()
 for(const c of items){
  const {path:n,before,after}=c
  demand(safe(n)&&typeof before==='string'&&typeof after==='string'&&!after.includes('\0'),'Geçersiz dosya düzenlemesi.')
  demand(!owned||owned.includes(n),'Plan dışındaki dosyaya müdahale engellendi • '+n)
  demand(![...Object.keys(s.draft),...Object.keys(next)].some(k=>k!==n&&lower(k)===lower(n)),'Dosya adları çakışıyor • '+n)
  const orig=Object.hasOwn(next,n)?next[n]:current(s,n)
  if(orig===null){demand(!s.operations?.some(op=>op.from===n),'Geçersiz dosya işlemi.');demand(!before&&after.trim(),'Yeni dosyanın içeriği hatalı • '+n);next[n]=after}
  else{
   demand(seen.includes(n),'Dosya içeriği önce okunmalı • '+n)
   const norm=x=>orig.includes('\r\n')?x.replace(/\r?\n/g,'\r\n'):x
   const from=norm(before),at=orig.indexOf(from)
   if(!((from||!orig)&&at>=0&&orig.indexOf(from,at+1)<0||(!from&&!orig))){
    throw Object.assign(Error('Eşsiz bir kaynak bölümü bulunamadı • '+n),{code:'EDIT_MATCH',path:n,reason:!from?'empty':at<0?'not found':'ambiguous',index:items.indexOf(c)})
   }
   next[n]=orig.slice(0,at)+norm(after)+orig.slice(at+from.length)
  }
  if(sensible(next[n],n))throw Object.assign(Error('İçerik boş, hassas veya çok büyük • '+n),{code:'REPLY_FILTER'})
  demand(Buffer.byteLength(next[n])<=180000&&next[n].trim(),'İçerik boş, hassas veya çok büyük • '+n)
 }
 return next
}
// Use a same-directory backup and exclusive hard links. An intervening file is never overwritten.
export function install(s,undo=false){
 const root=s.project.root, names=changed(s)
 demand(!Object.keys(s.conflicts||{}).length,'Çakışmaları önce çöz.')
 demand(!s.demo&&names.length,'Uygulanacak değişiklik yok.')
 const jobs=names.map(n=>{
  demand(s.draft[n]!==null||s.operations?.some(op=>op.from===n),'Geçersiz dosya işlemi.')
  const file=locate(root,n), from=undo?s.draft[n]:s.base[n],to=undo?s.base[n]:s.draft[n]
  demand((from===null||typeof from==='string')&&(to===null||typeof to==='string')&&readLocal(file,n)===from,'Dosya sonradan değişti. İşlem durduruldu • '+n)
  if(!undo)checkedSource(n,to)
  return {n,file,from,to}
 })
 const dirs=[],touched=[]
 try{
  for (const j of jobs){
   const {file,n,from,to}=j
   locate(root,n,true,dirs)
   const prefix=path.join(path.dirname(file),'.trio-'+randomUUID())
   touched.push(j)
   if(from!==null){
    fs.renameSync(file,prefix);j.bak=prefix
    demand(stat(prefix)?.isFile()&&readLocal(prefix,n)===from,'Çakışma • '+n)
   }
   if(to!==null){
    j.tmp=prefix+'.new'
    const mode=j.bak?stat(j.bak).mode&0o777:(s.fileModes?.[n]??0o644)&0o777
    fs.writeFileSync(j.tmp,to,{flag:'wx',mode})
    fs.chmodSync(j.tmp,mode)
    fs.linkSync(j.tmp,file);j.wrote=true;fs.unlinkSync(j.tmp)
   }
  }
 }catch(e){
  let fail=false
  for(const j of touched.reverse())try{
   if(j.wrote&&readLocal(j.file,j.n)===j.to)fs.unlinkSync(j.file)
   if(j.bak){fs.linkSync(j.bak,j.file);fs.unlinkSync(j.bak)}
   if(j.tmp&&stat(j.tmp))fs.unlinkSync(j.tmp)
  }catch{fail=true}
  for(const d of dirs.reverse())try{fs.rmdirSync(d)}catch{}
  throw Error(e.message+(fail?' • Geri yükleme eksik. Gizli .trio- yedeklerini kontrol et.':''))
 }
 for(const j of jobs)if(j.bak)try{fs.unlinkSync(j.bak)}catch{}
}
export function diff(s,n){
 demand(changed(s).includes(n),'Dosya taslakta yok.')
 const before=s.base[n]??'',after=s.draft[n]??''
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'trio-diff-'))
 try{
  fs.writeFileSync(path.join(dir,'a'),before);fs.writeFileSync(path.join(dir,'b'),after)
  try{execFileSync('/usr/bin/diff',['-u','a','b'],{cwd:dir,stdio:'pipe'})}
  catch(e){if(e.status===1)return e.stdout.toString().split('\n').slice(2).join('\n');throw e}
  return ''
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}

// User-authorized operations are staged with the draft. Agents can only edit text.
export function stageFiles(s,operations=[]){
 demand(Array.isArray(operations)&&operations.length<=20,'Geçersiz dosya işlemi.')
 const copy={...s,base:{...s.base},draft:{...s.draft},fileModes:{...s.fileModes},operations:[...(s.operations||[])],beforeDelete:{...s.beforeDelete}}
 const occupied=new Set(copy.operations.flatMap(o=>[o.from,o.to].filter(Boolean)).map(lower))
 for(const op of operations){
  const {from,to}=op
  demand(!s.demo&&safe(from)&&s.project.files.includes(from)&&!occupied.has(lower(from)),'Geçersiz dosya işlemi.')
  const text=current(copy,from),f=locate(s.project.root,from)
  demand(text!==null&&readLocal(f,from)===copy.base[from]&&!copy.conflicts?.[from],'Dosya sonradan değişti. İşlem durduruldu • '+from)
  occupied.add(lower(from))
  copy.fileModes[from]=stat(f).mode&0o777
  if(to!==null){
   demand(safe(to)&&!sensible(text,to)&&!occupied.has(lower(to))&&!Object.keys(copy.draft).some(k=>lower(k)===lower(to))&&
    !s.project.files.some(k=>lower(k)===lower(to))&&!stat(locate(s.project.root,to))&&current(copy,to)===null,'Hedef dosya mevcut veya geçersiz.')
   occupied.add(lower(to))
   copy.fileModes[to]=copy.fileModes[from]
   copy.draft[to]=text
  }else if(text!==copy.base[from])copy.beforeDelete[from]=text
  copy.draft[from]=null
  copy.operations.push({from,to})
 }
 return {base:copy.base,draft:copy.draft,fileModes:copy.fileModes,operations:copy.operations,beforeDelete:copy.beforeDelete}
}

// Only a user action on the current approval screen can retract a saved operation.
export function unstageFile(s,request){
 const invalid='Geçersiz dosya işlemi.'
 demand(s.state==='approve'&&!s.demo&&s.id===request?.id&&s.round===request.round,invalid)
 const i=s.operations?.findIndex(op=>op.from===request.from&&op.to===request.to)
 demand(i>=0,invalid)
 const {from,to}=s.operations[i]
 demand(s.draft[from]===null&&typeof s.base[from]==='string',invalid)
 const restored=to===null?s.beforeDelete?.[from]??s.base[from]:s.draft[to]
 demand(typeof restored==='string'&&!sensible(restored,from),invalid)
 if(to!==null){
  // Preserve edits to the renamed file without recreating the destination on approval.
  for(const task of s.plan.tasks)task.files=[...new Set(task.files.map(n=>n===to?from:n))]
  delete s.draft[to];delete s.base[to];delete s.fileModes?.[to]
 }
 if(restored===s.base[from])delete s.draft[from]
 else s.draft[from]=restored
 delete s.fileModes?.[from];delete s.beforeDelete?.[from]
 s.operations.splice(i,1)
}

function reconcile(base,draft,live,n){
 if(![base,draft,live].every(x=>typeof x==='string'))return null
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'trio-merge-'))
 try{
  for(const [name,text] of Object.entries({base,draft,live}))fs.writeFileSync(path.join(dir,name),text,{mode:0o600})
  const output=execFileSync('/usr/bin/git',['merge-file','-p','live','base','draft'],{cwd:dir,encoding:'utf8',stdio:'pipe',timeout:5000,maxBuffer:600000,env:{PATH:'/usr/bin:/bin',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null'}})
  return output.trim()&&Buffer.byteLength(output)<=180000&&!sensible(output,n)?output:null
 }catch{return null}finally{fs.rmSync(dir,{recursive:true,force:true})}
}
// Rebuild snapshots from disk without expanding the user's approved file list.
// On conflicts keep the previous proposal separately, never replace a live edit.
export function refreshDraft(s){
 if(s.demo)return
 const fresh={project:s.project,base:{},draft:{},conflicts:{...s.conflicts}},refreshed=[]
 const ops=[...(s.operations||[])]
 const unavailable=new Set()
 function reload(n){
  try{return snapshot(fresh,n)}
  catch{
   // The path may now hold a secret, link, oversized file or an unapproved new file.
   // Never bring its contents into the session or let it trap the remaining draft.
   unavailable.add(n)
   return undefined
  }
 }
 for(const n of changed(s)){
  const live=reload(n),before=s.base[n],draft=s.draft[n]
  if(live!==before)refreshed.push(n)
  if(ops.some(op=>op.from===n||op.to===n)&&live!==before){
   // A changed source must never be deleted via an earlier approval.
   continue
  }
  if(live===draft)continue
  if(live===before)fresh.draft[n]=draft
  else{
   const merged=reconcile(before,draft,live,n)
   if(merged!==null)fresh.draft[n]=merged
   else fresh.conflicts[n]={before,proposed:draft}
  }
 }
 for(const n of Object.keys(fresh.conflicts)){
  const live=reload(n)
  if(live===fresh.conflicts[n].proposed)delete fresh.conflicts[n]
  else fresh.conflicts[n]={...fresh.conflicts[n],unavailable:unavailable.has(n)}
 }
 const operations=ops.filter(({from,to})=>{
  if(!refreshed.includes(from)&&!refreshed.includes(to))return true
  delete s.beforeDelete?.[from];delete s.fileModes?.[from]
  delete fresh.draft[from]
  if(to){
   delete s.fileModes?.[to]
   if(s.draft[to]!==s.base[from])fresh.conflicts[to]={before:s.base[from],proposed:s.draft[to],unavailable:unavailable.has(to)}
   delete fresh.draft[to]
  }
  return false
 })
 Object.assign(s,fresh,{refreshed,operations})
}
export function conflictPatch(s,n){
 demand(Object.hasOwn(s.conflicts||{},n),'Dosya taslakta yok.')
 const {before,proposed}=s.conflicts[n]
 return diff({base:{[n]:before},draft:{[n]:proposed}},n)
}

