const $=s=>document.querySelector(s)
const today=()=>key(new Date())
const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const date=d=>new Date(d+'T12:00:00')
const uid=()=>crypto.randomUUID()
const authKey='sb-'+new URL(projectURL).hostname.split('.')[0]+'-auth-token'
const owner=()=>JSON.parse(localStorage.getItem(authKey)||'null')?.user?.id
const user=owner(), storage='plate-v1-'+(user||'guest')
const read=k=>JSON.parse(localStorage.getItem(k)||'{}')
let records=read(storage),selected=today(),filter=0,client,busy=false,editing
const palette=['#fef752','#9d6bce','#bcef4b','#b32580','#ffffff']
const items=()=>Object.values(records).map(r=>r.item).filter(t=>!t.deleted&&t.scope!=="job"&&t.scope!=="food")
const tasks=()=>items().filter(t=>t.date).sort((a,b)=>(a.start||'99').localeCompare(b.start||'99')||a.created-b.created)
const categories=()=>[...new Set(['Personal','Work','Fitness','Study',...items().map(t=>t.cat)])]
function make(tag,parent,text,cls){
 const el=document.createElement(tag)
 if(text!==undefined)el.textContent=text
 if(cls)el.className=cls
 parent.append(el)
 return el
}
function btn(parent,text,action,cls){
 const b=make('button',parent,text,cls)
 b.type='button';b.onclick=action;return b
}
function persist(){
 try{localStorage.setItem(storage,JSON.stringify(records))}
 catch{alert('Device storage is full. Changes may not persist.')}
}
function save(...changes){
 for(const item of changes)records[item.id]={item,pending:true}
 persist();render();sync()
}
function status(msg){window.taskStatus(msg)}
async function sync(){
 if(!user||!client||busy||owner()!==user)return
 busy=true
 try{
  do{
   const updates=Object.values(records).filter(r=>r.pending)
   if(updates.length){
    const {error}=await client.from('plate_items').upsert(updates.map(({item})=>({id:item.id,owner_id:user,item})))
    if(error)throw error
    updates.forEach(r=>r.pending=false);persist()
   }
   for(let i=0;;i+=500){
    const {data,error}=await client.from('plate_items').select('id,item').eq('owner_id',user).order('id').range(i,i+499)
    if(error)throw error
    for(const {id,item} of data)if(!records[id]?.pending)records[id]={item}
    if(data.length<500)break
   }
   persist();render()
  }while(Object.values(records).some(r=>r.pending))
  status('Tasks, jobs and food synced')
 }catch{status('Tasks, jobs and food saved locally · Sync paused')}
 finally{busy=false}
}
function selectDay(value){
 if(!value)return
 selected=value;filter=0;render()
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let railDay,railToday
function renderDates(day){
 const rail=$('#days')
 if(railDay===day&&railToday===today())return
 const previous=railDay,midnight=railToday!==today()
 railDay=day;railToday=today()
 const buttons=Array.from(rail.children)
 let target=buttons.findIndex(b=>b.dataset.day===day)
 const rebuild=target<12||target>buttons.length-32||midnight
 if(rebuild){
  rail.replaceChildren()
  for(let i=-60;i<=60;i++){
   const d=date(day);d.setDate(d.getDate()+i)
   const v=key(d)
   const b=btn(rail,v===railToday?'Today':String(d.getDate()),()=>selectDay(v))
   b.dataset.day=v
   b.title=d.toDateString();b.ariaLabel=b.title
  }
  target=60
 }
 Array.from(rail.children).forEach((b,i)=>{
  b.classList.toggle('selected',i===target)
  b.setAttribute('aria-pressed',String(i===target))
  b.tabIndex=i===target?0:-1
 })
 const active=rail.children[target]
 rail.scrollTo({left:active.offsetLeft,behavior:rebuild||!previous||reduced.matches?'instant':'smooth'})
}
// Job records share the account's existing per-item sync queue.
const jobItems=source=>Object.values(source).map(r=>r.item).filter(t=>t.scope==='job'&&!t.deleted)
window.jobStore={
 all:()=>jobItems(records),
 guest:()=>user?jobItems(read('plate-v1-guest')):[],
 save:changes=>save(...changes.map(item=>({...item,scope:'job'})))
}
export const foodStore={
 signedIn:!!user,
 list:()=>Object.values(records).map(r=>r.item).filter(t=>t.scope==='food'&&!t.deleted),
 save:item=>save({...item,scope:'food'})
}
function render(){
 if($('#food-log')){window.dispatchEvent(new Event('fooddata'));return}
 if($('#sections')){window.dispatchEvent(new Event('jobdata'));return}
 const day=$('#day')?selected:today(),list=tasks().filter(t=>t.date===day)
 const count=list.filter(t=>t.done).length,percent=list.length?100*count/list.length:0
 if(!$('#day')){
  if(!$('#progress'))return
  $('#progress').textContent=list.length?count+' of '+list.length+' tasks done':'On my plate'
  $('#ring').style.setProperty('--done',percent+'%')
  return
 }
 $('#day').value=day
 $('#count').textContent=count+' / '+list.length+' done'
 $('#meter div').style.width=percent+'%'
 renderDates(day)
 Array.from($('#tabs').children).forEach((b,i)=>{
  b.classList.toggle('selected',filter===i)
  b.onclick=()=>{filter=i;render()}
 })
 const cards=$('#cards');cards.replaceChildren()
 for(const t of list.filter(t=>!filter||t.done===(filter===2))){
  const card=make('article',cards,undefined,t.done?'done':'')
  const shade=palette[categories().indexOf(t.cat)%palette.length]
  card.style.background=shade
  if(shade==='#b32580')card.classList.add('berry')
  if(t.subs.length>2||t.title.length>50||t.subs.some(s=>s.title.length>40))card.classList.add('long')
  const row=make('div',card,undefined,'line')
  const toggle=btn(row,t.done?'✓':'',()=>save({...t,done:!t.done,subs:t.subs.map(s=>({...s,done:!t.done}))}),'check')
  toggle.ariaLabel=(t.done?'Reopen ':'Complete ')+t.title
  make('span',row,t.cat)
  if(t.start||t.end){
   card.classList.add('timed')
   const times=make('div',card,undefined,'times')
   for(const value of [t.start,t.end].filter(Boolean)){
    const time=make('time',times,value.slice(0,2))
    time.dateTime=value;time.ariaLabel=value
    make('small',time,value.slice(3))
   }
  }
  btn(row,'↗',()=>edit(t),'edit').ariaLabel='Edit '+t.title
  make('h2',card,t.title)
  if(t.subs.length)make('small',card,t.subs.filter(s=>s.done).length+' / '+t.subs.length+' subtasks')
  t.subs.forEach((s,i)=>{
   const l=make('label',card),box=make('input',l)
   box.type='checkbox';box.checked=s.done;make('span',l,s.title)
   box.onchange=()=>{
    const subs=t.subs.map((a,j)=>j===i?{...a,done:box.checked}:a)
    save({...t,subs,done:subs.every(a=>a.done)})
   }
  })
 }
 if(!cards.children.length){
  if(filter)make('p',cards,filter===1?'No active tasks.':'No completed tasks.')
  else btn(cards,'＋ ADD A TASK',()=>edit()).id='empty'
 }
}
function addSub(s={title:'',done:false}){
 const row=make('div',$('#subs'),undefined,'line')
 const check=make('input',row);check.type='checkbox';check.checked=s.done;check.ariaLabel='Subtask complete'
 const text=make('input',row);text.value=s.title;text.placeholder='Subtask';text.maxLength=150
 btn(row,'×',()=>row.remove()).ariaLabel='Remove subtask'
 if(!s.title)text.focus()
}
function edit(t){
 editing=t
 $('#editor h2').textContent=t?'Edit task':'New task'
 $('#delete').hidden=!t
 $('#title').value=t?.title||''
 $('#when').value=t?.date||selected
 for(const k of ['start','end'])$('#'+k).value=t?.[k]||''
 const cat=$('#category')
 cat.replaceChildren(...categories().map(c=>new Option(c,c)),new Option('＋ New category',''))
 cat.value=t?.cat||'Personal'
 $('#custom').value='';cat.onchange()
 $('#subs').replaceChildren();t?.subs.forEach(addSub)
 $('#editor').showModal()
}
function setup(){
 const rail=$('#days')
 rail.onkeydown=e=>{
  if(!['ArrowRight','ArrowLeft','Home'].includes(e.key))return
  e.preventDefault()
  const d=date(selected)
  d.setDate(d.getDate()+(e.key==='ArrowRight'?1:-1))
  selectDay(e.key==='Home'?today():key(d))
  rail.querySelector('.selected').focus({preventScroll:true})
 }
 rail.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!e.deltaY)return
  if(e.deltaY<0?rail.scrollLeft<=0:rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-1)return
  e.preventDefault()
  rail.scrollBy({left:Math.sign(e.deltaY)*Math.max(70,Math.abs(e.deltaY)),behavior:reduced.matches?'instant':'smooth'})
 },{passive:false})

 $('#new').onclick=()=>edit()
 $('#day').onchange=e=>selectDay(e.target.value)
 $('#plus').onclick=()=>addSub()
 document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
 $('#delete').onclick=()=>{
  if(confirm('Delete this task and its subtasks?')){
   save({id:editing.id,deleted:true});$('#editor').close()
  }
 }
 $('#category').onchange=()=>{
  $('#custom').hidden=!!$('#category').value
  if(!$('#custom').hidden)$('#custom').focus()
 }
 $('#editor form').onsubmit=e=>{
  e.preventDefault()
  const title=$('#title').value.trim(),cat=$('#category').value||$('#custom').value.trim()
  if(!title||!cat)return alert('Enter a task and category.')
  const start=$('#start').value,end=$('#end').value
  if(start&&end&&start>=end)return alert('End time must be after start time.')
  const subs=Array.from($('#subs').children,row=>({title:row.children[1].value.trim(),done:row.children[0].checked})).filter(s=>s.title)
  const done=subs.length?subs.every(s=>s.done):editing?.done||false
  selected=$('#when').value;filter=0
  const task={id:editing?.id||uid(),created:editing?.created||Date.now(),title,date:selected,start,end,cat,done,subs}
  if(!categories().includes(cat))save({id:uid(),cat},task)
  else save(task)
  $('#editor').close()
 }
 $('#history').onclick=()=>{
  const box=$('#past div');box.replaceChildren()
  const dates=[...new Set(tasks().map(t=>t.date).filter(v=>v<=today()).concat(today()))].sort().reverse()
  dates.forEach(v=>{
   const list=tasks().filter(t=>t.date===v)
   const b=btn(box,v===today()?'Today':date(v).toDateString(),()=>{selectDay(v);$('#past').close()},'line')
   make('span',b,list.filter(t=>t.done).length+' / '+list.length+' done')
  })
  $('#past').showModal()
 }
 if(user){
  const local=Object.values(read('plate-v1-guest')).map(r=>r.item).filter(t=>!t.deleted&&t.scope!=="job"&&t.scope!=="food"&&!records[t.id])
  if(local.some(t=>t.date))btn($('main'),'Import device tasks',e=>{
   if(confirm('Copy local tasks and categories to your signed-in account?')){
    save(...local.filter(t=>!records[t.id]));e.target.remove()
   }
  })
 }
}
if($('#day'))setup()
render()
let last=today()
setInterval(()=>{
 if(today()!==last){
  if(selected===last)selected=today()
  last=today();render()
 }
},10000)
window.addEventListener('storage',e=>{
 if(owner()!==user)return location.reload()
 if(e.key===storage){records=read(storage);render()}
})
window.addEventListener('pageshow',()=>{if(owner()!==user)location.reload()})

window.syncTasks=async()=>{
 const session=await connectSky()
 if(!session||session.user.id!==user){location.reload();return}
 client=window.skyClient()
 await sync()
}
if(user&&($('#day')||$('#progress')||$('#sections')||$('#food-log'))){
 status('Connecting…')
 window.syncTasks().catch(()=>status('Tasks, jobs and food saved locally · Sync paused'))
 window.addEventListener('online',sync)
 window.addEventListener('focus',sync)
 setInterval(()=>{if(!document.hidden)sync()},30000)
}
