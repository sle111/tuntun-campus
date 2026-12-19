;(()=>{
 const key='tunt.appearance.v2',html=document.documentElement,media=matchMedia('(prefers-color-scheme: dark)')
 let pref='auto'
 try{pref=localStorage.getItem(key)||'auto'}catch{}
 function paint(){
  if(!['dark','light','auto'].includes(pref))pref='auto'
  const dark=pref==='dark'||pref==='auto'&&media.matches
  html.dataset.theme=dark?'dark':'light'
  html.style.colorScheme=html.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#13221f':'#fffcf6')
  document.querySelectorAll('[data-mode]').forEach(el=>{el.value=pref})
 }
 window.paintAppearance=paint
 document.addEventListener('change',e=>{
  if(!e.target.matches('select[data-mode]'))return
  pref=e.target.value
  try{localStorage.setItem(key,pref)}catch{}
  paint()
 })
 addEventListener('storage',e=>{if(e.key===key){pref=e.newValue;paint()}})
 media.addEventListener('change',paint)
 document.addEventListener('DOMContentLoaded',paint)
 paint()
})()
