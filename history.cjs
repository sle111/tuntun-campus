'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawnSync}=require('node:child_process')
function git(dir,...args){
 const r=spawnSync('git',['-c','safe.directory='+dir.replaceAll('\\','/'),'-C',dir,'--no-pager',...args],{stdio:'inherit',windowsHide:true})
 if(r.error||r.status!==0)throw Error('请确认本机已安装 Git，且已完整解压交付包。')
}
const dir=fs.existsSync(path.join(__dirname,'edition.json'))?path.dirname(__dirname):__dirname
let tmp
try{
 let base=dir
 if(!fs.existsSync(path.join(dir,'.git'))){
  const bundle=path.join(dir,'源码仓库.bundle')
  if(!fs.existsSync(bundle))throw Error('此工作目录不含版本库，请使用正式提交目录或已解压的 ZIP。')
  tmp=fs.mkdtempSync(path.join(os.tmpdir(),'tunt-history-'))
  git(tmp,'clone','--quiet','--no-checkout',bundle,'repo')
  base=path.join(tmp,'repo')
 }
 git(base,'log','--oneline','--decorate','-12')
}catch(e){console.error(e.message);process.exitCode=1}
finally{if(tmp)fs.rmSync(tmp,{recursive:true,force:true})}
