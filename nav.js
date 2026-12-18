customElements.define('sky-nav', class extends HTMLElement {
 connectedCallback(){
  const root=this.attachShadow({mode:'open'})
  const links=['on-my-plate','nutrition','job/33','everything-in-time']
  root.innerHTML=`<style>
  :host{display:block;position:relative;z-index:1}
  nav{display:flex;align-items:center;justify-content:space-between;padding:26px 0;font:15px Arial,sans-serif}
  a{color:inherit;text-decoration:none;white-space:nowrap}
  .brand{display:flex;align-items:center;gap:9px;font-size:28px;font-weight:600;letter-spacing:-1.6px}
  svg{width:32px;height:32px;color:var(--accent,#b04a26)}
  div{display:flex;gap:clamp(18px,3.3vw,68px)}
  div a{padding:9px 0;border-bottom:1px solid transparent}
  a:hover,a[aria-current]{color:var(--accent,#b04a26);border-color:currentColor}
  @media(max-width:700px){nav{align-items:flex-start;flex-direction:column;padding:18px 0 12px;gap:12px}div{gap:0;width:100%;justify-content:space-between;font-size:clamp(11px,3.26vw,15px)}}
  </style><nav aria-label="Main"><a class="brand" href="./" aria-label="Sky home"><svg viewBox="-16 -16 32 32" aria-hidden="true">${Array.from({length:12},(_,i)=>'<path transform="rotate('+i*30+')" stroke="currentColor" stroke-width="3.6" d="M0 0V-16"/>').join('')}</svg>sky</a><div>${links.map(label=>{
   const path=label.replace('/','')+'.html'
   return '<a href="'+path+'" '+(location.pathname.endsWith('/'+path)?'aria-current="page"':'')+'>'+label+'</a>'
  }).join('')}</div></nav>`
 }
})
