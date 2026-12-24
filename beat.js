'use strict';
/* Equalizer in the bottom row while Spotify plays. Spotify gives apps no sound, so it listens to the room through the microphone (Ear below;
   nothing is recorded or sent), helped by what Song (song.js) finds online. When it isn't listening or can't hear the music, it runs on a clock:
   tempo from ReccoBeats (by Spotify track ID) or from tapping, song position from Spotify, and one delay per song that says where the beat falls.
   localStorage.bt = {off, src: 'mic' or 'beat', ok: microphone allowed before, s:{trackId:{b: beats per minute, d: delay in ms, u: last used}}} */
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
function tempo(){const s=song();if(!s||(s.b&&s.k!=null)||busy||S.off||!/^[0-9A-Za-z]{22}$/.test(now.id)||Date.now()<(asked[now.id]||0))return;const id=now.id;busy=1;asked[id]=Date.now()+6e4;
 Song.get('https://api.reccobeats.com/v1/audio-features?ids='+id).then(d=>{const x=(d&&d.content||[]).find(x=>x&&String(x.href).includes(id))||null,b=x&&+x.tempo;asked[id]=Date.now()+36e5;if(b>30&&b<260){const e=S.s[id];if(!e.b||e.est){e.b=b;delete e.est}e.k=x.key>=0?['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][x.key]+(x.mode?' major':' minor'):'';keep()}},()=>{}).finally(()=>{busy=0;label()})}

const info=()=>{const s=song();if(!s)return null;const i=Song.of(now,s,label);if(i&&i.clip&&!s.b){s.b=i.clip.bpm;s.est=1;keep()}return i}; // starts the lookups the first time it sees a song

// --- listening ---
const Ear=(()=>{let cx,an,ms0,F,st='off',err='',at=0,good=0,quietT=0,lo=[],hi=[],sl=[];const BN=64;
 async function start(){if(st=='on'||st=='wait')return;const md=navigator.mediaDevices;if(!md||!md.getUserMedia){st='err';err='This browser has no microphone access.';return label()}st='wait';err='';label();
  try{cx=cx||new(window.AudioContext||window.webkitAudioContext)();cx.resume();const s=await md.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});if(st!='wait'){s.getTracks().forEach(t=>t.stop());return}
   ms0=s;s.getTracks().forEach(t=>t.onended=()=>stop());if(cx.state!='running')await Promise.race([cx.resume(),new Promise(r=>setTimeout(r,1500))]);if(cx.state!='running'){stop();return}
   an=cx.createAnalyser();an.fftSize=2048;an.smoothingTimeConstant=0;an.minDecibels=-110;const src=cx.createMediaStreamSource(s);src.connect(an);an._s=src;F=new Float32Array(an.frequencyBinCount);lo=[];hi=[];sl=[];st='on';good=at=Date.now();S.ok=1;keep();wake()}
  catch(e){stop();st='err';err=e.name=='NotAllowedError'?'The microphone is off for this page. Turn it on in Settings, Apps, Safari, Microphone, then tap Listen again.':'The microphone didn’t start. Tap Listen to try again.'}label()}
 function stop(){if(ms0)ms0.getTracks().forEach(t=>{t.onended=null;t.stop()});if(an)an._s.disconnect();ms0=an=null;if(cx&&cx.state=='running')cx.suspend();if(st!='off'){st='off';label()}}
 // 4 parts of N bars. Each band is measured against its own recent quiet and loud, so any volume fills the bars and a steady hum doesn't.
 // Sudden and wide = drums, held = notes. Whether the notes are voice or melody: lyric times (w, null = unknown) and the song's own clip (share)
 function read(dt,w,share){an.getFloatFrequencyData(F);const hz=cx.sampleRate/2048,X=[],Q=[];let mv=0,wide=0;
  for(let i=0;i<BN;i++){const a=45*Math.pow(300,i/BN)/hz,b=45*Math.pow(300,(i+1)/BN)/hz;let d;
   if(b-a<1.5){const m=(a+b)/2,k=Math.floor(m);d=F[k]+(F[k+1]-F[k])*(m-k)}else{let p=0,c=0;for(let k=Math.ceil(a);k<=b;k++){p+=Math.pow(10,F[k]/10);c++}d=10*Math.log10(p/c)}
   d=Math.max(-105,isFinite(d)?d:-105);if(lo[i]==null){lo[i]=d-3;hi[i]=d+12;sl[i]=0}
   lo[i]=d<lo[i]?lo[i]+(d-lo[i])*Math.min(1,dt/120):lo[i]+(d-lo[i])*Math.min(1,dt/3500);hi[i]=d>hi[i]?d:hi[i]-dt*.004;const span=Math.max(20,hi[i]-lo[i]-3);
   const x=d<-92?0:Math.max(0,Math.min(1,(d-lo[i]-5)/(span-5)));sl[i]+=(x-sl[i])*(1-exp(-dt/130));const q=Math.max(0,x-sl[i]);X.push(x);Q.push(q);mv+=x;if(q>.22)wide++}
  mv/=BN;wide/=BN;if(mv>.12)good=Date.now();const N=Song.N,v=w==null?.6:w,pick=(A,l,u,j)=>{const f=l*Math.pow(u/l,(j+.5)/N),z=Math.max(0,Math.min(BN-1.01,Math.log(f/45)/Math.log(300)*BN-.5)),k=Math.floor(z);return A[k]+(A[k+1]-A[k])*(z-k)};
  return Song.PART.map(([l,u],g)=>[...Array(N)].map((_,j)=>{if(g==1){const f=l*Math.pow(u/l,(j+.5)/N);return Math.min(1,pick(Q,l,u,j)*1.7*(f<130||f>5e3?1:.35+Math.min(.65,wide*2)))}
   const x=pick(X,l,u,j);if(!g)return Math.pow(x,1.3);const held=Math.min(x,pick(sl,l,u,j)*1.5+.12),f=l*Math.pow(u/l,(j+.5)/N),s=f>4500?.2:share?share[Math.max(0,Math.min(N-1,Math.floor(Math.log(f/180)/Math.log(25)*N)))]:.6;return Math.pow(g==2?held*v*Math.min(1,.45+s*.8):held*(1-v*Math.min(.85,.25+s*.7)),1.2)}))}
 return{start,stop,read,get on(){return st=='on'},get st(){return st},get err(){return err},hears:()=>st=='on'&&Date.now()-good<4e3}})();
const mic=()=>S.src!='beat';

// --- the bars ---
const size=c=>{const r=Math.min(2,devicePixelRatio||1),w=c.clientWidth,h=c.clientHeight;if(c.width!=Math.round(w*r)||c.height!=Math.round(h*r)){c.width=Math.round(w*r);c.height=Math.round(h*r)}const x=c.getContext('2d');x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,w,h);return[x,w,h]};
let col={},colT=0;const colors=()=>{if(Date.now()-colT<1e3)return;colT=Date.now();const c=getComputedStyle(document.body);['accent','text','sub','line'].forEach(k=>col[k]=c.getPropertyValue('--'+k).trim())};
const rnd=(a,b)=>{const v=sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v)};
// how hard a hit still sounds, f of a beat after it; rises only in the last 5% before it, so the peak is on the beat
const hit=(f,k)=>f>.95?(f-.95)*20*.9:exp(-f*k);
let H=[],GL=[0,0,0,0],quiet=0,src='';const PN=['Bass','Drums','Vocals','Melody'];
// four parts side by side. In order of preference: the room's real sound, the song's own clip in time with the beat, the tempo alone, a calm wave
function bars(t,dt){const s=song(),[x,w,h]=size(cv),N=Song.N,live=now&&now.on&&!S.off,q=live&&s&&s.b?beat(s):null,i=live?info():null,sg=i?Song.sing(i,pos()-s.d):null,low=!S.off&&S.lo,lab=w>220?16:0,gap=Math.min(18,w*.03),gw=(w-3*gap)/4,n=Math.max(4,Math.min(N,Math.floor((gw+3)/7))),bw=(gw+3)/n,bh=(h-lab-6)*(low?.4:1);let top=0,A=null;src='';
 if(live&&Ear.on){A=Ear.read(dt,sg,i&&i.clip&&i.clip.share);if(Ear.hears())src='ear';else A=null}
 if(!A&&q!=null&&i&&i.clip){src='clip';A=Song.at(i.clip,(q+45*s.b/6e4)*Math.pow(2,Math.round(Math.log(i.clip.bpm/s.b)/Math.LN2)));if(sg!=null){A[2]=A[2].map(v=>v*sg);A[3]=A[3].map(v=>Math.min(1,v*(1.25-.35*sg)))}}
 if(!A&&q!=null){src='beat';const k=Math.floor(q),f=q-k,e=((q*2)%1+1)%1,kk=f>.95?k+1:k,sw=(a,j)=>.16+.12*sin(t/260+j*.9+a)+.08*sin(t/170-j*.6);A=[0,1,2,3].map(g=>[...Array(N)].map((_,j)=>{const p=j/(N-1),r=.72+.42*rnd(j+g*20,kk);
   return Math.min(1,g==0?hit(f,2.6)*(1-p*.5)*r:g==1?(hit(f,5)*(p<.35?1:Math.abs(kk)%2?.8:.25)+(p>.7?hit(e,5)*.5:0))*r:g==2?(sg==null?.5:sg)*(sw(0,j)+.35*exp(-Math.pow((p-.4)/.3,2))+.2*hit(f,3)*r):sw(2,j)*1.4+.25*hit(f,3)*r)}))}
 x.textAlign='left';x.font='500 12px Hanken,system-ui';x.textBaseline='alphabetic';
 for(let g=0;g<4;g++){const x0=g*(gw+gap);let sum=0;for(let b=0;b<n;b++){const j=n==1?0:b*(N-1)/(n-1),k=Math.min(N-2,Math.floor(j)),v=A?A[g][k]+(A[g][k+1]-A[g][k])*(j-k):live?.14+.09*sin(t/420+(g*n+b)*.5):0,ix=g*n+b,o=H[ix]||0,ear=src=='ear';
   H[ix]=v>o?o+(v-o)*Math.min(1,dt/(ear?9:18)):Math.max(v,o-dt/(g==1?230:g==0?320:420));sum+=H[ix];top=Math.max(top,H[ix]);const y=Math.max(3,H[ix]*bh);x.fillStyle=low?col.sub:col.accent;x.globalAlpha=low?.12+.3*H[ix]:.35+.65*Math.min(1,H[ix]*1.4);x.fillRect(x0+b*bw,h-lab-2-y,Math.max(2,bw-3),y)}
  GL[g]=sum/n;if(lab&&!low&&!S.off){x.globalAlpha=live?1:.8;x.fillStyle=GL[g]>.12?col.text:col.sub;x.fillText(PN[g],x0,h-4)}}
 H.length=4*n;x.globalAlpha=1;quiet=live?0:top<.01?quiet+1:0}

// --- the delay ruler: drag it under the fixed line. Slow down and it zooms in, speed up and it zooms out, like the iPhone video timeline ---
const FAR=.35,NEAR=9;let sc=FAR,goal=FAR,val=0,dr=null,spd=0,slow=0,open=0;
function ruler(){const s=song();if(!s)return;const[x,w,h]=size(R),c=w/2,X=v=>c+(v-val)*sc,stp=[1,2,5,10,25,50,100,250,500].find(k=>k*sc>=58)||500,sub=stp/(stp%5?(stp==1?1:2):5),near=sc>2.5;
 x.fillStyle=col.line;x.fillRect(X(-MAX),h-26,2*MAX*sc,1);x.textAlign='center';x.font='600 13px Hanken,system-ui';
 const a=Math.max(-MAX,Math.floor((val-c/sc)/sub)*sub),b=Math.min(MAX,val+c/sc+sub);for(let v=a;v<=b+1e-6;v+=sub){const maj=Math.abs(v/stp-Math.round(v/stp))<1e-6,px=X(v),fade=Math.max(0,1-Math.pow(Math.abs(px-c)/c,3));x.globalAlpha=fade;x.fillStyle=maj?col.text:col.sub;x.fillRect(px-.75,h-26-(maj?26:13),1.5,maj?26:13);if(maj){x.fillStyle=col.sub;const r=Math.round(v);x.fillText((r>0?'+':r<0?'−':'')+Math.abs(r),px,h-7)}}
 const f=s.b&&now.on?beat(s):.9,p=hit(f-Math.floor(f),5),r=5+p*7;x.globalAlpha=1;x.fillStyle=col.accent;x.fillRect(c-1.5,14,3,h-40);x.globalAlpha=.35+.65*p;x.beginPath();x.arc(c,14,r,0,7);x.fill();x.globalAlpha=1;
 R.dataset.z=near?1:0}
const text=()=>{const v=Math.round(val);return(v>0?'+':v<0?'−':'')+Math.abs(v)+' ms'};
function label(){const s=song();if(!s)return;if(!dr)val=s.d;const e=Ear.st,M=mic();$('#bo').textContent=said>Date.now()?S.off?'Off':S.lo?'Low':'On':M?(e=='on'?'Live':e=='wait'?'…':'Listen'):s.d?text():'Delay';P.classList.toggle('mic',M);P.querySelectorAll('[data-src]').forEach(b=>b.classList.toggle('on',(b.dataset.src=='mic')==M));
 $('#bl').textContent=e=='on'?(Ear.hears()?'Listening. The bars follow the real sound.':'Can’t hear the music, so the bars follow '+(src=='clip'?'a clip of this song':'the tempo')+'. Turn it up or move the iPad closer to the speaker.'):e=='wait'?'Waiting for the microphone…':Ear.err||'Uses the iPad’s microphone to follow the real sound. Nothing is recorded or sent. If Spotify plays on this same iPad, listening may pause it.';$('#be').textContent=e=='on'?'Stop listening':'Listen';
 const i=info(),f=i?[i.genre,i.year,s.b?Math.round(s.b)+' BPM':'',s.k||''].filter(Boolean).join(', '):'';$('#bi').textContent=!i?'':(f||(i.busy?'Looking this song up…':'Nothing found online for this song'))+(i.busy&&f?'. Still looking…':f?'. '+(i.sung?i.sung.length?'Vocals follow the lyrics':'Instrumental':'No lyric timing found')+(i.clip?', parts learned from a clip.':'.'):'');
 $('#bv').textContent=text();$('#bb').textContent=s.b?(s.b%1?s.b.toFixed(1):s.b)+' BPM':'No tempo';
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
// three modes: on, low (small, gray, no names) and off. Tapping the bars goes round them
let said=0;const show=()=>{box.classList.toggle('off',!!S.off);box.classList.toggle('low',!S.off&&!!S.lo);const m=S.off?2:S.lo?1:0;P.querySelectorAll('[data-m3]').forEach(b=>b.classList.toggle('on',b.dataset.m3==m));cv.setAttribute('aria-label','Equalizer, '+['on','low','off'][m]+'. Tap to change')};
const mode=m=>{S.off=m==2?1:0;S.lo=m==1?1:0;keep();show();if(S.off){panel(0);Ear.stop()}said=Date.now()+1300;setTimeout(label,1350);label();wake()};
const next=()=>mode(S.off?0:S.lo?2:1);P.querySelectorAll('[data-m3]').forEach(b=>b.onclick=()=>mode(+b.dataset.m3));
const panel=o=>{open=o;P.hidden=!o;if(o){if(S.off)mode(0);taps=[];sc=goal=FAR;label();wake()}};
cv.onclick=next;cv.onkeydown=e=>{if(e.key=='Enter'||e.key==' ')next()};$('#bo').onclick=()=>mic()&&Ear.st!='on'&&Ear.st!='wait'&&!open&&!Ear.err?(S.off&&mode(0),Ear.start()):panel(!open);$('#be').onclick=()=>{if(Ear.on){Ear.stop();S.ok=0;keep()}else Ear.start()};P.querySelectorAll('[data-src]').forEach(b=>b.onclick=()=>{S.src=b.dataset.src;keep();if(mic())Ear.start();else Ear.stop();label()});
// allowed before: start again with the first touch while music plays (iPad needs a touch to open the microphone)
addEventListener('click',()=>{if(S.ok&&mic()&&!S.off&&!box.hidden&&now&&now.on&&Ear.st=='off')Ear.start()});$('#bx').onclick=$('#by').onclick=()=>panel(0);$('#bz').onclick=()=>{const s=song();if(s&&s.tp){const i=info();if(i){i.clip=null;i.fail=1;i.t=i.n=0}s.b=0;s.tp=0;asked={}}put(0,1)};$('#bm').onclick=()=>put(val-1,1);$('#bq').onclick=()=>put(val+1,1);
show();

let raf=0,prev=0;
function frame(t){raf=0;const dt=Math.min(100,t-prev||16);prev=t;if(box.hidden||document.hidden)return;sync();cur+=(est-cur)*(1-exp(-dt/300));colors();if(!document.body.classList.contains('amb'))bars(t,dt);if(open){zoomStep(dt);ruler()}
 if(open||quiet<3)raf=requestAnimationFrame(frame)}
const wake=()=>{quiet=0;if(!raf)raf=requestAnimationFrame(frame)};
let was='',pz=0;function watch(){const v=!!(sp&&now&&now.id&&now.id!='ad'&&Date.now()-spOn<3e5);if(box.hidden==v){box.hidden=!v;box.parentNode.classList.toggle('on',v);if(!v){panel(0);Ear.stop()}fitAll()}if(!v)return;sync();if(now.id!=was){was=now.id;taps=[];label()}tempo();info();if(Ear.on&&!now.on){if(!pz)pz=Date.now();if(Date.now()-pz>1e4)Ear.stop()}else pz=0;if(document.hidden)Ear.stop();if(open)label();if(now.on&&!S.off||open)wake()}
if(!solo)setInterval(watch,250);document.addEventListener('visibilitychange',watch);
return{Ear,info,pos,song,beat:()=>beat(song()),get:()=>({...song(),z:sc,val,H:[...H],G:[...GL],src,at:pos(),raf:!!raf}),tapAt}})();
