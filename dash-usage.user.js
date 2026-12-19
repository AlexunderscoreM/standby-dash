// ==UserScript==
// @name         Dash AI usage
// @description  Reads 5-hour and weekly usage from Claude, then posts it to ntfy for the dashboard.
// @version      11
// @match        https://alexunderscorem.github.io/standby-dash/*
// @match        https://claude.ai/*
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.xmlHttpRequest
// @run-at       document-start
// ==/UserScript==
(async()=>{
const STEPS=[['claude','https://claude.ai/settings/usage']];
const DASH='https://alexunderscorem.github.io/standby-dash/';
// same parser as pc-agent/usage.js
function parse(text){const L=text.split('\n').map(s=>s.trim()).filter(Boolean);
 const find=re=>{for(let i=0;i<L.length;i++){if(!re.test(L[i]))continue;let left=null,reset=null;
  for(const l of L.slice(i,i+8)){const p=l.match(/(\d+(?:\.\d+)?)\s*%\s*(used|left|remaining)?/i);
   if(p&&left==null)left=/used/i.test(p[2]||'')?100-+p[1]:+p[1];
   const r=l.match(/resets?\s*(?:in|at|on)?\s*(.+)/i);if(r&&!reset)reset=r[1]}
  if(left!=null)return{left:Math.round(left),reset}}return null};
 return{h5:find(/\b5[\s-]?h(ou)?r?\b|session/i),week:find(/week/i)}}

const save=S=>Promise.resolve(GM.setValue('dash',S?JSON.stringify(S):''));
// on the dashboard: announce we're installed, and start a run when it asks (no reliance on the URL hash)
if(location.host.endsWith('github.io')){const mark=()=>document.documentElement.dataset.dashus='11'; // <html> may not exist yet at document-start
 document.documentElement?mark():document.addEventListener('readystatechange',mark,{once:true});
 // quiet check: ask Claude's own usage endpoint from here, no page change. Works only if Safari sends the claude.ai login with it.
 const xhr=url=>new Promise((ok,no)=>GM.xmlHttpRequest({method:'GET',url,headers:{Accept:'application/json'},timeout:15e3,onload:ok,onerror:()=>no(Error('network error')),ontimeout:()=>no(Error('timed out'))}));
 const js=r=>{if(r.status==401||r.status==403)throw Error('Claude refused ('+r.status+'): Safari did not send your login with the quiet request');
  if(r.status!=200)throw Error('Claude said '+r.status);try{return JSON.parse(r.responseText)}catch{throw Error('Claude sent a web page instead of data (login or bot check)')}};
 const fmt=iso=>{if(!iso)return null;const d=new Date(iso),m=Math.round((d-Date.now())/6e4);
  return m<=0?'now':m<1440?`in ${Math.floor(m/60)} hr ${m%60} min`:d.toLocaleString([],{weekday:'short',hour:'numeric',minute:'2-digit'})};
 const conv=x=>x&&x.utilization!=null?{left:Math.round(100-x.utilization),reset:fmt(x.resets_at)}:null;
 addEventListener('dashbg',async()=>{let res;
  try{if(!GM.xmlHttpRequest)throw Error('Userscripts did not allow background requests');
   const orgs=js(await xhr('https://claude.ai/api/organizations'));res={err:'no usage data in Claude response',bg:1};
   for(const o of orgs){const u=await xhr('https://claude.ai/api/organizations/'+encodeURIComponent(o.uuid)+'/usage');if(u.status!=200)continue;
    const j=js(u);if(j.five_hour||j.seven_day){res={h5:conv(j.five_hour),week:conv(j.seven_day)};break}}}
  catch(e){res={err:e.message,bg:1}}
  document.documentElement.dataset.dashbgres=JSON.stringify({t:Date.now(),sites:{claude:res}});dispatchEvent(new Event('dashbgdone'))});
 return addEventListener('dashrun',async()=>{const topic=document.documentElement.dataset.dashtopic||'';
  await save({i:0,nav:0,topic,t:Date.now(),sites:{}});location.href=DASH+'go.html#'+encodeURIComponent(STEPS[0][1])})}
let S;try{S=JSON.parse(await GM.getValue('dash','')||'null')}catch{}
const h=new URLSearchParams(location.hash.slice(1));
if(h.has('dashrun')){S={i:0,nav:0,topic:h.get('dashrun'),t:Date.now(),sites:{}};await save(S)}
if(!S||Date.now()-S.t>5*60e3)return; // no run in progress (or an abandoned one)
const banner=t=>{const f=()=>{let b=document.getElementById('dashb');if(!b){b=document.createElement('div');b.id='dashb';
  // small see-through pill at the bottom; taps pass through to the page (except the tap-to-continue case)
  b.style.cssText='position:fixed;bottom:110px;left:50%;transform:translateX(-50%);max-width:80%;z-index:2147483647;padding:6px 12px;border-radius:14px;font:13px -apple-system,sans-serif;background:#0a84ffb3;color:#fff;text-align:center;pointer-events:none';
  document.documentElement.appendChild(b)}b.textContent=t};document.documentElement?f():addEventListener('DOMContentLoaded',f)};
banner(`Dash: reading usage ${S.i+1}/${STEPS.length} (${STEPS[S.i][0]})…`);
// navigate on; if the page is still here after 6 s, say so and let a tap continue
const go=async u=>{S.nav=S.i;try{await save(S)}catch(e){banner('Dash: could not save progress: '+e.message);return}
 location.href=u;setTimeout(()=>{banner('Dash: stuck here. Tap this bar to continue to '+new URL(u).host);const b=document.getElementById('dashb');b.style.pointerEvents='auto';b.onclick=()=>location.href=u},6000)};
async function next(r){S.sites[STEPS[S.i][0]]=r;banner(r.err?'Dash: '+STEPS[S.i][0]+': '+r.err:'Dash: got '+STEPS[S.i][0]+', moving on…');S.i++;
 if(S.i<STEPS.length)return go(STEPS[S.i][1]);
 await save(null);const data=JSON.stringify({t:Date.now(),sites:S.sites});
 banner('Dash: '+Object.entries(S.sites).map(([k,s])=>k+': '+(s.err||((s.h5?s.h5.left+'% left (5h)':'')+(s.week?', '+s.week.left+'% (week)':'')))).join(' · ')+' — returning…');
 // results ride back in the URL so the dashboard gets them even if ntfy can't be reached from this page
 let done=false;const back=()=>{if(done)return;done=true;setTimeout(()=>location.href=DASH+'#usage='+encodeURIComponent(data),2000)};
 setTimeout(back,4000);const url='https://ntfy.sh/'+encodeURIComponent(S.topic+'-usage');
 if(!S.topic)back();else try{if(GM.xmlHttpRequest)GM.xmlHttpRequest({method:'POST',url,data,onload:back,onerror:back});else fetch(url,{method:'POST',body:data}).finally(back)}catch{back()}}
try{
const u=STEPS[S.i][1];
// any page on the step's site is fine (sites redirect client-side); the loop below finds Usage from there
if(/\/(login|auth|signin)/i.test(location.pathname))return next({err:'logged out: log in to '+location.host+' in Safari'});
if(location.host!==new URL(u).host)return S.nav===S.i?next({err:'redirected away to '+location.host+' (logged out?)'}):go(u);
// if the site lands somewhere else, tap a "Usage" button/tab
const clickUsage=()=>{const el=[...document.querySelectorAll('a,button,[role=tab],[role=menuitem],[role=button],[role=link]')]
 .find(e=>/^\s*usage(\s+limits?)?\s*$/i.test(e.innerText||e.textContent||''));if(el){el.click();return true}};
for(let n=0;n<30;n++){await new Promise(r=>setTimeout(r,1000));
 const r=parse(document.body?.innerText||'');if(r.h5||r.week)return next(r);
 if(n>=3&&n%3==0){if(clickUsage())banner('Dash: opening Usage…');}}
next({err:'no usage found on '+u+' (logged out, or page changed)'});
}catch(e){banner('Dash error: '+e.message)}
})();
