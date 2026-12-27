import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {project} from '../files.mjs'
import {newRun,context,request} from '../pipeline.mjs'
import {search,terms} from '../search.mjs'
const fixture=(t,files)=>{
 const d=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'trio-search-')))
 t.after(()=>fs.rmSync(d,{recursive:true,force:true}))
 for(const [n,text] of Object.entries(files)){
  fs.mkdirSync(path.dirname(d+'/'+n),{recursive:true});fs.writeFileSync(d+'/'+n,text)
 }
 return d
}
const filler=Object.fromEntries(Array.from({length:30},(_,i)=>[`a/part${i}.js`,`export const value${i}=${i}\n`]))
const rank=(d,q)=>search(newRun(project(d),q),q).ranked
test('file contents decide the order when names say nothing',t=>{
 const d=fixture(t,{...filler,'z/core.js':'export function applyDiscount(cart){return cart.total*.9}\n','README.md':'# Shop\n'})
 assert.equal(rank(d,'Where is the discount applied?')[0],'z/core.js')
 for(const slot of ['chat','plan'])assert(Object.hasOwn(context(newRun(project(d),'Where is the discount applied?'),slot).files,'z/core.js'))
 // A name still counts when the text has no match.
 assert.equal(rank(d,'part17 dosyasını açıkla')[0],'a/part17.js')
 fs.writeFileSync(d+'/z/core.test.js','discount discount part3 part3\n')
 assert.equal(rank(d,'How is the discount used in part3.js?')[0],'a/part3.js')
})
test('Turkish questions match suffixes, dotted letters and English identifiers',t=>{
 const d=fixture(t,{...filler,'z/one.js':'const t="Sipariş özeti ve İade koşulları"\n','z/two.js':'export const checkPayment=()=>true\n','z/three.js':'const kullaniciListesi=[]\n'})
 assert.equal(rank(d,'IADE KOŞULU nerede yazıyor?')[0],'z/one.js')
 assert.equal(rank(d,'Ödemeyi hangi dosya kontrol ediyor?')[0],'z/two.js')
 assert.equal(rank(d,'Kullanıcıların listesi')[0],'z/three.js')
 assert.deepEqual(terms('Bu nasıl ve neden?'),[])
})
test('ranking never sends, stores or follows protected files',t=>{
 const d=fixture(t,{...filler,'z/conf.js':'const password = "verylongpassword"; // discount discount\n'})
 const outside=fixture(t,{'x.js':'discount discount discount'})
 fs.symlinkSync(outside+'/x.js',d+'/linked.js')
 const p=project(d);p.files.push('linked.js')
 const s=newRun(p,'Find the discount')
 const found=search(s,s.prompt)
 assert.deepEqual(s.base,{});assert(!found.matched.includes('linked.js'))
 const ctx=context(s,'plan')
 assert(!Object.hasOwn(ctx.files,'z/conf.js'));assert(ctx.skipped.includes('z/conf.js'))
 assert(!request(s,'plan',ctx).includes('verylongpassword'))
})
test('large files are offered for reading and automatic files share a limit',t=>{
 const pad=n=>'// line of filler text\n'.repeat(Math.ceil(n/23))
 const d=fixture(t,{...filler,'z/huge.js':'discount '+pad(70000),...Object.fromEntries(Array.from({length:7},(_,i)=>[`y/m${i}.js`,'const discount=1\n'+pad(20000)]))})
 const s=newRun(project(d),'Find the discount'),ctx=context(s,'plan')
 assert(ctx.large.includes('z/huge.js'));assert(!ctx.skipped.includes('z/huge.js'))
 assert(Object.values(ctx.files).reduce((a,x)=>a+x.length,0)<=80000)
 s.reads.plan=['z/huge.js']
 assert(Object.hasOwn(context(s,'plan').files,'z/huge.js'))
})
test('drafts are searched and an exhausted budget falls back to name order',t=>{
 const d=fixture(t,{...filler,'z/core.js':'old\n','discount.js':'export {}\n'})
 const s=newRun(project(d),'loyalty bonus');s.base['z/core.js']='old\n';s.draft['z/core.js']='const loyaltyBonus=1\n'
 assert.equal(search(s,s.prompt).ranked[0],'z/core.js')
 const q=newRun(project(d),'discount'),r=search(q,'discount',{bytes:0,ms:0})
 assert.equal(r.ranked[0],'discount.js');assert.equal(r.ranked.length,project(d).files.length)
})
