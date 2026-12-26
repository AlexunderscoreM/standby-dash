'use strict';
/* The planner on screen: Day, Week, Month and Tasks, for the iPad tile and full screen (L.plan) and the phone tab (mount). Data and scheduling live in plan.js, sheets in pform.js.
   One copy is live at a time (host). draw() builds every part as text and only touches the parts that differ; while a finger is down it waits.
   Hours share one scale: y(minutes). its(day) is Plan.items with a small cache, and with what comes after midnight but still belongs to that evening. Taps: data-pa = an action in A; anything inside .p-gr is found by position (hit), so short blocks are easy to tap.
   Class fc keeps a tap from opening full screen or starting the dashboard's edit mode. */
window.PPage=(()=>{
const PG=$('#pages'),Z=$('#zoom'),B=document.body,S={v:'day',d:'',sel:'',sh:null,hush:{},scr:null},REAL={ev:1,cal:1,task:1,meal:1};
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches,P_=()=>window.Plan&&Plan.items?Plan:null,F_=(f,...a)=>window.PForm&&PForm[f]?PForm[f](...a):toast('That part is still loading. Try again in a moment.');
let host=null,phone=null,R={},g=null,cols=[],p=null,dirty=0,cache=new Map(),shorts=null,mark='',raf=0,rows=0;

// --- days, times, words ---
const bare=(m,t)=>{m=String(m||'');return m.startsWith(t+': ')?m.slice(t.length+2):m}; // the title is already above it
const today=()=>Plan.day(),day=()=>S.d||today(),nice=(d,o)=>new Date(d+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...o}),MD={month:'long',day:'numeric'},pad=n=>String(n).padStart(2,'0');
const ft=(m,ap)=>{m=((Math.round(m)%1440)+1440)%1440;const h=Math.floor(m/60),n=pad(m%60);return C.set.h24?pad(h)+':'+n:(h%12||12)+':'+n+(ap?h<12?' AM':' PM':'')};
const rng=(a,b)=>ft(a)+'–'+ft(b),du=m=>{m=Math.round(m);const h=Math.floor(m/60),n=m%60;return!h?n+' min':h+' h'+(n?' '+n+' min':'')},ds=m=>m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60:'');
const rel=d=>{const t=today();return d==t?'Today':d==Plan.add(t,1)?'Tomorrow':d==Plan.add(t,-1)?'Yesterday':nice(d,{weekday:'long'})},n_=(n,w)=>n+' '+w+(n==1?'':'s');
const its=d=>{let a=cache.get(d);if(!a){const o=(Plan.items(d)||[]).filter(i=>!i.day||i.day>=d||i.k=='sleep'||i.a<0||i.a>=300),h=new Set(o.map(i=>i.id));cache.set(d,a=o.concat((Plan.items(Plan.add(d,1))||[]).filter(i=>i.day==d&&i.a<300&&!h.has(i.id)).map(i=>({...i,a:i.a+1440,b:i.b+1440}))))}return a},sec=id=>(Plan.data.secs||[]).find(s=>s.id==id),task=id=>(Plan.data.tasks||[]).find(t=>t.id==id);
const cls=id=>{const s=sec(id);return s?' p-c'+((+s.c||0)%8):' p-cx'},real=i=>REAL[i.k]&&!i.all,over=i=>i.st=='done'||i.st=='skip';
const B_=(a,l,c='',x='')=>`<button class="fc ${c}" data-pa=${a} ${x}>${l}</button>`,ic=d=>`<svg viewBox="0 0 24 24" aria-hidden=true><path d="${d}"/></svg>`;
const LOCK=ic('M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z').replace('<svg','<svg class=p-lk'),L_='M15 4l-8 8l8 8',R__='M9 4l8 8l-8 8';

// what is going on right now, and what comes after it
function current(){const t=today(),n=Plan.now(),a=(Plan.items(t)||[]).filter(i=>!i.all),W={task:9,ev:8,cal:7,meal:6,go:5,brk:4,sec:3,wind:2,ready:2,sleep:1,gap:0};
 const cur=a.filter(i=>i.a<=n&&i.b>n&&!over(i)&&W[i.k]&&(i.k!='sec'||i.busy)).sort((p,q)=>W[q.k]-W[p.k])[0]||null,next=a.filter(i=>real(i)&&i.a>n&&!over(i)&&i!=cur);return{n,cur,next}}
const missed=()=>(Plan.missed?Plan.missed():[]).filter(b=>!S.hush[b.id]);
function short(){if(!shorts)shorts=(Plan.short||[]).map(q=>({t:task(q.tid),q})).filter(x=>x.t);return shorts.filter(x=>!S.hush['t'+x.t.id+x.q.min])}

// --- the parts around the timeline ---
const VW=[['day','Day'],['week','Week'],['month','Month'],['tasks','Tasks']];
const seg=()=>`<div class="seg p-ctl" role=tablist>${VW.map(([v,l])=>`<button role=tab class="fc ${v==S.v?'on':''}" data-pa=v data-v=${v} aria-selected=${v==S.v}>${l}</button>`).join('')}</div>`;
const title=()=>{const d=day();if(S.v=='month')return nice(d,{month:'long',year:'numeric'});if(S.v=='week'){const e=Plan.add(d,6);return nice(d,{month:'short',day:'numeric'})+' to '+nice(e,d.slice(0,7)==e.slice(0,7)?{day:'numeric'}:{month:'short',day:'numeric'})}return nice(d,{weekday:'long',...MD})};
const nav=()=>S.v=='tasks'?'':`<div class=p-nv>${B_('step',ic(L_),'p-ar',`data-v=-1 aria-label="Back"`)}<b>${title()}</b>${B_('step',ic(R__),'p-ar','data-v=1 aria-label="Forward"')}${day()==today()?'':B_('today','Today','p-td')}</div>`;
function nowH(ph){const{n,cur:c,next}=current(),x=next[0],pct=c&&c.b>c.a?Math.max(0,Math.min(100,(n-c.a)/(c.b-c.a)*100)):0;
 const t=c?esc(c.t):'Free time',u=c?`until ${ft(c.b)}`:x?`until ${ft(x.a)}`:'for the rest of the day',m=c?c.b-n:x?x.a-n:0,k=c&&c.k=='task',s=!k&&x&&x.k=='task'&&x;
 return`<div class="p-now${c?cls(c.sec):' p-cx'}" data-kind=${c?c.k:'free'}><small>Now</small><b class=p-h>${t}</b><p>${u}${m&&!ph?', '+du(m)+' left':''}</p>${c||ph?`<span class=p-pg><i style="width:${pct.toFixed(0)}%"></i></span>`:''}${k?`<div class=p-bt>${B_('did','Finish now','go',`data-id="${esc(c.id)}"`)}</div>`:s&&s.a-n<=90?`<div class=p-bt>${B_('start','Start next','',`data-id="${esc(s.id)}"`)}</div>`:''}${ph==1?`<p class=p-nx>${x?`Next: ${esc(x.t)} at ${ft(x.a)}`:'Nothing else today'}</p>`:''}</div>`}
function nextH(c=5){const{next}=current();
 if(!its(today()).some(i=>real(i)&&i.k!='meal'))return`<div class=p-sx><h4>Next</h4><p>Nothing planned. ${du(freeSum(today()))} free.</p><p class=p-eg>Try “Study chemistry 5 hours by Friday”.</p></div>`;
 return next.length?`<div class=p-sx><h4>Next</h4>${next.slice(0,c).map((i,k)=>`<div class=p-ro ${k?`data-opt=${k}`:''}><button class="fc p-rt${cls(i.sec)}" data-pa=open data-id="${esc(i.id)}" data-day=${today()}><span>${ft(i.a)}</span><i class=p-br></i><b>${esc(i.t)}</b></button></div>`).join('')}</div>`:`<div class=p-sx><h4>Next</h4><p>Nothing else today.</p></div>`}
