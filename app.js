'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const DEF={set:{city:'New York',ntfy:'',gid:'',nightFrom:22,nightTo:6},
 pages:[[{t:'clock',s:'l'},{t:'weather',s:'m'},{t:'cal',s:'m'}],[{t:'mail',s:'m'},{t:'feed',s:'l'}]],
 dock:[{i:'💡',l:'Lights',k:'shortcut',v:'Lights'},{i:'🎵',l:'Music',k:'url',v:'music://'},{i:'🏠',l:'Hook',k:'hook',v:'https://example.com/hook'}]};
const PRE={Dark:{bg:'#000000',tile:'#1c1c1e',text:'#ffffff',sub:'#8e8e93',accent:'#0a84ff'},Midnight:{bg:'#0b1020',tile:'#161d36',text:'#e8ecff',sub:'#8791b8',accent:'#7c9cff'},Forest:{bg:'#06100a',tile:'#10241a',text:'#e6f4ea',sub:'#7fa38c',accent:'#34c759'},Sunset:{bg:'#14080a',tile:'#2a1216',text:'#fff1e6',sub:'#c49a8a',accent:'#ff9f0a'},Light:{bg:'#f2f2f7',tile:'#ffffff',text:'#1c1c1e',sub:'#6e6e73',accent:'#007aff'}};
let C;try{C=JSON.parse(localStorage.c)}catch{}C=C||JSON.parse(JSON.stringify(DEF));
if(C.set.uauto==null)C.set.uauto=true;
if(!C.set.ushrunk){C.set.ushrunk=1;C.pages.forEach(p=>p.forEach(t=>{if(t.t=='usage')t.s='m'}));localStorage.c=JSON.stringify(C)}
if(!C.set.uadded){C.set.uadded=1;if(!C.pages.some(p=>p.some(t=>t.t=='usage')))C.pages.push([{t:'usage',s:'m'}]);localStorage.c=JSON.stringify(C)}if(!C.set.urefresh)C.set.urefresh=2;let uOpen=null;
const applyTheme=()=>{C.theme={...PRE.Dark,...C.theme};for(const k in C.theme)document.documentElement.style.setProperty('--'+k,C.theme[k])};applyTheme();
const save=()=>localStorage.c=JSON.stringify(C);
const J=async(u,o)=>{const r=await fetch(u,o);if(!r.ok)throw Error(r.status);return r.json()};

// Google: token lasts ~1h, so shortcut: re-tap a tile to sign in hourly (no refresh tokens without a server)
let tok;try{tok=JSON.parse(localStorage.g)}catch{}
const G=u=>{if(!C.set.gid)throw Error('gid');if(!tok||tok.e<Date.now())throw Error('signin');return J(u,{headers:{Authorization:'Bearer '+tok.t}})};
const signIn=()=>{const st=crypto.getRandomValues(new Uint32Array(2)).join('');localStorage.gs=st;
 location.href='https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:C.set.gid,redirect_uri:location.origin+location.pathname,response_type:'token',state:st,include_granted_scopes:'true',
  scope:'https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.readonly'});return new Promise(()=>{})};
{const h=new URLSearchParams(location.hash.slice(1));if(h.get('access_token')||h.get('error')){
 if(h.get('access_token')&&h.get('state')===localStorage.gs){tok={t:h.get('access_token'),e:Date.now()+h.get('expires_in')*1e3-6e4};localStorage.g=JSON.stringify(tok)}
 history.replaceState(null,'',location.pathname)}
 // usage results handed back by the userscript
 const us=h.get('usage');if(us){try{const v=JSON.parse(us);if(v&&v.t&&v.sites)localStorage.usage=JSON.stringify(v)}catch{}history.replaceState(null,'',location.pathname)}}

