'use strict';
/* Full-screen details for Claude (L.cu) and weather (L.wd): a range switch, one chart and six numbers. Loads after app.js.
   Claude history comes from the PC extension inside the usage message (field h) and is kept in localStorage.ch.
   Weather history is Open-Meteo's archive, summed up once a day into localStorage.wh. */
const Detail=(()=>{
const DAY=864e5,rng={cu:'week',wd:'week'},nf=n=>Math.round(n).toLocaleString('en-US'),avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null,sum=a=>a.reduce((s,v)=>s+(v||0),0);
const D=k=>new Date(k+'T12:00'),key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),add=(k,n)=>{const d=D(k);d.setDate(d.getDate()+n);return key(d)};
const f=(k,o)=>D(k).toLocaleDateString('en-US',o),md=k=>f(k,{month:'short',day:'numeric'}),mdy=k=>f(k,{month:'short',day:'numeric',year:'numeric'}),my=k=>f(k+'-01',{month:'short',year:'numeric'});
const seg=(t,o)=>`<div class=seg>${o.map(([k,l])=>`<button data-r=${k} class="${rng[t]==k?'on':''}">${l}</button>`).join('')}</div>`;
let tips=[]; // text for each step of the chart on screen; touching the chart shows it
const axis=(lo,hi,u)=>[hi,(lo+hi)/2,lo].map((v,i)=>`<u style="top:${i*50}%"><s>${Math.round(v)}${u}</s></u>`).join('');
const cap=a=>`<div class=cap>${a.map(x=>`<span>${x}</span>`).join('')}</div>`;
// a: [low, high, text, highlighted]; null = nothing recorded
function bars(a,lo,hi,u,labels,rest){tips=a.map(x=>x&&x[2]);const p=v=>(v-lo)/(hi-lo)*100;
 return `<div class=rdo data-d="${esc(rest)}">${esc(rest)}</div><div class="cht br">${axis(lo,hi,u)}<div class=bs>${a.map(x=>`<i>${x&&x[1]!=null?`<b class="${x[3]?'hi':''}" style="bottom:${p(x[0]).toFixed(1)}%;height:${Math.max(.8,p(x[1])-p(x[0])).toFixed(1)}%"></b>`:''}</i>`).join('')}</div></div>`+cap(labels)}
function lines(ss,lo,hi,u,labels,text,rest){tips=text;const n=ss[0].v.length,X=i=>(i/(n-1)*100).toFixed(2),Y=v=>(100-(v-lo)/(hi-lo)*100).toFixed(2);
 const path=v=>{let d='',pen=0,q=-9;v.forEach((y,i)=>{if(y==null)return;pen=i-q<=3;d+=(pen?'L':'M')+X(i)+' '+Y(y)+(pen?'':'h.01');q=i});return d}; // gaps over 3 hours stay gaps
 return `<div class=rdo data-d="${esc(rest)}">${esc(rest)}</div><div class="cht ln">${axis(lo,hi,u)}<svg viewBox="0 0 100 100" preserveAspectRatio=none>${ss.map(s=>`<path class="${s.c}" d="${path(s.v)}"/>`).reverse().join('')}</svg></div>`+cap(labels)}
const cells=a=>`<div class=six>${a.map(([l,v,n])=>cell(l,v,n)).join('')}</div>`;

// --- Claude ---
const num=s=>s?s.split(',').map(x=>x===''?null:+x):[];
const HR=h=>(h%12||12)+(h<12?' AM':' PM'),lim=v=>v>=1000?(v/100).toFixed(0)+' weekly limits':v>=100?(v/100).toFixed(1)+' weekly limits':(v>=10||!v?Math.round(v):v.toFixed(1))+'% of a weekly limit';
function claude(h){const r=rng.cu,c=h.c,u30=num(h.u),c30=c?num(c.d):[],td=h.day,y=+td.slice(0,4),mo=+td.slice(5,7),n0=y*12+mo-1,um=h.um||{},ym=i=>Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0');
 const first=c&&c.first||h.since,m0=c?+c.first.slice(0,4)*12+ +c.first.slice(5,7)-1:0,cm=c?num(c.m):[],chatsM=i=>c&&i>=m0?cm[i-m0]||0:0,pl=(n,w)=>nf(n)+' '+w+(n==1?'':'s');
 const ytdC=c?sum(cm.filter((_,i)=>i+m0>=y*12)):0,ytdU=sum(Object.keys(um).filter(k=>k.startsWith(y)).map(k=>um[k])),allU=sum(Object.values(um)),since='since '+mdy(h.since);
 const days=(a,b)=>Math.round((D(b)-D(a))/DAY)+1,later=(a,b)=>a>b?a:b,W={week:7,month:30,year:days(y+'-01-01',td),all:days(first,td)}[r];
 const from=add(td,1-W),uD=Math.min(W,days(h.since,td)),cD=c?Math.min(W,days(c.first,td)):W,cs=c&&(W<=30&&r!='year'?sum(c30.slice(-W)):r=='year'?ytdC:c.n),us=W<=30&&r!='year'?sum(u30.slice(-W)):r=='year'?ytdU:allU;
 let ch='';
 if(r=='week'){const a=num(h.p5),w=num(h.pw),n=a.length,t0=h.t0*36e5;hist().forEach(([t,v])=>{const i=Math.floor(t/36e5)-h.t0;if(i>=0&&i<n&&a[i]==null)a[i]=v});
  const lb=[];for(let i=0;i<7;i++)lb.push(new Date(t0+(i*24+12)*36e5).toLocaleDateString('en-US',{weekday:'short'}));
  const V=v=>v==null?null:cp(v);ch=lines([{c:'a',v:a.map(V)},{c:'wk',v:w.map(V)}],0,100,'%',lb,a.map((v,i)=>{const d=new Date(t0+i*36e5),l=d.toLocaleDateString('en-US',{weekday:'long'})+' '+HR(d.getHours());return v==null&&w[i]==null?l+': PC was off':`${l}: ${v==null?'':cp(v)+'% of 5-hour '+cw()}${v!=null&&w[i]!=null?', ':''}${w[i]==null?'':cp(w[i])+'% of week '+cw()}`}),days(h.since,td)<7?'Recording since '+md(h.since):'% '+cw()+', past 7 days');
  ch=ch.replace('</div><div class="cht','</div><div class=key><span>5-hour</span><span class=wk>Week</span></div><div class="cht')}
 else{const pc=!!c;let v,t,l;
  if(r=='month'){v=pc?c30.slice(-30):u30.slice(-30);t=v.map((x,i)=>{const k=add(td,i+1-v.length),u=u30[u30.length-v.length+i];return f(k,{weekday:'short',month:'short',day:'numeric'})+': '+(pc?pl(x||0,'chat'):'')+(u!=null?(pc?', ':'')+lim(u):'')});l=[md(add(td,1-v.length)),md(add(td,-Math.floor(v.length/2))),'Today']}
  else{const a=r=='year'?y*12:Math.max(pc?m0:+h.since.slice(0,4)*12+ +h.since.slice(5,7)-1,n0-59),b=r=='year'?y*12+11:Math.max(n0,a+2),is=[];for(let i=a;i<=b;i++)is.push(i);
   v=is.map(i=>i>n0?null:pc?chatsM(i):um[ym(i)]||0);t=is.map((i,j)=>v[j]==null?'':my(ym(i))+': '+(pc?pl(v[j],'chat'):'')+(um[ym(i)]!=null?(pc?', ':'')+lim(um[ym(i)]):''));l=r=='year'?['Jan','Apr','Jul','Oct','Dec']:[my(ym(a)),my(ym(b))]}
  const top=Math.max(pc?4:10,...v.map(x=>x||0)),st=Math.pow(10,Math.floor(Math.log10(top))),hi=[1,2,4,6,8,10].map(k=>k*st).find(k=>k>=top),mx=Math.max(...v.map(x=>x||0));
  ch=bars(v.map((x,i)=>x==null?null:[0,x,t[i],x>0&&i==v.lastIndexOf(mx)]),0,hi,pc?'':'%',l,(pc?'Chats started':'% of a weekly limit used')+(r=='month'?' per day':' per month'))}
 const bd=c&&(r=='year'?c.by:r=='all'?c.ba:null),win=r=='week'?7:30;let bk,bv;if(bd){bk=bd[0];bv=bd[1]}else{const a=c?c30.slice(-win):u30.slice(-win),m=Math.max(0,...a.map(x=>x||0)),i=a.lastIndexOf(m);if(m){bk=add(td,i+1-a.length);bv=m}}
 const P=v=>(v>=10||!v?Math.round(v):v.toFixed(1))+'%',a1=c?cs/cD:us/uD,small=v=>v<10?v.toFixed(1):nf(v),RN={week:'past 7 days',month:'past 30 days',year:'this year',all:'all time'}[r];
 const S=c?[['All time',nf(c.n)+'<u>chats</u>','since '+my(c.first.slice(0,7))],['This year',nf(ytdC)+'<u>chats</u>',ytdC&&c.n?Math.round(ytdC/c.n*100)+'% of all time':''],['Average a day',small(a1)+'<u>chats</u>',RN],
   ['Used per day',P(us/uD),'of a weekly limit'+(uD<W?', '+since:'')],['Busiest day',bk?nf(bv)+'<u>chats</u>':'–',bk?(r=='all'?mdy(bk):f(bk,{weekday:'short',month:'short',day:'numeric'})):''],['Streak',c.s[0]+'<u>'+(c.s[0]==1?'day':'days')+'</u>',`longest ${c.s[1]}. Most chats at ${HR(c.h)}`]]
  :[['All time',(allU/100).toFixed(1)+'<u>weeks</u>','of limit, '+since],['This year',(ytdU/100).toFixed(1)+'<u>weeks</u>','of limit'],['Average a day',P(a1),'of a weekly limit'],['Busiest day',bk?P(bv):'–',bk?md(bk):'']];
 return ch+cells(S)}
L.cu=async()=>{const d=await usage();lastU=d?d.t:0;let h=d&&d.h;try{if(h)localStorage.ch=JSON.stringify(h);else h=JSON.parse(localStorage.ch||'null')}catch{h=null}
 const [x,b]=useHead(d);return head('Claude limit '+cw(),x,b)+`<div class=dt><div class=lft><div class=seg>${[['','% left'],['1','% used']].map(([k,l])=>`<button data-u="${k}" class="${!!k==!!C.set.um?'on':''}">${l}</button>`).join('')}</div>${useBody(d)}</div><div class=rgt>${h?seg('cu',[['week','Week'],['month','Month'],['year','Year'],['all','All time']])+claude(h):'<p>History shows here once the Dash extension on your PC is version 1.2 or newer.</p>'}</div></div>`};

// --- weather ---
const R1=v=>v==null?null:Math.round(v*10)/10;
let whJob;
function past(s){const id=s.geo.lat+','+s.geo.lon+','+key(new Date());try{const w=JSON.parse(localStorage.wh||'null');if(w&&w.id==id)return Promise.resolve(w)}catch{}
 if(whJob&&whJob.id==id)return whJob.p;
 const td=key(new Date()),a=new Date();a.setFullYear(a.getFullYear()-10);
 const p=J(`https://archive-api.open-meteo.com/v1/archive?latitude=${s.geo.lat}&longitude=${s.geo.lon}&start_date=${key(a)}&end_date=${add(td,-1)}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=auto`).then(r=>{
  const q=r.daily,ds=q.time.map((t,i)=>[t,R1(q.temperature_2m_max[i]),R1(q.temperature_2m_min[i]),q.precipitation_sum[i]]).filter(x=>x[1]!=null&&x[2]!=null),doy=k=>{const e=D(td.slice(0,4)+k.slice(4));return Math.min(...[-365,0,365].map(o=>Math.abs((e-D(td))/DAY+o)))};
  const near=ds.filter(x=>doy(x[0])<=7),y={};ds.forEach(x=>{const k=x[0].slice(0,4);(y[k]=y[k]||[]).push(x)});
  const w={id,d:ds.slice(-400),nh:avg(near.map(x=>x[1])),nl:avg(near.map(x=>x[2])),n:ds.length,a0:ds[0][0],av:avg(ds.map(x=>(x[1]+x[2])/2)),rain:sum(ds.map(x=>x[3])),wet:ds.filter(x=>x[3]>=.01).length,
   y:Object.keys(y).map(k=>{const a=y[k],h=a.reduce((m,x)=>x[1]>m[1]?x:m),l=a.reduce((m,x)=>x[2]<m[2]?x:m);return[k,l[2],h[1],l[0],h[0],a.length]})};
  try{localStorage.wh=JSON.stringify(w)}catch{}return w});
 whJob={id,p};p.catch(()=>{if(whJob&&whJob.p==p)whJob=0});return p}
let nxc;function near(s){const k=s.geo.lat+','+s.geo.lon;if(!nxc||nxc.k!=k||Date.now()-nxc.t>18e5){nxc={k,t:Date.now(),p:J(`https://api.open-meteo.com/v1/forecast?latitude=${s.geo.lat}&longitude=${s.geo.lon}&hourly=temperature_2m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,weather_code&past_days=7&forecast_days=8&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=auto`)};nxc.p.catch(()=>nxc=0)}return nxc.p}
const T=v=>Math.round(v)+'°',inch=v=>v>0&&v<.1?'<0.1':v.toFixed(v<10?1:0);
const scale=a=>{const lo=Math.floor(Math.min(...a)/10)*10;let hi=Math.ceil(Math.max(...a)/10)*10;if((hi-lo)%20)hi+=10;return[lo,Math.max(hi,lo+20)]};
function weather(w,nx,now){const r=rng.wd,q=nx.daily,td=now.slice(0,10),mp=new Map((w?w.d:[]).map(x=>[x[0],x]));q.time.forEach((t,i)=>{if(t<=td&&q.temperature_2m_max[i]!=null)mp.set(t,[t,q.temperature_2m_max[i],q.temperature_2m_min[i],q.precipitation_sum[i]])});
 const all=[...mp.values()].sort((a,b)=>a[0]<b[0]?-1:1),Y=td.slice(0,4),yr=all.filter(x=>x[0].slice(0,4)==Y),wetN=a=>a.filter(x=>x[3]>=.01).length;let ds,ch;
 if(r!='next'&&r!='week'&&!w)return'<p>Past weather didn’t load. It tries again next time you open this.</p>';
 if(r=='next'){const i0=q.time.indexOf(td)+1;ds=q.time.slice(i0,i0+7).map((t,i)=>[t,q.temperature_2m_max[i+i0],q.temperature_2m_min[i+i0],q.precipitation_sum[i+i0],q.weather_code[i+i0],q.precipitation_probability_max[i+i0]]);
  const[lo,hi]=scale(ds.flatMap(x=>[x[1],x[2]]));ch=bars(ds.map(x=>[x[2],x[1],`${f(x[0],{weekday:'long'})}: ${wx(x[4])}, ${T(x[2])} to ${T(x[1])}, ${x[5]||0}% chance of rain or snow`]),lo,hi,'°',ds.map(x=>f(x[0],{weekday:'short'})),'Low to high, next 7 days')}
 else if(r=='week'){const H=nx.hourly,e=H.time.findIndex(t=>t>now),b=(e<0?H.time.length:e),a=Math.max(0,b-168),ts=H.time.slice(a,b),v=H.temperature_2m.slice(a,b),[lo,hi]=scale(v.filter(x=>x!=null));ds=all.slice(-7);
  const lb=[];for(let i=12;i<ts.length;i+=24)lb.push(f(ts[i].slice(0,10),{weekday:'short'}));ch=lines([{c:'a',v}],lo,hi,'°',lb,ts.map((t,i)=>f(t.slice(0,10),{weekday:'long'})+' '+HR(+t.slice(11,13))+': '+(v[i]==null?'–':T(v[i]))),'Temperature, past 7 days')}
 else if(r=='month'){ds=all.slice(-30);const[lo,hi]=scale(ds.flatMap(x=>[x[1],x[2]]));ch=bars(ds.map(x=>[x[2],x[1],`${f(x[0],{weekday:'short',month:'short',day:'numeric'})}: ${T(x[2])} to ${T(x[1])}${x[3]>=.01?', '+inch(x[3])+' in of rain or snow':''}`,x[0]==td]),lo,hi,'°',[md(ds[0][0]),md(ds[15]?ds[15][0]:td),'Today'],'Low to high, past 30 days')}
 else if(r=='year'){ds=yr;const m=[...Array(12)].map((_,i)=>yr.filter(x=>+x[0].slice(5,7)==i+1)),v=m.map(a=>a.length?[avg(a.map(x=>x[2])),avg(a.map(x=>x[1])),`${f(a[0][0],{month:'long'})}: average ${T(avg(a.map(x=>x[2])))} to ${T(avg(a.map(x=>x[1])))}, ${inch(sum(a.map(x=>x[3])))} in of rain or snow`,a[0][0].slice(0,7)==td.slice(0,7)]:null),[lo,hi]=scale(v.filter(Boolean).flatMap(x=>[x[0],x[1]]));ch=bars(v,lo,hi,'°',['Jan','Apr','Jul','Oct','Dec'],'Average low to high per month, '+Y)}
 else{const ys=w.y.map(x=>x.slice());const[lo,hi]=scale(ys.flatMap(x=>[x[1],x[2]]));ch=bars(ys.map(x=>[x[1],x[2],`${x[0]}${x[5]<360?' (part)':''}: ${T(x[1])} on ${md(x[3])}, ${T(x[2])} on ${md(x[4])}`,x[0]==Y]),lo,hi,'°',[ys[0][0],ys[ys.length-1][0]],'Coldest to hottest each year')}
 let hot,cold,av,rain,wet,n;if(r=='ten'){const h=w.y.reduce((m,x)=>x[2]>m[2]?x:m),l=w.y.reduce((m,x)=>x[1]<m[1]?x:m);hot=[h[4],h[2]];cold=[l[3],l[1]];av=w.av;rain=w.rain;wet=w.wet;n=w.n}
 else{const h=ds.reduce((m,x)=>x[1]>m[1]?x:m),l=ds.reduce((m,x)=>x[2]<m[2]?x:m);hot=[h[0],h[1]];cold=[l[0],l[2]];av=avg(ds.map(x=>(x[1]+x[2])/2));rain=sum(ds.map(x=>x[3]));wet=wetN(ds);n=ds.length}
 const dt=k=>r=='ten'?mdy(k):r=='week'||r=='next'?f(k,{weekday:'long'}):md(k),t=mp.get(td),RN={next:'next 7 days',week:'past 7 days',month:'past 30 days',year:'this year',ten:'past 10 years'}[r];
 const df=w&&t?Math.round((t[1]+t[2]-w.nh-w.nl)/2):0;
 return ch+cells([['Average',T(av),RN],['Hottest',T(hot[1]),dt(hot[0])],['Coldest',T(cold[1]),dt(cold[0])],['Rain and snow',inch(rain)+'<u>in</u>',`on ${nf(wet)} of ${nf(n)} days`],
  ...(w?[['Today vs usual',t?(df?Math.abs(df)+'°<u>'+(df>0?'warmer':'colder')+'</u>':'Normal'):'–',`usually ${T(w.nh)} high, ${T(w.nl)} low`],['This year',T(avg(yr.map(x=>(x[1]+x[2])/2))),`average, ${inch(sum(yr.map(x=>x[3])))} in of rain or snow`]]:[])])}
const safe=(...a)=>{try{return weather(...a)}catch{return'<p>History didn’t load. It tries again next time you open this.</p>'}};
L.wd=async()=>{const s=await geo(),[w,nx,old]=await Promise.all([forecast(s),near(s).catch(()=>null),past(s).catch(()=>null)]);domeSet(s,w);
 return head(wx(w.current.weather_code),esc(s.city))+`<div class=dt><div class=lft><div class=scene><div class=globe></div><div class=read>${temps(w)}</div><small class=gs></small><small class=osm>Map © OpenStreetMap</small></div>${hours(w)}</div><div class=rgt>${seg('wd',[['next','Next 7'],['week','Week'],['month','Month'],['year','Year'],['ten','10 years']])+(nx?safe(old,nx,w.current.time):'<p>History didn’t load. It tries again next time you open this.</p>')}</div></div>`};

// --- touch: pick a range, or slide along the chart to read it ---
const Z=$('#zoom');let on=0;
const read=e=>{const c=Z.querySelector('.cht'),o=Z.querySelector('.rdo');if(!c||!o||!tips.length)return;const r=c.getBoundingClientRect(),x=Math.max(0,Math.min(.9999,(e.clientX-r.left)/r.width)),br=c.classList.contains('br'),i=br?Math.floor(x*tips.length):Math.round(x*(tips.length-1));if(!tips[i])return;
 o.textContent=tips[i];o.classList.add('live');let m=c.querySelector('.cur');if(!m){m=document.createElement('em');m.className='cur';c.append(m)}m.style.left=(br?(i+.5)/tips.length:i/(tips.length-1))*100+'%'};
Z.addEventListener('pointerdown',e=>{if(e.target.closest('.cht')){on=1;read(e)}});Z.addEventListener('pointermove',e=>on&&read(e));
['pointerup','pointercancel'].forEach(n=>addEventListener(n,()=>{if(!on)return;on=0;const o=Z.querySelector('.rdo'),m=Z.querySelector('.cur');if(m)m.remove();if(o){o.textContent=o.dataset.d;o.classList.remove('live')}}));
const tap=x=>{const b=x.closest('.seg button'),el=Z.querySelector('.b');if(b&&b.dataset.u!=null){C.set.um=!!b.dataset.u;save();document.querySelectorAll('[data-f=um]').forEach(c=>c.checked=C.set.um);return uload()}if(b){rng[el.dataset.t]=b.dataset.r;return load(el)}if(x.closest('.scene'))zoomTo('dome')};
return{tap,rng}})();
