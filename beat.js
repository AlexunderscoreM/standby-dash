'use strict';
/* Beat equalizer in the bottom row while Spotify plays. Spotify gives apps no sound and no beat data, so this is a clock, not a listener:
   tempo from ReccoBeats (by Spotify track ID) or from tapping, song position from Spotify, and one delay per song that says where the beat falls.
   localStorage.bt = {off, s:{trackId:{b: beats per minute, d: delay in ms, u: last used}}} */
const Beat=(()=>{
let S;try{S=JSON.parse(localStorage.bt)}catch{}S=S&&S.s?S:{off:0,s:{}};
const box=$('#beat'),cv=box.querySelector('canvas'),P=$('#bp'),R=$('#br'),MAX=1000,sin=Math.sin,exp=Math.exp;
const keep=()=>{const k=Object.keys(S.s);if(k.length>400)k.sort((a,b)=>S.s[a].u-S.s[b].u).slice(0,100).forEach(x=>delete S.s[x]);try{localStorage.bt=JSON.stringify(S)}catch{}};
const song=()=>now&&now.id&&now.id!='ad'?(S.s[now.id]=S.s[now.id]||{b:0,d:0,u:Date.now()}):null;

// --- where the song is. Each Spotify answer is off by some network delay, so use the middle of the last 9; a jump means a seek or a new song
let seen=0,sid='',st=[],est=0,cur=0;
function sync(){if(!now||now.at==seen)return;seen=now.at;const s=now.at-now.pos;if(now.id!=sid||!now.on||(st.length&&Math.abs(s-est)>400))st=[];const fresh=!st.length||now.id!=sid;sid=now.id;st.push(s);if(st.length>9)st.shift();const a=[...st].sort((x,y)=>x-y),m=a.length>>1;est=a.length%2?a[m]:(a[m-1]+a[m])/2;if(fresh)cur=est}
const pos=(t=Date.now())=>now.on?t-cur:now.pos;
const beat=s=>(pos()-s.d)/(6e4/s.b); // beats since the start; a whole number is exactly on the beat

// --- tempo ---
let asked={},busy=0;
function tempo(){const s=song();if(!s||s.b||busy||S.off||!/^[0-9A-Za-z]{22}$/.test(now.id)||Date.now()<(asked[now.id]||0))return;const id=now.id;busy=1;asked[id]=Date.now()+6e4;
 J('https://api.reccobeats.com/v1/audio-features?ids='+id).then(d=>{const x=(d.content||[]).find(x=>String(x.href).includes(id))||null,b=x&&+x.tempo;asked[id]=Date.now()+36e5;if(b>30&&b<260&&!S.s[id].b){S.s[id].b=b;keep()}},()=>{}).finally(()=>{busy=0;label()})}

// --- the bars ---
const size=c=>{const r=Math.min(2,devicePixelRatio||1),w=c.clientWidth,h=c.clientHeight;if(c.width!=Math.round(w*r)||c.height!=Math.round(h*r)){c.width=Math.round(w*r);c.height=Math.round(h*r)}const x=c.getContext('2d');x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,w,h);return[x,w,h]};
let col={},colT=0;const colors=()=>{if(Date.now()-colT<1e3)return;colT=Date.now();const c=getComputedStyle(document.body);['accent','text','sub','line'].forEach(k=>col[k]=c.getPropertyValue('--'+k).trim())};
const rnd=(a,b)=>{const v=sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v)};
// how hard a hit still sounds, f of a beat after it; rises only in the last 5% before it, so the peak is on the beat
const hit=(f,k)=>f>.95?(f-.95)*20*.9:exp(-f*k);
let H=[],lastF=0,quiet=0;
function bars(t,dt){const s=song(),[x,w,h]=size(cv),n=H.length=Math.max(8,Math.floor(w/9)),live=now&&now.on&&!S.off,q=live&&s&&s.b?beat(s):null;let top=0;x.fillStyle=col.accent;
 for(let i=0;i<n;i++){const p=i/(n-1);let v=0;if(q!=null){const k=Math.floor(q),f=q-k,e=(q*2)%1,kk=f>.95?k+1:k;
   const lo=hit(f,3.4)*exp(-p*p*9),mid=hit(f,4.5)*(Math.abs(kk)%2?.95:.45)*exp(-Math.pow((p-.45)/.2,2)),hi=hit(e<0?e+1:e,4)*.55*exp(-Math.pow((p-.85)/.22,2));v=Math.min(1,Math.max((lo+mid+hi)*(.72+.42*rnd(i,kk)),.1+.1*sin(t/260+i*.9)+.06*sin(t/170-i*.6)))}
  else if(live)v=.14+.09*sin(t/420+i*.5); // tempo not known yet: a calm wave
  const o=H[i]||0;H[i]=v>o?o+(v-o)*Math.min(1,dt/18):Math.max(v,o-dt/420);top=Math.max(top,H[i]);const b=Math.max(3,H[i]*(h-8));x.globalAlpha=.35+.65*Math.min(1,H[i]*1.4);x.fillRect(i*w/n,h-4-b,w/n-3,b)}
 x.globalAlpha=1;quiet=live?0:top<.01?quiet+1:0}

