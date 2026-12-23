// node one.cjs out.png root 'json cells' W H cols
const {open}=require('./lib.cjs');(async()=>{const [,,out,root,cells,W,H,cols]=process.argv;const r=await open(root);r.save(out,await r.p.evaluate((c,W,H,k)=>sheet(c,W,H,k),eval(cells),+W||700,+H||700,+cols||2));await r.close()})();
