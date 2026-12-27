import {peek} from './files.mjs'

// Local relevance ranking. File text is only counted here. Anything that is sent
// to a model is read again through current(), which applies the secret filter.
const letters={ı:'i',İ:'i',ş:'s',Ş:'s',ğ:'g',Ğ:'g',ü:'u',Ü:'u',ö:'o',Ö:'o',ç:'c',Ç:'c'}
export const fold=t=>t.replace(/[ıİşŞğĞüÜöÖçÇ]/g,c=>letters[c]).toLowerCase()
const common=new Set(`the and for are was were that this with from into how what when where which who why does did can could should would will you your our its not have has had about there their then than them make please
 bir ve ile icin bu su o ne nasil neden nicin nerede nereye nereden hangi hangisi kim kac mi mu var yok olan olarak gibi daha cok en ama veya ya da de ki ise bunu buna bunun sen ben biz siz onu ona her sey seyi lutfen calisiyor yapiyor oluyor ediyor`.split(/\s+/))
// Turkish questions about code whose identifiers are in English.
const english={giris:'login',oturum:'session',kullanici:'user',sifre:'password',parola:'password',odeme:'payment',sepet:'cart',siparis:'order',urun:'product',fiyat:'price',fatura:'invoice',
 ara:'search',arama:'search',filtre:'filter',liste:'list',ayar:'setting',dosya:'file',klasor:'folder',proje:'project',gorev:'task',mesaj:'message',bildirim:'notification',hata:'error',uyari:'warning',
 dugme:'button',buton:'button',sayfa:'page',ekran:'screen',menu:'menu',tema:'theme',renk:'color',resim:'image',gorsel:'image',yukle:'upload',indir:'download',kaydet:'save',sil:'delete',guncelle:'update',
 ekle:'add',duzenle:'edit',veritabani:'database',sunucu:'server',istek:'request',yanit:'response',cevap:'response',baglanti:'connection',limit:'limit',sinir:'limit',butce:'budget',harcama:'spend',
 anahtar:'key',gizli:'secret',izin:'permission',yetki:'permission',dil:'language',ceviri:'translation',tarih:'date',takvim:'calendar',gecmis:'history',hafiza:'memory',bellek:'memory',onbellek:'cache',
 ses:'audio',yazi:'text',metin:'text',soru:'question',tablo:'table',sema:'schema',birlestir:'merge',benzer:'similar',kopya:'duplicate',kayit:'record',gunluk:'log',adres:'address',engel:'block',
 olustur:'create',baslat:'start',durdur:'stop',gonder:'send',oku:'read',yaz:'write',degistir:'change',karsilastir:'compare',kontrol:'check',dogrula:'validate',hesapla:'calculate',kural:'rule',boyut:'size',
 test:'test',surum:'version',model:'model',ajan:'agent',inceleme:'review',onay:'approve',komut:'command',bayrak:'flag'}
// Turkish and English both inflect at the end, so longer words match by prefix.
const stem=w=>w.length<6||/\d/.test(w)?w:w.slice(0,Math.max(5,Math.ceil(w.length*.6)))
const ending=/(?:[dt][ae]ki|[dt][ae]n|l[ae]ri?|n[iu]n)$/
const root=w=>w.replace(ending,'').length>=4?w.replace(ending,''):w
const translate=w=>{
 for(let n=w.length;n>=Math.min(w.length,4);n--)if(Object.hasOwn(english,w.slice(0,n)))return english[w.slice(0,n)]
}
export function terms(text){
 const found=new Set()
 for(const w of fold(text.replace(/([\p{Ll}\d])(\p{Lu})/gu,'$1 $2')).split(/[^\p{L}\d]+/u)){
  if(w.length<3||common.has(w))continue
  found.add(stem(root(w)))
  const other=translate(w)
  if(other)found.add(stem(other))
  if(found.size>=60)break
 }
 return [...found]
}
const letter=/[\p{L}\d]/u
// Count at word starts, including the humps of camelCase names.
function hits(raw,low,term){
 let n=0
 for(let at=low.indexOf(term);at>=0&&n<40;at=low.indexOf(term,at+term.length)){
  const before=raw[at-1]
  if(!before||!letter.test(before)||/\p{Lu}/u.test(raw[at])&&/[\p{Ll}\d]/u.test(before))n++
 }
 return n
}
const manifest=/(^|\/)(readme\.md|package\.json|cargo.toml|pyproject.toml|composer.json|pubspec.yaml|go.mod|main\.[a-z]+|app\.[a-z]+)$/i
const prose=/\.(?:mdx?|txt|rst)$|(?:^|\/)(?:README|LICENSE)$/i
const tests=/(?:^|\/)(?:tests?|__tests__|specs?)\/|[._-](?:test|spec)\.[a-z]+$/i
export const budget={bytes:48e6,ms:1500}
// Returns every path in order, the paths whose text or name matched, and the matches that are not prose.
export function search(s,text,limits=budget){
 const words=terms(text)
 const names=[...new Set([...s.project.files,...Object.keys(s.draft)])]
 const rows=names.map(p=>{
  const name=words.map(w=>hits(p,fold(p),w)?1:0)
  return {p,name,body:null,size:0,start:name.reduce((a,b)=>a+b,0)*20+(manifest.test(p)?7:0)-p.split('/').length/10}
 }).sort((a,b)=>b.start-a.start)
 let bytes=0
 const until=Date.now()+limits.ms
 // Likely names come first, so a huge project degrades to name order.
 if(words.length)for(const r of rows){
  if(bytes>=limits.bytes||Date.now()>until)break
  const raw=Object.hasOwn(s.draft,r.p)?s.draft[r.p]:Object.hasOwn(s.base,r.p)?s.base[r.p]:peek(s.project.root,r.p)
  if(typeof raw!=='string'||!raw)continue
  bytes+=raw.length;r.size=raw.length
  const low=fold(raw)
  r.body=words.map(w=>hits(raw,low,w))
 }
 const read=rows.filter(r=>r.body),mean=read.reduce((a,r)=>a+r.size,0)/(read.length||1)||1
 const weight=words.map((_,i)=>{
  const n=rows.filter(r=>r.name[i]||r.body?.[i]).length
  return Math.log(1+(rows.length-n+.5)/(n+.5))
 })
 const aboutTests=words.includes('test'),aboutDocs=/readme|doküman|dokuman|belge|kılavuz|\bdocs?\b|documentation/i.test(text)
 const asked=new Set((fold(text).match(/[\p{L}\d_][\p{L}\d_.-]*\.[\p{L}\d]+/gu)||[]))
 for(const r of rows){
  let score=0
  words.forEach((_,i)=>{
   const n=r.body?.[i]||0
   score+=weight[i]*(n*2.2/(n+1.2*(.25+.75*r.size/mean))+(r.name[i]?2:0))
  })
  if(!aboutTests&&tests.test(r.p)||!aboutDocs&&prose.test(r.p))score*=.5
  // A file mentioned by its full name always leads.
  if(asked.has(fold(r.p.split('/').at(-1))))score+=1000
  r.score=score
 }
 rows.sort((a,b)=>b.score-a.score||b.start-a.start)
 return {ranked:rows.map(r=>r.p),matched:rows.filter(r=>r.score>0).map(r=>r.p),code:rows.filter(r=>r.score>0&&!prose.test(r.p)).map(r=>r.p)}
}
