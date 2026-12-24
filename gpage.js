'use strict';
/* Goals page: Today, Goals, Map, one goal in detail, and the form for a new goal. Data and maths live in goals.js. Loads after goals.js, gmap.js and gremind.js.
   L.goals gives a shell that never changes; draw() fills it and only touches what differs (morph), so a redraw never loses typed text, the cursor, the keyboard or the scroll position.
   S: what is on screen, shared by the page and the full-screen view. D: everything typed and not saved yet, by field (data-d).
   Taps: data-ga = an action in A; data-en = the action for the Enter key; data-ch = the action after a change. Class fc keeps a tap from opening full screen, editing or dragging. */
window.GPage=(()=>{
const G=Goals,D={},sc={},S={v:'today',g:'',f:null,st:'active',ar:'',max:60,sub:'',und:'',fin:0,mo:'',ent:0,rev:0,old:0};
const VIEWS=[['today','Today'],['goals','Goals'],['map','Map']],WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const PACE={ok:'On track',ahead:'Ahead',behind:'A little behind',late:'Past its date',open:'No end date',paused:'Paused',dropped:'Stopped',done:'Done'};
const LEN=[['mon','This month'],['m3','3 months'],['yr','This year'],['y1','1 year'],['y5','5 years'],['pick','Pick a date'],['','No end date']];
const clone=o=>JSON.parse(JSON.stringify(o)),n_=(n,w)=>n+' '+w+(n==1?'':'s'),calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const date=(d,o)=>new Date(d+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...(o||{month:'short',day:'numeric',...(d.slice(0,4)==G.day().slice(0,4)?{}:{year:'numeric'})})});
const span=n=>n<=60?n_(n,'day'):n<=730?n_(Math.round(n/30.44),'month'):(n/365.25).toFixed(1).replace('.0','')+' years';
const left=c=>c.left==null?'':c.left==0?'Due today':c.left<0?span(-c.left)+' over':span(c.left)+' left';
const amt=(v,u)=>{const t=Math.abs(v).toLocaleString('en-US',{maximumFractionDigits:2}),m=v<0?'−':'';return esc(/^[$€£¥₹]$/.test(u)?m+u+t:m+t+(u?(u=='%'?'':' ')+u:''))};
const read=v=>{const t=String(v||'').replace(/[^\d.\-]/g,'');return /\d/.test(t)&&isFinite(t)?+t:null}; // "$1,200" -> 1200
const addMo=(d,n)=>{const y=+d.slice(0,4),m=+d.slice(5,7)-1+n,k=new Date(Date.UTC(y,m+1,0)).getUTCDate();return new Date(Date.UTC(y,m,Math.min(k,+d.slice(8)))).toISOString().slice(0,10)};
const endOf=k=>{const t=G.day();return({mon:()=>G.add(addMo(t.slice(0,8)+'01',1),-1),m3:()=>addMo(t,3),yr:()=>t.slice(0,5)+'12-31',y1:()=>addMo(t,12),y5:()=>addMo(t,60),pick:()=>G.isDay(D['f.due']||'')?D['f.due']:''}[k]||(()=>''))()};

// --- small pieces ---
const B=(a,l,c='',x='')=>`<button class="fc ${c}" data-ga=${a} ${x}>${l}</button>`;
const inp=(k,l,x='',c='')=>`<label class="fc ${c}">${l}<input data-d="${esc(k)}" autocomplete=off ${x}></label>`,area=(k,l,ph='',rows=2)=>`<label class=fc>${l}<textarea data-d="${esc(k)}" rows=${rows} placeholder="${ph}"></textarea></label>`;
const tick=(on,a,x,l,ro)=>`<button class="g-k fc${on?' on':''}" data-ga=${a} ${x} aria-pressed=${!!on} aria-label="${esc(l)}" ${ro?'disabled':''}><i><svg viewBox="0 0 24 24"><path d="M5.5 12.5l4.2 4.2L18.5 8"/></svg></i></button>`;
const bar=(p,c)=>`<span class=g-bar><i style="width:${(p*100).toFixed(1)}%"></i>${c&&c.time!=null&&c.time<1?`<s style="left:${(c.time*100).toFixed(1)}%"></s>`:''}</span>`;
const measured=g=>g.subs.length||g.num||g.hab,pct=g=>Math.floor(G.progress(g)*100+1e-6)+'%';
const sec=(k,t,x,h,c='')=>`<div class="g-s ${c}" data-key=${k}><h4>${t}${x?`<em>${x}</em>`:''}</h4>${h}</div>`;
const wds=(a,act)=>`<div class="g-wd fc">${WD.map((w,i)=>`<button class="${a.includes(i)?'on':''}" data-ga=${act} data-v=${i} aria-pressed=${a.includes(i)} aria-label=${w}>${w[0]}</button>`).join('')}</div>`;
const warn=()=>G.full?'<p class=g-full><b>This device is out of space, so changes are not being saved.</b> Copy a backup from Config, then delete goals you no longer need.</p>':'';

// --- Today ---
// planned habits and steps that are due, plus steps ticked today, in an order that stays put while you tick
function items(){const t=G.day(),ix=new Map(G.all.map((g,i)=>[g.id,i])),o=G.today();
 G.all.forEach(g=>g.st=='active'&&G.walk(g.subs,s=>{if(!s.subs.length&&s.done&&G.day(s.done)==t)o.push({g,k:'sub',s,t:s.t,done:true,late:s.due?G.gap(s.due,t):-1})}));
 return o.sort((a,b)=>b.late-a.late||ix.get(a.g.id)-ix.get(b.g.id))}
const row=x=>{const s=x.s,h=!s&&G.habit(x.g);return`<div class="g-r${x.done?' on':''}" data-key="${esc(x.g.id+(s?s.id:''))}">${tick(x.done,s?'tick':'keep',`data-id="${esc(x.g.id)}"${s?` data-s="${esc(s.id)}"`:''}`,x.t)}<button class="g-t fc" data-ga=open data-id="${esc(x.g.id)}"><b>${esc(x.t)}</b><small>${s?esc(x.g.t):'Habit'}</small></button><em>${s?x.done?'':x.late>0?'Since '+date(s.due):x.late==0?'Due today':'':h.streak>1?h.streak+' days in a row':''}</em></div>`};
const sum=a=>{const n=a.filter(x=>!x.done).length;return[!a.length?'Nothing due today':n?n+' to do today':'All done today',!a.length?'A quiet day. Pick a next step if you feel like it.':n?`${a.length-n} of ${a.length} done`:'Nice work. That is one more day in the right direction.']};
const IDEAS=[['Run 5 km','steps'],['Save $1,000','num',{to:'1,000',unit:'$'}],['Read every day','hab']];
function today(){const a=items(),on=G.all.filter(g=>g.st=='active'),got=new Set(a.filter(x=>x.s&&!x.done).map(x=>x.s.id)),t=G.day(),last=G.reviews[G.reviews.length-1];
 if(!G.all.length)return`<div class=g-0><b class=g-h>What do you want to do?</b><p>Set a goal for this month, this year or the next ten. Break it into small steps, then check them off here.</p><div>${B('new','Set your first goal','go')}</div><p>Or start from one of these</p><div class=g-ch>${IDEAS.map((x,i)=>B('new',x[0],'','data-v='+i)).join('')}</div></div>`+share();
 const nx=on.map(g=>{const s=G.nextStep(g);if(s)return got.has(s.id)?'':`<div class=g-r data-key="n${esc(s.id)}">${tick(0,'next',`data-id="${esc(g.id)}" data-s="${esc(s.id)}"`,s.t)}<button class="g-t fc" data-ga=open data-id="${esc(g.id)}"><b>${esc(s.t)}</b><small>${esc(g.t)}</small></button><em>${s.due?date(s.due):''}</em></div>`;
  return g.num&&G.progress(g)<1&&!g.num.log.some(l=>l[0]==t)?`<div class=g-r data-key="n${esc(g.id)}"><button class="g-pl fc" data-ga=log1 data-id="${esc(g.id)}" aria-label="Add your number for ${esc(g.t)}">+</button><button class="g-t fc" data-ga=log1 data-id="${esc(g.id)}"><b>Add your number</b><small>${esc(g.t)}</small></button><em>${amt(G.value(g),g.num.unit)}</em></div>`:''}).filter(Boolean);
 const ask=(!last||G.gap(last[0],t)>=7)&&G.all.some(g=>G.gap(g.start,t)>5),[h,p]=sum(a),rb=window.GRemind&&GRemind.banner?GRemind.banner():'';
 return`<div class=g-2>${rb?`<div class=g-rb data-key=rb>${rb}</div>`:''}<div data-key=l><b class=g-h>${h}</b><p>${p}</p><div class=g-l>${a.map(row).join('')}</div>${on.length?'':'<p>No goals on the go right now. Start one with New goal.</p>'}</div><div data-key=r>`
  +(nx.length?sec('nx','Next steps','','<div class=g-l>'+nx.slice(0,S.nx?200:6).join('')+'</div>'+(nx.length>6&&!S.nx?B('nx','Show all '+nx.length,'g-q'):'')):'')
  +(ask?sec('rv','Weekly look back','',S.rev?area('rw','What went well?')+area('rn','What is next?')+`<div class=g-ac>${B('rsave','Save','go')+B('rev','Not now')}</div>`:`<p>Two quick questions. Writing down how it went helps people reach their goals.</p>${B('rev','Look back at my week')}`):'')
  +(G.reviews.length?B('old',S.old?'Hide past weeks':'Past weeks','g-q')+(S.old?G.reviews.slice(-26).reverse().map(r=>`<div class=g-no><small>${date(r[0])}</small><p>${esc(r[1])}</p></div>`).join(''):''):'')+'</div></div>'+share()}
// syncing with the other device (gshare.js), and on a goals-only phone the few settings there are
const share=()=>(window.GShare?`<div class="fc gx" data-key=gx data-gx=ui>${GShare.ui()}</div>`:'')+(solo?`<div class="g-set fc" data-key=set><h4>Settings</h4>${B('theme','Theme')+B('backup','Backup')}</div>`:'');

// --- Goals ---
function gline(g){const c=G.pace(g),p=G.progress(g),h=G.habit(g),s=G.steps(g),dn=g.st=='done';
 const w=dn?[date(G.day(g.done)),'Took '+span(Math.max(1,G.gap(g.start,G.day(g.done))))]:c.state=='open'?[h&&h.streak?n_(h.streak,'day')+' in a row':'No end date',s.n?`${s.done} of ${n_(s.n,'step')}`:'']:[c.left==null?PACE[c.state]:left(c),c.left==null?'':PACE[c.state]];
 return`<button class="g-g fc" data-key="${esc(g.id)}" data-ga=open data-id="${esc(g.id)}"><span class=g-n><b>${esc(g.t)}</b><small>${esc(g.area)}</small></span>${dn?'':`<span class=g-pr>${measured(g)?bar(p,c)+`<b>${pct(g)}</b>`:'<small>No steps yet</small>'}</span>`}<span class=g-w><b>${w[0]}</b><small>${w[1]}</small></span></button>`}
function goals(){const by=s=>G.all.filter(g=>g.st==s||(s=='paused'&&g.st=='dropped')),all=by(S.st),ars=[...new Set(all.map(g=>g.area))].sort();if(S.ar&&!ars.includes(S.ar))S.ar='';D.ar=S.ar;
 let a=S.ar?all.filter(g=>g.area==S.ar):all,groups;const t=G.day(),d=g=>g.due?G.gap(t,g.due):0;
 if(S.st=='done'){a=[...a].sort((x,y)=>y.done-x.done);const m=new Map();a.forEach(g=>{const y=G.day(g.done).slice(0,4);m.set(y,[...(m.get(y)||[]),g])});groups=[...m].sort((x,y)=>y[0]-x[0])}
 else{a=[...a].sort((x,y)=>(x.due||'9')<(y.due||'9')?-1:1);groups=S.st=='paused'?[['Paused',a]]:[['Past the date',a.filter(g=>g.due&&d(g)<0)],['Within a month',a.filter(g=>g.due&&d(g)>=0&&d(g)<=31)],['Within a year',a.filter(g=>d(g)>31&&d(g)<=366)],['More than a year away',a.filter(g=>d(g)>366)],['No end date',a.filter(g=>!g.due)]]}
 let k=S.max;return`<div class=g-fl><div class=g-ch>${['active','paused','done'].map(s=>B('st',`${PACE[s]||'Active'} ${by(s).length}`,s==S.st?'on':'',`data-v=${s} aria-pressed=${s==S.st}`)).join('')}</div>${ars.length>1?`<select class=fc data-d=ar data-ch=ar aria-label=Area><option value="">Area</option>${ars.map(x=>`<option>${esc(x)}</option>`).join('')}</select>`:''}</div>`
  +(a.length?groups.map(([n,l])=>{const w=l.slice(0,Math.max(0,k));k-=l.length;return w.length?sec('g'+n.replace(/ /g,''),n,l.length,'<div class=g-l>'+w.map(gline).join('')+'</div>'):''}).join('')+(a.length>S.max?B('more',`Show more (${a.length-S.max} left)`,'g-q'):''):`<p class=g-e0>${{active:'No goals on the go. Start one with New goal.',paused:'Nothing paused. You can pause a goal any time and pick it up later.',done:'Goals you finish are kept here for good.'}[S.st]}</p>`)}

// --- one goal ---
function steps(g,ro){const id=`data-id="${esc(g.id)}"`,out=[],n=G.steps(g),add=(k,l,u,d)=>`<div class="g-ad fc" data-key="ad${esc(u)}" style="--d:${d}"><input data-d="${esc(k)}" data-en=addsub ${id} data-s="${esc(u)}" placeholder="${esc(l)}" aria-label="${esc(l)}" autocomplete=off enterkeyhint=done maxlength=300>${B('addsub','Add','',`${id} data-s="${esc(u)}"`)}</div>`;
 const go=(a,d)=>a.forEach((s,i)=>{const x=`${id} data-s="${esc(s.id)}"`,op=S.sub==s.id&&!ro,lf=!s.subs.length;
  out.push(`<div class="g-r g-st${s.done?' on':''}${op?' op':''}" data-key="${esc(s.id)}" style="--d:${Math.min(d,5)}">${tick(s.done,'tick',x,s.t,ro)}<button class="g-t fc" data-ga=sub ${x} ${ro?'disabled':''} aria-expanded=${op}><b>${esc(s.t)}</b></button><em>${s.done?date(G.day(s.done)):s.due?(lf&&G.gap(s.due,G.day())>0?'Since ':'')+date(s.due):''}</em></div>`);
  if(op)out.push(`<div class="g-ed fc" data-key="ed${esc(s.id)}" style="--d:${Math.min(d,5)}"><div class=g-f>${inp('t'+s.id,'Name',`data-en=sub data-ch=ren ${x} maxlength=300 enterkeyhint=done`)+inp('u'+s.id,'Due date',`type=date data-ch=ren ${x}`,'g-dt')}</div><div class=g-ac>${B('und','Add a sub-step','',x)+B('mv','Up','',`${x} data-v=-1 ${i?'':'disabled'}`)+B('mv','Down','',`${x} data-v=1 ${i<a.length-1?'':'disabled'}`)+B('dels','Delete','',x)+B('sub','Done','go',x)}</div></div>`);
  if(S.und==s.id&&!ro)out.push(add('w'+s.id,'Sub-step',s.id,Math.min(d+1,5)));go(s.subs,d+1)});go(g.subs,0);
 return sec('steps','Steps',n.n?`${n.done} of ${n.n} done`:'',(n.n?'':'<p>Break it into small steps you can check off.</p>')+`<div class=g-l>${out.join('')}</div>`+(ro?'':add('a'+g.id,n.n?'Add another step':'First step','',0))+(n.n&&!ro&&!localStorage.gh?'<p class=hint>Tap a step to rename it, set a date, move it or add sub-steps.</p>':''))}
function number(g,ro){const N=g.num,u=N.unit,v=G.value(g),c=G.pace(g),dn=N.to<N.from,id=`data-id="${esc(g.id)}"`,t=G.day(),L_=N.log,wk=c.left>0&&(N.to-v)*(dn?-1:1)>0?Math.abs(N.to-v)/c.left*7:0;
 const x1=[g.due,t,L_.length?L_[L_.length-1][0]:''].sort().pop(),x0=[g.start,L_.length?L_[0][0]:g.start].sort()[0],W=Math.max(1,G.gap(x0,x1)),ys=[N.from,N.to,...L_.map(l=>l[1])],lo=Math.min(...ys),hi=Math.max(...ys),X=d=>(G.gap(x0,d)/W*100).toFixed(2),Y=q=>(100-(q-lo)/(hi-lo)*100).toFixed(2);
 const pts=(L_.length&&L_[0][0]==x0?[]:[[x0,N.from]]).concat(L_),e=pts[pts.length-1];
 return sec('num','Number',`${amt(v,u)} of ${amt(N.to,u)}`,(ro?'':`<div class="g-f fc">${inp('v'+g.id,'Amount',`inputmode=decimal data-en=${dn?'total':'plus'} ${id} placeholder=0 enterkeyhint=done`)+inp('vd'+g.id,'Day',`type=date max=${t}`,'g-dt')}<div class=g-ac>${B('plus',dn?'Take off':'Add',dn?'':'go',id)+B('total','Set as total',dn?'go':'',id)}</div></div>`)+(wk?`<p>About ${amt(+wk.toPrecision(2),u)} a week gets you there in time.</p>`:'')
  +`<div class=g-ct><u></u><u></u><s>${amt(hi,u)}</s><s>${amt(lo,u)}</s><div><svg viewBox="0 0 100 100" preserveAspectRatio=none>${g.due?`<path class=nd d="M${X(g.start)} ${Y(N.from)}L${X(g.due)} ${Y(N.to)}"/>`:''}<path d="M${pts.map(q=>X(q[0])+' '+Y(q[1])).join('L')}"/></svg><i style="left:${X(e[0])}%;top:${Y(e[1])}%"></i></div></div><div class=g-cp><span>${date(x0)}</span><span class=key><span>You</span>${g.due?'<span class=wk>Needed</span>':''}</span><span>${x1==t?'Today':date(x1)}</span></div>`
  +(L_.length?B('ent',S.ent?'Hide entries':n_(L_.length,'entry').replace('entrys','entries'),'g-q')+(S.ent?`<div class=g-l>${[...L_].reverse().slice(0,60).map(l=>`<div class=g-en data-key=${l[0]}><span>${date(l[0])}</span><b>${amt(l[1],u)}</b>${ro?'':B('dele','✕','g-x',`${id} data-v=${l[0]} aria-label="Remove ${date(l[0])}"`)}</div>`).join('')}</div>`:''):''))}
function habit(g,ro){const h=G.habit(g),t=G.day(),m=S.mo||t.slice(0,7),f=m+'-01',n=+G.add(addMo(f,1),-1).slice(8),b=G.wd(f),id=`data-id="${esc(g.id)}"`;let c='';
 for(let i=0;i<b;i++)c+='<span></span>';
 for(let i=1;i<=n;i++){const d=m+'-'+String(i).padStart(2,'0'),on=g.hab.log[d];c+=`<button class="fc${on?' on':''}${d==t?' now':''}${g.hab.days.includes(G.wd(d))?'':' off'}" data-key=${d} data-ga=keep ${id} data-v=${d} ${d>t||ro?'disabled':''} aria-pressed=${!!on} aria-label="${date(d,{month:'long',day:'numeric'})}"><i>${i}</i></button>`}
 return sec('hab','Habit',g.hab.days.length==7?'Every day':g.hab.days.map(i=>WD[i].slice(0,3)).join(', '),`<div class=g-3><div><b>${h.streak}</b><small>${h.streak==1?'day':'days'} in a row</small></div><div><b>${h.best}</b><small>best so far</small></div><div><b>${h.rate30==null?'–':Math.round(h.rate30*100)+'%'}</b><small>last 30 days</small></div></div>`
  +`<div class=g-mo>${B('mo','‹','','data-v=-1 aria-label="Month before"')}<b>${date(f,{month:'long',year:'numeric'})}</b>${B('mo','›','',`data-v=1 aria-label="Month after" ${m<t.slice(0,7)?'':'disabled'}`)}</div><div class="g-cal fc">${WD.map(w=>`<small>${w[0]}</small>`).join('')}${c}</div><p>${ro?'':'<span class=hint>Tap a day to fill it in. </span>'}Missing one day does not end your streak.</p>`)}
function detail(g){const c=G.pace(g),p=G.progress(g),dn=g.st=='done',id=`data-id="${esc(g.id)}"`,h=G.habit(g),r=!dn&&window.GRemind&&GRemind.ui?GRemind.ui(g):'';
 const full=!dn&&p>=1&&measured(g);
 return`<div class=g-d>${S.fin?`<div class="g-s g-fi fc" data-key=fin><h4>You did it. How did it go?</h4>${area('fin'+g.id,'A few words to look back on (optional)','What worked, what you learned',3)}<div class=g-ac>${B('finish','Finish goal','go',id)+B('fin','Not yet')}</div></div>`:''}<div class=g-lf data-key=lf><h2>${esc(g.t)}</h2><p>${esc(g.area)}</p>`
  +(dn?`<b class="g-big ac">Done</b><p class=g-sy>${date(G.day(g.done),{month:'long',day:'numeric',year:'numeric'})}, after ${span(Math.max(1,G.gap(g.start,G.day(g.done))))}</p>${g.note?`<p class=g-tx>${esc(g.note)}</p>`:''}`
   :(measured(g)?`<b class=g-big>${pct(g)}</b>${bar(p,c)}`:'')+`<p class=g-sy><b>${full?'Everything is done':c.state=='open'&&h?(h.streak?n_(h.streak,'day')+' in a row':'Ready when you are'):PACE[c.state]}</b>${c.left!=null&&!full?`, ${left(c).toLowerCase()}`:''}</p>${g.due?`<p>${c.left<0?'Was due':'Due'} ${date(g.due)}</p>`:''}${full?B('fin','Finish this goal','go',id):''}`)
  +(g.why?`<h4>Why</h4><p class=g-tx>${esc(g.why)}</p>`:'')+(g.plan?`<h4>Plan</h4><p class=g-tx>${esc(g.plan)}</p>`:'')+'</div><div class=g-rt data-key=rt>'
  +(g.subs.length?steps(g,dn):'')+(g.hab?habit(g,dn):'')+(g.num?number(g,dn):'')+(dn||g.subs.length?'':steps(g,dn))+(r?`<div class=g-s data-key=rem>${r}</div>`:'')
  +sec('notes','Notes','',(dn?'':area('n'+g.id,'How is it going?','')+`<div class=g-ac>${B('note','Add note','',id)}</div>`)+(g.log.length?g.log.map((l,i)=>`<div class=g-no data-key=l${l[0]}-${i}><small>${date(G.day(l[0]))}</small><p>${esc(l[1])}</p>${B('deln','✕','g-x',`${id} data-v=${i} aria-label="Remove note"`)}</div>`).reverse().join(''):dn?'<p>No notes.</p>':''))
  +`<div class="g-ac g-ft" data-key=ft>${dn?B('state','Open it again','',id+' data-v=active'):g.st=='active'?B('state','Pause goal','',id+' data-v=paused'):B('state','Start again','go',id+' data-v=active')}${B('del','Delete goal','',id)}</div></div></div>`}

// --- the form ---
function form(){const f=S.f,o=f.on,e=endOf(f.len),bl=(k,h)=>o[k]?`<div class="g-s fc" data-key=f${k}>${h}</div>`:'',tg=(k,l)=>B('opt',l,o[k]?'on':'',`data-v=${k} aria-pressed=${!!o[k]}`);
 return`<div class="g-fo fc">${inp('f.t',f.id?'Goal':'What do you want to do?','data-en=save maxlength=300 enterkeyhint=done placeholder="Run a marathon"','g-ti')}${f.er?`<p class=g-er role=alert>${f.er}</p>`:''}`
  +`<div class=g-s data-key=len><h4>How long${e?`<em>Ends ${date(e,{weekday:'short',month:'short',day:'numeric',year:'numeric'})}</em>`:''}</h4><div class=g-ch>${LEN.map(([k,l])=>B('len',l,f.len==k?'on':'',`data-v="${k}" aria-pressed=${f.len==k}`)).join('')}</div>${f.len=='pick'||f.id?`<div class=g-f>${f.len=='pick'?inp('f.due','End date','type=date data-ch=re','g-dt'):''}${f.id?inp('f.start','Started','type=date','g-dt'):''}</div>`:''}</div>`
  +`<div class=g-s data-key=opt><h4>Add what helps<em>All optional</em></h4><div class=g-ch>${(f.id?'':tg('steps','First steps'))+tg('num','Track a number')+tg('hab','Repeat as a habit')+tg('why','Why')+tg('plan','Plan')+(f.id?'':tg('rem','Daily reminder'))}</div></div>`
  +bl('steps',`<h4>First steps</h4>${Array.from({length:f.n},(_,i)=>`<input class=g-si data-key=s${i} data-d=f.s${i} data-ch=re data-en=nexts data-v=${i} aria-label="Step ${i+1}" placeholder="Step ${i+1}" maxlength=300 autocomplete=off enterkeyhint=next>`).join('')}`)
  +bl('num',`<h4>Track a number</h4><div class="g-f g-f3">${inp('f.from','Start at','inputmode=decimal placeholder=0')+inp('f.to','Get to','inputmode=decimal placeholder=100')+inp('f.unit','Unit','placeholder="mi, $, books" maxlength=20')}</div>`)
  +bl('hab',`<h4>Repeat on<em>${f.days.length==7?'Every day':''}</em></h4>${wds(f.days,'fday')}`)
  +bl('why',area('f.why','Why does it matter to you?','Your reason, for days when it gets hard'))
  +bl('plan',area('f.plan','When and where will you do it?','When I finish work, I will go for a run')+'<p>A plan like “When this happens, I will do that” makes it much easier to start.</p>')
  +bl('rem',`<h4>Remind me</h4><div class=g-f>${inp('f.time','Time','type=time','g-dt')}</div>${wds(f.rd,'rday')}`)
  +`<div class=g-s data-key=ar><label class=g-ar>Part of life<select data-d=f.area>${[...new Set([...G.AREAS,D['f.area']])].map(x=>`<option>${esc(x)}</option>`).join('')}</select></label></div></div>`}
function begin(g,v){Object.keys(D).forEach(k=>k.startsWith('f.')&&delete D[k]);const n=g&&g.num;
 S.f={id:g?g.id:'',len:g&&g.due?'pick':'',on:g?{num:!!n,hab:!!g.hab,why:!!g.why,plan:!!g.plan}:{},days:g&&g.hab?[...g.hab.days]:[0,1,2,3,4,5,6],rd:[0,1,2,3,4,5,6],n:1,er:''};
 Object.assign(D,{'f.t':g?g.t:'','f.why':g?g.why:'','f.plan':g?g.plan:'','f.area':g?g.area:'Personal','f.due':g?g.due:'','f.start':g?g.start:'','f.from':n?String(n.from):'','f.to':n?String(n.to):'','f.unit':n?n.unit:'','f.time':'18:00'});
 const i=IDEAS[v];if(i){D['f.t']=i[0];S.f.on[i[1]]=1;for(const k in i[2])D['f.'+k]=i[2][k]}sc.form=0}

// --- screen ---
const ICON={today:'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M8 12.2l2.8 2.8L16 9.5',goals:'M4 6h.01M4 12h.01M4 18h.01M9 6h11M9 12h11M9 18h11',map:'M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5M5 3.5a1.7 1.7 0 1 0 0 3.4a1.7 1.7 0 0 0 0-3.4M19 5a1.7 1.7 0 1 0 0 3.4a1.7 1.7 0 0 0 0-3.4M17 17a1.7 1.7 0 1 0 0 3.4a1.7 1.7 0 0 0 0-3.4M6.3 6.5l3.8 3.9M14.3 11l3.2-3M13.5 14l2.5 3.3',new:'M12 4v16M4 12h16'};
const key_=()=>S.f?'form':S.g?'d'+S.g:S.v;
function view(){if(S.g&&!G.get(S.g))S.g='';const g=!S.f&&S.g&&G.get(S.g),k=key_();
 const ic=k=>solo?`<svg viewBox="0 0 24 24" aria-hidden=true><path d="${ICON[k]}"/></svg>`:'';
 const tabs=`<div class="seg fc" role=tablist>${VIEWS.map(([v,l])=>`<button role=tab data-ga=v data-v=${v} aria-selected=${v==S.v} class="${v==S.v?'on':''}">${ic(v)}${l}</button>`).join('')}</div>${B('new',ic('new')+'New goal','go')}`;
 const top=S.f?`${B('cancel','Cancel','g-bk')}<span></span>${B('save',S.f.id?'Save changes':'Save goal','go')}`:g?`${B('back','‹ Back','g-bk')}<span></span>${B('edit','Edit','g-tx2','data-id="'+esc(g.id)+'"')}${g.st=='done'?'':B('fin','Finish','')}`
  :solo?'':tabs;
 return(top?`<div class="g-top${S.f||g?' sub':''}">${top}</div>`:'')+(k=='map'?`<div class=g-map data-key=map data-own>${window.GoalMap?'':'<p>The map is on its way.</p>'}</div>`
  :`<div class="g-v${solo&&document.querySelector('.g-v.kb')?' kb':''}" data-key="${esc(k)}">${warn()}${S.f?form():g?detail(g):S.v=='goals'?goals():today()}</div>`)+(solo&&!S.f?`<div class=g-tab data-key=tab>${tabs}</div>`:'')} // on a phone the tabs sit at the bottom, under the thumb
const mini=()=>{const a=items(),[h,p]=sum(a),n=G.all.filter(g=>g.st=='active').length;return`<div class=g-m><b class=g-h>${G.all.length?h:'No goals yet'}</b><p>${G.all.length?a.length?p:n_(n,'goal')+' on the go':'Tap to set your first one'}</p>${a.map(row).join('')}</div>`};

// make a look like b, reusing what is already there
const kid=n=>n.nodeType==1?n.getAttribute('data-key'):null,same=(a,b)=>a.nodeName==b.nodeName&&kid(a)==kid(b);
function morph(a,b){const m=new Map();a.childNodes.forEach(n=>{const k=kid(n);if(k)m.set(k,n)});let x=a.firstChild;
 [...b.childNodes].forEach(y=>{const k=kid(y),o=k?m.get(k):x&&!kid(x)?x:null;if(!o||!same(o,y))return a.insertBefore(y,x);if(o!=x&&o.contains(document.activeElement))while(x!=o){const n=x.nextSibling;a.insertBefore(x,o.nextSibling);x=n} // moving a field would close the keyboard, so move the others
  if(o==x)x=x.nextSibling;else a.insertBefore(o,x);sync(o,y)});
 while(x){const n=x.nextSibling;x.remove();x=n}}
function sync(a,b){if(a.nodeType==3){if(a.data!=b.data)a.data=b.data;return}if(a.nodeType!=1)return;const act=document.activeElement;if(a.hasAttribute('data-gr')&&a!=act&&a.contains(act))return; // someone is typing in a reminder
 const v=a.getAttribute('value');[...a.attributes].forEach(t=>{if(!b.hasAttribute(t.name))a.removeAttribute(t.name)});[...b.attributes].forEach(t=>{if(a.getAttribute(t.name)!=t.value)a.setAttribute(t.name,t.value)});
 if(a.nodeName=='INPUT'&&!a.dataset.d){if(/checkbox|radio/.test(a.type))a.checked=b.checked;else if(a!=act&&b.getAttribute('value')!=v)a.value=b.value}
 if(!a.hasAttribute('data-own')&&a.nodeName!='TEXTAREA')morph(a,b)}
let map=null,busy=0;const Z=$('#zoom'),views=()=>[...document.querySelectorAll('.b[data-t=goals]')];
function draw(){if(busy)return;busy=1;try{paint()}finally{busy=0}}
function paint(){let want=null;views().forEach(v=>{const z=Z.contains(v),h=v.querySelector('.g-b');if(!h||(!z&&Z.querySelector('.T-goals')))return; // the page waits while the same thing is open full screen
  const sm=!z&&v.closest('.s,.m,.l'),t=sm?mini():view(),k=sm?'mini':key_();
  if(h._g!=t){const old=h._k,d=document.createElement('div');h._g=t;h._k=k;d.innerHTML=t;morph(h,d);
   h.querySelectorAll('.g-v').forEach(e=>{if(!e._s){e._s=1;e.scrollTop=sc[k]||0;e.addEventListener('scroll',()=>sc[k]=e.scrollTop,{passive:true})}});
   if(old&&old!=k&&h.lastElementChild.animate&&k!='map'&&!calm()&&!document.body.classList.contains('idle'))(solo?h.querySelector('.g-v'):h.lastElementChild).animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.22,1,.36,1)'})}
  h.querySelectorAll('input[data-d],textarea[data-d],select[data-d]').forEach(e=>{const x=D[e.dataset.d];if(e.value!=(x==null?'':x))e.value=x==null?'':x});
  const c=v.querySelector('h3 em'),a=items(),w=a.length?`${a.filter(x=>x.done).length} of ${a.length} done today`:'';if(c&&c.textContent!=w)c.textContent=w;
  const m=h.querySelector('.g-map');if(m&&(z||!want||+v.closest('.tile').dataset.p==idx()))want=m});
 if(want!=map){const G_=window.GoalMap;if(map&&G_)G_.unmount();map=want;if(map&&G_){if(!map._s){map._s=1;['click','pointerdown'].forEach(k=>map.addEventListener(k,e=>e.stopPropagation()))}G_.mount(map,{open:id=>api.open(id)})}}}
L.goals=()=>{setTimeout(solo?ext:draw);return head('Goals')+'<div class=g-b></div>'};

// --- note at the bottom, with Undo ---
const T=document.createElement('div');T.id='g-o';T.hidden=true;T.setAttribute('role','status');document.body.append(T);let tt;
function say(t,b,f){T.innerHTML='<span></span>'+(b?'<button></button>':'');T.firstChild.textContent=t;if(b){T.lastChild.textContent=b;T.lastChild.onclick=()=>{T.hidden=true;f();draw()}}T.hidden=false;clearTimeout(tt);tt=setTimeout(()=>T.hidden=true,7e3)}
// --- the proud moment ---
const W=document.createElement('div');W.id='g-w';W.hidden=true;document.body.append(W);let wt;W.onclick=()=>W.hidden=true;
function proud(g){T.hidden=true;const n=G.all.filter(x=>x.st=='done').length;W.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden=true><path d="M4 12.5l5.2 5.2L20 7"/></svg><b>${esc(g.t)}</b><p>Done in ${span(Math.max(1,G.gap(g.start,G.day(g.done))))}. ${n==1?'Your first finished goal.':`That makes ${n} finished goals.`}</p>`;W.hidden=false;clearTimeout(wt);wt=setTimeout(()=>W.hidden=true,8e3)}

// --- actions: return the data-d of a field to put the cursor there ---
const whole=g=>g&&measured(g)&&g.st=='active'&&G.progress(g)>=1&&(g.subs.length||g.num);
const undoSet=(id,o)=>()=>G.set(id,o),cheer=id=>{if(whole(G.get(id)))say('Everything on this goal is done','Finish it',()=>{A.open({id});S.fin=1})};
const leave=()=>{S.fin=0;S.sub=S.und='';S.ent=0;S.mo=''};
const logIt=(o,f)=>{const g=G.get(o.id),v=read(D['v'+o.id]),t=G.day(),d=G.isDay(D['vd'+o.id]||'')&&D['vd'+o.id]<=t?D['vd'+o.id]:t;if(!g||v==null){say('Type a number first');return'v'+o.id}
 const old=clone(g.num);f(g,v,d);D['v'+o.id]='';D['vd'+o.id]=t;say(amt_(G.value(G.get(o.id)),g.num.unit)+' so far','Undo',undoSet(o.id,{num:old}));cheer(o.id)},amt_=(v,u)=>{const e=document.createElement('i');e.innerHTML=amt(v,u);return e.textContent};
const A={
 v:o=>{if(solo){if(!S.g&&S.v==o.v){top=1;return}leave();S.g=''}S.v=o.v;S.max=60},theme:()=>$('#thm').onclick(),backup:()=>$('#cfg').onclick(),new:o=>{const v=o.v;if(!S.f||S.f.id||v!=null)begin(null,v);return'f.t'},cancel:()=>{const f=S.f,d={...D};S.f=null;if(!f.id&&(d['f.t']||'').trim())say('Goal not saved','Keep editing',()=>{S.f=f;Object.assign(D,d)})},
 open:o=>{leave();S.g=o.id;D['vd'+o.id]=G.day();sc['d'+o.id]=0},back:()=>{leave();S.g=''},edit:o=>begin(G.get(o.id)),log1:o=>{A.open(o);return'v'+o.id},
 keep:(o,b)=>{G.keep(o.id,o.v||undefined);const g=G.get(o.id);if(!g.subs.length&&!g.num&&g.due&&G.progress(g)>=1)say('You kept it up to the end','Finish it',()=>{A.open(o);S.fin=1})},
 tick:o=>{const g=G.get(o.id),r=g&&G.sub(g,o.s);if(!r)return;const old=clone(g.subs);G.tick(o.id,o.s);if(r.s.subs.length)say(r.s.done?'Checked off everything under it':'Unticked everything under it','Undo',undoSet(o.id,{subs:old}));cheer(o.id)},
 // the finished step stays a moment so the tick can be seen, then the next one takes its place
 next:(o,b)=>{const g=G.get(o.id),old=clone(g.subs);wait=Date.now()+450;b.classList.add('on');G.tick(o.id,o.s,true);say('Step done','Undo',undoSet(o.id,{subs:old}));cheer(o.id);setTimeout(draw,460)},
 sub:o=>{ren(o);S.und='';if(S.sub==o.s)S.sub='';else{const r=G.sub(G.get(o.id),o.s);S.sub=o.s;D['t'+o.s]=r.s.t;D['u'+o.s]=r.s.due;localStorage.gh=1}},ren:o=>ren(o),
 addsub:o=>{const k=o.s?'w'+o.s:'a'+o.id,t=(D[k]||'').trim();if(t){G.addSub(o.id,t,'',o.s||'');D[k]=''}return k},
 und:o=>{ren(o);S.und=S.und==o.s?'':o.s;return'w'+o.s},mv:o=>{G.moveSub(o.id,o.s,+o.v)},dels:o=>{const u=G.delSub(o.id,o.s);S.sub=S.und='';if(u)say('Step deleted','Undo',u)},
 plus:o=>logIt(o,(g,v,d)=>{const N=clone(g.num),q=v*(N.to<N.from?-1:1),b=N.log.filter(l=>l[0]<=d).pop();N.log=N.log.filter(l=>l[0]!=d).map(l=>l[0]>d?[l[0],l[1]+q]:l).concat([[d,+((b?b[1]:N.from)+q).toFixed(6)]]);G.set(g.id,{num:N})}),
 total:o=>logIt(o,(g,v,d)=>G.log(g.id,v,d)),ent:()=>{S.ent=!S.ent},
 dele:o=>{const g=G.get(o.id),old=clone(g.num);G.set(o.id,{num:{...old,log:old.log.filter(l=>l[0]!=o.v)}});say('Entry removed','Undo',undoSet(o.id,{num:old}))},
 mo:o=>{S.mo=addMo((S.mo||G.day().slice(0,7))+'-01',+o.v).slice(0,7)},
 note:o=>{const k='n'+o.id;if(!(D[k]||'').trim())return k;G.note(o.id,D[k]);D[k]=''},deln:o=>{const old=clone(G.get(o.id).log);G.set(o.id,{log:old.filter((_,i)=>i!=o.v)});say('Note removed','Undo',undoSet(o.id,{log:old}))},
 fin:()=>{S.fin=!S.fin;if(S.fin)sc['d'+S.g]=0,top=1},finish:o=>{const g=G.finish(o.id,D['fin'+o.id]||'');delete D['fin'+o.id];leave();top=1;if(g)proud(g)},
 state:o=>{const g=G.get(o.id),was=g.st,dn=g.done;G.state(o.id,o.v);leave();say(o.v=='paused'?'Paused. It will wait for you.':'Back on','Undo',()=>G.set(o.id,{st:was,done:dn}))},
 del:o=>{const u=G.remove(o.id);S.g='';leave();if(u)say('Goal deleted','Undo',()=>{u();S.g=o.id})},
 st:o=>{S.st=o.v;S.max=60;sc.goals=0;top=1},ar:()=>{S.ar=D.ar;S.max=60},more:()=>{S.max+=100},nx:()=>{S.nx=1},
 rev:()=>{S.rev=!S.rev;return S.rev?'rw':''},old:()=>{S.old=!S.old},
 rsave:()=>{const a=(D.rw||'').trim(),b=(D.rn||'').trim();if(!a&&!b)return'rw';G.review([a&&'Went well: '+a,b&&'Next: '+b].filter(Boolean).join('\n'));D.rw=D.rn='';S.rev=0;say('Saved. See you next week.')},
 re:()=>{},len:o=>{S.f.len=o.v;if(o.v=='pick'&&!D['f.due'])D['f.due']=addMo(G.day(),6)},opt:o=>{const f=S.f;f.on[o.v]=!f.on[o.v];return f.on[o.v]?{steps:'f.s0',num:'f.to',why:'f.why',plan:'f.plan'}[o.v]:''},
 fday:o=>flip(S.f.days,+o.v),rday:o=>flip(S.f.rd,+o.v),nexts:o=>'f.s'+Math.min(+o.v+1,S.f.n-1),
 save:()=>{const f=S.f,o=f.on,t=(D['f.t']||'').trim(),bad=(m,k)=>{f.er=m;return k};if(!t)return bad('Give your goal a name first.','f.t');
  const from=read(D['f.from'])||0,to=read(D['f.to']),old=f.id&&clone(G.get(f.id));if(o.num&&to==null)return bad('What number do you want to get to?','f.to');if(o.num&&to==from)return bad('The number to get to should differ from the start.','f.to');if(f.len=='pick'&&!endOf('pick'))return bad('Pick an end date, or choose No end date.','f.due');
  const g={t,why:o.why?D['f.why']:'',plan:o.plan?D['f.plan']:'',area:D['f.area'],due:endOf(f.len),num:o.num?{unit:D['f.unit'],from,to,log:old&&old.num?old.num.log:[]}:null,hab:o.hab?{days:f.days,log:old&&old.hab?old.hab.log:{}}:null};
  if(old){if(G.isDay(D['f.start']||''))g.start=D['f.start'];G.set(f.id,g);S.f=null;say('Changes saved','Undo',undoSet(f.id,old));return}
  if(o.steps)g.subs=Array.from({length:f.n},(_,i)=>({t:(D['f.s'+i]||'').trim()})).filter(x=>x.t);if(o.rem&&D['f.time'])g.rem=[{time:D['f.time'],days:f.rd,on:true}];
  const n=G.add_(g);S.f=null;A.open({id:n.id});say('Goal saved. You can add more to it any time.')}};
const flip=(a,i)=>{const k=a.indexOf(i);if(k<0)a.push(i);else if(a.length>1)a.splice(k,1);a.sort()};
const ren=o=>{const g=G.get(o.id),r=g&&S.sub&&G.sub(g,S.sub);if(!r)return;const t=(D['t'+S.sub]||'').trim(),u=D['u'+S.sub]||'';if((t&&t!=r.s.t)||u!=r.s.due)G.setSub(o.id,S.sub,{t:t||r.s.t,due:u})};
let on=0,wait=0,top=0;
function run(a,e){const v=e.closest('.b');let k;on++;top=0;try{k=A[a]({...e.dataset},e)}finally{on--}if(Date.now()>=wait)draw();
 if(top&&v){const s=v.querySelector('.g-v');if(s)s.scrollTop=0}
 const f=k&&v&&v.querySelector(`[data-d="${k.replace(/["\\]/g,'')}"]`);if(f&&f!=document.activeElement)f.focus();else if(!f&&/^(cancel|save|v|back|open)$/.test(a)&&document.activeElement&&document.activeElement.blur)document.activeElement.blur()}
