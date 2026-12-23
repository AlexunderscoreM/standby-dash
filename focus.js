'use strict';
/* Focus page: a simple timer, and Lock in, which plans work and breaks by itself. Loads after app.js and before ambient.js.
   Settings and saved timers: C.set.fo = {m: 't' timer | 'l' lock in, t, l: their lengths, w, b, g: work, break, long break (all minutes), q: sound off, p: saved}.
   Running state: localStorage.fo = {st, done, log}. st = {m, q: [[kind, ms]...], i: current block, at: when it last started running, e: ms run before that, p: paused, acc: work ms since a long break, o: {w,b,g}}.
   Kinds: w work, b break, l long break. Past blocks hold the time really spent, so the sum of q is always the chosen total. Only clock times are kept, nothing counts ticks. */
window.Focus=(()=>{
const M=6e4,MIN=10*M,TINY=3*M,EVERY=90*M,LIM={t:[1,120,5,1],l:[30,360,15,5],w:[15,90,5],b:[3,30,1],g:[5,60,5]}; // [low, high, drag step or button step, button step]
const cfg=()=>({m:'t',t:25,l:120,w:50,b:10,g:20,q:0,p:[],...C.set.fo}),put=o=>{C.set.fo={...cfg(),...o};save()},opt=c=>({w:c.w*M,b:c.b*M,g:Math.max(c.b,c.g)*M});
let S={},naming=0;const read=()=>{try{S=JSON.parse(localStorage.fo)||{}}catch{S={}}const s=S.st;if(!(s&&Array.isArray(s.q)&&s.q[s.i]&&s.o))S.st=null;S.log=S.log||{}},write=()=>{localStorage.fo=JSON.stringify(S)};read();

// --- the plan ---
// work blocks and breaks that fill T exactly, starting and ending with work. Picks the block count whose length is closest to the wanted one, without going much over it
function plan(T,o,acc=0){let best=null;
 for(let n=1;n<=40;n++){let w=Math.min(o.w,T/n),br=[];
  for(let k=0;k<3;k++){let a=acc;br=[];for(let i=1;i<n;i++){a+=w;const l=a+w/2>=EVERY;br.push(l?'l':'b');if(l)a=0}w=(T-br.reduce((s,k)=>s+(k=='l'?o.g:o.b),0))/n;if(w<MIN)break}
  if(n>1&&w<MIN)continue;const sc=Math.abs(Math.log(w/o.w))+(w>o.w*1.15?1:0);if(!best||sc<best.sc)best={sc,n,w,br}}
 const{n,w,br}=best,W=Math.round(w*n),u=Math.floor(W/(5*M)),q=[]; // whole 5 minutes each, the last one takes what is left
 for(let i=0;i<n;i++){q.push(['w',(Math.floor(u/n)+(i<u%n?1:0))*5*M+(i==n-1?W-u*5*M:0)]);if(br[i])q.push([br[i],br[i]=='l'?o.g:o.b])}
 return q}
// what follows a work block, in exactly R ms; null when there is only room to keep working
function after(R,o,acc){let k=acc+o.w/2>=EVERY?'l':'b',b=k=='l'?o.g:o.b;if(R-b<MIN)b=R-MIN;if(b<TINY)return null;if(b<=o.b)k='b';return[[k,b],...plan(R-b,o,k=='l'?0:acc)]}

// --- the running timer ---
const run_=(s,n)=>s.e+(s.p?0:Math.max(0,n-s.at)),rem=(s,n)=>s.q[s.i][1]-run_(s,n),rest=s=>s.q.slice(s.i+1).reduce((a,x)=>a+x[1],0),cur=s=>s.q[s.i],wk=s=>cur(s)[0]=='w';
const day=t=>{const d=new Date(t);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
// adds a stretch of work to its day, split at midnight
function credit(a,b,log=S.log){while(a<b){const d=new Date(a),e=Math.min(b,+new Date(d.getFullYear(),d.getMonth(),d.getDate()+1));log[day(a)]=(log[day(a)]||0)+e-a;a=e}const k=Object.keys(log);if(k.length>8)delete log[k[0]];return log}
const today=n=>{const s=S.st;return(s&&!s.p&&wk(s)?credit(s.at,n,{...S.log}):S.log)[day(n)]||0};
// close the current block at time t with the time really spent, keeping the total: returns what is left of it
function close(s,t){const u=run_(s,t),left=cur(s)[1]-u;if(wk(s)){if(!s.p)credit(s.at,t);s.acc+=u}else if(cur(s)[0]=='l'&&u>=5*M)s.acc=0;cur(s)[1]=u;s.at=t;s.e=0;return left}
const tail=(s,q)=>{s.q.splice(s.i+1,1e3,...q)};
function refit(s,R){if(wk(s)){const a=R>0?after(R,s.o,s.acc+cur(s)[1]):[];if(!a)cur(s)[1]+=R;tail(s,a||[])}else tail(s,plan(R,s.o,cur(s)[0]=='l'?0:s.acc))}
const can=(s,n)=>{const r=rem(s,n),R=rest(s);return{less:r>5*M,more:wk(s)||R-5*M>=MIN,brk:wk(s)&&r+R>=MIN+TINY,skip:wk(s)&&R>0}};
function advance(n){let s=S.st;if(!s||s.p)return;if(s.at>n+2e3){s.at=n;write()}if(rem(s,n)>0)return;
 read();s=S.st;let t=0,k='';if(!s||s.p)return draw();while(s&&rem(s,n)<=0){t=s.at+cur(s)[1]-s.e;close(s,t);if(++s.i<s.q.length)k=cur(s)[0];else{S.done={at:t,f:s.q.reduce((a,x)=>a+(x[0]=='w'?x[1]:0),0)};S.st=s=null;k='done'}}
 write();sync();draw();if(k&&n-t<M)alarm(k)}
const DO={
 pause(s,n){if(s.p){s.p=0;s.at=n}else{if(wk(s))credit(s.at,n);s.e=run_(s,n);s.p=1}},
 less(s,n){if(can(s,n).less)DO.add(s,-5*M)},more(s,n){if(can(s,n).more)DO.add(s,5*M)},
 add(s,d){const R=rest(s);cur(s)[1]+=d;if(R)refit(s,R-d)}, // in the last block there is nothing to trade with, so the end moves
 brk(s,n){if(!can(s,n).brk)return;const R=rest(s)+close(s,n);tail(s,after(R,s.o,s.acc));s.i++;s.p=0},
 skip(s,n){if(!can(s,n).skip)return;const[b,w]=s.q.splice(s.i+1,2);cur(s)[1]+=b[1]+w[1];refit(s,rest(s))},
 back(s,n){if(wk(s))return;const R=rest(s)+close(s,n);tail(s,plan(R,s.o,s.acc));s.i++;s.p=0},
 later(s,n){if(wk(s))return;const R=rest(s)+close(s,n);tail(s,[['w',5*M]]);s.i++;s.p=0;refit(s,R-5*M)},
 end(s,n){close(s,n);S.st=null}};
function begin(m,min,c){const o=opt(c),T=min*M;S.done=null;S.st={m,q:m=='l'?plan(T,o):[['w',T]],i:0,at:Date.now(),e:0,p:0,acc:0,o}}

// --- alert: a full-screen colour and a word, plus a chime. Web Audio needs one tap first ---
let ac,off;const ov=document.createElement('div');ov.id='fov';ov.hidden=true;document.body.append(ov);
function unlock(any){if(cfg().q||!(S.st||any===1))return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state!='running')ac.resume().catch(()=>{})}catch{}}
const hush=()=>setTimeout(()=>{if(!S.st&&ac){ac.close().catch(()=>{});ac=null}},5e3);
function chime(k){if(cfg().q||!ac)return;({w:[523,784],b:[784,523],l:[784,659,523],done:[523,659,784,1047]})[k].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+.05+i*.28;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.35,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+.9);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+1)})}
const WORD={w:'Work',b:'Break',l:'Long break'};
function alarm(k){const s=S.st,n=Date.now();ov.innerHTML=`<b>${k=='done'?'Done':k=='w'?'Back to work':WORD[k]}</b><p>${k=='done'?'':dur(cur(s)[1])+', until '+tm(new Date(n+rem(s,n)))}</p>`;ov.hidden=false;clearTimeout(off);off=setTimeout(()=>ov.hidden=true,k=='done'?2e4:8e3);chime(k);if(k=='done')hush()}
addEventListener('click',e=>{if(!ov.hidden){ov.hidden=true;e.stopPropagation();e.preventDefault()}unlock()},true);
// keep the screen on while it runs
let lock=null,asking=0;async function sync(){const want=()=>S.st&&!S.st.p&&!document.hidden;if(lock&&!want()){const l=lock;lock=null;l.release().catch(()=>{})}
 if(!lock&&want()&&!asking&&navigator.wakeLock){asking=1;try{const l=lock=await navigator.wakeLock.request('screen');l.addEventListener('release',()=>{if(lock==l)lock=null})}catch{}asking=0;if(lock&&!want())sync()}}