const freeSum=d=>{const t=today(),n=Plan.now();return(Plan.free(d)||[]).reduce((s,[a,b])=>s+Math.max(0,b-(d==t?Math.max(a,n):a)),0)};
const WK=['task','ev','cal'],mins=d=>its(d).filter(i=>real(i)&&WK.includes(i.k)&&i.st!='skip').reduce((s,i)=>s+i.b-i.a,0);
function legend(){const d=day(),m=new Map();its(d).forEach(i=>{if(i.sec&&!i.all&&i.st!='skip'&&(i.k=='task'||i.k=='ev'||i.k=='sec'&&i.busy))m.set(i.sec,(m.get(i.sec)||0)+i.b-i.a)});const a=(Plan.data.secs||[]).filter(s=>m.get(s.id));
 return a.length?`<div class=p-sx data-opt=9><h4>${rel(d)}</h4>${a.map(s=>`<div class="p-ro p-le${cls(s.id)}"><i class=p-br></i><b>${esc(s.t)}</b><em>${ds(m.get(s.id))}</em></div>`).join('')}<div class="p-ro p-le"><i></i><b>Free</b><em>${ds(freeSum(d))}</em></div></div>`:''}
// one question at a time: blocks nobody marked, then tasks that don't fit. A phone gets one line on today, and the question itself in a sheet
function check(){const m=missed();if(!m.length)return'';const b=m[0],t=task(b.tid)||{t:'Block'},id=`data-id="${esc(b.id)}"`;
 return`<h4>Did you do this?${m.length>1?`<em>1 of ${m.length}</em>`:''}</h4><b>${esc(t.t)}</b><p>${rel(b.day)}, ${rng(b.a,b.b)}</p>${S.part==b.id?`<div class="p-bt p-st">${B_('pm','−','',`data-v=-5 aria-label="5 minutes less"`)}<b>${S.pn} min</b>${B_('pm','+','','data-v=5 aria-label="5 minutes more"')}${B_('psave','Save','go',id)}</div>`:`<div class=p-bt>${B_('mdone','Done','',id)+B_('mpart','Part','',id)+B_('mskip','Missed','',id)}</div>${m.length>1?B_('mall',`Missed all ${m.length}`,'p-lq'):''}`}`}
function notice(){const m=missed(),s=short(),x=s[0],ph=R.k=='ph'||R.k=='pl';if(!m.length&&!x||ph&&day()!=today())return'';
 if(ph){const w=x&&du(x.q.min)+' short';return m.length?`<div class="p-no p-one"><b>${m.length} to check</b>${B_('chk','Review')}</div>`:`<div class="p-no p-one"><b>${esc(x.t.t)}<small>${w}</small></b>${B_('fix',R.k=='pl'?'Fix':'See fixes')}${R.k=='pl'?'':B_('hush','Not now','p-lq',`data-k="t${esc(x.t.id)}${x.q.min}"`)}</div>`}
 if(m.length)return`<div class="p-no${cls((task(m[0].tid)||{}).sec)}">${check()}</div>`;
 const w=(Plan.status(x.t.id)||{}).wait;return`<div class="p-no${cls(x.t.sec)}"><h4>Not enough time${s.length>1?`<em>1 of ${s.length}</em>`:''}</h4><b>${esc(x.t.t)}</b><p>${esc(bare(x.q.msg,x.t.t)||du(x.q.min)+' does not fit before the date.')}${w?' '+du(w)+' waiting for your answer.':''}</p><div class=p-bt>${B_('fix','See fixes')+B_('hush','Not now','p-lq',`data-k="t${esc(x.t.id)}${x.q.min}"`)}</div></div>`}
const btns=()=>`<div class="p-ac p-ctl">${B_('add','Add','go')+B_('replan','Replan')+B_('late','Running late')+B_('more','More')}</div>`;
function fitNav(){const b=R.root.querySelector('.p-nv b');if(!b||S.v!='day')return;for(const m of['long','short']){if(b.scrollWidth<=b.clientWidth)return;b.textContent=nice(day(),{weekday:'short',month:m,day:'numeric'})}}
function strip(){const d=day(),s=Plan.add(d,-Plan.wd(d));return Array.from({length:7},(_,i)=>{const x=Plan.add(s,i),m=mins(x);return`<button class="fc${x==d?' on':''}${x==today()?' now':x<today()?' old':''}" data-pa=go data-v=${x} aria-label="${nice(x,{weekday:'long',...MD})}${m?', '+du(m)+' planned':''}" aria-pressed=${x==d}><small>${nice(x,{weekday:'short'})}</small><b>${+x.slice(8)}</b><u><i style="width:${Math.min(100,m/6).toFixed(0)}%"></i></u></button>`}).join('')}
const agenda=(d,k=40)=>{const a=its(d).filter(i=>(REAL[i.k]&&i.k!='meal'||i.k=='sec'&&i.busy)&&(i.all||i.a>=0));return a.length?a.slice(0,k).map(i=>`<button class="fc p-rt p-ro${cls(i.sec)}${over(i)?' off':''}" data-opt data-pa=open data-id="${esc(i.id)}" data-day=${d}><span>${i.all?'All day':ft(i.a)}</span><i class=p-br></i><b>${esc(i.t)}</b></button>`).join(''):`<p>Nothing planned. ${du(freeSum(d))} free.</p>`};
const daySide=()=>`<div class=p-sx><h4>${rel(day())}<em>${nice(day(),{month:'short',day:'numeric'})}</em></h4>${agenda(day())}</div>`;

// --- sheets: replan, running late, what helps, more ---
function sheet(){const s=S.sh;if(!s)return'';let h='';
 if(s.k=='more'){const c=Plan.can||{};h='<h4>More</h4>'+(R.k=='ph'||R.k=='pl'?B_('replan','Replan')+B_('late','Running late'):'')+B_('undo',c.undo?'Undo: '+esc(c.undo):'Nothing to undo','',c.undo?'':'disabled')+(c.redo?B_('redo','Redo: '+esc(c.redo)):'')+(window.PForm&&PForm.ask?B_('ask','Ask Claude'):'')+B_('secs','Sections')+B_('setup','Planner settings')}
 if(s.k=='late')h='<h4>Running late</h4><p>Moves the rest of today back. Fixed and locked things stay.</p>'+[10,15,30,45,60].map(m=>B_('lateby',m+' minutes','',`data-v=${m}`)).join('');
 if(s.k=='chk'){h=check();if(!h){S.sh=null;return''}h=`<div class=p-ck>${h}</div>`}
 return`<div class="p-bd fc" data-pa=close></div><div class="p-sh fc${s.k=='chk'?' chk':''}" role=dialog aria-label="Planner"><div class=p-sb>${h}</div><div class="p-sf">${B_('close','Close')}</div></div>`}

// while a form covers the right of the iPad, the day or the thing being edited moves out from under it
function clear_(){const e=R.main;if(!e||!R.sc)return;const on=B.classList.contains('pf-on')&&(R.k=='land'||R.k=='port'),f=$('#pf');let n=0;if(on&&f){const m=e.getBoundingClientRect().left-(e._x||0),l=innerWidth-Math.max(380,Math.min(459,innerWidth*.46)),q=S.sel&&R.sc.querySelector('.sel'),c=(S.v=='day'?cols[0]&&cols[0].e:q&&q.closest('.p-col'))||null;if(c){const b=c.getBoundingClientRect();n=Math.min(0,Math.round(Math.max(l-14-(b.right-(e._x||0)),20-(b.left-(e._x||0)))));const w=Math.min(0,Math.round(R.root.getBoundingClientRect().left-m));n=S.v=='day'?w:n&&Math.min(n,w)}}
 if(n==(e._x||0))return;e._x=n;e.style.transform=n?`translateX(${n}px)`:'';R.root.classList.toggle('p-asd',!!n)}

