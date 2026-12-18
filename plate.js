const projectURL = 'https://nyechcjlyclypmtlblya.supabase.co'
const publishableKey = 'sb_publishable_K5RfCV0AXkPelZ-lwtG2Fw_0JfA6MdH'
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
const palette=['#fff859','#b787eb','#bdfa4a','#ff94c9','#ffae71','#9dbaff']
const items=()=>Object.values(records).map(r=>r.item).filter(t=>!t.deleted)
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
function status(msg){if($('#status'))$('#status').textContent=msg}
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
  status('Synced · Account ↗')
 }catch{status('Offline · Saved on this device')}
 finally{busy=false}
}
function selectDay(value){
 if(!value)return
 selected=value;filter=0;render()
}
function render(){
 const day=$('#day')?selected:today(),list=tasks().filter(t=>t.date===day)
 const count=list.filter(t=>t.done).length,percent=list.length?100*count/list.length:0
 if(!$('#day')){
  $('#progress').textContent=list.length?count+' of '+list.length+' tasks done':'On my plate'
  $('#ring').style.setProperty('--done',percent+'%')
  return
 }
 $('#day').value=day
 $('#count').textContent=count+' / '+list.length+' done'
 $('#meter div').style.width=percent+'%'
 const days=$('#days')
 days.replaceChildren()
 for(let i=-1;i<10;i++){
  const d=date(day);d.setDate(d.getDate()+i)
  const v=key(d)
  const b=btn(days,v===today()?'Today':d.getDate(),()=>selectDay(v),i===0?'selected':'')
  b.title=d.toDateString();b.ariaLabel=b.title
 }
 days.scrollLeft=day===today()?days.children[1].offsetLeft-days.children[0].offsetLeft:0
 Array.from($('#tabs').children).forEach((b,i)=>{
  b.classList.toggle('selected',filter===i)
  b.onclick=()=>{filter=i;render()}
 })
 const cards=$('#cards');cards.replaceChildren()
 for(const t of list.filter(t=>!filter||t.done===(filter===2))){
  const card=make('article',cards,undefined,t.done?'done':'')
  card.style.background=palette[categories().indexOf(t.cat)%palette.length]
  const row=make('div',card,undefined,'line')
  const toggle=btn(row,t.done?'✓':'',()=>save({...t,done:!t.done,subs:t.subs.map(s=>({...s,done:!t.done}))}),'check')
  toggle.ariaLabel=(t.done?'Reopen ':'Complete ')+t.title
  make('span',row,t.cat)
  if(t.start||t.end)make('span',row,[t.start,t.end].filter(Boolean).join('–'))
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
  const local=Object.values(read('plate-v1-guest')).map(r=>r.item).filter(t=>!t.deleted&&!records[t.id])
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
if(user){
 status('Connecting…')
 import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm').then(({createClient})=>{
  client=createClient(projectURL,publishableKey)
  sync()
  window.addEventListener('online',sync)
  window.addEventListener('focus',sync)
  setInterval(()=>{if(!document.hidden)sync()},30000)
 }).catch(()=>status('Offline · Saved on this device'))
}
