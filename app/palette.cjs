'use strict'
// Preserve the daytime artwork. Only CSS paint properties get semantic night tokens.
const aliases={paper:'surface',mint:'soft',pale:'soft',line:'edge',l:'edge','ax-edge':'edge','ax-soft':'soft',g:'accent',jade:'accent',sea:'accent','ax-green':'accent',gold:'gold',sub:'muted',m:'muted','ax-sub':'muted'}
function ink(value,prop){
 let parts
 if(value==='white')parts=[255,255,255]
 else if(value==='black')parts=[0,0,0]
 else if(value.startsWith('#')){
  let raw=value.slice(1)
  if(raw.length<5)raw=Array.from(raw,c=>c+c).join('')
  parts=raw.match(/../g).map(x=>parseInt(x,16))
  if(parts.length>3)parts[3]/=255
 }else parts=value.match(/[\d.]+/g)?.map(Number)
 if(!parts||parts.length<3)return value
 const [r,g,b,alpha=1]=parts
 if(alpha<0.38)return value
 const light=(r*3+g*6+b)/10
 const warm=r>g+22,red=warm&&r>b+15&&b>g-30,green=g>r+17&&g>b
 const isBG=prop.startsWith('background')||prop==='--paper'||prop==='--pale'
 let key=aliases[prop.slice(2)]
 if(!prop.startsWith('--')||!key){
  if(prop.startsWith('border')||prop.includes('outline'))key=light>165?'edge':'accent'
  else if(isBG){
   key=light>249?'surface':light>231?'panel':light>175?'soft':green?'action':warm?'rust':'deep'
   if(light>175&&warm)key=red?'rose':'honey'
   if(light>175&&g>r+10)key='soft'
  }else key=light>=200?'bright':green?'accent':warm?red?'coral':'gold':light>=93?'muted':'ink'
 }
 return 'var(--night-'+key+', '+value+')'
}
function palette(css){
 return css.replace(/mix-blend-mode:\s*multiply/g,"mix-blend-mode:var(--night-blend,multiply)").replace(/([-\w]+)\s*:\s*([^;{}]+)/g,(all,prop,v)=>{
  if(!/^(?:background(?:-color|-image)?|(?:border(?:-(?:top|bottom|left|right))?|outline)(?:-color)?|color|fill|stroke|caret-color|--[\w-]+)$/.test(prop))return all
  if(/url\(|data:/.test(v))return all
  if(prop.startsWith('background'))v=v.replace(/var\(--(sea|g|jade|ax-green|deep|dark)\)/g,'var(--night-action, var(--$1))')
  return prop+':'+v.replace(/#[0-9a-fA-F]{3,8}\b|\bwhite\b|\bblack\b|rgba?\([\d.,\s]+\)/g,c=>ink(c,prop))
 })
}
module.exports={palette}
