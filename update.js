'use strict';
/* Loads last. 1. Newer version on the site: fetch it past every cache and reload at a quiet moment. 2. In Safari on an iPhone or iPad: keep the setup in the address, because Add to Home Screen saves the address but not what Safari stored. */
(()=>{
const V=+/v=(\d+)/.exec(document.querySelector('script[src^="app.js"]').src)[1],T0=Date.now(),line=document.createElement('p');let last=0,want=0,job=0;
document.addEventListener('pointerdown',()=>last=Date.now(),true);document.addEventListener('keydown',()=>last=Date.now(),true);
const open=()=>{const a=document.activeElement;return /^(INPUT|TEXTAREA|SELECT)$/.test((a||{}).nodeName)||!!document.querySelector('dialog[open],.g-fo,.g-b [data-ga=cancel],.flipped,#gxq,#grs,#bp:not([hidden]),#gro:not([hidden]),#g-w:not([hidden])')||document.body.classList.contains('edit')||!!(window.Focus&&Focus.on())||document.body.classList.contains('pf-on')||!!(window.PForm&&PForm.busy&&PForm.busy())||!$('#card').hidden||[...document.querySelectorAll('.g-b textarea,.g-b input:not([type=checkbox])')].some(x=>x.value&&x.value!=x.defaultValue)||typeof Beat!='undefined'&&Beat.Ear&&Beat.Ear.st!='off'};
const say=t=>line.textContent=`Version ${V}. ${t}`;
async function look(now){if(job||document.hidden)return;job=1;try{
 const r=await fetch(location.pathname+'?now='+Date.now(),{cache:'no-store'}),m=r.ok&&/app\.js\?v=(\d+)/.exec(await r.text());if(!m)throw 0;want=+m[1];say(want>V?'A newer one is ready.':'You have the latest.');if(want>V)await go(now)}
 catch{say('Could not check for a newer one.')}finally{job=0}}
// right after opening, or when nobody has touched it for a minute. Never twice in ten minutes for the same version, so it can't loop
async function go(now){const k=sessionStorage.up||'',[v,t]=k.split(' ');if(!now&&(open()||Date.now()-T0>15e3&&Date.now()-last<6e4||+v==want&&Date.now()-t<6e5))return;
 sessionStorage.up=want+' '+Date.now();const u=location.href.split('#')[0],h=await(await fetch(u,{cache:'reload'})).text();
 await Promise.all([...h.matchAll(/(?:src|href)="([\w.]+\?v=\d+)"/g)].map(x=>fetch(x[1]).catch(()=>{})));if(!now&&open())return;sessionStorage.upp=idx();location.reload()}
if(sessionStorage.upp){const p=$('#pages'),i=+sessionStorage.upp;delete sessionStorage.upp;p.style.scrollBehavior='auto';p.scrollLeft=i*p.clientWidth;p.style.scrollBehavior=''}
setTimeout(look,1200);setInterval(()=>look(),6e5);setInterval(()=>{if(want>V)look()},6e4);document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(look,500)});addEventListener('pageshow',e=>{if(e.persisted)look()});
// Config: which version this is, and a button to get the newest
const m=$('#dlg menu'),b=document.createElement('button');line.className='ver';b.textContent='Update';b.onclick=async()=>{b.textContent='Checking';await look(1);b.textContent='Update'};say('');m.before(line);m.prepend(b);
if(!solo){const c=document.createElement('button');c.textContent='Copy';c.onclick=()=>{const t=$('#ta'),ok=()=>{c.textContent='Copied';setTimeout(()=>c.textContent='Copy',2e3)},old=()=>{t.focus();t.setSelectionRange(0,t.value.length);if(document.execCommand('copy'))ok()};navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t.value).then(ok,old):old()};m.prepend(c)}
if(navigator.standalone===false&&!solo){let s='',t=0;const put=()=>{t=0;if(location.hash&&!/^#set=/.test(location.hash)||!(C.set.gid||C.set.sid||C.set.ntfy))return;
  const q=['gid','sid'].filter(k=>C.set[k]).map(k=>k+'='+encodeURIComponent(C.set[k])).join('&'),e=(g,p)=>encodeURIComponent(JSON.stringify({...C,...(g?{goals:Goals.export()}:{}),...(p?{plan:p}:{})}));let h=e(1);if(h.length>12e3)h=e(0);
  // the plan too, whole or without the blocks that can be placed again, as long as it all stays short
  else if(window.Plan&&Plan.export&&Plan.data&&Plan.data.set.on){const p=Plan.export(),a=e(1,p);if(a.length<=12e3)h=a;else if(p.blks){const b=e(1,{...p,slim:1,blks:p.blks.filter(b=>b.lock||b.st)});if(b.length<=12e3)h=b}}
  const u=location.pathname+(q?'?'+q:'')+(h.length<3e4?'#set='+h:'');if(u!=s){s=u;history.replaceState(null,'',u)}},soon=()=>{clearTimeout(t);t=setTimeout(put,800)};
 soon();setInterval(put,3e3);if(window.Goals)Goals.on(soon);if(window.Plan&&Plan.on)Plan.on(soon)}
})();
