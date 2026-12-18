'use strict';
const $=id=>document.getElementById(id);
const audio=$('audio'),stage=$('stage'),viewport=$('viewport'),analysis=window.AA_ANALYSIS;
const performers=[
 ['saartje','sAArtje','Keyboard',17,26,19,36,'mid'],
 ['aali','AAli','Saxofoon',33,25,15,37,'high'],
 ['haarald','hAArald','Drums',50,22,25,40,'low'],
 ['paablo','PAAblo','Percussie',67,23,19,39,'low'],
 ['chaang','chAAng','Synthesizer',83,26,19,36,'high'],
 ['aadrie','AAdrie','Elektrische gitaar',12,48,20,37,'high'],
 ['saarah','sAArah','Zang',30,46,19,40,'mid'],
 ['aadje','AAdje','Leadzang',49,45,20,42,'mid'],
 ['kaarel','kAArel','Basgitaar',69,48,20,38,'low'],
 ['aarno','AArno','Dirigent',87,46,21,40,'mid']
].map(([id,name,role,x,y,w,h,band],index)=>({id,name,role,x,y,w,h,band,index}));
const camViews={wide:[50,50,1,'Totaalshot'],front:[49,59,1.58,'Zangers'],left:[25,53,1.43,'Podium links'],right:[75,53,1.43,'Podium rechts'],drums:[50,42,1.8,'Drumcam']};
let camMode='auto',activeCam='wide',autoSlot=-1,calm=matchMedia('(prefers-reduced-motion: reduce)').matches,started=false,seeking=false,lastTime=-1,onsetIndex=0,phase=0,messageTimer=0;
const autoShots=['wide','front','left','wide','right','drums','wide','front','artist:haarald','left','right','wide','artist:aadje','artist:saarah','wide','drums','right','front','wide'];
const artists=$('performers'),roster=$('roster'),cam=$('cam');
for(const p of performers){
 const el=document.createElement('button');el.className='performer';el.style.cssText='left:'+(p.x-p.w/2)+'%;top:'+p.y+'%;width:'+p.w+'%;height:'+p.h+'%';
 el.setAttribute('aria-label',p.name+' – '+p.role+', close-up');
 el.innerHTML='<img src="assets/'+p.id+'.webp" alt=""><span class="nametag">'+p.name+' · '+p.role+'</span>';
 el.addEventListener('click',()=>choose('artist:'+p.id));artists.append(el);p.el=el;
 const b=document.createElement('button');b.innerHTML='<img src="assets/'+p.id+'.webp" alt=""><span><strong>'+p.name+'</strong><small>'+p.role+'</small></span>';b.addEventListener('click',()=>{choose('artist:'+p.id);$('bandDialog').close()});roster.append(b);
 const opt=document.createElement('option');opt.value='artist:'+p.id;opt.textContent=p.name+' – '+p.role;cam.append(opt);
}
const eq=$('ledwall').querySelector('.equalizer');for(let i=0;i<32;i++)eq.append(document.createElement('i'));
const eqBars=[...eq.children];
const ctxs=[$('behind'),$('lights')].map(c=>c.getContext('2d',{alpha:true}));
let W=1672,H=941;
function resize(){const dpr=Math.min(devicePixelRatio||1,2), r=stage.getBoundingClientRect();const w=stage.clientWidth||r.width;W=Math.max(1,Math.round(w*dpr));H=Math.max(1,Math.round((stage.clientHeight||r.height)*dpr));for(const c of ctxs){c.canvas.width=W;c.canvas.height=H}}
new ResizeObserver(resize).observe(stage);resize();
function showMessage(s){clearTimeout(messageTimer);$('message').textContent=s;$('message').hidden=false;messageTimer=setTimeout(()=>$('message').hidden=true,4200)}
function showCamera(view,force=false){
 if(!force&&activeCam===view)return;
 activeCam=view;
 let p=null,v=camViews[view];
 if(view.startsWith('artist:')){p=performers.find(x=>x.id===view.slice(7));if(!p)return;v=[p.x,p.y+p.h*.46,1.95,p.name.toUpperCase()]}
 if(!v)return;
 let [x,y,z,label]=v;
 if(calm)z=1+(z-1)*.7;
 const min=50/z,max=100-min;
 x=Math.max(min,Math.min(max,x));y=Math.max(min,Math.min(max,y));
 stage.style.transformOrigin=x+'% '+y+'%';stage.style.transform='scale('+z+')';
 $('cameraLabel').innerHTML='<span>●</span> '+label.toUpperCase();
 const tag=$('spotName');tag.hidden=!p;if(p){tag.textContent=p.name;const small=document.createElement('small');small.textContent=p.role;tag.append(small)}
}
function choose(mode){camMode=mode;cam.value=mode;autoSlot=-1;showCamera(mode==='auto'?'wide':mode,true)}
cam.addEventListener('change',()=>choose(cam.value));
function currentData(t){
 const frames=analysis.frames, i=Math.max(0,Math.min(frames.length-1,Math.floor(t/analysis.step))), f=frames[i], next=frames[Math.min(i+1,frames.length-1)], u=(t/analysis.step)%1;
 return f.map((v,k)=>(v+(next[k]-v)*u)/100);
}
function getPulse(t){
 const times=analysis.onsets;
 if(t<lastTime||t-lastTime>.5){let lo=0,hi=times.length;while(lo<hi){const m=(lo+hi)>>1;if(times[m]<=t)lo=m+1;else hi=m}onsetIndex=Math.max(0,lo-1)}
 else while(onsetIndex+1<times.length&&times[onsetIndex+1]<=t)onsetIndex++;
 lastTime=t;
 return t>=times[onsetIndex]?Math.exp(-(t-times[onsetIndex])*10):0;
}
function beam(c,x,y,tx,ty,spread,color,a){
 const sx=x*W,sy=y*H,ex=tx*W,ey=ty*H,w=spread*W;
 const grad=c.createLinearGradient(sx,sy,ex,ey);grad.addColorStop(0,'rgba('+color+','+a+')');grad.addColorStop(.55,'rgba('+color+','+(a*.48)+')');grad.addColorStop(1,'rgba('+color+',0)');
 c.fillStyle=grad;c.beginPath();c.moveTo(sx-2,sy);c.lineTo(ex-w,ey);c.lineTo(ex+w,ey);c.lineTo(sx+2,sy);c.closePath();c.fill();
}
function glow(c,x,y,r,color,a){
 const gx=x*W,gy=y*H,rad=r*W,g=c.createRadialGradient(gx,gy,0,gx,gy,rad);g.addColorStop(0,'rgba('+color+','+a+')');g.addColorStop(1,'rgba('+color+',0)');c.fillStyle=g;c.fillRect(gx-rad,gy-rad,rad*2,rad*2);
}
const colors=['255,142,40','114,103,255','0,191,255','230,71,255','255,227,175'];
const spots=[.15,.255,.36,.46,.54,.64,.75,.85];
function animate(){
 requestAnimationFrame(animate);
 const t=audio.currentTime||0,playing=!audio.paused&&!audio.ended;
 const [low,mid,high]=playing?currentData(t):[.10,.10,.10];const beat=playing?getPulse(t):0;
 const e=(low+mid+high)/3, motion=calm?.35:1;
 if(playing&&camMode==='auto'){
  // longer wide shots and gentle cuts at detected regular blocks.
  const slot=Math.floor(t/11.2);if(slot!==autoSlot){autoSlot=slot;showCamera(calm?'wide':autoShots[slot%autoShots.length])}
 }
 for(const p of performers){
  const band=p.band==='low'?low:p.band==='high'?high:mid;
  const isDrum=p.id==='haarald'||p.id==='paablo', isKeys=p.id==='saartje'||p.id==='chaang';
  const rhythm= Math.sin(t*(isDrum? 11: isKeys? 7:4.7)+p.index*1.6);
  const a=playing?motion*(band*(isDrum?2.3:3.3)*rhythm + beat*(isDrum?.65:.3)):0;
  const dy=playing?motion*(-beat*(isDrum?2:1.3)-band*(1+Math.cos(t*7+p.index))*.7):0;
  p.el.style.transform='translateY('+dy+'%) rotate('+a+'deg) scale('+(1+(playing?beat*band*.025*motion:0))+')';
  p.el.style.filter='brightness('+(1+(playing?band*.13:0))+')';
 }
 for(let i=0;i<eqBars.length;i++){let b=i<10?low:i<21?mid:high;eqBars[i].style.transform='scaleY('+Math.max(.06, b*(.6+.4*Math.sin(t*7+i*2.7)))+')'}
 const [back,front]=ctxs;back.clearRect(0,0,W,H);front.clearRect(0,0,W,H);
 const intensity=calm?.35:.85;
 const scene=Math.floor(t/22)%colors.length;
 for(let i=0;i<spots.length;i++){
  const x=spots[i], target=x+Math.sin(t*.43+i*1.33)*.27, col=colors[(i+scene)%colors.length];
  const a=(.055+e*.16+beat*.035)*intensity;
  beam(back,x,.12,target,.75,.055+.025*Math.sin(t*.43+i),col,a);
  glow(front,x,.12,.028,col, (.1+high*.25)*intensity);
 }
 // slow floor haze and washes; no full-screen flashes.
 for(let i=0;i<4;i++){const x=.13+i*.245;glow(back,x,.73,.11,colors[(i+scene)%5],(.06+low*.17)*intensity)}
 if(playing&&!calm){
  for(let i=0;i<4;i++){const x=.14+i*.24;beam(front,x,.13,.5+Math.sin(t*.35+i)*.37,.91,.032,colors[(i+scene+2)%5],(.014+high*.05))}
 }
 if(activeCam.startsWith('artist:')){const p=performers.find(x=>activeCam==='artist:'+x.id);if(p){beam(front,p.x/100,.09,p.x/100,(p.y+p.h)/100,.085,'255,233,193',.17*intensity);glow(front,p.x/100,(p.y+p.h*.5)/100,.1,'255,212,176',.06*intensity)}}
 if(!seeking){$('seek').value=t;$('elapsed').textContent=fmt(t)}
}
function fmt(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
function buttonState(){const live=!audio.paused&&!audio.ended;$('play').textContent=live?'❚❚':'▶';$('play').setAttribute('aria-label',live?'Pauzeren':'Afspelen');$('status').innerHTML='<i></i> '+(audio.ended?'SHOW AFGELOPEN':live?'LIVE ON STAGE':started?'GEPAUZEERD':'KLAAR VOOR DE SHOW');$('status').classList.toggle('live',live)}
async function play(){try{if(audio.ended)audio.currentTime=0;await audio.play();started=true;$('intro').hidden=true;buttonState()}catch(e){showMessage('Afspelen lukt niet. Controleer het MP3-bestand en probeer opnieuw.');buttonState()}}
function toggle(){if(audio.paused||audio.ended)play();else audio.pause()}
$('start').addEventListener('click',play);$('play').addEventListener('click',toggle);
$('restart').addEventListener('click',()=>{audio.currentTime=0;lastTime=-1;autoSlot=-1;play()});
audio.addEventListener('play',buttonState);audio.addEventListener('pause',buttonState);audio.addEventListener('ended',()=>{buttonState();if(camMode==='auto')showCamera('wide');showMessage('Bedankt voor het kijken! Klik op opnieuw voor een toegift.')});audio.addEventListener('loadedmetadata',()=>{$('seek').max=audio.duration;$('duration').textContent=fmt(audio.duration)});audio.addEventListener('error',()=>showMessage('Het muziekbestand kon niet worden geladen.'));
$('seek').addEventListener('input',()=>{seeking=true;const t=Number($('seek').value);$('elapsed').textContent=fmt(t);if(Number.isFinite(audio.duration))audio.currentTime=t;lastTime=-1;autoSlot=-1});
$('seek').addEventListener('change',()=>{seeking=false});$('seek').addEventListener('pointerup',()=>{seeking=false});$('seek').addEventListener('blur',()=>{seeking=false});
audio.volume=.8;$('volume').addEventListener('input',e=>{audio.volume=Number(e.target.value);audio.muted=false;updateMute()});
function updateMute(){$('mute').textContent=audio.muted||audio.volume===0?'♪×':'♪';$('mute').setAttribute('aria-label',audio.muted?'Geluid inschakelen':'Dempen')}
$('mute').addEventListener('click',()=>{audio.muted=!audio.muted;updateMute()});
function updateCalm(){$('calm').textContent=calm?'Licht: rustig':'Licht: live';$('calm').setAttribute('aria-pressed',String(calm));showCamera(activeCam,true)}
$('calm').addEventListener('click',()=>{calm=!calm;updateCalm()});updateCalm();
$('full').addEventListener('click',async()=>{try{if(document.fullscreenElement){await document.exitFullscreen()}else if($('concert').requestFullscreen){await $('concert').requestFullscreen()}else{showMessage('Gebruik de fullscreenfunctie van je browser.')}}catch(e){showMessage('Fullscreen is niet beschikbaar in deze browser of iframe.')}});
document.addEventListener('fullscreenchange',()=>{$('full').setAttribute('aria-label',document.fullscreenElement?'Volledig scherm verlaten':'Volledig scherm');$('full').title=document.fullscreenElement?'Volledig scherm verlaten':'Volledig scherm'});
$('info').addEventListener('click',()=>$('bandDialog').showModal());$('closeInfo').addEventListener('click',()=>$('bandDialog').close());$('bandDialog').addEventListener('click',e=>{if(e.target===$('bandDialog'))$('bandDialog').close()});
document.addEventListener('keydown',e=>{if(e.target.closest('button,input,select,dialog')||e.ctrlKey||e.altKey||e.metaKey)return;if(e.code==='Space'){e.preventDefault();toggle()}if(e.key.toLowerCase()==='f')$('full').click()});
buttonState();animate();
