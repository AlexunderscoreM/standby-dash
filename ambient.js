'use strict';
/* Ambient graphics, idle page cycling and burn-in protection. Loads after app.js and uses its globals.
   Settings: C.set.amb = {bg, cyc, wait (minutes), sec (seconds per page)}; edited in the Theme dialog. */
const Amb=(()=>{
const cfg=()=>({bg:true,cyc:true,wait:2,sec:30,...C.set.amb}),B=document.body,TAU=Math.PI*2,sin=Math.sin,cos=Math.cos;
const cv=document.createElement('canvas'),tx=document.createElement('div');cv.id='amb';tx.id='amt';tx.innerHTML='<div class=at></div><p class=al></p>';B.prepend(cv);B.append(tx);
const g=cv.getContext('2d');let W=0,H=0,col={},wet=null,cur='field';
const size=()=>{const d=Math.min(devicePixelRatio||1,1.5);W=innerWidth;H=innerHeight;cv.width=W*d;cv.height=H*d;g.setTransform(d,0,0,d,0,0)};
const paint=()=>{const s=getComputedStyle(B);['text','sub','accent','line','bg'].forEach(k=>col[k]=s.getPropertyValue('--'+k).trim())};
const wx1=()=>{if(fc&&fc.p)fc.p.then(w=>{wet=w.current},()=>{})};
const kind=()=>{const c=wet?wet.weather_code:0;return (c>=71&&c<=77)||c==85||c==86?'snow':c>=51?'rain':''};

// --- the graphics. t is in seconds; every one keeps moving so no pixel stays lit ---
const wave=(x,i,t)=>sin(x*.0042+t*.05+i*.33)*.5+sin(x*.0091-t*.037+i*.21)*.3+sin(x*.0017+t*.021-i*.12)*.7;
// touch the screen and a wave runs out through the lines
let rp=[];const rip=(x,y)=>{let o=0;for(const r of rp){const a=(Date.now()-r.t)/1e3,d=Math.hypot(x-r.x,y-r.y),f=d-a*Math.max(W,H)*.75;o+=sin(f*.045)*Math.exp(-f*f/9e3)*26*Math.max(0,1-a/1.5)}return o};
if(!solo&&!matchMedia('(prefers-reduced-motion:reduce)').matches)addEventListener('pointerdown',e=>{if(rp.length>3)rp.shift();rp.push({x:e.clientX,y:e.clientY,t:Date.now()});cv.classList.add('rip')},true);
const S={
 // contour lines: taller and quicker in wind, with rain or snow falling through
 field(t){const n=22,wind=wet?wet.wind_speed_10m:5,am=H*.05*(1+Math.min(wind,30)/12),tt=t*(1+Math.min(wind,30)/15),hot=Math.floor(t/20)%n,st=Math.max(10,W/80);
  for(let i=0;i<n;i++){g.beginPath();for(let x=-st;x<=W+st;x+=st){const y=H*(i+.5)/n+sin(t*.03)*H*.03+wave(x,i,tt)*am+rip(x,H*(i+.5)/n);x<0?g.moveTo(x,y):g.lineTo(x,y)}
   g.strokeStyle=i==hot?col.accent:col.sub;g.globalAlpha=i==hot?.95:.25+.45*(.5+.5*sin(i*.7+t*.1));g.lineWidth=i==hot?2:1.2;g.stroke()}
  fall(t)},
 // rings: hours, minutes and seconds as three arcs around a wandering centre
 rings(t){const d=new Date(),p=parts2(d),s=d.getSeconds()+d.getMilliseconds()/1e3,m=p.m+s/60,h=p.h%12+m/60,R=Math.min(W,H)*.62,cx=W*(.62+.14*sin(t*.021)),cy=H*(.5+.16*cos(t*.017));
  [[h/12,1,.9],[m/60,.72,.75],[s/60,.44,1]].forEach(([f,r,a],i)=>{g.lineWidth=2;g.globalAlpha=.35;g.strokeStyle=col.line;g.beginPath();g.arc(cx,cy,R*r,0,TAU);g.stroke();
   g.globalAlpha=a;g.strokeStyle=i==2?col.accent:col.text;g.lineWidth=i==2?4:2.5;g.beginPath();g.arc(cx,cy,R*r,-TAU/4,-TAU/4+TAU*f);g.stroke();
   for(let k=0;k<60;k++){const an=k/60*TAU+t*.004*(i+1),q=k%5?6:13;g.globalAlpha=k/60<f?.55:.2;g.lineWidth=1;g.strokeStyle=col.sub;g.beginPath();g.moveTo(cx+cos(an-TAU/4)*(R*r-10),cy+sin(an-TAU/4)*(R*r-10));g.lineTo(cx+cos(an-TAU/4)*(R*r-10-q),cy+sin(an-TAU/4)*(R*r-10-q));g.stroke()}});
  fall(t)},
 // day: the sun's real path today, with a sliced sun where it is now
 day(t){const s=C.set.geo||{lat:40,lon:-74},now=Date.now(),alt=k=>Dome.sun(now+k*36e5,s.lat,s.lon).alt,hz=H*(.6+.04*sin(t*.03)),k=H*.42/80,sh=sin(t*.019)*W*.05;
  const X=h=>W/2+h/12*W*.56+sh,Y=a=>hz-a*k;
  g.lineWidth=1;g.strokeStyle=col.sub;for(let i=0;i<14;i++){g.globalAlpha=.5*(1-i/14);const y=hz+Math.pow(i+((t*.06)%1),1.6)*H*.008;g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
  g.globalAlpha=.8;g.lineWidth=1.5;g.beginPath();for(let h=-14;h<=14;h+=.5){const x=X(h),y=Y(alt(h));h==-14?g.moveTo(x,y):g.lineTo(x,y)}g.stroke();
  const a=alt(0),x=X(0),y=Y(a),r=Math.min(W,H)*.13,up=a>-1;g.fillStyle=up?col.accent:col.sub;g.globalAlpha=up?1:.6;
  const sl=11,off=(t*1.5)%(2*r/sl);for(let i=-1;i<=sl;i++){const y0=-r+i*2*r/sl+off,h=2*r/sl*(.82-.5*Math.max(0,i)/sl);for(let v=0;v<h;v+=1.5){const q=y0+v;if(q<=-r||q>=r)continue;const w=Math.sqrt(r*r-q*q);g.fillRect(x-w,y+q,2*w,1.6)}}
  fall(t)}};
const parts2=d=>{const p={};new Intl.DateTimeFormat('en-US',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:C.set.tz}).formatToParts(d).forEach(x=>p[x.type]=+x.value);return{h:p.hour,m:p.minute}};
function fall(t){const k=kind();if(!k)return;g.strokeStyle=g.fillStyle=col.text;g.lineWidth=1;
 for(let i=0;i<70;i++){const a=(i*.61803)%1,b=(i*.41421)%1,v=k=='snow'?.03+.03*b:.5+.4*b,y=((b*7+t*v)%1.1-.05)*H,x=(a+(k=='snow'?sin(t*.4+i)*.012:(y/H)*-.04))*W;g.globalAlpha=.3+.4*b;
  if(k=='snow'){g.beginPath();g.arc(x,y,1.2+b*1.6,0,TAU);g.fill()}else{g.beginPath();g.moveTo(x,y);g.lineTo(x-3,y+H*.035);g.stroke()}}}
// soften the graphic behind the time so it stays readable
function clear(){const r=tx.getBoundingClientRect(),w=r.width*.72,h=r.height*.95;if(!w||!h)return;g.save();g.globalAlpha=1;g.globalCompositeOperation='destination-out';g.translate(r.left+r.width/2,r.top+r.height/2);g.scale(w,h);
 const q=g.createRadialGradient(0,0,0,0,0,1);q.addColorStop(0,'rgba(0,0,0,.95)');q.addColorStop(.65,'rgba(0,0,0,.9)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(-1,-1,2,2);g.restore()}
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;let pc=0,dt=0;
function draw(){const am=B.classList.contains('amb'),on=!document.hidden&&(am||(cfg().bg&&$('#zoom').hidden&&!B.classList.contains('edit')));
 if(on){const n=Date.now();if(n-pc>2e3){pc=n;paint();wx1();if(cv.width!=Math.floor(W*Math.min(devicePixelRatio||1,1.5))||W!=innerWidth||H!=innerHeight)size()}
  g.globalAlpha=1;g.clearRect(0,0,W,H);S[am?cur:'field'](n/1e3%1e5);if(am)clear()}
 cv.style.visibility=on?'':'hidden';if(rp.length&&Date.now()-rp[0].t>1500)rp.shift();if(!rp.length)cv.classList.remove('rip');clearTimeout(dt);dt=setTimeout(draw,still?3e4:rp.length?25:am?50:100)}

// --- what matters right now: [weight, line for the ambient screen] per tile ---
const seen={};let boot=Date.now();
function matters(b){const t=b.dataset.t,x=b.textContent,now_=Date.now();
 if(t=='plan'&&window.PPage&&PPage.matters)return PPage.matters();
 if(t=='goals'&&window.Goals&&window.GRemind){const cut=s=>s.length>60?s.slice(0,57).trim()+'...':s,ds=GRemind.due(),td=Goals.today().filter(x=>!x.done),h=td.filter(x=>x.k=='hab').length,nx=GRemind.next();
  if(!Goals.all.some(g=>g.st=='active'))return[-1];
  if(ds.length)return[4,ds.length>1?ds.length+' goal reminders waiting':`${cut(ds[0].g.t)}, ${GRemind.at(ds[0].r.time)}`];
  if(td.length)return[2,h?`${h} habit${h>1?'s':''} left today`:`${td.length} step${td.length>1?'s':''} due`];
  return nx&&nx.day==Goals.day()?[1,`${cut(nx.t)} at ${GRemind.at(nx.time)}`]:[0]}
 if(b.querySelector('.si')||/Hold, (then )?tap|Couldn't load|Tap to connect/.test(x))return[-1];
 if(t=='cal'){const e=[...b.querySelectorAll('[data-at]')].map(e=>[+e.dataset.at,e]).filter(e=>e[0]>now_).sort((a,b)=>a[0]-b[0])[0],m=e&&Math.ceil((e[0]-now_)/6e4);
  if(m<=60)return[m<=15?6:3,`${e[1].parentNode.querySelector('span').textContent} in ${m} min`]}
 if(t=='mail'||t=='feed'){const r=b.querySelector('.r span,.ml strong'),v=r?r.textContent:'';if(!seen[t])seen[t]={v,at:0};else if(v&&seen[t].v!=v)seen[t]={v,at:now_};
  if(now_-seen[t].at<18e5)return[3,t=='mail'?'New mail':'New in your feed']}
 if(t=='usage'||t=='pace'){const h=hist(),e=h[h.length-1];if(e&&now_-e[0]<36e5&&e[1]<=25)return[3,`Claude: ${cp(e[1])}% ${cw()}`]}
 if((t=='dome'||t=='weather')&&wet&&wet.weather_code>=45)return[2,`${wx(wet.weather_code)}, ${Math.round(wet.temperature_2m)}°`];
 if(t=='today'&&wetSoon&&wetSoon.p>=50&&!kind())return[2,`Rain or snow likely at ${wetSoon.at}`];
 if(t=='stats'){const l=[...b.querySelectorAll('.q>*')].find(c=>/Low,/.test(c.textContent));if(l)return[2.5,`${l.querySelector('small').textContent} is low`]}
 if(t=='focus')return window.Focus&&Focus.on()?[3,'']:[-1];
 if(t=='music'&&sp&&now&&now.on)return[2.5,'Playing '+now.name];
 return[0]}
const playing=()=>!!(sp&&now&&now.on&&now.id&&Date.now()-now.at<6e4);
// every stop in the rotation, with its weight: relevant pages come round more often, pages that aren't set up rarely
function stops(){const o=[];let best=[0,''];
 document.querySelectorAll('#pages section').forEach((s,i)=>{const m=[...s.querySelectorAll('.f:not(.bk) .b')].map(matters);if(!m.length)return;
  m.forEach(x=>{if(x[0]>best[0])best=x});o.push({k:'p'+i,i,w:m.every(x=>x[0]<0)?.15:1+Math.min(7,m.reduce((a,x)=>a+Math.max(0,x[0]),0))})});
 // while music plays or a focus timer runs, each has its own full screen in the rotation
 if(playing()){o.push({k:'music',w:4});if(best[0]<2.5)best=[2.5,`Playing ${now.name}`]}
 if(window.Focus&&Focus.on()&&!$('#pages .b[data-t=focus]'))o.push({k:'focus',w:4});
 o.push({k:'amb',w:1.6});return{o,line:best[1]}}

// --- idle rotation ---
let last=+sessionStorage.lt||Date.now(),idle=false,mz=false,at=0,when={},on='',busyT=0,eat=0,spot=0,sc=-1;
const busy=()=>!!(window.PForm&&PForm.busy&&PForm.busy())||!idle&&!mz&&!!$('#zoom .lyr')&&!!(now&&now.on)||B.classList.contains('edit')||!!$('dialog[open]')||!$('#card').hidden||!$('#bp').hidden||!!$('.flipped')||!!$('#zoom .spset')||/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName);
// mz: the music screen was opened by the rotation, so it doesn't count as someone reading the lyrics
function next(){const{o,line}=stops(),n=Date.now(),c=o.filter(x=>x.k!=on);at=n;if(!c.length)return;
 c.forEach(x=>x.v=x.w*(n-(when[x.k]||n-6e4*5)));const x=c.sort((a,b)=>b.v-a.v)[0];go(x,line)}
function go(x,line){on=x.k;when[on]=Date.now();B.classList.add('sw');clearTimeout(busyT);busyT=setTimeout(()=>{
  if(!idle)return B.classList.remove('sw');
  B.classList.toggle('amb',x.k=='amb');if(!$('#zoom').hidden)zoom();
  if(x.k=='amb'){cur=['field','rings','day'][sc=(sc+1)%3];spot=(spot+1+Math.floor(Math.random()*4))%6;text(line)}
  else if(x.k=='music'||x.k=='focus'){zoomTo(x.k);mz=x.k=='music'}else{const p=$('#pages');p.scrollLeft=x.i*p.clientWidth;Motion.enter(x.i)}
  B.classList.remove('sw')},700)}
let ln='';function text(l){if(l!=null)ln=l;const d=new Date(),p=parts(d,C.set.tz),f=window.Focus&&Focus.line();tx.className='s'+spot;tx.firstChild.textContent=f?f[0]:p.hour+':'+p.minute;
 tx.lastChild.textContent=f?f[1]+(playing()?'. Playing '+now.name:''):ln||d.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:C.set.tz})+(wet?`, ${Math.round(wet.temperature_2m)}°`:'')}
function start(){if(window.PForm&&PForm.idle)PForm.idle();idle=true;when={};on='p'+idx();when[on]=Date.now();B.classList.add('idle');next()}
function wake(e){last=Date.now();try{sessionStorage.lt=last}catch{}if(!idle)return;
 // the touch that wakes the ambient screen, or lands on the hidden buttons, does nothing else, except on a reminder's buttons
 if(e&&e.target.closest&&e.target.closest('#gro'));else if(B.classList.contains('amb')||B.classList.contains('sw')||(e&&e.clientY>=$('#dock').getBoundingClientRect().top))eat=Date.now();
 idle=false;clearTimeout(busyT);B.classList.remove('idle','amb','sw')}
addEventListener('pointerdown',wake,true);let mx,my;addEventListener('pointermove',e=>{if(e.pointerType!='mouse')return;const m=mx!=null&&Math.hypot(e.clientX-mx,e.clientY-my)>2;if(m||mx==null){mx=e.clientX;my=e.clientY}if(m){wake();eat=0}},true);addEventListener('keydown',wake,true);
addEventListener('click',e=>{if(Date.now()-eat<800){eat=0;e.stopPropagation();e.preventDefault()}},true);

// --- burn-in: everything glides along a slow, never-repeating path that covers most of the margin ---
const probe=document.createElement('i');probe.style.cssText='position:absolute;top:0;left:0;width:0;visibility:hidden;pointer-events:none;height:var(--st)';B.append(probe);
function drift(){const s=$('#pages section'),m=s?parseFloat(getComputedStyle(s).paddingLeft)||16:16,a=Math.min(m,parseFloat(getComputedStyle($('#app')).paddingBottom)||16)*.7,t=Date.now()/1e3;
 const x=Math.round(a*sin(t/67)),st=parseFloat(getComputedStyle(probe).height)||0,y0=navigator.standalone?-Math.min(a,Math.max(0,parseFloat(getComputedStyle($('#app')).paddingTop)-st)):-a, // up only as far as the clock and battery allow
  k=sin(t/105+1),y=Math.round((a+y0)/2+(a-y0)/2*k);$('#app').style.transform=`translate(${x}px,${y}px)`;tx.style.transform=`translate(${Math.round(x*2.2)}px,${Math.round(y*2.2)}px)`}
if(!solo)setInterval(()=>{if(document.hidden)return;drift();if($('#zoom').hidden)mz=false;const c=cfg(),n=Date.now();if(B.classList.contains('amb'))text();
 if(!c.cyc||busy()){if(idle)wake();return}
 if(!idle){if(n-last>=Math.max(.2,+c.wait||2)*($('#zoom .T-msg')?5:1)*6e4)start()}else if(n-at>=Math.max(8,+c.sec||30)*1e3)next()},1e3);

// --- settings, inside the Theme dialog ---
const ui=()=>{const c=cfg();$('#ambs').innerHTML=`<label class=ck><input type=checkbox data-a=bg ${c.bg?'checked':''}> Moving background</label><label class=ck><input type=checkbox data-a=cyc ${c.cyc?'checked':''}> Cycle pages when idle</label><label>Start after (minutes)<input type=number inputmode=decimal min=1 data-a=wait value=${+c.wait}></label><label>Time on each page (seconds)<input type=number inputmode=numeric min=8 data-a=sec value=${+c.sec}></label><button id=anow>Start now</button>`};
$('#thm').addEventListener('click',ui);
$('#ambs').addEventListener('input',e=>{const k=e.target.dataset.a;if(!k)return;const v=e.target.type=='checkbox'?e.target.checked:+e.target.value;if(v===0)return;C.set.amb={...C.set.amb,[k]:v};save()});
$('#ambs').addEventListener('click',e=>{if(e.target.id!='anow')return;e.target.blur();hide($('#tdlg'));edit(false);start()});
if(!solo){size();paint();drift();draw()} // goals only on a phone: no background, no drift, no rotation
return{start,wake,next,stops,go,get idle(){return idle},get on(){return on},set scene(v){cur=v}}})();