// --- the delay ruler: drag it under the fixed line. Slow down and it zooms in, speed up and it zooms out, like the iPhone video timeline ---
const FAR=.35,NEAR=9;let sc=FAR,goal=FAR,val=0,dr=null,spd=0,slow=0,open=0;
function ruler(){const s=song();if(!s)return;const[x,w,h]=size(R),c=w/2,X=v=>c+(v-val)*sc,stp=[1,2,5,10,25,50,100,250,500].find(k=>k*sc>=58)||500,sub=stp/(stp%5?(stp==1?1:2):5),near=sc>2.5;
 x.fillStyle=col.line;x.fillRect(X(-MAX),h-26,2*MAX*sc,1);x.textAlign='center';x.font='600 13px Hanken,system-ui';
 const a=Math.max(-MAX,Math.floor((val-c/sc)/sub)*sub),b=Math.min(MAX,val+c/sc+sub);for(let v=a;v<=b+1e-6;v+=sub){const maj=Math.abs(v/stp-Math.round(v/stp))<1e-6,px=X(v),fade=Math.max(0,1-Math.pow(Math.abs(px-c)/c,3));x.globalAlpha=fade;x.fillStyle=maj?col.text:col.sub;x.fillRect(px-.75,h-26-(maj?26:13),1.5,maj?26:13);if(maj){x.fillStyle=col.sub;const r=Math.round(v);x.fillText((r>0?'+':r<0?'−':'')+Math.abs(r),px,h-7)}}
 const f=s.b&&now.on?beat(s):.9,p=hit(f-Math.floor(f),5),r=5+p*7;x.globalAlpha=1;x.fillStyle=col.accent;x.fillRect(c-1.5,14,3,h-40);x.globalAlpha=.35+.65*p;x.beginPath();x.arc(c,14,r,0,7);x.fill();x.globalAlpha=1;
 R.dataset.z=near?1:0}
const text=()=>{const v=Math.round(val);return(v>0?'+':v<0?'−':'')+Math.abs(v)+' ms'};
function label(){const s=song();if(!s)return;if(!dr)val=s.d;$('#bo').textContent=s.d?text():'Delay';$('#bv').textContent=text();$('#bb').textContent=s.b?(s.b%1?s.b.toFixed(1):s.b)+' BPM':'No tempo';
 $('#bn').textContent=s.b?'Drag until the dot hits with the music. Slow down to zoom in. Or tap along for 8 beats and it lines itself up.':'No tempo found for this song. Tap along for at least 8 beats to set it.'}
const put=(v,save)=>{const s=song();if(!s)return;val=Math.max(-MAX,Math.min(MAX,v));s.d=Math.round(val);s.u=Date.now();if(save){val=s.d;keep()}label();if(dr)$('#bv').textContent=text()};
R.addEventListener('pointerdown',e=>{if(!song())return;try{R.setPointerCapture(e.pointerId)}catch{}dr={x:e.clientX,t:e.timeStamp,id:e.pointerId};spd=0;slow=0;val=song().d});
R.addEventListener('pointermove',e=>{if(!dr||e.pointerId!=dr.id)return;const dx=e.clientX-dr.x,dt=Math.max(1,e.timeStamp-dr.t);dr.x=e.clientX;dr.t=e.timeStamp;spd+=(Math.abs(dx)/dt*1e3-spd)*Math.min(1,dt/60);put(val-dx/sc)});
const lift=e=>{if(!dr||e.pointerId!=dr.id)return;dr=null;goal=FAR;put(val,1)};R.addEventListener('pointerup',lift);R.addEventListener('pointercancel',lift);
function zoomStep(dt){if(dr){spd*=exp(-dt/90);if(spd<55)slow+=dt;else if(spd>130)slow=0;if(slow>220)goal=NEAR;else if(spd>260)goal=FAR}sc*=exp((Math.log(goal/sc))*(1-exp(-dt/(goal>sc?130:90))));if(Math.abs(goal/sc-1)<.003)sc=goal}

