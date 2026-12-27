customElements.define('sky-nav', class extends HTMLElement {
 connectedCallback(){
  const root=this.attachShadow({mode:'open'})
  const links=['on-my-plate','routine','health','job','everything-in-time']
  root.innerHTML=`<style>
  :host{display:block;position:relative;z-index:20}
  nav{display:flex;align-items:center;gap:clamp(16px,2.5vw,46px);padding:26px 0;font:15px Arial,sans-serif}
  a{color:inherit;text-decoration:none;white-space:nowrap}
  .brand{display:flex;align-items:center;gap:9px;font-size:28px;font-weight:600;letter-spacing:-1.6px}
  svg{width:32px;height:32px;color:var(--accent,#b04a26)}
  nav div{margin-left:auto;display:flex;gap:clamp(18px,3.3vw,68px)}
  div a{padding:9px 0;border-bottom:1px solid transparent}
  a:hover,a[aria-current]{color:var(--accent,#b04a26);border-color:currentColor}
  #hamburger,#install{display:none}
  @media(max-width:840px){
   nav{padding:14px 0;gap:8px}
   #hamburger{display:grid;place-items:center;margin-left:auto;width:44px;height:44px;border:0;background:none;color:inherit;cursor:pointer}
   #hamburger svg{width:24px;height:24px;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;color:inherit}
   #hamburger[aria-expanded=true] path{d:path("M5 5L19 19M19 5L5 19")}
   #links{display:none;position:absolute;top:calc(100% - 6px);right:0;min-width:min(224px,85vw);padding:10px;gap:2px;background:var(--paper,#202020);border:1px solid #8885;border-radius:20px;box-shadow:0 14px 38px #0003}
   #hamburger[aria-expanded=true]+#links{display:grid}
   #install:not([hidden]){display:block;background:none;color:var(--accent,#d1ff66);border:0;text-align:left;font:inherit;padding:14px;cursor:pointer}
   #links a{padding:14px;border:0;border-radius:12px;font-size:16px}
   #links a:is([aria-current],:hover){background:#8882}
  }
  #cloud{position:relative;width:42px;height:42px;padding:8px;border:1px solid #8887;border-radius:50%;color:inherit;background:none;cursor:pointer}
  #cloud svg{display:block;width:100%;height:100%;color:inherit;fill:none;stroke:currentColor;stroke-width:1.7}
  #cloud:hover{color:var(--accent,#b04a26)}
  #cloud[data-mark]:after{content:"";position:absolute;width:8px;height:8px;right:0;top:0;background:#ffad48;border-radius:50%}
  #cloud[data-mark=ok]:after{background:var(--accent,#46704e)}

  dialog{box-sizing:border-box;color:#fafaf4;background:#242424;border:1px solid #444;border-radius:24px;width:min(425px,94vw);padding:24px;font:16px Arial,sans-serif;overflow-wrap:anywhere}
  dialog::backdrop{background:#0009}
  h2{margin:4px 0 22px;letter-spacing:-.04em}
  output,p{font-size:14px;color:#ccc;line-height:1.5}
  dialog button,input{font:inherit;color:inherit;padding:11px 14px;border:1px solid #666;border-radius:28px;background:none;cursor:pointer}
  input{display:block;box-sizing:border-box;width:100%;margin:6px 0 16px;border-radius:10px;cursor:text}
  dialog button:hover{border-color:white}
  dialog button:disabled{opacity:.6}
  .close{float:right;font-size:22px;padding:4px 11px}
  .primary{background:#d1ff66;color:#161616;border-color:transparent}
  .row{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
  </style><nav aria-label="Main"><a class="brand" href="./" aria-label="Sky home"><svg viewBox="-16 -16 32 32" aria-hidden="true">${Array.from({length:12},(_,i)=>'<path transform="rotate('+i*30+')" stroke="currentColor" stroke-width="3.6" d="M0 0V-16"/>').join('')}</svg>sky</a><button id="hamburger" aria-label="Page menu" aria-expanded="false" aria-controls="links"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5H21M3 12H21M3 19H21"/></svg></button><div id="links">${links.map(label=>{
   const path=label+'.html'
   return '<a href="'+path+'" '+(location.pathname.endsWith('/'+path)||label==='health'&&location.pathname.endsWith('/nutrition.html')?'aria-current="page"':'')+'>'+label+'</a>'
  }).join('')}<button id="install" type="button" hidden>Install Sky</button></div><button id="cloud" aria-label="Sync and account" title="Sync and account"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 19H6A5 5 0 0 1 5 9.1a7 7 0 0 1 13.4-.7A5.4 5.4 0 0 1 18 19H7Z"/></svg></button></nav>
  <dialog aria-label="Sync and account"><button class="close" aria-label="Close">×</button><h2>Sync and account</h2><output aria-live="polite"></output><p></p><div class="row" id="actions"></div><div class="row" id="backup"></div></dialog>`
  const toggle=root.querySelector('#hamburger')
  const expanded=()=>toggle.getAttribute('aria-expanded')==='true'
  const close=()=>toggle.setAttribute('aria-expanded','false')
  toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(!expanded()))
  root.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&expanded()){close();toggle.focus()}
  })
  this.events?.abort()
  this.events=new AbortController()
  const opts={signal:this.events.signal}
  const install=root.querySelector('#install')
  window.addEventListener('beforeinstallprompt',event=>{
   if(!matchMedia('(max-width:840px)').matches)return
   event.preventDefault()
   install.hidden=false
   install.onclick=()=>{
    install.hidden=true
    event.prompt()
    install.onclick=null
   }
  },opts)
  window.addEventListener('appinstalled',()=>{install.hidden=true;install.onclick=null},opts)
  const dismiss=e=>{if(expanded()&&!e.composedPath().includes(toggle)&&!e.composedPath().includes(root.querySelector('#links')))close()}
  document.addEventListener('pointerdown',dismiss,opts)
  document.addEventListener('focusin',dismiss,opts)
  root.querySelector('#links').addEventListener('click',close)
  matchMedia('(max-width:840px)').addEventListener('change',close,opts)
  window.addEventListener('pageshow',close,opts)
  root.querySelector('.close').onclick=()=>root.querySelector('dialog').close()
 }
 disconnectedCallback(){this.events?.abort()}
})

if('serviceWorker' in navigator){
 navigator.serviceWorker.register('/sky-sw.js').catch(error=>console.warn('Sky worker unavailable',error))
}