G.on(()=>{if(!on&&Date.now()>=wait)solo?ext():draw()});

// goals only on a phone: a change from the other device waits until the finger is off the screen and scrolling has stopped, then what was in view stays where it was
let tch=0,scr=0,xt;const ext=()=>{clearTimeout(xt);if(tch||Date.now()-scr<250)return xt=setTimeout(ext,250);
 const s=document.querySelector('.g-v');if(!s)return draw();const q=s.getBoundingClientRect(),f=document.activeElement,a=s.contains(f)&&/INPUT|TEXTAREA|SELECT/.test(f.nodeName)?f:s.scrollTop>0&&[...s.querySelectorAll('[data-key]')].find(e=>{const r=e.getBoundingClientRect();return r.top>=q.top-4&&r.top<q.bottom}),y=a&&a.getBoundingClientRect().top;
 draw();if(a&&s.isConnected&&a.isConnected)s.scrollTop+=a.getBoundingClientRect().top-y};

// --- taps and typing ---
const ed_=()=>document.body.classList.contains('edit'),mine=e=>e.target.closest&&e.target.closest('.T-goals .g-b'),app=$('#app');
app.addEventListener('click',e=>{const h=!ed_()&&mine(e);if(!h||e.target.closest('[data-gr],.g-map'))return;const b=e.target.closest('[data-ga]'),a=document.activeElement,ty=a&&h.contains(a)&&/INPUT|TEXTAREA/.test(a.nodeName);
 if(b){e.stopPropagation();if(!b.disabled)run(b.dataset.ga,b)}else if(e.target.closest('.fc')||Z.contains(h)||ty){e.stopPropagation();if(ty&&!e.target.closest('label,input,textarea,select'))a.blur()}},true);
