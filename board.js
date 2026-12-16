const $=s=>document.querySelector(s), main=$('main'), dialog=$('dialog'), panel=$('#content'), query=$('#find input')
const paths={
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
let filter='All goals',view='grid',db, timer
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
function render(){
 observer.disconnect()
 $('#filters').replaceChildren();$('#views').replaceChildren()
 for(let f of ['All goals',...cats.filter(c=>goals.some(g=>g.cat===c)),'Favourites']){
 btn($('#filters'),f,f==='Favourites'?icon('heart')+f:f,()=>{filter=f;render()},filter===f)
 }
 const selected=$('#filters .active')
 if(selected)$('#filters').scrollLeft=Math.max(0,selected.offsetLeft-$('#filters').offsetLeft-$('#filters').clientWidth+selected.offsetWidth+8)
 for(let v of ['grid','list'])btn($('#views'),v+' view',icon(v),()=>{view=v;render()},view===v)
 main.className=view;main.replaceChildren()
 const shown=goals.filter(g=>(filter==='All goals'||g.cat===filter||filter==='Favourites'&&g.liked)&&(g.title+' '+g.note+' '+g.cat).toLowerCase().includes(query.value.toLowerCase().trim()))
 if(!shown.length){main.innerHTML='<div class="empty"><h2></h2></div>';$('.empty h2').textContent=query.value?'No matching goals':filter==='Favourites'?'Tap a heart to save a favourite':'Your first goal starts here';btn($('.empty'),'Add goal','Add goal',()=>edit());return}
 const masonry=mobile.matches&&view==='grid', heights=[0,0]
 if(masonry)main.innerHTML='<div class="col"></div><div class="col"></div>'
 shown.forEach((g,i)=>{
 const a=document.createElement('article'),col=heights[0]<=heights[1]?0:1
 if(masonry){let h=g.color?54:[69,56,63,51,60][i%5];a.style.setProperty('--height',h+'vw');heights[col]+=h;main.children[col].append(a)}else main.append(a)
 if(g.color){a.className='paper'+(g.img?'':' blank');a.style.setProperty('--bg',colors[g.color][0]);a.style.setProperty('--tone',colors[g.color][1])}
 const b=btn(a,g.title,'<small></small><span class="title"></span>',()=>detail(g,a));b.className='open'
 b.querySelector('small').textContent=g.cat;b.querySelector('.title').textContent=g.title
 if(g.img){let img=new Image;img.className='cover';img.src=g.img;img.alt='';img.style.objectPosition=g.x+'% '+g.y+'%';b.prepend(img)}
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
 panel.querySelector('small').textContent=g.cat;panel.querySelector('h2').textContent=g.title;panel.querySelector('p').textContent=g.note
 const row=panel.querySelector('.row')
 btn(row,'Edit goal','Edit goal',()=>edit(g)).className='primary'
 btn(row,'Favourite',icon('heart')+'<span></span>',()=>{g.liked=!g.liked;g.rev=uuid();save();detail(g)}).querySelector('span').textContent=g.liked?'Unfavourite':'Favourite'
 if(!dialog.open)show(a)
}
function reset(){filter='All goals';query.value='';$('#find').hidden=true}
function edit(old){
 panel.style.background=''
 const g=old?{...old}:{title:'',cat:'Personal',note:'',img:'',color:'Peach',x:50,y:50}
 panel.innerHTML=`<form><h2>${old?'Edit goal':'Add a goal'}</h2>
 <label>Goal<input required maxlength="100" name="goal" placeholder="What would you love to do?"></label>
 <label>Category<select name="category">${cats.map(c=>'<option>'+c+'</option>').join('')}</select></label>
 <label>Note<textarea rows="3" placeholder="Why it matters, ideas, little details…"></textarea></label>
 <label>Cover photo<input type="file" accept="image/*"></label>
 <div id="picture"><button type="button" id="remove">Remove cover</button><img alt="Cover preview" id="preview">
 <div class="row" id="position"><label>Horizontal focus<input type="range" aria-label="Horizontal focus"></label><label>Vertical focus<input type="range" aria-label="Vertical focus"></label></div></div>
 <label id="tint">Paper colour<select>${Object.keys(colors).map(c=>'<option>'+c+'</option>').join('')}</select></label>
 <div class="row"><button class="primary">Save goal</button></div></form>`
 const f=$('form'),preview=$('#preview'),tint=$('#tint select'),[x,y]=f.querySelectorAll('[type=range]'),file=$('[type=file]')
 f.goal.value=g.title;f.category.value=g.cat;$('textarea').value=g.note;tint.value=g.color||'Peach'
 function refresh(){
 $('#picture').hidden=!g.img;$('#tint').hidden=!!g.img&&!g.color
 $('#position').style.display=g.color?'none':'flex'
 if(g.img)preview.src=g.img
 preview.style.objectFit=g.color?'contain':'cover'
 x.value=g.x;y.value=g.y;preview.style.objectPosition=g.x+'% '+g.y+'%'
 }
 x.oninput=y.oninput=()=>{g.x=x.value;g.y=y.value;refresh()}
 $('#remove').onclick=()=>{g.img='';g.color=tint.value;file.value='';refresh()}
 file.onchange=async()=>{
 if(!file.files.length)return
 const submit=f.querySelector('.primary');submit.disabled=true;$('#remove').disabled=true;file.disabled=true
 try{
 const im=await createImageBitmap(file.files[0]),canvas=document.createElement('canvas'),ratio=Math.min(1,1600/Math.max(im.width,im.height))
 canvas.width=im.width*ratio;canvas.height=im.height*ratio;canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height);im.close()
 g.img=canvas.toDataURL('image/webp',.88);g.color=null;g.x=g.y=50;refresh()
 }catch{alert('Could not open that photo. Try a JPG or PNG.')}
 finally{submit.disabled=false;$('#remove').disabled=false;file.disabled=false}
 }
 if(old)btn(f.lastElementChild,'Delete goal','Delete goal',()=>{if(confirm('Delete this goal and its note?')){goals.splice(goals.indexOf(old),1);dialog.close();reset();save()}})
 f.onsubmit=e=>{e.preventDefault();if(!f.goal.value.trim()){f.goal.focus();return}
 g.title=f.goal.value.trim();g.note=$('textarea').value;g.cat=f.category.value;if(g.color)g.color=tint.value
 g.rev=uuid();if(old)Object.assign(old,g);else goals.unshift(g)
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
