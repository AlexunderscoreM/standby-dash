'use strict';
/* The goals mind map: every goal on one canvas. GoalMap.mount(el,{open(id)}) and GoalMap.unmount(). Reads Goals, never changes it.
   Places never move when a goal is added: by area each life area owns a fixed wedge that fills outward in order (finished, or made), by year a spiral that only grows at its end.
   Frames are drawn only when something changes. localStorage.gms = {seen:[ids of accomplishments that have had their bloom]}. */
window.GoalMap=(()=>{
const {PI,sin,cos,min,max,hypot,sqrt,round,floor,abs,pow,exp,log}=Math,T2=PI*2,F='Hanken,-apple-system,system-ui,sans-serif',MO='January,February,March,April,May,June,July,August,September,October,November,December'.split(',');
const clamp=(x,a,b)=>max(a,min(b,x)),out=x=>1-pow(1-x,3),back=x=>1+2.7*pow(x-1,3)+1.7*pow(x-1,2),still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches,editing=()=>document.body.classList.contains('edit');
const rnd=s=>{let h=7;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return((h>>>0)%997)/997};
const date=(d,full)=>`${full?MO[d.slice(5,7)-1]:MO[d.slice(5,7)-1].slice(0,3)} ${+d.slice(8)}, ${d.slice(0,4)}`,many=(n,w)=>`${n} ${w}${n==1?'':'s'}`;
const took=(a,b)=>{const d=Goals.gap(a,b);return d<0?'':d<14?many(max(1,d),'day'):d<60?many(round(d/7),'week'):d<700?many(round(d/30.4),'month'):many(+(d/365.25).toFixed(1),'year')};
let all=null,yr=false; // the two switches; all=null: Accomplished when there is something to show
let root,host,opt,cv,g,P,W=0,H=0,dpr=1,fs=14,pr=0,pb=0,vis,raf=0,idle,offs=[],col={},glow,glowOf,seen;
let N=new Map,goals=[],hubs=[],arms=[],nDone=0,ax=1,V={x:0,y:0,z:1},touched,va,mv,tw,foc,sel,step,shut=new Set,labs=[],lit,ms=0,frames=0;

// --- data to places ---
const info=x=>{const s=Goals.steps(x),d=x.st=='done'?Goals.day(x.done):'',len=max(0,Goals.gap(x.start,d||Goals.day()));return{n:s.n,done:s.done,d,r:clamp(7+2*sqrt(s.n)+1.3*sqrt(len/30.4),8,20)}};
function layout(){
 const G=Goals.all,D=G.filter(x=>x.st=='done');nDone=D.length;const every=all==null?!nDone:all,by=k=>(a,b)=>a[k]-b[k]||(a.id<b.id?-1:1);
 const old=N,sat=new Set(D.map(x=>x.id)),keep=seen.filter(i=>sat.has(i));if(keep.length!=seen.length){seen=keep;store()}
 N=new Map;goals=[];hubs=[];arms=[];
 const node=(id,o)=>{const p=old.get(id),n=p||{id,x:null};Object.assign(n,o);n.tx*=ax;n.ty/=ax;N.set(id,n);return n};
 const goal=(x,o)=>{const p=old.get(x.id),n=node(x.id,{g:x,...info(x),p:Goals.progress(x),...o});if(x.st!='done')n.b=0;else if(!p||!p.ok)n.b=seen.includes(x.id)?0:-1;n.ok=x.st=='done';goals.push(n)};
 const hub=(id,t,x,y,o)=>{const n=node(id,{hub:1,t,tx:x,ty:y,far:0,c:0,k:0,...o});hubs.push(n);return n};
 if(yr){ // spiral arms: finished goals by date with a mark at each new year, and in Everything a second arm for the rest
  const pitch=(every?310:200)/T2,arm=(list,a0,name,live)=>{if(!list.length)return;let th=0,h=null,last='';const r=()=>150+pitch*th,at=(o=0)=>[cos(a0+th)*(r()+o),sin(a0+th)*(r()+o)],go=s=>th+=s/r();
   list.forEach((x,i)=>{const y=name||Goals.day(x.done).slice(0,4);if(y!=last){if(last)go(84);const[p,q]=at();h=hub('#'+y,y,p,q,{live});last=y;go(100)}else go(64);h.c++;if(x.st=='done')h.k++;
    const[p,q]=at(i%2?42:-42);const s=th;th-=34/r();const a=at();th=s;const c=at();goal(x,{h,tx:p,ty:q,e:[a[0]*ax,a[1]/ax,c[0]*ax,c[1]/ax]})});
   arms.push({a0,th,pitch,live})};
  arm(D.sort(by('done')),-PI/2,'',1);if(every)arm(G.filter(x=>x.st!='done').sort(by('made')),PI/2,'Not finished',0);
 }else{ // a wedge for each area: the usual ones always in the same place, own areas after them
  const A=Goals.AREAS.slice(),L=(every?G.slice().sort(by('made')):D.sort(by('done')));G.slice().sort(by('made')).forEach(x=>A.includes(x.area)||A.push(x.area));
  const S=max(8,Math.ceil(A.length/4)*4),half=PI/S*.92,order=S==8?[0,4,2,6,1,5,3,7]:null;
  A.forEach((t,i)=>{const a=(order?order[i]:i)/S*T2-PI/2+PI/8,h=hub('#'+t,t,cos(a)*215,sin(a)*215,{live:1});let row=0,k=0;
   L.filter(x=>x.area==t).forEach(x=>{let cap,R0;for(;;){R0=355+row*112;cap=max(1,floor(2*half*R0/118));if(k<cap)break;k=0;row++}
    const m=(cap-1)/2,q=m+(k%2?1:-1)*Math.ceil(k/2+(cap%2?0:.5))+(cap%2?0:(k%2?-.5:.5)),q1=clamp(q,0,cap-1),r=R0+(rnd(x.id)-.5)*30,b=a+(cap>1?((q1+.5)/cap*2-1)*half:(rnd(x.id)-.5)*half*.5);k++;
    h.c++;if(x.st=='done')h.k++;h.far=max(h.far,R0);goal(x,{h,tx:cos(b)*r,ty:sin(b)*r,e:null})});
   h.a=a})}
 return old}
function store(){try{localStorage.gms=JSON.stringify({seen})}catch{}}
// new data or a switch: goals glide from where they were
function update(kind){
 if(!root)return;const was=goals.length,old=layout(),t=performance.now();
 let moved=0;N.forEach(n=>{if(n.x==null){n.x=kind=='switch'?n.tx*.2:n.tx;n.y=kind=='switch'?n.ty*.2:n.ty}n.fx=n.x;n.fy=n.y;if(abs(n.x-n.tx)+abs(n.y-n.ty)>.5)moved=1});
 if(moved&&!still()&&old.size)mv={t,e:kind=='switch'};else{mv=null;N.forEach(n=>{n.x=n.tx;n.y=n.ty})}
 if(sel&&!N.has(sel))select(null);else if(sel){tree();panel()}
 head();if(kind=='switch'||!was&&goals.length){touched=0;fit(kind=='switch')}need()}

// --- the view: x,y is the map point in the middle ---
const sx=x=>(x-V.x)*V.z+W/2,sy=y=>(y-V.y)*V.z+H/2;
const box=a=>{let b=[1e9,1e9,-1e9,-1e9];a.forEach(n=>{const r=n.r||30;b=[min(b[0],n.tx-r),min(b[1],n.ty-r),max(b[2],n.tx+r),max(b[3],n.ty+r)]});return b};
let B=[0,0,0,0],zf=1;
function frameOn(b,lo,hi,mx=64,my=40){const w=max(60,W-pr-mx*2),h=max(60,H-pb-my*2),z=clamp(min(w/(b[2]-b[0]),h/(b[3]-b[1])),lo,hi);return{x:(b[0]+b[2])/2+pr/2/z,y:(b[1]+b[3])/2+pb/2/z,z}}
function fit(soft){B=box([...N.values(),{tx:0,ty:0,r:120}]);const v=frameOn(B,.02,1.25,W<560?yr?34:56:64,min(40,H*.13));zf=v.z;fly(v,soft)}
function fly(v,soft=true){vx=vy=0;if(soft&&!still()&&W){va={f:{...V},v,t:performance.now()}}else{va=null;V=v}need()}
const zlim=z=>clamp(z,min(zf*.7,.5),3.2);
function zoomAt(k,x,y){va=null;touched=1;const z=zlim(V.z*k),wx=(x-W/2)/V.z+V.x,wy=(y-H/2)/V.z+V.y;V={x:wx-(x-W/2)/z,y:wy-(y-H/2)/z,z};hold();need()}
function hold(){home=null;V.x=clamp(V.x,B[0]-60,B[2]+60+pr/V.z);V.y=clamp(V.y,B[1]-60,B[3]+60+pb/V.z)}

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
function select(id,st=null){const n=id&&N.get(id);step=st;if(!n){sel=null;if(foc)foc={...foc,to:0,t:performance.now(),k0:foc.k};P.hidden=true;pr=0;pb=pbe;if(home)fly(home);home=null;need();return}
 if(!sel)home={...V};
 if(sel!=id){shut.clear();let c=0;Goals.walk(n.g.subs,()=>c++);if(c>16)n.g.subs.forEach(s=>s.subs.length&&shut.add(s.id));foc=null}
 sel=id;touched=1;panel();tree();
 if(foc){let b=[-30,-fs*3,30,30];foc.T.forEach(o=>{const w=o.q.w+26;b=[min(b[0],o.x-(o.dir<0?w:9)),min(b[1],o.y-o.h/2),max(b[2],o.x+(o.dir>0?w:9)),max(b[3],o.y+o.h/2)]});
  if(foc.slim){b[0]=-24;b[2]=max(b[2],n.r+180)}
  const v=frameOn([n.tx+b[0],n.ty+b[1],n.tx+b[2],n.ty+b[3]],.9,1.15,14,14),hh=(H-pb)/v.z;if(b[3]-b[1]>hh)v.y=n.ty+(foc.slim?b[1]+H/2/v.z-10:pb/2/v.z);fly(v)}
 else{const x=sx(n.tx),y=sy(n.ty);if(V.z<.75||x<90||y<60||x>W-pr-150||y>H-pb-60){const z=max(V.z,.9);fly({x:n.tx+pr/2/z,y:n.ty+pb/2/z,z})}}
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
let pbe=0;

// --- drawing ---
const CELL=8,PAD=200;let grid,gw,gh,gx,gy;
// what is taken on the screen, in 8 px cells that move with the map, so panning never reshuffles the labels
function take(x,y,w,h,test){const a=max(0,floor((x+PAD-gx)/CELL)),b=min(gw-1,floor((x+w+PAD-gx)/CELL)),c=max(0,floor((y+PAD-gy)/CELL)),d=min(gh-1,floor((y+h+PAD-gy)/CELL));if(test&&(a>b||c>d))return false;for(let j=c;j<=d;j++)for(let i=a;i<=b;i++)if(test){if(grid[j*gw+i])return false}else grid[j*gw+i]=1;return true}
function colors(){const s=getComputedStyle(document.body);['bg','text','sub','line','accent'].forEach(k=>col[k]=s.getPropertyValue('--'+k).trim());
 if(glowOf!=col.accent){glowOf=col.accent;glow=document.createElement('canvas');glow.width=glow.height=128;const c=glow.getContext('2d'),q=c.createRadialGradient(64,64,0,64,64,64);[[0,.75],[.2,.5],[.42,.2],[.7,.05],[1,0]].forEach(([p,a])=>q.addColorStop(p,`rgba(0,0,0,${a})`));c.fillStyle=q;c.fillRect(0,0,128,128);c.globalCompositeOperation='source-in';c.fillStyle=col.accent;c.fillRect(0,0,128,128)}}
const dot=(x,y,r)=>{g.moveTo(x+r,y);g.arc(x,y,r,0,T2)},halo=(x,y,r,a)=>{g.globalAlpha=a;g.drawImage(glow,x-r,y-r,r*2,r*2)};
function draw(t){
 colors();const z=V.z,q=pow(z,.7),k=mv?mv.k:1,ek=mv&&mv.e?k:1,fk=foc?out(foc.k):0,dim=1-.9*fk,night=document.body.classList.contains('night')?.6:1;let live=0;
 g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);g.lineCap='round';g.lineJoin='round';
 gw=Math.ceil((W+PAD*2)/CELL)+2;gh=Math.ceil((H+PAD*2)/CELL)+2;if(!grid||grid.length!=gw*gh)grid=new Uint8Array(gw*gh);else grid.fill(0);
 const m8=x=>((x%CELL)+CELL)%CELL;gx=m8(W/2-V.x*z)-CELL;gy=m8(H/2-V.y*z)-CELL;labs=[];
 const cx=sx(0),cy=sy(0),R0=64*q,seenBox=(x,y,r)=>x>-r&&y>-r&&x<W+r&&y<H+r;
 const on=[];let starts=0;goals.forEach(n=>{const x=n.X=sx(n.x),y=n.Y=sy(n.y),r=n.R=n.r*q;n.on=seenBox(x,y,r*4);if(!n.on)return;
  if(n.b==-1){if(still())n.b=0;else if(!va)n.b=t+120+min(starts++*90,1600);seen.includes(n.id)||n.b==-1||(seen.push(n.id),lit=1)}
  if(n.b&&n.b!=-1&&t-n.b>1500)n.b=0;if(n.b)live=1;if(n.b==-1||n.b>t){n.on=0;return}on.push(n)});
 if(lit){lit=0;store()}
 const c0=clamp(66*q,24,84),word=q>.62,cn=nDone?String(nDone):'You';
 g.font=`700 ${c0}px ${F}`;const cwid=g.measureText(cn).width,chh=c0*.8+(word?fs*1.3:0),cwd=max(cwid,word&&nDone?fs*6.4:0);
 // the centre and the branch names get their places first
 const rc=max(R0,hypot(cwd,chh)/2);if(pr)take(W-pr,0,pr,H);if(pb)take(0,H-pb,W,pb);if(!foc)take(cx-rc*.8,cy-rc*.8,rc*1.6,rc*1.6);
 const rim=!yr&&z<.5,hf=clamp(fs*1.35*pow(z,.35),fs,fs*1.7),names=[];if(fk<.3)hubs.slice().sort((a,b)=>b.k-a.k||b.c-a.c).forEach(h=>{if(rim&&!h.c&&goals.length>20)return;const f=`${h.c?700:400} ${hf}px ${F}`;g.font=f;let x=sx(h.x),y=sy(h.y);const s=h.t.length>22?h.t.slice(0,21)+'…':h.t,w=g.measureText(s).width,hh=hf*1.15;
  if(rim){const r=(h.far?h.far+34:200)+16/z;x=sx(cos(h.a)*r*ax)+cos(h.a)*w*.42;y=sy(sin(h.a)*r/ax);if(x>-w/2&&x<W+w/2)x=clamp(x,w/2+2,W-w/2-2);if(y>-hh&&y<H+hh)y=clamp(y,hh/2+1,H-hh/2-1);
   const y0=y;[0,1,-1,1.8,-1.8,2.6,-2.6].some(k=>{y=y0+k*hh;return!on.some(n=>abs(n.X-x)<w/2+n.R+2&&abs(n.Y-y)<hh/2+n.R)})||(y=y0)}
  const l=hypot(x-cx,y-cy)||1,ux=(x-cx)/l,uy=(y-cy)/l;let i=0;while(!take(x-w/2-5,y-hh/2,w+10,hh,1)){if(++i>4)return;x+=ux*16;y+=uy*16} // nudged outward when crowded
  take(x-w/2-5,y-hh/2,w+10,hh);names.push({s,x,y,f,w,hh,h});labs.push({id:h.id,x:x-w/2,y:y-hh/2,w,h:hh})});
 on.forEach(n=>{if(foc&&n!=foc.n)return;const r=n.R+1;take(n.X-r,n.Y-r,r*2,r*2)});
 // branches
 const lw=clamp(1.6*q,.7,2.4);
 if(yr){arms.forEach(a=>{g.beginPath();g.moveTo(cx,cy);const s=Math.ceil(a.th/.1)||1;let X0=cx,Y0=cy;for(let i=0;i<=s;i++){const th=a.th*i/s,r=150+a.pitch*th;const X=sx(cos(a.a0+th)*r*ax),Y=sy(sin(a.a0+th)*r/ax);g.lineTo(X,Y);if(!foc){const c=Math.ceil(hypot(X-X0,Y-Y0)/7);if(X>-300&&X<W+300&&Y>-300&&Y<H+300)for(let j=1;j<=c;j++)take(X0+(X-X0)*j/c-1,Y0+(Y-Y0)*j/c-1,2,2)}X0=X;Y0=Y}g.strokeStyle=a.live?col.accent:col.sub;g.globalAlpha=(a.live?.75:.4)*ek*dim;g.lineWidth=lw*1.7;g.stroke()});
  [1,0].forEach(d=>{g.beginPath();goals.forEach(n=>{if(n.ok!=!!d||n.b)return;const e=n.e;g.moveTo(sx(e[0]),sy(e[1]));g.quadraticCurveTo(sx(e[2]),sy(e[3]),sx(n.x),sy(n.y))});g.strokeStyle=d?col.accent:col.sub;g.globalAlpha=(d?.6:.35)*ek*dim;g.lineWidth=lw;g.stroke()})}
 else{[2,1,0].forEach(d=>{g.beginPath();hubs.forEach(h=>{if((h.k?2:h.c?1:0)!=d)return;const x=sx(h.x),y=sy(h.y),b=22*q*(h.a>0?1:-1);g.moveTo(cx,cy);const l=hypot(x-cx,y-cy)||1;g.quadraticCurveTo((cx+x)/2-(y-cy)/l*b,(cy+y)/2+(x-cx)/l*b,x,y);if(h.c&&!foc)for(let j=1;j<=20;j++)take(cx+(x-cx)*j/20-4,cy+(y-cy)*j/20-4,8,8)});g.strokeStyle=d==2?col.accent:d?col.sub:col.line;g.globalAlpha=(d==2?.9:d?.5:1)*ek*dim;g.lineWidth=lw*(d==2?2.2:1.3);g.stroke()});
  [1,0].forEach(d=>{g.beginPath();goals.forEach(n=>{if(n.ok!=!!d||n.b)return;const h=n.h,l=hypot(n.x-h.x,n.y-h.y),u=hypot(h.x,h.y)||1,v=hypot(n.x,n.y)||1;g.moveTo(sx(h.x),sy(h.y));g.bezierCurveTo(sx(h.x+h.x/u*l*.45),sy(h.y+h.y/u*l*.45),sx(n.x-n.x/v*l*.4),sy(n.y-n.y/v*l*.4),sx(n.x),sy(n.y))});g.strokeStyle=d?col.accent:col.sub;g.globalAlpha=(d?.42:.3)*ek*dim;g.lineWidth=lw;g.stroke()})}
 // goals: glow, then the dot or ring, then its steps as small dots around it
 // names sit in a gap in their branch; the glow of the middle goes behind everything
 g.globalAlpha=1;if(!rim){g.globalCompositeOperation='destination-out';names.forEach(o=>g.fillRect(o.x-o.w/2-7,o.y-o.hh/2-1,o.w+14,o.hh+2))}g.globalCompositeOperation='destination-over';halo(cx,cy,min(320*q,max(W,H)*.45,min(W,H)*.62),.34*night*dim*(nDone?1:.35));g.globalCompositeOperation='source-over';
 const F0=foc&&foc.n;
 on.forEach(n=>{if(!n.ok)return;const p=n.b?(t-n.b)/1500:1,tk=tw&&tw.n==n?sin(PI*tw.k):0;halo(n.X,n.Y,n.R*(3.1+tk*1.4+(p<1?4*sin(PI*min(1,p*1.15+.02)):0)),(n==F0?1:dim)*night*min(1,.8+tk*.2)*min(1,p*4))});
 const ring=(n,a)=>{const f=n.g.st=='active';g.globalAlpha=(f?1:.45)*a;g.fillStyle=col.bg;g.beginPath();dot(n.X,n.Y,n.R);g.fill();g.lineWidth=max(1.2,2.2*q);g.strokeStyle=f?col.sub:col.line;if(f)g.globalAlpha=.55*a;else g.setLineDash([3,4]);g.beginPath();dot(n.X,n.Y,n.R);g.stroke();g.setLineDash([]);if(f&&n.p>0){g.globalAlpha=a;g.strokeStyle=col.accent;g.lineWidth=max(1.6,3*q);g.beginPath();g.arc(n.X,n.Y,n.R,-PI/2,-PI/2+T2*n.p);g.stroke()}};
 on.forEach(n=>{if(!n.ok)ring(n,n==F0?1:dim)});
 g.fillStyle=col.accent;g.globalAlpha=dim;g.beginPath();on.forEach(n=>{if(n.ok&&!n.b&&n!=F0)dot(n.X,n.Y,n.R)});g.fill();
 if(F0&&F0.ok&&F0.on){g.globalAlpha=1;g.beginPath();dot(F0.X,F0.Y,F0.R);g.fill()}
 on.forEach(n=>{if(!n.b)return;const p=(t-n.b)/1500,e=out(p),s=p<.35?max(0,back(p/.35)):1;g.globalAlpha=1;g.fillStyle=g.strokeStyle=col.accent;g.beginPath();dot(n.X,n.Y,n.R*s);g.fill();
  g.globalAlpha=(1-p)*.9;g.lineWidth=2.5*(1-p)+.3;g.beginPath();dot(n.X,n.Y,n.R*(1+4.2*e));g.stroke();g.beginPath();for(let i=0;i<14;i++){const a=i/14*T2+n.r,d=n.R*(1.2+(i%2?5.6:4.2)*e);dot(n.X+cos(a)*d,n.Y+sin(a)*d,max(.3,(i%2?2:3)*(1-p)))}g.fill()});
 if(q>.42){g.lineWidth=1;[1,0].forEach(d=>{g.beginPath();on.forEach(n=>{if(!n.n||n.b||n==F0)return;const c=min(n.n,18),r=n.R+8*q;let i=0,dn=round(n.done/n.n*c);for(;i<c;i++)if((i<dn)==!!d){const a=n.r*3+i*(T2/max(c,7));dot(n.X+cos(a)*r,n.Y+sin(a)*r,2.3*q)}});g.globalAlpha=(d?.95:.6)*dim;if(d){g.fillStyle=col.accent;g.fill()}else{g.strokeStyle=col.sub;g.stroke()}})}
 if(sel&&N.get(sel).on){const n=N.get(sel);g.globalAlpha=1;g.strokeStyle=col.text;g.lineWidth=1.5;g.beginPath();dot(n.X,n.Y,n.R+(foc?6:13*q+4));g.stroke()}
 // labels: most important first, each only where nothing else is
 const text=(L,x,y,al,f,c,a,lh)=>{g.font=f;g.fillStyle=c;g.globalAlpha=a;g.textAlign=al;L.forEach((s,i)=>g.fillText(s,x,y+i*lh))};g.textBaseline='middle';
 g.globalAlpha=dim;g.fillStyle=col.bg;g.beginPath();g.arc(cx,cy,rc,0,T2);g.fill();
 text([cn],cx,cy-(word&&nDone?fs*.55:0)+c0*.03,'center',`700 ${c0}px ${F}`,col.text,dim,0);if(word&&nDone)text(['accomplished'],cx,cy+c0*.42,'center',`400 ${fs}px ${F}`,col.sub,dim,0);
 g.lineWidth=4;g.strokeStyle=col.bg;g.textAlign='center';names.forEach(o=>{g.font=o.f;g.globalAlpha=dim*ek;g.strokeText(o.s,o.x,o.y+1)});names.forEach(o=>text([o.s],o.x,o.y+1,'center',o.f,o.h.k||yr&&o.h.live?col.text:col.sub,(o.h.c?1:.6)*dim*ek,0));
 const lh=fs*1.22,put=(n,w,h,sides)=>{const r=n.R+max(12,q>.42&&n.n?12*q+5:0);for(const s of sides){const x=s=='r'?n.X+r:s=='l'?n.X-r-w:n.X-w/2,y=s=='d'?n.Y+r-2:s=='u'?n.Y-r-h+2:n.Y-h/2;if(x>=0&&x+w<=W&&take(x-3,y-1,w+6,h+2,1)){take(x-3,y-1,w+6,h+2);n.side=s;return[x,y,s]}}return null};
 const label=n=>{const big=z>=.8,L=wrap(n.g.t,big?170:150,big?2:1,n.ok?600:400),sub=[];if(big||n==F0){sub.push(n.ok?date(n.d):n.g.st=='active'?round(n.p*100)+'%':n.g.st=='paused'?'Paused':'Dropped');if(z>=1.5&&n.ok){const k=took(n.g.start,n.d),a=[k&&'took '+k,n.n&&many(n.n,'step')].filter(Boolean).join(', ');if(a)sub.push(a)}}
  g.font=`400 ${fs*.9}px ${F}`;const w=max(L.w,...sub.map(s=>g.measureText(s).width)),h=(L.L.length+sub.length)*lh,pre=n.X>=cx-1?'rldu':'lrdu',p=put(n,w,h,n==F0?(foc.slim?'r':'ud'):[...new Set((n.side||'')+pre)]);
  if(!p){n.la=0;n.side='';return}n.la=still()?1:min(1,(n.la||0)+.12);if(n.la<1)live=1;
  const al=p[2]=='r'?'left':p[2]=='l'?'right':'center',x=al=='left'?p[0]:al=='right'?p[0]+w:p[0]+w/2,y=p[1]+lh/2,a=n.la*(n.g.st=='active'||n.ok?1:.6);
  text(L.L,x,y,al,`${n.ok?600:400} ${fs}px ${F}`,n.ok||n==F0?col.text:col.sub,a,lh);if(sub.length)text(sub,x,y+L.L.length*lh,al,`400 ${fs*.9}px ${F}`,col.sub,a,lh);labs.push({id:n.id,x:p[0],y:p[1],w,h})};
 if(foc&&fk>0){const n=F0,X=n.X,Y=n.Y,u=clamp(z,.9,1.15),A=min(1,fk*1.2);foc.T.forEach((o,i)=>{const a=n.r*3+i*(T2/max(foc.T.length,7)),r=n.R+8*q;o.X=X+(o.x*z)*fk+cos(a)*r*(1-fk);o.Y=Y+(o.y*z)*fk+sin(a)*r*(1-fk)});
  [1,0].forEach(d=>{g.beginPath();foc.T.forEach(o=>{if(!!o.s.done!=!!d)return;const p=o.p,x=p?p.X+(foc.slim?0:o.dir*(p.q.w*u+21)*fk):X,y=p?p.Y:Y;g.moveTo(x,y);if(foc.slim)g.bezierCurveTo(x,o.Y-8,x,o.Y,o.X,o.Y);else g.bezierCurveTo((x+o.X)/2,y,(x+o.X)/2,o.Y,o.X,o.Y)});g.strokeStyle=d?col.accent:col.sub;g.globalAlpha=(d?.75:.45)*A;g.lineWidth=1.6;g.stroke()});
  if(n.ok){g.globalAlpha=1;g.fillStyle=col.accent;g.beginPath();dot(X,Y,n.R);g.fill()}else ring(n,1);
  foc.T.forEach(o=>{const r=o.s.subs.length?7:5.5;if(o.s.done){halo(o.X,o.Y,r*3.2,.8*A*night);g.globalAlpha=A;g.fillStyle=col.accent;g.beginPath();dot(o.X,o.Y,r);g.fill()}else{g.globalAlpha=A;g.fillStyle=col.bg;g.strokeStyle=col.sub;g.lineWidth=1.6;g.beginPath();dot(o.X,o.Y,r);g.fill();g.stroke()}
   if(o.id==step){g.strokeStyle=col.text;g.lineWidth=1.5;g.beginPath();dot(o.X,o.Y,r+5);g.stroke()}take(o.X-r,o.Y-r,r*2,r*2)});
  if(fk>.6){const a=(fk-.6)/.4;if(n.on)label(n);foc.T.forEach(o=>{const f=fs*u,l=f*1.25,sub=o.s.done?date(Goals.day(o.s.done)):shut.has(o.id)?many(Goals.steps(o.s).n,'step')+', tap to show':'',w=max(o.q.w*u,sub?(g.font=`400 ${f*.88}px ${F}`,g.measureText(sub).width):0),h=o.q.L.length*l+(sub?l*.9:0),x=o.dir>0?o.X+17:o.X-17-w,y=o.Y-h/2;
    if(!take(x,y,w,h,1))return;take(x,y,w,h);const al=o.dir>0?'left':'right',tx=o.dir>0?x:x+w;text(o.q.L,tx,y+l/2,al,`400 ${f}px ${F}`,o.s.done?col.text:col.sub,a,l);if(sub)text([sub],tx,y+o.q.L.length*l+l*.4,al,`400 ${f*.88}px ${F}`,col.sub,a,l);labs.push({id:o.id,x,y,w,h})})}}
 else if(!mv||!mv.e||k>.8)on.filter(n=>!n.b||t-n.b>500).sort((a,b)=>(b.id==sel)-(a.id==sel)||b.ok-a.ok||(b.g.st=='active')-(a.g.st=='active')||b.r-a.r||(a.id<b.id?-1:1)).forEach(label);
 g.globalAlpha=1;return live}

// --- frames: only while something moves ---
let vx=0,vy=0,lt=0,home=null; // home: the view to go back to when a goal is closed, unless it was moved meanwhile
const need=()=>{if(vis&&W&&!raf)raf=requestAnimationFrame(frame)};
function frame(){raf=0;if(!vis||!W)return;const t=performance.now(),dt=min(60,t-lt||16);lt=t;let go=0;
 if(va){const p=min(1,(t-va.t)/520),e=out(p),{f,v}=va,z=exp(log(f.z)+(log(v.z)-log(f.z))*e);
  // move and zoom together: the point ahead stays on a straight line on the screen
  const s=abs(v.z-f.z)<1e-4?e:(1/f.z-1/z)/(1/f.z-1/v.z);V={x:f.x+(v.x-f.x)*s,y:f.y+(v.y-f.y)*s,z};if(p==1){V=v;va=null}go=1}
 if(!pts.size&&hypot(vx,vy)>.015){V.x-=vx*dt/V.z;V.y-=vy*dt/V.z;hold();const d=exp(-dt/325);vx*=d;vy*=d;go=1}
 if(mv){const p=min(1,(t-mv.t)/650);mv.k=out(p);N.forEach(n=>{n.x=n.fx+(n.tx-n.fx)*mv.k;n.y=n.fy+(n.ty-n.fy)*mv.k});if(p==1)mv=null;go=1}
 if(foc){const p=still()?1:min(1,(t-foc.t)/380);foc.k=foc.to?max(foc.k,p):foc.k0*(1-p);if(p<1)go=1;else if(!foc.to)foc=null}
 if(tw){tw.k=(t-tw.t)/1100;if(tw.k>=1)tw=null;go=1}
 if(draw(t))go=1;ms=performance.now()-t;frames++;if(go)need();else rest()}
// at rest one finished goal glints now and then
function rest(){clearTimeout(idle);if(!vis||still())return;idle=setTimeout(()=>{const a=goals.filter(n=>n.ok&&n.on&&!n.b);if(a.length&&!foc&&vis){tw={n:a[floor(Math.random()*a.length)],t:performance.now(),k:0};need()}else rest()},4500)}
function see(){const v=!!(root&&root.isConnected&&!document.hidden&&inView);if(v==vis)return;vis=v;if(v){lt=0;need()}else{clearTimeout(idle);cancelAnimationFrame(raf);raf=0;vx=vy=0}}
let inView=false;
function size(){if(!root)return;const s=cv.parentNode,w=s.clientWidth,h=s.clientHeight;if(!w||!h||w==W&&h==H)return;const first=!W;W=w;H=h;dpr=min(2,window.devicePixelRatio||1);cv.width=round(W*dpr);cv.height=round(H*dpr);
 fs=clamp(parseFloat(getComputedStyle(root).fontSize)*.66,13,18);const a=clamp(sqrt(W/H),.84,1.25);if(first||abs(a-ax)>.06){ax=a;layout();N.forEach(n=>{n.x=n.tx;n.y=n.ty});mv=null}
 if(sel){panel();tree()}head();if(!touched||first)fit();else{const v=V;fit();V=v;va=null;hold()}
 if(vis){cancelAnimationFrame(raf);raf=0;frame()}}

// --- touch, mouse, wheel ---
const pts=new Map;let dn;
const xy=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
const two=()=>{const[a,b]=[...pts.values()];return[(a[0]+b[0])/2,(a[1]+b[1])/2,max(10,hypot(a[0]-b[0],a[1]-b[1]))]};
function down(e){if(editing())return;e.stopPropagation();if(e.button)return;pts.set(e.pointerId,xy(e));try{cv.setPointerCapture(e.pointerId)}catch{}va=null;const p=xy(e);
 if(pts.size==1)dn={x:p[0],y:p[1],lx:p[0],ly:p[1],t:e.timeStamp,m:hypot(vx,vy)>.1};else if(dn){dn.m=1;dn.two=two()}vx=vy=0}
function move(e){if(!pts.has(e.pointerId)||!dn)return;e.stopPropagation();const p=xy(e);pts.set(e.pointerId,p);
 if(pts.size>1){const a=dn.two,b=two();if(pts.size==2&&a){V.x-=(b[0]-a[0])/V.z;V.y-=(b[1]-a[1])/V.z;zoomAt(b[2]/a[2],b[0],b[1])}dn.two=b;return}
 if(!dn.m){if(hypot(p[0]-dn.x,p[1]-dn.y)<8)return;dn.m=1;dn.lx=p[0];dn.ly=p[1];dn.t=e.timeStamp;return}
 const dx=p[0]-dn.lx,dy=p[1]-dn.ly,dt=max(1,e.timeStamp-dn.t),f=min(1,dt/40);vx+=(dx/dt-vx)*f;vy+=(dy/dt-vy)*f;dn.lx=p[0];dn.ly=p[1];dn.t=e.timeStamp;V.x-=dx/V.z;V.y-=dy/V.z;touched=1;hold();need()}
function up(e){if(!pts.delete(e.pointerId))return;e.stopPropagation();if(pts.size){const p=[...pts.values()][0];if(dn){dn.lx=p[0];dn.ly=p[1];dn.t=e.timeStamp;dn.two=pts.size>1?two():null}vx=vy=0;return}
 const d=dn;dn=null;if(!d)return;if(!d.m){vx=vy=0;if(e.type=='pointerup')tap(...xy(e))}else if(e.timeStamp-d.t>80||still())vx=vy=0;need()}
function tap(x,y){const L=id=>labs.find(l=>l.id==id&&x>l.x-6&&x<l.x+l.w+6&&y>l.y-5&&y<l.y+l.h+5);let b=null,bd=1e9;const at=(o,X,Y,R)=>{const d=hypot(x-X,y-Y),v=L(o.id)?min(d,8):d;if(v<=max(26,R+10)&&v-R*.5<bd){bd=v-R*.5;b=o}};
 if(foc&&foc.to){foc.T.forEach(o=>at(o,o.X,o.Y,6));at(foc.n,foc.n.X,foc.n.Y,foc.n.R);if(!b||b==foc.n)return select(null);
  if(b.s.subs.length){shut.has(b.id)?shut.delete(b.id):shut.add(b.id)}step=b.id;panel();tree();return need()}
 goals.forEach(n=>n.on&&at(n,n.X,n.Y,n.R));if(b)return select(b.id==sel?null:b.id);
 const h=hubs.find(h=>L(h.id));if(sel){if(h)home=null;select(null);if(!h)return}
 if(h){const a=goals.filter(n=>n.h==h);if(a.length){touched=1;fly(frameOn(box([h,...a]),.3,1.3,90,50))}}else if(hypot(x-sx(0),y-sy(0))<max(30,64*pow(V.z,.7))){touched=0;fit(1)}}
function act(e){if(editing())return;e.stopPropagation();const b=e.target.closest('button');if(!b)return;const a=b.dataset.a,v=+b.dataset.v;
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
  cv=root.querySelector('canvas');g=cv.getContext('2d');P=root.querySelector('.gm-p');W=H=0;N=new Map;goals=[];hubs=[];foc=sel=step=mv=va=tw=home=null;touched=0;pr=pb=0;pts.clear();vis=false;inView=false;V={x:0,y:0,z:1};
  root.addEventListener('click',act);[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up]].forEach(([n,f])=>cv.addEventListener(n,f));P.addEventListener('pointerdown',e=>{if(!editing())e.stopPropagation()});
  cv.addEventListener('wheel',e=>{if(editing())return;e.preventDefault();e.stopPropagation();vx=vy=0;zoomAt(exp(-clamp(e.deltaY,-80,80)*(e.ctrlKey?.01:.0025)),...xy(e))},{passive:false});
  let gs=1;['gesturestart','gesturechange'].forEach(n=>cv.addEventListener(n,e=>{e.preventDefault();if(pts.size)return;if(n=='gesturechange')zoomAt(e.scale/gs,...xy(e));gs=e.scale})); // trackpad pinch in Safari
  const ro=new ResizeObserver(size),io=new IntersectionObserver(a=>{inView=a[a.length-1].isIntersecting;see()}),mo=new MutationObserver(need);
  ro.observe(root.querySelector('.gm-s'));io.observe(cv);mo.observe(document.body,{attributes:true,attributeFilter:['class']});mo.observe(document.documentElement,{attributes:true,attributeFilter:['style']});
  document.addEventListener('visibilitychange',see);if(document.fonts&&document.fonts.load){const r=root;document.fonts.load('600 16px Hanken').then(()=>{if(root==r){cw.clear();if(sel)tree();need()}}).catch(()=>{})}
  offs=[Goals.on(()=>update()),()=>ro.disconnect(),()=>io.disconnect(),()=>mo.disconnect(),()=>document.removeEventListener('visibilitychange',see)];
  el.appendChild(root);host=el;layout();N.forEach(n=>{n.x=n.tx;n.y=n.ty});head();size();return}
 if(root.parentNode!=el){el.appendChild(root);host=el}size();update()}
function unmount(){if(!root)return;offs.forEach(f=>f());offs=[];clearTimeout(idle);cancelAnimationFrame(raf);raf=0;vis=false;root.remove();root=host=cv=g=P=null;W=0;N=new Map;goals=[];hubs=[];foc=null;sel=null;grid=null}
// for tests: what is on the screen, in canvas pixels
const look=()=>({z:V.z,x:V.x,y:V.y,W,H,ms,frames,sel,step,vis,busy:!!(raf||va||mv),pr,pb,nodes:goals.map(n=>({id:n.id,x:sx(n.x),y:sy(n.y),wx:n.tx,wy:n.ty,r:n.r*pow(V.z,.7),on:!!n.on,bloom:n.b||0})),steps:foc?foc.T.map(o=>({id:o.id,x:o.X,y:o.Y})):[],labels:labs});
return{mount,unmount,look}})();