app.addEventListener('input',e=>{const t=e.target,k=t.dataset&&t.dataset.d;if(!k||!mine(e))return;D[k]=t.value;if(S.f){if(S.f.er&&(k=='f.t'||k=='f.to')){S.f.er='';draw()}if(k=='f.s'+(S.f.n-1)&&t.value&&S.f.n<30){S.f.n++;draw()}}});
app.addEventListener('change',e=>{const t=e.target,k=t.dataset&&t.dataset.d;if(!k||busy||!mine(e))return;D[k]=t.value;if(t.dataset.ch)run(t.dataset.ch,t)});
app.addEventListener('keydown',e=>{const t=e.target;if(!t.dataset||!t.dataset.d||!mine(e))return;if(e.key=='Escape'){e.stopPropagation();t.blur()}else if(e.key=='Enter'&&t.dataset.en&&!e.isComposing){e.preventDefault();run(t.dataset.en,t)}});
if(solo){const R=document.documentElement,vv=window.visualViewport,typing=()=>{const a=document.activeElement;return a&&/INPUT|TEXTAREA|SELECT/.test(a.nodeName)&&a.type!='checkbox'?a:0};
 // the iPhone keyboard lies over the page and iOS slides the page up under it: make the page as tall as what is left instead, and keep it at the top
 const kb=()=>{const a=typing(),k=vv&&vv.scale<1.1&&a?R.clientHeight-vv.height:0,on=k>120,was=document.body.classList.contains('kbd');document.body.classList.toggle('kbd',on);R.style.setProperty('--kb',on?k+'px':'0px');app.style.height=on&&app.contains(a)?vv.height+'px':'';
  // the smaller of the two heights iOS reports is the part that can be seen and tapped
  if(!a){const H=Math.round(Math.min(innerHeight,vv&&vv.scale<1.1?vv.height:1e5)),st=navigator.standalone||matchMedia('(display-mode:standalone)').matches,full=innerHeight>innerWidth?Math.max(screen.width,screen.height):Math.min(screen.width,screen.height);
   R.style.setProperty('--vh',H+'px');R.style.setProperty('--off',Math.max(0,R.clientHeight-H)+'px');R.style.setProperty('--low',st?Math.max(0,full-H)+'px':'0px')}
  if(!a||app.contains(a)){if(scrollY||vv&&vv.offsetTop>1)scrollTo(0,0)}
  const s=on&&a.closest('.g-v');if(s){const r=a.getBoundingClientRect(),q=s.getBoundingClientRect(),d=r.bottom+12-q.bottom,u=r.top-34-q.top;if(d>0)s.scrollTop+=Math.min(d,Math.max(0,u));else if(u<0&&!was)s.scrollTop+=u}};
 if(vv)['resize','scroll'].forEach(n=>vv.addEventListener(n,kb));document.addEventListener('focusout',()=>setTimeout(()=>{if(!typing()){kb();scrollTo(0,0)}},150));addEventListener('resize',kb);addEventListener('pageshow',kb);document.addEventListener('visibilitychange',()=>setTimeout(kb,300));addEventListener('orientationchange',()=>[300,900].forEach(t=>setTimeout(kb,t)));kb();
 // a swipe in from the left edge goes back
 let e0=null;const pt=e=>e.changedTouches[0];
 document.addEventListener('touchstart',e=>{tch=e.touches.length;const p=pt(e);e0=tch==1&&p.clientX<28&&S.g&&!S.f&&app.contains(e.target)?p:null},{passive:true});
 ['touchend','touchcancel'].forEach(n=>document.addEventListener(n,e=>{tch=e.touches.length;const p=pt(e),o=e0;e0=null;if(o&&n=='touchend'&&p.clientX-o.clientX>70&&Math.abs(p.clientY-o.clientY)<60){A.back();draw()}},{passive:true}));
 document.addEventListener('scroll',()=>scr=Date.now(),{capture:true,passive:true});
 // the backup sheet: friendlier words, and a button to copy it all
 const h=$('#dlg h2'),b=document.createElement('button');h.textContent='Backup';h.nextElementSibling.textContent='Copy this and keep it somewhere safe. To restore, paste a backup here and save.';b.textContent='Copy';b.onclick=()=>{const t=$('#ta'),ok=()=>{b.textContent='Copied';setTimeout(()=>b.textContent='Copy',2e3)},old=()=>{t.focus();t.setSelectionRange(0,t.value.length);if(document.execCommand('copy'))ok();t.blur()};navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t.value).then(ok,old):old()};$('#dlg menu').prepend(b)}
