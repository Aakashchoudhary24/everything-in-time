import {trainingStore as store, foodStore} from './plate.js'

const plans=[
 ['Push 1','Shoulders → triceps → chest',[
 'Overhead shoulder press','Triceps pushdown','Seated machine chest fly','Lateral raise','Overhead triceps extension','Bench press · light','Single-arm triceps pushdown','Alternating kettlebell press','Two-hand kettlebell upright row']],
 ['Pull 1','Lats → upper back → biceps',[
 'Lat pulldown','Barbell curl','Close-grip pulldown · upper back','Hammer curl','Reverse machine fly','Cross-body hammer curl','Seated machine row','Dumbbell curl']],
 ['Legs 1','Quads → hamstrings → calves',[
 'Goblet squat','Leg press','Reverse lunge','Leg extension','Seated leg curl','Standing calf raise']],
 ['Push 2','Chest → triceps → shoulders',[
 'Incline machine press','Bar triceps pushdown','Dumbbell shoulder press','Flat bench press','Overhead triceps extension','Dumbbell lateral raise','Cable chest fly']],
 ['Pull 2','Mid back → biceps → lower back',[
 'Chest-supported dumbbell fly · mid back','Dumbbell curl','Deadlift · light','Seated machine row','Seated curl · long head','Hammer curl']],
 ['Legs 2','Glutes → hamstrings → quads',[
 'Hip thrust','Lying leg curl','Split squat','Step-up','Seated calf raise']],
 ['Core','Choose a movement', ['Dead bug','Pallof press','Side plank','Bird dog']]
]
const $=s=>document.querySelector(s)
const root=$('#work')
const uid=()=>crypto.randomUUID()
const dateLabel=t=>new Date(t).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'})
const clock=s=>[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')
const normal=name=>name.trim().toLowerCase()
const blank=()=>({kg:'',qty:'',failure:false,done:false})
const exercise=(name,core=false)=>({name,core,unit:normal(name).includes('plank')?'sec':'reps',sets:[blank()]})
const target=i=>i%3===0?'Walk 1 km · Run 2 km':'Walk 6 km'
const sessionList=()=>store.list().filter(x=>x.kind==='session').sort((a,b)=>b.start-a.start)
const finished=()=>sessionList().filter(x=>x.end)
const setsOf=s=>s.moves.flatMap(m=>m.sets.filter(r=>r.done))
const recorded=m=>m.sets.filter(r=>r.done)
function template(i){
 const [name,priority,names]=plans[i]
 return store.list().find(x=>x.kind==='template'&&x.slot===i)||{id:'e41c27cd-1e90-4588-ae4c-80000000000'+i,slot:i,kind:'template',name,priority,names}
}
function previous(move,before=Infinity){
 return finished().filter(s=>s.start<before).flatMap(s=>s.moves.filter(m=>normal(m.name)===normal(move.name)&&m.unit===move.unit&&recorded(m).length))
}
const setText=(r,u)=>(+r.kg?r.kg+' kg × ':'')+r.qty+(u==='sec'?'s':' reps')+(r.failure?' · F':'')
const best=ms=>ms.flatMap(recorded).sort((a,b)=>+b.kg- +a.kg||+b.qty- +a.qty)[0]
const beats=(r,b)=>!b||+r.kg>+b.kg||(+r.kg===+b.kg&&+r.qty>+b.qty)
const recordsFor=s=>s.moves.filter(m=>{
 const old=best(previous(m,s.start))
 return old&&recorded(m).some(r=>beats(r,old))
})
function el(parent,tag,text='',cls=''){
 const node=document.createElement(tag)
 node.className=cls;node.textContent=text;parent.append(node);return node
}
const box=(p,cls='block')=>el(p,'div','',cls)
function button(p,text,fn,cls=''){
 const b=el(p,'button',text,cls);b.type='button';b.onclick=fn;return b
}
function choose(p,label,values,current,fn){
 const select=el(p,'select')
 select.setAttribute('aria-label',label)
 for(const [value,text] of values)select.add(new Option(text,value))
 select.value=current
 select.onchange=()=>fn(select.value)
 return select
}
let slot=null,live=null,signature='',openMoves=new Set(),editing=null
function save(draft=false){
 live.updated=Math.max(Date.now(),(live.updated||0)+1)
 store.save(live,draft)
 if(draft)signature=JSON.stringify([false,store.list()])
}
function editPlan(i){
 editing=template(i)
 $('#editor h2').textContent='Edit '+editing.name
 $('#priority').value=editing.priority
 $('#names').value=editing.names.join('\n')
 $('#editor').showModal()
}
$('#cancel').onclick=()=>$('#editor').close()
$('#editor form').onsubmit=e=>{
 e.preventDefault()
 const names=$('#names').value.split('\n').map(n=>n.trim()).filter(Boolean)
 if(!names.length||new Set(names.map(normal)).size!==names.length)return alert('Enter distinct exercise names, one per line.')
 $('#editor').close()
 store.save({...editing,names,priority:$('#priority').value.trim()})
}
function start(i,core){
 if(sessionList().some(s=>!s.end))return render(true)
 const plan=template(i)
 live={id:uid(),kind:'session',slot:i,name:plan.name,priority:plan.priority,start:Date.now(),rest:60,until:0,
 moves:[...plan.names.map(n=>exercise(n)),...(core?template(6).names.map(n=>exercise(n,true)):[])],cardio:{}}
 defaults(live);slot=null;openMoves.clear();save()
}
function preview(){
 const last=finished()[0],i=slot??(last?(last.slot+1)%6:0),plan=template(i)
 const friday=new Date().getDay()===5
 const hero=box(root,'hero')
 el(hero,'small',friday?'Friday · Gym closed · Next session':'Next session · '+(i+1)+' / 6')
 el(hero,'h2',plan.name)
 el(hero,'div',plan.priority)
 el(hero,'p',target(i)+(i%2?' · Core':''))
 const actions=box(hero,'row')
 choose(actions,'Choose workout',plans.slice(0,6).map(([n],j)=>[j,n]),i,v=>{slot=+v;render(true)})
 button(actions,friday?'Train anyway':'Start workout',()=>{
  if(!friday||confirm('Friday is your rest day. Start a workout anyway?'))start(i,$('#core').checked)
 },'start')
 const panel=box(root)
 const head=box(panel,'row')
 el(head,'h3','Exercise pool')
 button(head,'Edit list',()=>editPlan(i))
 el(panel,'p','Choose any order. Only completed sets go into history.')
 const tags=box(panel,'pool')
 for(const n of plan.names)el(tags,'span',n)
 const core=box(panel,'row')
 const label=el(core,'label','Include core')
 const check=el(label,'input');check.type='checkbox';check.id='core';check.checked=!!(i%2)
 button(core,'Edit core',()=>editPlan(6))
 const options=el(panel,'p',template(6).names.join(' · '))
 check.onchange=()=>options.hidden=!check.checked
 check.onchange()
 if(last)summary(last,root,true)
}
function tick(){
 $('#stamp').textContent=dateLabel(Date.now())
 if(!live||!$('#elapsed'))return
 $('#elapsed').textContent=clock(Math.max(0,Math.floor((Date.now()-live.start)/1000)))
 const remaining=Math.ceil((live.until-Date.now())/1000)
 $('#rest').textContent=remaining>0?'Rest '+clock(remaining).slice(3):live.until?'Rest done':'Ready'
 $('#skip').hidden=remaining<=0
}
function number(p,label,value,update,step='any'){
 const input=el(p,'input')
 input.type='number';input.min='0';input.step=step;input.inputMode=step==='1'?'numeric':'decimal'
 input.placeholder='–';input.value=value??'';input.setAttribute('aria-label',label)
 input.oninput=()=>{if(input.value!==''&&+input.value<0)input.value='';update(input.value);save(true)}
 return input
}
function moveCard(parent,m,index){
 const card=el(parent,'details','','move')
 card.id='move-'+index
 card.open=openMoves.has(index)
 card.ontoggle=()=>{if(card.isConnected)card.open?openMoves.add(index):openMoves.delete(index)}
 const title=el(card,'summary')
 el(title,'span',(m.core?'Core · ':'')+m.name)
 const count=recorded(m).length
 el(title,'b',count?count+' ✓':'+',count?'lime':'')
 const prior=previous(m,live.start),pb=best(prior)
 const controls=box(card,'row')
 choose(controls,'Measure '+m.name,[['reps','Reps'],['sec','Seconds']],m.unit,v=>{
  if(!count)m.unit=v
  save()
 }).disabled=!!count
 button(controls,'Remove',()=>{
  if(count&&!confirm('Remove this exercise and its completed sets?'))return
  arrange(live,sequence(live).filter(x=>x!==m));openMoves.clear();save()
 })
 if(pb)el(card,'p','Last · '+recorded(prior[0]).map(r=>setText(r,m.unit)).join(' / ')+'   •   Best · '+setText(pb,m.unit))
 const labels=box(card,'set labels')
 for(const t of ['Set','kg',m.unit,'Fail','Done',''])el(labels,'span',t)
 m.sets.forEach((r,j)=>{
  const row=box(card,'set'+(r.done?' logged':''))
  el(row,'span',j+1)
  const kg=number(row,'Weight in kg',r.kg,v=>r.kg=v)
  const qty=number(row,m.unit,r.qty,v=>r.qty=v,'1')
  kg.disabled=qty.disabled=r.done
  const fail=el(row,'input');fail.type='checkbox';fail.checked=r.failure
  fail.setAttribute('aria-label','Reached failure')
  fail.onchange=()=>{r.failure=fail.checked;save(true)}
  const done=button(row,r.done?'✓':'○',()=>{
   if(!r.done&&(!qty.checkValidity()||!(+r.qty>0)||!kg.checkValidity())){qty.focus();return alert('Enter whole reps or seconds greater than zero. Weight is optional.')}
   r.done=!r.done
   if(r.done){r.at=Date.now();live.until=live.rest?r.at+live.rest*1000:0}
   else if(r.at===Math.max(...setsOf(live).map(x=>x.at),r.at))live.until=0
   openMoves.add(index);save()
  })
  done.setAttribute('aria-label',(r.done?'Reopen':'Complete')+' set '+(j+1))
  button(row,'×',()=>{
   if(r.done&&!confirm('Delete this set?'))return
   m.sets.splice(j,1);save()
  }).setAttribute('aria-label','Delete set '+(j+1))
 })
 const bottom=box(card,'row')
 button(bottom,'+ Set',()=>{m.sets.push({...blank(),kg:m.sets.at(-1)?.kg||''});openMoves.add(index);save()})
 if(pb&&recorded(m).some(r=>beats(r,pb)))el(bottom,'strong','New best','lime')
}
// A treadmill position counts the strength/core movements before it.
// Older sessions stored only a moves array and a separate cardio object.
function sequence(s){
 const rows=s.moves.slice()
 rows.splice(s.treadmillAt??rows.length,0,null)
 return rows
}
function arrange(s,rows){
 s.treadmillAt=rows.indexOf(null)
 s.moves=rows.filter(Boolean)
}
function weightFor(s){
 const day=new Date(s.start).toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})
 const stats=foodStore.stats()
 const latest=stats.filter(x=>x.kind==='checkin'&&x.day<=day&&+x.kg>0).sort((a,b)=>b.day.localeCompare(a.day))[0]
 return latest?.kg||stats.find(x=>x.kind==='plan'&&x.since<=day)?.initialKg||''
}
const cardioFields=[['walk','Walk km'],['run','Run km'],['minutes','Treadmill min'],['incline','Peak incline %'],['speed','Top km/h'],['kcal','Display kcal']]
const hasCardio=c=>cardioFields.some(([k])=>+c[k]>0)
function defaults(s){
 s.cardio??={}
 s.burn??={}
 s.burn.kg??=weightFor(s)
 s.burn.min??=60
 s.burn.met??=3.5
}
function calories(s){
 const b=s.burn,c=s.cardio
 const lift=setsOf(s).length&&+b.min>0&&+b.kg>0?Math.round(b.min*b.met*b.kg/60):null
 const treadmill=+c.kcal>0?Math.round(+c.kcal):null
 const missing=(setsOf(s).length>0&&lift===null)||(hasCardio(c)&&treadmill===null)
 return {lift,treadmill,total:missing||lift===null&&treadmill===null?null:(lift||0)+(treadmill||0)}
}
const kcal=n=>n==null?'—':n+' kcal'
function energy(panel,s){
 const {lift,treadmill,total}=calories(s)
 panel.replaceChildren()
 el(panel,'small','Estimated gym burn')
 el(panel,'strong',total===null?'Pending':'≈ '+kcal(total))
 el(panel,'div','Lifting '+kcal(lift)+'  ·  Treadmill '+kcal(treadmill))
 const b=s.burn
 if(lift!==null)el(panel,'p',b.min+' min lifting · '+b.kg+' kg · '+b.met+' MET')
 if(hasCardio(s.cardio)&&!treadmill)el(panel,'p','Add the treadmill display kcal to complete the total.')
 if(setsOf(s).length&&lift===null)el(panel,'p','Enter lifting minutes and body weight.')
 if(s.end&&lift&&Number(b.min)+Number(s.cardio.minutes||0)>(s.end-s.start)/60000+1)el(panel,'p','Logged minutes exceed the session timer. Check lifting time.')
 el(panel,'p','Rough total including rest during lifting. Uses the console reading as entered. No change to your food target or deficit.')
}
function entryFields(parent,obj,fields,refresh){
 const grid=box(parent,'fields')
 for(const [key,label] of fields){
  const l=el(grid,'label',label)
  const input=el(l,'input')
  input.type='number';input.min='0';input.step='any';input.inputMode='decimal'
  input.placeholder='–';input.value=obj[key]??''
  input.oninput=()=>{
   if(+input.value<0)input.value=''
   obj[key]=input.value
   refresh()
  }
 }
}
function liftFields(parent,s,refresh){
 el(parent,'h3','Lifting')
 el(parent,'p','Count the entire lifting block with breaks, excluding the treadmill. Default 60 min. Adjust for this session.')
 entryFields(parent,s.burn,[['min','Lifting min'],['kg','Body kg']],refresh)
 choose(parent,'Average lifting intensity',[[3.5,'Standard · 3.5 MET'],[6,'Vigorous · 6 MET']],s.burn.met,v=>{s.burn.met=+v;refresh()})
}
function treadmillFields(parent,s,refresh){
 el(parent,'h3','Treadmill')
 el(parent,'p','Plan · '+target(s.slot))
 entryFields(parent,s.cardio,cardioFields,refresh)
}
let reopened=null
function customize(s,history=false){
 const dialog=$('#sessionEditor')
 const content=$('#sessionContent')
 content.replaceChildren()
 const copy=structuredClone(s)
 defaults(copy)
 const rows=sequence(copy)
 const list=box(content,'order')
 function paint(){
  list.replaceChildren()
  rows.forEach((m,i)=>{
   const line=box(list,'row')
   const name=m?.name||'Treadmill'
   el(line,'span',name,m?'':'lime')
   for(const delta of [-1,1]){
    const j=i+delta
    const b=button(line,delta<0?'↑':'↓',()=>{
     rows.splice(j,0,rows.splice(i,1)[0])
     paint()
     list.children[j].scrollIntoView({block:'nearest'})
    })
    b.disabled=j<0||j>=rows.length
    b.setAttribute('aria-label','Move '+name+(delta<0?' up':' down'))
   }
  })
 }
 paint()
 if(history){
  const preview=box(content,'energy')
  const refresh=()=>energy(preview,copy)
  liftFields(content,copy,refresh)
  treadmillFields(content,copy,refresh)
  refresh()
 }
 $('#sessionTitle').textContent=history?'Edit session':'Reorder session'
 $('#sessionApply').onclick=()=>{
  const current=sessionList().find(x=>x.id===copy.id)
  if(!current||current.updated!==s.updated||current.end!==s.end){
   dialog.close()
   return alert('This workout changed. Reopen it to edit the latest version.')
  }
  arrange(copy,rows)
  dialog.close()
  if(history){
   reopened=copy.id
   store.save({...copy,updated:Date.now()})
  }else{
   live=copy;openMoves.clear();save()
  }
 }
 dialog.showModal()
}
$('#sessionCancel').onclick=()=>$('#sessionEditor').close()