// --- what it looks like ---
const two=x=>String(x).padStart(2,'0'),left=t=>{t=Math.max(0,Math.ceil(t/1e3));const h=Math.floor(t/3600);return(h?h+':'+two(Math.floor(t/60)%60):Math.floor(t/60))+':'+two(t%60)},hm=m=>m<60?m+' min':Math.floor(m/60)+' hr'+(m%60?' '+m%60+' min':'');
const at=t=>tm(new Date(t)),B=(o,l,c='',x='')=>`<button data-o=${o} class="${c}" ${x}>${l}</button>`,num=(m,v)=>m=='l'?Math.floor(v/60)+':'+two(v%60)+'<u>hours</u>':v+'<u>minutes</u>';
const bars=(q,i=-1)=>{const T=q.reduce((a,x)=>a+x[1],0);return`<div class=fb>${q.map((x,j)=>`<i class="k${x[0]}${j<i?' past':j==i?' now':''}" style="flex-grow:${Math.round(x[1]/1e3)}"><s>${j==i?'<u></u>':''}</s>${x[1]/T>.04?Math.round(x[1]/M):''}</i>`).join('')}</div>`};
const arc=(c,v)=>{const f=v/LIM[c.m][1],r=2*Math.PI*42,a=f*2*Math.PI;return{d:f*r+' '+r,x:42*Math.sin(a),y:-42*Math.cos(a)}};
const pl=(c)=>{if(c.m=='t')return'';const q=plan(c.l*M,opt(c)),w=q.filter(x=>x[0]=='w');return bars(q)+`<p><span>${hm(Math.round(w.reduce((a,x)=>a+x[1],0)/M))} of work, ${q.length-w.length||'no'} break${q.length-w.length==1?'':'s'}</span><span class=fe></span></p>`};
const step=(k,l,c)=>`<div><small>${l}</small><b>${c[k]} min</b><span>${B('dn','−','','data-k='+k+' aria-label="Shorter '+l.toLowerCase()+'"')+B('up','+','','data-k='+k+' aria-label="Longer '+l.toLowerCase()+'"')}</span></div>`;
function setup(){const c=cfg(),l=c.m=='l',v=c[c.m],a=arc(c,v);
 return`<div class="fo set${l?' lk':''}"><div class=fl><div class=fd><svg viewBox="-50 -50 100 100"><circle r=42 class=tr /><circle r=35 class=tk /><circle r=42 class=va transform="rotate(-90)" stroke-dasharray="${a.d}"/><circle r=4.5 class=kn cx=${a.x} cy=${a.y} /><circle r=42 class="fc hit"/></svg><b class=fn>${num(c.m,v)}</b></div>`
  +`<div class="fc pm">${B('dn','−','','data-k='+c.m+' aria-label=Shorter')+B('up','+','','data-k='+c.m+' aria-label=Longer')}</div></div>`
  +`<div class=fr><div class="fc seg">${B('m','Timer',l?'':'on','data-v=t')+B('m','Lock in',l?'on':'','data-v=l')}</div>`
  +`<small class=fx>${l?'Total time':'Tap to start'}</small><div class="fc fq fx">${(l?[60,120,180,240]:[5,15,25,45]).map(m=>B(l?'len':'go',hm(m),l&&v==m?'on':'','data-v='+m)).join('')}</div>`
  +(l?`<div class="fc fs fx">${step('w','Work',c)+step('b','Break',c)+step('g','Long break',c)}</div>`:'')+`<div class="fp fx">${pl(c)}</div>`
  +`<div class="fc fg">${naming?`<input id=fna maxlength=24 placeholder=Name aria-label=Name autocomplete=off>${B('sv','Save','go')+B('no','Cancel')}`:B('go','Start','go')+B('nm','Save timer','fx')+B('snd',c.q?'Sound off':'Sound on','fx')}</div>${l?'':'<p class=fe></p>'}`
  +(c.p.length?`<small class=fx>Saved, tap to start</small><div class="fc fv fx">${c.p.map((p,i)=>`<span>${B('use',esc(p.n)+`<small>${hm(p.v)}</small>`,'','data-v='+i)+B('rm','✕','','data-v='+i+` aria-label="Remove ${esc(p.n)}"`)}</span>`).join('')}</div>`:'')
  +`<p class="nt fx">Keep this open. iOS stops web apps in the background, so it can't alert you with the screen off.</p></div></div>`}
