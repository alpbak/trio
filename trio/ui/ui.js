'use strict'
const $=id=>document.getElementById(id)
const send=(action,value=null)=>window.webkit.messageHandlers.trio.postMessage({action,value})
const esc=t=>String(t??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const paths={
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 search:'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
 edit:'M14 5l5 5M4 20l5-1L21 7l-4-4L5 15z',
 pin:'M15 3l6 6-3 1-4 5v4L5 10h4l5-4zM10 14l-7 7',
 globe:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18',
 compare:'M3 5h7v14H3zM14 5h7v14h-7z',
 add:'M12 5v14M5 12h14',arrow:'M5 12h14m-6-6 6 6-6 6',up:'M12 20V4m-7 7 7-7 7 7',small:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',
 folder:'M3 7V5a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 2h18',
 lock:'M12 3 4 6v5c0 5 4 9 8 11 4-2 8-6 8-11V6zM9 12l2 2 4-5',
 agent:'M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM5 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M3 7v4m-2-2h4',
 settings:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm6 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
 clock:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M12 7v5l3 2',
 info:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M12 11v5m0-9v.4',
 refresh:'M20 11a8 8 0 1 0-2 7M20 5v6h-6',
 check:'m4 13 5 5L20 6',close:'m6 6 12 12M18 6 6 18', external:'M7 17 18 6M7 6h11v11',
 pause:'M8 5v14m8-14v14',play:'M6 4v16l14-8z',stop:'M5 5h14v14H5z',trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v6m4-6v6',
 file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h6',branch:'M6 3v12m0 4a2 2 0 1 0 0-4 2 2 0 1 0 0 4m12-12a2 2 0 1 0 0-4 2 2 0 1 0 0 4m0 0q0 9-10 10',
 replan:'M4 5v6h6M4 11a8 8 0 1 1 2 7',chat:'M4 4h16v13H9l-5 4V4ZM8 9h8m-8 4h4',
 claude:'M12 2v20M2 12h20M5 5l14 14M5 19 19 5M3 8l18 8M3 16l18-8M8 3l8 18M8 21l8-18',
 codex:'m9 6-6 6 6 6m6-12 6 6-6 6M14 3l-4 18',
 grok:'M18 5a9 9 0 0 0-13 13L21 2m-15 17A9 9 0 0 0 19 6M3 21l11-11',
}
const icon=k=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const btn=(a,text,cls='',ic='',data='',off=false)=>`<button data-a="${a}" data-v="${esc(data)}" class="${cls}" ${off?'disabled':''}>${ic?icon(ic):''}${text}</button>`
const ids=['claude','codex','grok'],name={claude:'Claude',codex:'Codex',grok:'Grok Build',trio:'Trio',you:L("Sen","You")}
const avatar=(id,mini=false)=>`<span class="avatar ${id} ${mini?'mini':''}">${icon(id)}</span>`
const mark=`<svg class="logo" viewBox="0 0 50 50"><g fill="none" stroke="currentColor" stroke-width="6.2"><ellipse cx="25" cy="16" rx="10" ry="12"/><ellipse cx="17" cy="30" rx="10" ry="12" transform="rotate(120 17 30)"/><ellipse cx="33" cy="30" rx="10" ry="12" transform="rotate(-120 33 30)"/></g></svg>`
const motif=`<svg class="motif" viewBox="0 0 186 118" fill="none" aria-hidden="true">${[[-25,48,'#d68351'],[0,90,'#267459'],[25,132,'#738cc2']].map(([a,x,c])=>`<g transform="rotate(${a} ${x} 59)" stroke="${c}">${Array.from({length:8},(_,i)=>`<ellipse cx="${x}" cy="59" rx="${32-i*1.6}" ry="${53-i*1.4}" transform="rotate(${i*3.8} ${x} 59)" stroke-width="1.15"/>`).join('')}</g>`).join('')}</svg>`
let mode='auto'
const followModes=new Map()
const chatDrafts=new Map()
const stateLabels=()=>({answered:L("Sohbet","Chat"),running:L("Çalışıyor","Running"),paused:L("Duraklatıldı","Paused"),approve:L("Plan onayı","Awaiting approval"),ask:L("Yanıt bekliyor","Awaiting your input"),error:L("Durduruldu","Stopped"),ready:L("İnceleme","Review"),applied:L("Uygulandı","Applied"),undone:L("Geri alındı","Undone"),cancelled:L("İptal edildi","Cancelled")})
let S={accounts:{},recent:[]},leader='claude',strict=false,modal='',timer,confirmFn,prompt='',note='',answer='',lastKey='',editing=null
const modalEl=$('modal')
function closeModal(){if(modal==='apiApproval')declineApi();modal='';modalEl.close();confirmFn=null}
function show(key,title,body,wide=false){
 modal=key;modalEl.className=wide?'wide':''
 modalEl.innerHTML=`<div class="between panelTitle"><h2>${esc(title)}</h2><button data-a="close" class="sm" aria-label="${L("Kapat","Close")}">${icon('close')}</button></div>${body}`
 if(!modalEl.open)modalEl.showModal()
}
modalEl.oncancel=()=>{if(modal==='apiApproval')declineApi();modal='';confirmFn=null}
function toast(text){
 if(modalEl.open){modalEl.querySelector('.alert')?.remove();modalEl.insertAdjacentHTML('afterbegin',`<div class="alert">${esc(text)}</div>`);return}
 $('toast').textContent=text;$('toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),6000)
}
function confirmAction(title,body,label,fn,destructive=false){
 confirmFn=fn
 show('confirm',title,`<p class="wrap">${esc(body)}</p><footer class="row end">${btn('close',L("Vazgeç","Cancel"),'ghost')}${btn('confirm',label,destructive?'outline danger':'primary')}</footer>`)
}
const ready=id=>S.accounts[id]?.ok&&S.checked&&!S.login&&!S.syncing
const running=()=>S.run?.state==='running'
const badge=id=>{
 const a=S.accounts[id]
 return `<div class="status ${a?.ok?'ok':a?'warn':''}"><span class="dot"></span>${esc(S.login===id?L("Tarayıcı bekleniyor","Waiting for browser"):S.syncing?L("Kontrol ediliyor…","Checking…"):(id==='grok'&&a?.ok?'Grok Build Pro+':localMessage(a?.label))||L("Denetleniyor…","Checking…"))}</div>`
}
const agentSelect=(value,id)=>`<select id="${id}" aria-label="${L("Ajan","Agent")}">${ids.map(n=>`<option value="${n}" ${n===value?'selected':''}>${name[n]}</option>`).join('')}</select>`
function sidebar(){
 const scroll=$('recent')?.scrollTop||0
 $('side').innerHTML=`<div class="brand">${mark}Trio<button class="lang" data-a="language" aria-label="${L('Switch to English','Türkçeye geç')}" title="${L('Switch to English','Türkçeye geç')}">${L('EN','TR')}</button></div>${btn('new',L("Yeni çalışma<span class=\"spacer\"></span><span class=\"key\">⌘ N</span>","New session<span class=\"spacer\"></span><span class=\"key\">⌘ N</span>"),'new','add','',running())}
 <div class="between recentTitle"><span class="eyebrow">${L("Geçmiş","History")}</span>${btn('archive',L('Tümü','Search all'),'sm','search','',running())}</div><div id="recent">${S.recent.length?S.recent.map(s=>`<div class="history ${s.id===S.run?.id?'active':''}">${btn('open',`<div class="truncate">${esc(s.prompt)}</div><small class="truncate">${esc(s.name==='Genel sohbet'&&s.mode==='chat'?L('Genel sohbet','General chat'):s.name)} · ${s.mode==='chat'&&s.state!=='answered'?L("Sohbet · ","Chat · "):''}${esc(s.state==='error'&&s.quota?L('Kullanım sınırı','Usage limit'):stateLabels()[s.state])}${['paused','error'].includes(s.state)?L(' · Sürdür',' · Resume'):''}</small>`,'','',s.id,running())}<button class="trash" title="${L("Kaydı sil","Delete session")}" aria-label="${L("Kaydı sil","Delete session")}" data-a="delete" data-v="${s.id}" ${running()?'disabled':''}>${icon('trash')}</button></div>`).join(''):L("<p>İlk çalışman burada görünecek.</p>","<p>Your first session will appear here.</p>")}</div>
 <div class="asideBottom">${memoryNav()}${btn('hybrid',L('API ve bütçe','API & budget'),'nav','lock')}${btn('accounts',`${L("Bağlantılar","Connections")} <span class="count">${ids.filter(id=>S.accounts[id]?.ok).length} / 3</span>`,'nav','agent')}${btn('help',L("Nasıl çalışır?","How it works"),'nav','info')}</div>`
 $('recent').scrollTop=scroll
 const p=S.run?.webStart!=null&&!S.run.webCompare?{name:S.run.site?new URL(S.run.site.url).hostname:L("Web incelemesi","Website review")}:S.run?.project||S.project
 $('top').innerHTML=`<div class="inline">${btn(S.run?(p.root||S.run.demo?'files':'help'):'choose',`<span class="truncate" title="${esc(p?.root)}">${esc(p&&!p.root&&S.run?.mode==='chat'&&S.run?.webStart==null?L('Genel sohbet','General chat'):p?.name||L("Proje seç","Choose project"))}</span>${icon(S.run?'info':'down')}`,'project','folder')}${p?.branch?`<span class="sub inline truncate">${icon('branch')}${esc(p.branch)}</span>`:''}${S.run?.demo?L("<span class=\"pill wait\">Yerel prova</span>","<span class=\"pill wait\">Local demo</span>"):''}</div>${S.run?.demo?btn('accounts',L("Model çağrısı yok","No model requests"),'guard','lock'):hybridGuard()}`
}

function home(){
 const p=S.project,web=mode==='web',auto=mode==='auto',chat=mode!=='plan'
 const roles=chat?{claude:L("Soru yanıtlayabilir","Available for questions"),codex:L("Soru yanıtlayabilir","Available for questions"),grok:L("Soru yanıtlayabilir","Available for questions")}:{claude:L("Kod ve test","Code and tests"),codex:L("Kod ve test","Code and tests"),grok:L("Arayüz ve kod","UI and code")}
 roles[leader]=chat?L("Yanıtlayacak","Selected respondent"):L("Plan ve inceleme","Planning and review")
 const askLevel=btn('settings',strict?L("Her kararı sor","Ask every time"):L("Önemli kararları sor","Ask on key decisions"),'smallBtn','chat')
 const subtitle=chat&&allAgents?L('Üç bağımsız yanıt al. Seçtiğin ajan ortak noktaları ve farkları özetlesin.','Get three independent answers. Your selected agent compares them.'):auto?L('Yaz, ne yapılacağına Trio karar versin. Sorunu yanıtlar, değişiklik için plan hazırlar, emin değilse sana sorar.','Write what you need. Trio answers questions, plans changes and asks you when it is unsure.'):web?L("Bir bağlantı ekle. Masaüstü ve mobil görünümü birlikte incele.","Enter a link to compare the desktop and mobile views."):chat?L("Sorunu seçtiğin ajan yanıtlar. Proje dosyaların değişmez.","Your chosen agent answers. Project files stay unchanged."):L("Hedefini yaz. Ekibin bir plan hazırlasın, son kararı sen ver.","Describe your goal. Review the plan before the team starts.")
 const webInput=web?`<div class="webUrl">${icon('globe')}<input id="siteURL" type="url" maxlength="3072" placeholder="${L("https://ornek.com","https://example.com")}" value="${esc(webUrl)}" spellcheck="false" aria-label="${L("Site adresi","Website address")}"></div>`:''
 const webCheck=web?`<label class="check webCheck"><input id="webCompare" type="checkbox" ${webCompare?'checked':''}>${L("Projemle karşılaştır","Compare with my project")}</label>`:''
 const controls=chat?`<label class="inline responder">${avatar(leader,true)}${agentSelect(leader,'respondent')}</label><label class="check askAll"><input id="askAll" type="checkbox" ${allAgents?'checked':''}>${L("Üçüne sor","Ask all three")}</label>${auto&&p&&!allAgents?askLevel:''}`:`<div class="row">${btn('settings',L(name[leader]+' yönetsin ','Lead · '+name[leader]+' ')+(taskCount?' · '+taskCount+' ':'')+icon('down'),'smallBtn','settings')}${askLevel}</div>`
 const scope=p?`<div class="inline">${btn('files',esc(p.count)+L(" kaynak dosyası · Kapsamı incele"," source files · Review scope"),'sm ghost','file')}${chat?L("<button class=\"sm ghost\" aria-label=\"Projeyi ayır\" title=\"Projeyi sohbetten ayır\" data-a=\"detach\">","<button class=\"sm ghost\" aria-label=\"Detach project\" title=\"Detach project\" data-a=\"detach\">")+icon('close')+'</button>':''}</div>`:btn('choose',chat?L("Proje ekle · İsteğe bağlı","Attach project · Optional"):L("Proje klasörünü seç","Choose project folder"),'sm ghost','folder')
 $('home').innerHTML=`<div class="hero"><div><h1>${web?L("Hangi <em>siteye bakalım?</em>","Which <em>site should we review?</em>"):auto?L('Ne <em>yapalım?</em>','What do <em>you need?</em>'):chat?L("Ne <em>merak ediyorsun?</em>","What are you <em>curious about?</em>"):L("Ne <em>geliştirelim?</em>","What should <em>we build?</em>")}</h1><p>${subtitle}</p></div>${motif}</div>
 <div class="composer mainInput ${web?'webInput':''}">${webInput}<textarea id="prompt" maxlength="12000" rows="3" aria-label="${auto?L('İsteğin','Your request'):chat?L("Sorun","Question"):L("Proje hedefi","Project goal")}" placeholder="${web?L("İsteğe bağlı · Neye dikkat edelim? Örneğin, mobil menü ve kayıt akışı…","Optional · What should we focus on? For example, the mobile menu…"):auto?(p?L('Bir soru sor veya neyi değiştirmek istediğini yaz…','Ask a question or describe a change…'):L('Bir soru yaz. Değişiklik istiyorsan önce proje klasörünü ekle…','Ask a question. To change files, attach your project folder first…')):chat?(p?L("Bu iki uygulama ne yapıyor? Birbirlerine nasıl bağlanıyorlar?","What do these two apps do? How are they connected?"):L("Bir soru yaz veya projen hakkında konuşmak için klasör seç…","Ask a question or choose a project folder…")):L("Örneğin, üyelik ekranına şifremi unuttum akışı ekle ve testlerini yaz…","For example, add a password reset flow and tests…")}">${esc(prompt)}</textarea>
 <div class="between toolbar"><div class="row">${controls}${webCheck}</div><div class="inline sendGroup">${modeSelect('route',mode,['auto','chat','web','plan'])}${btn('start',(auto?L('Gönder ','Send '):web?L("Siteyi incele ","Review site "):chat?L("Soruyu gönder ","Ask question "):L("Planı hazırla ","Create plan "))+icon('arrow'),'primary')}</div></div></div>
 <div class="between below">${scope}${isPanel()?'':apiShortcut()}
 <span class="sub inline">${icon(chat&&(!auto||isPanel())?'lock':'check')} ${isPanel()?L('Salt okunur · 3 yanıt + karşılaştırma','Read-only · 3 replies + comparison'):web?(leader==='grok'?L("Metin ve ölçümler","Text and layout metrics"):L("Ekran görüntüleri ve metin","Screenshots and text")):auto?L('Dosyalara yazmadan önce onayını ister','Asks before writing files'):chat?L("Salt okunur · Tek ajan","Read-only · One agent"):L("Yazmadan önce onayını ister","Asks before writing")}</span></div>
 <div class="agents"><div class="between"><h2>${L("Ekibin","Your team")}</h2>${btn('accounts',L("Bağlantıları yönet ","Manage connections ")+icon('small'),'sm ghost')}</div>
 <div class="cards">${ids.map(id=>`<button class="card ${chat&&id===leader?'responding':''}" data-a="${chat?'respondent':'accounts'}" data-v="${id}" ${chat?'aria-pressed="'+(leader===id)+'"':''}><div class="inline">${avatar(id)}<div><strong>${name[id]}</strong><span class="sub">${chat&&id!==leader?(S.accounts[id]?.ok?L("Yanıtlayan olarak seç","Select to answer"):L("Bağlantıyı yönet","Manage connection")):roles[id]}</span></div></div>${badge(id)}</button>`).join('')}</div></div>
 <div class="sample">${L("Planlama akışını dene.","Explore the planning workflow.")} ${btn('demo',L("Prova başlat","Try demo"),'sm','play')}</div>`
}
function readable(text){
 return esc(text).split(/(\x60\x60\x60[\s\S]*?\x60\x60\x60)/g).map((part,i)=>{
  if(i%2)return '<pre>'+part.slice(3,-3).replace(/^[a-z\d_-]*\n/i,'')+'</pre>'
  return part.replace(/\x60([^\n\x60]+)\x60/g,'<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>')
 }).join('')
}
const modeNames=()=>({auto:L('Otomatik','Auto'),chat:L('Soru sor','Ask'),web:L('Web incele','Review website'),plan:L('Plan hazırla','Plan')})
const modeSelect=(id,value,list,off=[])=>`<select id="${id}" class="modeSelect" aria-label="${L('Çalışma biçimi','Session mode')}" title="${L('Çalışma biçimi','Session mode')}">${list.map(k=>`<option value="${k}" ${k===value?'selected':''} ${off.includes(k)?'disabled':''}>${modeNames()[k]}</option>`).join('')}</select>`
const canPlan=s=>!!s.project?.root&&(s.webStart==null||s.webCompare)
const followMode=s=>followModes.get(s.id)||(s.allAgents?'chat':s.route||'auto')
function chatScreen(s){
 const waiting=s.state==='running',didAnswer=s.state==='answered',asking=s.state==='ask'&&s.asks?.length>0
 const newMessage=lastKey!==s.id+'-'+s.messages.length+'-'+s.state
 const focus=document.activeElement?.id==='follow',pos=$('follow')?.selectionStart
 if(newMessage)answer=''
 const answering=document.activeElement?.id==='answer',caret=$('answer')?.selectionStart
 lastKey=s.id+'-'+s.messages.length+'-'+s.state
 const list=s.messages.map((m,i)=>{
  if(m.who==='you')return `<div class="userBubble wrap">${esc(m.text)}${m.page&&!m.text.includes(m.page)?'<small class="pageUrl">'+esc(m.page)+'</small>':''}</div>${s.site&&s.webStart===i?webPanel(s):''}`
  if(m.kind==='ask')return asking&&i===s.messages.length-1?'':`<article class="response"><div class="inline">${avatar(m.who,true)}<b>${name[m.who]} ${L('sordu','asked')}</b></div><div class="wrap reply">${esc(m.text)}</div></article>`
  const sources=m.sources||[],inc=m.included||[]
  return `<article class="response"><div class="inline">${avatar(m.who,true)}<b>${m.api?esc(m.api)+' · API':name[m.who]}${m.comparison?L(' · Karşılaştırma',' · Comparison'):''}</b><span class="spacer"></span>${btn('copyAnswer',L('Kopyala','Copy'),'sm ghost','',i)}</div>${m.comparison?compareCard(m,i):`<div class="wrap reply">${readable(m.text)}</div>`}
  ${inc.length?`<details class="refs"><summary>${L("İncelenen dosyalar ·","Files reviewed ·")} ${inc.length}</summary>${inc.map(p=>`<div class="inline">${icon('file')}<code>${esc(p)}</code>${sources.includes(p)?L("<small>Kaynak</small>","<small>Source</small>"):''}</div>`).join('')}</details>`:''}</article>`
 }).join('')
 const retry=s.state==='error'||s.state==='paused'
 const latest=[...s.messages].reverse().find(m=>m.who!=='you')
 $('run').innerHTML=`<div class="between chatHeader"><div class="inline"><span class="eyebrow">${L("Sohbet","Chat")}</span><span class="pill">${icon('lock')} ${L('Dosyalar değişmez','Files unchanged')}</span></div>
 <div class="inline"><small>${s.calls} / ${s.limit} ${L("istek","requests")}</small>${!waiting&&latest&&!canPlan(s)?btn('exportPlan',L("Plana aktar","Turn into plan"),'outline sm','branch'):''}</div></div>
 <div class="conversation">${list}${s.allAgents&&retry?panelReplies(Object.values(s.panelAnswers||{}),'live'):''}${usageLine(s)}
 ${waiting?`<div class="between waitLine"><span class="inline"><span class="loading"></span>${name[s.opinionPending||s.leader]} · ${esc(localMessage(s.statusText))}</span>${btn('pause',L("Durdur","Stop"),'outline','stop')}</div>`:''}
 ${asking?question(s):''}
 ${didAnswer&&canPlan(s)?`<div class="inline turnInto">${btn('toPlan',L('Plana çevir','Turn into plan'),'outline sm','branch')}<span class="sub">${L('Aynı istek için değişiklik planı hazırlanır.','Prepares a change plan for the same request.')}</span></div>`:''}
 ${retry?resumeBox(s):''}
 ${didAnswer&&needsExtension(s)?btn('extend',L('6 istek ekle','Add 6 requests'),'outline sm','add'):''}</div>
 ${!waiting&&!asking?`<div class="composer chatInput"><textarea id="follow" rows="2" maxlength="12000" aria-label="${L("Takip sorusu","Follow-up")}" placeholder="${didAnswer?L("Bir takip sorusu yaz…","Ask a follow-up…"):L("Başka bir soru yaz…","Ask another question…")}">${esc(chatDrafts.get(s.id)||'')}</textarea>
 <div class="between"><span class="inline sub">${avatar(s.leader,true)} ${s.allAgents?L('Üçüne sor','Ask all three'):name[s.leader]} · ${s.webStart!=null?(s.webCompare?L("Proje karşılaştırması","Project comparison"):L("Web incelemesi","Website review")):s.project.root?L("Proje sohbeti","Project chat"):L("Genel sohbet","General chat")}</span><span class="inline sendGroup">${modeSelect('followRoute',followMode(s),s.allAgents?['chat','plan']:['auto','chat','plan'],canPlan(s)?[]:['plan'])}${btn('followup',L("Gönder ","Send ")+icon('up'),'primary')}</span></div></div>`:''}`
 if(newMessage){
  const last=Array.from($('run').querySelectorAll('.response')).at(-1)||$('run').querySelector('.conversation').lastElementChild
  $('scroll').scrollTop=didAnswer&&s.site&&s.webStart===s.messages.length-2?Math.max(0,$('run').querySelector('.webCard').getBoundingClientRect().top-$('scroll').getBoundingClientRect().top+$('scroll').scrollTop-165):didAnswer?Math.max(0,last.getBoundingClientRect().top-$('scroll').getBoundingClientRect().top+$('scroll').scrollTop-120):$('scroll').scrollHeight
 }
 if(answering&&$('answer')&&!newMessage){$('answer').focus({preventScroll:true});$('answer').setSelectionRange(caret,caret)}
 if(focus&&$('follow')){$('follow').focus({preventScroll:true});$('follow').setSelectionRange(pos,pos)}
}
function planDraft(s){
 const last=s.messages.findLastIndex(m=>m.who!=='you')
 if(last<1)return
 const excerpt=s.messages.slice(Math.max(s.webStart!=null&&s.webStart<last?s.webStart:0,last-5),last+1).map(m=>(m.who==='you'?L("Ben","Me"):name[m.who])+' • '+m.text.slice(0,2600)+(m.secondOpinion?'\n'+name[m.secondOpinion.who]+' • '+m.secondOpinion.text.slice(0,1800):'')).join('\n\n')
 show('toPlan',L("Sohbetten plan hazırla","Turn chat into a plan"),`<div class="stack"><p>${L("Yeni bir plan taslağı açılacak. Paylaşmak istediğin metni düzenle. Planı başlatana kadar hiçbir ajana gönderilmez.","Edit the excerpt before creating a draft. No data is sent until you start the plan.")}</p>
 <label><span class="label">${L("Geliştirme hedefi","Project goal")}</span><textarea rows="2" id="planGoal" maxlength="1800" placeholder="${L("Neyi değiştirmek istiyorsun?","What would you like to change?")}"></textarea></label>
 <label><span class="label">${L("Sohbetten seçilen son mesajlar","Recent messages")}</span><textarea rows="7" id="excerpt" maxlength="9900">${esc(excerpt.slice(-9900))}</textarea></label></div>
 <footer class="row end">${btn('close',L("Vazgeç","Cancel"),'ghost')}${btn('preparePlan',L("Taslağı aç","Open draft"),'primary','arrow')}</footer>`)
}

function accounts(){
 show('accounts',L("Abonelik bağlantıları","Subscription connections"),`<p class="intro">${L("Trio resmî komut satırı araçlarını kullanır. Hibrit modu API ve bütçe bölümünden yönetebilirsin. Her hesabın ek harcama ayarını kendi sayfasında kontrol et.","Trio uses your signed-in subscriptions by default. Manage Hybrid in API & budget. Check extra usage settings with each provider.")}</p>
 <div>${ids.map(id=>`<div class="between account"><div class="inline">${avatar(id)}<div><b>${name[id]}</b>${badge(id)}</div></div>
 <div class="inline">${btn('visit',L("Kullanım ","Usage ")+icon('external'),'sm ghost','',id)}${S.login===id?btn('authCancel',L("Vazgeç","Cancel"),'outline sm'):!S.accounts[id]?.ok?btn('login',L("Giriş yap","Sign in"),'primary sm','',id,!!S.login||S.syncing||running()):''}</div></div>`).join('')}</div>
 <div class="box stack"><h3>${L("Ek harcamayı önle","Avoid extra charges")}</h3><p><b>Claude</b> ${L("için Usage credits ve otomatik yüklemeyi kapat.","users should disable usage credits and auto-reload.")} <b>ChatGPT</b> ${L("için ücretli ek kullanım ve otomatik kredi yüklemeyi kontrol et.","users should check extra usage and automatic credit purchases.")} <b>Grok</b> ${L("için Auto Top-up ve ek kullanımı kapat veya harcama sınırını sıfırla.","users should disable extra usage and Auto Top-up or set spending limits to zero.")}</p>
 <p>${L("Trio kalan bakiyeyi ve ödeme ayarlarını göremez. Limit hatasında durur. Ek kullanım açıksa sağlayıcı önce ücretli krediyi tüketebilir.","Trio cannot see your balance or billing settings. It stops at a usage limit. Providers may consume paid credits first if extra usage is on.")}</p>
 <label class="check"><input id="consent" type="checkbox" ${S.checked?'checked':''} ${running()||S.login?'disabled':''}><span>${L("Hesaplarımda ek harcamanın kapalı olduğunu kontrol ettim.","I checked that extra spending is disabled on my accounts.")}<small>${L("Bu onay Trio kapatılana kadar geçerli.","Valid until you quit Trio.")}</small></span></label></div>
 <footer class="between">${btn('refresh',L("Yenile","Refresh"),'outline','refresh','',S.syncing||!!S.login)}${btn('close',L("Tamam","Done"),'primary')}</footer>`)
}
function help(){
 show('help',L("Trio nasıl çalışır?","How Trio works"),`<div class="stack">
 <h3>${L("Proje hafızası","Project memory")}</h3><p>${L("Sol menüden proje notlarına ulaş. Her klasörün hafızası ayrıdır. Kullanım açıkken her ajan sabit ve ilgili notları görür. Otomatik kayıt proje sohbetlerini, karşılaştırmaları, kararlarını ve çalışmanın son durumunu saklar. İlk açılışta projeye bağlı eski çalışmalardan da notlar çıkarılır. Bunlar kısa özetlerdir ve hatalı olabilir.","Each folder has its own memory. Active agents receive pinned and relevant notes. Auto-save summarizes project chats, comparisons, decisions and status. It also imports eligible older sessions once. Review summaries for accuracy.")}</p>
 <p>${L("Not ekleyebilir, düzenleyebilir, sabitleyebilir ve silebilirsin. Otomatik kaydı kapatarak yalnız kendi eklediğin yeni notları saklayabilirsin. Hafızayı kullan seçeneği kapalıyken notlar ajanlara iletilmez. Bir notu silmek eski sohbeti veya gönderilmiş bir isteği silmez. Yeni çalışma açtığında son proje seçili kalır. Klasörü çarpıyla ayırabilirsin.","Add, edit, pin or delete notes. Turn off auto-save to add notes manually. Turn off memory to exclude notes from requests. Removing a note does not delete chat history or recall previous requests. Detach a folder using the cross next to scope.")}</p>
 <h3>${L('Çalışma biçimi','Session mode')}</h3><p>${L('Gönder düğmesinin yanındaki menü Otomatik ile başlar. Seçtiğin ajan isteğini yanıtlar, değişiklik için plan önerir veya emin değilse sana sorar. Belirli bir davranış istersen menüden Soru sor, Web incele veya Plan hazırla seçeneğini kullan. Yanlış anlarsa Plana çevir veya Sadece yanıtla ile düzelt. Dosya değişikliği için plan ve uygulama onayın her zaman gerekir.','The menu beside Send starts on Auto. Your chosen agent answers, proposes a plan for changes, or asks when unsure. Choose Ask, Review website or Plan to set it yourself. Use Turn into plan or Just answer to correct a choice. Plans and file changes always need your approval.')}</p>
 <h3>${L("Soru sor","Ask")}</h3><p>${L("Bir ajan seç veya Üçüne sor seçeneğiyle üç bağımsız yanıt al. Seçtiğin ajan isimleri görmeden yanıtları karşılaştırır. İstersen başka bir ajandan ikinci görüş alabilirsin. Bu seçenek her soru için normalde dört abonelik isteği kullanır. Klasör eklersen ilgili içerikler yanıt veren ajanlarla paylaşılır. Plana aktar ile düzenlenebilir bir hedef hazırlayabilirsin.","Choose one agent or use Ask all three for independent replies. Answers are shuffled and labeled A, B and C for comparison. Ask a different agent for an optional second opinion. This normally uses four subscription requests for each question. Attach a folder to share relevant files with the responding agents. Turn the chat into an editable plan when ready.")}</p>
 <h3>${L("Web incele","Review website")}</h3><p>${L("Bir adres yaz veya Soru sor alanına bağlantıyı yapıştır. Onay verdiğinde Chrome, herkese açık tek sayfayı geçici bir oturumda açar. İlk masaüstü ve mobil görüntülerini büyütebilirsin. Claude ve Codex görüntüleri, metni ve düzen ölçümlerini alır. Grok metin ve ölçümleri alır. Ekran görüntüleri ve özetler yerel geçmişe kaydedilir. Takip soruları son görünümü kullanır. Sayfayı tekrar açmak için Yeniden incele seçeneğine tıkla.","Paste a link in Ask or enter a website address. After confirmation, Chrome opens a public page in a temporary session. Claude and Codex receive both first-view screenshots, text and layout metrics. Grok receives text and metrics. Follow-ups use the last capture until refreshed.")}</p><p>${L("Projemle karşılaştır seçeneği ilgili kaynakları seçtiğin ajanlarla paylaşır. Yerel uygulama çalıştırılmaz. Chrome projene erişmez. Bazı kaynaklar ve oturum gerektiren sayfalar yüklenmeyebilir.","Comparing with a project shares relevant files with your chosen agents. The local app is not launched. Some resources or sites requiring login may be unavailable.")}</p>
 <h3>${L("01 &nbsp; Bir proje seç","01 &nbsp; Choose a project")}</h3><p>${L("Git projelerinde varsayılan olarak takip edilen metin dosyaları listelenir. İstersen takip edilmeyen dosyaları da ekleyebilirsin. Diğer klasörlerde desteklenen kaynak dosyaları taranır.","Git projects include tracked text files by default. You can choose to include untracked files. Other folders use supported source files.")}</p>
 <h3>${L("02 &nbsp; Planı yönet","02 &nbsp; Manage tasks")}</h3><p>${L("Koordinatör 1–12 görev önerebilir ve kendisi de görev alabilir. Görev ekle, sil, sırala ve dosyalarını seç. Tek başına çalışan görevler sırayı korur. Temiz bir Git deposunda geçici çalışma ağaçlarını seçebilirsin.","Set a count or let the leader propose 1–12 tasks. The leader can work too. Add, reorder or remove tasks and edit allowed paths. Solo tasks wait for all earlier tasks and block later tasks. A clean Git root allows temporary isolated checkouts.")}</p>
 <h3>${L("03 &nbsp; Müdahale et","03 &nbsp; Take control")}</h3><p>${L("Duraklatmak yerel işlemleri keser. Gönderilmiş bir isteğin kotası geri alınamayabilir. Devam ederken yarım kalan adımlar yeniden çağrılır. Planı yenilediğinde mevcut taslak da paylaşılır.","Pause to stop active requests. Resume with a note or switch agents after checking the sharing scope. Completed tasks are kept. Sent requests may still use quota. Replanning includes the current draft.")}</p>
 <h3>${L("04 &nbsp; Değişiklikleri incele","04 &nbsp; Review changes")}</h3><p>${L("İnceleme için mümkünse düzenleme yapmayan bir ajan önerilir. Sözdizimi, Swift ve Xcode denetimleri veya Node.js ve Python testleri geçici kopyada çevrimdışı çalışır. Hata çıktısını yalnızca onay verirsen ekiple paylaşırız. Planı yenilediğinde önceki inceleme bulguları da iletilir. Birleştir ve yerelde denetle ile yeni model isteği göndermeden taslağı güncelleyebilirsin. Yalnızca onayladığın taslak yerel dosyalara yazılır. Sonradan değişmeyen dosyaları geri alabilirsin. Git commit ve push yapılmaz.","Trio suggests a reviewer without editing assignments when possible. Optional syntax, Swift and Xcode checks or Node.js and Python tests run offline on a temporary copy. Replanning passes along review findings. Failed check output is shared only if you approve it. Merge and recheck locally updates the draft without spending a request. Review changes before applying. Undo stops on subsequent changes. No commits or pushes.")}</p>
 <h3>${L("Veriler ve kota","Data and quota")}</h3><p>${L("Hedef, ilgili dosya adları, seçilen kaynak içerikleri, taslaklar ve yanıtlar göreve katılan sağlayıcılara iletilir. Anahtar filtresi her sırrı bulamaz. Geçmiş ve taslaklar Mac’inde Library/Application Support/Trio/Sessions altında tutulur. Silmek için geçmiş kaydının yanındaki çöp kutusunu kullan. Sağlayıcıların kendi saklama ayarları geçerlidir.","Assigned providers receive relevant files, goals and drafts. Sensitive data filters are imperfect. History lives in Library/Application Support/Trio/Sessions on this Mac. Use the trash icon to remove a session. Provider retention rules apply.")}</p>
 <p>${L("Ajan başına denemeler hesap bakiyesini göstermez. Tek ajanla 14, Üçüne sor ile 24 istekle başlarsın. Sınıra geldiğinde 6 istek ekleyebilirsin. Planı onayladığında her görev ve son inceleme için ek dosya okuma payı ayrılır. Düzenlenecek dosyalar görev başına toplam 180 KB ile sınırlıdır. Büyük işleri küçük parçalara böl.","Single-agent chats start with 14 requests and Ask all three starts with 24. Add six more when you reach the limit. Approving a plan includes room for two extra file requests per task and review. Editable files can total up to 180 KB per task. Check remaining balances with each provider.")}</p></div>`)
}
function fileList(list){
 const p=S.run?.project||S.project
 show('files',L("Proje kapsamı","Project scope"),`<div class="stack"><p class="wrap">${esc(p.root||L("Yerel prova","Local demo"))} · ${p.count} ${L("dosya","files")}</p>
 ${!S.run&&p.repo?`<label class="check"><input type="checkbox" id="others" ${p.others?'checked':''}>${L("Git’in yok saymadığı, takip edilmeyen dosyaları da ekle","Include untracked files that Git does not ignore")}</label>`:''}
 <p>${L("Sohbette yalnızca seçilen ajana, planlama sırasında görev alan ajanlara ilgili dosya adları ve metinler gönderilebilir. Gizli klasörler, .env ve bilinen anahtar biçimleri süzülür. Özel verileri önceden kontrol et.","The respondent or assigned team members may receive relevant paths and source text. Hidden folders, .env and common key patterns are filtered. Check private data first.")}</p>
 <input type="search" placeholder="${L("Dosya ara","Find files")}" id="search" aria-label="${L("Dosya ara","Find files")}"><div class="filelist" id="listing"></div></div>`)
 const filter=()=>{
  const f=list.filter(x=>x.toLowerCase().includes($('search').value.toLowerCase()))
  $('listing').innerHTML=f.slice(0,500).map(x=>`<div>${esc(x)}</div>`).join('')+(f.length>500?L("<div>İlk 500 sonuç gösteriliyor.</div>","<div>Showing the first 500 results.</div>"):!f.length?L("<div>Dosya yok</div>","<div>No files</div>"):'')
 };$('search').oninput=filter;filter()
}

function question(s){
 const q=s.asks[0]
 return `<div class="box choice"><div class="between"><div class="inline">${avatar(q.agent,true)}<b>${name[q.agent]} ${L("soruyor","asks")}</b></div><span class="pill wait">${s.asks.length} ${L("karar bekliyor","awaiting input")}</span></div>
 <h2>${esc(q.question)}</h2><div class="row panelTitle">${q.options.map((v,i)=>btn('option',esc(v)+(i===q.recommended?`<span class="pill">${L('Önerilen','Suggested')}</span>`:''),'outline option','',i)).join('')}</div>
 ${q.reason&&q.recommended!=null?`<p class="sub wrap askReason"><b>${L('Neden bu öneri?','Why this option?')}</b> ${esc(q.reason)}</p>`:''}
 <textarea rows="2" maxlength="4000" id="answer" placeholder="${L("Bir seçenek seç veya kendi yanıtını yaz…","Choose an option or type a reply…")}">${esc(answer)}</textarea>
 <div class="row end actionbar">${s.mode==='chat'?'':btn('replan',L("Planı değiştir","Revise plan"),'ghost','replan')}${btn('delegate',L('Sen karar ver','You decide'),'ghost')}${btn('answer',L("Yanıtla ve sürdür","Answer and continue"),'primary','arrow')}</div></div>`
}
function result(s){
 const rev=s.review||s.oldReview
 return `<div class="box review"><div class="between"><h2>${s.state==='ready'?L("Son inceleme","Final review"):s.state==='applied'&&s.demo?L("Prova tamamlandı","Demo complete"):stateLabels()[s.state]}</h2><span class="pill">${s.demo?L("Yerel prova","Local demo"):s.state==='ready'?L("Proje değişmedi","Project unchanged"):stateLabels()[s.state]}</span></div>
 ${s.localOnly?`<div class="stack localVerdict"><b>${L('Yalnızca yerel kontrol','Local recheck only')}</b><span class="sub">${L('Birleştirilen taslak için model isteği gönderilmedi.','No model requests were made for this merge.')}</span>
 ${s.state==='ready'?btn('reviewOnly',L('Yapay zekâ incelemesi iste','Request AI review'),'outline sm','chat'):''}</div>`:''}
 ${rev?`<div class="between"><span class="sub">${s.localOnly?L("Birleştirme öncesi inceleme","Review before merge"):L("İnceleyen","Reviewed by")} · ${name[rev.reviewer||s.reviewer||s.leader]}</span>${btn("copyReview",L("Kopyala","Copy"),"sm ghost")}</div><p class="wrap">${esc(rev.summary)}</p>${rev.issues.length?`<div class="alert"><b>${L("Dikkat gerektiren noktalar","Issues to review")}</b><ul>${rev.issues.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>`:''}
 ${rev.checks.length?`<div class="sub"><b>${L("Ajanın önerdiği ek kontroller","Additional checks suggested by the agent")}</b><ul>${rev.checks.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>`:''}`:''}
 ${s.validation?`<div class="box localChoice"><div class="between"><b>${esc(localMessage(s.validation.label))}</b><span class="pill ${s.validation.ok?'':'wait'}">${s.validation.ok?L("Geçti","Passed"):L("Başarısız","Failed")}</span></div><p class="sub">${s.validation.ran} ${L("kontrol komutu ·",s.validation.ran===1?"check ·":"checks ·")} ${s.validation.skipped} ${L("dosya atlandı · geçici kopya","files skipped · temporary copy")}</p>${s.validation.output?`<details><summary>${L("Yerel çıktı","Local output")}</summary><pre class="wrap">${esc(s.validation.output)}</pre></details>`:''}</div>`:''}
 ${choiceList(s,Object.keys(s.choices||{}),s.state==='ready')}
 ${s.state==='cancelled'?L("<p class=\"note\">Proje dosyalarına yazılmadı.</p>","<p class=\"note\">No project files were written.</p>"):''}
 ${s.changes.length?`<h3>${s.changes.length} ${L("dosya",s.changes.length===1?"file":"files")}</h3>${s.changes.map(t=>btn('diff',`<code>${esc(t.name)}</code><span class="spacer"></span><span class="sub">${fileLabel(t)}</span>${icon('small')}`,'change','file',t.name)).join('')}`:''}
 ${s.conflicts?.length?`<div class="alert">${L('Çakışmaları düzeltme isteğiyle çöz.','Request changes to resolve remaining conflicts.')} · ${esc(s.conflicts.join(', '))}</div>`:''}
 ${s.state==='ready'&&!s.demo&&s.changes.length&&!s.conflicts?.length?`<div class="between mergeRow"><span class="sub">${L('Diskteki değişiklikleri koru · 0 istek','Keep changes on disk · 0 requests')}</span>${btn('mergeLocal',L('Birleştir ve yerelde denetle','Merge and recheck locally'),'outline sm','branch')}</div>`:''}
 <div class="row end actionbar">${s.state==='ready'&&(rev?.issues.length||s.validation?.ok===false)?btn('fixIssues',L('Sorunları düzelt','Fix these issues'),'outline','check'):''}${s.state==='ready'?btn('replan',L("Düzeltme iste","Request changes"),'outline','replan')+(s.changes.length?btn('apply',s.demo?L("Provayı tamamla","Finish demo"):L("Değişiklikleri uygula","Apply changes"),'primary','check','',!!s.conflicts?.length):btn('new',L("Yeni çalışma","New session"),'primary','add')):((s.state==='applied'&&!s.demo)?btn('undo',L("Geri al","Undo"),'outline danger','replan'):'')+btn('new',L("Yeni çalışma","New session"),'primary','add')}</div></div>`
}
function runScreen(s){
 const key=s.id+'-'+s.state+'-'+s.round+'-'+s.asks[0]?.question
 const changed=key!==lastKey
 if(changed){reviewManual=false;editing=null;note='';answer='';lastKey=key}
 else editing=readPlan()
 const active=document.activeElement,selection=active?.tagName==='TEXTAREA'?[active.id,active.selectionStart,active.selectionEnd]:null
 const phase=s.state==='ready'||s.state==='applied'||s.state==='undone'?3:s.state==='approve'?1:s.phase==='plan'?0:2
 const done=['applied','undone','cancelled','ready'].includes(s.state)
 $('run').innerHTML=`<div class="between"><div class="inline"><span class="eyebrow">${s.demo?L("Yerel prova","Local demo"):L("Çalışma","Session")} · ${L(s.round+". tur","Round "+s.round)}</span><span class="sub">${s.demo?L("Örnek yanıtlar","Sample responses"):s.calls+' / '+s.limit+L(" istek"," requests")}</span></div>
 ${!done?btn('cancel',L("İptal et","Cancel"),'ghost sm','stop'):''}</div>
 <h1>${esc(s.prompt)}</h1><div class="steps">${['Plan',L("Onay","Approval"),L("Geliştirme","Work"),L("İnceleme","Review")].map((label,i)=>`<div class="step ${i===phase?'active':i<phase?'past':''}"><i>${i<phase?'✓':i+1}</i>${label}</div>`).join('<hr>')}</div>
 ${usageLine(s)}${treePanel(s)}
 ${!s.demo&&!s.localPending&&!planReady()&&!done?`<div class="between box"><span>${L("Devam etmek için bağlantılarını doğrula.","Check your connections to continue.")}</span>${btn('accounts',L("Bağlantılar","Connections"),'outline','lock')}</div>`:''}
 ${s.localOnly&&['error','paused','ask'].includes(s.state)?btn('keepLocal',L('Yerel sonuca dön','Return to local result'),'outline','branch'):''}
 ${s.canAnswer?`<div class="between box routeNote"><span>${s.messages.at(-1).who==='you'?L('Bu istek değişiklik olarak ele alındı. Yalnızca yanıt istiyorsan sohbete dönebilirsin.','Trio is treating this as a change. Switch back if you only want an answer.'):L('Bu plan sohbetinden hazırlandı.','This plan came from your chat.')}</span>${btn('justAnswer',s.messages.at(-1).who==='you'?L('Sadece yanıtla','Just answer'):L('Sohbete dön','Back to chat'),'outline sm','chat',s.id)}</div>`:''}
 ${s.state==='ask'&&s.asks.length?question(s):''}
 ${s.state==='approve'?planEditor(s):done?result(s):statusBox(s)}
 ${s.messages?.length>1?`<details class="box earlier"><summary>${L('Önceki sohbet','Earlier chat')} · ${s.messages.length}</summary>${s.messages.map(m=>`<p class="wrap"><b>${name[m.who]}</b> ${esc(m.text)}</p>`).join('')}</details>`:''}
 <div class="log"><div class="between"><h3>${L("Çalışma günlüğü","Activity")}</h3><small>${L("En yeni üstte","Latest first")}</small></div>
 ${[...s.history].reverse().map(h=>`<div class="event"><time>${new Date(h.at).toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'})}</time><b>${name[h.who]||'Trio'}</b><div>${esc((h.system??(h.who==='trio'))?apiMessage(h.msg):h.msg)}</div></div>`).join('')}</div>`
 if(s.state==='approve'&&!s.demo)refreshReviewer()
 if(!changed&&selection&&$(selection[0])){$(selection[0]).focus({preventScroll:true});$(selection[0]).setSelectionRange(selection[1],selection[2])}
 if(changed)$('scroll').scrollTop=0
}
function update(){
 if(!running())activities.clear()
 if(resumeDraft?.id!==S.run?.id||running())resumeDraft=null
 sidebar()
 $('home').hidden=!!S.run;$('run').hidden=!S.run
 if(S.run?.mode==='chat')chatScreen(S.run)
 else if(S.run)runScreen(S.run)
 else{
  $('run').innerHTML='';lastKey=''
  const active=document.activeElement=== $('prompt'),i=$('prompt')?.selectionStart,urlActive=document.activeElement===$('siteURL')
  home()
  if(active){$('prompt').focus();$('prompt').setSelectionRange(i,i)}else if(urlActive)$('siteURL')?.focus()
 }
 drawActivity()
 memoryState()
 syncApiOptions()
 syncApproval()
 if(modal==='accounts')accounts()
 if(modal==='scopeWeb'&&webDialog)scopeDialog()
}
window.receive=m=>{
 if(m.kind==='history')return historyView(m)
 if(m.kind==='apiSaved'){if(m.file)refreshKeyView();else{closeModal();toast(L('Bütçe kaydedildi.','Budget saved.'))}return}
 if(m.kind==='activity')return onActivity(m)
 if(m.kind==='state'){syncUnstaged(S.run,m.run);S=m;language=m.lang||'tr';document.documentElement.lang=language;name.you=L('Sen','You');update()}
 if(m.kind==='memory')showBook(m)
 if(m.kind==='error')toast(apiMessage(m.text))
 if(m.kind==='files')modal==='awaitFiles'?taskFiles(m.list):fileList(m.list)
 if(m.kind==='diff'){currentPatch=m.patch;show('diff',L("Dosya değişiklikleri","File changes"),`<div class="stack"><code>${esc(m.name)}</code>${btn('copyDiff',L('Farkı kopyala','Copy diff'),'sm outline')}<div class="patch">${m.patch.split('\n').map(l=>`<div class="${l.startsWith('+')?'plus':l.startsWith('-')?'minus':l.startsWith('@@')?'hunk':''}">${esc(l)}</div>`).join('')}</div></div>`,true)}
}

let currentPatch=''
let webUrl='',webCompare=false,webDialog=null
const findUrl=text=>{
 const explicit=text.match(/(?:https?:\/\/|www\.)[^\s<>"“”’']+/iu)
 const bare=explicit||text.match(/(?:^|\s)((?:[\p{L}\d-]+\.)+(?:com|org|dev|io|app|tr|net|co|ai|edu|gov|de|fr|uk|me|design|site|tech|info|xyz)(?:\/[^\s<>"“”]*)?)(?=$|\s|[),;!?])/iu)
 return (explicit?.[0]||bare?.[1]||'').replace(/[.,;!?)’\]]+$/u,'')
}
function address(raw){
 const text=raw.trim()
 if(!text)return ''
 try{
  const u=new URL(/^[a-z][\w+.-]*:/i.test(text)?text:'https://'+text)
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port||(!u.hostname.includes('.')&&!u.hostname.startsWith('[')))return ''
  return u.href
 }catch{return ''}
}
const compareHint=text=>!/(?:karşılaştırma|kıyaslama)(?:$|[. !,?])|sadece site|yalnızca site|do not compare|don't compare/iu.test(text)&&/(?:karşılaştır|kıyasla|bizimkiyle|projemle|compare (?:it )?(?:with|to)|our (?:app|project))/iu.test(text)
const projectForComparison=()=>S.run?.project?.root?S.run.project:S.project
function webPrompt(text,id,url,compare,useCapture=false){
 webDialog={text,id,url,original:url,compare,useCapture}
 scopeDialog()
}
function scopeDialog(){
 const {id,url,compare,useCapture}=webDialog
 const p=projectForComparison()
 const handoff=isPanel()?L('Üçü de metin ve ölçümleri alır. Görüntüler sadece Claude ve Codex’e gider. Seçilen ajan yanıtları karşılaştırır. Her soru en az dört abonelik isteği kullanır.','All three receive page text and metrics. Only Claude and Codex receive screenshots. The selected agent compares their answers. At least four subscription requests per question.'):id==='grok'?L("Sayfa metni ve düzen ölçümleri Grok Build ile paylaşılır. Ekran görüntüleri Mac’inde kalır.","Grok Build receives page text and layout metrics. Screenshots stay on this Mac."):L("Sayfa metni, düzen ölçümleri ve iki ekran görüntüsü ","Text, layout metrics and two screenshots will be shared with ")+name[id]+L(" ile paylaşılır.",".")
 const controls=compare?`<div class="comparisonInfo">${p?`<div class="between"><b class="wrap">${esc(p.name)}</b><span class="sub">${p.count} ${L("kaynak dosyası","source files")}</span></div><p>${L("Bu sayfayla ilgili takip soruları dahil, seçilen dosya adları ve kaynak metinleri","Selected paths and source text for this review and follow-ups will be shared with")} ${isPanel()?L("üç ajan","all three agents"):name[id]} ${L("ile paylaşılır. Hafıza açıksa ilgili notları da bu ajan kullanır. Siteye proje içeriği gönderilmez.",". If memory is enabled, the agent also receives relevant notes. The website does not receive project content.")}</p>`:btn('choose',L("Karşılaştırılacak projeyi seç","Choose a project to compare"),'outline stretch','folder')}</div>`:L("<p>Bu incelemeye proje dosyaları ve proje hafızası dahil edilmez.</p>","<p>Project files and memory are excluded from this review.</p>")
 show('scopeWeb',useCapture?L("Projenle karşılaştır","Compare with your project"):L("Web sayfasını incele","Review website"),`<div class="stack">
 ${useCapture?`<p class="wrap">${esc(url)}</p>`:`<label><span class="label">${L("Açılacak herkese açık sayfa","Public page to open")}</span><input class="stretch" id="reviewURL" type="url" value="${esc(url)}" maxlength="3072" spellcheck="false"></label>`}
 <div class="box stack">${!useCapture?`<label class="check"><input id="scopeCompare" type="checkbox" ${compare?'checked':''}><b>${L("Projemle karşılaştır","Compare with my project")}</b></label>`:''}${controls}</div>
 <p>${useCapture?L("Son kaydedilen görünüm kullanılır.","This uses the most recent capture."):L("Chrome geçici bir oturumda yalnızca bu sayfayı açar. Kişisel oturumun kullanılmaz.","Chrome opens this public page in a temporary session without your personal logins.")} ${handoff}</p>
 <p class="sub">${L("Sayfanın görüntüleri ve metni yerel geçmişte saklanır. Özel erişim bağlantılarını paylaşma.","Page text and screenshots are saved in local history. Do not share private links.")}</p></div>
 <footer class="between">${btn('close',L("Vazgeç","Cancel"),'ghost')}${btn('beginWeb',useCapture?L("Karşılaştır","Compare"):L("İncelemeyi başlat","Start review"),'primary','arrow','',compare&&!p)}</footer>`)
}
function submitWeb(){
 const {id,text,compare,useCapture}=webDialog
 const url=address($('reviewURL')?.value||webDialog.url)
 if(!url)return toast(L("Herkese açık, geçerli bir HTTP veya HTTPS adresi yaz.","Enter a valid public HTTP or HTTPS address."))
 const p=projectForComparison()
 if(compare&&!p)return toast(L("Önce bir proje seç.","Choose a project first."))
 const web=useCapture?null:{url,compare}
 const clean=useCapture?text:text.replaceAll(webDialog.original,'').trim()
 const goal=clean||(compare?L("Bu siteyle projemin kullanıcı deneyimini, tasarımını ve teknik yapısını karşılaştır.","Compare the user experience, design and technical structure of this site with my project."):L("Bu siteyi incele. Amacını, tasarımını, mobil deneyimini, güçlü yanlarını ve iyileştirme fırsatlarını açıkla.","Review this site. Explain its purpose, design, mobile experience, strengths and opportunities for improvement."))
 closeModal()
 if(S.run){
  chatDrafts.delete(S.run.id)
  send('followup',{text:goal,mode:followMode(S.run),web,compare,projectRoot:compare?p?.root:null})
 }else send('chat',{prompt:goal,leader:id,web,mode:mode==='auto'?'auto':'chat',strict,taskCount,allAgents,apiOnce:!allAgents&&takeApi()})
}
function sendQuestion(text,id,project,submit){
 const route=S.run?followMode(S.run):mode
 if(route==='plan')return submit()
 const url=findUrl(text)
 if(url)return webPrompt(text,id,url,compareHint(text.replace(url,'')))
 if(S.run?.site&&!S.run.webCompare&&compareHint(text))return webPrompt(text,id,S.run.site.url,true,true)
 if(!S.run&&isPanel())return panelGate(submit)
 if(!project)return submit()
 if(route==='auto')return confirmAction(L('İstek gönderilsin mi?','Send this request?'),project.name+L(' projesindeki ilgili dosya adları ve kaynak metinleri ',' · Relevant file names and source text will be shared with ')+name[id]+L(' ile paylaşılır. Değişiklik gerekiyorsa bir plan önerir. Planı onaylarsan ilgili dosyalar plandaki diğer ajanlarla da paylaşılır. Onayın olmadan dosyalarına yazılmaz.','. If changes are needed, it proposes a plan. Approving the plan shares relevant files with the agents assigned to it. Files are written only with your approval.')+accessNotice(),L('Gönder','Send'),submit)
 const scope=project.name+L(" projesindeki ilgili dosya adları ve kaynak metinleri bu sohbet boyunca yalnızca "," · Relevant file names and source text will be shared in this chat only with ")+name[id]+L(" ile paylaşılır. Dosyalar değişmez.",". Files stay unchanged.")+accessNotice()
 confirmAction(L("Soruyu ","Ask ")+name[id]+L(" yanıtlasın mı?"," to answer?"),scope,L("Soruyu gönder","Ask question"),submit)
}
function webPanel(s){
 const site=s.site
 if(!site)return ''
 const desk=site.desktop.data,mobile=site.mobile.data
 const frame=(key,title)=>`<button class="webThumb ${key}" data-a="enlarge" data-v="${key}" title="${title} ${L("görünümünü büyüt","· Enlarge")}"><img src="data:image/jpeg;base64,${esc(site[key].jpeg)}" alt="${title} ${L("görünümü","view")}"><span>${title} ${icon('external')}</span></button>`
 return `<section class="webCard"><div class="webShots">${frame('desktop',L("Masaüstü","Desktop"))}${frame('mobile',L("Mobil","Mobile"))}</div><div class="webInfo"><div class="between"><span class="eyebrow">${s.webCompare?L("Proje karşılaştırması","Project comparison"):L("Web incelemesi","Website review")}</span><small>${new Date(site.at).toLocaleString(locale(),{dateStyle:'short',timeStyle:'short'})}</small></div>
 <h3 class="truncate" title="${esc(desk.title)}">${esc(desk.title||new URL(site.url).hostname)}</h3>
 <div class="sub truncate" title="${esc(site.url)}">${esc(site.url)}</div>
 <div class="row siteMetrics"><span class="sub">${esc(desk.viewport.join(' × '))}</span><span class="sub">${esc(mobile.viewport.join(' × '))}</span>${mobile.horizontalOverflow?L("<span class=\"warn sub\">Mobilde yatay taşma</span>","<span class=\"warn sub\">Horizontal overflow on mobile</span>"):''}</div>
 ${(desk.blocked+mobile.blocked)>0?L("<div class=\"sub\">Bazı kaynaklar yüklenmedi. Görünüm eksik olabilir.</div>","<div class=\"sub\">Some resources did not load. The view may be incomplete.</div>"):''}
 ${s.leader==='grok'?L("<div class=\"sub\">Grok metin ve düzen ölçümlerini kullanır.</div>","<div class=\"sub\">Grok uses page text and layout metrics.</div>"):''}
 <div class="row siteActions">${s.state==='running'?'':(s.webCompare?`<span class="pill truncate">${icon('folder')} ${esc(s.project.name)}</span>`:btn('compare',L("Projemle karşılaştır","Compare with my project"),'outline sm','compare'))+btn('refreshSite',L("Yeniden incele","Refresh capture"),'sm ghost','refresh')}</div>
 </div></section>`
}
function zoomSite(which){
 const screen=S.run.site[which]
 show('zoomSite',(which==='desktop'?L("Masaüstü","Desktop"):L("Mobil","Mobile"))+' · '+screen.data.viewport.join(' × '),`<div class="zoomView"><img alt="${L("Sayfa görüntüsü","Page screenshot")}" src="data:image/jpeg;base64,${esc(screen.jpeg)}"></div><footer class="between"><span class="sub">${L("İlk ekran ·","First screen ·")} ${esc(new URL(S.run.site.url).hostname)}</span>${btn('enlarge',which==='desktop'?L("Mobil görünüm","Mobile view"):L("Masaüstü görünümü","Desktop view"),'outline sm','',which==='desktop'?'mobile':'desktop')}</footer>`,true)
}

function extendChat(s){
 if(s.state!=='answered')return toast(L('Önce sürdürme seçeneğini kullan.','Use Resume to extend this session.'))
 const msg=s.allAgents?L('Tam karşılaştırma için en az dört istek gerekir. ','A full comparison needs at least four requests. '):''
 return confirmAction(L('6 istek eklensin mi?','Add 6 requests?'),msg+L('Yazdığın soru korunacak.','Your question will stay in the composer.'),L('Ekle','Add'),()=>send('extend'))
}
function act(a,v){
 const s=S.run
 if(a==='archive')return openHistory()
 if(a==='archivePage')return searchHistory(archiveState.query,Number(v))
 if(a==='archiveOpen'){closeModal();return send('open',v)}
 if(a==='extend')return send('extend')
 if(a==='keepLocal')return send(a,s.id)
 if(a==='mergeLocal')return mergeDialog(s)
 if(a==='runMerge'){
  const check=$('mergeCheck').value
  closeModal();return send('mergeLocal',{id:s.id,check})
 }
 if(a==='opinion'||a==='reviewOnly')return reviewerDialog(s,a==='opinion')
 if(a==='sendOpinion'||a==='sendReview'){
  const reviewer=$('newReviewer').value
  closeModal()
  return a==='sendOpinion'?send('opinion',{id:s.id,index:s.messages.length-1,reviewer}):send('reviewOnly',{id:s.id,reviewer,more:s.calls>=s.limit})
 }
 if(a.startsWith('copy')){
  const [i,j]=v.split('-')
  const review=s.review||s.oldReview
  const text=a==='copyOpinion'?s.messages[i]?.secondOpinion?.text:a==='copyDiff'?currentPatch:a==='copyReview'?[review.summary,...review.issues,...review.checks].join('\n'):i==='live'?Object.values(s.panelAnswers)[j]?.text:j==null?s.messages[i]?.text:s.messages[i]?.answers?.[j]?.text
  if(text){send('copyText',text);toast(L('Kopyalandı.','Copied.'))}
  return
 }
 if(a==='hybrid')return hybridPanel()
 if(a.startsWith('api'))return hybridAction(a,v)
 if(a==='language')return send('language',language==='tr'?'en':'tr')
 if(a.startsWith('task'))return taskAction(a,v)
 if(a==='continue')return continueRun()
 if(a==='treeDiff'){const [slot,index]=v.split('-');return send('patch',{slot,index})}
 if(a.startsWith('mem'))return memoryAction(a,v)
 if(a==='close')return closeModal()
 if(a==='confirm'){const fn=confirmFn;closeModal();return fn?.()}
 if(a==='accounts')return accounts()
 if(a==='help')return help()
 if(a==='beginWeb')return submitWeb()
 if(a==='enlarge')return zoomSite(v)
 if(a==='compare'||a==='refreshSite'){
  if(needsExtension(s))return extendChat(s)
  if(s.allAgents?!allReady():!ready(s.leader))return accounts()
  const compare=a==='compare'
  const goal=compare?L("Bu sayfayı projemle karşılaştır. Dosyaları kaynak göstererek kullanıcı deneyimi, mobil düzen ve erişilebilirlik farklarını açıkla.","Compare this page with my project. Cite files when describing UX, mobile layout and accessibility differences."):L("Sayfayı yeniden incele ve şu anki durumu özetle.","Review this page again and summarize the current state.")
  return webPrompt(goal,s.leader,s.site.url,compare||s.webCompare,compare)
 }
 if(a==='respondent'){oneApi=false;leader=v;home();if(!S.accounts[v]?.ok)accounts();return}
 if(a==='exportPlan')return planDraft(s)
 if(a==='toPlan'){
  if(!ready(s.leader))return accounts()
  return send('toPlan')
 }
 if(a==='delegate')return send('answer',L('Sen karar ver. En uygun seçeneği belirle.','You decide. Pick the most suitable option.'))
 if(a==='changeChoice'){
  const [slot,i]=v.split('-')
  note=L('Şu kararı değiştir: ','Change this decision: ')+s.choices[slot][i].choice+L('\nBunun yerine: ','\nInstead: ')
  revisionDialog(s,false);note='';return
 }
 if(a==='preparePlan'){
  const goal=$('planGoal').value.trim(),excerpt=$('excerpt').value.trim()
  if(!goal&&!excerpt)return toast(L("Bir hedef veya sohbet metni gir.","Enter a goal or chat excerpt."))
  prompt=[goal,excerpt?L("Sohbet bağlamı\n","Chat context\n")+excerpt:''].filter(Boolean).join('\n\n')
  leader=s.leader;mode='plan';closeModal();send('preparePlan');$('scroll').scrollTop=0;return
 }
 if(a==='followup'){
  const q=$('follow').value.trim()
  if(!q)return $('follow').focus()
  if(s.allAgents&&followMode(s)!=='plan'?!allReady():!ready(s.leader))return accounts()
  const route=followMode(s)
  if(route!=='plan'&&needsExtension(s))return extendChat(s)
  const submit=()=>{chatDrafts.delete(s.id);send('followup',{text:q,mode:route})}
  return sendQuestion(q,s.leader,null,submit)
 }
 if(a==='settings')return settings()
 if(a==='settingsSave'){oneApi=false;taskCount=Number($('taskCount').value);leader=$('leader').value;strict=$('strict').checked;closeModal();return home()}
 if(a==='new'){oneApi=false;if(running())return toast(L("Önce çalışmayı duraklat.","Pause the current session first."));prompt='';mode='auto';webUrl='';webCompare=false;allAgents=false;send('new');$('scroll').scrollTop=0;return}
 if(a==='delete'){
  const back=modal==='archive'?archiveState:null
  return confirmAction(L("Yerel kayıt silinsin mi?","Delete local session?"),L("Bu çalışmanın geçmişi, geri alma kopyası ve otomatik notları silinir. Düzenlediğin veya sabitlediğin notlar ve proje dosyaları korunur.","This removes session history, undo data and automatic notes. Edited and pinned notes and project files are kept."),L("Kaydı sil","Delete session"),()=>{
   send('delete',v)
   if(back)openHistory(back.query,back.offset)
  },true)
 }
 if(a==='start'){
  if(isPanel()&&!allReady())return accounts()
  if(mode==='web'){
   const url=webUrl.trim()||findUrl(prompt)
   if(!address(url)){toast(L("İncelenecek adresi gir.","Enter a site address."));return $('siteURL').focus()}
   if(!ready(leader))return accounts()
   return webPrompt(prompt,leader,url,webCompare)
  }
  if(!prompt.trim()){toast(mode==='auto'?L('Önce isteğini yaz.','Enter a request first.'):mode==='chat'?L("Önce sorunu yaz.","Enter a question first."):L("Önce hedefini yaz.","Enter a goal first."));return $('prompt').focus()}
  if(mode!=='plan'){
   if(!ready(leader))return accounts()
   const text=prompt.trim()
   return sendQuestion(text,leader,S.project,()=>send('chat',{prompt:text,leader,mode,strict,taskCount,allAgents,apiOnce:!allAgents&&takeApi()}))
  }
  if(!S.project)return send('choose')
  if(!ready(leader))return accounts()
  const p=S.project
  return confirmAction(L("Plan hazırlansın mı?","Create a plan?"),p.name+L(" projesindeki "," · ")+p.count+L(" kaynak dosyası arasından ilgili dosya adları ve içerikler görev alan ajanlarla paylaşılabilir."," source files. Relevant file names and content may be shared with the agents assigned to the run.")+accessNotice()+L(" İlk adımda "," First, ")+name[leader]+L(" bir plan önerecek. Onay vermeden dosyalarına yazılmaz."," will propose a plan. Files are written only with your approval."),L("Planı hazırla","Create plan"),()=>send('start',{prompt,leader,strict,taskCount,apiOnce:takeApi()}))
 }
 if(['accept','fixIssues','replan','resume','note','answer','more'].includes(a)&&!s.demo&&!planReady())return accounts()
 if(a==='cancel')return confirmAction(L("Çalışma iptal edilsin mi?","Cancel this session?"),L("Çalışan yerel işlemler kesilir. Bu çalışma yeniden başlatılamaz. Duraklatarak daha sonra devam edebilirsin.","This stops local processes. A cancelled session cannot be restarted. Pause to continue later."),L("Çalışmayı iptal et","Cancel session"),()=>send(a),true)
 if(a==='apply'||a==='undo'){
  if(s.demo)return send(a,s.id)
  const undo=a==='undo'
  return confirmAction(undo?L("Önceki sürüm geri yüklensin mi?","Restore the previous version?"):L("Projeye uygulansın mı?","Apply to project?"),(((s.review||s.oldReview)?.issues.length||s.validation?.ok===false)&&!undo?L("İnceleme bulguları hâlâ açık. ","There are unresolved review findings. "):'')+(s.localOnly&&!undo?L("Birleştirmeden sonra yalnızca yerel kontrol yapıldı. ","Only local checks ran after the merge. "):'')+(undo?L("Bu çalışmada eklenen yeni dosyalar kaldırılır, düzenlenenler geri yüklenir.","New files from this session will be removed and edited files restored."):L("Taslak yerel dosyalara yazılacak.","The draft will be written to local files.")+(s.validation?'':L(" Yerel testler çalıştırılmadı."," Local tests were not run.")))+L(" Sonradan yapılmış değişiklik bulunursa işlem durur.\n\n"," Trio stops if it detects subsequent changes.\n\n")+s.changes.map(t=>fileLabel(t)+' · '+t.name).join('\n'),undo?L("Geri al","Undo"):L("Onayla ve uygula","Confirm and apply"),()=>send(a,s.id),undo)
 }
 if(a==='option'){answer=s.asks[0].options[Number(v)];$('answer').value=answer;return $('answer').focus()}
 if(a==='answer'){if(!answer.trim())return toast(L("Bir yanıt gir.","Enter an answer."));return send(a,answer)}
 if(a==='accept'){
  const p=readPlan()
  if(!s.demo&&[p.leader,p.reviewer,...p.tasks.map(t=>t.agent)].some(id=>!S.accounts[id]?.ok))return toast(L('Bağlı bir ajan seç.','Select a connected agent for each role.'))
  if(p.operations.some(op=>op.to===null))return confirmAction(L('Silme işlemini taslağa ekle?','Stage these deletions?'),p.operations.filter(x=>x.to===null).map(x=>x.from).join('\n'),L('Taslağa ekle','Stage deletions'),()=>send('accept',p),true)
  return send('accept',p)
 }
 if(a==='resume'&&note.trim())return send('note',note)
 if(a==='note'){if(!note.trim())return toast(L("Bir talimat yaz.","Enter an instruction."));return send(a,note)}
 if(a==='replan'&&resumeDraft?.note)note=resumeDraft.note
 if(a==='replan'||a==='fixIssues')return revisionDialog(s,a==='fixIssues')
 if(a==='revise'){
  const text=$('revision').value,shareFailure=!!$('shareFailure')?.checked
  if(!text.trim())return toast(L("Düzeltme isteğini yaz.","Describe what to change."))
  closeModal();return send('replan',{note:text,shareFailure})
 }
 if(a==='demo'||a==='open'){oneApi=false;$('scroll').scrollTop=0}
 send(a,v)
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(b&&!b.disabled)act(b.dataset.a,b.dataset.v)})
document.addEventListener('input',e=>{
 const el=e.target
 if(el.id==='archiveQuery'){
  clearTimeout(archiveTimer);archiveTimer=setTimeout(()=>{if(modal==='archive')searchHistory(el.value)},170);return
 }
 if(el.closest('.resume')){syncApiOptions();readResume()}
 if(el.id==='oneApi')oneApi=el.checked
 if(el.id==='siteURL')webUrl=el.value
 if(el.id==='reviewURL'&&webDialog)webDialog.url=el.value
 if(el.id==='prompt'){prompt=el.value;el.style.height='auto';el.style.height=el.scrollHeight+'px'}
 if(el.id==='follow'&&S.run)chatDrafts.set(S.run.id,el.value)
 if(el.id==='note')note=el.value
 if(el.id==='answer')answer=el.value
})
document.addEventListener('change',e=>{
 if(e.target.closest('.resume')){syncApiOptions();readResume()}
 const el=e.target
 if(el.id==='route'){
  oneApi=false;mode=el.value
  if(mode==='web'&&!webUrl)webUrl=findUrl(prompt)
  home();$(mode==='web'&&!webUrl?'siteURL':'prompt').focus();return
 }
 if(el.id==='followRoute'){followModes.set(S.run.id,el.value);$('follow').focus();return}
 if(el.id==='askAll'){allAgents=el.checked;oneApi=false;home();return}
 if(el.closest('.editor')&&!S.run?.demo){
  if(el.id==='reviewer')reviewManual=true
  if(/^a\d+$/.test(el.id)){
   $('model'+el.id.slice(1)).innerHTML=modelOptions(el.value)
   $('effort'+el.id.slice(1)).value=''
  }
  if(el.id.startsWith('opKind'))$('opTo'+el.id.slice(6)).disabled=el.value==='delete'
  refreshReviewer()
 }
 if(e.target.id==='scopeCompare'){webDialog.compare=e.target.checked;scopeDialog()}
 if(e.target.id==='webCompare')webCompare=e.target.checked
 if(e.target.id==='respondent'){oneApi=false;leader=e.target.value;home()}
 if(e.target.id==='consent')send('consent',e.target.checked)
 if(e.target.id==='others'){closeModal();send('others',e.target.checked);send('files')}
})
document.addEventListener('keydown',e=>{
 if(modalEl.open)return
 if(e.metaKey&&e.key.toLowerCase()==='n'){e.preventDefault();act('new')}
 if(e.metaKey&&e.key==='Enter'){if(['prompt','siteURL'].includes(e.target.id))act('start');if(e.target.id==='answer')act('answer');if(e.target.id==='follow')act('followup');if(e.target.id==='resumeNote')act('continue')}
})
update()
send('init')