function workout(){
 defaults(live)
 const bar=box(root,'timer')
 const left=box(bar,'')
 el(left,'small',live.name+' · '+setsOf(live).length+' sets')
 el(left,'strong').id='elapsed'
 const right=box(bar,'row')
 el(right,'b').id='rest'
 button(right,'Skip',()=>{live.until=0;save()}).id='skip'
 const controls=box(root,'row toolbar')
 el(controls,'span','Rest timer')
 choose(controls,'Rest timer',[0,30,45,60,90,120,180,240,300].map(n=>[n,n?n+' s':'Off']),live.rest,v=>{live.rest=+v;live.until=0;save()})
 button(controls,'+ Exercise',()=>{
  const name=prompt('Exercise name')?.trim()
  if(!name)return
  let idx=live.moves.findIndex(m=>normal(m.name)===normal(name))
  if(idx<0){
   const rows=sequence(live)
   const move=exercise(name)
   rows.splice(rows.indexOf(null),0,move)
   arrange(live,rows)
   idx=live.moves.indexOf(move)
   openMoves.clear()
  }
  openMoves.add(idx);save();$('#move-'+idx)?.scrollIntoView({block:'center'})
 })
 button(controls,'Reorder',()=>customize(live))
 el(root,'p',live.priority)
 el(root,'p','Dumbbells: kg per hand. Barbell: total kg. For one-sided work enter reps per side. Leave kg blank for bodyweight. Check Fail only if you reached failure.')
 const list=box(root,'moves')
 const estimate=box(root,'energy')
 const refresh=()=>{save(true);energy(estimate,live)}
 for(const m of sequence(live)){
  if(m)moveCard(list,m,live.moves.indexOf(m))
  else treadmillFields(box(list),live,refresh)
 }
 energy(estimate,live)
 if(live.moves.length)liftFields(box(root),live,refresh)
 const end=box(root,'row toolbar')
 button(end,'Discard',()=>{
  if(confirm('Discard this workout without advancing the rotation?')){
   const id=live.id;live=null;store.save({id,deleted:true})
  }
 })
 button(end,'Finish workout',()=>{
  if(!setsOf(live).length&&!['walk','run','minutes','kcal'].some(k=>+live.cardio[k]>0))return alert('Complete a set or record cardio first.')
  const missed=live.moves.some(m=>m.sets.some(r=>!r.done&&(r.qty||r.kg||r.failure)))
  if(!confirm((missed?'Unchecked sets will be dropped. ':'')+'Finish '+live.name+' and advance to '+plans[(live.slot+1)%6][0]+'?'))return
  const result={...live,end:Date.now(),until:0,moves:live.moves.map(m=>({...m,sets:recorded(m)})).filter(m=>m.sets.length)}
  result.treadmillAt=sequence(live).slice(0,sequence(live).indexOf(null)).filter(m=>recorded(m).length).length
  live=null;slot=null;openMoves.clear();store.save(result)
  location.hash='history'
  window.scrollTo(0,0)
 },'primary')
 tick()
}
function summary(s,parent,compact=false){
 s=structuredClone(s)
 defaults(s)
 const panel=el(parent,'details','','block past')
 const title=el(panel,'summary')
 const head=box(title,'session-name')
 el(head,'strong',(compact?'Last · ':'')+s.name)
 const total=calories(s).total
 if(total||hasCardio(s.cardio))el(head,'small',[total?'≈ '+kcal(total):'',hasCardio(s.cardio)?'Treadmill'+(+s.cardio.minutes?' · '+s.cardio.minutes+' min':''):''].filter(Boolean).join(' · '),'lime')
 el(title,'span',dateLabel(s.start))
 const sets=setsOf(s),prs=recordsFor(s)
 el(panel,'p',clock(Math.floor((s.end-s.start)/1000))+' · '+sets.length+' sets · '+sets.filter(r=>r.failure).length+' to failure')
 if(prs.length)el(panel,'p','New best · '+prs.map(m=>m.name).join(', '),'lime')
 energy(box(panel,'energy'),s)
 button(panel,'Edit burn, treadmill & order',()=>customize(s,true))
 for(const m of sequence(s)){
  if(!m){
   const treadmill=box(panel,'record treadmill')
   el(treadmill,'strong','Treadmill','lime')
   const grid=box(treadmill,'metrics')
   for(const [key,name] of cardioFields){
    const cell=box(grid,'')
    el(cell,'small',name)
    el(cell,'b',String(s.cardio[key]??'')||'—')
   }
   continue
  }
  const data=box(panel,'record')
  el(data,'strong',m.name)
  el(data,'p',m.sets.map(r=>setText(r,m.unit)).join(' / '))
 }
 return panel
}
function render(force=false){
 const history=location.hash==='#history'
 const state=JSON.stringify([history,store.list()])
 if(!force&&signature===state)return
 signature=state
 const active=sessionList().find(s=>!s.end)
 if(live?.id!==active?.id)openMoves.clear()
 live=active?structuredClone(active):null
 root.replaceChildren()
 document.querySelectorAll('.healthTabs a').forEach((a,i)=>{
  if(i===(history?2:0))a.setAttribute('aria-current','page')
  else a.removeAttribute('aria-current')
 })
 if(history){
  const list=finished()
  if(live)button(root,'Resume '+live.name,()=>location.hash='','primary')
  if(!list.length)el(root,'p','Completed sessions will appear here.')
  list.forEach((s,i)=>{summary(s,root).open=reopened?s.id===reopened:i===0})
 }else if(live)workout()
 else preview()
 tick()
}
$('#device').hidden=store.signedIn
window.addEventListener('hashchange',()=>render(true))
window.addEventListener('trainingdata',()=>render())
window.addEventListener('pageshow',()=>render())
setInterval(tick,1000)
render()
