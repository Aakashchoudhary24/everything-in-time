import {validateCDS,renderCDS} from './cds.js'
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function portalURL(value){
  const raw=value.trim();
  if(!raw || /[\s\\]/.test(raw))return '';
  try{
    const u=new URL(/^[a-z][\w+.-]*:/i.test(raw)?raw:'https://'+raw);
    return ['https:','http:'].includes(u.protocol)&&u.hostname.includes('.')&&!u.username&&!u.password?u.href:'';
  }catch{return ''}
}
function parseFeed(data){
  if(!Array.isArray(data.jobs)||!/^\d{4}-\d\d-\d\d$/.test(data.updated))throw Error();
  const seen=new Set(),jobs=[];
  for(const j of data.jobs){
    if(!j||typeof j.url!=='string'||!j.url.startsWith('https://')||!portalURL(j.url)||
      !['company','role','type','pay','added','unit','match','gap'].every(k=>typeof j[k]==='string')||
      !Number.isFinite(j.fit)||j.fit<0||j.fit>10||!Number.isFinite(j.amount))continue;
    const key=j.url.split(/[?#]/)[0];
    if(!seen.has(key)){seen.add(key);jobs.push(j)}
  }
  if(data.jobs.length&&!jobs.length)throw Error();
  return {updated:data.updated,jobs};
}
const $=id=>document.getElementById(id)
const store=window.jobStore
const uid=()=>crypto.randomUUID()
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})
const tabs=['govt-2027','cds','companies','discover']
const filters=Object.fromEntries(tabs.map(t=>[t,{query:''}]))
const feeds={cds:{file:'cds.json'},'govt-2027':{file:'government.json'},discover:{file:'openings.json'}}
const companies=()=>store.all().filter(c=>c.kind==='company')
const statuses=()=>store.all().filter(c=>c.kind==='status')
const link=(url,text)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(portalURL(url))+'">'+esc(text)+' ↗</a>'
const button=(action,label,index='')=>'<button data-action="'+action+'" data-i="'+index+'">'+esc(label)+'</button>'
const matches=(q,...fields)=>fields.join(' ').toLowerCase().includes(q.trim().toLowerCase())
let tab,toastTimer
function msg(text){
 $('toast').textContent=text
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',3400)
}
function validGovernmentRow(j){
 return j&&['org','role','source','group','stage','details','window','status'].every(k=>typeof j[k]==='string')&&
  j.source.startsWith('https://')&&portalURL(j.source)
}
function validate(type,data){
 if(type==='cds')return validateCDS(data)
 if(type==='discover')return parseFeed(data)
 if(!/^\d{4}-\d\d-\d\d$/.test(data.updated)||!Array.isArray(data.plan)||!data.plan.length||
 !data.plan.every(validGovernmentRow))throw Error()
 const open=(Array.isArray(data.open)?data.open:[]).filter(j=>validGovernmentRow(j)&&
  typeof j.apply==='string'&&j.apply.startsWith('https://')&&portalURL(j.apply)&&
  /^\d{4}-\d\d-\d\d$/.test(j.opens)&&Number.isFinite(Date.parse(j.closes)))
 return {updated:data.updated,plan:data.plan,open}
}
function refreshView(){
 if(tab==='discover')refresh('govt-2027')
 refresh(tab)
}
async function refresh(type){
 const f=feeds[type]
 if(!f||f.busy)return
 const key='sky-feed-'+type
 f.busy=true;f.warning=''
 try{if(!f.data)f.data=validate(type,JSON.parse(localStorage.getItem(key)))}catch{}
 const paint=()=>{if(type===tab||tab==='discover'&&type==='govt-2027')renderRows()}
 paint()
 try{
  const r=await fetch('./data/'+f.file,{cache:'no-store',signal:AbortSignal.timeout(9000),credentials:'omit'})
  if(!r.ok)throw Error()
  const data=validate(type,await r.json())
  if(!f.data||data.updated>=f.data.updated){
   f.data=data
   try{localStorage.setItem(key,JSON.stringify(data))}catch{}
  }else f.warning='Showing newer saved data.'
 }catch{f.warning=f.data?'Showing saved data. Refresh unavailable.':'Could not load this feed. Try Refresh.'}
 f.busy=false;paint()
}
function menu(key,items,label){
 return '<select aria-label="'+label+'" data-filter="'+key+'">'+items.map((x,i)=>'<option value="'+esc(i?x:'')+'" '+(filters[tab][key]===x?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select>'
}
function show(){
 tab=tabs.find(t=>location.hash==='#'+t)||tabs[0]
 for(const a of $('sections').children){
  if(a.hash==='#'+tab)a.setAttribute('aria-current','page')
  else a.removeAttribute('aria-current')
 }
 if(tab==='cds'){renderRows();refreshView();return}
 const gov=tab==='govt-2027'
 $('view').innerHTML=tab==='companies'?directory():`
 <div class="row spread"><p>${gov?'Government recruitment · January–December 2027':'Government recruitment and remote roles open to India'}</p><button id="refresh">Refresh</button></div>
 ${gov?`<details><summary>Eligibility and quarterly checklist</summary>
 <p class="hint">Some exams have application deadlines in 2026. Final-year entry may be provisional. For degree cutoffs, check when your result must be declared. Watchlist dates are unconfirmed. Check each official notice.</p>
 <div class="quarters"><div><strong>Jan – Mar</strong>Check UPSC deadlines, transcripts and GATE registration.</div><div><strong>Apr – Jun</strong>Track final-year windows and confirm your expected result date.</div><div><strong>Jul – Sep</strong>Check graduate cutoffs against your result date. Keep provisional proof ready.</div><div><strong>Oct – Dec</strong>Review pending results and early deadlines for 2028 exams.</div></div></details>`:''}
 <div class="filters"><input type="search" id="query" aria-label="Search" placeholder="${gov?'Search exams, roles or skills':'Organisation, exam, role or skill'}" value="${esc(filters[tab].query)}"><div id="menus" style="display:contents"></div></div>
 <p id="info" role="status"></p><div id="rows"></div>`
 $('query').oninput=e=>{filters[tab].query=e.target.value;renderRows()}
 if(tab==='companies'){
  $('companyForm').onsubmit=submitCompany
  $('companyForm').oninput=e=>e.target.setCustomValidity('')
 }else $('refresh').onclick=()=>refreshView()
 renderRows();refreshView()
}
// A single recruitment PDF may cover several independently tracked streams.
const governmentKey=j=>[j.org,j.role].map(v=>v.trim().toLowerCase()).join('|')
const governmentMark=j=>'government:'+governmentKey(j)
let displayedGov=[]
function governmentListings(data){
 if(!data)return []
 const now=Date.now(),seen=new Set(),result=[]
 function add(j,active){
  const key=governmentKey(j)
  if(seen.has(key))return
  seen.add(key)
  if(active&&Date.parse(j.closes)<=now)return
  result.push({j,active})
 }
 for(const j of [...data.open].sort((a,b)=>Date.parse(a.closes)-Date.parse(b.closes))){
  if(j.opens<=today())add(j,true)
 }
 // Keep streams from the same recruitment together in feed order.
 const orgOrder=[...new Set(data.plan.filter(j=>j.status==='Notice issued').map(j=>j.org))]
 for(const j of [...data.plan].sort((a,b)=>orgOrder.indexOf(a.org)-orgOrder.indexOf(b.org))){
  if(j.status!=='Notice issued'||/\b(closed|deadline passed|expired|cancelled|withdrawn)\b/i.test(j.window))continue
  if(j.closes&&Date.parse(j.closes)<=now)continue
  add(j,false)
 }
 return result
}
function renderRows(){
 if(tab==='cds')return renderCDS($('view'),feeds.cds,()=>refresh('cds'),esc,today())
 if(tab==='companies')return renderCompanies()
 const f=feeds[tab],o=filters[tab],gov=tab==='govt-2027'
 const publicFeed=feeds['govt-2027']
 $('refresh').disabled=!!(f.busy||(!gov&&publicFeed.busy))
 const rows=f.data?.plan||f.data?.jobs||[]
 const options=(key,label)=>menu(key,[label,...new Set(rows.map(j=>j[key]))],label)
 $('menus').innerHTML=gov?options('group','All fields')+options('stage','All stages')+options('status','All sources'):
 menu('type',['All types','Government','Private','Full-time','Internship','Contract'],'Job type')+
 (o.type==='Government'?menu('govState',['All stages','Accepting applications','Notice issued'],'Recruitment status'):menu('order',['Best fit','Recently added','Date posted','Highest pay'],'Sort private roles'))+
 menu('visibility',['Available','Applied','Dismissed'],'Visibility')
 const saved=companies(),marks=statuses()
 let list=rows.map((j,i)=>{
  const url=portalURL(gov?j.source:j.url)
  const marked=marks.find(s=>s.url===url)
  return {j,i,group:marked?.status||'Open',saved:saved.some(c=>c.url===url&&(!gov||c.notes?.startsWith(j.role)))}
 })
 if(gov){
  list=list.filter(({j})=>['group','stage','status'].every(k=>!o[k]||o[k]===j[k])&&matches(o.query,j.role,j.org,j.details,j.group,j.window,j.pay,j.payNote))
  $('rows').innerHTML=[...new Set(list.map(x=>x.j.group))].map(group=>'<h2>'+esc(group)+'</h2><div class="list">'+list.filter(x=>x.j.group===group).map(govCard).join('')+'</div>').join('')
 }else{
  list=list.filter(({j,group})=>group===(o.visibility||'Open')&&(!j.expires||j.expires>=today()||group==='Applied')&&(!o.type||o.type==='Private'||j.type===o.type)&&matches(o.query,j.company,j.role,j.match,j.gap))
  list.sort(({j:a},{j:b})=>o.order==='Highest pay'?a.unit.localeCompare(b.unit)||b.amount-a.amount:
   o.order==='Date posted'?String(b.posted||'').localeCompare(a.posted||''):
   (!o.order?b.fit-a.fit:0)||b.added.localeCompare(a.added))
  displayedGov=governmentListings(publicFeed.data)
  const govt=displayedGov.map(({j,active},i)=>({
   j,active,i:'g'+i,group:marks.find(m=>m.url===governmentMark(j))?.status||'Open',
   saved:saved.some(c=>c.url===portalURL(j.source)&&c.notes?.startsWith(j.role))
  })).filter(({j,group,active})=>(!o.type||o.type==='Government')&&
   (o.type!=='Government'||!o.govState||(active?'Accepting applications':'Notice issued')===o.govState)&&group===(o.visibility||'Open')&&
   matches(o.query,'Government',j.org,j.role,j.group,j.details,j.stage,j.window,j.status,j.pay,j.payNote))
  const section=(heading,items,card)=>items.length?'<h2>'+heading+' · '+items.length+'</h2><div class="list">'+items.map(card).join('')+'</div>':''
  $('rows').innerHTML=section('Government · Applications open',govt.filter(x=>x.active),govCard)+
    section('Government · Recruitment notices',govt.filter(x=>!x.active),govCard)+
    section('Private · Remote',list,roleCard)
  const updates=(feed,name)=>[feed.data&&name+' '+feed.data.updated,feed.warning&&name+': '+feed.warning]
  $('info').textContent=[(list.length+govt.length)+' matching',...updates(publicFeed,'Govt'),...updates(f,'Private'),
    $('refresh').disabled&&'Refreshing…',!o.type&&'Sort applies to private roles',o.order==='Highest pay'&&o.type!=='Government'&&'Pay sorted by currency and period'].filter(Boolean).join(' · ')
  if(!list.length&&!govt.length&&!$('refresh').disabled)$('rows').innerHTML='<div class="empty">No matches in this view. <a href="#govt-2027">See the full government calendar</a></div>'
  return
 }
 $('info').textContent=[f.data&&list.length+' matching · Updated '+f.data.updated,f.busy?'Refreshing…':f.warning,o.order==='Highest pay'?'Sorted within each currency and pay period':''].filter(Boolean).join(' · ')
 if(!list.length&&f.data)$('rows').innerHTML='<div class="empty">No matches in this view.</div>'
}
function govCard({j,i,saved,active,group}){
 const discover=tab==='discover'
 const actions=!discover?'':group==='Dismissed'?button('restore','Restore',i):
  group==='Applied'?button('restore','Undo applied',i):(active?button('apply','Mark applied',i):'')+button('hide','Dismiss',i)
 return `<article><div><h3>${esc(j.org)}</h3>${esc(j.role)}<small>${esc(j.stage)}</small></div>
 <div><strong>${esc(j.window)}</strong><small class="${j.status==='Watchlist'?'':'caution'}">${esc(active?'Applications open':j.status)}</small></div>
 <div><span class="score">${esc(j.pay||'Pay pending')}</span>${j.payNote?`<p class="hint">${esc(j.payNote)}</p>`:''}<p>${esc(j.details)}</p></div><div class="actions">${link(j.source,j.status==='Watchlist'?'Official portal':j.status==='UPSC calendar'?'Calendar':'Notice')}
 ${active?link(j.apply,'Apply'):''}${saved?'<small>Saved in Companies</small>':button('save','Save to Companies',i)}${actions}</div></article>`
}
function roleCard({j,i,group,saved}){
 return `<article><div><h3>${esc(j.company)}</h3>${esc(j.role)}<small>${j.added===today()?'NEW · ':''}${j.posted?'Posted '+esc(j.posted):'Added '+esc(j.added)}</small></div>
 <div><strong>${esc(j.pay)}</strong><small>${esc(j.type)}</small>${j.expires?'<small class="caution">Expires '+esc(j.expires)+'</small>':''}</div>
 <div><span class="score">${j.fit}/10 fit</span><p>${esc(j.match)}</p><small class="caution">${esc(j.gap)}</small></div>
 <div class="actions">${link(j.url,'View role')}${group==='Dismissed'?button('restore','Restore',i):
 (saved?'<small>Saved in Companies</small>':button('save','Save company',i))+
 (group==='Applied'?button('restore','Undo applied',i):button('apply','Mark applied',i)+button('hide','Dismiss',i))}</div></article>`
}
function directory(){
 return `<div class="row spread"><input type="search" id="query" placeholder="Search companies or notes" aria-label="Search companies" value="${esc(filters.companies.query)}">
 <div class="row"><button data-action="import">Import backup</button><button data-action="device" hidden>Import device entries</button><button class="primary" data-action="add">＋ Add company</button></div></div>
 <h2 id="companyCount"></h2><div id="rows"></div>
    <dialog id="companyDialog" aria-labelledby="editorTitle"><form id="companyForm">
      <h2 id="editorTitle">Add company</h2>
      <label>Company name<input name="employer" required maxlength="150" placeholder="e.g. Stripe" autofocus></label>
      <label>Career portal<input name="portal" required inputmode="url" placeholder="stripe.com/jobs" autocapitalize="off" spellcheck="false"></label>
      <label>Revisit on (optional)<input name="revisit" type="date"></label>
      <label>Prep notes (optional)<textarea name="notes" placeholder="Role, last attempt, or what to practise next"></textarea></label>
      <div class="row"><button type="button" data-action="cancel">Cancel</button><button class="primary">Save company</button></div>
    </form></dialog>`;
}
function renderCompanies(){
 const q=filters.companies.query
 const list=companies().filter(c=>matches(q,c.name,c.notes,c.url)).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.name.localeCompare(b.name))
 $('companyCount').textContent='Saved companies ('+list.length+')'
 document.querySelector('[data-action=device]').hidden=!store.guest().length
 $('rows').innerHTML=list.map(c=>`<article class="entry">
 <span class="mono">${esc(Array.from(c.name)[0].toUpperCase())}</span>
 <div><div class="row"><h3>${esc(c.name)}</h3>${c.date?'<span class="tag '+(c.date<=today()?'due">Due':'">Revisit')+' · '+esc(c.date)+'</span>':''}</div>
 ${link(c.url,'Careers')} <small>${esc(new URL(c.url).hostname)}</small><p>${esc(c.notes)}</p>
 ${(c.logs||[]).map(l=>'<small>Applied · '+esc(l.role)+' · '+esc(l.date)+'</small>').join('')}</div>
 <div class="row quick">${button('track','Log application',c.id)}${button('edit','Edit',c.id)}${button('delete','Delete',c.id)}</div>
 </article>`).join('')||'<div class="empty">'+(q?'No matching companies.':'Save a portal here, import your old dashboard backup, or save a listing from Govt 2027 or Discover.')+'</div>'
}
function editCompany(c){
 const form=$('companyForm'),fields=form.elements
 form.dataset.id=c?.id||''
 $('editorTitle').textContent=c?'Edit company':'Add company'
 fields.employer.value=c?.name||'';fields.portal.value=c?.url||''
 fields.revisit.value=c?.date||'';fields.notes.value=c?.notes||''
 fields.employer.setCustomValidity('');fields.portal.setCustomValidity('')
 $('companyDialog').showModal()
}
function submitCompany(e){
 e.preventDefault()
 const {employer,portal,revisit,notes}=e.target.elements,id=e.target.dataset.id
 const name=employer.value.trim(),url=portalURL(portal.value)
 if(!name)employer.setCustomValidity('Enter a company name.')
 if(!url)portal.setCustomValidity('Enter a valid career portal URL.')
 else if(companies().some(c=>c.id!==id&&c.url===url&&c.name.toLowerCase()===name.toLowerCase()&&c.notes===notes.value.trim()))portal.setCustomValidity('Already saved.')
 if(!e.target.reportValidity())return
 const existing=companies().find(c=>c.id===id)
 if(id&&!existing)return msg('Company removed on another device.')
 filters.companies.query=$('query').value=''
 store.save([{...existing,id:id||uid(),kind:'company',name,url,date:revisit.value,notes:notes.value.trim()}])
 $('companyDialog').close()
}
function mark(url,status){
 const old=statuses().find(x=>x.url===url)
 return {id:old?.id||uid(),kind:'status',url,status,at:today()}
}
function mergeEntries(entries){
 const all=store.all(),changes=[]
 for(const item of entries){
  if(all.some(x=>x.kind===item.kind&&x.url===item.url&&(x.kind==='status'||x.name===item.name&&x.notes===item.notes)))continue
  const entry={...item,id:uid()}
  all.push(entry);changes.push(entry)
 }
 if(!changes.length)return msg('No new entries to import.')
 if(confirm('Import '+changes.length+' companies and listing updates in total? Existing entries will stay intact.')){
  store.save(changes);msg('Imported '+changes.length+' entries.')
 }
}
$('backupFile').onchange=async e=>{
 try{
  const data=JSON.parse(await e.target.files[0].text())
  if(!Array.isArray(data.companies))throw Error()
  const entries=data.companies.map(c=>{
   const url=portalURL(c.url),name=c.name.trim()
   if(!url||!name)throw Error()
   return {kind:'company',name,url,notes:String(c.notes||''),date:String(c.date||'')}
  })
  for(const job of data.jobs||[]){
   if(job.source&&portalURL(job.source))entries.push(mark(portalURL(job.source),'Applied'))
  }
  for(const raw of data.dismissed||[])if(portalURL(raw))entries.push(mark(portalURL(raw),'Dismissed'))
  mergeEntries(entries)
 }catch{msg('Choose a JSON backup exported from the previous dashboard.')}
 finally{e.target.value=''}
}
$('view').onchange=e=>{
 if(e.target.dataset.filter){
  filters[tab][e.target.dataset.filter]=e.target.value
  renderRows()
 }
}
$('view').onclick=e=>{
 const b=e.target.closest('button[data-action]')
 if(!b)return
 const {action,i}=b.dataset
 if(tab==='companies'){
  const c=companies().find(x=>x.id===i)
  if(action==='add'||action==='edit')editCompany(c)
  if(action==='cancel')$('companyDialog').close()
  if(action==='import')$('backupFile').click()
  if(action==='device')mergeEntries(store.guest())
  if(action==='delete'&&confirm('Remove '+c.name+' and its notes and application log?'))store.save([{id:c.id,deleted:true}])
  if(action==='track'){
   const role=prompt('Role applied for at '+c.name,c.notes.split(' · ')[0]||'')?.trim()
   if(role){
    const changes=[{...c,logs:[...c.logs||[],{role,date:today()}]}]
    const j=feeds.discover.data?.jobs.find(j=>portalURL(j.url)===c.url&&j.role===role)
    if(j)changes.push(mark(c.url,'Applied'))
    store.save(changes)
   }
  }
  return
 }
 const publicRow=tab==='discover'&&i.startsWith('g')
 const gov=tab==='govt-2027'||publicRow
 const j=publicRow?displayedGov[Number(i.slice(1))]?.j:(gov?feeds[tab].data.plan:feeds[tab].data.jobs)[i]
 if(!j)return
 const url=portalURL(gov?j.source:j.url)
 if(action==='save'){
  store.save([{kind:'company',id:uid(),name:gov?j.org:j.company,url,date:'',notes:j.role+' · '+(gov?[j.window,j.pay,j.payNote].filter(Boolean).join(' · '):j.pay)}])
  msg('Saved to Companies.')
 }else{
  const status={apply:'Applied',hide:'Dismissed',restore:'Open'}[action]
  store.save([mark(publicRow?governmentMark(j):url,status)])
  msg('Moved to '+status+'.')
 }
}
window.addEventListener('jobdata',renderRows)
window.addEventListener('hashchange',show)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshView()})
setInterval(()=>{if(!document.hidden)refreshView()},1800000)
show()
