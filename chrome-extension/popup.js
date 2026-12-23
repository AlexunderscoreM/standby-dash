const $=s=>document.getElementById(s),st=chrome.storage.local;
const say=(m,bad)=>{$('msg').textContent=m;$('msg').className=bad?'bad':''};
async function show(){const s=await st.get(['topic','err','okAt','h5','week']);if(!s.topic)return say('Enter your topic, then click Check now.');if(s.err)return say(s.err,1);
 if(s.okAt)say(`Working. ${s.h5?(100-s.h5.left)+'% used, '+s.h5.left+'% left (5-hour)':'No 5-hour limit yet'}${s.week?'. '+(100-s.week.left)+'% used, '+s.week.left+'% left (week)':''}. Checked ${new Date(s.okAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}.`)}
st.get('topic').then(s=>{$('topic').value=s.topic||'';show()});
$('go').onclick=async()=>{const t=$('topic').value.trim();if(!/^[A-Za-z0-9_-]{1,58}$/.test(t))return say('A topic has only letters, numbers, - and _.',1);
 if((await st.get('topic')).topic!=t)await st.set({topic:t,sent:'',since:0});say('Checking…');await chrome.runtime.sendMessage('check');show()};
$('topic').onkeydown=e=>{if(e.key=='Enter')$('go').click()};
$('open').onclick=()=>chrome.tabs.create({url:'https://claude.ai/settings/usage'});
