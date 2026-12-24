'use strict';
/* QR(text) -> rows of 0/1, without the white border it needs (4 squares). Byte mode, error correction level L, sizes 1 to 9: up to 230 bytes. */
const QR=(()=>{
const TOTAL=[0,26,44,70,100,134,172,196,242,292],ECC=[0,7,10,15,20,26,18,20,24,30],BLOCKS=[0,1,1,1,1,1,2,2,2,2],MID=[0,0,18,22,26,30,34,22,24,26]; // MID: distance of the first inner alignment square
const EX=[],LG=[];for(let i=0,x=1;i<255;i++){EX[i]=EX[i+255]=x;LG[x]=i;x=x<<1^(x>127?0x11d:0)}
// error correction bytes: remainder of the data divided by (x-1)(x-a)(x-a^2)...
function rest(d,n){let g=[1];for(let i=0;i<n;i++){const o=g.concat(0);g.forEach((c,k)=>{if(c)o[k+1]^=EX[LG[c]+i]});g=o}const r=d.concat(Array(n).fill(0));d.forEach((_,i)=>{const c=r[i];if(c)g.forEach((x,k)=>r[i+k]^=EX[LG[x]+LG[c]])});return r.slice(-n)}
const RULE=[(y,x)=>(y+x)%2,y=>y%2,(y,x)=>x%3,(y,x)=>(y+x)%3,(y,x)=>((y>>1)+(x/3|0))%2,(y,x)=>y*x%2+y*x%3,(y,x)=>(y*x%2+y*x%3)%2,(y,x)=>((y+x)%2+y*x%3)%2];
// how hard a pattern is to read: long runs, 2x2 blocks, look-alikes of the corner squares, too dark or too light
function cost(m){const n=m.length;let c=0,dark=0;for(let i=0;i<n;i++)for(const l of[m[i].join(''),m.map(r=>r[i]).join('')]){(l.match(/0{5,}|1{5,}/g)||[]).forEach(s=>c+=s.length-2);for(let k=0;k<n-10;k++)if(/^(10111010000|00001011101)/.test(l.substr(k,11)))c+=40}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){dark+=m[y][x];if(y&&x&&m[y][x]==m[y-1][x]&&m[y][x]==m[y][x-1]&&m[y][x]==m[y-1][x-1])c+=3}return c+Math.floor(Math.abs(dark/n/n-.5)*20)*10}
return text=>{const b=[...new TextEncoder().encode(text)],v=[1,2,3,4,5,6,7,8,9].find(v=>TOTAL[v]-ECC[v]*BLOCKS[v]>=b.length+2);if(!v)throw Error('Too long for a QR code');
 const n=v*4+17,cap=TOTAL[v]-ECC[v]*BLOCKS[v],k=BLOCKS[v];
 // data bytes: 0100, the length, the text, 0000, then filler
 const h='0100'+b.length.toString(2).padStart(8,'0')+b.map(x=>x.toString(2).padStart(8,'0')).join('')+'0000',d=h.match(/.{8}/g).map(x=>parseInt(x,2));for(let i=0;d.length<cap;i++)d.push(i%2?17:236);
 const D=[],E=[],out=[];for(let i=0;i<k;i++){D[i]=d.slice(i*cap/k,(i+1)*cap/k);E[i]=rest(D[i],ECC[v])}[D,E].forEach(a=>a[0].forEach((_,i)=>a.forEach(x=>out.push(x[i]))));
 const m=Array.from({length:n},()=>Array(n).fill(0)),fix=m.map(r=>r.slice()),put=(y,x,c)=>{if(y>=0&&x>=0&&y<n&&x<n){m[y][x]=+c;fix[y][x]=1}};
 for(let i=0;i<n;i++){put(6,i,i%2==0);put(i,6,i%2==0)}
 [[3,3],[3,n-4],[n-4,3]].forEach(([y,x])=>{for(let i=-4;i<5;i++)for(let j=-4;j<5;j++){const r=Math.max(Math.abs(i),Math.abs(j));put(y+i,x+j,r!=2&&r!=4)}});
 const A=v<2?[]:v<7?[6,MID[v]]:[6,MID[v],n-7];A.forEach(y=>A.forEach(x=>{if(!fix[y][x]||y==6&&x>7&&x<n-8||x==6&&y>7&&y<n-8)for(let i=-2;i<3;i++)for(let j=-2;j<3;j++)put(y+i,x+j,Math.max(Math.abs(i),Math.abs(j))!=1)}));
 if(v>6){let r=v;for(let i=0;i<12;i++)r=r<<1^(r>>11)*0x1f25;r|=v<<12;for(let i=0;i<18;i++){put(n-11+i%3,i/3|0,r>>i&1);put(i/3|0,n-11+i%3,r>>i&1)}}
 // format: level L and the pattern number, twice
 const form=p=>{let r=8|p;for(let i=0;i<10;i++)r=r<<1^(r>>9)*0x537;r=((8|p)<<10|r)^0x5412;const q=i=>r>>i&1;for(let i=0;i<15;i++){put(i<6?i:i<8?i+1:n-15+i,8,q(i));put(8,i<8?n-1-i:i<9?7:14-i,q(i))}put(n-8,8,1)};form(0);
 let i=0;for(let x=n-1,up=1;x>0;x-=2,up=!up){if(x==6)x--;for(let t=0;t<n;t++)for(let j=0;j<2;j++){const y=up?n-1-t:t;if(!fix[y][x-j]){m[y][x-j]=i<out.length*8?out[i>>3]>>7-i%8&1:0;i++}}}
 let best,low=1/0;for(let p=0;p<8;p++){form(p);const t=m.map((r,y)=>r.map((c,x)=>fix[y][x]?c:c^(RULE[p](y,x)?0:1))),c=cost(t);if(c<low){low=c;best=t}}return best}})();
