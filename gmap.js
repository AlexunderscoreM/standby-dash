'use strict';
/* The goals mind map in 3D: every goal is a neuron. GoalMap.mount(el,{open(id)}) and GoalMap.unmount(). Reads Goals, never changes it.
   Places never move when a goal is added: by area each life area owns a fixed direction and fills outward in order (finished, or made), by year a spiral galaxy that only grows at its end.
   The tiny grey points ("dust") are decoration: a web for signals to run through. Everything is one 2D canvas with its own small camera, no libraries.
   Turns slowly and fires now and then at 30 frames a second while visible; still with reduced motion. localStorage.gms = {seen:[ids of accomplishments that have had their bloom]}. */
window.GoalMap=(()=>{
const {PI,sin,cos,min,max,hypot,sqrt,round,floor,abs,pow,exp,log}=Math,T2=PI*2,F='Hanken,-apple-system,system-ui,sans-serif',MO='January,February,March,April,May,June,July,August,September,October,November,December'.split(',');
const clamp=(x,a,b)=>max(a,min(b,x)),out=x=>1-pow(1-x,3),back=x=>1+2.7*pow(x-1,3)+1.7*pow(x-1,2),still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches,editing=()=>document.body.classList.contains('edit');
const rnd=s=>{let h=7;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return((h>>>0)%997)/997};
const date=(d,full)=>`${full?MO[d.slice(5,7)-1]:MO[d.slice(5,7)-1].slice(0,3)} ${+d.slice(8)}, ${d.slice(0,4)}`,many=(n,w)=>`${n} ${w}${n==1?'':'s'}`;
const took=(a,b)=>{const d=Goals.gap(a,b);return d<0?'':d<14?many(max(1,d),'day'):d<60?many(round(d/7),'week'):d<700?many(round(d/30.4),'month'):many(+(d/365.25).toFixed(1),'year')};
let all=null,yr=false; // the two switches; all=null: Accomplished when there is something to show
let root,host,opt,cv,g,P,W=0,H=0,dpr=1,fs=14,pr=0,pb=0,vis,raf=0,offs=[],col={},colT=0,glow,glowOf,seen;
let N=new Map,goals=[],hubs=[],dust=[],E=[],core={x:0,y:0,z:0,E:[]},nDone=0,R=430,touched,va,mv,foc,sel,step,shut=new Set,labs=[],lit,ms=0,frames=0;
// the camera: turned by a (around) and b (up and down), looking at tx,ty,tz, which sits ox,oy pixels from the middle; z is the size there
let V={a:.5,b:.2,z:1,tx:0,ty:0,tz:0,ox:0,oy:0};

// --- data to places ---
const info=x=>{const s=Goals.steps(x),d=x.st=='done'?Goals.day(x.done):'',len=max(0,Goals.gap(x.start,d||Goals.day()));return{n:s.n,done:s.done,d,r:clamp(7+2*sqrt(s.n)+1.3*sqrt(len/30.4),8,20)}};
const link=(a,b,c1,c2,k)=>{const l=hypot(a.tx-b.tx||0,a.ty-b.ty||0,a.tz-b.tz||0),e={a,b,c1,c2,k,l};E.push(e);a.E.push(e);b.E.push(e);return e};
function layout(){
 const G=Goals.all,D=G.filter(x=>x.st=='done');nDone=D.length;const every=all==null?!nDone:all,by=k=>(a,b)=>a[k]-b[k]||(a.id<b.id?-1:1);
 const old=N,sat=new Set(D.map(x=>x.id)),keep=seen.filter(i=>sat.has(i));if(keep.length!=seen.length){seen=keep;store()}
 N=new Map;goals=[];hubs=[];E=[];fires=[];core={x:0,y:0,z:0,tx:0,ty:0,tz:0,E:[],fl:0};
 const node=(id,o)=>{const p=old.get(id),n=p||{id,x:null};Object.assign(n,o,{E:[]});N.set(id,n);return n};
 const goal=(x,o)=>{const p=old.get(x.id),n=node(x.id,{g:x,...info(x),p:Goals.progress(x),...o});if(x.st!='done')n.b=0;else if(!p||!p.ok)n.b=seen.includes(x.id)?0:-1;n.ok=x.st=='done';goals.push(n);return n};
 const hub=(id,t,p,o)=>{const n=node(id,{hub:1,t,tx:p[0],ty:p[1],tz:p[2],c:0,k:0,...o});hubs.push(n);return n};
 if(yr){ // spiral arms in a flat disc: finished goals by date with a mark at each new year, and in Everything a second arm for the rest
  const pitch=(every?310:200)/T2,arm=(list,a0,name,live)=>{if(!list.length)return;let th=0,h=null,last='',J=core;const at=(q=th)=>{const r=150+pitch*q;return[cos(a0+q)*r,0,sin(a0+q)*r]},go=s=>th+=s/(150+pitch*th);
   // the arm itself is a chain of short curves, so signals can run along it
   const on=(n,q0)=>{const m=at((q0+th)/2),a=[J.tx,J.ty,J.tz],b=[n.tx,n.ty,n.tz],c=J==core?m:m.map((v,i)=>2*v-(a[i]+b[i])/2);link(J,n,c,c,live?3:1);J=n};let q0=0;
   list.forEach((x,i)=>{const y=name||Goals.day(x.done).slice(0,4);if(y!=last){if(last)go(84);h=hub('#'+y,y,at(),{live});on(h,q0);q0=th;last=y;go(100)}else go(64);h.c++;if(x.st=='done')h.k++;
    const p=at(),j=node('~'+x.id,{tx:p[0],ty:0,tz:p[2],joint:1});on(j,q0);q0=th;
    const r=hypot(p[0],p[2]),o=i%2?44:-44,n=goal(x,{h,tx:p[0]*(1+o/r),ty:(rnd(x.id)-.5)*110,tz:p[2]*(1+o/r)}),c=[p[0]*(1+o/r*.6),0,p[2]*(1+o/r*.6)];link(j,n,c,c,n.ok?2:0)})};
  arm(D.sort(by('done')),-PI/2,'',1);if(every)arm(G.filter(x=>x.st!='done').sort(by('made')),PI/2,'Not finished',0);
 }else{ // a direction for each area, spread evenly over a slightly flat ball: the usual ones always in the same place, own areas after them
  const A=Goals.AREAS.slice(),L=(every?G.slice().sort(by('made')):D.sort(by('done')));G.slice().sort(by('made')).forEach(x=>A.includes(x.area)||A.push(x.area));
  const S=max(8,Math.ceil(A.length/4)*4),half=1.75/sqrt(S),fl=.8;
  A.forEach((t,i)=>{const y=1-2*(i+.5)/S,az=i*2.39996,q=sqrt(1-y*y),d=[cos(az)*q,y,sin(az)*q],h=hub('#'+t,t,[d[0]*235,d[1]*235*fl,d[2]*235],{live:1});
   const bend=[-d[2]*30,8,d[0]*30];const e=link(core,h,[d[0]*80+bend[0],d[1]*64+bend[1],d[2]*80+bend[2]],[d[0]*160+bend[0],d[1]*128+bend[1],d[2]*160+bend[2]],0);
   const u=[-d[2]/(q||1),0,d[0]/(q||1)],v=[d[1]*u[2],d[2]*u[0]-d[0]*u[2],-d[1]*u[0]];let row=0,k=0;
   L.filter(x=>x.area==t).forEach(x=>{let R0,cap;for(;;){R0=385+row*100;cap=floor(T2*(1-cos(half))*R0*R0/12500);if(k<cap)break;k=0;row++}
    const w=half*sqrt((k+.6)/cap),z=k*2.39996+row*1.3+i,r=R0+(rnd(x.id)-.5)*44,c=cos(w),s=sin(w),b=[0,1,2].map(j=>d[j]*c+(u[j]*cos(z)+v[j]*sin(z))*s);k++;h.c++;if(x.st=='done')h.k++;
    const n=goal(x,{h,tx:b[0]*r,ty:b[1]*r*fl,tz:b[2]*r}),l=hypot(n.tx-h.tx,n.ty-h.ty,n.tz-h.tz);
    link(h,n,[h.tx+d[0]*l*.45,h.ty+d[1]*l*.45*fl,h.tz+d[2]*l*.45],[n.tx-b[0]*l*.35,n.ty-b[1]*l*.35*fl,n.tz-b[2]*l*.35],n.ok?2:1)});
   e.k=h.k?3:h.c?1:0})}
 R=300;N.forEach(n=>R=max(R,hypot(n.tx,n.ty,n.tz)+(n.r||0)));
 // dust: the same every time for the same size
 let s=11;const rn=()=>(s=s*16807%2147483647)/2147483647,Q=max(R,yr?360:430)*1.04,near=(p,a,c)=>a.filter(o=>o!=p).map(o=>[hypot(o.tx-p.tx,o.ty-p.ty,o.tz-p.tz),o]).sort((x,y)=>x[0]-y[0]).slice(0,c);
 dust=[];for(let i=0;i<120;i++){const y=rn()*2-1,a=rn()*T2,q=sqrt(1-y*y),r=Q*(.34+.66*sqrt(rn())),p=[cos(a)*q*r,y*r*(yr?.16:.8),sin(a)*q*r];dust.push({tx:p[0],ty:p[1],tz:p[2],x:p[0],y:p[1],z:p[2],r:1.6+rn()*2.2,E:[],fl:0})}
 const mid=(a,b)=>[(a.tx+b.tx)/2+(rn()-.5)*50,(a.ty+b.ty)/2+(rn()-.5)*(yr?14:50),(a.tz+b.tz)/2+(rn()-.5)*50],real=[...hubs,...goals];
 dust.forEach((p,i)=>{near(p,dust,2).forEach(([,o])=>{if(!p.E.some(e=>e.a==o||e.b==o)){const c=mid(p,o);link(p,o,c,c,4)}});if(i%3==0&&real.length)near(p,real,1).forEach(([,o])=>{const c=mid(p,o);link(p,o,c,c,4)})});
 return old}
function store(){try{localStorage.gms=JSON.stringify({seen})}catch{}}
const settle=()=>N.forEach(n=>{n.x=n.tx;n.y=n.ty;n.z=n.tz});
// new data or a switch: goals glide from where they were
function update(kind){
 if(!root)return;const was=goals.length,old=layout(),t=performance.now(),sw=kind=='switch';
 let moved=0;N.forEach(n=>{if(n.x==null){const q=sw?.2:1;n.x=n.tx*q;n.y=n.ty*q;n.z=n.tz*q}n.fx=n.x;n.fy=n.y;n.fz=n.z;if(hypot(n.x-n.tx,n.y-n.ty,n.z-n.tz)>.5)moved=1});
 if(moved&&!still()&&old.size)mv={t,k:0,e:sw};else{mv=null;settle()}
 if(sel&&!N.has(sel))select(null);else if(sel){tree();panel()}
 head();if(sw||!was&&goals.length){touched=0;fit(sw)}need()}

// --- the camera ---
const FAR=2.6; // how far away it stands, in sizes of the map: smaller is more dramatic
let ca,sa,cb,sb;const aim=()=>{ca=cos(V.a);sa=sin(V.a);cb=cos(V.b);sb=sin(V.b)};
const deep=(x,y,z)=>y*sb+(z*ca-x*sa)*cb;
// a point on the screen: X, Y, s size there, f how clear it is (far away is dimmer)
function prj(x,y,z,o){const d0=deep(x,y,z);x-=V.tx;y-=V.ty;z-=V.tz;const z1=z*ca-x*sa,d=y*sb+z1*cb,s=V.z*FAR*R/max(R*.35,FAR*R+d);o.X=W/2+V.ox+(x*ca+z*sa)*s;o.Y=H/2+V.oy+(y*cb-z1*sb)*s;o.s=s;o.dp=d0;o.f=clamp(.68-.42*d0/R,.22,1);return o}
function fit(soft){const b=yr?.8:.22,w=max(60,(W-pr)/2-(W<560?8:60)),h=max(50,(H-pb)/2-min(30,H*.06)),up=yr?R*sin(b):R*.86,z=min(w*(solo&&!yr&&H>W?1.22:1)/R,h/up)/1.08; // a phone held upright: closer, the edges come round as it turns
 zf=min(z,1.25);fly({a:soft||touched?V.a:.5,b,z:zf,tx:0,ty:0,tz:0,ox:-pr/2,oy:-pb/2},soft)}
let zf=1;
function fly(v,soft=true){va_=vb_=0;v={...V,...v};v.a=V.a+((v.a-V.a)%T2+T2*1.5)%T2-PI;if(soft&&!still()&&W)va={f:{...V},v,t:performance.now()};else{va=null;V=v}need()}
const face=(n,v)=>({a:Math.atan2(n.tx,-n.tz),tx:n.tx,ty:n.ty,tz:n.tz,...v}); // turned so that n is on the near side
const zlim=z=>clamp(z,min(zf*.7,.5),3.2);
function zoomAt(k,x,y){va=null;touched=1;const z=zlim(V.z*k),q=z/V.z;V.ox=x-W/2-(x-W/2-V.ox)*q;V.oy=y-H/2-(y-H/2-V.oy)*q;V.z=z;hold();need()}
function hold(){last=performance.now();if(!foc)home=null;let m=R*V.z,k=m;if(foc)foc.T.forEach(o=>k=max(k,abs(o.y)*V.z+40));V.ox=clamp(V.ox,-m,m);V.oy=clamp(V.oy,-k,k);V.b=clamp(V.b,-1.45,1.45)}

// --- one goal opened: its steps fan out as a tree, two sides when there is room, a list below it on a phone ---
const cw=new Map;
function wrap(t,w,n,b){const k=t+'|'+round(w)+n+(b||'')+fs;let r=cw.get(k);if(r)return r;g.font=`${b||400} ${fs}px ${F}`;const m=s=>g.measureText(s).width,L=[];let c='';
 t.split(/\s+/).forEach(x=>{const y=c?c+' '+x:x;if(c&&m(y)>w){L.push(c);c=x}else c=y});L.push(c);
 const o=L.slice(0,n);if(L.length>n)o[n-1]+=' '+L.slice(n).join(' ');o.forEach((s,i)=>{if(m(s)>w){while(s&&m(s+'…')>w)s=s.slice(0,-1);o[i]=s.trimEnd()+'…'}});
 r={L:o,w:max(...o.map(m))};if(cw.size>3e3)cw.clear();cw.set(k,r);return r}
function tree(){const n=N.get(sel);if(!n||!n.g.subs.length||!W){foc=null;return}
 const T=[],lh=fs*1.25,slim=W-pr<620,kids=s=>shut.has(s.id)?[]:s.subs,add=(s,p,d,dir)=>{const k=kids(s),w=slim?max(90,(W-pr-70)/1-d*30):k.length?150:200,q=wrap(s.t,w,2),o={id:s.id,s,p,d,dir,q,h:max(42,q.L.length*lh+(s.done||shut.has(s.id)?lh*.9:0)+16),x:slim?28+d*28:dir*(118+d*205)};T.push(o);return o};
 if(slim){let y=fs*3.2;const go=(a,p,d)=>a.forEach(s=>{const o=add(s,p,d,1);o.y=y+o.h/2;y+=o.h;go(kids(s),o,d+1)});go(n.g.subs,null,0)}
 else{const go=(a,p,d,dir,y)=>{const y0=y;a.forEach(s=>{const o=add(s,p,d,dir),k=kids(s),h=k.length?max(o.h,go(k,o,d+1,dir,y)):o.h;o.y=y+h/2;y+=h});return y-y0},rows=s=>kids(s).length?kids(s).reduce((a,x)=>a+rows(x),0):1,a=n.g.subs,tot=a.reduce((x,s)=>x+rows(s),0);let i=0,c=0;while(i<a.length&&c<tot/2)c+=rows(a[i++]);
  [[a.slice(0,i),1],[a.slice(i),-1]].forEach(([l,dir])=>{const k=T.length,h=go(l,null,0,dir,0);T.slice(k).forEach(o=>o.y-=h/2)})}
 foc={n,T,slim,t:foc&&foc.n==n?foc.t:performance.now(),k:foc&&foc.n==n?foc.k:0,to:1}}
function select(id,st=null){const n=id&&N.get(id);step=st;if(!n){sel=null;if(foc)foc={...foc,to:0,t:performance.now(),k0:foc.k};P.hidden=true;pr=0;pb=pbe;last=performance.now();if(home)fly(home);home=null;need();return}
 if(!sel)home={...V};
 if(sel!=id){shut.clear();let c=0;Goals.walk(n.g.subs,()=>c++);if(c>16)n.g.subs.forEach(s=>s.subs.length&&shut.add(s.id));foc=null;if(!still())spark(n,0,null,performance.now())}
 sel=id;touched=1;shown=performance.now();panel();tree();
 if(foc){let b=[-30,-fs*3,30,30];foc.T.forEach(o=>{const w=o.q.w+26;b=[min(b[0],o.x-(o.dir<0?w:9)),min(b[1],o.y-o.h/2),max(b[2],o.x+(o.dir>0?w:9)),max(b[3],o.y+o.h/2)]});
  if(foc.slim){b[0]=-24;b[2]=max(b[2],n.r+180)}
  const z=clamp(min((W-pr-28)/(b[2]-b[0]),(H-pb-28)/(b[3]-b[1])),.9,1.15),tall=(b[3]-b[1])*z>H-pb;
  fly(face(n,{z,ox:-pr/2-(b[0]+b[2])/2*z,oy:tall?foc.slim?10-b[1]*z-H/2:-pb/2:-pb/2-(b[1]+b[3])/2*z}))}
 else fly(face(n,{z:clamp(V.z*1.35,.9,1.6),ox:-pr/2,oy:-pb/2}));
 need()}
function panel(){const n=N.get(sel);if(!n){P.hidden=true;pr=0;pb=pbe;return}const x=n.g,s=step&&Goals.sub(x,step),pct=round(n.p*100)+'% done',L=[];
 if(s){L.push('Step of '+x.t);L.push(s.s.done?'Done '+date(Goals.day(s.s.done),1):s.s.due?'Due '+date(s.s.due,1):'Not done yet');const k=Goals.steps({subs:s.s.subs});if(k.n)L.push(`${k.done} of ${many(k.n,'step')} done`)}
 else{const k=n.d&&took(x.start,n.d);L.push(x.area);L.push(n.d?'Done '+date(n.d,1)+(k?', took '+k:''):x.st=='active'?pct+(x.due?', due '+date(x.due,1):''):(x.st=='paused'?'Paused, ':'Dropped, ')+pct);if(n.n)L.push(`${n.done} of ${many(n.n,'step')} done`)}
 P.innerHTML=`<b>${esc(s?s.s.t:x.t)}</b>${L.map((l,i)=>`<p${i==1?' class=gm-d':''}>${esc(l)}</p>`).join('')}${!s&&x.note?`<p class=gm-n>${esc(x.note)}</p>`:''}<div><button class=go data-a=open>Open goal</button><button data-a=shut>Close</button></div>`;
 P.hidden=false;const wide=W>=620||W>H;P.className='gm-p'+(wide?' side':'');pr=wide?P.offsetWidth+16:0;pb=wide?0:P.offsetHeight+8}
function head(){const e=!goals.length,every=all==null?!nDone:all;root.querySelectorAll('.seg button').forEach(b=>{const on=b.dataset.v==(b.dataset.a=='all'?+every:+yr);b.className=on?'on':'';b.setAttribute('aria-pressed',on)});
 const M=root.querySelector('.gm-e');M.hidden=!e;if(e)M.innerHTML=`<b>Your map starts here</b><p>Every goal you finish becomes a glowing dot, with its date and the steps it took. ${Goals.all.length?'Finish your first one and watch it appear.':'Add a goal, finish it, and watch it appear.'}</p>`;pbe=e?M.offsetHeight+8:0;if(!sel)pb=pbe;
 cv.setAttribute('aria-label',`Mind map of your goals, ${nDone} accomplished. The list after it says the same in words.`);
 const D=Goals.all.filter(x=>x.st=='done').sort((a,b)=>b.done-a.done);root.querySelector('.gm-l').innerHTML=(D.length?'':'<li>No goals accomplished yet</li>')+D.map(x=>{const d=Goals.day(x.done),k=took(x.start,d),s=Goals.steps(x);return`<li>${esc(x.t)}, ${esc(x.area)}, done ${date(d,1)}${k?', took '+k:''}${s.n?`, ${s.done} of ${many(s.n,'step')} done`:''}${x.note?'. '+esc(x.note):''}</li>`}).join('')}
let pbe=0,shown=0;

// --- signals: a neuron fires, the signal runs down its branches, and each one it reaches may fire in turn ---
let fires=[],nextF=0;
function spark(n,k,from,t){n.fl=t;if(k>5)return;const l=n.E.filter(e=>e!=from),c=n.joint?1:k?Math.random()<.4?2:1:3;for(let i=0;i<c&&l.length&&fires.length<26;i++){const e=l.splice(floor(Math.random()*l.length),1)[0];fires.push({e,to:e.a==n?e.b:e.a,t,d:clamp(e.l*2.4,n.joint?90:260,900),k:k+(n.joint?.3:1)})}}
function signals(t){const f=fires;fires=[];f.forEach(s=>t-s.t<s.d?fires.push(s):spark(s.to,s.k,s.e,t));
 if(t>nextF){if(nextF){const ok=goals.filter(n=>n.ok&&!n.b),a=ok.length&&Math.random()<.5?ok:dust;spark(a[floor(Math.random()*a.length)],0,null,t)}nextF=t+1100+Math.random()*2600}}

// --- drawing ---
const CELL=8;let grid,gw,gh;
// what is taken on the screen, in 8 px cells
function take(x,y,w,h,test){const a=max(0,floor(x/CELL)),b=min(gw-1,floor((x+w)/CELL)),c=max(0,floor(y/CELL)),d=min(gh-1,floor((y+h)/CELL));if(test&&(a>b||c>d))return false;for(let j=c;j<=d;j++)for(let i=a;i<=b;i++)if(test){if(grid[j*gw+i])return false}else grid[j*gw+i]=1;return true}
function colors(t){if(t-colT<300)return;colT=t;const s=getComputedStyle(document.body);['bg','text','sub','line','accent'].forEach(k=>col[k]=s.getPropertyValue('--'+k).trim());
 if(glowOf!=col.accent){glowOf=col.accent;glow=document.createElement('canvas');glow.width=glow.height=128;const c=glow.getContext('2d'),q=c.createRadialGradient(64,64,0,64,64,64);[[0,.75],[.2,.5],[.42,.2],[.7,.05],[1,0]].forEach(([p,a])=>q.addColorStop(p,`rgba(0,0,0,${a})`));c.fillStyle=q;c.fillRect(0,0,128,128);c.globalCompositeOperation='source-in';c.fillStyle=col.accent;c.fillRect(0,0,128,128)}}
const dot=(x,y,r)=>{g.moveTo(x+r,y);g.arc(x,y,r,0,T2)},disc=(x,y,r)=>{g.beginPath();dot(x,y,r);g.fill()},halo=(x,y,r,a)=>{if(a<=0)return;g.globalAlpha=min(1,a);g.drawImage(glow,x-r,y-r,r*2,r*2)};
const bz=(p,a,b,c,d)=>{const q=1-p;return q*q*q*a+3*q*q*p*b+3*q*p*p*c+p*p*p*d},A1={},A2={};
// how the branches look: colour, how strong, how thick (0 nothing there yet, 1 not finished, 2 finished, 3 main and finished, 4 dust)
const LOOK=[['line',.9,1.2],['sub',.4,1.1],['accent',.6,1.2],['accent',.95,2.6],['sub',.2,.8]];
function draw(t){
 colors(t);aim();const z=V.z,fk=foc?out(foc.k):0,dim=1-.9*fk,night=document.body.classList.contains('night')?.6:1,ek=mv&&mv.e?mv.k:1,quiet=still();let live=0;
 g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);g.lineCap='round';g.lineJoin='round';
 gw=Math.ceil(W/CELL)+1;gh=Math.ceil(H/CELL)+1;if(!grid||grid.length!=gw*gh)grid=new Uint8Array(gw*gh);else grid.fill(0);labs=[];
 const flash=n=>n.fl?max(0,1-(t-n.fl)/800):0;
 prj(0,0,0,core);N.forEach(n=>prj(n.x,n.y,n.z,n));dust.forEach(n=>prj(n.x,n.y,n.z,n));
 const cx=core.X,cy=core.Y,qc=pow(core.s,.7),R0=64*qc,on=[];let starts=0;
 goals.forEach(n=>{const q=n.q=pow(n.s,.7),r=n.R=n.r*q,m=r*4;n.on=n.X>-m&&n.Y>-m&&n.X<W+m&&n.Y<H+m;if(!n.on)return;
  if(n.b==-1){if(quiet)n.b=0;else if(!va)n.b=t+120+min(starts++*90,1600);seen.includes(n.id)||n.b==-1||(seen.push(n.id),lit=1)}
  if(n.b&&n.b!=-1){if(t-n.b>1500)n.b=0;else if(t>n.b&&!(n.fl>=n.b))spark(n,2,null,t)}if(n.b)live=1;if(n.b==-1||n.b>t){n.on=0;return}on.push(n)});
 if(lit){lit=0;store()}
 on.sort((a,b)=>b.dp-a.dp);
 // the middle and the open panel keep their places free
 const c0=clamp(66*qc,24,84),word=qc>.62,cn=nDone?String(nDone):'You';g.font=`700 ${c0}px ${F}`;const cwid=g.measureText(cn).width,chh=c0*.8+(word?fs*1.3:0),cwd=max(cwid,word&&nDone?fs*6.4:0),rc=max(R0,hypot(cwd,chh)/2);
 if(pr)take(W-pr,0,pr,H);if(pb)take(0,H-pb,W,pb);if(!foc)take(cx-rc*.8,cy-rc*.8,rc*1.6,rc*1.6);
 const flat=foc&&fk>.3;
 // area and year names: near ones first, and one that is showing keeps its place
 const names=[],hs=clamp(fs*1.3*pow(z,.35),fs,fs*1.6);if(!flat)hubs.slice().sort((a,b)=>!!b.c-!!a.c||a.dp-b.dp-((a.la>.3)-(b.la>.3))*R*.4).forEach(h=>{const near=h.f>.45,f=`${h.c?700:400} ${hs}px ${F}`;g.font=f;const s=h.t.length>22?h.t.slice(0,21)+'…':h.t,w=g.measureText(s).width,hh=hs*1.15,x=h.X,y=h.Y,ok=(near||z>.9)&&take(x-w/2-5,y-hh/2,w+10,hh,1);
  if(ok){take(x-w/2-5,y-hh/2,w+10,hh);labs.push({id:h.id,x:x-w/2,y:y-hh/2,w,h:hh})}h.la=quiet?+ok:clamp((h.la||0)+(ok?.08:-.12),0,1);if(h.la>0&&h.la<1)live=1;if(h.la>0)names.push({s,x,y,f,w,hh,h})});
 // the branches in four depths
 const lots=E.length>700?.7:1,Bk={};E.forEach(e=>{const a=e.a,b=e.b;if(e.k==2&&b.b){e.on=0;return}prj(...(mv?[a.x+(b.x-a.x)*.35,a.y+(b.y-a.y)*.35,a.z+(b.z-a.z)*.35]:e.c1),A1);prj(...(mv?[a.x+(b.x-a.x)*.65,a.y+(b.y-a.y)*.65,a.z+(b.z-a.z)*.65]:e.c2),A2);
  // a branch with one bend point is stored with it twice; both are pulled in so the curve matches
  let x1=A1.X,y1=A1.Y,x2=A2.X,y2=A2.Y;if(!mv&&e.c1==e.c2){x1=a.X+(x1-a.X)*2/3;y1=a.Y+(y1-a.Y)*2/3;x2=b.X+(x2-b.X)*2/3;y2=b.Y+(y2-b.Y)*2/3}
  e.x1=x1;e.y1=y1;e.x2=x2;e.y2=y2;e.on=!(max(a.X,b.X,x1)<0||max(a.Y,b.Y,y1)<0||min(a.X,b.X,x1)>W||min(a.Y,b.Y,y1)>H);if(!e.on)return;const d=clamp(floor((a.f+b.f)*2),0,3);(Bk[e.k*4+d]||(Bk[e.k*4+d]=[])).push(e)});
 [4,0,1,2,3].forEach(k=>{for(let d=0;d<4;d++){const l=Bk[k*4+d];if(!l)continue;const[c,a,w]=LOOK[k];g.beginPath();l.forEach(e=>{g.moveTo(e.a.X,e.a.Y);g.bezierCurveTo(e.x1,e.y1,e.x2,e.y2,e.b.X,e.b.Y)});g.strokeStyle=col[c];g.globalAlpha=a*(k==4?lots:1)*[.3,.5,.78,1][d]*ek*dim;g.lineWidth=w*clamp(qc*(.7+d*.2),.6,2);g.stroke()}});
 g.fillStyle=col.sub;dust.forEach(n=>{const f=flash(n),r=n.r*pow(n.s,.6);if(f>0)halo(n.X,n.Y,r*(4+f*5),f*.9*dim*night);g.globalAlpha=min(1,.5*n.f+f)*dim;if(f>0)g.fillStyle=col.accent;disc(n.X,n.Y,r*(1+f*.7));if(f>0)g.fillStyle=col.sub});
 // signals: a bright head with a tail that follows the branch
 fires.forEach(s=>{const e=s.e;if(!e.on||t<s.t)return;const p=(t-s.t)/s.d,rev=s.to==e.a,at=u=>{const v=rev?1-u:u;return[bz(v,e.a.X,e.x1,e.x2,e.b.X),bz(v,e.a.Y,e.y1,e.y2,e.b.Y)]},f=.35+.65*(e.a.f+(e.b.f-e.a.f)*(rev?1-p:p));
  g.strokeStyle=col.accent;let q=at(max(0,p-.42));for(let i=1;i<=7;i++){const n=at(max(0,p-.42+.06*i));g.globalAlpha=i/7*f*dim;g.lineWidth=(.8+i*.34)*clamp(qc*1.3,.8,1.8);g.beginPath();g.moveTo(q[0],q[1]);g.lineTo(n[0],n[1]);g.stroke();q=n}
  const r=clamp(3.1*qc*1.3,2.2,5);q=at(p);halo(q[0],q[1],r*5,f*dim*night);g.globalAlpha=f*dim;g.fillStyle=col.text;disc(q[0],q[1],r)});
 // names sit in a gap in their branches; the glow of the middle goes behind everything
 g.globalCompositeOperation='destination-out';names.forEach(o=>{g.globalAlpha=o.h.la;g.fillRect(o.x-o.w/2-6,o.y-o.hh/2,o.w+12,o.hh)});g.globalCompositeOperation='destination-over';halo(cx,cy,min(330*qc,max(W,H)*.45,min(W,H)*.62),(.3+.3*flash(core))*night*dim*(nDone?1:.4));g.globalCompositeOperation='source-over';
 // neurons from far to near, with the middle in its place among them
 const F0=foc&&foc.n,text=(L,x,y,al,f,c,a,lh)=>{g.font=f;g.fillStyle=c;g.globalAlpha=a;g.textAlign=al;L.forEach((s,i)=>g.fillText(s,x,y+i*lh))};g.textBaseline='middle';
 const ring=(n,a)=>{const f=n.g.st=='active';g.globalAlpha=(f?1:.45)*a;g.fillStyle=col.bg;disc(n.X,n.Y,n.R);g.lineWidth=max(1.2,2.2*n.q);g.strokeStyle=f?col.sub:col.line;if(f)g.globalAlpha=.55*a;else g.setLineDash([3,4]);g.beginPath();dot(n.X,n.Y,n.R);g.stroke();g.setLineDash([]);if(f&&n.p>0){g.globalAlpha=a;g.strokeStyle=col.accent;g.lineWidth=max(1.6,3*n.q);g.beginPath();g.arc(n.X,n.Y,n.R,-PI/2,-PI/2+T2*n.p);g.stroke()}};
 const middle=()=>{const f=flash(core);g.globalAlpha=dim;g.fillStyle=col.bg;disc(cx,cy,rc);if(f>0){g.globalAlpha=f*dim;g.strokeStyle=col.accent;g.lineWidth=1+2*f;g.beginPath();dot(cx,cy,rc);g.stroke()}
  text([cn],cx,cy-(word&&nDone?fs*.55:0)+c0*.03,'center',`700 ${c0}px ${F}`,col.text,dim,0);if(word&&nDone)text(['accomplished'],cx,cy+c0*.42,'center',`400 ${fs}px ${F}`,col.sub,dim,0)};
 let mid=0;const body=n=>{const a=n==F0?1:dim*n.f,f=flash(n),q=n.q;if(!n.ok){if(f>0)halo(n.X,n.Y,n.R*3,f*.8*a*night);ring(n,n==F0?1:dim*max(.45,n.f))}
  else{const p=n.b?(t-n.b)/1500:1;halo(n.X,n.Y,n.R*(3.1+f*2.2+(p<1?4*sin(PI*min(1,p*1.15+.02)):0)),a*night*min(1,.8+f*.3)*min(1,p*4));
   // black behind, so nothing shines through a faint one
   if(a<1&&!n.b){g.globalAlpha=dim;g.fillStyle=col.bg;disc(n.X,n.Y,n.R)}g.fillStyle=g.strokeStyle=col.accent;g.globalAlpha=n.b?1:max(a,.12);disc(n.X,n.Y,n.R*(n.b&&p<.35?max(0,back(p/.35)):1+f*.12));
   if(!n.b){if(n.R>5){g.globalAlpha=a*(.35+f*.5);g.fillStyle=col.text;disc(n.X-n.R*.3,n.Y-n.R*.32,n.R*.26)}} // a small shine makes it round
   else{const e=out(p);g.globalAlpha=(1-p)*.9;g.lineWidth=2.5*(1-p)+.3;g.beginPath();dot(n.X,n.Y,n.R*(1+4.2*e));g.stroke();g.beginPath();for(let i=0;i<14;i++){const b=i/14*T2+n.r,d=n.R*(1.2+(i%2?5.6:4.2)*e);dot(n.X+cos(b)*d,n.Y+sin(b)*d,max(.3,(i%2?2:3)*(1-p)))}g.fill()}}
  if(q>.42&&n.n&&!n.b&&n!=F0){const c=min(n.n,18),r=n.R+8*q,dn=round(n.done/n.n*c);g.lineWidth=1;[1,0].forEach(d=>{g.beginPath();for(let i=d?0:dn;i<(d?dn:c);i++){const b=n.r*3+t*(quiet?0:.00012)+i*(T2/max(c,7));dot(n.X+cos(b)*r,n.Y+sin(b)*r,2.3*q)}g.globalAlpha=(d?.95:.6)*a;if(d){g.fillStyle=col.accent;g.fill()}else{g.strokeStyle=col.sub;g.stroke()}})}};
 on.forEach(n=>{if(!mid&&n.dp<core.dp){mid=1;middle()}body(n)});if(!mid)middle();
 if(sel&&N.get(sel).on){const n=N.get(sel);g.globalAlpha=1;g.strokeStyle=col.text;g.lineWidth=1.5;g.beginPath();dot(n.X,n.Y,n.R+(foc?6:13*n.q+4));g.stroke()}
 g.lineWidth=4;g.strokeStyle=col.bg;g.textAlign='center';names.forEach(o=>{const a=o.h.la*dim*ek;g.font=o.f;g.globalAlpha=a;g.strokeText(o.s,o.x,o.y+1);text([o.s],o.x,o.y+1,'center',o.f,o.h.k||yr&&o.h.live?col.text:col.sub,(o.h.c?max(.6,o.h.f):.6)*a,0)});
 // labels: near and finished first, each only where nothing else is
 on.forEach(n=>{if(foc&&n!=foc.n||n.f<.4)return;const r=n.R+1;take(n.X-r,n.Y-r,r*2,r*2)});
 const lh=fs*1.22,put=(n,w,h,sides)=>{const r=n.R+max(12,n.q>.42&&n.n?12*n.q+5:0),spot=s=>[s=='r'?n.X+r:s=='l'?n.X-r-w:n.X-w/2,s=='d'?n.Y+r-2:s=='u'?n.Y-r-h+2:n.Y-h/2];for(const s of sides){const[x,y]=spot(s);if(x>=0&&x+w<=W&&y>=0&&y+h<=H&&take(x-3,y-1,w+6,h+2,1)){take(x-3,y-1,w+6,h+2);n.side=s;return[x,y,s,1]}}
  return n.la>0&&n.side?[...spot(n.side),n.side,0]:null}; // no room any more: it fades where it was
 const label=n=>{const big=n.s>=.8,L=wrap(n.g.t,big?170:150,big?2:1,n.ok?600:400),sub=[];if(big||n==F0){sub.push(n.ok?date(n.d):n.g.st=='active'?round(n.p*100)+'%':n.g.st=='paused'?'Paused':'Dropped');if(n.s>=1.5&&n.ok){const k=took(n.g.start,n.d),a=[k&&'took '+k,n.n&&many(n.n,'step')].filter(Boolean).join(', ');if(a)sub.push(a)}}
  g.font=`400 ${fs*.9}px ${F}`;const w=max(L.w,...sub.map(s=>g.measureText(s).width)),h=(L.L.length+sub.length)*lh,pre=n.X>=cx-1?'rldu':'lrdu',p=put(n,w,h,n==F0?(foc.slim?'r':'ud'):n.la>0&&!quiet?n.side:pre);
  if(!p){n.la=0;n.side='';return}n.la=quiet?p[3]:clamp((n.la||0)+(p[3]?.09:-.25),0,1);if(n.la<1)live=1;if(!n.la){n.side='';return}
  const al=p[2]=='r'?'left':p[2]=='l'?'right':'center',x=al=='left'?p[0]:al=='right'?p[0]+w:p[0]+w/2,y=p[1]+lh/2,a=n.la*(n.g.st=='active'||n.ok?1:.6)*(n==F0?1:max(.5,n.f));
  text(L.L,x,y,al,`${n.ok?600:400} ${fs}px ${F}`,n.ok||n==F0?col.text:col.sub,a,lh);if(sub.length)text(sub,x,y+L.L.length*lh,al,`400 ${fs*.9}px ${F}`,col.sub,a,lh);if(p[3])labs.push({id:n.id,x:p[0],y:p[1],w,h})};
 if(foc&&fk>0){const n=F0,X=n.X,Y=n.Y,u=clamp(z,.9,1.15),q=n.q,A=min(1,fk*1.2);foc.T.forEach((o,i)=>{const a=n.r*3+i*(T2/max(foc.T.length,7)),r=n.R+8*q;o.X=X+(o.x*z)*fk+cos(a)*r*(1-fk);o.Y=Y+(o.y*z)*fk+sin(a)*r*(1-fk)});
  [1,0].forEach(d=>{g.beginPath();foc.T.forEach(o=>{if(!!o.s.done!=!!d)return;const p=o.p,x=p?p.X+(foc.slim?0:o.dir*(p.q.w*u+21)*fk):X,y=p?p.Y:Y;g.moveTo(x,y);if(foc.slim)g.bezierCurveTo(x,o.Y-8,x,o.Y,o.X,o.Y);else g.bezierCurveTo((x+o.X)/2,y,(x+o.X)/2,o.Y,o.X,o.Y)});g.strokeStyle=d?col.accent:col.sub;g.globalAlpha=(d?.75:.45)*A;g.lineWidth=1.6;g.stroke()});
  if(n.ok){g.globalAlpha=1;g.fillStyle=col.accent;g.beginPath();dot(X,Y,n.R);g.fill()}else ring(n,1);
  foc.T.forEach(o=>{const r=o.s.subs.length?7:5.5;if(o.s.done){halo(o.X,o.Y,r*3.2,.8*A*night);g.globalAlpha=A;g.fillStyle=col.accent;g.beginPath();dot(o.X,o.Y,r);g.fill()}else{g.globalAlpha=A;g.fillStyle=col.bg;g.strokeStyle=col.sub;g.lineWidth=1.6;g.beginPath();dot(o.X,o.Y,r);g.fill();g.stroke()}
   if(o.id==step){g.strokeStyle=col.text;g.lineWidth=1.5;g.beginPath();dot(o.X,o.Y,r+5);g.stroke()}take(o.X-r,o.Y-r,r*2,r*2)});
  if(fk>.6){const a=(fk-.6)/.4;if(n.on)label(n);foc.T.forEach(o=>{const f=fs*u,l=f*1.25,sub=o.s.done?date(Goals.day(o.s.done)):shut.has(o.id)?many(Goals.steps(o.s).n,'step')+', tap to show':'',w=max(o.q.w*u,sub?(g.font=`400 ${f*.88}px ${F}`,g.measureText(sub).width):0),h=o.q.L.length*l+(sub?l*.9:0),x=o.dir>0?o.X+17:o.X-17-w,y=o.Y-h/2;
    if(!take(x,y,w,h,1))return;take(x,y,w,h);const al=o.dir>0?'left':'right',tx=o.dir>0?x:x+w;text(o.q.L,tx,y+l/2,al,`400 ${f}px ${F}`,o.s.done?col.text:col.sub,a,l);if(sub)text([sub],tx,y+o.q.L.length*l+l*.4,al,`400 ${f*.88}px ${F}`,col.sub,a,l);labs.push({id:o.id,x,y,w,h})})}}
 else if(!mv||!mv.e||mv.k>.8){const rank=n=>(n.id==sel?9:0)+(n.ok?1:0)+(n.g.st=='active'?.5:0)+n.f*2+(n.la>0?.6:0)+n.r/80;on.filter(n=>(!n.b||t-n.b>500)&&(n.f>.55||n.la>0||n.id==sel)).sort((a,b)=>rank(b)-rank(a)||(a.id<b.id?-1:1)).forEach(n=>{if(n.f<=.5&&n.id!=sel)n.la=max(0,n.la-.14);label(n)})}
 if(foc)on.forEach(n=>{if(n!=F0)n.la=0});
 g.globalAlpha=1;return live}

// --- frames ---
let va_=0,vb_=0,lt=0,last=0,home=null; // speeds of the turn; home: the view to go back to when a goal is closed, unless it was moved meanwhile
const need=()=>{if(vis&&W&&!raf)raf=requestAnimationFrame(frame)};
function frame(){raf=0;if(!vis||!W)return;const t=performance.now(),quiet=still(),spin=!pts.size&&hypot(va_,vb_)>.00003;
 // only drifting: 30 frames a second is plenty
 if(!quiet&&!va&&!mv&&!pts.size&&!spin&&!(foc&&foc.k<1)&&t-lt<30&&t-last>60)return need();
 const dt=min(60,t-lt||16);lt=t;let go=!quiet;
 if(va){const p=min(1,(t-va.t)/700),e=1-pow(1-p,4),{f,v}=va;V={...v};if(p<1){for(const k in v)V[k]=f[k]+(v[k]-f[k])*e;V.z=exp(log(f.z)+(log(v.z)-log(f.z))*e);go=1}else va=null}
 if(spin){if(foc){V.ox+=va_*dt/.0055;V.oy+=vb_*dt/.0055}else{V.a-=va_*dt;V.b+=vb_*dt}hold();const d=exp(-dt/(foc?325:650));va_*=d;vb_*=d;go=1}
 // left alone it turns by itself, easing in
 else if(!quiet&&!sel&&!va&&!pts.size&&!editing())V.a+=dt*.00006*clamp((t-last-1800)/2500,0,1);
 if(mv){const p=min(1,(t-mv.t)/800);mv.k=out(p);N.forEach(n=>{n.x=n.fx+(n.tx-n.fx)*mv.k;n.y=n.fy+(n.ty-n.fy)*mv.k;n.z=n.fz+(n.tz-n.fz)*mv.k});if(p==1){mv=null;settle()}go=1}
 if(foc){const p=quiet?1:min(1,(t-foc.t)/380);foc.k=foc.to?max(foc.k,p):foc.k0*(1-p);if(p<1)go=1;else if(!foc.to)foc=null}
 if(quiet)fires=[];else signals(t);
 if(draw(t))go=1;ms=performance.now()-t;frames++;if(go)need()}
function see(){const v=!!(root&&root.isConnected&&!document.hidden&&inView);if(v==vis)return;vis=v;if(v){lt=nextF=0;fires=[];need()}else{cancelAnimationFrame(raf);raf=0;va_=vb_=0}}
let inView=false;
function size(){if(!root)return;const s=cv.parentNode,w=s.clientWidth,h=s.clientHeight;if(!w||!h||w==W&&h==H)return;const first=!W;W=w;H=h;dpr=min(2,window.devicePixelRatio||1);cv.width=round(W*dpr);cv.height=round(H*dpr);
 fs=clamp(parseFloat(getComputedStyle(root).fontSize)*.66,13,18);
 if(sel){panel();tree()}head();if(!touched||first)fit();else{const v=V;fit();V=v;va=null}
 if(vis){cancelAnimationFrame(raf);raf=0;lt=0;frame()}}

// --- touch, mouse, wheel: one finger turns it, two move and pinch; with a goal's steps open, dragging moves the list ---
const pts=new Map;let dn;const TURN=.0055;
const xy=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
const two=()=>{const[a,b]=[...pts.values()];return[(a[0]+b[0])/2,(a[1]+b[1])/2,max(10,hypot(a[0]-b[0],a[1]-b[1]))]};
const turn=(dx,dy)=>{if(foc){V.ox+=dx;V.oy+=dy}else{V.a-=dx*TURN;V.b+=dy*TURN}touched=1;hold();need()};
function down(e){if(editing())return;e.stopPropagation();if(e.button)return;pts.set(e.pointerId,xy(e));try{cv.setPointerCapture(e.pointerId)}catch{}va=null;last=performance.now();const p=xy(e);
 if(pts.size==1)dn={x:p[0],y:p[1],lx:p[0],ly:p[1],t:e.timeStamp,m:hypot(va_,vb_)>.0004};else if(dn){dn.m=1;dn.two=two()}va_=vb_=0}
function move(e){if(!pts.has(e.pointerId)||!dn)return;e.stopPropagation();const p=xy(e);pts.set(e.pointerId,p);
 if(pts.size>1){const a=dn.two,b=two();if(pts.size==2&&a){V.ox+=b[0]-a[0];V.oy+=b[1]-a[1];zoomAt(b[2]/a[2],b[0],b[1])}dn.two=b;return}
 if(!dn.m){if(hypot(p[0]-dn.x,p[1]-dn.y)<8)return;dn.m=1;dn.lx=p[0];dn.ly=p[1];dn.t=e.timeStamp;return}
 const dx=p[0]-dn.lx,dy=p[1]-dn.ly,dt=max(1,e.timeStamp-dn.t),f=min(1,dt/40);va_+=(dx*TURN/dt-va_)*f;vb_+=(dy*TURN/dt-vb_)*f;dn.lx=p[0];dn.ly=p[1];dn.t=e.timeStamp;turn(dx,dy)}
function up(e){if(!pts.delete(e.pointerId))return;e.stopPropagation();last=performance.now();if(pts.size){const p=[...pts.values()][0];if(dn){dn.lx=p[0];dn.ly=p[1];dn.t=e.timeStamp;dn.two=pts.size>1?two():null}va_=vb_=0;return}
 const d=dn;dn=null;if(!d)return;if(!d.m){va_=vb_=0;if(e.type=='pointerup')tap(...xy(e))}else if(e.timeStamp-d.t>80||still())va_=vb_=0;need()}
// the nearest one under the finger; where two overlap, the one in front
function tap(x,y){const L=id=>labs.find(l=>l.id==id&&x>l.x-6&&x<l.x+l.w+6&&y>l.y-5&&y<l.y+l.h+5);let b=null,bd=1e9;const at=(o,X,Y,r,bias=0)=>{const d=hypot(x-X,y-Y),v=L(o.id)?min(d,8):d,k=v-r*.5+bias;if(v<=max(26,r+10)&&k<bd){bd=k;b=o}};
 if(foc&&foc.to){foc.T.forEach(o=>at(o,o.X,o.Y,6));at(foc.n,foc.n.X,foc.n.Y,foc.n.R);if(!b||b==foc.n)return select(null);
  if(b.s.subs.length){shut.has(b.id)?shut.delete(b.id):shut.add(b.id)}step=b.id;panel();tree();return need()}
 goals.forEach(n=>n.on&&at(n,n.X,n.Y,n.R,(1-n.f)*14));if(b)return select(b.id==sel?null:b.id);
 const h=hubs.find(h=>L(h.id));if(sel){if(h)home=null;select(null);if(!h)return}
 if(h){const a=goals.filter(n=>n.h==h);spark(h,0,null,performance.now());if(a.length){touched=1;const m=k=>(h[k]+a.reduce((s,n)=>s+n[k],0))/(a.length+1),c={tx:m('tx'),ty:m('ty'),tz:m('tz')},r=max(90,...[h,...a].map(n=>hypot(n.tx-c.tx,n.ty-c.ty,n.tz-c.tz)));fly(face(c,{z:clamp(min(W-90,H-50)/2/r,.45,1.4),ox:0,oy:0}))}else need()}
 else if(hypot(x-core.X,y-core.Y)<max(30,64*pow(core.s,.7))){touched=0;spark(core,0,null,performance.now());fit(1)}}
function act(e){if(editing())return;e.stopPropagation();const b=e.target.closest('button');if(!b)return;const a=b.dataset.a,v=+b.dataset.v;
 if(e.isTrusted&&P.contains(b)&&performance.now()-shown<400)return; // the tap that opened the panel must not press a button that came up under the finger
 if(a=='all'||a=='yr'){if(a=='all')all=!!v;else yr=!!v;home=null;select(null);foc=null;update('switch')}
 else if(a=='z')fly({...V,z:zlim((va?va.v.z:V.z)*(v?1.6:1/1.6))}),touched=1;
 else if(a=='fit'){home=null;select(null);touched=0;pb=pbe;fit(1)}
 else if(a=='shut')select(null);
 else if(a=='open'&&opt&&opt.open)opt.open(sel)}


function mount(el,o={}){
 opt=o;if(!root){
  try{seen=JSON.parse(localStorage.gms).seen}catch{}if(!Array.isArray(seen))seen=[];
  root=document.createElement('div');root.className='gm';const sg=(a,n,l)=>`<div class=seg role=group aria-label="${n}">${l.map((t,i)=>`<button data-a=${a} data-v=${i}>${t}</button>`).join('')}</div>`;
  root.innerHTML=`<div class=gm-h>${sg('all','Goals shown',['Accomplished','Everything'])}${sg('yr','Grouped',['By area','By year'])}<span><button data-a=z data-v=0 aria-label="Zoom out">−</button><button data-a=z data-v=1 aria-label="Zoom in">+</button><button data-a=fit>Fit</button></span></div><div class=gm-s><canvas role=img></canvas><div class=gm-e hidden></div><div class=gm-p role=status hidden></div></div><ul class=gm-l aria-label="Accomplished goals"></ul>`;
  cv=root.querySelector('canvas');g=cv.getContext('2d');P=root.querySelector('.gm-p');W=H=0;N=new Map;goals=[];hubs=[];foc=sel=step=mv=va=home=null;touched=0;pr=pb=va_=vb_=colT=0;last=performance.now();pts.clear();vis=false;inView=false;V={a:.5,b:.2,z:1,tx:0,ty:0,tz:0,ox:0,oy:0};
  root.addEventListener('click',act);[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up]].forEach(([n,f])=>cv.addEventListener(n,f));P.addEventListener('pointerdown',e=>{if(!editing())e.stopPropagation()});
  cv.addEventListener('wheel',e=>{if(editing())return;e.preventDefault();e.stopPropagation();va_=vb_=0;va=null;if(e.ctrlKey||e.metaKey)zoomAt(exp(-clamp(e.deltaY,-80,80)*.01),...xy(e));else{const k=e.deltaMode?18:1;turn(-clamp(e.deltaX*k,-120,120),-clamp(e.deltaY*k,-120,120))}},{passive:false});
  let gs=1;['gesturestart','gesturechange'].forEach(n=>cv.addEventListener(n,e=>{e.preventDefault();if(pts.size)return;if(n=='gesturechange')zoomAt(e.scale/gs,...xy(e));gs=e.scale})); // trackpad pinch in Safari
  const ro=new ResizeObserver(size),io=new IntersectionObserver(a=>{inView=a[a.length-1].isIntersecting;see()}),mo=new MutationObserver(need);
  ro.observe(root.querySelector('.gm-s'));io.observe(cv);mo.observe(document.body,{attributes:true,attributeFilter:['class']});mo.observe(document.documentElement,{attributes:true,attributeFilter:['style']});
  document.addEventListener('visibilitychange',see);if(document.fonts&&document.fonts.load){const r=root;document.fonts.load('600 16px Hanken').then(()=>{if(root==r){cw.clear();if(sel)tree();need()}}).catch(()=>{})}
  offs=[Goals.on(()=>update()),()=>ro.disconnect(),()=>io.disconnect(),()=>mo.disconnect(),()=>document.removeEventListener('visibilitychange',see)];
  el.appendChild(root);host=el;layout();settle();head();size();return}
 if(root.parentNode!=el){el.appendChild(root);host=el}size();update()}
function unmount(){if(!root)return;offs.forEach(f=>f());offs=[];cancelAnimationFrame(raf);raf=0;vis=false;root.remove();root=host=cv=g=P=null;W=0;N=new Map;goals=[];hubs=[];dust=[];E=[];fires=[];foc=null;sel=null;grid=null}
// for tests: what is on the screen, in canvas pixels
const look=()=>({V:{...V},z:V.z,R,W,H,ms,frames,sel,step,vis,fires:fires.length,busy:!!(va||mv||goals.some(n=>n.b)||hypot(va_,vb_)>.00003),pr,pb,nodes:goals.map(n=>({id:n.id,x:n.X,y:n.Y,f:n.f,wx:n.tx,wy:n.ty,wz:n.tz,r:n.R,on:!!n.on,bloom:n.b||0})),steps:foc?foc.T.map(o=>({id:o.id,x:o.X,y:o.Y})):[],labels:labs});
return{mount,unmount,look}})();
