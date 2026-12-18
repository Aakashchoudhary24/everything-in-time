// Only the public project URL and publishable key belong here.
const projectURL = 'https://nyechcjlyclypmtlblya.supabase.co'
const publishableKey = 'sb_publishable_K5RfCV0AXkPelZ-lwtG2Fw_0JfA6MdH'
const configured = !!(projectURL && publishableKey)
const uuid = () => crypto.randomUUID()
let account, client, original, guest, dirty=false, running=false, version=null, change=0
let savedVersions={}, syncText='Saved on this device', ready=false
const colors={Peach:['#f5c6a7','#642e1e'],Sage:['#cdd5b9','#293f2b'],Butter:['#f4e4b3','#65481b'],Sky:['#c0d4df','#233f50'],Rose:['#efd1d1','#672e3f']}
const cats=['Travel','Music','Fitness','Wishlist','Home','Personal']
let goals=[
['Switzerland','Travel','alps','Take the train into the Swiss Alps. Stay in a little wooden chalet, wake up early and walk through the valley before breakfast.'],
['Learn to play the guitar','Music','guitar','Buy a natural wood acoustic and learn to play Here Without You from start to finish.'],
['Run a marathon','Fitness','shoe','42.195 km. I want to remember that first slow kilometre on the treadmill when I cross the finish line.','Peach'],
['Own a record player','Music','record','A turntable by the window and a small collection of albums I love enough to play all the way through.'],
['Buy a superbike','Wishlist','bike','A black superbike and a long stretch of coastal road.'],
['A home of my own','Home','home','Somewhere with a garden, a kitchen full of morning light and enough room for everyone to come over.','Sage'],
['Spring in Kyoto','Travel','kyoto','Walk through the old streets at dusk when the lanterns come on.'],
['Sail the Amalfi Coast','Travel','sail','Spend a day on the water, stopping at little towns along the coast.'],
['Write a book','Personal','','Put the stories I keep coming back to down on paper.','Butter']
].map(([title,cat,img,note,color])=>({title,cat,img:img?img+'.webp':'',note,color,x:50,y:50}))

let db
const skyRoot=document.querySelector('sky-nav').shadowRoot
const button=skyRoot.querySelector('#cloud'), menu=skyRoot.querySelector('dialog')
const boardPage=document.body.hasAttribute('data-board')
const starters=structuredClone(goals)
let taskState='',goalState='',cloudPromise
async function connectSky(){
 if(!cloudPromise)cloudPromise=import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm').then(async({createClient})=>{
  client=createClient(projectURL,publishableKey)
 }).catch(error=>{cloudPromise=null;throw error})
 await cloudPromise
 const {data,error}=await client.auth.getSession()
 if(error)throw error
 return data.session
}
function paintState(){
 const text=[taskState,goalState].filter(Boolean).join(' · ')||'Saved on this device'
 button.title=text+' · Sync and account'
 if(taskState||goalState)button.dataset.mark=[taskState,goalState].filter(Boolean).every(x=>x.endsWith('synced'))?'ok':'pending'
 menu.querySelector('output').textContent=text
}
window.taskStatus=msg=>{taskState=msg;paintState()}
function statusText(text,mark){
 syncText=text
 goalState=mark==='ok'?'Goals synced':'Goals: '+text
 paintState()
}
function stamp(g){
 if(!g.id)g.id=uuid()
 if(!g.rev)g.rev=uuid()
 return g
}
function starterId(g){
 return original.find(s=>s.img===g.img && (g.img||g.title===s.title))?.id
}
function normalize(list){
 const seen=new Set()
 return list.map(c=>{
  const g={...c}
  g.id=g.id||starterId(g)||uuid()
  if(seen.has(g.id))g.id=uuid()
  seen.add(g.id)
  return stamp(g)
 })
}
function checked(list){
 if(!Array.isArray(list)||!list.every(g=>g && typeof g.title==='string'&&typeof g.note==='string'&&typeof g.cat==='string'&&g.cat.trim().length>0&&g.cat.length<=40&&(!g.year||/^[1-9][0-9]{3}$/.test(String(g.year)))&&
  (!g.color||Object.hasOwn(colors,g.color))&& typeof g.img==='string'&&
  (!g.img||original.some(s=>s.img===g.img)||/^data:image\/(webp|png|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(g.img))&&
  (!g.id||typeof g.id==='string')&&(!g.rev||typeof g.rev==='string')))throw Error('Invalid board file.')
 return normalize(list)
}
function persistBoard(store){
 if(account)store.put({goals,dirty,version,savedVersions},'account:'+account.id)
 else store.put(goals,'goals')
}
function cache(){
 return new Promise((ok,fail)=>{
  const t=db.transaction('board','readwrite')
  persistBoard(t.objectStore('board'))
  t.oncomplete=ok
  t.onabort=()=>fail(Error('Browser storage full. Download a backup.'))
 })
}
function boardChanged(){
 change++
 goals.forEach(stamp)
 if(!account)return
 dirty=true
 statusText('Changes waiting to sync','pending')
 queueMicrotask(syncBoard)
}
function download(list){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify({cards:list})],{type:'application/json'}))
 link.download='everything-in-time-'+new Date().toISOString().slice(0,10)+'.json'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