// --- tapping along: the average of the taps sets the delay (and the tempo, when none is known) ---
let taps=[],tid='';
function tapAt(t){const s=song();if(!s||!now.on)return;if(tid!=now.id||taps.length&&t-taps[taps.length-1]>2500)taps=[];tid=now.id;taps.push(t);if(taps.length>32)taps.shift();const n=taps.length;if(n<4)return;
 const g=taps.slice(1).map((x,i)=>x-taps[i]).sort((a,b)=>a-b)[(n-1)>>1];
 if(!s.b||s.tp){let i=0;const ix=taps.map((x,k)=>k?i+=Math.max(1,Math.round((x-taps[k-1])/g)):0),mi=ix.reduce((a,b)=>a+b)/n,mt=taps.reduce((a,b)=>a+b)/n,sl=ix.reduce((a,k,j)=>a+(k-mi)*(taps[j]-mt),0)/ix.reduce((a,k)=>a+(k-mi)**2,0);if(sl<230||sl>2e3)return;s.b=Math.round(6e6/sl)/100;s.tp=1}
 else{const r=g/(6e4/s.b);if(Math.abs(r-2)<.16)s.b/=2;else if(Math.abs(r-.5)<.05)s.b*=2} // follow the speed you tap at
 const per=6e4/s.b;let a=0,b=0;taps.forEach(x=>{const f=pos(x)/per*2*Math.PI;a+=Math.cos(f);b+=sin(f)});put(Math.atan2(b,a)/2/Math.PI*per,1)}
const bt=$('#bt');bt.addEventListener('pointerdown',e=>{e.preventDefault();tapAt(Date.now()-Math.max(0,Math.min(200,performance.now()-e.timeStamp)));bt.classList.add('hit');setTimeout(()=>bt.classList.remove('hit'),90);bt.textContent=taps.length<8?`Keep going, ${8-taps.length} more`:'Lined up. Keep tapping to refine';clearTimeout(bt._t);bt._t=setTimeout(()=>bt.textContent='Tap the beat',2600)});

// --- controls ---
const toggle=()=>{S.off=S.off?0:1;keep();box.classList.toggle('off',!!S.off);if(S.off)panel(0);wake()};
const panel=o=>{open=o;P.hidden=!o;if(o){if(S.off)toggle();taps=[];sc=goal=FAR;label();wake()}};
cv.onclick=toggle;cv.onkeydown=e=>{if(e.key=='Enter'||e.key==' ')toggle()};$('#bo').onclick=()=>panel(!open);$('#bx').onclick=()=>panel(0);$('#bz').onclick=()=>{const s=song();if(s&&s.tp){s.b=0;s.tp=0;asked={}}put(0,1)};$('#bm').onclick=()=>put(val-1,1);$('#bq').onclick=()=>put(val+1,1);
box.classList.toggle('off',!!S.off);

let raf=0,prev=0;
function frame(t){raf=0;const dt=Math.min(100,t-prev||16);prev=t;if(box.hidden||document.hidden)return;sync();cur+=(est-cur)*(1-exp(-dt/300));colors();if(!document.body.classList.contains('amb'))bars(t,dt);if(open){zoomStep(dt);ruler()}
 if(open||quiet<3)raf=requestAnimationFrame(frame)}
const wake=()=>{quiet=0;if(!raf)raf=requestAnimationFrame(frame)};
let was='';function watch(){const v=!!(sp&&now&&now.id&&now.id!='ad'&&Date.now()-spOn<3e5);if(box.hidden==v){box.hidden=!v;if(!v)panel(0);fitAll()}if(!v)return;sync();if(now.id!=was){was=now.id;taps=[];label()}tempo();if(now.on&&!S.off||open)wake()}
setInterval(watch,250);document.addEventListener('visibilitychange',watch);
return{beat:()=>beat(song()),get:()=>({...song(),z:sc,val,H:[...H],raf:!!raf}),tapAt}})();
