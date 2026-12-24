import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import dns from 'node:dns/promises'
import http from 'node:http'
import https from 'node:https'
import {isIP} from 'node:net'
import {setTimeout as delay} from 'node:timers/promises'
import ipaddr from 'ipaddr.js'
import {demand,sensible} from './files.mjs'

export function isPublic(value){
 if(!isIP(value))return false
 const ip=ipaddr.parse(value)
 if(ip.range()!=='unicast')return false
 if(ip.kind()==='ipv6')return ip.match(ipaddr.parse('2000::'),3)
 return true
}
export function webAddress(raw){
 demand(typeof raw==='string'&&raw.trim().length>0&&raw.length<=3072&&!/[\u0000-\u001f\\]/.test(raw),'Geçerli bir web adresi gir.')
 const value=raw.trim()
 let u
 try{u=new URL(/^[a-z][\w+.-]*:/i.test(value)?value:'https://'+value)}catch{throw Error('Web adresi okunamadı.')}
 demand(['http:','https:'].includes(u.protocol)&&!u.port&&!u.username&&!u.password,'Yalnızca standart HTTP veya HTTPS adresleri açılır. Kullanıcı bilgisi ekleme.')
 const host=u.hostname.replace(/^\[|\]$/g,'').toLowerCase()
 demand(isIP(host)?isPublic(host):(/^[a-z0-9.-]+\.[a-z]{2,63}$/i.test(host)&&!/(\.|^)(?:localhost|internal|local|lan|home|intranet|arpa|localdomain|onion|invalid|test)$/i.test(host)&&!host.includes('..')),'Yalnızca internete açık adresler incelenebilir.')
 for(const key of u.searchParams.keys())demand(!/(?:token|secret|password|passcode|api.?key|session|credential|signature|^sig$|^key$|^auth$|^code$)/i.test(key),'Gizli bilgi veya giriş kodu içerebilen bağlantılar açılamaz. Herkese açık adresi kullan.')
 demand(!sensible(u.href)&&!/(access_token|id_token|password|auth_token|api_key|session_id|refresh_token)=/i.test(u.hash),'Bu bağlantıda özel erişim bilgisi olabilir.')
 return u
}
export async function resolvePublic(host,lookup=dns.lookup){
 const name=host.replace(/^\[|\]$/g,'')
 const records=isIP(name)?[{address:name,family:isIP(name)}]:await lookup(name,{all:true,verbatim:true})
 demand(records?.length&&records.every(x=>isPublic(x.address)),'Adres yerel veya özel bir ağa yönleniyor. İnceleme durdu.')
 return records.find(r=>r.family===4)||records[0]
}
function readResource(u,addr,headers,budget,signal){
 const transport=u.protocol==='https:'?https:http
 return new Promise((resolve,reject)=>{
  const req=transport.get(u,{agent:false,signal,headers,
   family:addr.family,autoSelectFamily:false,
   lookup:(_name,opts,cb)=>opts.all?cb(null,[addr]):cb(null,addr.address,addr.family)
  },res=>{
   const size=Number(res.headers['content-length']||0)
   if(res.headers['content-encoding']&&res.headers['content-encoding']!=='identity'){res.destroy();reject(Error('Sayfa beklenmeyen bir sıkıştırma biçimi gönderdi.'));return}
   if(size>6e6||budget.bytes+size>38e6){res.destroy();reject(Error('Web kaynağı boyut sınırını aştı.'));return}
   const data=[];let total=0
   res.on('data',chunk=>{
    total+=chunk.length;budget.bytes+=chunk.length
    if(total>6e6||budget.bytes>38e6)res.destroy(Error('Sayfa boyut sınırını aştı.'))
    else data.push(chunk)
   })
   res.on('error',reject)
   res.on('end',()=>resolve({code:res.statusCode,headers:res.headers,body:Buffer.concat(data)}))
   res.on('aborted',()=>reject(Error('Yanıt tamamlanmadan bağlantı kesildi.')))
  })
  req.setTimeout(11500,()=>req.destroy(Error('Web kaynağı zaman aşımına uğradı.')))
  req.on('error',reject)
 })
}
const redirect=new Set([301,302,303,307,308])
export function network(signal,resolve=resolvePublic,fetchBytes=readResource){
 const cached=new Map(),budget={count:0,bytes:0,blocked:0}
 async function read(raw,headers={},first=true,requiredOrigin=null){
  let url=webAddress(raw)
  for(let n=0;n<=5;n++){
   signal.throwIfAborted()
   demand(!requiredOrigin||url.origin===requiredOrigin,'Site dışı veri isteği engellendi.')
   demand(++budget.count<=220,'Sayfa çok fazla kaynak istedi.')
   if(!cached.has(url.hostname)){
    demand(cached.size<45,'Alan adı sınırı aşıldı.')
    cached.set(url.hostname,resolve(url.hostname))
   }
   const pinned=await cached.get(url.hostname)
   signal.throwIfAborted()
   const result=await fetchBytes(url,pinned,{'accept-encoding':'identity','accept-language':'tr-TR,tr;q=0.9,en;q=0.7',...headers},budget,signal)
   if(redirect.has(result.code)){
    demand(result.headers.location,'Yönlendirme hedefi bulunamadı.')
    const target=webAddress(new URL(result.headers.location,url).href)
    demand(url.protocol!=='https:'||target.protocol==='https:','Güvensiz yönlendirme durduruldu.')
    url=target;continue
   }
   if(first){
    demand(result.code>=200&&result.code<300,'Site HTTP '+result.code+' ile yanıt verdi. İçerik alınmadı.')
    demand(/^(text\/html|application\/xhtml\+xml|text\/plain)(?:;|$)/i.test(result.headers['content-type']||'')&&!/attachment/i.test(result.headers['content-disposition']||''),'Bağlantı görüntülenebilir bir web sayfası değil.')
   }
   const filtered={}
   for(const key of ['content-type','content-language','access-control-allow-origin','cross-origin-resource-policy','content-security-policy','x-content-type-options']){
    if(typeof result.headers[key]==='string')filtered[key]=result.headers[key]
   }
   return {url:url.href,response:{status:result.code,headers:filtered,body:result.body}}
  }
  throw Error('Sayfa çok fazla yönlendirme yaptı.')
 }
 return {budget,read}
}
function findBrowser(){
 const dir=path.join(os.homedir(),'Library/Caches/ms-playwright')
 let extra=[]
 try{extra=fs.readdirSync(dir).filter(n=>/^chromium_headless_shell-\d+$/.test(n)).sort().reverse().map(n=>path.join(dir,n,'chrome-headless-shell-mac-arm64/chrome-headless-shell'))}catch{}
 return ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Chromium.app/Contents/MacOS/Chromium',...extra].find(n=>fs.existsSync(n))
}
// Runs inside a disposable rendering context. It receives no project text or credentials.
function inspectLayout(){
 const clip=(s,n=160)=>String(s||'').trim().replace(/\s+/g,' ').slice(0,n)
 const visible=el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'
 const elements=q=>Array.from(document.querySelectorAll(q)).slice(0,1100).filter(visible)
 const metrics=e=>{
  const r=e.getBoundingClientRect(),style=getComputedStyle(e)
  return {tag:e.tagName.toLowerCase(),label:clip(e.innerText||e.getAttribute('aria-label')||e.alt,90),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),font:clip(style.fontFamily,65),size:style.fontSize,color:style.color,background:style.backgroundColor}
 }
 const links=elements('a[href],button,[role="button"]'),images=elements('img')
 const accents=elements('h1,h2,header,main,nav,button,[role="button"],a[href],img').filter(e=>e.getBoundingClientRect().y<innerHeight).slice(0,28).map(metrics)
 const frameworks=[]
 for(const [selector,framework] of [['#__next,script[src*="/_next/"]','Next.js'],['#__nuxt,script[src*="/_nuxt/"]','Nuxt'],['link[href*="wp-content/"]','WordPress'],['[ng-version]','Angular'],['meta[name="generator"]',clip(document.querySelector('meta[name="generator"]')?.content,70)]]){
  if(framework&&document.querySelector(selector))frameworks.push(framework)
 }
 return {title:clip(document.title,220),description:clip(document.querySelector('meta[name="description"]')?.content,350),lang:clip(document.documentElement.lang,32),
  viewport:[innerWidth,innerHeight],width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,
  headings:elements('h1,h2,h3').slice(0,24).map(h=>h.tagName+' '+clip(h.innerText,135)),frameworkHints:frameworks,
  navigation:elements('nav a,header a').map(e=>clip(e.innerText,65)).filter(Boolean).slice(0,14),
  visibleButtons:elements('button,[role="button"]').map(e=>clip(e.innerText||e.getAttribute('aria-label'),70)).filter(Boolean).slice(0,15),
  firstViewport:accents,images:images.length,missingAlt:images.filter(x=>!x.hasAttribute('alt')).length,unloadedImages:images.filter(e=>e.complete&&!e.naturalWidth).length,
  formCount:document.forms.length,horizontalOverflow:document.documentElement.scrollWidth>innerWidth+4,
  linksAndButtons:links.length,text:(document.body?.innerText||'').replace(/\n{3,}/g,'\n\n').slice(0,14500)}
}
const ua='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36'
const mobileUA='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36'
const resourceKinds=new Set(['stylesheet','font','image','script','xhr','fetch'])
export async function renderScreen(browser,net,doc,mobile,signal){
 const viewport=mobile?{width:390,height:844}:{width:1360,height:860}
 const userAgent=mobile?mobileUA:ua
 const ctx=await browser.newContext({viewport,userAgent,deviceScaleFactor:1,locale:'tr-TR',isMobile:mobile,hasTouch:mobile,
  acceptDownloads:false,permissions:[],serviceWorkers:'block',reducedMotion:'reduce',colorScheme:'light'})
 try{
  const page=await ctx.newPage()
  ctx.on('page',other=>{if(other!==page)other.close().catch(()=>{})})
  page.on('dialog',d=>d.dismiss().catch(()=>{}))
  await ctx.routeWebSocket('**/*',ws=>ws.close().catch(()=>{}))
  let first=true,blocked=0
  await ctx.route('**/*',async route=>{
   const req=route.request()
   try{
    signal.throwIfAborted()
    const target=webAddress(req.url())
    if(first&&req.resourceType()==='document'&&req.frame()===page.mainFrame()&&target.href.split('#')[0]===doc.url.split('#')[0]){
     first=false;await route.fulfill(doc.response);return
    }
    const type=req.resourceType()
    if(req.method()!=='GET'||!resourceKinds.has(type)||req.frame()!==page.mainFrame())throw Error('Engellendi')
    const origin=new URL(doc.url).origin
    if((type==='xhr'||type==='fetch')&&target.origin!==origin)throw Error('Site dışı veri isteği engellendi.')
    if(origin.startsWith('https:')&&target.protocol!=='https:')throw Error('Karışık içerik engellendi.')
    const hdr={'user-agent':userAgent,accept:req.headers().accept||'*/*'}
    if(type==='font')hdr.origin=origin
    const item=await net.read(target.href,hdr,false,type==='xhr'||type==='fetch'?origin:null)
    if(item.response.status>=400)blocked++
    await route.fulfill(item.response)
   }catch{blocked++;await route.abort('blockedbyclient').catch(()=>{})}
  })
  await page.goto(doc.url,{waitUntil:'domcontentloaded',timeout:18000})
  await page.waitForLoadState('load',{timeout:3800}).catch(()=>{})
  await delay(650,null,{signal})
  signal.throwIfAborted()
  demand(!first&&page.url().split('#')[0]===doc.url.split('#')[0],'Sayfa beklenmedik bir adrese geçti.')
  const data=await page.evaluate(inspectLayout)
  demand(data&&typeof data.title==='string'&&typeof data.text==='string'&&JSON.stringify(data).length<100000,'Sayfa verileri okunamadı.')
  data.layoutViewport=data.viewport
  data.viewport=[viewport.width,viewport.height]
  demand(!/^(just a moment|access denied|attention required|security check|403 forbidden|robot check)/i.test(data.title)&&!/^(verify you are human|checking your browser|enable javascript and cookies to continue)/i.test(data.text.trim()),'Site doğrulama veya oturum açma istiyor. Bu engel otomatik geçilmez.')
  demand(data.text.trim()||data.images||data.firstViewport.length,'Sayfa okunabilir içerik sunmadı.')
  const jpeg=await page.screenshot({type:'jpeg',quality:76,timeout:6500,animations:'disabled',scale:'css'})
  demand(page.url().split('#')[0]===doc.url.split('#')[0],'Sayfa beklenmedik bir adrese geçti.')
  return {data:{...data,blocked},jpeg:jpeg.toString('base64')}
 }finally{await ctx.close().catch(()=>{})}
}

