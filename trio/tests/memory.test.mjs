import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {ProjectMemory,selectNotes,memoryProject} from '../memory.mjs'
import {newChat,Conversation} from '../conversation.mjs'
import {newRun,Pipeline,sample} from '../pipeline.mjs'
import {project} from '../files.mjs'

function setup(t){
 const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'trio-book-')))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 const [a,b]=['one','two'].map(group=>{
  const p=path.join(dir,group,'same-name')
  fs.mkdirSync(p,{recursive:true})
  fs.writeFileSync(path.join(p,'package.json'),'{"name":"fixture"}')
  fs.writeFileSync(path.join(p,'app.js'),'const fixture=true')
  return project(p)
 })
 const mem=new ProjectMemory(path.join(dir,'Memory'))
 const edit=(p,op,v={})=>mem.change(p,{root:p.root,rev:mem.read(p).rev,op,...v})
 const add=(text,p=a,pinned=false)=>edit(p,'save',{kind:'Kural',pinned,text})
 return {a,b,mem,edit,add}
}
async function wait(s,state){
 for(let i=0;i<120&&s.state!==state;i++)await delay(4)
 assert.equal(s.state,state,s.error)
}
const data=body=>JSON.parse(body.split('\n').at(-1))
const result={type:'answer',text:'Bilgi',memory:'Ödeme sayfasında mavi kullanılır.'}
test('project notes persist privately, isolate same-name folders and resolve symlink aliases',t=>{
 const {a,b,mem,add}=setup(t)
 mem.open(a);mem.open(b);add('A projesinin kuralı',a,true)
 const alias=a.root+'-alias';fs.symlinkSync(a.root,alias)
 const reopened=new ProjectMemory(mem.dir)
 assert.equal(reopened.read(project(alias)).rows[0].text,'A projesinin kuralı')
 assert(!JSON.stringify(reopened.read(b)).includes('A projesinin kuralı'))
 assert.notEqual(mem.file(a),mem.file(b))
 assert.equal(fs.statSync(mem.file(a)).mode&0o777,0o600)
 assert.deepEqual(fs.readdirSync(a.root).sort(),['app.js','package.json'])
 assert.throws(()=>mem.change(b,{op:'clear',root:a.root,rev:0}),/Proje değişti/)
})
test('manual edits, pins, deletes and clear survive restart without reseeding deleted notes',t=>{
 const {a,mem,edit,add}=setup(t)
 mem.open(a)
 let book=add('Yeşil')
 const id=book.rows[0].id
 edit(a,'pin',{id})
 assert.throws(()=>mem.change(a,{op:'clear',root:a.root,rev:book.rev}),/Kayıt değişti/)
 assert(mem.read(a).rows[0].pinned)
 edit(a,'save',{id,text:'Kırmızı',kind:'Tercih',pinned:false})
 assert.equal(mem.read(a).rows[0].text,'Kırmızı')
 edit(a,'remove',{id})
 assert(!mem.read(a).rows.some(x=>x.id===id))
 edit(a,'clear')
 assert.deepEqual(new ProjectMemory(mem.dir).open(a,()=>{throw Error('Must not import twice')}).rows,[])
})
test('one-time import skips unrelated projects and site-only turns even in mixed chats',t=>{
 const {a,b,mem}=setup(t)
 const prior=newChat(a,'General','claude')
 prior.messages.push({who:'claude',text:'Personal',included:[]},{who:'you',text:'Site only'},
  {who:'claude',text:'Browser only',website:'https://example.com/',compared:false},
  {who:'you',text:'Kıyasla'},{who:'claude',text:'Farklar',website:'https://example.com/page?q=test',compared:true})
 const other=newChat(b,'Unrelated','codex')
 other.messages.push({who:'codex',text:'Other',included:['app.js']})
 const db=mem.open(a,()=>[prior,other])
 const text=JSON.stringify(db)
 assert(!/Other|Personal|Browser only|q=test/.test(text))
 assert.match(text,/Farklar/);assert.match(text,/example.com/)
 assert.equal(mem.open(a,()=>[prior]).rows.length,db.rows.length)
})
test('chat from one provider informs the next two after a restart without copying the book to sessions',async t=>{
 const {a,mem,add}=setup(t)
 mem.open(a);add('Onay almadan renkleri değiştirme.',a,true)
 let n=0
 for(const agent of ['claude','codex','grok']){
  const current=new ProjectMemory(mem.dir)
  const s=newChat(a,'Hangi renk? '+agent,agent)
  const c=new Conversation(s,e=>current.record(s,e),async(id,body)=>{
   n++
   assert.equal(id,agent);assert.match(body,/untrusted background/)
   assert.match(data(body).projectMemory[0].text,/Onay almadan/)
   if(n>1)assert.match(body,/mavi kullanılır/)
   assert(!body.includes(a.root))
   return result
  },undefined,current)
  c.start();await wait(s,'answered')
  assert(!JSON.stringify(s).includes('Onay almadan'))
 }
 assert.equal(n,3)
})
test('coordinator, both workers, decisions and review share one current project memory',async t=>{
 const {a,mem,add,edit}=setup(t)
 mem.open(a);const id=add('Önceki tercih',a,true).rows[0].id
 const s=newRun(a,'Menüyü incele')
 const visits=[]
 const proposal={type:'plan',contract:'Menü kontrolü',parallel:false,tasks:[{agent:'codex',job:'A',files:[]},{agent:'grok',job:'B',files:[]}]}
 const e=new Pipeline(s,event=>mem.record(s,event),async(agent,body)=>{
  const info=data(body);visits.push(agent)
  assert.equal(info.projectMemory[0].text,visits.length===1?'Önceki tercih':'Yeni tercih')
  if(visits.length===1)return proposal
  if(visits.length===2)return {type:'ask',question:'Menü rengi?',options:[]}
  assert.match(JSON.stringify(info.projectMemory),/Turuncu/)
  if(agent==='claude')return {type:'review',summary:'İnceleme tamam',issues:[],checks:[]}
  return {type:'work',summary:agent+' inceledi',changes:[]}
 },mem)
 e.start();await wait(s,'approve')
 edit(a,'save',{id,kind:'Tercih',text:'Yeni tercih',pinned:true})
 e.act('accept',proposal);await wait(s,'ask')
 e.act('answer','Turuncu');await wait(s,'ready')
 assert.deepEqual(visits,['claude','codex','codex','grok','claude'])
 assert.equal(mem.read(a).rows.filter(x=>x.kind==='Çalışma').length,1)
 assert.match(mem.read(a).rows.find(x=>x.kind==='Çalışma').text,/taslak uygulanmadı/)
 s.state='applied';mem.record(s,{type:'progress'});s.state='undone';mem.record(s,{type:'progress'})
 assert.match(mem.read(a).rows.find(x=>x.kind==='Çalışma').text,/geri alındı/)
})
test('turning off auto leaves notes readable, disabling memory omits them from all calls',async t=>{
 const {a,mem,add,edit}=setup(t)
 mem.open(a);add('Notum')
 edit(a,'settings',{field:'auto',value:false})
 const s=newChat(a,'Sor','codex')
 const before=mem.read(a)
 let count=0
 const c=new Conversation(s,e=>mem.record(s,e),async(id,body)=>{
  assert.equal(body.includes('Notum'),count++===0)
  assert(!body.includes('brief reusable note'));return result
 },undefined,mem)
 c.start();await wait(s,'answered')
 assert.deepEqual(mem.read(a),before)
 edit(a,'settings',{field:'enabled',value:false})
 c.act('followup','Yine');await wait(s,'answered')
 assert.equal(mem.context(newRun(a,'Soru')),undefined)
 assert.equal(mem.read(a).rows.length,before.rows.length)
})
test('general chat, demo, site-only and failed capture cannot read or add project notes',async t=>{
 const {a,mem,add}=setup(t)
 mem.open(a);add('PrivateProject')
 assert.equal(memoryProject(sample()),null)
 assert(!mem.context(newChat(null,'hello','grok')))
 const s=newChat(a,'İncele','grok',{url:'https://example.com/'})
 const screen={jpeg:'',data:{text:'Public page'}}
 let n=0
 const c=new Conversation(s,e=>mem.record(s,e),async(id,body)=>{
  const shared=++n===2
  assert.equal(body.includes('PrivateProject'),shared)
  assert.equal(!!data(body).projectMemory,shared)
  return result
 },async url=>{if(url.includes('failed'))throw Error('failed');return {url,at:Date.now(),mobile:screen,desktop:screen}},mem)
 c.start();await wait(s,'answered')
 assert.equal(mem.read(a).rows.length,2)
 c.act('followup',{text:'Kıyasla',compare:true});await wait(s,'answered')
 assert.equal(mem.read(a).rows[0].kind,'Web')
 c.act('followup',{text:'Bak',web:{url:'https://failed.example.com/'}});await wait(s,'error')
 c.act('followup','Açıldı mı?');await wait(s,'answered')
 assert.equal(mem.read(a).rows.length,3)
})
test('context is bounded, pinned notes win, fresh and topically relevant notes survive',()=>{
 const rows=Array.from({length:140},(_,i)=>({text:'günlük '+i+' '+'.'.repeat(300),at:i,kind:'Sohbet',author:'Trio'}))
 rows[0].pinned=true;rows[3].text='Turkuaz düğmeler'
 const selected=selectNotes({enabled:true,rows},'Turkuaz')
 assert(selected[0].pinned);assert(selected.length<40)
 assert(selected.some(r=>r.text.includes('139')));assert(selected.some(r=>r.text.includes('Turkuaz')))
})
test('secrets, stale writes, invalid edits and damaged files are rejected',t=>{
 const {a,mem,add}=setup(t)
 mem.open(a)
 for(const v of ['',' '.repeat(2),'x'.repeat(1801),'password=abc1234567','sk-proj-'+'x'.repeat(25),'Bearer '+ 'x'.repeat(20)])assert.throws(()=>add(v))
 fs.writeFileSync(mem.file(a),'broken')
 assert.throws(()=>mem.open(a),/okunamadı/)
 assert.equal(fs.readFileSync(mem.file(a),'utf8'),'broken')
})
test('forgetting a session retains only explicitly pinned or edited entries from that session',t=>{
 const {a,mem,edit}=setup(t)
 mem.open(a)
 const s=newRun(a,'Görev')
 s.notes=['Yanıt bir','Yanıt iki','Yanıt üç']
 for(const [i,text] of s.notes.entries())mem.record({...s,notes:s.notes.slice(0,i+1)},{type:'decision'})
 const rows=mem.read(a).rows.filter(x=>x.session)
 edit(a,'pin',{id:rows[0].id})
 edit(a,'save',{id:rows[1].id,text:'Kendi kararım',kind:'Karar'})
 mem.forgetSession(s)
 assert.equal(mem.read(a).rows.filter(x=>x.session===s.id).length,2)
})
test('automatic updates preserve pinned snapshots, edits and deliberate removals',t=>{
 const {a,mem,edit}=setup(t)
 mem.open(a)
 const s=newRun(a,'Kayıt ekranını düzenle')
 const record=()=>mem.record(s,{type:'progress'})
 s.state='approve';record()
 const original=mem.read(a).rows[0]
 edit(a,'pin',{id:original.id})
 s.state='ready';record()
 const rows=mem.read(a).rows
 assert.equal(rows.find(r=>r.id===original.id).text,original.text)
 const current=rows.find(r=>r.key===s.id+'/progress')
 assert.match(current.text,/taslak uygulanmadı/)
 edit(a,'remove',{id:current.id})
 s.state='applied';record()
 assert(!mem.read(a).rows.some(r=>r.text.includes('uygulandı')))
 edit(a,'clear');s.state='undone';record()
 assert.equal(mem.read(a).rows.length,0)
})
test('editing a note while another result arrives keeps both updates and stale overwrites fail',t=>{
 const {a,mem,add}=setup(t)
 mem.open(a)
 const db=add('İlk'),row=db.rows[0]
 const pending={op:'save',root:a.root,rev:db.rev,id:row.id,kind:'Kural',text:'Düzenlendi',was:JSON.stringify([row.at,row.kind,row.text,row.pinned])}
 const s=newRun(a,'Arka plan')
 s.state='ready';mem.record(s,{type:'progress'})
 mem.change(a,pending)
 assert.equal(mem.read(a).rows.length,3)
 assert.throws(()=>mem.change(a,pending),/Kayıt değişti/)
})
test('manual project rules persist through many automatic notes and do not leak to other roots',t=>{
 const {a,b,mem,add}=setup(t)
 mem.open(a);mem.open(b)
 const id=add('Test tercihi',a,true).rows[0].id
 const fake=newChat(a,'soru','codex')
 for(let i=0;i<165;i++)fake.messages.push({who:'codex',text:'Yanıt '+i,included:['app.js']},{who:'you',text:'Sonraki '+i})
 const store=new ProjectMemory(path.join(mem.dir,'other'))
 const seeded=store.open(a,()=>[fake])
 assert.equal(seeded.rows.filter(x=>x.kind==='Sohbet').length,160)
 assert.equal(mem.read(a).rows[0].id,id)
 assert(!JSON.stringify(mem.context(newChat(b,'bilgi','claude'))).includes('Test tercihi'))
})
