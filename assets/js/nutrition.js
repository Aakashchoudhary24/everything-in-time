import {foodStore} from './plate.js'

const $ = selector => document.querySelector(selector)
const pad = n => String(n).padStart(2,'0')
const key = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const today = () => key(new Date())
const noon = day => new Date(day+'T12:00:00')
const form = $('#meal'), picker = $('#when')
let last = today(), day = last, editing = null, customTime = false

function setTime(){
  const now = new Date()
  $('#time').value = pad(now.getHours())+':'+pad(now.getMinutes())
}
function reset(){
  form.reset()
  editing = null
  customTime = false
  setTime()
  $('.primary').textContent = '+ Add entry'
  $('#entry h2').textContent='Log food'
  $('#entry').close()
}
function changeDay(value){
  if(!value || value>today() || value===day){picker.value=day;return}
  if(editing) reset()
  day=value
  render()
}
function step(delta){
  const d=noon(day)
  d.setDate(d.getDate()+delta)
  changeDay(key(d))
}
function edit(item){
  editing=item
  $('#food').value=item.food
  $('#amount').value=item.amount
  $('#time').value=item.time
  $('.primary').textContent='Save changes'
  $('#entry h2').textContent='Edit food'
  $('#entry').showModal()
  $('#food').focus()
}
function remove(item){
  if(!confirm('Delete '+item.food+' from this day?')) return
  if(editing?.id===item.id) reset()
  foodStore.save({id:item.id,deleted:true})
}
function append(parent,tag,text){
  const node=document.createElement(tag)
  node.textContent=text
  parent.append(node)
  return node
}
let period=1
const fields=['kcal','protein','carbs','fat']
const glyphs=['75557','26227','71747','71717','55711','74717','74757','71111','75757','75717']
function digits(value){
 const el=$('#digits')
 el.replaceChildren()
 el.setAttribute('aria-label',value==null?'Pending':String(value))
 for(const digit of String(value??'—')){
  const column=append(el,'span','')
  for(const mask of glyphs[digit]||'00700'){
   for(const bit of [4,2,1])append(column,'i','').className=mask&bit?'on':''
  }
 }
}
const signature=rows=>JSON.stringify(rows.map(m=>[m.id,m.food,m.amount]).sort((a,b)=>a[0]<b[0]?-1:1))
const valid=m=>fields.every(k=>Number.isFinite(m.estimate?.[k])&&m.estimate[k]>=0)
const mealsOn=d=>foodStore.list().filter(m=>m.day===d)
const record=()=>foodStore.stats().find(t=>t.kind==='checkin'&&t.day===day)||{id:'a1e6f000-10da-4000-8000-0000'+day.replaceAll('-',''),day}
function before(n){
 const d=noon(day)
 d.setDate(d.getDate()-n)
 return key(d)
}
function drawSummary(meals){
 const stats=foodStore.stats(),check=record()
 const plan=stats.filter(t=>t.kind==='plan'&&t.since<=day).sort((a,b)=>b.since.localeCompare(a.since))[0]
 const complete=!!meals.length&&check.complete===signature(meals)
 $('#finish').hidden=!meals.length
 $('#finish input').checked=complete
 let rows=meals.filter(valid),n=1
 if(period>1){
  rows=[];n=0
  for(let i=0;i<period;i++){
   const d=before(i),list=mealsOn(d)
   if(list.length&&list.every(valid)&&stats.some(t=>t.kind==='checkin'&&t.day===d&&t.complete===signature(list))){
    rows.push(...list);n++
   }
  }
 }
 const total=k=>rows.length?Math.round(rows.reduce((a,m)=>a+m.estimate[k],0)/n):null
 const energy=total('kcal')
 $('#caption').textContent=period===1?'Estimated intake':'Daily average'
 for(const b of document.querySelectorAll('#period button'))b.setAttribute('aria-pressed',Number(b.dataset.days)===period)
 digits(energy)
 $('#target').textContent=plan?plan.kcal+' kcal':'—'
 const diff=plan&&energy!=null?plan.kcal-energy:null
 $('#left').textContent=diff<0?'Over target':'To target'
 append($('#left'),'b',diff==null?'—':Math.abs(diff)+' kcal')
 $('#energy').hidden=!plan
 $('#energy').max=plan?.kcal||1
 $('#energy').value=energy||0
 const macros=$('#macros')
 macros.replaceChildren()
 for(const k of fields.slice(1)){
  const box=append(macros,'div',k)
  append(box,'b',(total(k)??'—')+' g')
  if(plan){
   append(box,'small',' / '+plan[k]+' g')
   const bar=append(box,'progress','')
   bar.max=plan[k];bar.value=total(k)||0;bar.setAttribute('aria-label',k)
  }
 }
 $('#coverage').textContent=period===1?rows.length+' of '+meals.length+' items estimated · '+(complete?'Log closed':'Log open'):n+' of '+period+' days complete and estimated · ending '+day
 $('#maintenance').textContent=plan?'Maintenance ≈ '+plan.maintenance+' kcal':''
 const ready=period>1?n>0:complete&&rows.length===meals.length
 $('#result').textContent=!plan?'No plan loaded':!ready?'Pending':Math.abs(plan.maintenance-energy)+' kcal'+(energy<plan.maintenance?' deficit':energy>plan.maintenance?' surplus':' balance')
 $('#reason').textContent=!plan?'Sync your account to load targets.':!ready?(period>1?'Only complete, estimated days count.':!complete?'Confirm your log after the last meal.':'Waiting for meal estimates.'):'Estimated '+(period>1?'daily average':'balance')+' · '+(energy<=plan.low?(plan.low-energy)+'–'+(plan.high-energy)+' kcal deficit':energy>=plan.high?(energy-plan.high)+'–'+(energy-plan.low)+' kcal surplus':(energy-plan.low)+' kcal surplus to '+(plan.high-energy)+' kcal deficit')
 $('#goal').textContent=plan?'Goal '+plan.goalKg+' kg':''
 if(document.activeElement!==$('#weigh input')&&($('#weigh input').dataset.day!==day||!$('#weigh input').value)){
  $('#weigh input').value=check.kg??''
  $('#weigh input').dataset.day=day
 }
 const weights=stats.filter(t=>t.kind==='checkin'&&t.kg&&t.day<=day&&t.day>=before(29)).sort((a,b)=>a.day.localeCompare(b.day))
 const chart=$('#chart');chart.replaceChildren()
 const min=Math.min(...weights.map(w=>w.kg)),max=Math.max(...weights.map(w=>w.kg))
 for(const w of weights){
  const bar=append(chart,'i','')
  bar.style.height=(10+30*(w.kg-min)/Math.max(1,max-min))+'px'
  bar.title=w.day+' · '+w.kg+' kg'
 }
 const week=weights.filter(w=>w.day>=before(6))
 $('#trend').textContent=(check.kg?'Recorded '+check.kg+' kg · ':'')+(week.length?'7-day mean '+(week.reduce((s,w)=>s+w.kg,0)/week.length).toFixed(1)+' kg ('+week.length+' readings)':'No weigh-ins in the last 7 days')
}
$('#weigh').onsubmit=e=>{
 e.preventDefault()
 foodStore.checkin({...record(),kg:$('#weigh input').valueAsNumber})
}
$('#finish input').onchange=e=>foodStore.checkin({...record(),complete:e.target.checked?signature(mealsOn(day)):null})
for(const b of document.querySelectorAll('#period button'))b.onclick=()=>{period=Number(b.dataset.days);render()}
$('#add').onclick=()=>{reset();$('#entry').showModal();$('#food').focus()}