export async function captureSite(value,signal,progress=()=>{}){
 const target=webAddress(value)
 const executablePath=findBrowser()
 demand(executablePath,'Web incelemesi için Chrome veya Chromium gerekli.')
 const ctrl=new AbortController(),combined=AbortSignal.any([ctrl.signal,signal])
 let browser,timeout
 const stop=()=>{browser?.close().catch(()=>{})}
 combined.addEventListener('abort',stop,{once:true})
 try{
  timeout=setTimeout(()=>ctrl.abort(),45000)
  const {chromium}=await import('playwright-core')
  const net=network(combined)
  progress('Sayfa alınıyor…')
  const document=await net.read(target.href,{'user-agent':ua,accept:'text/html,application/xhtml+xml'})
  combined.throwIfAborted()
  // No direct Chromium network. Only the constrained, DNS-pinned GET handler provides resources.
  browser=await chromium.launch({executablePath,headless:true,chromiumSandbox:true,timeout:12500,args:[
   '--disable-background-networking','--disable-sync','--disable-quic','--no-first-run','--disable-component-update',
   '--proxy-server=http://trio.invalid:1','--proxy-bypass-list=<-loopback>','--host-resolver-rules=MAP * ~NOTFOUND',
   '--force-webrtc-ip-handling-policy=disable_non_proxied_udp'
  ]})
  combined.throwIfAborted()
  progress('Masaüstü ve mobil görünüm inceleniyor…')
  const [desktop,mobile]=await Promise.all([false,true].map(m=>renderScreen(browser,net,document,m,combined)))
  combined.throwIfAborted()
  return {requested:target.href,url:document.url,at:Date.now(),desktop,mobile}
 }catch(e){
  if(signal.aborted)throw Error('İnceleme durduruldu.')
  if(ctrl.signal.aborted||e.name==='TimeoutError')throw Error('Site zamanında açılmadı. Daha sonra tekrar deneyebilirsin.')
  if(e.code==='ENOTFOUND'||e.code==='EAI_AGAIN')throw Error('Site adresi çözülemedi. Alan adını kontrol et.')
  if(e.code)throw Error('Web bağlantısı kurulamadı • '+String(e.code).slice(0,60))
  if(/browserType|page\.|browser\.|context\.|Target closed/.test(e.message))throw Error('Chrome sayfayı görüntüleyemedi. Başka bir herkese açık sayfa dene.')
  throw e
 }finally{clearTimeout(timeout);ctrl.abort();await browser?.close().catch(()=>{})}
}

