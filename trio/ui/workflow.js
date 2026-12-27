'use strict'
let language='tr',taskCount=0,planFiles=[],resumeDraft=null,activities=new Map()
const L=(tr,en)=>language==='en'?en:tr
const locale=()=>L('tr-TR','en-US')
const countLabel=(i)=>L('Görev '+(Number(i)+1),'Task '+(Number(i)+1))
const providerOptions=value=>ids.map(id=>`<option value="${id}" ${id===value?'selected':''}>${name[id]}${S.accounts[id]?.ok?'':L(' · Bağlı değil',' · Offline')}</option>`).join('')
const picker=(value,id,label)=>`<select id="${id}" aria-label="${esc(label)}">${providerOptions(value)}</select>`
const planReady=()=>S.checked&&!S.login&&!S.syncing&&ids.some(id=>S.accounts[id]?.ok)
const checkOptions=(check,merge=false)=>[['none',L('Yalnızca ajan incelemesi','Agent review only')],['syntax',L('Sözdizimi','Syntax')+' · JS, JSON, PHP, Python'],['swift','Swift · Xcode (parse + lint)'],['node','Node.js · node --test'],['python','Python · unittest discover']].slice(merge?1:0).map(([id,n])=>`<option value="${id}" ${check===id?'selected':''}>${n}</option>`).join('')
function settings(){
 show('settings',L('Çalışma tercihleri','Run preferences'),`<div class="stack">
 <div class="between"><b>${L('Planı kim yönetsin?','Who leads the plan?')}</b>${picker(leader,'leader',L('Koordinatör','Leader'))}</div>
 <div class="between"><b>${L('Görev sayısı','Task count')}</b><select id="taskCount" aria-label="${L('Görev sayısı','Task count')}">${Array.from({length:13},(_,i)=>`<option value="${i}" ${taskCount===i?'selected':''}>${i||L('Koordinatör seçsin','Let the leader decide')}</option>`).join('')}</select></div>
 <p>${L('Koordinatör de görev alabilir. Onaydan önce 1–12 görev arasında seçim yapabilir ve sıralamayı değiştirebilirsin.','The leader can also take tasks. Edit and reorder 1–12 tasks before approval.')}</p>
 <label class="check box"><input id="strict" type="checkbox" ${strict?'checked':''}><span>${L('Planda olmayan tasarım ve mimari kararlarını da sor.','Ask about design and architecture choices outside the plan.')}<small>${L('Plan ve dosya değişiklikleri her zaman onay gerektirir.','Plans and file changes always require approval.')}</small></span></label></div>
 <footer class="row end">${btn('settingsSave',L('Kaydet','Save'),'primary','check')}</footer>`)
}
function readPlan(){
 if(!$('contract'))return editing
 return {leader:$('planLeader').value,reviewer:$('reviewer').value,operations:readOperations(),keepDisk:Array.from(document.querySelectorAll('.keepDisk:checked'),x=>x.value),check:$('localCheck')?.value,worktrees:!!$('worktrees')?.checked,contract:$('contract').value,parallel:$('parallel').checked,
  tasks:Array.from(document.querySelectorAll('.taskEdit'),(_,i)=>({agent:$('a'+i).value,model:$('model'+i).value,effort:$('effort'+i).value,job:$('job'+i).value,files:$('paths'+i).value.split('\n').map(s=>s.trim()).filter(Boolean),serial:$('solo'+i).checked}))}
}
// Agents report these themselves, so the list may be incomplete.
function choiceList(s,slots,editable){
 const rows=slots.flatMap(slot=>(s.choices?.[slot]||[]).map((d,i)=>({...d,key:slot+'-'+i,who:slot==='plan'?s.leader:s.plan?.tasks[slot]?.agent})))
 if(!rows.length)return ''
 return `<section class="choices stack"><b>${L('Senin yerine verilen kararlar','Decisions made for you')} · ${rows.length}</b>
 ${rows.map(d=>`<div class="between"><div class="wrap"><span>${esc(d.choice)}</span><small>${name[d.who]||''}${d.reason?' · '+esc(d.reason):''}</small></div>${editable&&!s.demo?btn('changeChoice',L('Değiştir','Change'),'outline sm','',d.key):''}</div>`).join('')}</section>`
}
function taskTools(i,n){
 return `<div class="inline taskTools">${[['Earlier','up',i===0,L('Yukarı taşı','Move up')],['Later','down',i===n-1,L('Aşağı taşı','Move down')],['Remove','trash',n===1,L('Görevi kaldır','Remove task')]].map(([k,ic,off,title])=>`<button class="sm ghost" title="${title}" aria-label="${title}" data-a="task${k}" data-v="${i}" ${off?'disabled':''}>${icon(ic)}</button>`).join('')}</div>`
}
function planEditor(s){
 const p=editing||s.plan
 return `<div class="box editor"><div class="between panelTitle"><div class="inline"><h2>${L('Planı düzenle','Edit plan')}</h2><span class="pill wait">${p.tasks.length} / 12</span></div>
 <label class="inline sub">${L('Koordinatör','Leader')} ${picker(p.leader||s.leader,'planLeader',L('Koordinatör','Leader'))}</label></div>
 ${s.demo?'':reviewerChoice(s,p)}
 ${s.demo?'<input id="reviewer" type="hidden" value="'+s.leader+'">':''}
 ${s.excluded?.length?`<div class="alert wrap">${L('Engellenen yollar listeden çıkarıldı','Blocked paths removed from proposal')} · ${s.excluded.map(x=>countLabel(x.task)+' · '+esc(x.name)).join(', ')}</div>`:''}
 ${s.refreshed?.length?`<p class="note wrap">${L('Diskten yenilendi','Reloaded from disk')} · ${esc(s.refreshed.join(', '))}</p>`:''}
 ${conflictActions(s,p)}
 ${choiceList(s,['plan'],true)}
 <label class="label" for="contract">${L('Ortak hedef ve bağlantı noktaları','Shared goal and interfaces')}</label><textarea id="contract" rows="2" maxlength="5500">${esc(p.contract)}</textarea>
 <div class="tasks">${p.tasks.map((t,i)=>`<section class="task stack taskEdit" id="task${i}"><div class="between"><b>${countLabel(i)}</b>${taskTools(i,p.tasks.length)}</div>
 <div class="between">${picker(t.agent,'a'+i,countLabel(i)+' · '+L('Ajan','Agent'))}
 <label class="check"><input id="solo${i}" type="checkbox" ${t.serial?'checked':''}>${L('Tek başına çalıştır','Run alone')}</label></div>
 ${taskPrefs(t,i)}
 <textarea id="job${i}" maxlength="4000" rows="3" aria-label="${countLabel(i)}" placeholder="${L('Görevi tanımla','Describe the task')}">${esc(t.job)}</textarea>
 <div><div class="between"><label class="label" for="paths${i}">${L('Düzenlenebilir dosyalar','Editable files')}</label>${btn('taskFiles',L('Dosya seç','Pick files'),'sm ghost','folder',i)}</div>
 <textarea class="paths" rows="2" maxlength="10000" id="paths${i}" placeholder="${L('Her satıra bir yol. Boşsa salt okunur.','One path per line. Empty for read-only.')}">${esc(t.files.join('\n'))}</textarea></div></section>`).join('')}</div>
 <div class="between"><label class="check"><input id="parallel" type="checkbox" ${p.parallel?'checked':''}>${L('Bağımsız görevleri paralel çalıştır','Run independent tasks in parallel')}</label>
 ${btn('taskAdd',L('Görev ekle','Add task'),'outline sm','add','',p.tasks.length>=12)}</div>
 ${s.operations?.length?`<div class="alert stack"><b>${L('Taslakta bekliyor','Already staged')}</b>
 ${s.operations.map((op,i)=>`<div class="between"><span class="wrap">${esc(op.from)} → ${op.to?esc(op.to):L('Sil','Delete')}</span>
 ${btn('taskUnstage',L('Kaldır','Remove'),'sm outline','',i)}</div>`).join('')}</div>`:''}
 ${fileActions(s,p)}
 <p class="note">${L('Tek başına çalışan bir görev, öncekilerin bitmesini bekler ve sonrakileri bekletir. Ortak dosya veya ajan kullanan görevler sırayla yürür.','A solo task waits for all previous tasks and blocks later ones. Tasks sharing files or agents run in order.')}</p>
 ${s.demo?'':`<div class="box localChoice stack">
 ${s.project.repo?`<label class="check"><input type="checkbox" id="worktrees" ${p.worktrees?'checked':''}><span><b>${L('Görev başına geçici Git çalışma ağacı','Temporary Git worktree per task')}</b><small>${L('Temiz bir Git kökü gerekir. Her görev ayrı kopyada doğrulanır. Onaya kadar proje dosyaları değişmez.','Requires a clean Git root. Each draft is checked in a separate checkout. Project files stay unchanged until approval.')}</small></span></label>`:''}
 <div class="between"><b>${L('Yerel kontrol','Local checks')}</b><select id="localCheck" aria-label="${L('Yerel kontrol','Local checks')}">${checkOptions(p.check)}</select></div>
 <p class="sub">${L('Testler ağ erişimi olmadan geçici kopyada çalışır. Yalnızca güvendiğin projelerde test çalıştır.','Local checks run offline in a temporary copy. Only run tests for trusted projects.')}</p></div>`}
 ${s.demo?'':`<p class="note">${L('Görev başına 180 KB. Abonelik modelleri kullanılır. Hatalı JSON, hassas yanıt veya eşleşmeyen düzenleme için bir kez daha denenir. İstek sınırı','180 KB per task. Model choices apply to subscriptions. One retry per task for malformed JSON, filtered replies or text mismatches. Request cap')} · ${Math.max(s.limit,s.calls+3*(p.tasks.length+1))}</p>`}
 <div class="row end actionbar">${btn('replan',L('Yeniden planla','Replan'),'ghost','replan')}${btn('accept',L('Planı onayla ve başlat','Approve and start'),'primary','play')}</div></div>`
}
let fileSelection
function taskFiles(list){
 const i=fileSelection.i
 show('pickFiles',countLabel(i)+' · '+L('Dosya seç','Pick files'),`<div class="stack"><p>${L('En fazla 20 dosya seç. Yeni dosyaların yollarını görev kartına yazabilirsin.','Select up to 20 files. Enter new paths directly on the task card.')}</p>
 <input id="pathQuery" type="search" placeholder="${L('Dosya ara','Find files')}"><div class="filelist" id="pathMatches"></div></div>
 <footer class="between"><small id="pickedCount"></small>${btn('taskPick',L('Seçimi kullan','Use selection'),'primary','check')}</footer>`)
 const choices=[...new Set([...fileSelection.set,...list])]
 const filter=()=>{
  const q=$('pathQuery').value.toLowerCase()
  $('pathMatches').innerHTML=choices.filter(x=>x.toLowerCase().includes(q)).slice(0,350).map(x=>`<label class="check"><input type="checkbox" value="${esc(x)}" ${fileSelection.set.has(x)?'checked':''}><span class="wrap">${esc(x)}</span></label>`).join('')
  $('pickedCount').textContent=fileSelection.set.size+' / 20'
 }
 $('pathQuery').oninput=filter
 $('pathMatches').onchange=e=>{
  const el=e.target,set=fileSelection.set
  if(el.checked&&set.size>=20){el.checked=false;return toast(L('En fazla 20 dosya seç.','Select up to 20 files.'))}
  if(el.checked)set.add(el.value);else set.delete(el.value)
  $('pickedCount').textContent=set.size+' / 20'
 }
 filter();$('pathQuery').focus()
}
// The backend keeps the saved plan in sync. Update any unsaved text fields too,
// but only after the removal is confirmed for this exact plan.
function syncUnstaged(prev,next){
 if(!prev?.operations?.length||prev.state!=='approve'||next?.state!=='approve'||prev.id!==next.id||prev.round!==next.round)return
 for(const {from,to} of prev.operations){
  if(!to||next.operations?.some(op=>op.from===from))continue
  for(const el of document.querySelectorAll('.taskEdit .paths')){
   el.value=el.value.split('\n').map(n=>n.trim()===to?from:n).join('\n')
  }
 }
}
function taskAction(a,v){
 if(a==='taskUnstage'){
  const s=S.run,op=s.operations?.[Number(v)]
  if(op&&s.state==='approve')send('unstage',{id:s.id,round:s.round,from:op.from,to:op.to})
  return
 }
 if(a==='taskPick'){$('paths'+fileSelection.i).value=[...fileSelection.set].join('\n');return closeModal()}
 const p=readPlan(),items=p.tasks
 let i=Number(v)
 if(a==='taskAddOp'||a==='taskDropOp'){
  if(a==='taskAddOp')p.operations.push({from:'',to:''})
  else p.operations.splice(i,1)
  document.querySelector('.fileOps').outerHTML=fileActions(S.run,p)
  $('opFrom'+(p.operations.length-1))?.focus()
  return
 }
 if(a==='taskFiles'){
  fileSelection={i,set:new Set(items[i].files)}
  modal='awaitFiles';return send('files')
 }
 if(a==='taskAdd'&&items.length<12){
  i=items.length;items.push({job:'',files:[],agent:ids.filter(id=>S.accounts[id]?.ok).sort((x,y)=>items.filter(t=>t.agent===x).length-items.filter(t=>t.agent===y).length)[0]||'claude'})
 }else if(a==='taskRemove'&&items.length>1){items.splice(i,1);i=Math.min(i,items.length-1)}
 else if(a==='taskEarlier'||a==='taskLater'){
  const j=i+(a==='taskEarlier'?-1:1)
  if(j<0||j>=items.length)return
  ;[items[i],items[j]]=[items[j],items[i]];i=j
 }
 editing=p
 $('contract').closest('.editor').outerHTML=planEditor(S.run)
 if(!S.run.demo)refreshReviewer()
 $('task'+i).scrollIntoView({block:'nearest'})
 if(a==='taskAdd')$('job'+i).focus()
}
function usageLine(s){
 if(!s.usage||!Object.keys(s.usage).length)return ''
 return `<div class="activityLine"><div class="row"><span class="sub">${L('Bu çalışmadaki denemeler','Attempts in this session')}</span>${ids.map(id=>`<span class="meter ${id}">${name[id]} <b>${s.usage[id]||0}</b>${tokenLine(s.tokens?.[id])}</span>`).join('')}</div>
 ${apiActivity()}<div id="activity" aria-live="polite"></div></div>`
}
function drawActivity(){
 const el=$('activity')
 if(!el||!running())return
 const stages={approval:L('API onayı bekleniyor','Waiting for API approval'),auth:L('Oturum kontrolü','Checking sign-in'),waiting:L('Yanıt bekleniyor','Waiting for response'),receiving:L('Yanıt alınıyor','Receiving response'),checkout:L('Git kopyası hazırlanıyor','Preparing Git checkout'),validating:L('Yanıt doğrulanıyor','Validating response')}
 el.innerHTML=[...activities.values()].filter(x=>x.id===S.run.id).map(x=>{
  const elapsed=Math.max(0,Math.floor((Date.now()-x.started)/1000))
  return `<div class="inline liveStage"><i class="loading"></i><b>${name[x.agent]}</b> ${stages[x.stage]||''}${x.stage==='receiving'?' · '+Math.ceil(x.bytes/1024)+' KB':''}<time>${Math.floor(elapsed/60)}:${String(elapsed%60).padStart(2,'0')}</time></div>`
 }).join('')
}
setInterval(drawActivity,1000)
function onActivity(m){
 if(m.id!==S.run?.id||!running())return
 if(m.stage==='finished')activities.delete(m.slot);else activities.set(m.slot,m)
 drawActivity()
}
function resumeBox(s){
 const chat=s.mode==='chat',issues=Object.entries(s.issues||{}),done=Object.keys(s.done||{}).length
 const left=s.phase==='work'?s.plan.tasks.map((t,i)=>({...t,i})).filter(t=>!s.done[t.i]):[]
 const phase=chat?L('Sohbet','Chat'):({plan:L('Planlama','Planning'),work:L('Görevler','Tasks'),verify:L('Yerel kontrol','Local checks'),review:L('İnceleme','Review')})[s.phase]
 const warning=issues.length?issues.map(([k,x])=>`<div class="alert wrap"><b>${name[x.agent]}${/^\d+$/.test(k)?' · '+countLabel(k):''}${x.quota?L(' · Kullanım sınırı',' · Usage limit'):''}</b> · ${esc(apiMessage(x.message))}</div>`).join(''):s.error?`<div class="alert wrap">${esc(apiMessage(s.error))}</div>`:''
 const drafts=resumeDraft?.id===s.id?resumeDraft:{}
 return `<div class="resume stack box"><div class="between"><h3>${L('Kaldığın yerden sürdür','Resume from here')}</h3><span class="pill">${phase}${s.plan?' · '+done+'/'+s.plan.tasks.length+' '+L('bitti','done'):''}</span></div>
 ${warning}
 <label class="between">${chat?L('Yanıtlayan','Respondent'):s.phase==='review'?L('İnceleyen','Reviewer'):L('Koordinatör','Leader')}${picker(drafts.leader||(s.phase==='review'&&s.reviewer)||s.leader,'resumeLeader',L('Ajan','Agent'))}</label>
 ${left.map(t=>`<label class="between"><span class="truncate" title="${esc(t.job)}">${countLabel(t.i)} · ${esc(t.job)}</span>${picker(drafts.assignments?.[t.i]||t.agent,'assign'+t.i,countLabel(t.i))}</label>`).join('')}
 ${!chat&&s.phase==='work'?`<label class="between">${L('Son inceleme','Final review')}${picker(drafts.reviewer||s.reviewer||s.leader,'resumeReviewer',L('İnceleyen','Reviewer'))}</label>`:''}
 ${s.allAgents?'':apiResume(s,left,drafts)}
 ${s.allAgents&&Object.keys(s.panelAnswers||{}).length===2?`<label class="check"><input type="checkbox" id="partial" ${drafts.partial?'checked':''}>${L('Eksik yanıtı beklemeden bu iki yanıtı karşılaştır.','Compare the two available answers without retrying the missing one.')}</label>`:''}
 ${s.allAgents?`<p class="sub">${L('Yeni talimat girersen üçü de yeniden yanıtlar.','Adding instructions requests fresh answers from all three.')}</p>`:''}
 <textarea id="resumeNote" rows="2" maxlength="4000" placeholder="${L('İsteğe bağlı · Yeni talimat ekle…','Optional · Add instructions before resuming…')}">${esc(drafts.note||'')}</textarea>
 <p class="sub">${L('Tamamlanan görevler korunur. Yeni seçilen ajanlar ilgili proje ve çalışma bağlamını alabilir.','Completed tasks are kept. Newly selected agents may receive the relevant project and session context.')}</p>
 <div class="row end">${chat?'':btn('replan',L('Planı yenile','Replan'),'ghost','replan')}${btn('continue',needsExtension(s,drafts)?L('6 istek ekle ve sürdür','Add 6 requests and resume'):L('Sürdür','Resume'),'primary','play')}</div></div>`
}
function readResume(){
 const s=S.run
 if(!$('resumeLeader'))return
 const assignments={}
 for(const sel of document.querySelectorAll('.resume select[id^=assign]'))assignments[sel.id.slice(6)]=sel.value
 resumeDraft={id:s.id,reviewer:$('resumeReviewer')?.value||null,partial:!!$('partial')?.checked,leader:$('resumeLeader').value,assignments,apiSlot:$('apiSlot')?.value||null,note:$('resumeNote').value}
 resumeDraft.more=needsExtension(s,resumeDraft)
 const button=document.querySelector('.resume [data-a="continue"]')
 if(button)button.innerHTML=icon('play')+(resumeDraft.more?L('6 istek ekle ve sürdür','Add 6 requests and resume'):L('Sürdür','Resume'))
}
function continueRun(){
 readResume()
 const s=S.run,d=resumeDraft
 if(!s.demo&&(!ready(d.leader)||Object.values(d.assignments).some(id=>!ready(id))))return accounts()
 if(d.apiSlot){
  const agent=d.assignments[d.apiSlot]||d.leader
  if(agent==='grok')return toast(apiMessage('API_ROUTE'))
  if(!apiAvailable(agent))return hybridPanel()
 }
 const go=()=>send('continue',d)
 const switched=d.leader!==(s.phase==='review'&&s.reviewer||s.leader)||d.reviewer&&d.reviewer!==s.reviewer||Object.entries(d.assignments).some(([i,id])=>s.plan.tasks[i].agent!==id)
 if(!switched||s.demo)return go()
 const recipients=[...new Set([d.leader,...(d.reviewer?[d.reviewer]:[]),...Object.values(d.assignments)])].map(k=>name[k]).join(', ')
 const website=s.site||s.pendingSite
 const data=website?(s.webCompare||s.pendingSite?.compare?L('Sayfa, sohbet ve proje bilgileri','Website, chat and project context'):L('Sayfa ve ilgili sohbet bilgileri','Website and related chat context')):s.project.root?L('İlgili proje dosyaları, notlar ve çalışma bağlamı','Relevant project files, notes and session context'):L('Sohbet bağlamı','Chat context')
 confirmAction(L('Yeni ajanlarla sürdürmek istiyor musun?','Resume with the new assignment?'),data+' → '+recipients+(website&&d.leader!=='grok'?L(' · Site görüntüleri dahil',' · Includes page screenshots'):''),L('Onayla ve sürdür','Confirm and resume'),go)
}
function statusBox(s){
 const retry=['paused','error'].includes(s.state)
 const title=s.localPending?L('Yerel kontrol','Local checks'):({plan:L('Plan hazırlanıyor','Creating plan'),work:L('Görevler yürütülüyor','Running tasks'),verify:L('Yerel kontrol','Local checks'),review:L('Taslak inceleniyor','Reviewing draft')})[s.phase]
 return `${retry?resumeBox(s):''}<div class="box"><div class="between panelTitle"><h2 class="inline">${running()?'<span class="loading"></span>'+title:L('Görev durumu','Task status')}</h2>
 ${running()?btn('pause',L('Duraklat','Pause'),'outline','pause'):''}</div>
 ${s.plan?`<p class="wrap">${esc(s.plan.contract)}</p><div class="tasks">${s.plan.tasks.map((t,i)=>`<div class="task"><div class="between"><span class="inline">${avatar(t.agent,true)}<b>${i+1} · ${name[t.agent]}</b></span>
 <span class="pill">${s.done[i]?L('Tamamlandı','Done'):s.issues?.[i]?L('Durduruldu','Stopped'):s.active?.includes(String(i))?L('Çalışıyor','Running'):s.asks.some(q=>q.slot===String(i))?L('Karar gerekli','Needs input'):L('Bekliyor','Queued')}</span></div><p class="wrap">${esc(s.done[i]?.summary||t.job)}</p><div class="sub wrap">${esc(t.tokens?.model||t.model||'')} ${esc(t.effort||'')}${tokenLine(t.tokens)}<br>${esc(t.files.join(', ')||L('Yalnızca inceleme','Read-only'))}</div></div>`).join('')}</div>`:''}
 ${!running()||s.localPending?'':`<textarea rows="2" id="note" maxlength="4000" placeholder="${L('Talimat ekle…','Add an instruction…')}">${esc(note)}</textarea>
 <div class="row end actionbar">${btn('replan',L('Planı yenile','Replan'),'ghost','replan')}${btn('note',L('Talimat ver','Send instruction'),'outline','up')}</div>`}</div>`
}
function treePanel(s){
 if(!s.gitBase&&!s.treeWarning)return ''
 return `<details class="box treeReview" ${s.treeWarning?'open':''}><summary>Git · ${esc(s.gitBase?.slice(0,9))} · ${L('Görev farkları','Task patches')}</summary>
 ${s.treeWarning?`<p class="alert wrap">${L('Kopya korundu','Checkout retained')} · ${esc(s.treeWarning)}</p>`:''}
 ${Object.entries(s.patchNames||{}).map(([slot,files])=>files.map((n,i)=>btn('treeDiff',countLabel(slot)+' · '+esc(n),'change','file',slot+'-'+i)).join('')).join('')}
 <p class="sub">${L('Onay, birleştirilmiş taslağı proje klasörüne uygular. Commit oluşturulmaz.','Approval applies the combined draft to your project folder. No commits are created.')}</p></details>`
}