function addMissing(local,cloud){
 const ids=new Set(cloud.map(g=>g.id))
 const added=[]
 for(const g of local){
  if(ids.has(g.id)){
   if(cloud.some(c=>c.id===g.id&&c.rev===g.rev))continue
   if(original.some(c=>c.id===g.id&&c.rev===g.rev))continue
   added.push({...g,id:uuid(),rev:uuid()})
  }else if(!original.some(c=>c.id===g.id&&c.rev===g.rev))added.push(g)
 }
 return [...added,...cloud]
}
// Apply local edits relative to the last acknowledged card revisions.
// Concurrent edits keep both versions. A deletion only removes an unchanged card.
function merge(local,remote,base){
 const byId=new Map(local.map(g=>[g.id,g]))
 const result=[]
 for(const r of remote){
  const l=byId.get(r.id), before=base[r.id]
  byId.delete(r.id)
  if(!l){if(r.rev!==before)result.push(r);continue}
  if(l.rev===before||l.rev===r.rev)result.push(r)
  else if(r.rev===before)result.push(l)
  else result.push({...l,id:uuid(),title:l.title+' (local copy)'},r)
 }
 return [...Array.from(byId.values()).filter(g=>g.rev!==base[g.id]),...result]
}
const revisions=list=>Object.fromEntries(list.map(g=>[g.id,g.rev]))
async function syncBoard(){
 if(!account||running||!ready)return
 if(boardPage&&dialog.open&&!dirty)return
 running=true
 const owner=account.id
 const table=()=>client.from('eit_boards')
 try{
  statusText('Syncing…','pending')
  const {data:head,error}=await table().select('revision').eq('owner_id',owner).maybeSingle()
  if(error)throw error
  if(head&&head.revision!==version){
   const {data,error}=await table().select('cards,revision').eq('owner_id',owner).single()
   if(error)throw error
   if(boardPage&&dialog.open){statusText('Close the card to finish syncing','pending');return}
   const remote=checked(data.cards)
   goals=dirty?merge(goals,remote,savedVersions):remote
   version=data.revision;savedVersions=revisions(remote)
   if(boardPage)render()
   await cache()
  }
  if(dirty||!head){
   const snapshot=structuredClone(goals),rev=uuid(),seq=change
   const body={owner_id:owner,revision:rev,cards:snapshot}
   const write=head?table().update(body).eq('owner_id',owner).eq('revision',version):table().insert(body)
   const {error}=await write.select('revision').single()
   if(error)throw error
   version=rev;savedVersions=revisions(snapshot);dirty=seq!==change
   await cache()
   if(dirty){setTimeout(syncBoard,50);return}
  }
  statusText('Synced','ok')
 }catch(e){
  statusText(e.code==='PGRST205'||e.code==='42P01'?'Set up the board table first.':'Sync paused. Retry when connected or sign in again.','pending')
 }finally{running=false}
}
async function activate(user){
 if(account||running)return
 ready=false;button.disabled=true;main.inert=true;$('#add').disabled=true
 try{
  const local=await new Promise((ok,fail)=>{
   const r=db.transaction('board').objectStore('board').get('account:'+user.id)
   r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)
  })
  guest=goals
  let first=local
  if(!first){
   const {data,error}=await client.from('eit_boards').select('cards,revision').eq('owner_id',user.id).maybeSingle()
   if(error)throw Error('Cannot read your cloud board. Check the setup and retry.')
   const cards=data?checked(data.cards):structuredClone(guest)
   first={goals:cards,version:data?.revision||null,dirty:!data,savedVersions:data?revisions(cards):{}}
  }
  account=user;goals=first.goals;dirty=first.dirty;version=first.version;savedVersions=first.savedVersions
  reset();render()
  if(dialog.open)dialog.close()
  ready=true
  await cache()
  await syncBoard()
 }finally{ready=true;button.disabled=false;main.inert=false;$('#add').disabled=false}
}
async function startBoard(value){
 original=goals.map((g,i)=>({...g,id:'starter-'+i,rev:'initial'}))
 goals=value?normalize(value):structuredClone(original)
 for(const g of goals){
  const o=original.find(c=>c.id===g.id)
  if(o&&['title','cat','note','img','color','x','y','liked','year','fit'].every(k=>g[k]===o[k]))g.rev=o.rev
 }
 render();button.disabled=false;ready=true
 
 if(!configured)return
 button.disabled=true
 try{
  const session=await connectSky()
  if(session&&!dialog.open)await activate(session.user)
 }catch(e){statusText('Cloud unavailable. Using this device only.','pending')}finally{button.disabled=false}
 if(location.hash==='#account'&&!dialog.open){history.replaceState(null,'',location.pathname);syncPanel()}
}

