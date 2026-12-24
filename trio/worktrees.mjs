// Only Trio writes to these temporary checkouts. Providers still operate on supplied text.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {changed,demand,diff,install,snapshot} from './files.mjs'

function git(root,...args){
 try{
  return execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null','-c','core.fsmonitor=false','-c','submodule.recurse=false','-c','protocol.allow=never','-C',root,...args],
   {stdio:'pipe',encoding:'utf8',timeout:60000,maxBuffer:8e6,env:{PATH:'/usr/bin:/bin',HOME:os.homedir(),GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_TERMINAL_PROMPT:'0',GIT_NO_LAZY_FETCH:'1',GIT_LFS_SKIP_SMUDGE:'1'}}).trim()
 }catch{throw Error('Git çalışma ağacı işlemi başarısız. Depoyu ve mevcut HEAD kaydını kontrol et.')}
}
const temp=()=>fs.realpathSync(os.tmpdir())
export function baseCommit(p){
 demand(p.repo&&fs.realpathSync(p.root)===p.root&&git(p.root,'rev-parse','--show-toplevel')===p.root,'Git deposunun kök klasörünü seç.')
 demand(!git(p.root,'config','--local','--list','--name-only').split('\n').some(k=>/^filter\..+\.(?:smudge|clean|process)$/i.test(k)),'Bu depo özel Git filtreleri kullanıyor. Standart taslağı seç.')
 demand(!git(p.root,'status','--porcelain','--untracked-files=all'),'Çalışma ağacı için temiz bir Git deposu gerekli. Standart taslağı da seçebilirsin.')
 return git(p.root,'rev-parse','--verify','HEAD^{commit}')
}
function release(root,folder){
 const parent=path.dirname(folder)
 demand(path.basename(folder)==='tree'&&path.dirname(parent)===temp()&&/^trio-git-[a-zA-Z0-9]{6}$/.test(path.basename(parent))&&fs.realpathSync(parent)===parent,'Çalışma ağacı yolu doğrulanamadı.')
 if(fs.existsSync(folder)){
  demand(fs.realpathSync(folder)===folder&&!git(folder,'status','--porcelain','--ignored','--untracked-files=all'),'Çalışma ağacı değişti. Kopya korundu.')
  git(root,'worktree','remove',folder)
 }
 try{fs.rmdirSync(parent)}catch{}
}
export function cleanInterrupted(s){
 if(!s?.trees)return
 for(const [k,folder] of Object.entries(s.trees)){
  try{
   if(fs.existsSync(folder))release(s.project.root,folder)
   delete s.trees[k]
  }catch{s.treeWarning=folder}
 }
}
export function taskTree(s,slot,signal){
 const root=s.project.root
 demand(s.gitBase&&baseCommit(s.project)===s.gitBase,'Git HEAD değişti. Yeni bir plan başlat.')
 const parent=fs.mkdtempSync(path.join(temp(),'trio-git-')),folder=path.join(parent,'tree')
 try{git(root,'worktree','add','--quiet','--detach',folder,s.gitBase)}
 catch(e){try{fs.rmdirSync(parent)}catch{};throw e}
 const key=path.basename(parent)
 s.trees??={};s.trees[key]=folder
 let closed=false
 const close=()=>{
  if(closed)return
  closed=true;signal.removeEventListener('abort',close)
  try{release(root,folder);delete s.trees[key]}catch{s.treeWarning=folder}
 }
 signal.addEventListener('abort',close,{once:true})
 const copy={...s,project:{...s.project,root:folder},base:{},draft:{...s.draft}}
 // Verify the pre-planning snapshots against the commit, including files previously absent.
 try{
  for(const n of new Set([...Object.keys(copy.draft),...s.plan.tasks[slot].files])){
   const orig=snapshot(copy,n)
   if(Object.hasOwn(s.base,n))demand(s.base[n]===orig,'Plan sonrası kaynak değişti • '+n)
  }
 }catch(e){close();throw e}
 function collect(updates){
  const patches=[]
  const overlay={...copy,conflicts:{},draft:{...copy.draft,...updates}}
  for(const n of Object.keys(updates)){
   if(Object.hasOwn(s.base,n))demand(copy.base[n]===s.base[n],'Plan sonrası kaynak değişti • '+n)
  }
  // Materialize the entire validated task draft, read it back and save individual diffs.
  if(Object.keys(updates).length){
   const materialize=changed(overlay).length>0
   if(materialize)install(overlay)
   try{
    const check={project:{...copy.project,files:[...copy.project.files,...Object.keys(updates)]},base:{}}
    for(const n of Object.keys(updates)){
     const after=snapshot(check,n),before=Object.hasOwn(copy.draft,n)?copy.draft[n]:copy.base[n]
     demand(after===updates[n],'Çalışma ağacında doğrulama başarısız • '+n)
     if(after!==before)patches.push({name:n,patch:diff({base:{[n]:before},draft:{[n]:after}},n)})
    }
   }finally{if(materialize)install(overlay,true)}
  }
  for(const n of Object.keys(updates))s.base[n]=copy.base[n]
  return patches
 }
 return {copy,collect,close}
}
