if(/access_token=|[?&]code=|error_description=/.test(location.search+location.hash))location.replace('everything-in-time.html'+location.search+location.hash)
const get=s=>document.querySelector(s)
// Each digit is a five-column stencil, drawn two characters wide per cell.
const digits=[
 ['01110','10001','10001','10001','10001','10001','01110'],
 ['00100','01100','00100','00100','00100','00100','01110'],
 ['01110','10001','00001','00010','00100','01000','11111'],
 ['11110','00001','00001','01110','00001','00001','11110'],
 ['00010','00110','01010','10010','11111','00010','00010'],
 ['11111','10000','10000','11110','00001','00001','11110'],
 ['01110','10000','10000','11110','10001','10001','01110'],
 ['11111','00001','00010','00100','01000','01000','01000'],
 ['01110','10001','10001','01110','10001','10001','01110'],
 ['01110','10001','10001','01111','00001','00001','01110']
]
function renderTimer(value){
 return digits[0].map((_,row)=>Array.from(value,ch=>{
  if(ch===':')return row===2||row===4?'<b>@@</b>':'  '
  return digits[ch][row].replaceAll('0','  ').replaceAll('1','@#')
 }).join(' ')).join('\n')
}
const dateFormat=new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long'})
function tick(){
 const now=new Date()
 const midnight=new Date(now)
 midnight.setHours(24,0,0,0)
 const left=Math.ceil((midnight-now)/1000)
 const parts=[Math.floor(left/3600),Math.floor(left/60)%60,left%60]
 const value=parts.map(n=>String(n).padStart(2,'0')).join(':')
 get('#date').textContent=dateFormat.format(now)
 get('#time').textContent=now.toTimeString().slice(0,5)
 get('.countdown pre').innerHTML=renderTimer(value)
 get('.remaining').textContent=parts[0]+' hours '+parts[1]+' minutes '+parts[2]+' seconds'
}
tick()
setInterval(tick,1000)
document.addEventListener('visibilitychange',tick)
window.addEventListener('pageshow',tick)
const picture=new Image(),canvas=get('canvas'),slider=get('#size')
slider.value=localStorage.skySize||9
picture.onload=draw
picture.src=localStorage.skyImage||'assets/images/wind.webp'
function draw(){
 if(!picture.naturalWidth)return
 const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio,2),size=+slider.value
 const cols=Math.ceil(w/(size*.61)),rows=Math.ceil(h/size)
 const sample=document.createElement('canvas')
 sample.width=cols;sample.height=rows
 const scale=Math.max(w/picture.width,h/picture.height)
 const sw=w/scale,sh=h/scale
 const ctx=sample.getContext('2d')
 ctx.drawImage(picture,(picture.width-sw)*(localStorage.skyImage ? .5 : w<h ? .73 : .51),(picture.height-sh)/2,sw,sh,0,0,cols,rows)
 const pixels=ctx.getImageData(0,0,cols,rows).data
 canvas.width=w*d;canvas.height=h*d
 const c=canvas.getContext('2d')
 c.scale(d,d);c.font=size+'px monospace';c.textBaseline='top'
 const chars=' .:;~-=+!x*#%M@'
 for(let i=0;i<cols*rows;i++){
  const r=pixels[i*4],g=pixels[i*4+1],b=pixels[i*4+2],v=.25*r+.65*g+.1*b
  const x=i%cols*w/cols,y=Math.floor(i/cols)*h/rows
  c.fillStyle='rgb('+r+','+g+','+b+')'
  c.globalAlpha=.34;c.fillRect(x,y,w/cols+.3,h/rows+.3)
  c.globalAlpha=.96
  c.fillStyle='rgb('+(r*1.85+26)+','+(g*1.85+26)+','+(b*1.85+26)+')'
  c.fillText(chars[Math.min(14,Math.floor(Math.sqrt(v/190)*14))],x,y)
 }
}
let delay
onresize=()=>{clearTimeout(delay);delay=setTimeout(draw,90)}
get('#wall').onclick=()=>get('dialog').showModal()
slider.oninput=()=>{localStorage.skySize=slider.value;draw()}
get('#reset').onclick=()=>{localStorage.removeItem('skyImage');picture.src='assets/images/wind.webp';slider.value=9;slider.oninput()}
get('[type=file]').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 try{
  const img=await createImageBitmap(file),tmp=document.createElement('canvas'),ratio=Math.min(1,1600/Math.max(img.width,img.height))
  tmp.width=img.width*ratio;tmp.height=img.height*ratio
  tmp.getContext('2d').drawImage(img,0,0,tmp.width,tmp.height)
  img.close();localStorage.skyImage=tmp.toDataURL('image/jpeg',.85);picture.src=localStorage.skyImage
  get('dialog').close()
 }catch{alert('Could not save this image. Try a smaller JPEG or PNG.')}
 e.target.value=''
}
