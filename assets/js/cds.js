const hasText=x=>typeof x==='string'&&x.trim().length>0
const validDay=d=>/^\d{4}-\d\d-\d\d$/.test(d.date)&&
 Array.isArray(d.briefs)&&d.briefs.length&&d.briefs.every(b=>
  [b.topic,b.title,b.summary,b.source,b.url].every(hasText)&&new URL(b.url).protocol==='https:')&&
 Array.isArray(d.quiz)&&d.quiz.length&&d.quiz.every(q=>
  hasText(q.question)&&hasText(q.why)&&Array.isArray(q.options)&&q.options.length===4&&
  q.options.every(hasText)&&Number.isInteger(q.answer)&&q.answer>=0&&q.answer<4)
export function validateCDS(data){
 if(!Array.isArray(data.days)||!data.days.length||data.updated!==data.days[0].date||
    !data.days.every(validDay))throw Error('Invalid CDS briefing')
 return data
}

let selected
const attempts=new Map()
export function renderCDS(root,feed,refresh,esc,today){
 const days=feed.data?.days||[]
 const day=days.find(d=>d.date===selected)||days[0]
 root.innerHTML=`<section class="cds">
  <div class="row spread"><h2>CDS Intelligence</h2><div class="row">
   ${day?`<select aria-label="Briefing date">${days.map(d=>`<option ${d===day?'selected':''}>${d.date}</option>`).join('')}</select>`:''}
   <button id="refresh" ${feed.busy?'disabled':''}>Refresh</button></div></div>
  <p role="status">${esc(feed.warning|| (feed.busy?'Checking for updates…':day?.date===today?'Today’s briefing':day===days[0]?'Latest available briefing':'Past briefing'))}</p>
  <div class="briefs"></div><div id="practice"></div></section>`
 root.querySelector('#refresh').onclick=refresh
 if(!day)return
 root.querySelector('select').onchange=e=>{selected=e.target.value===days[0].date?null:e.target.value;renderCDS(root,feed,refresh,esc,today)}
 root.querySelector('.briefs').innerHTML=day.briefs.map(b=>`<article>
  <small>${esc(b.topic)}</small><h3>${esc(b.title)}</h3><p>${esc(b.summary)}</p>
  <a target="_blank" rel="noopener noreferrer" href="${esc(b.url)}">${esc(b.source)} ↗</a></article>`).join('')
 const key='sky-cds-'+day.date
 const signature=JSON.stringify(day.quiz)
 let state=attempts.get(key)
 if(!state)try{state=JSON.parse(localStorage.getItem(key))}catch{}
 if(state?.signature!==signature||!Array.isArray(state.picks))state={signature,picks:[]}
 attempts.set(key,state)
 const picks=state.picks
 const box=root.querySelector('#practice')
 function draw(){
  const score=day.quiz.filter((q,i)=>q.answer===picks[i]).length
  const count=day.quiz.filter((q,i)=>picks[i]!=null).length
  box.innerHTML=`<div class="row spread"><h2>Practice</h2><span aria-live="polite">${score} correct · ${count}/${day.quiz.length} answered</span></div>
   <progress aria-label="Quiz progress" max="${day.quiz.length}" value="${count}"></progress>
   ${day.quiz.map((q,i)=>`<fieldset><legend>${i+1}. ${esc(q.question)}</legend><div class="choices">
   ${q.options.map((o,j)=>`<button data-q="${i}" data-option="${j}" ${picks[i]==null?'':'disabled'}
    class="${picks[i]==null?'':j===q.answer?'right':j===picks[i]?'wrong':''}">${'ABCD'[j]}. ${esc(o)}</button>`).join('')}</div>
   ${picks[i]==null?'':`<p role="status">${picks[i]===q.answer?'Correct.':'Answer '+ 'ABCD'[q.answer]+'.'} ${esc(q.why)}</p>`}</fieldset>`).join('')}
   ${count?'<button id="retry">Reset quiz</button>':''}`
 }
 box.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.id==='retry')picks.length=0
  else picks[+b.dataset.q]=+b.dataset.option
  try{localStorage.setItem(key,JSON.stringify(state))}catch{}
  draw()
  if(b.id==='retry')box.scrollIntoView()
 }
 draw()
}
