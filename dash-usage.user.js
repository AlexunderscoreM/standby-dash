// ==UserScript==
// @name         Dash AI usage
// @description  Reads 5-hour and weekly usage from Claude, ChatGPT (Codex) and Gemini, then posts it to ntfy for the dashboard.
// @version      2
// @match        https://claude.ai/*
// @match        https://chatgpt.com/*
// @match        https://gemini.google.com/*
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.xmlHttpRequest
// @run-at       document-start
// ==/UserScript==
(async()=>{
const STEPS=[['claude','https://claude.ai/settings/usage'],['chatgpt','https://chatgpt.com/codex/settings/usage'],
 ['gemini','https://gemini.google.com/app']]; // shortcut: no known Gemini usage page; update this URL once found
const DASH='https://alexunderscorem.github.io/standby-dash/';
// same parser as pc-agent/usage.js
function parse(text){const L=text.split('\n').map(s=>s.trim()).filter(Boolean);
 const find=re=>{for(let i=0;i<L.length;i++){if(!re.test(L[i]))continue;let left=null,reset=null;
  for(const l of L.slice(i,i+8)){const p=l.match(/(\d+(?:\.\d+)?)\s*%\s*(used|left|remaining)?/i);
   if(p&&left==null)left=/used/i.test(p[2]||'')?100-+p[1]:+p[1];
   const r=l.match(/resets?\s*(?:in|at|on)?\s*(.+)/i);if(r&&!reset)reset=r[1]}
  if(left!=null)return{left:Math.round(left),reset}}return null};
 return{h5:find(/\b5[\s-]?h(ou)?r?\b|session/i),week:find(/week/i)}}

const save=S=>GM.setValue('dash',S?JSON.stringify(S):'');
let S;try{S=JSON.parse(await GM.getValue('dash','')||'null')}catch{}
const h=new URLSearchParams(location.hash.slice(1));
if(h.has('dashrun')){S={i:0,nav:0,topic:h.get('dashrun'),t:Date.now(),sites:{}};await save(S)}
if(!S||Date.now()-S.t>5*60e3)return; // no run in progress (or an abandoned one)
const banner=t=>{const f=()=>{let b=document.getElementById('dashb');if(!b){b=document.createElement('div');b.id='dashb';
  b.style.cssText='position:fixed;top:0;left:0;right:0;z-index:2147483647;padding:14px;font:18px -apple-system,sans-serif;background:#0a84ff;color:#fff;text-align:center';
  document.documentElement.appendChild(b)}b.textContent=t};document.documentElement?f():addEventListener('DOMContentLoaded',f)};
banner(`Dash: reading usage ${S.i+1}/${STEPS.length} (${STEPS[S.i][0]})…`);
const go=u=>{S.nav=S.i;save(S).then(()=>location.href=u)};
async function next(r){S.sites[STEPS[S.i][0]]=r;banner(r.err?'Dash: '+STEPS[S.i][0]+': '+r.err:'Dash: got '+STEPS[S.i][0]+', moving on…');S.i++;
 if(S.i<STEPS.length)return go(STEPS[S.i][1]);
 banner('Dash: sending results…');await save(null);const back=()=>location.href=DASH;
 GM.xmlHttpRequest({method:'POST',url:'https://ntfy.sh/'+encodeURIComponent(S.topic+'-usage'),data:JSON.stringify({t:Date.now(),sites:S.sites}),onload:back,onerror:back})}
const u=STEPS[S.i][1];
if(!location.href.startsWith(u))return S.nav===S.i?next({err:'redirected away from usage page (logged out?)'}):go(u);
for(let n=0;n<25;n++){await new Promise(r=>setTimeout(r,1000));
 const r=parse(document.body?.innerText||'');if(r.h5||r.week)return next(r)}
next({err:'no usage found on '+u+' (logged out, or page changed)'});
})();