// --- the hours ---
const y=m=>g.ts+(Math.max(g.lo,Math.min(g.hi,m))-g.lo)*g.k,at=(py,s)=>{const m=(py-g.ts)/g.k+g.lo;return Math.round(m/s)*s};
function scale(ds,hgt){let lo=1e4,hi=0;ds.forEach((d,j)=>{ // a late evening on another day doesn't squeeze this one
 const l0=lo,h0=hi,a=its(d),s=a.filter(i=>i.k=='sleep'),w=s.filter(i=>i.a<=0||i.b<=1080&&i.a<240).map(i=>i.b),e=s.filter(i=>i.a>=600).map(i=>i.a);lo=Math.min(lo,w.length?Math.max(...w):420);hi=Math.max(hi,e.length?Math.min(...e):1380);
  a.forEach(i=>{if(i.k!='sleep'&&!i.all&&i.a>=0&&(real(i)||i.k=='go')){lo=Math.min(lo,Math.max(0,i.a));hi=Math.max(hi,i.b)}});if(j&&S.v=='day'){lo=Math.max(lo,l0-60);hi=Math.min(hi,h0+60)}});
 lo=Math.floor(lo/30)*30;hi=Math.min(2160,Math.ceil(hi/30)*30);if(hi-lo<240)hi=lo+240;const ph=R.k=='ph'||R.k=='pl',ts=ph?S.v=='day'?30:20:hgt<460?15:18,fit=(hgt-2*ts-1)/(hi-lo),k=Math.max(fit,ph?(S.v=='day'?R.k=='pl'?64:72:26)/60:(hgt-2*ts)/1140); // the iPad never scrolls, unless the day is longer than 19 hours
 return{lo,hi,k,ts,h:Math.max(hgt,Math.round((hi-lo)*k+2*ts))}}
// places a day's things in a column w px wide: overlapping ones share the width, things inside class or a shift sit on top of it
function lay(d,mode,w){const mh=mode=='mini'?3:R.k=='land'||R.k=='port'?4:mode=='week'?w<80?6:14:24,o=[],a=its(d).filter(i=>!i.all&&(i.b>g.lo&&i.a<g.hi||i.k=='sleep'&&i.b>=g.lo&&i.a<=g.hi));
 const add_=(i,x,ww)=>{const y0=y(i.a),e={i,x,w:ww,y:y0,h:Math.max(1,y(i.b)-y0)};o.push(e);return e},rl=a.filter(real),bg=a.filter(i=>i.k=='sec'&&i.busy).concat(rl.filter(i=>(o=>o.length&&o.every(q=>q.b<=i.b&&(q.a-i.a)*g.k>=16&&i.b-i.a>=(q.b-q.a)*2.5))(rl.filter(q=>q!=i&&q.a<i.b&&q.b>i.a))));
 bg.forEach(i=>add_(i,0,1));a.filter(i=>!REAL[i.k]&&!(i.k=='sec')).forEach(i=>add_(i,0,1));
 const r=rl.filter(i=>!bg.includes(i)).map(i=>{const e=add_(i,0,1);e.v=Math.max(e.h,mh);return e}).sort((p,q)=>p.y-q.y||q.v-p.v);let c=[],end=-1;
 const flush=()=>{const col=[];c.forEach(e=>{let k=col.findIndex(z=>z<=e.y+3);if(k<0){k=col.length;col.push(0)}col[k]=e.y+e.v;e.c=k});c.forEach(e=>{const inn=mode!='mini'&&bg.some(b=>b.a<e.i.b&&b.b>e.i.a)?.34:0;e.x=inn+(1-inn)*e.c/col.length;e.w=(1-inn)/col.length;e.h=e.v})};
 r.forEach(e=>{if(c.length&&e.y>=end-3){flush();c=[]}if(!c.length)end=0;c.push(e);end=Math.max(end,e.y+e.v)});flush();
 r.forEach((e,k)=>{for(let j=k+1;j<r.length;j++){const q=r[j];if(q.y>e.y&&q.y<e.y+e.h&&q.x<e.x+e.w-.01&&q.x+q.w>e.x+.01){e.h=Math.max(4,q.y-e.y);break}}});
 if(mode!='mini'&&(R.k=='land'||R.k=='port'))r.forEach(e=>{if(e.h<11||e.h>=14.5)return;let n=g.h;r.concat(o.filter(q=>q.i.k=='sleep')).forEach(q=>{if(q.y>e.y&&q.x<e.x+e.w-.01&&q.x+q.w>e.x+.01)n=Math.min(n,q.y)});e.h=Math.max(e.h,Math.min(14.5,n-e.y))}); // room for a name where there is space below
 return o}
function column(d,mode,w){const L=lay(d,mode,w),t=today(),n=Plan.now(),cu=d==t?current().cur:null,mini=mode=='mini',full=mode=='day',ph=R.k=='ph'||R.k=='pl',base=ph?16:Math.max(14,Math.min(17,R.u*.74)),mn=ph?11.5:14,px=v=>v.toFixed(1)+'px';let h='';
 const lane=full?ph?20:24:0,W=w-lane;
 its(d).filter(i=>i.k=='sec'&&!i.busy&&i.b>g.lo&&i.a<g.hi).forEach(i=>{const a=y(i.a),z=y(i.b);if(full)h+=`<div class="p-la${cls(i.sec)}" style="top:${px(a)};height:${px(z-a)}"><i class=p-br></i>${z-a>(i.t||'').length*(ph?7:8.5)+8?`<span>${esc(i.t)}</span>`:''}</div>`});
 if(full)(Plan.free(d)||[]).forEach(([a,b])=>{if(d==t)a=Math.max(a,Math.ceil(n/5)*5);if(d<t||b-a<30||y(b)-y(a)<15)return;const top=y(a),z=y(b);h+=`<div class=p-fr style="top:${px(top)};height:${px(z-top)};left:${lane}px"><span>${du(b-a)} free</span></div>`;L.push({i:{k:'free',a,b,id:''},x:0,w:1,y:top,h:z-top})});
 L.forEach(e=>{const i=e.i,left=lane+e.x*W,ww=e.w*W,k=i.k,q=!REAL[k]&&k!='sec',nm=esc(i.t||'');e.px=left;e.pw=ww;if(k=='free')return;
  if(k=='sleep'){const top=i.a<=g.lo?0:e.y,bot=i.b>=g.hi?g.h:y(i.b);h+=`<div class="p-z${top?' e':''}" style="top:${px(top)};height:${px(bot-top)}">${mini||bot-top<13?'':`<span style="top:0;height:${g.ts}px;line-height:${g.ts}px">${mode=='week'?ft(top?i.a:i.b):top?`Sleep ${ft(i.a,1)}, ${ds(Math.round(i.b-i.a))}`:`Sleep until ${ft(i.b,1)}`}</span>`}</div>`;e.y=top;e.h=bot-top;return}
  const bx=`top:${px(e.y)};height:${px(q?e.h:Math.max(3,e.h-(mini?1:2)))};left:${px(left)};width:${px(ww-(e.x+e.w<.99?3:0))}`;
  if(q){if(mini||mode=='week'&&k!='go'||k=='gap'&&e.h<14)return;const f=e.h>=13.5?14:ph?e.h*.95:0;h+=`<div class="p-q p-q-${k}"${k=='fun'?` role=button tabindex=0 data-i="${esc(i.id)}" data-day=${d}`:''} style="${bx};font-size:${px(f)};line-height:${px(e.h)}">${full&&f>=11.5?`<span>${k=='brk'?'Break':k=='fun'?'Kept free':nm}${k=='go'||k=='fun'?' '+du(i.b-i.a):''}</span>`:''}</div>`;return}
  const st=e.h-2,done=over(i),on=cu&&cu.id==i.id&&cu.a==i.a,wk=mode=='week',slim=wk&&ww<80,ff=slim?ph?11:14:Math.max(mn,Math.min(wk?ph?13:Math.max(14,Math.min(16,R.u*.68)):base,st*.95)),tw=ww-20,two=st>=ff*(slim?2.5:2.45)&&(!wk||slim||Math.max(...(i.t||'').split(' ').map(x=>x.length))*ff*.56<ww-13),lk=i.lock&&!done?LOCK:'',need=(i.t||'').length*ff*.55+(lk?20:0),
   ov=/^Overlaps/.test(i.clash||'')&&!done,why=i.clash&&!ov&&!done?', '+esc(i.clash[0].toLowerCase()+i.clash.slice(1)):'',low=!ph&&e.h<13.8,bareb=low||slim&&(!two||k=='meal'||ww<42); // slim: a week on a phone, where only tall blocks have room for a name
  const c=`p-i p-k-${k}${cls(i.sec)}${on?' on':''}${done?' off':''}${d<t||d==t&&i.b<=n?' past':''}${ov?' cl':''}${two?' two':''}${S.sel==i.id?' sel':''}${wk?' wk':''}${slim?' sl':''}`;
  if(mini){h+=`<div class="${c}" style="${bx}"><i class=p-br></i></div>`;return}
  const sm=Math.max(mn,ff*.82)*.55,full_=tw>sm*11,lead=full&&!two&&!done&&tw<need+sm*6&&ww<W*.99?ft(i.a)+' ':''; // too narrow for both: the start stays, the end goes first
  const sub=lead||!full?wk&&why&&st>=ff*5?why.slice(2):'':i.st=='skip'?'Missed':done&&!two?'':two?(full_?rng(i.a,i.b):ft(i.a))+(tw>220&&i.of>1?`, block ${i.n} of ${i.of}`:'')+(ov&&tw>220?', '+esc(i.clash[0].toLowerCase()+i.clash.slice(1)):why):tw>need+sm*(12+why.length)?rng(i.a,i.b)+why:tw>need+sm*12?rng(i.a,i.b):ft(i.a);
  h+=`<div class="${c}" style="${bx};font-size:${px(ff)}${wk&&two?`;--l:${Math.max(1,Math.floor((st-4)/(ff*1.12))-(sub?2:0))}`:''}" role=button tabindex=0 data-i="${esc(i.id)}" data-day=${d} aria-label="${nm}, ${rng(i.a,i.b)}${i.st=='done'?', done':i.st=='skip'?', missed':''}${i.lock?', locked':''}${i.clash?', '+esc(i.clash):''}"><i class=p-br></i><div class=p-tx>${bareb?!low&&ov&&ww>=(ph?32:38)&&st>=11?`<b>${ft(i.a)}</b>`:'':`<b>${lead}${nm}${lk}</b>${sub?`<span>${sub}</span>`:''}`}</div></div>`});
 return{h,L}}
