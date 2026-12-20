import {foodStore} from './plate.js'

const $ = selector => document.querySelector(selector)
const pad = n => String(n).padStart(2,'0')
const key = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const today = () => key(new Date())
const noon = day => new Date(day+'T12:00:00')
const form = $('form'), picker = $('#when')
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
  $('#cancel').hidden = true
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
  $('#cancel').hidden=false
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
function render(){
  picker.max=today()
  picker.value=day
  $('#next').disabled=day>=today()
  $('#today').disabled=day===today()
  const label=noon(day).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'})
  $('h2').textContent=day===today()?'Today · '+label:label
  const meals=foodStore.list().filter(m=>m.day===day).sort((a,b)=>a.time.localeCompare(b.time)||a.created-b.created)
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
    for(const [name,action] of [['Edit',edit],['Delete',remove]]){
      const button=append(row,'button',name)
      button.setAttribute('aria-label',name+' '+meal.food)
      button.onclick=()=>action(meal)
    }
  }
}
form.onsubmit=e=>{
  e.preventDefault()
  const item=editing||{id:crypto.randomUUID(),created:Date.now()}
  foodStore.save({...item,day,food:$('#food').value.trim(),amount:$('#amount').value.trim(),time:$('#time').value})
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
    if(day===last&&!editing&&!customTime&&!$('#food').value&&!$('#amount').value) day=today()
    last=today()
    render()
  }
  if(!editing&&!customTime&&document.activeElement!==$('#time')) setTime()
}
window.addEventListener('focus',refresh)
setInterval(refresh,15000)
reset()
render()