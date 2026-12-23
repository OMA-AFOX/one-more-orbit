import {arcade} from './scores.js'
import {orbit,challenge,beacon,accuracy} from './rules.js'
const $=id=>document.getElementById(id),canvas=$('art'),g=canvas.getContext('2d'),start=$('start'),label=$('status'),note=$('note')
g.scale(2,2)
const tau=2*Math.PI,point=e=>{let r=canvas.getBoundingClientRect();return [Math.max(0,Math.min(600,Math.round((e.clientX-r.left)*600/r.width))),Math.max(0,Math.min(480,Math.round((e.clientY-r.top)*480/r.height)))]}
function disk(x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,tau);g.fill()}
function line(x,y,X,Y,c,w=1){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()}
function text(s,x,y,size=16,col='white'){g.font='600 '+size+'px system-ui';g.fillStyle=col;g.textAlign='center';g.fillText(s,x,y)}
function shade(x,y,r,col){const a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,col);a.addColorStop(1,'transparent');disk(x,y,r,a)}
let running=false,moves=[]
async function launch(){
 if(running||start.disabled)return
 start.disabled=true;start.textContent='Starting…'
 const seed=await board.begin()
 moves=[];reset(seed);start.textContent='Playing';running=true
}
function end(score){
 running=false;start.disabled=false;start.textContent='Play again'
 board.end(score,moves)
 try{let best=Math.max(+(localStorage.getItem(slug)||0),score);localStorage.setItem(slug,best);note.textContent+=' · Best '+best}catch{}
}
start.onclick=launch
function animate(step,draw){
 let then=performance.now(),acc=0
 function frame(t){
  if(running){acc+=Math.min(100,t-then);while(acc>=1000/30&&running){step();acc-=1000/30}draw()}else acc=0
  then=t;requestAnimationFrame(frame)
 }
 draw();requestAnimationFrame(frame)
}
const slug='one-more-orbit',board=arcade(slug)
let s=orbit(96),trail=[],aim=null,held=new Set(),thrust=[0,0]
const help='Hold anywhere to thrust towards it, or use the arrow keys. Skim a planet to refuel. Stay between the edges.'
note.textContent=help;start.textContent='Launch'
function reset(seed){s=orbit(seed);trail=[];aim=null;held.clear();note.textContent=help}
canvas.onpointerdown=e=>{if(!running)return;canvas.setPointerCapture(e.pointerId);aim=point(e)}
canvas.onpointermove=e=>{if(aim)aim=point(e)};canvas.onlostpointercapture=()=>aim=null
onkeydown=e=>{if(running&&e.key.startsWith('Arrow')){e.preventDefault();held.add(e.key)}};onkeyup=e=>held.delete(e.key);onblur=()=>{held.clear();aim=null}
function step(){
 let x=aim?aim[0]-140:Number(held.has('ArrowRight'))-Number(held.has('ArrowLeft')),y=aim?aim[1]-s.y:Number(held.has('ArrowDown'))-Number(held.has('ArrowUp'))
 let l=Math.hypot(x,y)||1;thrust=[Math.round(100*x/l),Math.round(100*y/l)]
 if(!moves.length||moves.at(-1)[1]!==thrust[0]||moves.at(-1)[2]!==thrust[1])moves.push([s.t,...thrust])
 trail.push([s.x,s.y]);if(trail.length>75)trail.shift()
 s.step(...thrust)
 if(s.done){note.textContent='Flight ended · '+s.score+' km travelled';end(s.score)}
}
function draw(){
 label.textContent=s.score+' km  ·  Fuel '+s.fuel+'%'
 g.fillStyle='#090d25';g.fillRect(0,0,600,480)
 shade(370,180,365,'#423a78');shade(0,430,300,'#144362')
 for(let i=1;i<260;i++)disk(((i*197.3-s.x*(i%4+1)*.04)%600+600)%600,(i*i*7.534)%480,i%6===0?1.1:.56,'#c8d6f8')
 for(let p of s.planets){
  const x=p.x-s.x+140,y=p.y,r=p.r
  if(x< -140||x>740)continue
  const col='hsl('+p.hue+' 85% 69%)';shade(x,y,r*2.3,col)
  g.strokeStyle=p.used?'#ffffff24':'#8ceee180';g.setLineDash([4,7]);g.beginPath();g.arc(x,y,r+68,0,tau);g.stroke();g.setLineDash([])
  let grad=g.createRadialGradient(x-r*.4,y-r*.6,1,x,y,r*1.2);grad.addColorStop(0,'#fff3d8');grad.addColorStop(.35,col);grad.addColorStop(.98,'#110a2f');disk(x,y,r,grad)
  g.save();g.beginPath();g.arc(x,y,r,0,tau);g.clip();for(let j=-4;j<=5;j++)line(x-r,y+j*9+14,x+r,y+j*9-14,'#fff2',3);g.restore()
  if(!p.used)text('+22 fuel',x,y+r+89,13,'#9bfff1')
 }
 trail.forEach(([x,y],i)=>disk(x-s.x+140,y,1.5,'rgba(155,255,241,'+(i/80)+')'))
 if(aim)line(140,s.y,...aim,'#8ceee1aa')
 g.save();g.translate(140,s.y);g.rotate(Math.atan2(s.vy,s.vx));const flame=s.fuel&&thrust.some(Boolean)?32:15
 g.fillStyle='#8ceee1';g.beginPath();g.moveTo(-flame,0);g.lineTo(-7,-4);g.lineTo(-7,4);g.fill()
 g.fillStyle='#fff';g.beginPath();g.moveTo(14,0);g.lineTo(-10,9);g.lineTo(-6,0);g.lineTo(-10,-9);g.fill();g.restore()
 if(!running)text(s.done?'Flight complete · '+s.score+' km':'Tap Launch to fly',300,445,20)
}
animate(step,draw)