function head_(d,mode){const all=its(d).filter(i=>i.all&&i.k!='sec'),t=today();if(mode=='day')return R.nv?nav():'';
 return`<button class="fc p-dh${d==t?' now':''}${mode=='mini'&&all.length?' al':''}" data-pa=day1 data-v=${d}><small>${nice(d,{weekday:'short'})}</small><b>${+d.slice(8)}</b></button>`}
const allday=(d,mode)=>{const a=its(d).filter(i=>i.all&&i.k!='sec');return mode=='mini'?a.length?'<i></i>':'':a.length?`<button class=fc data-pa=open data-id="${esc(a[0].id)}" data-day=${d}>${a.map(i=>esc(i.t)).join(', ')}</button>`:''};

// --- month ---
function month(){const d=day(),t=today(),f=d.slice(0,8)+'01',s=Plan.add(f,-Plan.wd(f)),dim=new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7),0)).getUTCDate(),wks=Math.ceil((Plan.wd(f)+dim)/7),ph=R.k=='ph'||R.k=='pl',n=rows||0;
 return`<div class=p-mw>${Array.from({length:7},(_,i)=>`<small>${nice(Plan.add(s,i),{weekday:'short'})}</small>`).join('')}</div><div class="p-mg${ph?' ph':''}" style="grid-template-rows:repeat(${wks},minmax(0,1fr))">${Array.from({length:wks*7},(_,i)=>{const x=Plan.add(s,i),a=its(x).filter(q=>(real(q)||q.all)&&q.k!='meal'&&(q.all||q.a>=0)&&q.st!='skip');let h='';
  if(ph||n<1){const m=new Map();a.forEach(q=>m.set(q.sec||'',(m.get(q.sec||'')||0)+(q.all?60:q.b-q.a)));h=[...m].slice(0,3).map(([k,v])=>`<i class="p-mb${cls(k)}" style="width:${Math.max(14,Math.min(100,v/3)).toFixed(0)}%"></i>`).join('')}
  else{const u=[];a.forEach(q=>{if(!u.some(z=>z.t==q.t))u.push(q)});const k=u.length>n?n-1:n;h=u.slice(0,k).map(q=>`<span class="${cls(q.sec).trim()}"><i class=p-br></i>${esc(q.t)}</span>`).join('')+(u.length>k?`<span class=mo>${k?'+':''}${u.length-k}${k?' more':' things'}</span>`:'')}
  return`<button class="fc${x.slice(0,7)==d.slice(0,7)?'':' out'}${x==d?' on':''}${x==t?' now':''}" data-pa=mday data-v=${x} aria-label="${nice(x,{weekday:'long',...MD})}, ${a.length?n_(a.length,'thing'):'nothing'} planned" aria-pressed=${x==d}><b>${+x.slice(8)}</b>${h}</button>`}).join('')}</div>${ph?`<div class=p-ml>${daySide()}${B_('day1','Open day','',`data-v=${d}`)}</div>`:''}`}

// --- screen ---
const hello=()=>`<div class=p-0><b class=p-h0>Plan your days</b><p>Say what you need to do. The planner finds the time.</p><div class=p-3><div><small>1</small><b>Your hours</b><p>Sleep, meals, school and work. This takes about a minute.</p></div><div><small>2</small><b>Your tasks</b><p>“Study chemistry 5 hours by Friday” becomes short blocks.</p></div><div><small>3</small><b>Your week</b><p>Breaks and time between things are already in it.</p></div></div><div class=p-bt>${B_('setup','Set it up','go')+B_('add','Just add something')}</div></div>`;
const size=()=>{const w=host.clientWidth,h=host.clientHeight;return!w||!h?'':w<600&&h>w?'ph':h<400?'pl':w>h?'land':'port'};
const put=(k,h)=>{const e=R[k];if(!e||e._h===h)return 0;e._h=h;e.innerHTML=h;return 1};
function frame(k){const ph=k=='ph',day_=S.v=='day'||S.v=='week';R={k,sig:k+S.v};
 host.innerHTML=`<div class="p-r p-${k} p-v-${S.v}">${ph||k=='port'?'<div class=p-top></div>':'<div class=p-side></div>'}${ph||k=='port'?'<div class="p-strip fc"></div>':''}${ph?'<div class=p-bar></div>':''}<div class="p-main">${S.v=='tasks'||k=='port'||S.v=='day'&&k!='pl'?'':'<div class="p-hn fc"></div>'}${day_?`<div class="p-hd fc"></div><div class="p-ad fc"></div><div class="p-sc fc"><div class=p-gr><div class=p-ax></div><div class=p-cs></div><div class=p-ov></div></div></div>`:S.v=='tasks'?'<div class="p-own"></div>':'<div class="p-mo fc"></div>'}</div>${k=='port'?'<div class=p-side></div>':''}<div class=p-shw></div></div>`;
 const q=s=>host.querySelector(s);R.root=host.firstElementChild;['top','side','strip','bar','main','hn','hd','ad','sc','gr','ax','cs','ov','own','mo','shw'].forEach(n=>R[n]=q('.p-'+n));R.u=parseFloat(getComputedStyle(host).fontSize)||18;R.w=host.clientWidth;R.h=host.clientHeight;cols=[];S.scr=null;
 R.root.addEventListener('click',keep);if(R.sc)R.sc.addEventListener('scroll',()=>{S.scr=R.sc.scrollTop},{passive:true})}
