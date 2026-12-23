// Opt-in. Only the player's initials, score and pseudonymous device key are submitted.
export function arcade(game){
 const daily=game==='before-or-after',host=document.createElement('div')
 document.body.append(host)
 const root=host.attachShadow({mode:'open'})
 root.innerHTML=`<style>
 :host{position:fixed;bottom:max(12px,env(safe-area-inset-bottom));right:12px;z-index:9999;font:15px system-ui;color:#fff}button,input{font:600 15px system-ui;border:1px solid #ffffff33;border-radius:14px;background:#142237;color:white;padding:10px 13px;cursor:pointer}dialog{font:15px system-ui;background:#101c30;color:white;max-width:85vw;width:320px;border:1px solid #425670;border-radius:20px;padding:19px}dialog::backdrop{background:#050f20aa}h2{margin:6px 0 16px}#close{float:right}button[aria-pressed=true],#send{background:#a2f4de;color:#102235}input{width:54px;text-transform:uppercase}form{margin:14px 0}ol{padding:0;list-style:none;max-height:36vh;overflow:auto}li{padding:7px;border-bottom:1px solid #ffffff1a;font:16px monospace;white-space:pre}b{float:right}.you{color:#a2f4de}small{color:#bbcfdf;display:block;margin-top:6px}#open{box-shadow:0 3px 12px #0003}#open[hidden]{display:none}</style>
 <button id="open">🏆 Scores</button><dialog><button id="close" aria-label="Close">×</button><h2>High scores</h2><button id="a">${daily?'Today':'All time'}</button> <button id="b">${daily?'Best streak':'This week'}</button>
 <form hidden><p id="result"></p><input aria-label="Three initials" required pattern="[A-Za-z]{3}" maxlength="3" placeholder="FOX"> <button id="send">Post score</button><small>Your initials and score will be public.</small></form><p id="msg" role="status"></p><ol></ol><div id="mine"></div></dialog>`
 const q=s=>root.querySelector(s),dialog=q('dialog'),btn=q('#open'),form=q('form')
 let key=crypto.randomUUID(),period='',last,version=0
 try{key=localStorage.arcadeKey||key;localStorage.arcadeKey=key;q('input').value=localStorage.arcadeName||''}catch{}
 let ticket,preparing
 const day=()=>Math.floor(Date.now()/864e5)
 const url='https://afox-arcade-scores.afoxx.chatgpt.site/'+game
 async function begin(){
  if(preparing)return preparing
  btn.hidden=true;last=null;ticket=null;form.hidden=true;btn.textContent='🏆 Scores'
  preparing=(async()=>{
   try{
    const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,action:'begin'}),signal:AbortSignal.timeout(3500)})
    if(res.ok){ticket=await res.json();return ticket.seed}
   }catch{}
   return Math.floor(Math.random()*4294967296)
  })()
  const seed=await preparing;preparing=null;return seed
 }
 async function load(post=false){
  const id=++version
  q('#msg').textContent='Loading…';q('ol').replaceChildren();q('#mine').textContent=''
  q('#a').setAttribute('aria-pressed',!period);q('#b').setAttribute('aria-pressed',!!period)
  try{
   let initials=q('input').value.toUpperCase()
   const res=await fetch('https://afox-arcade-scores.afoxx.chatgpt.site/'+game+'?period='+period+'&day='+(last?.day||day()),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(post?{key,initials,action:'finish',id:ticket.id,moves:last.moves}:{key}),signal:AbortSignal.timeout(8000)})
   if(!res.ok)throw Error(res.status)
   let {top,me}=await res.json()
   if(id!==version)return
   if(post){form.hidden=true;try{localStorage.arcadeName=initials}catch{}}
   q('#msg').textContent=top.length?(post?'Score saved.':''):'No scores yet.'
   let rank=0
   top.forEach((x,i)=>{if(!i||x.points!==top[i-1].points)rank=i+1
    const li=document.createElement('li'),b=document.createElement('b');li.textContent=String(rank).padStart(2,'0')+'   '+x.initials+(x.mine?'  You':'');b.textContent=x.points;li.append(b);if(x.mine)li.className='you';q('ol').append(li)})
   if(me)q('#mine').textContent='Your best · #'+me.rank+' · '+me.points
  }catch(e){if(id===version)q('#msg').textContent=e.message==='429'?'Try again in a minute.':['409','422'].includes(e.message)?'Could not verify this run, or already posted.':'Scores unavailable. You can still play.'}
 }
 btn.onclick=()=>{dialog.showModal();load()};q('#close').onclick=()=>dialog.close()
 q('#a').onclick=()=>{period='';load()};q('#b').onclick=()=>{period=daily?'streak':'week';load()}
 form.onsubmit=async e=>{e.preventDefault();q('#send').disabled=true;await load(true);q('#send').disabled=false}

 return {begin,hide(){btn.hidden=true;dialog.close()},show(){btn.hidden=false;form.hidden=true;btn.textContent='🏆 Scores'},async end(points,moves){
  if(preparing)await preparing
  last={moves:moves.slice()};form.hidden=!ticket;btn.hidden=false;btn.textContent=ticket?'🏆 Post '+points+' · Scores':'🏆 Scores';q('#result').textContent='Your score · '+points;period=''
 }}
}
