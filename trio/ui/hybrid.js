'use strict'
let oneApi=false,approvalId=null
const dollars=units=>'$'+((units||0)/1e6).toFixed(4)
const smallMoney=units=>'$'+((units||0)/1e6).toFixed(2)
function apiMessage(t){
 const labels={
 API_ROUTE:L('Grok Build Pro+ yalnızca abonelikle kullanılır.','Grok Build Pro+ uses your subscription only.'),
 API_DB:L('Yerel kayıt açılamadı. API kapalı.','The local usage ledger is unavailable. API access is blocked.'),
 API_KEY:L('Özel bir anahtar dosyası seç. Dosya yalnızca sana açık olmalı.','Choose an environment file containing the correct key. Only your Mac account may have access.'),
 API_DATE:L('Kredi için ileri bir bitiş tarihi belirle.','Choose a future credit expiry date.'),
 API_AMOUNT:L('0 ile 10.000 dolar arasında, en fazla iki ondalık basamak kullan.','Enter $0–10,000 with up to two decimal places.'),
 API_SCOPE:L('Proje değişti. Bütçeyi yeniden aç.','The project changed. Reopen the budget.'),
 API_EXPIRED:L('Onay geçersiz. Tekrar dene.','This approval is no longer valid. Please try again.'),
 API_PROTECTED:L('Kredi koruması açık. Yalnızca doğrulanan anahtar ve tutar kullanılabilir.','Included credits only. The key and amount must match the verified grant.'),
 API_OFF:L('Hibrit mod kapalı veya kayıt açılamadı.','Hybrid is off or the ledger is unavailable.'),
 API_CREDIT:L('Kredi payı yetersiz veya süresi doldu. API isteği gönderilmedi.','The credit allocation has expired or cannot cover this request. Nothing was sent to the API.'),
 API_BUDGET:L('Aylık bütçe veya proje bütçesi yetersiz. API isteği gönderilmedi.','The monthly or project budget cannot cover this request. Nothing was sent to the API.'),
 API_AUTH:L('API anahtarı veya model erişimi doğrulanamadı.','Check the API key and access to this model.'),
 API_LIMIT:L('API kullanım sınırına ulaşıldı. Otomatik tekrar yapılmadı.','API usage limit reached. No automatic retry.'),
 API_SIZE:L('Dosya kapsamını daralt. API isteği çok büyük.','Reduce the file scope. The API request is too large.'),
 API_REJECTED:L('API isteği reddedildi.','The API rejected this request.'),
 API_DECLINED:L('API isteği onaylanmadı. Aboneliğinle devam edebilirsin.','API request declined or expired. Resume with your subscription.'),
 API_INCOMPLETE:L('API yanıtı tamamlanmadı. Taslak değişmedi.','API output was incomplete. No changes accepted.'),
 API_FORMAT:L('API yanıt biçimi geçersiz. Taslak değişmedi.','Invalid API response format. No changes accepted.'),
 API_UNCERTAIN:L('Ücret doğrulanamadı. Ayrılan tutar bütçede tutuldu.','Usage could not be confirmed. The reservation remains in the budget.')
 }
 return Object.hasOwn(labels,t)?labels[t]:localMessage(t)
}
function hybridGuard(){
 const b=S.hybrid
 const label=b?.enabled?(b.includedOnly?L('Dahil krediler','Included credits'):L('Hibrit','Hybrid'))+' · '+smallMoney(b.used):L('Yalnızca abonelik','Subscriptions only')
 return btn('hybrid',label,'guard','lock')
}
function apiAvailable(id){
 const h=S.hybrid,p=h?.providers?.[id]
 return h?.enabled&&p?.configured&&!p.blocked&&p.left>0&&h.remaining>0
}
function apiShortcut(){
 if(!apiAvailable(leader)){oneApi=false;return ''}
 return `<label class="check apiCheck"><input type="checkbox" id="oneApi" ${oneApi?'checked':''}>${L('Bir kez API','API once')}</label>`
}
function takeApi(){
 const yes=!!(oneApi&&apiAvailable(leader));oneApi=false
 if($('oneApi'))$('oneApi').checked=false
 return yes
}
function apiResume(s,left,d){
 if(!S.hybrid?.enabled||s.demo||s.phase==='verify')return ''
 const slots=s.phase==='work'?left.map(t=>[String(t.i),countLabel(t.i)]):[[s.phase,L('Bu adım','Current step')]]
 if(!slots.length)return ''
 return `<div class="between">
 <label for="apiSlot" class="inline">${L('Bir sonraki istek','Next request')} ${btn('hybrid',L('Bütçe','Budget'),'ghost sm','lock')}</label>
 <select id="apiSlot"><option value="">${L('Abonelik','Subscription')}</option>${slots.map(([k,n])=>`<option value="${k}" ${d.apiSlot===k?'selected':''}>${n} · ${L('Bir kez API','API once')}</option>`).join('')}</select></div>`
}
function apiActivity(){
 const b=S.hybrid
 if(!b?.history?.length)return ''
 return `<details class="apiHistory"><summary>API · ${dollars(b.sessionTotal)} · ${L('Bu çalışma','This session')}</summary>
 ${b.history.map(row=>`<div class="between"><span>${esc(row.model)} · ${/^\d+$/.test(row.slot)?countLabel(row.slot):esc(row.slot)}</span>
 <span>${row.state==='held'?L('Ayrıldı','Reserved'):row.state==='rejected'?L('Reddedildi','Rejected'):row.input+' ↓ '+row.output+' ↑'} · ${dollars(row.cost)}</span></div>`).join('')}</details>`
}
const budgetInput=(id,value,off)=>`<input class="money" aria-label="${id} USD" id="${id}" type="number" min="0" step="0.01" max="${(S.hybrid?.cap??1e10)/1e6}" value="${value/1e6}" ${off?'disabled':''}>`
function protectedGrants(h){
 const reasons={
  fallback:L('Ücretli kullanıma geçiş engellenemediği için API kapalı. Aboneliğini kullanabilirsin.','Direct API blocked because paid fallback cannot be ruled out. Your subscription is available.'),
  key:L('Anahtar değişti veya bulunamadı. Tekrar doğrulama gerekli.','Key missing or changed. Verify the account again before use.'),
  expiry:L('Kredi süresi doldu veya dolmak üzere. Yeni krediye otomatik geçilmez.','The grant has ended or is about to expire. New credits require verification.')
 }
 return `<div class="between"><h3>${L('Yalnızca dahil olan krediler','Included credits only')}</h3>
 <small>${L('Otomatik yenilenmez','No automatic renewal')}</small></div>
 ${Object.values(h.providers).map(p=>`<section class="apiProvider">
 <div class="between"><div><b>${esc(p.provider)}</b> · ${esc(p.model)}</div>
 <span class="pill ${p.blocked||!p.left?'wait':''}">${p.blocked?L('API kapalı','API blocked'):p.left?L('Her istekte sor','Ask every time'):L('Tükendi','Used up')}</span></div>
 <div class="between apiLimits">${p.blocked?`<span>${reasons[p.blocked]}</span>`:`<span>${L('Kalan yerel pay','Local allowance')} · <b>${smallMoney(p.left)}</b> / ${smallMoney(p.limit)}</span>
 <span>${L('Bitiş','Expires')} · ${esc(p.until)} 00:00 UTC</span>`}</div></section>`).join('')}`
}
function hybridPanel(){
 const h=S.hybrid
 if(!h?.available)return show('hybrid',L('API ve bütçe','API & budget'),`<p>${apiMessage('API_DB')}</p>`)
 const off=running(),disabled=off?'disabled':''
 const meter=(id,title,total,cap)=>`<div class="apiMeter"><div class="between"><b class="truncate">${esc(title)}</b> <small>${dollars(total)}</small></div>
 <progress max="${cap||1}" value="${Math.min(total,cap)}"></progress>
 <label class="between">${L('Aylık sınır · USD','Monthly cap · USD')}${budgetInput(id,cap,off)}</label></div>`
 show('hybrid',L('API ve bütçe','API & budget'),`<div class="stack apiPanel">
 <div class="between"><div class="modes"><button data-a="apiMode" data-v="off" aria-pressed="${!h.enabled}" ${disabled}>${L('Yalnızca abonelik','Subscriptions only')}</button>
 <button data-a="apiMode" id="hybridOn" data-v="on" aria-pressed="${h.enabled}" ${disabled}>${L('Hibrit','Hybrid')}</button></div> <small>${esc(h.period)} · UTC</small></div>
 <p>${L('Önce abonelik kullanılır. Hibrit modda bir API isteğini tutarı gördükten sonra onaylayabilirsin. Her istek ayrı onay gerektirir.','Subscriptions come first. With Hybrid, choose one API call at a time and approve its estimate before sending.')}</p>
 <div class="budgetGrid">${meter('globalLimit',L('Tüm projeler','All projects'),h.used,h.limit)}${meter('projectLimit',h.project?.split('/').pop()||L('Projesiz istekler','No project'),h.spent,h.projectLimit)}</div>
 ${h.held?`<small>${dollars(h.held)} ${L('bekleyen veya sonucu doğrulanamayan istekler için ayrıldı.','reserved for pending or unconfirmed usage.')}</small>`:''}
 ${h.includedOnly?protectedGrants(h):`<div><h3>${L('Dahil olan krediler','Included credits')}</h3><p>${L('Kalan kredini sağlayıcıdan kontrol et. Trio yalnızca burada ayrılan payı takip eder. Pay ve iki aylık sınır sıfırdan büyük olmalı.','Check your balance with the provider first. Allocate only unused credits. Each allocation and both monthly caps must be above zero to use an API.')}</p></div>
 ${Object.entries(h.providers).map(([id,p])=>`<section class="apiProvider">
 <div class="between"><div><b>${p.provider}</b> · ${p.model}</div>
 <div class="inline">${id==='claude'&&!p.configured?btn('apiImport',L('Anahtarı gir','Enter key'),'sm outline','lock',id,off):''}${btn('apiPick',p.configured?L('Dosya bağlı','File connected'):L('Anahtar dosyası seç','Select key file'),'sm outline','folder',id,off)}</div></div>
 <div class="between apiLimits"><label>${L('Kredi payı · USD','Allocation · USD')} ${budgetInput(id+'Cap',p.limit,off)}</label>
 <label>${L('Bitiş · UTC','Expires · UTC')} <input id="${id}Date" type="date" value="${esc(p.until)}" ${disabled}></label>
 <small>${L('Kalan pay','Local allowance')} · ${dollars(p.left)}</small></div></section>`).join('')}`}
 <div class="between"><b>Grok Build Pro+</b><span>${L('Yalnızca abonelik','Subscription only')}</span></div>
 <small>${h.includedOnly?L('Yerel tahminler tüm projelerde ortaktır. Trio hesap değişikliklerini göremez. Ücretli bakiye, otomatik yükleme veya faturalandırma açılırsa isteği onaylama.','The allowance is shared across projects. Trio cannot see billing changes. Decline if paid credits, auto-reload or invoicing are enabled.'):
 L('Kullanım tahminidir. Süre bitiş günü 00.00 UTC’de dolar. Ücretli bakiye veya otomatik yükleme varsa sağlayıcı ek ücret alabilir.','Estimates include reservations. Allocations expire at midnight UTC at the start of the date shown. Paid credits, auto-recharge or invoicing can result in extra costs.')}</small>
 </div><footer class="between">${btn('accounts',L('Bağlantılar','Connections'),'ghost','agent')}${off?btn('close',L('Kapat','Close'),'outline'):btn('apiSave',L('Tercihleri kaydet','Save settings'),'primary','check')}</footer>`,true)
}
function syncApiOptions(){
 const select=$('apiSlot')
 if(!select)return
 for(const opt of select.options){
  if(!opt.value)continue
  const role=$('assign'+opt.value)||$('resumeLeader')
  opt.disabled=!apiAvailable(role?.value)
  if(opt.selected&&opt.disabled)select.value=''
 }
}
function refreshKeyView(){
 if(modal!=='hybrid')return
 const data=Array.from(modalEl.querySelectorAll('input')).map(el=>[el.id,el.value])
 const selected=$('hybridOn').getAttribute('aria-pressed')==='true'
 hybridPanel()
 for(const [id,text] of data)if($(id))$(id).value=text
 hybridAction('apiMode',selected?'on':'off')
}
function hybridAction(a,v){
 if(a==='apiImport')return send('importClaudeKey')
 if(a==='apiPick')return send('chooseApiFile',v)
 if(a==='apiMode')return modalEl.querySelectorAll('[data-a=apiMode]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v===v)))
 if(a==='apiSave'){
  const amount=id=>{const el=$(id);if(!el.value||!el.checkValidity())throw Error('API_AMOUNT');return Number(el.value)}
  try{
   send('apiSettings',{enabled:$('hybridOn').getAttribute('aria-pressed')==='true',project:S.hybrid.project,limit:amount('globalLimit'),projectLimit:amount('projectLimit'),
   providers:S.hybrid.includedOnly?null:Object.fromEntries(['codex','claude'].map(id=>[id,{limit:amount(id+'Cap'),until:$(id+'Date').value}]))})
  }catch{toast(S.hybrid.includedOnly?L('En yüksek tutar','Maximum')+' · '+smallMoney(S.hybrid.cap):apiMessage('API_AMOUNT'))}
  return
 }
 if(a==='apiApprove'){
  if(!$('verifiedCredits')?.checked)return toast(L('Kalan kredini doğrula.','Check the available credits first.'))
  const token=approvalId;approvalId=null;closeModal()
  return send('apiDecision',{token,allow:true,verified:true})
 }
}
function declineApi(){
 const token=approvalId;approvalId=null
 if(token)send('apiDecision',{token,allow:false})
}
function syncApproval(){
 const b=S.hybrid,q=b?.pending
 if(!q){
  approvalId=null
  if(modal==='apiApproval')closeModal()
  return
 }
 if(approvalId===q.token&&modal==='apiApproval')return
 approvalId=q.token
 const titles={plan:L('Planlama','Planning'),chat:L('Sohbet','Chat'),review:L('İnceleme','Review')}
 const row=(title,n)=>`<div class="between"><span>${title}</span><b>${esc(n)}</b></div>`
 show('apiApproval',L('Tek API isteğine izin verilsin mi?','Approve one API request?'),`<div class="stack apiPanel">
 <h3>${q.provider} · ${q.model} · ${esc(q.effort)} · ${titles[q.slot]||countLabel(q.slot)}</h3>
 <p class="wrap">${esc(q.project||L('Proje yok','No project'))}</p>
 <p>${L('Bu adımın bağlamı, dahil edilen dosyalar ve notlar seçilen sağlayıcının API hesabına gönderilir.','This step’s context, including any selected files and notes, goes to the chosen provider’s API account.')} ${Math.ceil(q.bytes/1024)} KB · ${q.images} ${L('görsel','images')}</p>
 <section class="apiProvider">${row(L('Tahmin','Estimated usage'),dollars(q.estimate))}${row(L('Ayrılacak tutar','Budget reservation'),dollars(q.reserve))}${row(L('Kalan yerel pay','Remaining local allowance'),dollars(Math.min(b.remaining,b.providers[q.id].left)))}</section>
 <small>${L('Tahmin 2.000 çıktı jetonu varsayar. Üst sınır 32.768. Trio gerçek bakiyeyi göremez.','Estimate assumes 2,000 output tokens. Output limit is 32,768. Trio cannot read the live balance.')}</small>
 <label class="check"><input type="checkbox" id="verifiedCredits"><span>${L('Dahil kredinin yeterli olduğunu, ücretli bakiye bulunmadığını, otomatik yükleme ve faturalandırmanın kapalı olduğunu doğruladım.','I verified sufficient included credits, no purchased balance, no auto-reload and no invoicing.')}</span></label>
 </div><footer class="row end">${btn('close',L('Vazgeç','Decline'),'outline')}${btn('apiApprove',L('Bir kez onayla','Approve once'),'primary','check')}</footer>`)
}