const keep=e=>{if(!B.classList.contains('edit'))e.stopPropagation()}; // while editing, a tap picks the tile's size like on any other tile
const wait=()=>p||B.classList.contains('edit');
// (focus.js keeps every tap inside .fc for itself, so the phone tab can't have that class: pform.js listens in the Tasks list)
function draw(){raf=0;const was=host;host=live();if(phone)phone.classList.remove('fc');document.querySelectorAll('.T-plan .p-m').forEach(small);
 if(!host||document.hidden||!P_()||!host.clientWidth)return;if(wait()){dirty=1;return}dirty=0;
 if(!Plan.data.set.on&&!(Plan.data.tasks||[]).length&&!(Plan.data.evs||[]).length){if(R.sig!='hello'||was!=host||!host.firstChild||!host.firstChild.classList.contains('p-0')){R={k:size(),sig:'hello'};host.innerHTML=hello();host.firstChild.addEventListener('click',keep)}return}
 const k=size();if(!k)return;if(R.sig!=k+S.v||was!=host||!host.contains(R.root)||Math.abs(R.w-host.clientWidth)>1||Math.abs(R.h-host.clientHeight)>1)frame(k);R.root.classList.toggle('p-plain',Plan.data.set.color===0);
 cache.delete(today());const ph=k=='ph',pl=k=='pl',mo=S.v=='month',d=day();
 if(ph){put('top',seg()+B_('more','More','p-mr'));put('bar',mo||S.v=='tasks'?'':d==today()?nowH(1):`<div class="p-now p-sum"><b class=p-h>${nice(d,{weekday:'long',...MD})}</b><p>${mins(d)?du(mins(d))+' planned, ':'Nothing planned, '}${du(freeSum(d))} free</p><div class=p-bt>${B_('today','Today')}</div></div>`);R.bar.style.display=mo||S.v=='tasks'||S.v=='week'?'none':'';{const n=S.v=='day'?notice():'';if(R.bar._n!=n){R.bar._n=n;let e=R.main.querySelector('.p-nt');if(!n)e&&e.remove();else{if(!e){e=document.createElement('div');e.className='p-nt';R.main.prepend(e)}e.innerHTML=n}}}}
 if(k=='port')put('top',(S.v=='tasks'?'<span></span>':nav())+seg());
 if(R.strip){R.strip.style.display=S.v=='day'?'':'none';if(S.v=='day')put('strip',strip())}
 if(R.side){const n=notice(),c=pl?seg()+nowH(n?2:1)+n+B_('more','More','p-mr'):(k=='land'?seg():'')+(mo?daySide()+B_('day1','Open day','p-od',`data-v=${d}`)+n:k=='port'&&S.v=='week'?nowH()+(n||nextH(3)):nowH()+n+nextH()+legend())+btns();if(put('side',c))room()}
 put('hn',nav());{const h=sheet();if(put('shw',h)&&h)T.hidden=true}
 if(R.own){if(!R.own._d||R.own._r!=mark){R.own._d=1;R.own._r=mark;if(!(window.PForm&&PForm.busy&&PForm.busy()))F_('tasks',R.own)}}
 if(R.mo){if(!ph&&!pl){const wk=Math.ceil((Plan.wd(d.slice(0,8)+'01')+new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7),0)).getUTCDate())/7);rows=Math.max(0,Math.floor(((R.mo.clientHeight-24)/wk-R.u*1.35-6)/(Math.max(18,R.u*.74)+2)))}put('mo',month())}
 if(R.sc)hours(k,d);fitNav();clear_()}
function hours(k,d){const wk=S.v=='week',m=k=='land'&&!wk,ds=wk?Array.from({length:7},(_,i)=>Plan.add(d,i)):m?Array.from({length:8},(_,i)=>Plan.add(d,i)):[d],md=i=>wk?'week':i?'mini':'day';R.nv=m;
 const any=ds.some(x=>its(x).some(i=>i.all&&i.k!='sec'));R.ad.style.display=any?'':'none';
 if(cols.length!=ds.length){R.cs.innerHTML=R.hd.innerHTML=R.ad.innerHTML='';R.hd.style.display=ds.length>1?'':'none';cols=ds.map((_,i)=>{const e=document.createElement('div'),h=document.createElement('div'),a=document.createElement('div');e.className=h.className=a.className='p-col p-m-'+md(i);R.cs.append(e);R.hd.append(h);R.ad.append(a);return{e,h,a}})}
 ds.forEach((x,i)=>{const c=cols[i],h=head_(x,md(i))+(wk?`<em>${half(freeSum(x))}${k=='land'?' free':''}</em>`:''),a=allday(x,md(i));if(c.hh!=h)c.h.innerHTML=c.hh=h;if(c.ah!=a)c.a.innerHTML=c.ah=a});
 g=scale(ds,R.sc.clientHeight);R.gr.style.height=g.h+'px';let ax='',ln='';const every=g.k*60<22?2:1,n=Plan.now(),nowIn=ds.includes(today())&&n>=g.lo&&n<=g.hi,ny=nowIn?y(n):-99;
 for(let q=Math.ceil(g.lo/60);q*60<=g.hi;q++){const yy=y(q*60);ln+=`<u style="top:${yy.toFixed(1)}px"></u>`;if((q%every)||Math.abs(yy-ny)<(k=='ph'?17:13))continue;const H=q%24;ax+=`<span style="top:${yy.toFixed(1)}px">${C.set.h24?pad(H):H%12||12}${!C.set.h24&&(H%12==0||q==Math.ceil(g.lo/60))?`<small>${H<12?'AM':'PM'}</small>`:''}</span>`}
 put('ax',ax+ln);cols.forEach((c,i)=>{c.x=c.e.offsetLeft+R.cs.offsetLeft;c.w=c.e.offsetWidth;c.d=ds[i];c.m=md(i);const r=column(ds[i],c.m,c.w);c.L=r.L;if(c.b!=r.h)c.e.innerHTML=c.b=r.h});
 let ov=nowIn?`<b class=p-tn style="top:${ny.toFixed(1)}px">${ft(n)}</b>`:'';if(nowIn){const c=cols[ds.indexOf(today())];const e=c.L.find(e=>real(e.i)&&ny>e.y&&ny<e.y+e.h),x0=c.x-(wk?0:4);ov+=`<i class=p-nl style="top:${ny.toFixed(1)}px;left:${x0}px;width:${(e?wk?4:c.x+e.px-x0-2:c.w+c.x-x0).toFixed(1)}px"></i>`}
 const s=S.sel&&cols.map(c=>c.L.find(e=>e.i.id==S.sel&&e.i.k!='cal'&&c.m!='mini')&&[c,c.L.find(e=>e.i.id==S.sel)]).find(Boolean);if(s&&!over(s[1].i)&&(s[1].i.k=='task'||s[1].i.k=='ev')){const[c,e]=s;ov+=`<div class=p-hs style="top:${e.y.toFixed(1)}px;height:${(e.h-2).toFixed(1)}px;left:${(c.x+e.px).toFixed(1)}px;width:${e.pw.toFixed(1)}px;--hi:${Math.max(6,Math.min(16,e.h/3)).toFixed(1)}px"><i class="p-hdl fc" data-h=a></i><i class="p-hdl fc" data-h=b></i></div>`}
 put('ov',ov);
 if(S.scr==null){const f=its(d).find(real);S.scr=nowIn?ny-R.sc.clientHeight*.33:f?y(f.a)-60:0}if(Math.abs(R.sc.scrollTop-S.scr)>1){R.sc.scrollTop=S.scr;S.scr=R.sc.scrollTop}}