const wx=c=>c==0?'☀️':c<4?'⛅':c<50?'🌫':c<70?'🌧':c<80?'❄️':c<95?'🌧':'⛈';
const L={
 clock:()=>{const d=new Date(),z=C.set.tz;return `<div class=clk>${d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit',hour12:!C.set.h24,timeZone:z})}</div><div>${esc(C.set.city)} · ${d.toLocaleDateString([],{weekday:'long',month:'long',day:'numeric',timeZone:z})}</div>`},
 weather:async()=>{const s=C.set;
  if(s.geo?.q!==s.city){const r=(await J('https://geocoding-api.open-meteo.com/v1/search?count=1&name='+encodeURIComponent(s.city))).results?.[0];if(!r)throw Error('city not found');s.geo={q:s.city,lat:r.latitude,lon:r.longitude};save()}
  const w=await J(`https://api.open-meteo.com/v1/forecast?latitude=${s.geo.lat}&longitude=${s.geo.lon}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&timezone=auto`);
  if(w.timezone&&s.tz!==w.timezone){s.tz=w.timezone;save();document.querySelectorAll('.b[data-t=clock]').forEach(el=>el.innerHTML=L.clock())}
  return `<h3>${esc(s.city)}</h3><span class=big>${wx(w.current.weather_code)} ${Math.round(w.current.temperature_2m)}°F</span><p>H ${Math.round(w.daily.temperature_2m_max[0])}° · L ${Math.round(w.daily.temperature_2m_min[0])}°</p>`},
 cal:async()=>{const d=await G('https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=5&timeMin='+encodeURIComponent(new Date().toISOString()));
  return '<h3>Calendar</h3>'+(d.items.map(e=>{const t=e.start.dateTime?new Date(e.start.dateTime):new Date(e.start.date+'T00:00');
   return `<p><small>${t.toLocaleString([],e.start.dateTime?{weekday:'short',hour:'numeric',minute:'2-digit'}:{weekday:'short'})}</small>${esc(e.summary||'(no title)')}</p>`}).join('')||'<p>Nothing upcoming</p>')},
 mail:async()=>{const B='https://gmail.googleapis.com/gmail/v1/users/me/';
  const [lb,ls]=await Promise.all([G(B+'labels/INBOX'),G(B+'messages?labelIds=INBOX&labelIds=UNREAD&maxResults=4')]);
  const ms=await Promise.all((ls.messages||[]).map(m=>G(`${B}messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`)));
  const h=(m,n)=>m.payload.headers.find(x=>x.name==n)?.value||'';
  return `<h3>Mail · ${lb.messagesUnread} unread</h3>`+ms.map(m=>`<p><small>${esc(h(m,'From').replace(/<.*/,''))}</small>${esc(h(m,'Subject'))}</p>`).join('')},
 feed:async()=>{if(!C.set.ntfy)throw Error('ntfy');
  const t=await(await fetch('https://ntfy.sh/'+encodeURIComponent(C.set.ntfy)+'/json?poll=1&since=24h')).text();
  const ev=t.trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(e=>e.event=='message').slice(-6).reverse();
  return '<h3>Feed</h3>'+(ev.map(e=>`<p><small>${new Date(e.time*1e3).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}</small>${esc((e.title?e.title+': ':'')+e.message)}</p>`).join('')||'<p>Nothing new</p>')}
,usage:async()=>{let note='';const t=!C.set.ntfy?'':await(await fetch('https://ntfy.sh/'+encodeURIComponent(C.set.ntfy+'-usage')+'/json?poll=1&since=all')).text();
  const m=t.trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(e=>e.event=='message').pop();
  const head=d=>`<h3>AI usage${d&&d.t?' · '+new Date(d.t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):''}<button class=ur>↻</button></h3>`;
  let d=m?JSON.parse(m.message):null;try{const l=JSON.parse(localStorage.usage||'null');if(l&&(!d||l.t>d.t))d=l}catch{}
  if(!d)note=C.set.ntfy||C.set.uipad?'<p>No data yet. Tap ↻ to check.</p>':'<p>Long-press, tap this tile and set an ntfy topic to start.</p>';
  else if(Object.values(d.sites).some(s=>s.bg))note='<button class=uv>Visible check</button>';
  d=d||{t:0,sites:{claude:{}}};const pct=x=>Math.max(0,Math.min(100,+(x&&x.left)||0));
  const ring=(r,x,cls)=>{const c=2*Math.PI*r;return `<circle r=${r} class="trk ${cls}"/>`+(x?`<circle r=${r} class="val ${cls}${pct(x)<20?' low':''}" stroke-dasharray="${c*pct(x)/100} ${c}"/>`:'')};
  const line=(n,x)=>`<p><small>${n}</small>${x?`${pct(x)}% left${x.reset?' · resets '+esc(x.reset):''}`:'n/a'}</p>`;
  return head(d)+note+'<div class=dials>'+Object.entries(d.sites).map(([k,s])=>`<div class="dial${uOpen==k?' open':''}" data-k="${esc(k)}">
   <svg viewBox="-50 -50 100 100">${ring(43,s.h5,'o')}${ring(30,s.week,'i')}<text dy=".35em">${s.err?'⚠':s.h5?pct(s.h5)+'%':'–'}</text></svg><b>${esc({claude:'Claude'}[k]||k)}</b>
   <div class=det>${s.err?`<p>⚠ ${esc(s.err)}</p>`:line('5 hour',s.h5)+line('Week',s.week)}${d.t?`<p><small>Checked</small>${new Date(d.t).toLocaleString([],{weekday:'short',hour:'numeric',minute:'2-digit'})}</p>`:''}</div></div>`).join('')+'</div>'}
};
const ERR={signin:'<p class=si>Tap to sign in to Google</p>',401:'<p class=si>Tap to sign in to Google</p>',gid:'<p>Set Google client ID in ⚙ Config</p>',ntfy:'<p>Set ntfy topic in ⚙ Config</p>'};
async function load(el){try{el.innerHTML=await L[el.dataset.t]()}catch(e){el.innerHTML=ERR[e.message]||'<p>⚠ '+esc(e.message)+'</p>'}}
const refresh=()=>document.querySelectorAll('.b').forEach(load);

