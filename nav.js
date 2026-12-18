customElements.define('sky-nav', class extends HTMLElement {
 connectedCallback(){
  const root=this.attachShadow({mode:'open'})
  const links=['on-my-plate','nutrition','job/33','everything-in-time']
  root.innerHTML=`<style>
  :host{display:block;position:relative;z-index:1}
  nav{display:flex;align-items:center;gap:clamp(16px,2.5vw,46px);padding:26px 0;font:15px Arial,sans-serif}
  a{color:inherit;text-decoration:none;white-space:nowrap}
  .brand{display:flex;align-items:center;gap:9px;font-size:28px;font-weight:600;letter-spacing:-1.6px}
  svg{width:32px;height:32px;color:var(--accent,#b04a26)}
  nav div{margin-left:auto;display:flex;gap:clamp(18px,3.3vw,68px)}
  div a{padding:9px 0;border-bottom:1px solid transparent}
  a:hover,a[aria-current]{color:var(--accent,#b04a26);border-color:currentColor}
  @media(max-width:700px){nav{align-items:flex-start;flex-direction:column;padding:18px 0 12px;gap:12px}nav div{gap:0;width:100%;justify-content:space-between;font-size:clamp(11px,3.26vw,15px)}}
  #cloud{position:relative;width:42px;height:42px;padding:8px;border:1px solid #8887;border-radius:50%;color:inherit;background:none;cursor:pointer}
  #cloud svg{display:block;width:100%;height:100%;color:inherit;fill:none;stroke:currentColor;stroke-width:1.7}
  #cloud:hover{color:var(--accent,#b04a26)}
  #cloud[data-mark]:after{content:"";position:absolute;width:8px;height:8px;right:0;top:0;background:#ffad48;border-radius:50%}
  #cloud[data-mark=ok]:after{background:var(--accent,#46704e)}
  @media(max-width:700px){#cloud{position:absolute;right:0;top:13px}}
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
  </style><nav aria-label="Main"><a class="brand" href="./" aria-label="Sky home"><svg viewBox="-16 -16 32 32" aria-hidden="true">${Array.from({length:12},(_,i)=>'<path transform="rotate('+i*30+')" stroke="currentColor" stroke-width="3.6" d="M0 0V-16"/>').join('')}</svg>sky</a><div>${links.map(label=>{
   const path=label.replace('/','')+'.html'
   return '<a href="'+path+'" '+(location.pathname.endsWith('/'+path)?'aria-current="page"':'')+'>'+label+'</a>'
  }).join('')}</div><button id="cloud" aria-label="Sync and account" title="Sync and account"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 19H6A5 5 0 0 1 5 9.1a7 7 0 0 1 13.4-.7A5.4 5.4 0 0 1 18 19H7Z"/></svg></button></nav>
  <dialog aria-label="Sync and account"><button class="close" aria-label="Close">×</button><h2>Sync and account</h2><output aria-live="polite"></output><p></p><div class="row" id="actions"></div><div class="row" id="backup"></div></dialog>`
  root.querySelector('.close').onclick=()=>root.querySelector('dialog').close()
 }
})