const half=m=>{const h=Math.round(m/30)/2;return(h%1?(h>1?Math.floor(h):'')+'½':h)+' h'};
// the side column never scrolls: when it is full, the least important rows go first
function room(){const s=R.side,o=[...s.querySelectorAll('[data-opt]')].reverse();o.forEach(e=>e.style.display='');s.classList.remove('tight');const f=()=>s.scrollHeight<=s.clientHeight+1;if(f())return;const l=o.filter(e=>e.dataset.opt==9);l.forEach(e=>e.style.display='none');for(const e of o){if(f())return;e.style.display='none'}if(!f())s.classList.add('tight')}
// tiles in sizes S, M and L: what is on now and what comes next; a tap opens the planner
function small(e){if(!P_())return;let h;if(!Plan.data.set.on)h='<b class=p-h>Plan your days</b><p>Tap to set it up</p>';else{const{n,cur:c,next}=current();h=`<b class=p-h>${c?esc(c.t):'Free time'}</b><p>${c?'until '+ft(c.b,1):next[0]?'until '+ft(next[0].a,1):'for the rest of the day'}</p><div class=p-ms>${next.slice(0,8).map(i=>`<div class="p-ro${cls(i.sec)}"><span>${ft(i.a)}</span><i class=p-br></i><b>${esc(i.t)}</b></div>`).join('')}</div>`}
 if(e._h!=h){e._h=h;e.innerHTML=h}const q=e.querySelector('.p-ms');if(q)[...q.children].forEach(r=>{r.style.visibility='';if(r.offsetTop+r.offsetHeight>q.clientHeight+1)r.style.visibility='hidden'})}
function live(){const z=Z.hidden?null:Z.querySelector('.T-plan .p-b');if(z||!Z.hidden)return z;if(phone)return phone.isConnected?phone:null;const s=PG.children[idx()];return s?s.querySelector('.T-plan .p-b'):null}
const soon=()=>{if(!raf)raf=requestAnimationFrame(draw)};
const fresh=()=>{cache.clear();shorts=null;mark=String(Math.random());soon()};

// --- actions ---
const go=(d,dir)=>{const o=day();S.d=d==today()?'':d;S.sel='';if(dir==null)dir=d>o?1:d<o?-1:0;draw();const e=R.cs||R.mo;if(e&&dir&&!calm()&&e.animate)e.animate([{opacity:.2,transform:`translateX(${dir*22}px)`},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.22,1,.36,1)'})};
const step=n=>{const d=day();if(S.v=='month'){const m=new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1+n,1)).toISOString().slice(0,10);go(m.slice(0,7)==today().slice(0,7)?today():m,n)}else go(Plan.add(d,n*(S.v=='week'?7:1)),n)};
const find=(d,id)=>its(d).find(i=>i.id==id)||null,close=()=>{S.sh=null;S.part='';draw()};
const tap=(i,d)=>{if(!i)return;S.sel=i.id;draw();F_('edit',{...i,day:i.day||d||day()})};
const said=(t,u)=>toast(t,u==null?1:u);
const after=t=>{shorts=null;said(t+(short().length?'. Not all of it fits, see the note':''))};
const A={
 v:o=>{S.v=o.v;S.sh=null;S.sel='';draw();const e=R.main;if(e&&!calm()&&e.animate)e.animate([{opacity:0},{opacity:1}],{duration:180})},
 go:o=>go(o.v),day1:o=>{S.v='day';go(o.v)},mday:o=>go(o.v,0),step:o=>step(+o.v),today:()=>go(today()),
 add:()=>api.add(),more:()=>{S.sh={k:'more'};draw()},late:()=>{S.sh={k:'late'};draw()},close,
 open:o=>tap(find(o.day,o.id),o.day),setup:()=>{S.sh=null;draw();F_('setup')},secs:()=>{close();F_('secs')},ask:()=>{close();F_('ask')},
 did:o=>{Plan.blk.done(o.id);said('Done')},start:o=>{Plan.blk.start(o.id);said('Started')},
 undo:()=>{const l=Plan.undo();close();toast(l?'Undone: '+l:'Nothing to undo')},redo:()=>{const l=Plan.redo();close();toast(l?'Redone: '+l:'Nothing to redo')},
 mdone:o=>{Plan.blk.done(o.id);said('Marked as done')},mskip:o=>{Plan.blk.skip(o.id);after('Its time is back in your plan')},chk:()=>{S.sh={k:'chk'};draw()},mall:()=>{Plan.catchUp();after('The missed time is back in your plan')},
 mpart:o=>{const b=missed().find(b=>b.id==o.id);S.part=o.id;S.pm=b?b.b-b.a:50;S.pn=Math.max(5,Math.round(S.pm/10)*5);draw()},pm:o=>{S.pn=Math.max(5,Math.min(S.pm-5,S.pn+ +o.v));draw()},psave:o=>{S.part='';Plan.blk.part(o.id,S.pn);after('The rest is back in your plan')},
 hush:o=>{S.hush[o.k]=1;draw()},
 fix:()=>F_('short'),replan:()=>{close();F_('replan','Replan',{fresh:1})},
 lateby:o=>{S.sh=null;const r=Plan.late(+o.v),n=r&&(r.moves||[]).length;fresh();n?said(`Moved ${n_(n,'block')} back`):toast('Nothing else today can move.')}};

// --- the note at the bottom, with Undo ---
const T=document.createElement('div');T.id='p-o';T.hidden=true;T.setAttribute('role','status');B.append(T);let tt;
// it sits at the foot of the hours, where there are no buttons, and goes away when a sheet opens
function seat(){const q=T.style;q.left=q.right=q.bottom=q.maxWidth='';if(!host||!R.main||!R.main.isConnected||B.classList.contains('pf-on'))return;const so=B.classList.contains('solo');const r=R.main.getBoundingClientRect();if(!r.width||r.right<0||r.left>innerWidth)return;q.left=r.left+'px';q.right=innerWidth-r.right+'px';if(!so||innerWidth>innerHeight)q.bottom=Math.max(so?12:0,innerHeight-r.bottom)+8+'px';q.maxWidth=r.width+'px'}
function toast(t,u){T.innerHTML='<span></span>'+(u?'<button>Undo</button>':'');T.firstChild.textContent=t;if(u)T.lastChild.onclick=()=>{T.hidden=true;typeof u=='function'?u():Plan.undo();fresh()};T.hidden=false;seat();[60,300,600].forEach(n=>setTimeout(seat,n));clearTimeout(tt);tt=setTimeout(()=>T.hidden=true,u?8e3:5e3)}

// --- fingers and mouse on the hours ---
// p: the gesture. m: wait (could be a tap, a scroll, a hold), swipe, drag, new, size
const pt=(cx,cy)=>{const r=R.gr.getBoundingClientRect(),z=r.width?R.gr.offsetWidth/r.width:1;return[(cx-r.left)*z,(cy-r.top)*z]}; // a pressed page is drawn a little smaller
const colAt=x=>cols.find(c=>x>=c.x&&x<c.x+c.w)||(x<(cols[0]||{}).x?cols[0]:cols[cols.length-1]);
function hit(cx,cy){const[x,yy]=pt(cx,cy),c=colAt(x);if(!c)return null;const slop=R.k=='ph'||R.k=='pl'?22:18,l=x-c.x,a=c.L.filter(e=>l>=e.px-6&&l<=e.px+e.pw+6),ins=e=>yy>=e.y&&yy<=e.y+e.h,fun=a.find(e=>e.i.k=='fun'&&ins(e));
 let e=a.filter(e=>real(e.i)&&ins(e)).pop()||!fun&&(a.filter(e=>real(e.i)&&e.h<slop*2).map(e=>[Math.abs(yy-(e.y+e.h/2)),e]).filter(q=>q[0]<=Math.max(slop,q[1].h/2)).sort((p,q)=>p[0]-q[0])[0]||[])[1];
 return{c,x,y:yy,e:e||null,any:e||a.filter(e=>e.i.k!='free'&&e.i.k!='gap'&&e.i.k!='brk'&&ins(e)).pop()||a.find(e=>e.i.k=='free'&&ins(e))||null}}
