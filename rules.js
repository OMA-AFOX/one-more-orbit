function randomSource(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
function challenge(seed){
 const rand=randomSource(seed), maps=[]
 for(let i=0;i<5;i++){
  let angle=(rand()-.5)*(1.4+i),zoom=1.15+rand()*.48,x=0,y=0
  do{x=rand()*490-245;y=rand()*320-160}while(Math.hypot(x,y)*zoom>204 || Math.hypot(x,y)<65)
  maps.push({x,y,angle,zoom,tx:300+zoom*(Math.cos(angle)*x-Math.sin(angle)*y),ty:240+zoom*(Math.sin(angle)*x+Math.cos(angle)*y)})
 }
 return maps
}
function accuracy(m,x,y){return Math.max(0,1000-Math.round(Math.hypot(x-m.tx,y-m.ty)*6))}
function orbit(seed){
 const rand=randomSource(seed)
 const s={x:85,y:290,vx:94,vy:-29,fuel:100,score:0,done:false,planets:[],t:0}
 for(let i=0;i<100;i++)s.planets.push({x:310+360*i,y:145+rand()*190,r:28+rand()*17,hue:rand()*360,used:false})
 s.step=(ax,ay)=>{
  if(s.done)return
  const dt=1/30;s.t++
  if(s.fuel>0&&(ax||ay)){s.vx+=ax/100*4;s.vy+=ay/100*4;s.fuel--}
  for(let p of s.planets){
   let dx=p.x-s.x,dy=p.y-s.y,r=Math.hypot(dx,dy)
   if(r<p.r+5){s.done=true;return}
   if(r>480)continue
   let g=dt*385000/r**3;s.vx+=dx*g;s.vy+=dy*g
   if(!p.used&&r<p.r+68){p.used=true;s.fuel=Math.min(100,s.fuel+22)}
  }
  s.x+=s.vx*dt;s.y+=s.vy*dt;s.score=Math.max(s.score,Math.floor(s.x-85))
  s.done=s.y<0||s.y>480||s.x<0||s.t>=5400||s.x>36000
 }
 return s
}
function beacon(seed){
 const rand=randomSource(seed),s={t:0,a:-1.57,ships:[],saved:0,lost:0,done:false}
 function spawn(){const a=rand()*Math.PI*2;s.ships.push({a,r:205,v:10+rand()*4+Math.min(14,s.t/600),lit:false,rescued:false})}
 spawn()
 s.step=(angle)=>{
  if(s.done)return
  s.a=angle/1000
  if(++s.t%Math.max(55,135-Math.floor(s.t/900)*10)===0)spawn()
  for(const b of s.ships){
   b.lit=Math.cos(b.a-s.a)>.972
   b.a+=.0018
   if(b.lit)b.r+=1.65;else b.r-=b.v/30
   if(b.r>=246){b.out=true;s.saved++}else if(b.r<=100){b.out=true;s.lost++}
  }
  s.ships=s.ships.filter(b=>!b.out)
  s.done=s.lost>=3||s.t>=2700
 }
 return s
}

export {orbit,beacon,challenge,accuracy}
