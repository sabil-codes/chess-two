// node pics.cjs site-root outdir : the still pictures (site/avatars3d/pics) drawn by the site's own 3D code in a headless browser; pics.py trims and saves them
const {open}=require('./lib.cjs'),fs=require('fs');(async()=>{const [,,root,out,part]=process.argv;fs.mkdirSync(out,{recursive:true});
const J=[];const two=(n,spec)=>J.push([n+'-front',{spec,t:1.7,time:1.7,name:'idle'},600,840],[n+'-back',{spec,view:'back',t:1.7,time:1.7,name:'idle'},600,840]);
for(const b of ['m','f','nb']){two('chud_'+b,{body:b,tier:0});two('rags_'+b,{body:b,tier:0,color:1});two('normie_'+b,{body:b,tier:1});for(let t=2;t<7;t++)two('t'+t+'_'+b,{body:b,tier:t})}
for(const s of ['paleo','labcoat','astro','knight','racer'])two('skin_'+s,{body:'m',skin:s});for(const s of ['magnum','checkcaru','danny','ray'])two(s,{skin:s});
const head=[0,.865,.0,.92,.5,.05],H=(n,o)=>J.push([n,{spec:Object.assign({body:'m',tier:1},o),name:'idle',t:1.7,time:1.7,cam:head},384,384]);
return go();async function go(){const r=await open(root);const lists=await r.p.evaluate(()=>({F:A.FACES.map(f=>[f.id,f.face]),H:A.HAIR,B:A.BEARDS,U:A.BUILDS.map(b=>b.id)}));
for(const [id,face] of lists.F)H('face-'+id,{hair:'buzz',hairColor:'#4a3626',face});for(const h of lists.H)H('hair-'+h,{hair:h,hairColor:h==='natural'?'':'#8a5a34'});for(const b of lists.B)H('beard-'+b,{hair:'short',hairColor:'#4a3626',beard:b});
for(const u of lists.U)J.push(['build-'+(u||'average'),{spec:{body:'m',tier:1,build:u},name:'idle',t:1.7,time:1.7,cam:[0,.60,0,2.55,.35,.02]},384,384]);
const [k,n]=(part||'0/1').split('/').map(Number);for(let i=k;i<J.length;i+=n){const [name,q,w,h]=J[i];r.save(out+'/'+name+'.png',await r.p.evaluate((q,w,h)=>sheet([q],w,h,1,'rgba(0,0,0,0)'),q,w,h))}await r.close();console.log('done',J.length)}})();