const canMove=i=>i&&(i.k=='task'||i.k=='meal'||i.k=='ev')&&!over(i),snap=()=>g.k*60>=60?5:15;
const clearP=()=>{if(!p)return;clearTimeout(p.t);if(p.raf)cancelAnimationFrame(p.raf);if(p.gh)p.gh.remove();if(p.lb)p.lb.remove();if(p.src)p.src.classList.remove('up');R.root&&R.root.classList.remove('drag');p=null};
const cancel=()=>{if(!p)return;const x=p.m;clearP();if(dirty||x!='wait')soon()};
function lift(m){const h=p.h;T.hidden=true;p.m=m;S.sel='';R.root.classList.add('drag');p.gh=document.createElement('div');p.lb=document.createElement('div');p.lb.className='p-lb';
 if(m=='new'){p.col=h.c;p.a=p.a0=at(h.y,snap());p.a=p.a0=Math.min(p.a0-(at(h.y,snap())>at(h.y,1)?snap():0),g.hi-30);p.b=p.a+(g.k*60>=60?30:60);p.gh.className='p-i p-new on';p.gh.innerHTML='<div class=p-tx><b>New</b></div>'}
 else{const i=p.i=h.e.i;p.col=h.c;p.a=i.a;p.b=i.b;p.dy=h.y-h.e.y;p.src=h.c.e.querySelector(`[data-i="${i.id.replace(/["\\]/g,'\\$&')}"]`);if(p.src)p.src.classList.add('up');p.gh.className='p-i p-gho'+cls(i.sec);p.gh.innerHTML=`<i class=p-br></i><div class=p-tx><b>${esc(i.t)}</b></div>`}
 R.gr.append(p.gh,p.lb);place();if(navigator.vibrate&&!calm())try{navigator.vibrate(10)}catch{}}
function place(){const c=p.col,e=p.h.e,mini=c.m=='mini',lane=c.m=='day'?20:0,top=y(p.a),ht=Math.max(12,y(p.b)-top-2),s=p.gh.style;s.top=top+'px';s.height=ht+'px';s.left=c.x+(mini?-6:lane)+'px';s.width=c.w-lane+(mini?12:0)+'px';s.fontSize=Math.max(11,Math.min(R.u*.82,17,ht*.88))+'px';
 const i=p.i,w=i&&Plan.check?Plan.check(c.d,p.a,p.b,{sec:i.sec,id:i.id,tid:i.tid})||[]:[],k=c.d+p.a+'-'+p.b;if(p.k!=k){p.k=k;p.w=w;p.lb.innerHTML=`<b>${c.d==day()&&S.v=='day'?'':nice(c.d,{weekday:'short'})+' '}${rng(p.a,p.b)}</b>${w.length?`<span>${esc(w[0])}</span>`:''}`}
 const lh=p.lb.offsetHeight,lw=p.lb.offsetWidth,st=R.sc.scrollTop,up=top-lh-(p.touch?18:6);p.lb.style.top=(up<st+2?Math.min(st+R.sc.clientHeight-lh-2,top+ht+(p.touch?26:8)):up)+'px';p.lb.style.left=Math.max(0,Math.min(R.gr.clientWidth-lw,c.x+lane))+'px'}
function moveTo(cx,cy){p.cx=cx;p.cy=cy;const[x,yy]=pt(cx,cy),s=snap(),i=p.i;
 if(p.m=='drag'){const c=colAt(x),len=p.i.b-p.i.a,fixed=i.k=='meal';if(!fixed)p.col=c;let a=at(yy-p.dy,s);a=Math.max(g.lo,Math.min(a,g.hi-Math.min(len,60)));if(Math.abs(yy-p.dy-y(i.a))<3&&p.col==p.h.c)a=i.a;p.a=a;p.b=a+len}
 else if(p.m=='size'){const m=at(yy,s);if(p.edge=='b')p.b=Math.min(g.hi,Math.max(p.a+s,m));else p.a=Math.max(g.lo,Math.min(p.b-s,m))}
 else if(p.m=='new'){const m=at(yy,s);p.a=Math.max(g.lo,Math.min(p.a0,m));p.b=Math.min(g.hi,Math.max(p.a0+(g.k*60>=60?30:60),m))}
 place();if(!p.raf)auto()}
// near the top or bottom edge the hours move along
function auto(t){p.raf=0;const f=t&&p.at?Math.min(50,t-p.at):16;p.at=t||0;const r=R.sc.getBoundingClientRect(),z=Math.min(48,r.height*.18),m=p.cy-p.y,d=p.cy<r.top+z&&m<-8?p.cy-r.top-z:p.cy>r.bottom-z&&m>8?p.cy-r.bottom+z:0;if(!d)return p.at=0;const o=R.sc.scrollTop,w=(p.ac||0)+Math.max(-1,Math.min(1,d/40))*.3*f,k=Math.trunc(w);p.ac=w-k;R.sc.scrollTop+=k;if(R.sc.scrollTop!=o)moveTo(p.cx,p.cy);p.raf=requestAnimationFrame(t=>p&&auto(t))}
function drop(){const q=p,{m,i,a,b}=q,d=q.col.d,w=(q.w||[])[0],from=q.h.c.d;clearP();if(m=='new'){soon();return F_('add',{day:d,a,b})}
 if(a==i.a&&b==i.b&&d==from){S.sel=i.id;return soon()}
 let ok=1;try{if(i.k=='task')ok=Plan.blk.move(i.id,d,a,b);else if(i.k=='meal')ok=Plan.meal.move(i.id,d,a);else ok=Plan.ev.move(i.id,i.day||from,{day:d,a,b})}catch(x){ok=false}
 S.sel=i.id;fresh();toast(ok===false?'That could not be moved. Try another time.':`${m=='size'?'Now '+rng(a,b):'Moved to '+(d==from?'':d==Plan.add(today(),1)?'tomorrow ':nice(d,{weekday:'long'})+' ')+ft(a,1)}${w?'. '+w.replace(/\.$/,''):i.k=='task'?'. It stays there when you replan':''}`,ok===false?0:1)}
function down(e,x,yy,touch){if(p){cancel();return 0}const t=e.target;if(!R.root||!R.root.contains(t)||B.classList.contains('edit')||S.sh)return 0;const inG=t.closest('.p-gr'),sw=t.closest('.p-hd,.p-strip,.p-hn,.p-bar,.p-top');
 if(!inG)return sw&&touch&&!t.closest('input')?(p={m:'wait',x,y:yy,touch,zone:t.closest('.p-strip')?'strip':'head'},1):0;
 const h=hit(x,yy);if(!h)return 0;p={m:'wait',x,y:yy,h,touch,zone:'grid',edge0:x<24||x>innerWidth-24};const o=h.any,se=h.c.L.find(e=>e.i.id==S.sel),off=se?Math.max(se.y-h.y,h.y-se.y-se.h):99,hd=off>7&&o&&o.i.id!=S.sel&&real(o.i)&&h.y>=o.y&&h.y<=o.y+o.h?null:t.closest('.p-hdl'); // the handle hangs over the edge: past its dot, a block under the finger wins
 if(hd||!touch&&h.e&&canMove(h.e.i)&&h.e.i.k!='meal'&&h.e.h>=20&&h.y>h.e.y+h.e.h-7){if(hd){const c=cols.find(c=>c.L.some(e=>e.i.id==S.sel));h.e=c.L.find(e=>e.i.id==S.sel);h.c=c}p.sz=hd?hd.dataset.h:'b'}
 if(touch&&!p.sz)p.t=setTimeout(()=>{if(!p||p.m!='wait')return;hold()},350);return 1}
