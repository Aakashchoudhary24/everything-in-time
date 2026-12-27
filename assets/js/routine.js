import {routineStore} from './plate.js'
const $=id=>document.getElementById(id)
const ist=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'})
const start='2026-12-27',end='2027-04-10'
let today=ist.format(new Date()),day=today
const offset=d=>Math.round((Date.parse(d)-Date.parse(start))/86400000)
const shift=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
const label=d=>new Date(d+'T12:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})
const hours=m=>Number((m/60).toFixed(2))+'h'
const plan=[
 ['06:30','Wake up'],['07:00','Gym',60,'physical'],['08:00','Morning routine'],
 ['08:30','DSA',120,'tech'],['10:30','Break'],['11:00','Python / Backend / Boot.dev',120,'tech'],
 ['13:00','Lunch & rest'],['15:00','CDS preparation',240,'cds'],['19:00','Break'],
 ['19:30','Walk & run',60,'physical'],['20:30','Dinner'],
 ['21:00','Project',60,'tech'],['22:00','CDS & tech revision',60,'review'],['23:00','Lights out']
]
// One stable UUID per day and time slot lets different devices edit separate blocks.
const id=(d,i)=>'a71e9300-4750-4000-8000-'+d.replaceAll('-','')+String(i).padStart(4,'0')
function summary(d,values){
 const totals={tech:0,cds:0,physical:0,review:0,count:0,minutes:[]}
 plan.forEach(([,,max,group],i)=>{
  const m=Math.max(0,Math.min(max||1,Number(values.get(id(d,i)))||0))
  totals.minutes.push(m)
  if(m===(max||1))totals.count++
  if(group)totals[group]+=m
 })
 totals.academic=totals.tech+totals.cds+totals.review
 totals.total=totals.academic+totals.physical
 return totals
}
function bar(name,m,target){
 return '<div class="pair"><span>'+name+'</span><b>'+hours(m)+' / '+hours(target)+'</b></div><progress aria-label="'+name+'" max="'+target+'" value="'+m+'"></progress>'
}
function build(){
 $('tasks').innerHTML=plan.map(([time,title,max],i)=>{
  const options=max?Array.from({length:max/15+1},(_,n)=>'<option value="'+n*15+'">'+(n?hours(n*15):'0h')+'</option>').join(''):''
  return '<div class="slot"><label><input type="checkbox" data-i="'+i+'"><time>'+time+'</time><span>'+title+'</span></label>'+(max?'<select data-i="'+i+'" aria-label="'+time+' hours logged">'+options+'</select>':'')+'</div>'
 }).join('')
}
function render(){
 const values=new Map(routineStore.list().map(t=>[t.id,t.minutes]))
 const s=summary(day,values)
 $('heading').textContent=label(day)
 $('pick').min=start
 $('pick').max=today
 $('pick').value=day
 $('prev').disabled=day<=start
 $('next').disabled=day>=today
 $('count').textContent=s.count+' / '+plan.length+' done'
 document.querySelectorAll('.slot').forEach((row,i)=>{
  const box=row.querySelector('input'),select=row.querySelector('select')
  if(plan[i][0]==='21:00')row.querySelector('span').textContent=offset(day)%2?'Project':'CS fundamentals'
  box.checked=s.minutes[i]===(plan[i][2]||1)
  box.indeterminate=!!s.minutes[i]&&!box.checked
  if(select)select.value=s.minutes[i]
 })
 $('daily').innerHTML=bar(Math.round(s.total/720*100)+'%',s.total,720)+bar('Academic',s.academic,600)+bar('Physical training',s.physical,120)
 const goals=[['tech','Tech',5],['cds','CDS',4],['review','Revision',1],['academic','Academic',10],['physical','Physical training',2]]
 const totals=Object.fromEntries(goals.map(([k])=>[k,0]))
 let history=''
 for(let d=today;d>=start;d=shift(d,-1)){
  const stats=summary(d,values)
  if(d<=end)for(const [k] of goals)totals[k]+=stats[k]
  if(!$('log').hidden)history+='<button data-date="'+d+'"><span>'+label(d)+'</span><span>'+stats.count+'/'+plan.length+' done</span><b>'+hours(stats.total)+'</b></button>'
 }
 $('entries').innerHTML=history
 const days=offset(end)+1
 $('elapsed').textContent=today>end?'Finished':'Day '+(offset(today)+1)+' / '+days
 $('goals').innerHTML=goals.map(([k,name,h])=>bar(name,totals[k],h*days*60)).join('')
 const active=[...document.querySelectorAll('li[data-start]')].filter(li=>li.dataset.start<=day).pop()
 document.querySelectorAll('li[data-start]').forEach(li=>li.classList.toggle('current',li===active&&day<=end))
}
function select(d){
 if(d>=start&&d<=today)day=d
 render()
}
$('tasks').onchange=({target:t})=>{
 const i=Number(t.dataset.i)
 const minutes=t.type==='checkbox'?(t.checked?(plan[i][2]||1):0):Number(t.value)
 routineStore.save({id:id(day,i),date:day,time:plan[i][0],minutes})
}
$('pick').onchange=e=>select(e.target.value)
$('prev').onclick=()=>select(shift(day,-1))
$('next').onclick=()=>select(shift(day,1))
$('today').onclick=()=>select(today)
$('past').onclick=()=>{
 $('log').hidden=!$('log').hidden
 $('past').setAttribute('aria-expanded',!$('log').hidden)
 render()
}
$('entries').onclick=e=>{
 const d=e.target.closest('button')?.dataset.date
 if(d){$('past').click();select(d)}
}
function refresh(){
 const now=ist.format(new Date())
 if(day===today)day=now
 today=now
 render()
}
window.addEventListener('routinedata',refresh)
window.addEventListener('focus',refresh)
setInterval(()=>{if(today!==ist.format(new Date()))refresh()},10000)
build()
render()