// the iPad keyboard covers the lower half: bring the field being typed in to the top part, with room to scroll below it
app.addEventListener('focusin',e=>{const t=e.target,s=mine(e)&&t.closest('.g-v');if(!s||!/INPUT|TEXTAREA/.test(t.nodeName)||/date|time|checkbox/.test(t.type)||!matchMedia('(pointer:coarse)').matches)return;
 setTimeout(()=>{if(document.activeElement!=t)return;s.classList.add('kb');const r=t.getBoundingClientRect(),q=s.getBoundingClientRect(),y=r.top-q.top,h=Math.min(q.height,innerHeight*.5-q.top);if(r.bottom-q.top>h-20||y<30)s.scrollTop+=y-Math.max(34,h*.25)},60)});
app.addEventListener('focusout',e=>{const s=mine(e)&&e.target.closest('.g-v');if(s)setTimeout(()=>{const a=document.activeElement;if(s.contains(a)&&/INPUT|TEXTAREA/.test(a.nodeName))return;s.classList.remove('kb');if(!a||a==document.body)scrollTo(0,0)},120)});
new MutationObserver(()=>{if(Z.hidden)draw()}).observe(Z,{attributes:true,attributeFilter:['hidden']});

const here=()=>Z.querySelector('.T-goals')||(Z.hidden&&$('#pages').children[idx()]&&$('#pages').children[idx()].querySelector('.T-goals.w'));
const show_=()=>{if(here())draw();else zoomTo('goals')};
const api={open:id=>{if(!G.get(id))return;S.f=null;A.open({id});show_()},home:v=>{leave();S.f=null;S.g='';if(VIEWS.some(x=>x[0]==v))S.v=v;show_()},draw:solo?ext:draw};
views().forEach(load);return api})();