function render(){
  picker.max=today()
  picker.value=day
  $('#next').disabled=day>=today()
  $('#today').disabled=day===today()
  const label=noon(day).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'})
  $('h2').textContent=day===today()?'Today · '+label:label
  const meals=foodStore.list().filter(m=>m.day===day).sort((a,b)=>a.time.localeCompare(b.time)||a.created-b.created)
  drawSummary(meals)
  $('#count').textContent=meals.length+(meals.length===1?' entry':' entries')
  $('#empty').hidden=!!meals.length
  const list=$('ol')
  list.replaceChildren()
  for(const meal of meals){
    const row=append(list,'li','')
    const [hour,min]=meal.time.split(':')
    append(row,'time',(hour%12||12)+':'+min+(hour<12?' AM':' PM')).dateTime=meal.time
    const details=append(row,'div',meal.food)
    append(details,'p',meal.amount)
    if(valid(meal)){
      const a=meal.estimate
      const more=append(details,'details','')
      append(more,'summary','≈ '+a.kcal+' kcal · '+a.protein+'P / '+a.carbs+'C / '+a.fat+'F')
      append(more,'p','Protein, carbs and fat in grams. '+(a.note||''))
    }else append(details,'small','Estimate pending')
    const buttons=append(row,'aside','')
    for(const [name,action] of [['Edit',edit],['Delete',remove]]){
      const button=append(buttons,'button',name)
      button.setAttribute('aria-label',name+' '+meal.food)
      button.onclick=()=>action(meal)
    }
  }
}
form.onsubmit=e=>{
  e.preventDefault()
  const item=editing||{id:crypto.randomUUID(),created:Date.now()}
  const updated={...item,day,food:$('#food').value.trim(),amount:$('#amount').value.trim(),time:$('#time').value}
  if(item.food!==updated.food||item.amount!==updated.amount)delete updated.estimate
  foodStore.save(updated)
  reset()
}
$('#time').oninput=()=>customTime=true
$('#cancel').onclick=reset
$('#local').hidden=foodStore.signedIn
$('#prev').onclick=()=>step(-1)
$('#next').onclick=()=>step(1)
$('#today').onclick=()=>changeDay(today())
picker.onchange=()=>changeDay(picker.validity.valid?picker.value:null)
window.addEventListener('fooddata',render)
function refresh(){
  if(last!==today()){
    if(day===last&&document.activeElement!==$('#weigh input')&&!$('#entry').open&&!editing&&!customTime&&!$('#food').value&&!$('#amount').value) day=today()
    last=today()
    render()
  }
  if(!editing&&!customTime&&document.activeElement!==$('#time')) setTime()
}
window.addEventListener('focus',refresh)
setInterval(refresh,15000)
reset()
render()