function running(s){const w=wk(s),nx=s.q[s.i+1],nw=s.q.filter(x=>x[0]=='w').length;
 return`<div class="fo run ${w?'':'brk'}${s.p?' hold':''}"><div class=fh><b>${s.m=='t'?'Timer':WORD[cur(s)[0]]}</b><span>${s.p?'Paused':''}</span></div><div class=ft></div><p class=fu></p>`
  +(s.m=='l'?`<div class="fp fx">${bars(s.q,s.i)}<p><span>${s.q.slice(0,s.i+1).filter(x=>x[0]=='w').length} of ${nw} work blocks</span><span class=fz></span></p></div>`:'')
  +`<div class="fc fg">${B('pause',s.p?'Resume':'Pause','go')+B('less','−5 min','fx')+B('more','+5 min','fx')+(s.m=='t'?'':w?B('brk','Break now','fx')+B('skip','Skip break','fx'):B('back','Work now')+B('later','Break later','fx','aria-label="Put the break off 5 minutes"'))+B('end','End','fx')}</div></div>`}
const done=d=>`<div class="fo run fin"><div class=fh><b>Timer</b></div><div class=ft>Done</div><p>Finished at ${at(d.at)}, ${dur(d.f)} of focus</p><div class="fc fg">${B('ok','New timer','go')}</div></div>`;
const views=()=>document.querySelectorAll('.b[data-t=focus]'),txt=(e,t)=>{if(e&&e.textContent!=t)e.textContent=t};
L.focus=()=>{setTimeout(paint);return head('Focus')+(S.st?running(S.st):S.done?done(S.done):setup())};
const draw=()=>views().forEach(load);
const here=()=>!!($('#zoom .T-focus')||($('#pages').children[idx()]||B).querySelector&&$('#pages').children[idx()].querySelector('.T-focus'));
function paint(){if(document.hidden)return;const n=Date.now(),s=S.st,c=cfg(),r=s&&rem(s,n),cn=s&&can(s,n),E=s?n+r+rest(s):n+c[c.m]*M,nx=s&&s.q[s.i+1];
 views().forEach(v=>{const q=x=>v.querySelector(x);txt(q('h3 em'),'Today '+dur(today(n)));const g=q('.hit');if(g&&!g._t){g._t=1;g.addEventListener('touchstart',e=>e.preventDefault(),{passive:false})} // older Safari ignores touch-action on SVG
  if(!s)return txt(q('.fe'),S.done?'':'Ends '+at(E));
  const t=q('.ft'),l=left(r);txt(t,l);if(t)t.classList.toggle('lg',l.length>5);txt(q('.fu'),s.p?'Time stops until you resume':nx?`Until ${at(n+r)}, then ${nx[0]=='w'?'work for':'a break of'} ${dur(nx[1])}`:'Until '+at(n+r));txt(q('.fz'),'Ends '+at(E));
  const u=q('.now u');if(u)u.style.width=(run_(s,n)/cur(s)[1]*100).toFixed(1)+'%';['less','more','brk','skip'].forEach(k=>{const b=q(`[data-o=${k}]`);if(b)b.disabled=!cn[k]})});
 let i=$('#dots i');if(!i){i=document.createElement('i');$('#dots').append(i)}txt(i,s&&!here()?s.p?'Paused':(s.m=='t'?'Timer':WORD[cur(s)[0]])+' '+Math.ceil(r/M)+' min':'')}