const FLD={weather:[['city','City']],clock:[['h24','24-hour clock','check']],cal:[['gid','Google client ID']],mail:[['gid','Google client ID']],feed:[['ntfy','ntfy topic']],usage:[['ntfy','ntfy topic'],['uauto','Auto-check','check'],['urefresh','Check every (minutes)','num'],['uipad','Check on this iPad (Userscripts) instead of PC','check']]};
const back=t=>(FLD[t]||[]).map(([k,l,ty])=>ty=='check'?`<label><input type=checkbox data-f=${k} ${C.set[k]?'checked':''}> ${l}</label>`:`<label>${l}<input data-f=${k} ${ty=='num'?'type=number min=1 inputmode=numeric':''} value="${esc(C.set[k]||'')}"></label>`).join('')
 +(t=='weather'?'<button class=loc>📍 Use my location</button>':'')+(t=='cal'||t=='mail'?'<button class=gsi>Sign in to Google</button>':'')+'<button class=ok>Done</button>';
const idx=()=>Math.round($('#pages').scrollLeft/$('#pages').clientWidth)||0;
const dots=()=>document.querySelectorAll('#dots b').forEach((d,i)=>d.classList.toggle('on',i==idx()));
function render(){
 $('#pages').innerHTML=C.pages.map((p,pi)=>`<section>${p.map((t,i)=>`<div class="tile ${t.s}" data-p=${pi} data-i=${i}><i class=rm>✕</i><i class=sz>⤢</i><div class=in><div class=f><div class=b data-t=${t.t}></div></div><div class='f bk'>${back(t.t)}</div></div></div>`).join('')}</section>`).join('');
 $('#dots').innerHTML=C.pages.map(()=>'<b></b>').join('');
 $('#dock').innerHTML=C.dock.map((b,i)=>`<button data-k=${i}><span>${esc(b.i)}</span><small>${esc(b.l)}</small></button>`).join('');
 dots();refresh()}
