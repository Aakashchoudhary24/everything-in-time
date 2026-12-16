const $=s=>document.querySelector(s), main=$('main'), dialog=$('dialog'), panel=$('#content'), query=$('#find input')
const paths={
photos:'M2 3h8v11H2zM14 3h8v6h-8zM14 13h8v8h-8zM2 18h8v3H2z',
heart:'M20.6 5.8a5.5 5.5 0 0 0-7.8 0l-.8.8-.8-.8a5.5 5.5 0 0 0-7.8 7.8L12 22l8.6-8.4a5.5 5.5 0 0 0 0-7.8Z',
search:'M17 17l5 5M19 10.7a8.3 8.3 0 1 1-16.6 0 8.3 8.3 0 0 1 16.6 0',
close:'M5 5l14 14M5 19L19 5',
grid:'M2 2h8v8H2zM14 2h8v8h-8zM2 14h8v8H2zM14 14h8v8h-8z',
list:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13'}
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[n]+'"/></svg>'
$('#sun').innerHTML=Array.from({length:18},(_,i)=>'<path transform="rotate('+i*20+' 25 25)" d="M25 17L25 '+(i%2?4:2)+'"/>').join('')
$('#search').innerHTML=icon('search')
$('.close').innerHTML=$('#find button').innerHTML=icon('close')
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
let filter='All goals',view='photos',db, timer
const mobile=matchMedia('(max-width:740px)'), motion=matchMedia('(prefers-reduced-motion:no-preference)')
const btn=(el,name,html,fn,active)=>{let b=document.createElement('button');b.type='button';b.ariaLabel=name;b.innerHTML=html;b.onclick=fn;if(active!==undefined){b.classList.toggle('active',active);b.setAttribute('aria-pressed',active)}el.append(b);return b}
function flash(s){clearTimeout(timer);$('#message').textContent=s;timer=setTimeout(()=>$('#message').textContent='',4000)}
function save(){
 boardChanged()
 render()
 try{let t=db.transaction('board','readwrite');persistBoard(t.objectStore('board'));t.onabort=()=>flash('Could not save. Check browser storage.')}
 catch{flash('Storage unavailable. Changes are temporary.')}
}
function init(){
 try{
 let req=indexedDB.open('everythingintime',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('board')
 req.onsuccess=()=>{db=req.result;let read=db.transaction('board').objectStore('board').get('goals');read.onsuccess=()=>{startBoard(read.result)};read.onerror=()=>render()}
 req.onerror=()=>{render();flash('Browser storage is unavailable.')}
 }catch{render()}
}
const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.remove('wait');observer.unobserve(e.target)}}),{rootMargin:'0px 0px 35px'})
const years=$('#years')
const categories=()=>[...new Set([...cats,...goals.map(g=>g.cat)])]
const caption=g=>g.cat+(g.year?' · '+g.year:'')
years.onchange=()=>render()
try{const v=localStorage.getItem('eit-layout');if(['grid','photos','list'].includes(v))view=v}catch{}
function render(){
 observer.disconnect()
 $('#filters').replaceChildren();$('#views').replaceChildren()
 const previous=years.value
 const values=[...new Set(goals.map(g=>g.year).filter(Boolean).map(String))].sort()
 years.replaceChildren(new Option('All years',''),...values.map(y=>new Option(y,y)),new Option('No year','none'))
 if(previous==='none'||values.includes(previous))years.value=previous
 if(!['All goals','Favourites'].includes(filter)&&!goals.some(g=>g.cat===filter))filter='All goals'
 for(let f of ['All goals',...categories().filter(c=>goals.some(g=>g.cat===c)),'Favourites']){
 const tab=btn($('#filters'),f,f==='Favourites'?icon('heart'):'',()=>{filter=f;render()},filter===f)
 tab.append(document.createTextNode(f))
 }
 const selected=$('#filters .active')
 if(selected)$('#filters').scrollLeft=Math.max(0,selected.offsetLeft-$('#filters').offsetLeft-$('#filters').clientWidth+selected.offsetWidth+8)
 for(const [v,label] of Object.entries({photos:'Original proportions',grid:'Bento grid',list:'List view'})){
  const control=btn($('#views'),label,icon(v),()=>{view=v;try{localStorage.setItem('eit-layout',v)}catch{}render()},view===v)
  control.title=label
 }
 main.className=view;main.replaceChildren()
 const shown=goals.filter(g=>(!years.value||(years.value==='none'?!g.year:String(g.year)===years.value))&&(filter==='All goals'||g.cat===filter||filter==='Favourites'&&g.liked)&&(g.title+' '+g.note+' '+g.cat).toLowerCase().includes(query.value.toLowerCase().trim()))
 if(!shown.length){main.innerHTML='<div class="empty"><h2></h2></div>';$('.empty h2').textContent=query.value||years.value?'No matching goals':filter==='Favourites'?'Tap a heart to save a favourite':'Your first goal starts here';if(goals.length)btn($('.empty'),'Clear filters','Clear filters',()=>{reset();render()});else btn($('.empty'),'Add goal','Add goal',()=>edit());return}
 const masonry=mobile.matches&&view!=='list', heights=[0,0]
 if(masonry)main.innerHTML='<div class="col"></div><div class="col"></div>'
 shown.forEach((g,i)=>{
 const a=document.createElement('article'),col=heights[0]<=heights[1]?0:1
 if(masonry){let h=view==='photos'?45/(g.color ? .84:g.ratio||1):g.color?54:[69,56,63,51,60][i%5];a.style.setProperty('--height',h+'vw');heights[col]+=h;main.children[col].append(a)}else main.append(a)
 if(g.color){a.className='paper'+(g.img?'':' blank');a.style.setProperty('--bg',colors[g.color][0]);a.style.setProperty('--tone',colors[g.color][1])}
 if(view==='photos'){
   const ratio=g.color?(i%2 ? .88:1.08):Number(g.ratio)||1
   a.style.setProperty('--ratio',ratio)
 }
 if(g.fit==='fit'&&!g.color)a.classList.add('fit')
 const b=btn(a,g.title,'<small></small><span class="title"></span>',()=>detail(g,a));b.className='open'
 b.querySelector('small').textContent=caption(g);b.querySelector('.title').textContent=g.title
 if(g.img){let img=new Image;img.className='cover'
 if(view==='photos'&&!g.color)img.onload=()=>a.style.setProperty('--ratio',img.naturalWidth/img.naturalHeight)
 img.src=g.img;img.alt='';img.style.objectPosition=g.x+'% '+g.y+'%';b.prepend(img)}
 btn(a,'Favourite '+g.title,icon('heart'),()=>{g.liked=!g.liked;g.rev=uuid();save()},!!g.liked).classList.add('heart')
 if(motion.matches&&a.getBoundingClientRect().top>innerHeight){a.classList.add('wait');observer.observe(a)}
 })
}
function show(anchor){
 dialog.showModal();dialog.scrollTop=0
 if(!motion.matches)return
 let x=0,y=24
 if(anchor){const r=anchor.getBoundingClientRect();x=r.left+r.width/2-innerWidth/2;y=r.top+r.height/2-innerHeight/2}
 dialog.animate([{transform:'translate('+x+'px,'+y+'px) scale('+(anchor?.nodeType?'.55':'.96')+')',opacity:.4},{transform:'none',opacity:1}],{duration:350,easing:'cubic-bezier(.2,.75,.3,1)'})
}
function detail(g,a){
 panel.innerHTML='<section class="pad"><small></small><h2></h2><p></p><div class="row"></div></section>'
 if(g.img){let im=new Image;im.className='detail';im.src=g.img;im.alt='';im.style.objectPosition=g.x+'% '+g.y+'%';if(g.color){im.style.objectFit='contain';im.style.mixBlendMode='multiply';im.style.height='26vh';panel.style.background=colors[g.color][0]}panel.prepend(im)}
 panel.querySelector('small').textContent=caption(g);panel.querySelector('h2').textContent=g.title;panel.querySelector('p').textContent=g.note
 const row=panel.querySelector('.row')
 btn(row,'Edit goal','Edit goal',()=>edit(g)).className='primary'
 btn(row,'Favourite',icon('heart')+'<span></span>',()=>{g.liked=!g.liked;g.rev=uuid();save();detail(g)}).querySelector('span').textContent=g.liked?'Unfavourite':'Favourite'
 if(!dialog.open)show(a)
}
function reset(){years.value='';filter='All goals';query.value='';$('#find').hidden=true}
function edit(old){
 panel.style.background=''
 const g=old?{...old}:{title:'',cat:'Personal',note:'',img:'',color:'Peach',x:50,y:50}
 panel.innerHTML=`<form><h2>${old?'Edit goal':'Add a goal'}</h2>
 <label>Goal<input required maxlength="100" name="goal" placeholder="What would you love to do?"></label>
 <div class="row fields"><label>Category<select name="category"></select></label>
 <label>Year (optional)<input name="year" inputmode="numeric" maxlength="4" pattern="[1-9][0-9]{3}" title="Enter a four-digit year or leave blank" placeholder="Any year"></label></div>
 <label id="custom" hidden>New category<input name="customCat" maxlength="40" placeholder="e.g. Adventure"></label>
 <label>Note<textarea rows="3" placeholder="Why it matters, ideas, little details…"></textarea></label>
 <div class="row upload"><label>Cover photo<input type="file" accept="image/*"></label><button type="button" id="paste">Paste image</button></div>
 <div id="pasteHelp" role="status">Or copy an image and press Ctrl+V or ⌘V.</div>
 <div id="picture"><button type="button" id="remove">Remove cover</button><img alt="Cover preview" id="preview">
 <label id="framing">Bento grid framing<select name="framing"><option value="fill">Fill card · crop to fit</option><option value="fit">Fit full image · keep borders</option></select></label>
 <div class="row" id="position"><label>Horizontal focus<input type="range" aria-label="Horizontal focus"></label><label>Vertical focus<input type="range" aria-label="Vertical focus"></label></div></div>
 <label id="tint">Paper colour<select>${Object.keys(colors).map(c=>'<option>'+c+'</option>').join('')}</select></label>
 <label>Board position<select name="place"></select></label>
 <div class="row"><button class="primary">Save goal</button></div></form>`
 const f=$('form'),preview=$('#preview'),tint=$('#tint select'),[x,y]=f.querySelectorAll('[type=range]'),file=$('[type=file]')
 const options=categories()
 options.forEach(c=>f.category.add(new Option(c,c)))
 f.category.add(new Option('+ New category',''))
 f.category.onchange=()=>{
  const custom=!f.category.value
  $('#custom').hidden=!custom;f.customCat.required=custom
  if(custom)f.customCat.focus()
 }
 f.customCat.oninput=()=>f.customCat.setCustomValidity('')
 f.year.value=g.year||''
 const rest=goals.filter(c=>c!==old)
 f.place.add(new Option('1 · First','0'))
 rest.forEach((card,i)=>f.place.add(new Option((i+2)+' · After '+card.title,i+1)))
 f.place.value=old?goals.indexOf(old):0
 f.elements.framing.value=g.fit||'fill'
 f.elements.framing.onchange=refresh
 f.goal.value=g.title;f.category.value=g.cat;$('textarea').value=g.note;tint.value=g.color||'Peach'
 function refresh(){
 $('#picture').hidden=!g.img;$('#tint').hidden=!!g.img&&!g.color
 $('#framing').hidden=!!g.color
 const contain=g.color||f.elements.framing.value==='fit'
 $('#position').style.display=contain?'none':'flex'
 if(g.img)preview.src=g.img
 preview.style.objectFit=contain?'contain':'cover'
 x.value=g.x;y.value=g.y;preview.style.objectPosition=g.x+'% '+g.y+'%'
 }
 x.oninput=y.oninput=()=>{g.x=x.value;g.y=y.value;refresh()}
 $('#remove').onclick=()=>{g.img='';g.color=tint.value;file.value='';refresh()}
 file.onchange=()=>{if(file.files.length)loadPhoto(file.files[0])}
 f.onpaste=e=>{
  const photo=Array.from(e.clipboardData?.files||[]).find(item=>item.type.startsWith('image/'))
  if(photo){e.preventDefault();loadPhoto(photo)}
 }
 $('#paste').onclick=async()=>{
  try{
   for(const item of await navigator.clipboard.read()){
    const type=item.types.find(t=>t.startsWith('image/'))
    if(type)return loadPhoto(await item.getType(type))
   }
   $('#pasteHelp').textContent='Choose Copy image on the photo, then paste again.'
  }catch{$('#pasteHelp').textContent='Use Ctrl+V or ⌘V inside this form, or choose a file.';f.goal.focus()}
 }
 async function loadPhoto(photo){
 if(file.disabled)return
 const help=f.querySelector('#pasteHelp'),remove=f.querySelector('#remove')
 help.textContent='Preparing cover…'
 const submit=f.querySelector('.primary');submit.disabled=true;remove.disabled=true;file.disabled=true
 try{
 const im=await createImageBitmap(photo),canvas=document.createElement('canvas'),ratio=Math.min(1,1600/Math.max(im.width,im.height))
 canvas.width=Math.max(1,Math.round(im.width*ratio));canvas.height=Math.max(1,Math.round(im.height*ratio));canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height);im.close()
 if(!f.isConnected)return
 g.ratio=canvas.width/canvas.height;help.textContent='Cover ready. Original proportions shows the whole photo.'
 g.img=canvas.toDataURL('image/webp',.88);g.color=null;g.x=g.y=50;refresh()
 }catch{alert('Could not open that photo. Try a JPG or PNG.')}
 finally{submit.disabled=false;remove.disabled=false;file.disabled=false;file.value=''}
 }
 if(old)btn(f.lastElementChild,'Delete goal','Delete goal',()=>{if(confirm('Delete this goal and its note?')){goals.splice(goals.indexOf(old),1);dialog.close();reset();save()}})
 f.onsubmit=e=>{e.preventDefault();if(!f.goal.value.trim()){f.goal.focus();return}
 if(file.disabled)return
 const cat=f.category.value||f.customCat.value.trim()
 if(!cat||['all goals','favourites'].includes(cat.toLowerCase())){
  f.customCat.setCustomValidity('Choose a different category name.');f.customCat.reportValidity();return
 }
 g.year=f.year.value;g.fit=f.elements.framing.value
 g.title=f.goal.value.trim();g.note=$('textarea').value;g.cat=options.find(c=>c.toLowerCase()===cat.toLowerCase())||cat;if(g.color)g.color=tint.value
 g.rev=uuid();goals=rest;goals.splice(Number(f.place.value),0,g)
 dialog.close();reset();save();if(!old)scrollTo(0,0)}
 refresh();if(!dialog.open)show();dialog.scrollTop=0;f.goal.focus()
}
dialog.onclose=()=>{if(account)setTimeout(syncBoard,100);panel.replaceChildren();panel.style.background=''}
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
$('.close').onclick=()=>dialog.close()
$('#add').onclick=()=>edit()
$('#search').onclick=$('#find button').onclick=()=>{const box=$('#find');box.hidden=!box.hidden;if(!box.hidden)query.focus();else{query.value='';render()}}
query.oninput=render;query.onkeydown=e=>{if(e.key==='Escape')$('#find button').click()}
$('#back').onclick=e=>{
 e.preventDefault()
 window.scrollTo({top:0,left:0,behavior:motion.matches?'smooth':'instant'})
}
mobile.onchange=render;init()