// Outside the board, refresh the signed-in cache only on explicit sync.
async function refreshGoals(user){
 if(boardPage){
  if(!account)await activate(user)
  else await syncBoard()
  return
 }
 const local=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('everythingintime',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('board')
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   db=req.result
   const read=db.transaction('board').objectStore('board').get('account:'+user.id)
   read.onsuccess=()=>resolve(read.result)
   read.onerror=()=>reject(read.error)
  }
 })
 try{
  original=starters.map((g,i)=>({...g,id:'starter-'+i,rev:'initial'}))
  if(!local){
   const {data,error}=await client.from('eit_boards').select('cards,revision').eq('owner_id',user.id).maybeSingle()
   if(error)throw error
   if(!data){goalState='No cloud board yet';paintState();return}
   goals=checked(data.cards);version=data.revision;savedVersions=revisions(goals);dirty=false
   account=user;await cache();statusText('Synced','ok')
  }else{
   ;({goals,version,savedVersions,dirty}=local)
   account=user;ready=true;await syncBoard()
  }
 }finally{ready=false;account=null;db.close()}
}
function action(parent,name,fn){
 const b=document.createElement('button')
 b.textContent=name;b.onclick=fn;parent.append(b);return b
}
async function syncPanel(){
 const out=menu.querySelector('output'),message=menu.querySelector('p'),actions=menu.querySelector('#actions'),box=menu.querySelector('#backup')
 actions.replaceChildren();box.replaceChildren();message.textContent=''
 if(!menu.open)menu.showModal()
 out.textContent='Connecting…'
 let session
 try{session=await connectSky();paintState()}catch{out.textContent='Cloud unavailable. Reconnect and try again.'}
 if(session){
  if(!goalState&&!taskState)out.textContent='Signed in'
  message.textContent=session.user.email+' · Tasks, jobs and goals sync with this account.'
  action(actions,'Sync now',async()=>{
   actions.inert=true;out.textContent='Syncing…'
   try{
    await Promise.all([window.syncTasks(),refreshGoals(session.user)])
    paintState()
   }catch{out.textContent='Could not finish syncing. Please retry.'}
   finally{actions.inert=false}
  }).className='primary'
  if(boardPage&&account)action(actions,'Import local goals',()=>{
   const list=addMissing(guest,goals)
   if(list.length===goals.length){out.textContent='No new device goals.';return}
   if(confirm('Add '+(list.length-goals.length)+' local cards to your cloud board?')){goals=list;save()}
  })
  action(actions,'Sign out',async()=>{
   if(running||dirty){out.textContent='Finish syncing before signing out.';return}
   const {error}=await client.auth.signOut({scope:'local'})
   if(error){out.textContent=error.message;return}
   location.reload()
  })
 }else if(client){
  message.textContent='Use the same account on each device to sync tasks, jobs and goals. Guest records stay separate until you import them.'
  actions.innerHTML='<form style="padding:0;width:100%"><label>Email<input name="email" type="email" autocomplete="email" required></label><label>Password<input name="password" type="password" autocomplete="current-password" minlength="8" required></label><div class="row"><button class="primary">Sign in</button><button value="create">Create account</button></div></form>'
  const form=actions.querySelector('form')
  form.onsubmit=async e=>{
   e.preventDefault()
   const create=e.submitter?.value==='create'
   form.inert=true;out.textContent='Connecting…'
   try{
    const details={email:form.email.value.trim(),password:form.password.value}
    const {data,error}=create?await client.auth.signUp(details):await client.auth.signInWithPassword(details)
    if(error)throw error
    if(!data.session){out.textContent='Open the confirmation link in your email, then return to this page to sign in.';return}
    location.reload()
   }catch(e){out.textContent=e.message}finally{form.inert=false}
  }
 }else message.textContent=configured?'Reload to reconnect to the cloud.':'Cloud sync needs Supabase setup. To move goals now, download a backup and import it on your other device. Photos are included.'
 if(!boardPage)return
 action(box,'Download goal backup',()=>download(goals))
 const file=document.createElement('input');file.type='file';file.accept='.json';file.hidden=true
 action(box,'Import goal backup',()=>file.click())
 file.onchange=async()=>{
  try{
   const list=checked(JSON.parse(await file.files[0].text()).cards)
   if(confirm('Replace the current board with '+list.length+' cards? Download a backup first if needed.')){
    goals=list.map(g=>({...g,rev:uuid()}));reset();save();menu.close()
   }
  }catch{out.textContent='Could not open that backup.'}
 }

}
button.onclick=syncPanel
if(boardPage){
button.disabled=true
window.addEventListener('online',syncBoard)
window.addEventListener('focus',syncBoard)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncBoard()})
setInterval(()=>{if(!document.hidden)syncBoard()},30000)

}
window.skyClient=()=>client
