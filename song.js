'use strict';
/* What the equalizer knows about the current song, looked up together the moment a song starts:
   LRCLIB: when each line is sung with the words, for the Spotify page. Apple's music search: genre, year and the official 30-second clip.
   The clip is split into bass, drums, vocals and melody on this device. Wikipedia: a few lines about the artist. Sends the song's title, artist and album; keeps results for this visit only. */
const Song=(()=>{
const N=12,memo=new Map(),clean=t=>String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s*[-–(\[][^-–()\[\]]*(remaster|feat\.|ft\.|with |version|mono|stereo|edit|deluxe|bonus)[^-–()\[\]]*[)\]]?/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const get=async(u,as='json')=>{const c=window.AbortController?new AbortController():null,t=setTimeout(()=>c&&c.abort(),12e3);try{const r=await fetch(u,c?{signal:c.signal}:{});if(r.status==404)return null;if(!r.ok)throw Error(r.status);return await r[as]()}finally{clearTimeout(t)}};

// --- lyrics: [start, end] in ms for every sung stretch ---
const parse=lrc=>{const L=[];String(lrc).split('\n').forEach(l=>{const m=l.match(/^\s*((?:\[\d+:\d+(?:[.:]\d+)?\])+)(.*)$/);if(!m)return;(m[1].match(/\[[^\]]+\]/g)||[]).forEach(x=>{const p=x.match(/(\d+):(\d+(?:[.:]\d+)?)/);L.push([(+p[1]*60+ +p[2].replace(':','.'))*1e3,m[2].replace(/[♪♫\s]+/g,' ').trim()])})});return L.sort((a,b)=>a[0]-b[0])};
function spans(lrc,len){const L=parse(lrc),o=[];L.forEach(([t,w],i)=>{if(!w)return;const nx=i+1<L.length?L[i+1][0]:len,say=600+w.length*85,e=nx-t-say<1100?nx:t+say,q=o[o.length-1];if(q&&t-q[1]<120)q[1]=Math.max(q[1],e);else o.push([t,e])});return o}
async function lyrics(n){const q=o=>new URLSearchParams(o),ti=clean(n.name)||n.name;let d=await get('https://lrclib.net/api/get?'+q({track_name:n.name,artist_name:n.ar,album_name:n.alb,duration:Math.round(n.len/1e3)}));
 if(!d||(!d.syncedLyrics&&!d.instrumental)){const a=await get('https://lrclib.net/api/search?'+q({track_name:ti,artist_name:n.ar}))||[];d=a.filter(x=>(x.syncedLyrics||x.instrumental)&&Math.abs(x.duration*1e3-n.len)<3500).sort((x,y)=>Math.abs(x.duration*1e3-n.len)-Math.abs(y.duration*1e3-n.len))[0]||null}
 const L=d&&d.syncedLyrics?parse(d.syncedLyrics):null;return d?{sung:L&&L.length?spans(d.syncedLyrics,n.len):d.instrumental?[]:null,lines:L&&L.length?L:null,plain:d.plainLyrics||''}:{sung:null,lines:null,plain:''}}

// --- Apple: the same recording, by title, artist and length ---
async function apple(n){const d=await get('https://itunes.apple.com/search?'+new URLSearchParams({term:n.ar+' '+clean(n.name),media:'music',entity:'song',limit:'15'})),t=clean(n.name),a=clean(n.ar);
 const r=((d&&d.results)||[]).filter(x=>{const y=clean(x.trackName||''),z=clean(x.artistName||'');return(y==t||y.startsWith(t+' ')||t.startsWith(y+' '))&&(z.includes(a)||a.includes(z))}).map(x=>[Math.abs(x.trackTimeMillis-n.len)+(clean(x.trackName)==t?0:4e3)-(n.alb&&clean(x.collectionName||'')==clean(n.alb)?1500:0),x]).sort((x,y)=>x[0]-y[0])[0];
 return r?{aid:r[1].artistId,album:r[1].collectionName||'',date:r[1].releaseDate||'',track:r[1].trackNumber?r[1].trackNumber+' of '+r[1].trackCount:'',explicit:r[1].trackExplicitness=='explicit',genre:r[1].primaryGenreName||'',year:String(r[1].releaseDate||'').slice(0,4),url:r[0]<8e3&&/^https:\/\/[\w-]+\.itunes\.apple\.com\//.test(r[1].previewUrl||'')?r[1].previewUrl:''}:null}

const songs=new Map(); // per artist, for this visit
const once=(k,f)=>{if(!songs.has(k)){const p=f();p.catch(()=>songs.delete(k));songs.set(k,p)}return songs.get(k)};
const about=ar=>once('a'+ar,async()=>{const d=await get('https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',formatversion:2,origin:'*',generator:'search',gsrsearch:ar+' music artist',gsrlimit:8,prop:'extracts|description|info',inprop:'url',exintro:1,explaintext:1,exsentences:3,exlimit:8})),a=clean(ar);
 const p=((d&&d.query&&d.query.pages)||[]).filter(p=>clean(String(p.title).replace(/\s*\([^)]*\)$/,''))==a&&/\b(band|singer|rapper|musician|composer|songwriter|DJ|duo|group|producer|pianist|guitarist|trio|orchestra|artist|vocalist|violinist|cellist|drummer)\b/i.test(p.description||'')).sort((x,y)=>x.index-y.index)[0];
 return p&&p.extract?{text:p.extract.replace(/\s+/g,' ').trim(),url:/^https:\/\/en\.wikipedia\.org\//.test(p.fullurl)?p.fullurl:''}:null});
const more=async(id,n)=>{const d=await once('m'+id,()=>get('https://itunes.apple.com/lookup?'+new URLSearchParams({id,entity:'song',limit:15}))),had={[clean(n.name)]:1};return((d&&d.results)||[]).filter(x=>{const k=x.trackName&&clean(x.trackName);return k&&!had[k]&&!/\b(live|remix|version|edit|demo|acoustic|instrumental)\b/i.test(x.trackName)&&(had[k]=1)}).slice(0,6).map(x=>({name:x.trackName,album:x.collectionName||'',year:String(x.releaseDate||'').slice(0,4)}))};

// --- the clip, split into parts ---
const SZ=2048,cosT=new Float32Array(SZ/2),sinT=new Float32Array(SZ/2),win=new Float32Array(SZ),rev=new Uint16Array(SZ);for(let i=0;i<SZ;i++){win[i]=.5-.5*Math.cos(2*Math.PI*i/SZ);let r=0;for(let b=0;b<11;b++)if(i>>b&1)r|=1<<(10-b);rev[i]=r;if(i<SZ/2){cosT[i]=Math.cos(2*Math.PI*i/SZ);sinT[i]=Math.sin(2*Math.PI*i/SZ)}}
function fft(re,im){for(let i=0;i<SZ;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}for(let s=2;s<=SZ;s*=2){const h=s/2,q=SZ/s;for(let i=0;i<SZ;i+=s)for(let k=0;k<h;k++){const c=cosT[k*q],d=-sinT[k*q],a=i+k,b=a+h,x=re[b]*c-im[b]*d,y=re[b]*d+im[b]*c;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}}
const med=a=>{a.sort((x,y)=>x-y);return a[a.length>>1]},rest=()=>new Promise(r=>setTimeout(r,0));
const B=72,hzOf=i=>40*Math.pow(350,i/B); // 72 bands, 40 Hz to 14 kHz
const PART=[[40,260],[40,14e3],[180,4500],[180,9e3]]; // bass, drums, vocals, melody
async function split(buf,bpm){const sr=buf.sampleRate,hop=SZ/2,L=buf.getChannelData(0),R=buf.numberOfChannels>1?buf.getChannelData(1):L,T=Math.floor((L.length-SZ)/hop);if(T<100)return null;const E=[],C=[],re=new Float32Array(SZ),im=new Float32Array(SZ),lim=[];for(let b=0;b<=B;b++)lim.push(Math.max(1,Math.round(hzOf(b)/sr*SZ)));let t0=performance.now();
 for(let t=0;t<T;t++){for(let i=0;i<SZ;i++){re[i]=L[t*hop+i]*win[i];im[i]=R[t*hop+i]*win[i]}fft(re,im);const e=new Float32Array(B),c=new Float32Array(B); // one transform gives both channels
  for(let b=0;b<B;b++){const k1=Math.max(lim[b]+1,lim[b+1]);let m=0,q=0;for(let k=lim[b];k<k1;k++){const j=SZ-k,lr=(re[k]+re[j])/2,li=(im[k]-im[j])/2,rr=(im[k]+im[j])/2,ri=(re[j]-re[k])/2,p=(lr+rr)**2+(li+ri)**2,s=(lr-rr)**2+(li-ri)**2,z=Math.max(0,1-2*Math.sqrt(s/(p+s+1e-12)));m+=p+s;q+=(p+s)*z}e[b]=m/(k1-lim[b])/SZ;c[b]=q/(k1-lim[b])/SZ}
  E.push(e);C.push(c);if(performance.now()-t0>9){await rest();t0=performance.now()}}
 // steady over time = notes, wide across pitch = hits. How centred the sound is separates the voice from the instruments
 const G=PART.map(()=>[]);for(let t=0;t<T;t++){const g=PART.map(()=>new Float32Array(N)),w=PART.map(()=>new Float32Array(N));for(let b=0;b<B;b++){const h=[],p=[];for(let d=-8;d<=8;d++){if(E[t+d])h.push(E[t+d][b]);if(b+d>=0&&b+d<B)p.push(E[t][b+d])}const a=med(h)**2,c=med(p)**2,m=a/(a+c+1e-20),e=E[t][b],z=e>0?C[t][b]/e:0,f=hzOf(b+.5),x=[e*m,e*(1-m),e*m*z,e*m*(Math.pow(1-z,1.6)+.004)];
   PART.forEach(([l,u],i)=>{if(f<l||f>u)return;const j=Math.min(N-1,Math.floor(Math.log(f/l)/Math.log(u/l)*N));g[i][j]+=x[i];w[i][j]++})}
  g.forEach((a,i)=>{let last=0;for(let j=0;j<N;j++){if(w[i][j])last=a[j]/=w[i][j];else a[j]=last}G[i].push(a)});if(performance.now()-t0>9){await rest();t0=performance.now()}}
 const share=[...Array(N)].map((_,j)=>{let v=0,m=0;const f=PART[2][0]*Math.pow(PART[2][1]/PART[2][0],(j+.5)/N),k=Math.min(N-1,Math.floor(Math.log(f/PART[3][0])/Math.log(PART[3][1]/PART[3][0])*N));for(let t=0;t<T;t++){v+=G[2][t][j];m+=G[3][t][k]}return v/(v+m+1e-20)});
 // hits over time: tempo when nobody knows it, and where the beat falls in the clip
 const fl=new Float32Array(T);for(let t=1;t<T;t++)for(let b=0;b<B;b++)fl[t]+=Math.max(0,Math.log(1e-7+E[t][b])-Math.log(1e-7+E[t-1][b]));const mean=fl.reduce((a,b)=>a+b)/T,fr=sr/hop,at=(f,h=1)=>{let a=0,b=0;for(let t=0;t<T;t++){const w=2*Math.PI*f*h*t/fr;a+=(fl[t]-mean)*Math.cos(w);b+=(fl[t]-mean)*Math.sin(w)}return[a,b]};let est=0;
 if(!bpm){let best=0;for(let q=72;q<176;q+=.25){const[a,b]=at(q/60),[c,d]=at(q/60,2),s=Math.hypot(a,b)+.6*Math.hypot(c,d);if(s>best){best=s;est=q}if(performance.now()-t0>9){await rest();t0=performance.now()}}let c=est;best=0;for(let q=c-.4;q<=c+.4;q+=.02){const s=Math.hypot(...at(q/60));if(s>best){best=s;est=q}}bpm=Math.round(est*100)/100}
 const[a,b]=at(bpm/60),ph=Math.atan2(b,a)/2/Math.PI,beats=Math.max(4,Math.floor((T/fr*bpm/60-1)/4)*4);
 // each bar against the loudest it gets in this song
 const V=G.map(g=>{const db=g.map(a=>Array.from(a,x=>10*Math.log10(x+1e-12))),top=[...Array(N)].map((_,j)=>{const s=db.map(a=>a[j]).sort((x,y)=>x-y);return s[Math.floor(T*.97)]}),mx=Math.max(...top);return db.map(a=>a.map((x,j)=>Math.pow(Math.max(0,Math.min(1,(x-Math.max(top[j],mx-22)+26)/26)),1.7)))});
 return{T,fr,ph,beats,bpm,est:!!est,share,V}}
const decode=b=>new Promise((y,n)=>{const X=window.OfflineAudioContext||window.webkitOfflineAudioContext;const p=new X(2,1,44100).decodeAudioData(b,y,n);if(p&&p.catch)p.catch(n)});

// what is known about a song so far; fields fill in as answers arrive
function of(n,s,done){if(!n.ar||!n.len)return null;let i=memo.get(n.id);const old=i;if(i&&!(i.fail&&!i.busy&&i.n<4&&Date.now()-i.t>3e4))return i; // after a failed lookup, up to 3 more tries, 30 seconds apart
 if(memo.size>25)memo.delete(memo.keys().next().value);i={sung:undefined,lines:undefined,plain:'',genre:'',year:'',album:'',date:'',track:'',explicit:false,clip:null,...old,fail:0,n:old?old.n+1:1,busy:3,t:Date.now()};memo.set(n.id,i);
 // lines: [[ms, words], ...] in order, words '' = a break; null = none found, undefined = still looking. plain: untimed words
 const end=()=>{i.busy--;done()},bad=()=>i.fail=1;
 lyrics(n).then(x=>Object.assign(i,x),bad).finally(end);
 apple(n).then(async a=>{if(!a)return;const{url,aid,...rest}=a;Object.assign(i,rest);if(n.alb&&clean(n.alb)!=clean(rest.album)){i.album=n.alb;i.track=''}if(n.rel){i.date=n.rel;i.year=n.rel.slice(0,4)}done();if(aid)more(aid,n).then(x=>{i.more=x;done()},()=>{});if(!url)return;if(i.clip)return;const b=await decode(await get(url,'arrayBuffer'));for(let k=0;k<15&&!s.b;k++)await new Promise(z=>setTimeout(z,100));i.clip=await split(b,s.b);i.ms=Date.now()-i.t}).catch(bad).finally(end);
 // about the artist: Wikipedia's opening lines, and their popular songs from Apple
 about(n.ar).then(x=>i.about=x,()=>setTimeout(()=>about(n.ar).then(x=>{i.about=x;done()},()=>{}),3e4)).finally(end); // Wikipedia sometimes says slow down: one retry
 i.busy=3;return i}
// 0 to 1: is someone singing at this moment; null = nobody knows
const sing=(i,p)=>{if(!i||!i.sung)return null;let v=0;for(const[a,b]of i.sung){if(p<a-150)break;if(p<b+350)v=Math.max(v,p<a?1+(p-a)/150:p>b?1-(p-b)/350:1)}return v};
// the clip at a given beat, looped in whole bars: 4 parts of N bars
const at=(c,q)=>{const m=((q%c.beats)+c.beats)%c.beats,x=Math.max(0,Math.min(c.T-1.01,(m+c.ph+(c.ph<0?1:0))*60/c.bpm*c.fr)),k=Math.floor(x),f=x-k;return c.V.map(g=>g[k].map((v,j)=>v+(g[k+1][j]-v)*f))};
return{N,PART,get,of,sing,at,split,spans,clean}})();
