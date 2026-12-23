// ring stills & film: node ring.cjs out root mode
const {open}=require('./lib.cjs'),fs=require('fs');(async()=>{const [,,out,root,mode='stills',w0,w1s,w2s]=process.argv,w1=+w1s,w2=+w2s;const r=await open(root);
const S=o=>Object.assign({tone:'porcelain',hair:'natural'},o);
const casts={a:[S({body:'m',tier:1}),S({body:'f',tier:2})],b:[S({body:'m',tier:3,tone:'brown'}),S({body:'nb',tier:0})],c:[S({body:'f',tier:5}),{body:'m',skin:'knight'}]};
const W=mode==='wide'?640:360,H=mode==='wide'?300:560;
await r.p.evaluate(async(casts,W,H)=>{performance._n=performance.now.bind(performance);window.mk=async(k)=>{let st=A3.createStage(T, { now: true });await A3.roomEnv(T,st.renderer,st.scene);await A3.loadMotion();const n=A3.build(T,casts[k][0],A),f=A3.build(T,casts[k][1],A);await n.whenReady;await f.whenReady;return{st,n,f}};window.W0=W;window.H0=H;
window.play=async(k,script,shots,step)=>{const seed0=Math.random;let q=7;Math.random=()=>(q=q*16807%2147483647)/2147483647;const {st,n,f}=await mk(k);const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');let clock=performance._n();performance.now=()=>clock;const out=[];let t=0,i=0;const end=shots[shots.length-1]+.001;st.quality.q=3;
while(t<=end){clock+=step*1000;while(i<script.length&&script[i][0]<=t){st.fightEvent(script[i][1],script[i][2]);i++}const need=shots.some(s=>s>=t-1e-6&&s<t+step-1e-6);{const R=st.renderer;if(!R._r){R._r=R.render}R.render=(st.arena&&!need)?function(){}:R._r;st.quality.n=0;st.drawBattle(x,W,H,{near:{av:n,name:'stance',t:t,time:t},far:{av:f,name:'stance',t:t,time:t}});if(need)out.push(c.toDataURL('image/jpeg',.92))}t+=step}
performance.now=performance._n;Math.random=seed0;st.dispose();return out}},casts,W,H);
const script=[[0,'start',{}],[2.6,'launch',{by:'near',eta:.6,power:2}],[3.2,'capture',{by:'near',power:2}],[4.8,'capture',{by:'far',power:1}],[6.2,'capture',{by:'near',power:4}],[10,'check',{by:'far'}],[11.8,'over',{winner:'near'}]];
const shots=mode==='strip'?Array.from({length:24},(_,i)=>+(w1+i*w2).toFixed(3)):[.7,1.6,2.4,3.05,3.25,3.45,4.8,6.35,6.6,7.2,8.6,10.5,12.1,13.2,14.6,16];
for(const k of (w0||'a,b,c').split(',')){const im=await r.p.evaluate((k,s,h,st)=>play(k,s,h,st),k,script,shots,1/30);im.forEach((u,i)=>r.save(`${out}/_r${k}${i}.jpg`,u));require('child_process').execSync(`ffmpeg -v error -y -i ${out}/_r${k}%d.jpg -vf tile=${mode==='wide'?'4x4':mode==='strip'?'8x3':'8x2'} -frames:v 1 ${out}/ring-${mode}-${k}.png && rm ${out}/_r${k}*.jpg`)}
await r.close()})();