$('#pages').onscroll=dots;

const edit=on=>{document.body.classList.toggle('edit',on);$('#bar').hidden=!on;if(!on){$('#card').hidden=true;document.querySelectorAll('.flipped').forEach(t=>t.classList.remove('flipped'));refresh()}};
function fire(b){if(b.k=='hook')fetch(b.v,{method:'POST',mode:'no-cors'}).catch(()=>{});
 else location.href=b.k=='shortcut'?'shortcuts://run-shortcut?name='+encodeURIComponent(b.v):b.v}
function editBtn(i){const b=C.dock[i]||{i:'⭐',l:'',k:'url',v:''},c=$('#card');
 c.innerHTML=`<input id=ci value="${esc(b.i)}" maxlength=4 placeholder=Icon><input id=cl placeholder=Label value="${esc(b.l)}"><select id=ck>${['url','shortcut','hook'].map(k=>`<option ${k==b.k?'selected':''}>${k}</option>`).join('')}</select><input id=cv placeholder="URL / Shortcut name / webhook URL" value="${esc(b.v)}"><div><button id=cs>Save</button><button id=cd>Delete</button><button id=cx>Cancel</button></div>`;
 c.hidden=false;c.style.animation='none';c.offsetWidth;c.style.animation='';
 const done=()=>{c.hidden=true;save();render()};
 $('#cs').onclick=()=>{if(!$('#ci').value)return;C.dock[i]={i:$('#ci').value,l:$('#cl').value,k:$('#ck').value,v:$('#cv').value};done()};
 $('#cd').onclick=()=>{if(C.dock[i])C.dock.splice(i,1);done()};
 $('#cx').onclick=()=>c.hidden=true}