function hold(){const h=p.h;if(h.c.m=='mini')return cancel();if(p.sz){p.edge=p.sz;return lift('size')}if(h.e){if(canMove(h.e.i))return lift('drag');const i=h.e.i;cancel();return toast(i.k=='cal'?'This is from Google Calendar. Change it there.':'This one is finished, so it stays where it was.')}if(h.any&&h.any.i.k=='sleep'||h.y>g.h-g.ts||h.y<g.ts)return cancel();lift('new')}
function move(x,yy,e){if(!p)return;const dx=x-p.x,dy=yy-p.y,l=Math.hypot(dx,dy);
 if(p.m=='wait'){if(p.sz&&l>2){hold();if(p)moveTo(x,yy);e.cancelable&&e.preventDefault();return}
  if(p.touch){if(l<=8)return;if((p.zone!='grid'||R.k=='ph'||R.k=='pl')&&!p.edge0&&Math.abs(dx)>Math.abs(dy)*1.5){clearTimeout(p.t);p.m='swipe'}else return cancel()}
  else{if(l<4||p.zone!='grid')return;hold();if(!p)return}}
 if(p.m=='swipe'){e.cancelable&&e.preventDefault();p.dx=dx;const z=R.cs||R.mo;if(z&&!calm())z.style.transform=`translateX(${dx*.35}px)`;return}
 e.cancelable&&e.preventDefault();moveTo(x,yy)}
let quiet=0,tch=0;
function up(e){if(!p)return;const q=p;if(q.m=='wait')return clearP(),dirty&&soon();quiet=Date.now();if(e&&e.cancelable)e.preventDefault();
 if(q.m=='swipe'){const z=R.cs||R.mo;if(z)z.style.transform='';clearP();if(Math.abs(q.dx)>60){const n=q.dx<0?1:-1;q.zone=='strip'?go(Plan.add(day(),n*7),n):step(n)}else if(dirty)soon();return}
 drop()}
const drop0=()=>{if(p&&p.m=='swipe'){const z=R.cs||R.mo;if(z)z.style.transform=''}cancel()};
function wire(el){if(el._p)return;el._p=1;const f=e=>e.touches[0];
 el.addEventListener('touchstart',e=>{tch=Date.now();if(e.touches.length>1)return drop0();down(e,f(e).clientX,f(e).clientY,1)},{passive:true});
 el.addEventListener('touchmove',e=>{tch=Date.now();if(p&&e.touches.length>1)return drop0();if(p)move(f(e).clientX,f(e).clientY,e)},{passive:false});
 el.addEventListener('touchend',e=>{tch=Date.now();up(e)},{passive:false});el.addEventListener('touchcancel',()=>drop0(),{passive:true});
 el.addEventListener('pointerdown',e=>{if(e.pointerType=='mouse'&&!e.button)down(e,e.clientX,e.clientY,0)});el.addEventListener('contextmenu',e=>{if(e.target.closest('.p-gr'))e.preventDefault()});
 el.addEventListener('keydown',e=>{const b=e.target.closest('[data-i]');if(b&&(e.key=='Enter'||e.key==' ')){e.preventDefault();tap(find(b.dataset.day,b.dataset.i),b.dataset.day)}})}
addEventListener('pointermove',e=>{if(p&&!p.touch&&e.pointerType=='mouse')e.buttons?move(e.clientX,e.clientY,e):drop0()});addEventListener('pointerup',e=>{if(p&&!p.touch)up()});
addEventListener('keydown',e=>{if(e.key!='Escape'||!host)return;if(p||S.sh){e.stopImmediatePropagation();if(p)drop0();if(S.sh)close()}},true);
let pf=0;new MutationObserver(()=>{const on=B.classList.contains('pf-on');if(on&&!pf)T.hidden=true;pf=on;if(host&&!wait())clear_()}).observe(B,{attributes:true,attributeFilter:['class']});addEventListener('blur',drop0);document.addEventListener('visibilitychange',()=>{drop0();if(!document.hidden){cache.clear();soon();arm()}});

// taps. On window, ahead of everything else that listens, but after a tap that only wakes the screen (ambient.js)
addEventListener('DOMContentLoaded',()=>addEventListener('click',e=>{const t=e.target,r=t.closest&&t.closest('.p-b,.g-plan');if(!r||e.defaultPrevented||B.classList.contains('edit')||!P_())return;if(t.closest('.p-own'))return;
 const b=t.closest('[data-pa]'),in_=t.closest('.p-gr');if(!b&&!in_&&!Z.contains(r)&&r!=phone&&!t.closest('.fc'))return; // an empty spot on the page opens it full screen
 e.stopPropagation();if(Date.now()-quiet<400||p&&p.m!='wait')return;const f=document.activeElement;if(f&&/INPUT|TEXTAREA/.test(f.nodeName))f.blur();
 if(b){if(!b.disabled)A[b.dataset.pa]({...b.dataset});return}
 if(!in_){if(S.sel){S.sel='';draw()}return}
 const h=hit(e.clientX,e.clientY);if(!h)return;if(h.c.m=='mini'||h.c.m=='week'&&R.k=='ph'){S.v='day';return go(h.c.d)}
 if(h.any&&h.any.i.k=='free'){S.sel='';draw();const i=h.any.i;return F_('add',{day:h.c.d,a:i.a,b:Math.min(i.b,i.a+60)})}
 if(h.any)return tap(h.any.i,h.c.d);if(S.sel){S.sel='';draw()}},true));

// --- when to draw ---
const ready=()=>{if(P_()&&Plan.on&&!ready.d){ready.d=1;Plan.on(fresh)}};
let clk;const arm=()=>{clearTimeout(clk);if(!document.hidden)clk=setTimeout(()=>{if(B.classList.contains('idle')&&(S.d||S.v!='day'||S.sh)){S.d='';S.v='day';S.sh=null;S.sel=''}if(R.sc&&!tch||Date.now()-tch>12e4)S.scr=null;tick_();arm()},6e4-Date.now()%6e4+60)};
let last='';const tick_=()=>{if(P_()&&last!=today()){last=today();cache.clear();shorts=null}draw()};
L.plan=el=>{setTimeout(()=>{ready();document.querySelectorAll('.T-plan .p-b').forEach(wire);soon()});return el&&!el.closest('#zoom')&&el.closest('.s,.m,.l')?head('Planner')+'<div class=p-m></div>':'<div class="p-b"></div>'};
let sct;PG.addEventListener('scroll',()=>{clearTimeout(sct);sct=setTimeout(()=>{if(live()!=host)draw()},120)},{passive:true});
new MutationObserver(soon).observe(Z,{attributes:true,attributeFilter:['hidden']});addEventListener('resize',soon);if(document.fonts)document.fonts.ready.then(()=>{R={};soon()});
if(window.ResizeObserver){const o=new ResizeObserver(soon);o.observe(PG)}arm();

const here=()=>!!live()&&(phone||!Z.hidden||!!host);
const api={
 mount(el){phone=el;wire(el);ready();draw()},unmount(el){if(phone==el||!el){drop0();phone=null;if(host==el){host=null;R={}}}},
 add(o){F_('add',{day:day(),...o})},tap,toast,
 go(d){if(S.v!='day')S.v='day';go(d||today())},
 show(d){if(d){S.v='day';S.d=d==today()?'':d}if(solo){if(!phone&&window.GPage)GPage.home('plan');return soon()}if(live())return d?go(d):A.today();zoomTo('plan')},
 // for the standby screen (ambient.js): how much it matters now, and one line about it
 matters(){if(!P_()||!Plan.data.set.on)return[-1];cache.delete(today());const{n,cur:c,next:[x]}=current(),q=s=>s.length>50?s.slice(0,47).trim()+'...':s;if(x&&x.a-n<=15)return[5,`${q(x.t)} in ${x.a-n} min`];if(c&&/task|ev|cal/.test(c.k))return[3,`${q(c.t)} until ${ft(c.b)}`];return x?[1.5,`${q(x.t)} at ${ft(x.a)}`]:[0]},
 draw:soon};
return api})();
document.querySelectorAll('.b[data-t=plan]').forEach(load);