let to;function loop(){clearTimeout(to);const n=Date.now();advance(n);paint();const s=S.st;to=setTimeout(loop,s&&!s.p?Math.max(20,rem(s,n)%1e3||1e3)+15:15e3)}

// --- taps ---
const sure=(b,t)=>{if(b._s)return 1;const h=b.innerHTML;b._s=1;b.textContent=t;setTimeout(()=>{b._s=0;b.innerHTML=h},3e3)};
function tap(x){const b=x.closest('[data-o]');if(!b||b.disabled)return;const o=b.dataset.o,v=b.dataset.v,k=b.dataset.k,c=cfg(),n=Date.now();
 if(DO[o]){advance(n);read();const s=S.st;if(!s)return draw();if(o=='end'&&!sure(b,'Tap again'))return;DO[o](s,n);write()}
 else if(o=='go'||o=='use'){const p=o=='use'?c.p[v]:c;if(!p)return;naming=0;read();begin(v&&o=='go'?'t':p.m,o=='use'?p.v:+v||c[c.m],p);write()}
 else if(o=='ok'){S.done=null;write()}
 else if(o=='m')put({m:v});else if(o=='len')put({l:+v});
 else if(o=='up'||o=='dn'){const[a,z,st,bt]=LIM[k],d=bt||st,q=c[k]/d;put({[k]:Math.max(a,Math.min(z,o=='up'?(Math.floor(q)+1)*d:(Math.ceil(q)-1)*d))})}
 else if(o=='rm'){if(!sure(b,'Remove?'))return;put({p:c.p.filter((_,i)=>i!=v)})}
 else if(o=='nm'||o=='no')naming=o=='nm';
 else if(o=='sv'){const e=b.parentNode.querySelector('input'),t=e.value.trim();if(!t)return e.focus();naming=0;put({p:[...c.p.filter(p=>p.n!=t),{n:t,m:c.m,v:c[c.m],w:c.w,b:c.b,g:c.g}].slice(-12)})}
 else if(o=='snd'){put({q:c.q?0:1});if(c.q){unlock(1);chime('w');hush()}}
 if(document.activeElement&&document.activeElement.id=='fna')document.activeElement.blur();
 const z=b.closest('.b');unlock();sync();draw();loop();if(o=='nm')setTimeout(()=>{const e=z.querySelector('#fna');if(e)e.focus()})}
