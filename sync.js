// Only the public project URL and publishable key belong here.
const projectURL = 'https://nyechcjlyclypmtlblya.supabase.co'
const publishableKey = 'sb_publishable_K5RfCV0AXkPelZ-lwtG2Fw_0JfA6MdH'
const configured = !!(projectURL && publishableKey)
const uuid = () => crypto.randomUUID()
let account, client, original, guest, dirty=false, running=false, version=null, change=0
let savedVersions={}, syncText='Saved on this device', ready=false
const cloudIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 19H6A5 5 0 0 1 5 9.1a7 7 0 0 1 13.4-.7A5.4 5.4 0 0 1 18 19H7Z"/></svg>'
const button=document.getElementById('sync')
button.innerHTML=cloudIcon
button.disabled=true
function statusText(text,mark){
 syncText=text
 button.title=text+' · Sync and backup'
 if(mark)button.dataset.mark=mark
 else delete button.dataset.mark
 const out=document.querySelector('#syncPanel output')
 if(out)out.textContent=text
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
 if(dialog.open&&!$('#syncPanel')&&!dirty)return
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
   if(dialog.open&&!$('#syncPanel')){statusText('Close the card to finish syncing','pending');return}
   const remote=checked(data.cards)
   goals=dirty?merge(goals,remote,savedVersions):remote
   version=data.revision;savedVersions=revisions(remote)
   render();await cache()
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
  syncBoard()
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
 button.onclick=syncPanel
 if(!configured)return
 button.disabled=true
 try{
  const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')
  client=createClient(projectURL,publishableKey)
  const {data}=await client.auth.getSession()
  if(data.session&&!dialog.open)await activate(data.session.user)
 }catch(e){statusText('Cloud unavailable. Using this device only.','pending')}finally{button.disabled=false}
 if(location.hash==='#account'&&!dialog.open){history.replaceState(null,'',location.pathname);syncPanel()}
}
function syncPanel(){
 panel.innerHTML='<section id="syncPanel" class="pad"><h2>Sync and backup</h2><output aria-live="polite"></output><p></p><div id="actions" class="row"></div><div class="row" id="backup"></div></section>'
 const message=$('#syncPanel p'),actions=$('#actions'),out=$('#syncPanel output')
 out.textContent=syncText
 if(account){
  message.textContent=account.email+' · Changes sync automatically. Your original device board stays separate.'
  btn(actions,'Sync now','Sync now',syncBoard).className='primary'
  btn(actions,'Import local goals','Import local goals',()=>{
   const list=addMissing(guest,goals)
   if(list.length===goals.length){out.textContent='No new device goals.';return}
   if(confirm('Add '+(list.length-goals.length)+' local cards to your cloud board?')){goals=list;save()}
  })
  btn(actions,'Sign out','Sign out',async()=>{
   if(running||dirty){out.textContent='Finish syncing before signing out.';return}
   const {error}=await client.auth.signOut({scope:'local'})
   if(error){out.textContent=error.message;return}
   location.reload()
  })
 }else if(client){
  message.textContent='Sign in on both devices. Your first sign-in copies this board to a new cloud account. Existing cloud boards open separately.'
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
    await activate(data.session.user)
   }catch(e){out.textContent=e.message}finally{form.inert=false}
  }
 }else message.textContent=configured?'Reload to reconnect to the cloud.':'Cloud sync needs Supabase setup. To move goals now, download a backup and import it on your other device. Photos are included.'
 const box=$('#backup')
 btn(box,'Download backup','Download backup',()=>download(goals))
 const file=document.createElement('input');file.type='file';file.accept='.json';file.hidden=true
 btn(box,'Import backup','Import backup',()=>file.click())
 file.onchange=async()=>{
  try{
   const list=checked(JSON.parse(await file.files[0].text()).cards)
   if(confirm('Replace the current board with '+list.length+' cards? Download a backup first if needed.')){
    goals=list.map(g=>({...g,rev:uuid()}));reset();save();dialog.close()
   }
  }catch{out.textContent='Could not open that backup.'}
 }
 show()
}
window.addEventListener('online',syncBoard)
window.addEventListener('focus',syncBoard)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncBoard()})
setInterval(()=>{if(!document.hidden)syncBoard()},30000)