$('#app').addEventListener('click',e=>{
 const ed=document.body.classList.contains('edit'),tl=e.target.closest('.tile'),bt=e.target.closest('#dock button');
 if(bt)return ed?editBtn(+bt.dataset.k):fire(C.dock[+bt.dataset.k]);
 if(!tl)return;
 const a=C.pages[tl.dataset.p],i=+tl.dataset.i;
 if(lm){lm=0;return}
 if(ed){const x=e.target;
  if(x.closest('.rm'))a.splice(i,1);else if(x.closest('.sz'))a[i].s='sml'['sml'.indexOf(a[i].s)+1]||'s';
  else if(x.closest('.ok')){tl.classList.remove('flipped');save();refresh();return}
  else if(x.closest('.loc')){const btn=x.closest('.loc');btn.textContent='Locating…';
   if(!navigator.geolocation)return btn.textContent='📍 Use my location',alert('Location not available in this browser');
   return navigator.geolocation.getCurrentPosition(async p=>{const lat=p.coords.latitude,lon=p.coords.longitude;let n='My location';
    try{const r=await Promise.race([new Promise((_,no)=>setTimeout(no,5e3)),J(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`)]);n=r.city||r.locality||n}catch{}
    try{C.set.city=n;C.set.geo={q:n,lat,lon};save();const ci=tl.querySelector('[data-f=city]');if(ci)ci.value=n;refresh()}finally{btn.textContent='📍 Use my location'}},
    er=>{btn.textContent='📍 Use my location';alert('Location failed: '+er.message+(er.code==1?'\nAllow it in Settings → Privacy & Security → Location Services → Safari Websites (While Using).':''))},
    {timeout:15000,maximumAge:6e5})}
  else if(x.closest('.gsi'))return signIn().catch(er=>alert('Sign-in failed: '+er.message));
  else if(x.closest('.bk'))return;
  else return tl.classList.add('flipped');
  save();render()}
 else if(e.target.closest('.ur'))runUsage();
 else if(e.target.closest('.uv'))runUsage(true);
 else if(e.target.closest('.dial')){const k=e.target.closest('.dial').dataset.k;uOpen=uOpen==k?null:k;
  document.querySelectorAll('.dial').forEach(d=>d.classList.toggle('open',d.dataset.k==uOpen))}
 else if(tl.querySelector('.si'))signIn().then(refresh,e=>alert('Sign-in failed: '+e.message))});
$('#addT').onclick=()=>{const t=prompt('Tile: '+Object.keys(L).join(', '));if(L.hasOwnProperty(t)){C.pages[idx()].push({t,s:'m'});save();render()}};
$('#delP').onclick=()=>{const i=idx();if(C.pages.length<2)return alert('Can\'t delete the last page');
 if(C.pages[i].length&&!confirm(`Delete page ${i+1} and its ${C.pages[i].length} tile(s)?`))return;C.pages.splice(i,1);save();render();$('#pages').scrollTo({left:Math.max(0,i-1)*$('#pages').clientWidth})};
$('#addP').onclick=()=>{C.pages.push([]);save();render();$('#pages').scrollTo({left:1e5})};
$('#addB').onclick=()=>editBtn(C.dock.length);
$('#done').onclick=()=>edit(false);
const show=d=>d.showModal?d.showModal():d.setAttribute('open',''),hide=d=>d.close?d.close():d.removeAttribute('open');
$('#cfg').onclick=()=>{$('#ta').value=JSON.stringify(C,null,1);show($('#dlg'))};
$('#ccan').onclick=()=>hide($('#dlg'));
$('#csave').onclick=()=>{
 try{const n=JSON.parse($('#ta').value);if(!n.set||!Array.isArray(n.pages)||!Array.isArray(n.dock))throw 0;C=n;applyTheme();save();render();hide($('#dlg'))}catch{alert('Invalid config')}};

// long-press to enter edit mode; drag a tile onto another on the same page to reorder (shortcut: no cross-page drag, use ⚙ JSON)
let lp,drag,o0,lm;
$('#pages').addEventListener('input',e=>{const k=e.target.dataset.f;if(k){C.set[k]=e.target.type=='checkbox'?e.target.checked:e.target.value;save()}});
$('#pages').addEventListener('pointerdown',e=>{lm=0;const t=e.target.closest('.tile');if(!t||e.target.closest('.rm,.sz,.bk'))return;
 if(!document.body.classList.contains('edit')){o0=[e.clientX,e.clientY];lp=setTimeout(()=>{edit(true);lm=1},600);return}
 if(drag)return;drag={t,x:e.clientX,y:e.clientY};t.setPointerCapture(e.pointerId);t.classList.add('drag')});
$('#pages').addEventListener('pointermove',e=>{
 if(lp&&Math.hypot(e.clientX-o0[0],e.clientY-o0[1])>10)clearTimeout(lp);
 if(drag){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.m=1;drag.t.style.transform=`translate(${e.clientX-drag.x}px,${e.clientY-drag.y}px)`}});
$('#pages').addEventListener('pointercancel',()=>{clearTimeout(lp);if(drag){drag.t.style.transform='';drag.t.classList.remove('drag');drag=null}});
['pointerup'].forEach(n=>$('#pages').addEventListener(n,e=>{clearTimeout(lp);if(lm&&!drag)setTimeout(()=>lm=0,100);if(!drag)return;
 const {t}=drag;if(drag.m){lm=1;setTimeout(()=>lm=0,100)}drag=null;t.style.transform='';t.classList.remove('drag');
 t.style.visibility='hidden';const o=document.elementFromPoint(e.clientX,e.clientY)?.closest('.tile');t.style.visibility='';
 if(o&&o!==t&&o.dataset.p==t.dataset.p){const a=C.pages[t.dataset.p],[m]=a.splice(+t.dataset.i,1);a.splice(+o.dataset.i,0,m);save();render()}}));

const TN=[['bg','Background'],['tile','Tiles'],['text','Text'],['sub','Secondary text'],['accent','Accent']];
function themeUI(){$('#pre').innerHTML=Object.keys(PRE).map(n=>`<button data-n=${n}>${n}</button>`).join('');
 $('#cols').innerHTML=TN.map(([k,l])=>`<label>${l}<input type=color data-c=${k} value=${C.theme[k]}></label>`).join('')}
$('#tdone').onclick=()=>hide($('#tdlg'));
$('#thm').onclick=()=>{themeUI();show($('#tdlg'))};
$('#tdlg').addEventListener('click',e=>{const n=e.target.dataset.n;if(n){C.theme={...PRE[n]};applyTheme();save();themeUI()}});
$('#tdlg').addEventListener('input',e=>{const k=e.target.dataset.c;if(k){C.theme[k]=e.target.value;applyTheme();save()}});

// AI usage: ask for a fresh check (PC agent via ntfy, or this iPad's Safari loop), then re-read results
addEventListener('dashbgdone',()=>{try{const v=JSON.parse(document.documentElement.dataset.dashbgres);if(v&&v.t&&v.sites)localStorage.usage=JSON.stringify(v)}catch{}
 document.querySelectorAll('.b[data-t=usage]').forEach(load)});
function runUsage(visible){if(!C.set.ntfy&&!C.set.uipad)return;localStorage.ul=Date.now(); // persisted: the iPad loop reloads this page
 document.querySelectorAll('.b[data-t=usage] h3').forEach(h=>h.firstChild.textContent='AI usage · checking… ');
 if(C.set.uipad){const u='https://claude.ai/settings/usage#dashrun='+encodeURIComponent(C.set.ntfy),d=document.documentElement;
  if(!navigator.standalone){if(+d.dataset.dashus>=11&&!visible)return dispatchEvent(new Event('dashbg'));
   if(d.dataset.dashus){d.dataset.dashtopic=C.set.ntfy||'';return dispatchEvent(new Event('dashrun'))}
   return alert('The Dash AI usage script is not running in this Safari tab.\n\n1. Reinstall it from '+location.origin+location.pathname+'dash-usage.user.js (puzzle icon → Userscripts → Install, version 11).\n2. Settings → Apps → Safari → Extensions → Userscripts: allow on alexunderscorem.github.io and claude.ai.\n3. Reload this page and tap ↻ again.')}
  // Safari extensions don't run inside Home Screen apps; x-safari- opens real Safari on iPadOS 17+ only
  location.href='x-safari-'+u;setTimeout(()=>{if(!document.hidden)alert('Checking on the iPad needs Safari. Open the dashboard in a Safari tab:\n'+location.origin+location.pathname+'\nthen tap ↻ there.')},2500)}
 else{fetch('https://ntfy.sh/'+encodeURIComponent(C.set.ntfy+'-run'),{method:'POST',body:'run'}).catch(()=>{});
  setTimeout(()=>document.querySelectorAll('.b[data-t=usage]').forEach(load),6e4)}}
setInterval(()=>{if(!C.set.uauto||(C.set.uipad&&!(+document.documentElement.dataset.dashus>=11))||document.hidden||document.body.classList.contains('edit')||!document.querySelector('.b[data-t=usage]'))return;
 if(Date.now()-(+localStorage.ul||0)>=Math.max(1,+C.set.urefresh||2)*6e4)runUsage()},15e3);

// night dimming + small random drift each minute against burn-in
const rnd=()=>Math.round(Math.random()*16-8);
function tick(){const h=new Date().getHours(),{nightFrom:a,nightTo:b}=C.set;
 document.body.classList.toggle('night',a>b?h>=a||h<b:h>=a&&h<b);
 $('#app').style.transform=`translate(${rnd()}px,${rnd()}px)`}
const wl=async()=>{try{await navigator.wakeLock?.request('screen')}catch{}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden){wl();refresh()}});
setInterval(()=>document.querySelectorAll('.b[data-t=clock]').forEach(el=>{const h=L.clock();if(el.innerHTML!==h)el.innerHTML=h}),1e3);
setInterval(tick,6e4);setInterval(refresh,3e5);
render();tick();wl();