const ed=()=>document.body.classList.contains('edit');
$('#app').addEventListener('click',e=>{if(ed()||!e.target.closest('.fc'))return;e.stopPropagation();tap(e.target)},true);
$('#app').addEventListener('keydown',e=>{if(e.target.id=='fna'&&e.key=='Enter')tap(e.target.parentNode.querySelector('[data-o=sv]'))});
// drag the ring; the middle of the dial still swipes and opens full screen
let dg=null;const aim=e=>{const r=dg.v.querySelector('.fd').getBoundingClientRect(),m=cfg().m,[lo,hi,st]=LIM[m];let f=Math.atan2(e.clientX-r.left-r.width/2,r.top+r.height/2-e.clientY)/2/Math.PI;if(f<0)f++;
  if(dg.f!=null&&Math.abs(f-dg.f)>.5)f=dg.f>.5?1:0;dg.f=f; // no jump between longest and shortest at the top
  const v=Math.max(lo,Math.min(hi,Math.round(f*hi/st)*st));if(v==cfg()[m])return;C.set.fo={...cfg(),[m]:v};
  const c=cfg(),a=arc(c,v),k=dg.v.querySelector('.kn');dg.v.querySelector('.va').setAttribute('stroke-dasharray',a.d);k.setAttribute('cx',a.x);k.setAttribute('cy',a.y);dg.v.querySelector('.fn').innerHTML=num(m,v);dg.v.querySelector('.fp').innerHTML=pl(c);paint()};
$('#app').addEventListener('pointerdown',e=>{if(ed()||!e.target.matches('.hit'))return;dg={v:e.target.closest('.b'),id:e.pointerId,f:null};try{e.target.setPointerCapture(e.pointerId)}catch{}aim(e)});
$('#app').addEventListener('pointermove',e=>{if(dg&&e.pointerId==dg.id)aim(e)});
['pointerup','pointercancel'].forEach(k=>$('#app').addEventListener(k,e=>{if(dg&&e.pointerId==dg.id){dg=null;save();draw()}}));

addEventListener('storage',e=>{if(e.key=='fo'){read();sync();draw();loop()}});
document.addEventListener('visibilitychange',()=>{sync();if(!document.hidden){if(ac&&S.st)ac.resume().catch(()=>{});loop()}});
draw();loop();sync();
return{plan,after,here,on:()=>!!S.st,line(){const s=S.st;if(!s)return null;const n=Date.now(),r=rem(s,n);return[left(r),s.p?'Paused':(s.m=='t'?'Timer':WORD[cur(s)[0]])+' until '+at(n+r)]},get state(){return S}}})();
