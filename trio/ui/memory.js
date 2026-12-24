'use strict'
const noteKinds=['Proje','Karar','Tercih','Kural','Çalışma','Sohbet','Web']
let notebook=null,findNote='',noteFilter='',noteOffset=0
function memoryNav(){
 const m=S.memory
 return btn('memory',L("Proje hafızası","Project memory")+(m?'<span class="count">'+(m.error?'!':m.enabled?m.count:L("Kapalı","Off"))+'</span>':''),'nav','book')
}
function accessNotice(){
 const m=S.memory
 if(!m||m.error||!m.enabled)return ''
 return L(" Sabit ve ilgili proje notları da kullanılır."," Pinned and relevant project notes are included.")+(m.auto?L(" Kısa özetler proje hafızasına eklenir."," Short summaries are saved to project memory."):'')
}
function requestBook(op='list',fields={}){
 const data=op==='list'?S.memory:notebook
 if(!data||S.memory?.root!==data.root)return toast(L("Proje değişti. Hafızayı yeniden aç.","Project changed. Reopen memory."))
 send('memory',{op,root:data.root,rev:data.rev,...fields})
}
function openBook(){
 notebook=null;findNote='';noteFilter='';noteOffset=0
 if(S.memory?.error)return toast(S.memory.error)
 if(!S.memory){
  const body=S.run?L("Bu çalışmada proje hafızası kullanılmıyor. Bir projeyi yönetmek için yeni çalışma açıp klasörünü seç.","This session has no project memory. Start a new session and select a folder to manage notes."):L("Bir proje klasörü seç. Trio bu klasörün notlarını Mac’inde tutar ve sonraki açılışta hatırlar.","Choose a project folder. Trio stores notes on this Mac and remembers your selection.")
  return show('memoryPick',L("Proje hafızası","Project memory"),`<div class="stack"><p>${body}</p><p>${L("Her projenin notları ayrıdır. Genel sohbetler, provalar ve projeyle karşılaştırılmayan web sayfaları hafızaya eklenmez.","Each project is separate. General chats, demos and site-only reviews are excluded.")}</p></div>
   <footer class="between">${btn('close',L("Kapat","Close"),'ghost')}${S.run?btn('memNew',L("Yeni çalışma","New session"),'primary','add','',running()):btn('choose',L("Proje seç","Choose project"),'primary','folder')}</footer>`)
 }
 show('memoryLoad',L("Proje hafızası","Project memory"),L("<p>Notlar açılıyor…</p>","<p>Opening notes…</p>"))
 requestBook()
}
function memoryState(){
 if(modal==='memoryPick'&&S.memory)return openBook()
 if(modal==='memory'&&S.memory?.root===notebook?.root&&notebook?.rev!==S.memory?.rev)requestBook()
}
const kindName=k=>L(k,(['Project','Decision','Preference','Rule','Work','Chat','Web'][noteKinds.indexOf(k)]||k))
const kindOptions=selected=>noteKinds.map(k=>`<option value="${k}" ${selected===k?'selected':''}>${kindName(k)}</option>`).join('')
function showBook(msg){
 if(!modal.startsWith('memory')||msg.data?.root!==S.memory?.root)return
 if(msg.data?.error)return toast(msg.data.error)
 if(msg.op==='list'&&['memoryEdit','memoryConfirm'].includes(modal))return
 const m=notebook=msg.data
 if(['save','clear'].includes(msg.op)){findNote='';noteFilter='';noteOffset=0}
 const setting=(field,text)=>`<label class="check"><input type="checkbox" id="mem-${field}" ${m[field]?'checked':''} ${field==='auto'&&!m.enabled?'disabled':''}>${text}</label>`
 show('memory',L("Proje hafızası","Project memory"),`
 <div class="memoryIntro">
  <div class="between"><div class="inline memoryName">${icon('folder')}<b class="truncate" title="${esc(m.root)}">${esc(m.name)}</b><small>${m.count} ${L("not","notes")}</small></div>
  <div class="inline memoryTools">${setting('enabled',L("Hafızayı kullan","Use memory"))}${setting('auto',L("Otomatik kaydet","Auto-save"))}</div></div>
  <p>${!m.enabled?L("Hafıza kapalı. Notların saklanır. Ajanlar bu notları almaz ve yeni not eklenmez.","Memory is off. Your notes are kept, but agents do not receive them or add new ones."):L("Claude, Codex ve Grok Build bu projede çalışırken sabit ve ilgili notları kullanır. ","Claude, Codex and Grok Build share pinned and relevant notes for this project. ")+(m.auto?L("Trio proje sohbetlerini ve kararları özetler.","Trio summarizes project chats and decisions."):L("Yalnızca sen yeni not ekleyebilirsin.","Only you can add new notes."))}</p>
 </div>
 <div class="memoryBar"><label class="findNote">${icon('search')}<input type="search" id="noteQuery" placeholder="${L("Notlarda ara","Search notes")}" aria-label="${L("Notlarda ara","Search notes")}" value="${esc(findNote)}"></label>
 <select id="noteFilter" aria-label="${L("Notları filtrele","Filter notes")}"><option value="">${L("Tüm notlar","All notes")}</option><option value="pin" ${noteFilter==='pin'?'selected':''}>${L("Sabitlenenler","Pinned")}</option>${kindOptions(noteFilter)}</select>
 ${btn('memAdd',L("Not ekle","Add note"),'primary','add')}</div>
 <div id="memoryRows"></div>
 <footer class="between"><span class="inline sub">${icon('lock')} ${L("Bu Mac’te saklanır · Değişiklikler sonraki istekte geçerli","Saved on this Mac · Changes apply to the next request")}</span>${btn('memClear',L("Hafızayı temizle","Clear memory"),'danger ghost sm','trash','',!m.count)}</footer>`,true)
 modalEl.classList.add('notebook')
 for(const field of ['enabled','auto'])$('mem-'+field).onchange=e=>requestBook('settings',{field,value:e.target.checked})
 $('noteQuery').oninput=e=>{findNote=e.target.value;noteOffset=0;listNotes()}
 $('noteFilter').onchange=e=>{noteFilter=e.target.value;noteOffset=0;listNotes()}
 listNotes()
}
function noteBody(r){
 if(r.manual||language!=='en')return r.text
 if(r.author==='Trio'&&r.kind==='Proje')return r.text.replace(/^(Proje dosyaları · |Sık kullanılan dosya türleri · )/gm,t=>localMessage(t))
 if(r.author==='Trio'&&r.kind==='Çalışma')return r.text.replace(/^[^\n]+?(?= · )/,t=>localMessage(t)).replace(/\nAçık konu · /g,'\nOpen issue · ')
 if(r.author==='Sen'&&r.kind==='Karar')return r.text.replace('\nYanıt • ','\nAnswer • ')
 return r.text
}
function listNotes(){
 const search=findNote.trim().toLocaleLowerCase(locale())
 const rows=notebook.rows.filter(r=>(!noteFilter||(noteFilter==='pin'?r.pinned:r.kind===noteFilter))&&
 (kindName(r.kind)+' '+noteBody(r)+' '+(name[r.author]||r.author)).toLocaleLowerCase(locale()).includes(search))
 rows.sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.at-a.at)
 const priorOffset=noteOffset
 $('memoryRows').innerHTML=rows.length?rows.map(r=>{
  const date=r.at?new Date(r.at).toLocaleString(locale(),{dateStyle:'medium',timeStyle:'short'}):L("İlk açılış","First opened")
  const owner=r.manual?L("Sen","You"):(Object.hasOwn(name,r.author)?name[r.author]:esc(r.author==='Sen'?L('Sen','You'):r.author))+L(" · Otomatik"," · Automatic")
  return `<article class="memoryRow ${r.pinned?'pinned':''}">
   <div class="between"><div class="inline"><span class="kind">${esc(kindName(r.kind))}</span><small>${owner} · ${date}</small></div>
   <div class="inline noteActions">${btn('memPin',r.pinned?L("Sabiti kaldır","Unpin"):L("Sabitle","Pin"),r.pinned?'sm ok':'sm ghost','pin',r.id)}${btn('memEdit',L("Düzenle","Edit"),'sm ghost','edit',r.id)}${btn('memDelete',L("Sil","Delete"),'sm ghost danger','',r.id)}</div></div>
   <div class="wrap noteCopy">${esc(noteBody(r))}</div>
   ${r.available?btn('memOpen',L("Çalışmayı aç ","Open session ")+icon('small'),'sm ghost openSource','',r.session,running()):''}
  </article>`
 }).join(''):`<div class="memoryEmpty">${icon('book')}<h3>${notebook.count?L("Eşleşen not yok","No matching notes"):L("İlk notunu ekle","Add your first note")}</h3><p>${notebook.count?L("Farklı bir sözcük veya kategori dene.","Try another keyword or category."):L("Örneğin, tasarımda hangi renkleri kullanacağınızı veya bir teknik kararı kaydet.","Save a design preference or a technical decision.")}</p></div>`
 $('memoryRows').scrollTop=priorOffset
 $('memoryRows').onscroll=e=>{noteOffset=e.target.scrollTop}
}
function editNote(r={}){
 show('memoryEdit',r.id?L("Notu düzenle","Edit note"):L("Not ekle","Add note"),`<div class="stack">
 <div class="inline memoryName">${icon('folder')}<b class="truncate">${esc(notebook.name)}</b></div>
 <label><span class="label">${L("Kategori","Category")}</span><select class="stretch" id="noteKind">${kindOptions(r.kind||'Proje')}</select></label>
 <label><span class="label">${L("Not","Note")}</span><textarea id="noteText" rows="6" maxlength="1800" placeholder="${L("Örneğin, ödeme ekranında mevcut tasarım sistemini kullan.","For example, use the existing design system for checkout.")}">${esc(r.text?noteBody(r):'')}</textarea></label>
 <label class="check"><input id="notePin" type="checkbox" ${r.pinned?'checked':''}>${L("Sabitle ve hafıza açıkken her proje isteğine ekle","Pin and include in every project request when memory is on")}</label>
 <p>${r.id&&!r.manual?L("Düzenlediğin not kişisel notun olur. Otomatik özetler bu metni değiştiremez. ","Your edits are protected from automatic updates. "):''}${L("Ajanlar bu metni görebilir. Gizli bilgi ekleme.","Agents can see this text. Do not include secrets.")}</p></div>
 <footer class="between">${btn('memBack',L("Vazgeç","Cancel"),'ghost')}${btn('memSave',L("Kaydet","Save"),'primary','check',r.id||'')}</footer>`)
 $('noteText').focus()
}
function memoryAction(a,v){
 if(a==='memory')return openBook()
 if(a==='memNew'){closeModal();return act('new')}
 if(a==='memOpen'){closeModal();return act('open',v)}
 if(a==='memBack'){modal='memoryLoad';return requestBook()}
 if(a==='memAdd')return editNote()
 const row=notebook?.rows.find(x=>x.id===v)
 if(a==='memEdit'&&row)return editNote(row)
 if(a==='memSave')return requestBook('save',{id:v,was:row&&JSON.stringify([row.at,row.kind,row.text,row.pinned]),kind:$('noteKind').value,text:$('noteText').value,pinned:$('notePin').checked})
 if(a==='memPin')return requestBook('pin',{id:v})
 if(a==='memDelete'||a==='memClear'){
  const all=a==='memClear'
  return show('memoryConfirm',all?L("Bu projenin hafızası temizlensin mi?","Clear memory for this project?"):L("Bu not silinsin mi?","Delete this note?"),`<div class="stack">
   <b class="wrap">${esc(notebook.name)}</b>
   ${all?L("<p>Sabitlenenler dahil ","<p>All ")+notebook.count+L(" not kalıcı olarak silinecek. Otomatik kayıt açıksa sonraki çalışmalardan yeni notlar eklenir.</p>"," notes will be permanently deleted, including pinned notes. Future sessions can add new notes if auto-save is on.</p>"):'<p class="wrap">'+esc(row?.text)+'</p>'}
   <p>${L("Sohbet geçmişi ve proje dosyaları korunur. Bu işlem geri alınamaz.","Chat history and project files are kept. This cannot be undone.")}</p></div>
   <footer class="between">${btn('memBack',L("Vazgeç","Cancel"),'ghost')}${btn('memConfirm',all?L("Hafızayı temizle","Clear memory"):L("Notu sil","Delete note"),'outline danger','trash',all?'':v)}</footer>`)
 }
 if(a==='memConfirm')return requestBook(v?'remove':'clear',{id:v})
}
