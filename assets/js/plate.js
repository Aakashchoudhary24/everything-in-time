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
const items=()=>Object.values(records).map(r=>r.item).filter(t=>!t.deleted&&t.scope!=="job"&&t.scope!=="food"&&t.scope!=="nutrition"&&t.scope!=="training"&&t.scope!=="routine")
const tasks=()=>items().filter(t=>t.date).sort((a,b)=>(a.start||'99').localeCompare(b.start||'99')||a.created-b.created)
const areas=new Map([
 ['Career','#9d6bce'],['Health','#bcef4b'],['Learning','#b32580'],
 ['Finance','#8fd6c6'],['Relationships','#ffacbb'],['Personal','#fef752'],
 ['Leisure','#9ecbff'],['Creation','#ffae72']
])
const aliases=new Map([['work','Career'],['job prep','Career'],['job','Career'],['study','Learning'],['fitness','Health']])
for(const name of areas.keys())aliases.set(name.toLowerCase(),name)
function areaOf(t){
 const name=t?.cat?.trim()||''
 return aliases.get(name.toLowerCase())??name
}
const categories=()=>[...new Set([...areas.keys(),...items().map(areaOf).filter(Boolean)])]
function parseTags(text){
 return [...new Set(text.split(/[,#\n]/).map(s=>s.trim().toLowerCase()).filter(Boolean))]
}

// Keep the board read-only here. Task snapshots preserve names even if a goal is removed.
let boardNames=new Map(),loadedRevision
function cachedBoard(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('everythingintime',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('board')
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   const db=req.result
   const read=db.transaction('board').objectStore('board').get(user?'account:'+user:'goals')
   db.close()
   read.onsuccess=()=>resolve(read.result)
   read.onerror=()=>reject(read.error)
  }
 })
}
function showBoard(cards){
 boardNames=new Map((cards||[]).filter(g=>g.id&&g.title).map(g=>[g.id,g.title]))
 if($('#editor').open)goalOptions($('#goal').value)
 render()
}
async function loadBoard(){
 const local=await cachedBoard().catch(()=>null)
 if(local?.dirty)loadedRevision=undefined
 if(owner()!==user)return
 if(!user||local?.dirty||loadedRevision===undefined)showBoard(user?local?.goals:local)
 if(!user||local?.dirty)return
 try{
  const session=await connectSky()
  if(session?.user.id!==user)return
  const table=window.skyClient().from('eit_boards')
  const {data,error}=await table.select('revision').eq('owner_id',user).maybeSingle()
  if(error||!data||data.revision===loadedRevision)return
  if(data.revision===local?.version){
   loadedRevision=data.revision
   showBoard(local.goals)
   return
  }
  const result=await window.skyClient().from('eit_boards').select('cards').eq('owner_id',user).maybeSingle()
  if(!result.error&&result.data&&owner()===user){
   loadedRevision=data.revision
   showBoard(result.data.cards)
  }
 }catch{ /* Offline users can still link cached goals. */ }
}
function goalOptions(value){
 const select=$('#goal')
 const names=new Map(boardNames)
 for(const t of [editing,...tasks()]){
  if(t?.goalId&&!names.has(t.goalId))names.set(t.goalId,t.goalTitle)
 }
 select.replaceChildren(new Option('No goal',''))
 for(const [id,title] of names)select.add(new Option(title,id))
 select.add(new Option('＋ Name a goal for tasks','new'))
 select.value=value||''
 $('#goal-name').hidden=select.value!=='new'
}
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
  status('Tasks, routine, jobs and health synced')
 }catch{status('Tasks, routine, jobs and health saved locally · Sync paused')}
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
let trainingUpload
export const trainingStore={
 signedIn:!!user,
 list:()=>Object.values(records).map(r=>r.item).filter(t=>t.scope==='training'&&!t.deleted),
 save(item,draft=false){
  const copy=structuredClone({...item,scope:'training'})
  if(!draft)return save(copy)
  records[item.id]={item:copy,pending:true}
  persist()
  clearTimeout(trainingUpload)
  trainingUpload=setTimeout(sync,800)
 }
}
export const foodStore={
 signedIn:!!user,
 stats:()=>Object.values(records).map(r=>r.item).filter(t=>t.scope==='nutrition'&&!t.deleted),
 checkin:item=>save({...item,scope:'nutrition',kind:'checkin'}),
 list:()=>Object.values(records).map(r=>r.item).filter(t=>t.scope==='food'&&!t.deleted),
 save:item=>save({...item,scope:'food'})
}
export const routineStore={
 list:()=>Object.values(records).map(r=>r.item).filter(t=>t.scope==='routine'&&!t.deleted),
 save:item=>save({...item,scope:'routine'})
}
function render(){
 if($('#routine')){window.dispatchEvent(new Event('routinedata'));return}
 if($('#training')){window.dispatchEvent(new Event('trainingdata'));return}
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
  const area=areaOf(t)
  const shade=areas.get(area)||'#ffffff'
  card.style.background=shade
  if(shade==='#b32580')card.classList.add('berry')
  if(t.subs.length>2||t.title.length>50||t.subs.some(s=>s.title.length>40))card.classList.add('long')
  const row=make('div',card,undefined,'line')
  const toggle=btn(row,t.done?'✓':'',()=>save({...t,done:!t.done,subs:t.subs.map(s=>({...s,done:!t.done}))}),'check')
  toggle.ariaLabel=(t.done?'Reopen ':'Complete ')+t.title
  if(area)make('span',row,area)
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
  if(t.goalId||t.tags?.length){
   const meta=make('div',card,undefined,'metadata')
   if(t.goalId)make('span',meta,'↳ '+(boardNames.get(t.goalId)||t.goalTitle),'target')
   for(const tag of t.tags||[])make('span',meta,'#'+tag)
   if(t.tags?.length>3||t.goalId)card.classList.add('long')
  }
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
 cat.replaceChildren(new Option('No area',''),...categories().map(c=>new Option(c,c)),new Option('＋ New area','__add__'))
 cat.value=areaOf(t)
 $('#custom').value='';cat.onchange()
 $('#tags').value=(t?.tags||[]).join(', ')
 $('#goal-name').value=''
 goalOptions(t?.goalId)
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
 $('#goal').onchange=()=>{
  $('#goal-name').hidden=$('#goal').value!=='new'
  if(!$('#goal-name').hidden)$('#goal-name').focus()
 }
 $('#category').onchange=()=>{
  $('#custom').hidden=$('#category').value!=='__add__'
  if(!$('#custom').hidden)$('#custom').focus()
 }
 $('#editor form').onsubmit=e=>{
  e.preventDefault()
  const title=$('#title').value.trim()
  const custom=$('#category').value==='__add__'
  const cat=areaOf({cat:custom?$('#custom').value:$('#category').value})
  if(!title)return alert('Enter a task.')
  if(custom&&(!cat||cat==='__add__'))return alert('Enter an area or select No area.')
  const tags=parseTags($('#tags').value)
  const choice=$('#goal').value
  const goalId=choice==='new'?uid():choice
  const goalTitle=choice==='new'?$('#goal-name').value.trim():choice?$('#goal').selectedOptions[0].text:''
  if(goalId&&!goalTitle)return alert('Name your goal or select No goal.')
  const start=$('#start').value,end=$('#end').value
  if(start&&end&&start>=end)return alert('End time must be after start time.')
  const subs=Array.from($('#subs').children,row=>({title:row.children[1].value.trim(),done:row.children[0].checked})).filter(s=>s.title)
  const done=subs.length?subs.every(s=>s.done):editing?.done||false
  selected=$('#when').value;filter=0
  const task={...editing,id:editing?.id||uid(),created:editing?.created||Date.now(),title,date:selected,start,end,cat,tags,goalId,goalTitle,done,subs}
  if(cat&&!categories().includes(cat))save({id:uid(),cat},task)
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
  const local=Object.values(read('plate-v1-guest')).map(r=>r.item).filter(t=>!t.deleted&&t.scope!=="job"&&t.scope!=="food"&&t.scope!=="nutrition"&&t.scope!=="training"&&t.scope!=="routine"&&!records[t.id])
  if(local.some(t=>t.date))btn($('main'),'Import device tasks',e=>{
   if(confirm('Copy local tasks and categories to your signed-in account?')){
    save(...local.filter(t=>!records[t.id]));e.target.remove()
   }
  })
 }
}
if($('#day')){
 setup()
 loadBoard()
 window.addEventListener('focus',loadBoard)
}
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
if(user&&($('#routine')||$('#day')||$('#progress')||$('#sections')||$('#food-log')||$('#training'))){
 status('Connecting…')
 window.syncTasks().catch(()=>status('Tasks, routine, jobs and health saved locally · Sync paused'))
 window.addEventListener('online',sync)
 window.addEventListener('focus',sync)
 setInterval(()=>{if(!document.hidden)sync()},30000)
}
