'use strict'
let allAgents=false,archiveState=null,archiveTimer
function needsExtension(s,resume){
 if(!s.allAgents)return s.calls>=s.limit
 const finished=Object.keys(s.panelAnswers||{}).length
 const saved=resume&&!resume.note?.trim()?(resume.partial&&finished>=2?3:finished):0
 return s.limit-s.calls<4-saved
}
const allReady=()=>ids.every(ready)
const isPanel=()=>S.run?!!S.run.allAgents:allAgents&&mode!=='plan'
const panelGate=fn=>confirmAction(L('Üçüne de sorulsun mu?','Ask all three?'),
 L('Sorun ve seçilen kaynaklar Claude, Codex ve Grok Build ile paylaşılır. Seçtiğin ajan yanıtları isimler gizliyken karşılaştırır. Her takip sorusu da aboneliklerden en az dört istek kullanır. Dosya düzenlenmez.',
 'Claude, Codex and Grok Build receive your question and any selected project context. The selected agent compares answers labeled A, B and C. Names appear afterward. Each question, including follow-ups, uses at least four subscription requests. Files stay unchanged.')+accessNotice(),L('Üçüne sor','Ask all three'),fn)
function panelReplies(answers,i){
 return `<div class="panelList">${answers.map((a,j)=>`<details class="sourceAnswer"><summary>${a.label?`<b class="answerLabel">${esc(a.label)}</b>`:''}${avatar(a.who,true)} ${name[a.who]} ${icon('down')}</summary>
 <div class="wrap reply">${readable(a.text)}</div>
 ${a.sources?.length?`<p class="sub wrap">${esc(a.sources.join(', '))}</p>`:''}
 ${btn('copyAnswer',L('Kopyala','Copy'),'sm outline','',i+'-'+j)}</details>`).join('')}</div>`
}
function verdict(m){
 return `<div class="wrap reply">${readable(m.comparison.summary)}</div>
 <div class="compareNotes">${['agreement','differences'].map(k=>`<section><b>${k==='agreement'?L('Ortak noktalar','Agreement'):L('Farklar','Differences')}</b>
 <div class="wrap">${readable(m.comparison[k])}</div></section>`).join('')}</div>
 `
}
function compareCard(m,i){
 const s=S.run,second=m.secondOpinion,latest=i===s.messages.length-1&&s.state==='answered'
 return `${verdict(m)}
 ${second?`<div class="between"><h3 class="inline">${avatar(second.who,true)} ${name[second.who]} · ${L('İkinci görüş','Second opinion')}</h3>${btn('copyOpinion',L('Kopyala','Copy'),'sm ghost','',i)}</div>${verdict(second)}`:''}
 ${latest&&s.opinionError?`<p class="alert wrap">${esc(apiMessage(s.opinionError))}</p>`:''}
 <div class="between"><h3>${m.answers.length} ${L('bağımsız yanıt','independent answers')}</h3>
 ${latest&&!second&&s.calls<s.limit?btn('opinion',L('İkinci görüş al','Get second opinion'),'outline sm','compare'):''}</div>
 ${panelReplies(m.answers,i)}`
}
function reviewerDialog(s,opinion){
 const first=s.messages?.at(-1)?.who
 const options=ids.filter(id=>ready(id)&&(!opinion||id!==first))
 if(!options.length)return accounts()
 const title=opinion?L('İkinci görüş al','Get second opinion'):L('Yapay zekâ incelemesi iste','Request AI review')
 const info=opinion?L('Başka bir ajan, ilk değerlendirmeyi görmeden aynı soruyu ve harflerle gösterilen yanıtları karşılaştırır. Bir abonelik isteği kullanır.','A different agent compares the same lettered answers and question without seeing the first verdict. Uses one subscription request.'):
 L('Seçtiğin ajan birleştirilmiş taslağı ve ilgili proje dosyalarını inceler. Plan ve görevler tekrarlanmaz. Ek dosya talepleri abonelik kotasından düşer.','The selected agent reviews the merged draft and relevant project files. Planning and tasks stay complete. Extra file reads count toward your subscription limit.')
 show('reviewerDialog',title,`<div class="stack"><p>${info} ${L('Geçersiz yanıt için bir ek istek kullanılabilir.','An invalid reply may use one additional request.')}</p>
 <label class="between">${L('İnceleyen','Reviewer')} <select id="newReviewer">${options.map(id=>`<option value="${id}" ${id===s.reviewer?'selected':''}>${name[id]}</option>`).join('')}</select></label></div>
 <footer class="row end">${btn('close',L('Vazgeç','Cancel'),'ghost')}${btn(opinion?'sendOpinion':'sendReview',s.calls>=s.limit?L('6 istek ekle ve incele','Add 6 requests and review'):title,'primary','check')}</footer>`)
}
function mergeDialog(s){
 const check=s.check||(s.changes.some(t=>/\.(swift|plist|pbxproj|entitlements|storyboard|xib|xcscheme)$/i.test(t.name))?'swift':'syntax')
 show('mergeLocal',L('Birleştir ve yerelde denetle','Merge and recheck locally'),`<div class="stack">
 <p>${L('Trio güncel dosyaları taslağa birleştirir. Çakışma varsa taslağı koruyup durur. Model isteği gönderilmez. Uygula demeden dosyalar değişmez.','Trio merges current files into the draft and stops on conflicts. This uses zero model requests. Your files stay unchanged until Apply.')}</p>
 <label class="between">${L('Yerel kontrol','Local checks')}<select id="mergeCheck">${checkOptions(check,true)}</select></label>
 <p class="sub">${L('Kontroller ağ erişimi olmadan geçici kopyada çalışır. Yalnızca güvendiğin projelerde test çalıştır.','Checks run offline in a temporary copy. Only run tests for trusted projects.')}</p></div>
 <footer class="row end">${btn('close',L('Vazgeç','Cancel'),'ghost')}${btn('runMerge',L('Birleştir ve denetle','Merge and recheck'),'primary','check')}</footer>`)
}
const modelOptions=(id,v)=>`<option value="">${L('Varsayılan model','Default model')}</option>`+(S.modelChoices?.[id]||[]).map(m=>`<option ${m===v?'selected':''}>${esc(m)}</option>`).join('')
const taskPrefs=(t,i)=>`<div class="between prefs"><select aria-label="${countLabel(i)} · Model" id="model${i}">${modelOptions(t.agent,t.model)}</select><select aria-label="${countLabel(i)} · ${L('Efor','Effort')}" id="effort${i}">${[['',L('Varsayılan efor','Default effort')],['low',L('Düşük','Low')],['medium',L('Orta','Medium')],['high',L('Yüksek','High')]].map(([id,label])=>`<option value="${id}" ${t.effort===id?'selected':''}>${label}</option>`).join('')}</select></div>`
function autoReview(plan){
 const writers=new Set(plan.tasks.filter(t=>t.files.length).map(t=>t.agent))
 const available=ids.filter(id=>S.accounts[id]?.ok)
 return [plan.leader||S.run.leader,...available].find(id=>available.includes(id)&&!writers.has(id))||plan.leader||S.run.leader
}
function reviewerChoice(s,p){
 const who=p.reviewer||autoReview(p)
 return `<div class="between reviewerLine"><label class="inline">${L('Son inceleme','Final review')} ${picker(who,'reviewer',L('İnceleyen','Reviewer'))}</label>
 <span class="sub" id="reviewHint"></span></div>`
}
let reviewManual=false
function refreshReviewer(){
 if(!$('reviewer')||!$('contract'))return
 const p=readPlan()
 if(!reviewManual)$('reviewer').value=autoReview(p)
 const self=p.tasks.some(t=>t.agent===$('reviewer').value&&t.files.length)
 $('reviewHint').textContent=self?L('Bu ajan taslağa da katkı sağlıyor.','This reviewer is also assigned edits.'):L('Düzenleme görevi yok.','No editing assignment.')
}
const tokenLine=t=>t?` · ${Number(t.input).toLocaleString(locale())} ↓ ${Number(t.output).toLocaleString(locale())} ↑`:''
function conflictActions(s,p){
 if(!s.conflicts?.length)return ''
 return `<section class="alert stack"><b>${L('Çakışan dosyalar','Conflicting edits')}</b>
 <p>${L('Önceki düzenlemeye bak. Bir göreve dosyayı ekleyerek iki sürümü uzlaştır veya disktekini koru.','Inspect each earlier edit. Assign the file to reconcile it with the current version, or keep the disk version and discard that proposal.')}</p>
 ${s.conflicts.map(n=>`<div class="between">${btn('conflict',esc(n),'sm outline','file',n)}
 ${s.unavailable?.includes(n)?`<span>${L('Yeni içerik kapsam dışında. Görevden çıkar.','New contents are out of scope. Remove from task.')}</span>`:''}
 <label class="check"><input type="checkbox" class="keepDisk" value="${esc(n)}" ${p.keepDisk?.includes(n)?'checked':''}>${L('Disktekini koru','Keep disk version')}</label></div>`).join('')}</section>`
}
function fileActions(s,p){
 if(s.demo)return ''
 const items=p.operations||[]
 return `<details class="fileOps" ${items.length?'open':''}><summary>${L('Dosyayı taşı veya sil','Rename or delete files')}</summary>
 <p class="note">${L('İşlem taslakta hazırlanır. Yalnızca son onayla uygulanır. Düzenlenecekse görevde yeni yolu kullan.','These changes stay in the draft until final approval. Use the new path for any edits.')}</p>
 ${items.map((op,i)=>`<div class="row operation"><input id="opFrom${i}" value="${esc(op.from)}" placeholder="${L('Mevcut dosya yolu','Existing relative path')}" aria-label="${L('Kaynak','Source')} ${i+1}"><select id="opKind${i}"><option value="rename">${L('Taşı','Rename')}</option><option value="delete" ${op.to===null?'selected':''}>${L('Sil','Delete')}</option></select><input id="opTo${i}" value="${esc(op.to)}" ${op.to===null?'disabled':''} placeholder="${L('Yeni dosya yolu','New relative path')}" aria-label="${L('Hedef','Destination')} ${i+1}">${btn('taskDropOp','', 'sm danger','trash',i)}</div>`).join('')}
 ${btn('taskAddOp',L('İşlem ekle','Add file action'),'sm outline','add','',items.length>=20)}</details>`
}
function readOperations(){
 return Array.from(document.querySelectorAll('.operation'),(_,i)=>({from:$('opFrom'+i).value.trim(),to:$('opKind'+i).value==='delete'?null:$('opTo'+i).value.trim()}))
}
function fileLabel(t){
 return t.deleted?L('Silinecek','Delete'):t.added?L('Yeni','New'):L('Düzenlendi','Edited')
}
function revisionDialog(s,fix){
 const review=s.review||s.oldReview
 const failed=s.validation?.ok===false&&s.validation.output
 const initial=fix?L('Son incelemedeki hataları gider. Geçen kontrolleri koru ve seçilen testi yeniden çalıştır.','Resolve the review findings. Preserve working changes and rerun the selected check.'):note
 show('replan',fix?L('Sorunları düzelt','Fix these issues'):L('Planı yenile','Replan'),`<div class="stack">
 <p>${L('Güncel dosyalar yeniden okunur. Uyumlu düzenlemeler korunur. Önceki inceleme bulguları yeni plana eklenir.','Trio reloads current files, keeps compatible edits and includes the previous findings in the new plan.')}</p>
 ${review?.issues.length?`<ul>${review.issues.map(x=>`<li class="wrap">${esc(x)}</li>`).join('')}</ul>`:''}
 <textarea id="revision" rows="4" maxlength="4000" placeholder="${L('Neyi değiştirmek istiyorsun?','What should change?')}">${esc(initial)}</textarea>
 ${failed?`<div class="box localChoice"><b>${L('Başarısız kontrol','Failed check')} · ${esc(s.validation.label)}</b>
 <pre class="wrap">${esc(s.validation.output)}</pre>
 <label class="check"><input type="checkbox" id="shareFailure"><span>${L('Yukarıdaki çıktıyı bu turda koordinatör, görev alan ajanlar ve inceleyenle paylaş.','Share the output above with the leader, assigned workers and reviewer for this round.')}</span></label></div>`:''}
 </div><footer class="row end">${btn('close',L('Vazgeç','Cancel'),'ghost')}${btn('revise',L('Yeni plan iste','Request new plan'),'primary','replan')}</footer>`)
}
const searchHistory=(query='',offset=0)=>send('history',{query,offset})
function historyView(m){
 if(modal!=='archive')return
 archiveState=m
 const title=L('Tüm çalışmalar','All sessions')
 const focused=document.activeElement?.id==='archiveQuery',pos=$('archiveQuery')?.selectionStart
 if(focused&&$('archiveQuery').value!==m.query)return
 show('archive',title,`<input type="search" class="stretch" id="archiveQuery" value="${esc(m.query)}" placeholder="${L('Proje veya ilk mesajı ara','Search by project or first message')}">
 <div class="archiveList">${m.rows.map(s=>`<div class="between">${btn('archiveOpen',`<b class="truncate">${esc(s.prompt)}</b><small>${esc(s.name)} · ${new Date(s.time).toLocaleString(locale())} · ${esc(stateLabels()[s.state])}</small>`,'archiveTitle','',s.id)}${btn('delete',L('Sil','Delete'),'sm danger','trash',s.id)}</div>`).join('')||`<p>${L('Sonuç yok','No results')}</p>`}</div>
 <footer class="between">${btn('archivePage',L('Önceki','Previous'),'outline sm','',m.offset-50,m.offset===0)} <span>${m.total?m.offset+1:0}–${m.offset+m.rows.length} / ${m.total}</span> ${btn('archivePage',L('Sonraki','Next'),'outline sm','',m.offset+50,m.offset+50>=m.total)}</footer>`,true)
 if(focused||!m.query){$('archiveQuery').focus();if(pos!=null)$('archiveQuery').setSelectionRange(pos,pos)}
}
function openHistory(query='',offset=0){
 modal='archive'
 searchHistory(query,offset)
}

