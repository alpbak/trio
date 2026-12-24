import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {current,changed,demand,sensible} from './files.mjs'
import {execute} from './providers.mjs'

export const checks={
 node:'Node.js • node --test',
 python:'Python • unittest discover',
 swift:'Swift · Xcode',
 syntax:'Sözdizimi • JS, JSON, PHP, Python'
}
const python=['/Library/Frameworks/Python.framework/Versions/3.13/bin/python3','/opt/homebrew/bin/python3','/usr/bin/python3'].find(f=>fs.existsSync(f))
const php=['/opt/homebrew/bin/php','/usr/local/bin/php'].find(f=>fs.existsSync(f))
const swift=['/Applications/Xcode.app/Contents/Developer/Toolchains/XcodeDefault.xctoolchain/usr/bin/swift-frontend','/Library/Developer/CommandLineTools/usr/bin/swift-frontend'].find(f=>fs.existsSync(f))
const sandbox='/usr/bin/sandbox-exec'
function profile(root){
 // Restrict processes to the runtime, OS libraries and a disposable text-only copy.
 return `(version 1)
 (deny default) (import "system.sb") (allow syscall*) (allow mach-bootstrap) (deny network*)
 (allow signal (target self))
 (allow process-exec ${swift?`(literal "${fs.realpathSync(swift)}")`:''} (literal "${fs.realpathSync(process.execPath)}") (subpath "/usr/bin") (subpath "/Library/Frameworks/Python.framework") (subpath "/opt/homebrew/Cellar") (subpath "/usr/local/Cellar"))
 (allow process-fork)
 (allow sysctl-read) (allow process-info* (target self)) (allow file-map-executable) (allow mach-lookup (global-name "com.apple.system.logger"))
 (allow file-read-metadata file-test-existence)
 (allow file-read* (subpath "/System") (subpath "/usr") (subpath "/bin") (subpath "/Library/Developer") (subpath "/Library/Frameworks/Python.framework") (subpath "/opt/homebrew/Cellar") (subpath "/opt/homebrew/opt") (literal "/opt/homebrew/etc/openssl@3/openssl.cnf") (subpath "/Applications/Xcode.app") (literal "${fs.realpathSync(process.execPath)}") (literal "/dev/null") (literal "/dev/urandom") (literal "/dev/random") (subpath "/private/var/db/timezone") (literal "/private/etc/localtime"))
 (allow file-read* file-write* (subpath ${JSON.stringify(root)}) (literal "/dev/null"))`
}
export async function verify(s,kind,signal){
 demand(Object.hasOwn(checks,kind)&&!s.demo,'Geçersiz test seçimi.')
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'trio-check-')))
 const report={label:checks[kind],ok:true,ran:0,skipped:0,output:''}
 const append=line=>{report.output=(report.output+'\n'+line).trim().slice(-4800)}
 const until=Date.now()+60000
 try{
  demand(fs.existsSync(sandbox),'macOS test koruması bulunamadı. Komut çalıştırılmadı.')
  const call=async(exe,args)=>{
   signal.throwIfAborted()
   demand(exe&&Date.now()<until,'Araç bulunamadı veya süre sınırı doldu.')
   const r=await execute(sandbox,['-p',profile(root),exe,...args],{
    env:{PATH:'/usr/bin:/bin',LANG:'en_US.UTF-8',HOME:root,TMPDIR:root,CI:'true',NO_COLOR:'1'},
    cwd:root,signal,ms:Math.max(1000,until-Date.now())
   })
   const output=(r.out+'\n'+r.err).replaceAll(root,'<kopya>').replace(/\x1b\[[0-9;]*m/g,'').trim()
   if(r.code!==0){report.ok=false;append('Çıkış • '+r.code)}
   if(kind!=='syntax'&&/\b(?:Ran 0 tests?|tests 0|no tests found)\b/i.test(output)){
    report.ok=false;append('Çalıştırılacak test bulunamadı.')
   }
   report.ran++
   if(output)append(sensible(output)?'Olası gizli bilgi nedeniyle çıktı gizlendi.':output.slice(-4000))
  }
  const candidates=(kind==='syntax'||kind==='swift')?changed(s):[...new Set([...s.project.files,...changed(s)])]
  demand(candidates.length<=4000,'Test kopyası 4.000 dosya sınırını aşıyor. Alt klasör seç.')
  let bytes=0
  const copy={...s,base:{...s.base}}
  for(const n of candidates){
   signal.throwIfAborted()
   if(kind!=='syntax'&&kind!=='swift'&&!(/\.(?:[cm]?js|json|tsx?|py|txt|html|css|ya?ml|toml|ini|md)$/i.test(n)))continue
   let src;try{src=current(copy,n)}catch{report.skipped++;continue}
   if(src===null){report.skipped++;continue}
   bytes+=Buffer.byteLength(src);demand(bytes<30e6,'Test kopyası 30 MB sınırını aşıyor.')
   const f=path.join(root,n)
   fs.mkdirSync(path.dirname(f),{recursive:true,mode:0o700});fs.writeFileSync(f,src,{flag:'wx',mode:0o600})
  }
  if(kind==='node')await call(process.execPath,['--test','--test-concurrency=1','--test-timeout=15000'])
  if(kind==='python')await call(python,['-I','-B','-S','-m','unittest','discover','-s','.'])
  if(kind==='syntax'||kind==='swift'){
   for(const n of candidates){
    const f=path.join(root,n)
    if(!fs.existsSync(f))continue
    if(kind==='swift'){
     if(/\.swift$/i.test(n))await call(swift,['-parse',f])
     else if(/\.(plist|entitlements|pbxproj)$/i.test(n))await call('/usr/bin/plutil',['-lint',f])
     else if(/\.(storyboard|xib|xcscheme)$/i.test(n))await call('/usr/bin/xmllint',['--nonet','--noout',f])
     else report.skipped++
    }else if(/\.[cm]?js$/i.test(n))await call(process.execPath,['--check',f])
    else if(/\.php$/i.test(n))await call(php,['-n','-l',f])
    else if(/\.py$/i.test(n))await call(python,['-I','-B','-S','-c','import ast,sys; ast.parse(open(sys.argv[1],encoding="utf8").read())',f])
    else if(/\.json$/i.test(n)){
     report.ran++
     try{JSON.parse(fs.readFileSync(f,'utf8'))}catch{report.ok=false;append(n+' • JSON biçimi geçersiz.')}
    }else report.skipped++
   }
  }
  if(!report.ran){report.ok=false;append('Uygun dosya bulunamadı.')}
 }catch(e){signal.throwIfAborted();report.ok=false;append(e.message)}
 finally{fs.rmSync(root,{recursive:true,force:true})}
 return report
}
