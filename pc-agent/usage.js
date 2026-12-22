// Reads your AI usage limits (5-hour + weekly) from Claude using your own
// logged-in Chrome profile, and posts them to ntfy for the dashboard's "usage" tile.
//   node usage.js login          -> opens Chrome, log in to each site once, then close the window
//   node usage.js <ntfy-topic>   -> runs hidden (no window) every 10 min, and whenever you tap the refresh arrow
//   node usage.js <ntfy-topic> --once      -> one hidden check, prints the result, exits (setup.js uses this)
//   node usage.js <ntfy-topic> --visible   -> same, but shows Chrome (for troubleshooting)
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const SITES={
 claude:'https://claude.ai/settings/usage',
};
const net=require('net'),PORT=47613; // held while running: a second copy won't start, and connecting to it stops the agent
const PROFILE=path.join(__dirname,'profile'),DEBUG=path.join(__dirname,'debug');

// Finds "<label> ... NN% used|left ... Resets X" in page text. Pure, so test.js can check it.
function parse(text){const L=text.split('\n').map(s=>s.trim()).filter(Boolean);
 const find=re=>{for(let i=0;i<L.length;i++){if(!re.test(L[i]))continue;let left=null,reset=null;
  for(const l of L.slice(i,i+8)){const p=l.match(/(\d+(?:\.\d+)?)\s*%\s*(used|left|remaining)?/i);
   if(p&&left==null)left=/used/i.test(p[2]||'')?100-+p[1]:+p[1]; // shortcut: a bare "NN%" is read as "left"
   const r=l.match(/resets?\s*(?:in|at|on)?\s*(.+)/i);if(r&&!reset)reset=r[1]}
  if(left!=null)return{left:Math.round(left),reset}}return null};
 return{h5:find(/\b5[\s-]?h(ou)?r?\b|session/i),week:find(/week/i)}}

async function run(ctx){const out={t:Date.now(),sites:{}};
 for(const [k,u] of Object.entries(SITES)){const p=await ctx.newPage();
  try{await p.goto(u,{waitUntil:'domcontentloaded',timeout:45e3});await p.waitForTimeout(8e3);
   const text=await p.evaluate(()=>document.body.innerText);
   fs.writeFileSync(path.join(DEBUG,k+'.txt'),text);await p.screenshot({path:path.join(DEBUG,k+'.png')});
   if(/login|signin|auth|accounts\.google/i.test(new URL(p.url()).pathname+new URL(p.url()).host))throw Error('logged out: run "node usage.js login"');
   const r=parse(text);if(!r.h5&&!r.week)throw Error('no usage found, see pc-agent/debug/'+k+'.txt');out.sites[k]=r}
  catch(e){out.sites[k]={err:e.message.split('\n')[0]}}finally{await p.close()}}
 return out}

async function main(){const [arg,flag]=process.argv.slice(2);const visible=flag=='--visible',once=flag=='--once';
 if(!arg)return console.log('usage: node usage.js login | node usage.js <ntfy-topic>');
 fs.mkdirSync(DEBUG,{recursive:true});const login=arg=='login';
 if(!login&&!once)await new Promise(ok=>net.createServer(()=>process.exit(0)).on('error',()=>{console.log('Already running.');process.exit(0)}).listen(PORT,'127.0.0.1',ok));
 // real Chrome + your saved login. Login shows a window; checks run headless (no window at all) unless --visible.
 const opts={channel:'chrome',ignoreDefaultArgs:['--enable-automation']},headless=!login&&!visible;
 let ua;if(headless){ // headless Chrome says "HeadlessChrome" in its user agent, which bot checks block: borrow the normal one
  const t=await chromium.launch({...opts,headless:true});const pg=await t.newPage();ua=(await pg.evaluate(()=>navigator.userAgent)).replace('HeadlessChrome','Chrome');await t.close()}
 const ctx=await chromium.launchPersistentContext(PROFILE,{...opts,headless,userAgent:ua,viewport:headless?{width:1280,height:900}:null});
 if(login){for(const u of Object.values(SITES))await(await ctx.newPage()).goto(u).catch(()=>{});
  console.log('Log in on each tab, then close the Chrome window.');return new Promise(r=>ctx.on('close',r))}
 const T='https://ntfy.sh/'+encodeURIComponent(arg);let busy=false,last='',lastT=0;
 // ntfy's free tier allows about 250 messages a day per home, so send only changes, plus one every 30 min
 const post=async o=>{const k=JSON.stringify(o.sites);if(k==last&&Date.now()-lastT<29*60e3)return;const r=await fetch(T+'-usage',{method:'POST',body:JSON.stringify(o)});if(!r.ok)throw Error('ntfy said '+r.status);last=k;lastT=Date.now()};
 if(once){const o=await run(ctx);await ctx.close();const c=o.sites.claude;if(c.err){console.log(c.err);process.exit(1)}await post(o);console.log(`5-hour: ${c.h5?c.h5.left+'% left':'not found'}, week: ${c.week?c.week.left+'% left':'not found'}`);process.exit(0)}
 const go=async asked=>{if(busy)return;busy=true;
  try{const o=await run(ctx);if(asked)last='';await post(o);console.log(new Date().toLocaleTimeString(),JSON.stringify(o))}
  catch(e){console.error(e.message)}busy=false};
 go();setInterval(()=>go(),10*60e3);
 // "run now" requests from the dashboard arrive on <topic>-run
 (async function listen(){try{const r=await fetch(T+'-run/json');const rd=r.body.getReader(),dec=new TextDecoder();let buf='';
  for(;;){const {value,done}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});let i;
   while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i);buf=buf.slice(i+1);try{if(JSON.parse(l).event=='message')go(true)}catch{}}}}
  catch(e){console.error('listen:',e.message)}setTimeout(listen,5e3)})()}

if(require.main===module)main();
module.exports={parse};
