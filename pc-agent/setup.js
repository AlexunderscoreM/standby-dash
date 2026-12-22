// Run by setup.bat / stop.bat. Sets up the hidden usage helper on Windows, or removes it ("node setup.js stop").
const fs=require('fs'),path=require('path'),net=require('net'),{spawnSync,spawn}=require('child_process');
const rl=require('readline/promises').createInterface({input:process.stdin,output:process.stdout});
const START=path.join(process.env.APPDATA||__dirname,'Microsoft','Windows','Start Menu','Programs','Startup','Dash usage.vbs');
const stop=()=>new Promise(ok=>{const s=net.connect(47613,'127.0.0.1');s.on('error',()=>ok(false));s.on('close',()=>setTimeout(ok,1500,true))});
const node=(...a)=>spawnSync(process.execPath,['usage.js',...a],{cwd:__dirname,stdio:'inherit'}).status;
(async()=>{
 await stop();
 if(process.argv[2]=='stop'){fs.rmSync(START,{force:true});console.log('Stopped, and removed from startup.');return}
 let topic='';while(!/^[A-Za-z0-9_-]{1,58}$/.test(topic))topic=(await rl.question('\nYour ntfy topic, exactly as on the dashboard (capitals matter): ')).trim();
 for(let again=false;;again=true){
  if(!again||/^y/i.test(await rl.question('Open Chrome to log in again? (y/n) '))){
   console.log('\nChrome is opening. Log in to Claude, wait until you see the usage page, then CLOSE that Chrome window.');node('login')}
  console.log('\nTesting a hidden check, about 15 seconds...');
  if(node(topic,'--once')===0)break;
  console.log('\nThat check did not work. The page it saw is saved in pc-agent\\debug\\claude.png');
  if(!/^y/i.test(await rl.question('Try again? (y/n) '))){console.log('Nothing was added to startup.');process.exitCode=1;return}}
 const q=s=>'"'+s.replace(/"/g,'""')+'"',vbs=path.join(__dirname,'start-hidden.vbs');
 fs.mkdirSync(path.dirname(START),{recursive:true});
 fs.writeFileSync(START,'\ufeffCreateObject("WScript.Shell").Run '+q(`wscript.exe "${vbs}" ${topic}`)+', 0, False\r\n','utf16le');
 if(process.platform=='win32')spawn('wscript.exe',[vbs,topic],{detached:true,stdio:'ignore'}).unref();
 console.log('\nDone. It is running hidden now and will start whenever you sign in to Windows.\nKeep this folder where it is. To undo, double-click stop.bat.')
})().finally(()=>rl.close());
