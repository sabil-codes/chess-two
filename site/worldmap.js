// A dotted world map of the games being played right now. Draws into any element with [data-worldmap]; reads the
// games from the c2:presence event that site.js fires every 20 seconds (GET /api/presence, field games).
// No downloads: the land is a handful of simplified outlines below, sampled onto a dot grid.
(() => {
  'use strict';
  // [lon, lat] outlines, flattened. Land = inside any LAND outline and not inside a WATER outline.
  const LAND = [
    // North America
    [-168,66,-162,70,-156,71.5,-140,70,-128,70,-115,68.5,-100,68,-95,72,-85,70,-80,66,-75,62,-65,60,-62,57,-56,52,-60,47,-66,44.5,-70,42,-74,40.5,-76,37,-76,35,-81,31,-80.5,25.5,-82,27,-83,29.5,-85,30,-89,30,-94,29.5,-97,27.5,-97.5,22,-96,19,-91,18.5,-90.5,21,-87,21.5,-88,16,-84,15,-83,11,-79.5,9,-77.5,8,-80,7.5,-82,8.2,-85.7,10,-87.5,13,-92,14.5,-96,15.7,-101,17.5,-105.5,20,-105.7,22.5,-109,26,-112.5,29.5,-114.7,31.5,-114,30,-112.5,27,-110,24,-109.5,23,-112,24.8,-114.5,28,-115.8,30.4,-117,32.5,-120.5,34.5,-122.5,37.5,-124,40.5,-124.5,43,-124,46.5,-124.7,48.4,-123,49,-127,51,-131,54.5,-136,58,-140,60,-146,61,-152,59,-154,57.5,-158,56.5,-162,55,-160,58.5,-162,60,-165,62.5,-164,64.5],
    // Greenland, Baffin, Ellesmere, Iceland
    [-73,78,-60,82,-35,83.5,-20,82,-18,77,-20,72,-23,70,-30,68,-38,65.5,-42,61,-46,60.5,-50,64,-53,67,-55,71,-60,76],
    [-80,73.5,-68,70,-62,67,-65,63,-72,63,-78,65,-85,70,-90,74],
    [-95,76,-80,76,-62,82,-90,82,-100,79],
    [-115,72,-100,73,-96,70,-105,68,-118,69],
    [-24,65.5,-22,66.5,-15,66.5,-13.5,65,-18,63.4,-22.5,63.8],
    // Caribbean
    [-85,21.9,-82,23.1,-77,21.5,-74.2,20.2,-77.5,19.9,-80,21.6,-84.8,21.3],
    [-74.4,19.8,-70,19.9,-68.4,18.6,-71.5,17.6,-74.4,18.4],
    // South America
    [-80,9,-77,8.5,-75.5,10.8,-71.5,12.4,-70,11.5,-64,10.7,-61,10.5,-58,7,-52,5,-50,1.5,-48,-1,-44,-2.5,-39,-3.5,-35,-5.5,-35,-9,-37.5,-12.5,-39,-15,-39.5,-19,-41,-22,-44,-23,-48,-25.5,-48.5,-28.5,-50.5,-31,-53,-34,-57,-35,-57,-37,-62,-39,-62.5,-41,-65,-42,-64,-45,-67.5,-46.5,-66,-48,-68.5,-50.5,-68.5,-53,-71,-54,-74.5,-52,-75.5,-48,-74,-44,-73.5,-40,-73.5,-37,-71.5,-32,-71.3,-28,-70.5,-23,-70.2,-18.5,-72,-17,-76,-14,-77.5,-11,-79.5,-7,-81.3,-5,-80.5,-2,-80.3,0.5,-78.8,1.5,-77.5,4,-77.3,7],
    // Europe
    [-9.5,36.9,-9.4,43.2,-1.8,43.4,3.2,42.4,3.2,41.9,0.9,41,-0.3,39.4,0.2,38.7,-2,36.7,-5.6,36,-7.4,37.2,-8.9,37],
    [-4.7,48.4,-1.4,46.2,-1.6,43.5,3.2,42.5,4.8,43.4,7.5,43.8,12,45.5,13.7,45.6,13.5,45,19.5,42,19.4,41.8,20.2,39.5,21.1,38.3,21.7,36.8,22.8,36.5,23.1,38,24,38.2,22.6,40.2,23.7,40.7,26,40.8,28.5,41.3,28.6,43.6,29.7,45.2,30.7,46.5,33,46.2,38,47,39.5,47.2,45,49,45,55,27,57.5,24,57.2,21,56.5,21,55.2,19,54.4,14.2,53.9,12,54.2,10.9,54,9.9,55,8.6,55.4,8.6,57.1,10.6,57.7,10.6,56.4,12.4,56,11,54.5,8.8,53.9,7,53.5,4.8,53,3.6,51.4,1.6,50.9,1.5,50.1,-1.3,49.7,-1.9,48.7],
    [7.6,43.8,8.8,44.4,10.2,43.9,11.1,42.4,12.3,41.7,14,40.8,15.7,40,16,38,15.6,38,16.5,39.5,17.2,39.4,17,40.4,18.5,40.1,18.4,40.6,16,41.4,14.1,42.5,12.4,44.5,12.4,45.4,13.7,45.7,10.5,46.8,7,45.9,7,44.2],
    [12.4,38,15.6,38.3,15.1,36.7], [8.2,41,9.6,41,9.6,39.1,8.4,39],
    [-5.7,50,1.4,51.2,1.7,52.7,0.2,53.4,-1.6,55.6,-2,57.6,-3.4,58.6,-5,58.6,-6.2,57.4,-5.6,55.3,-4.6,54.8,-3,54,-3.2,53.3,-4.7,52.8,-4.2,51.6],
    [-10,51.6,-6,52.2,-6,54.1,-7.5,55.3,-10,54.2],
    [5,58.5,5,62,8,63.5,12.5,66,15,68.5,19,70.2,24,71,28,71,31,70,30,69,28.5,68,30,62,28,60.5,23,59.9,21.4,61,21.3,63,25,65,24.5,65.8,22,65.6,17.5,62.5,17.2,61,19,59.8,18,59,16.5,57,14.3,55.5,12.8,55.5,11.8,58,10.6,59.1,8,58,6,58],
    [21,55.2,21,56.5,21.5,57.5,23.5,58.2,23.5,59.2,28,59.5,28,56,24,54],
    // Russia and northern Asia
    [27,57.5,28,60,30,60,30,62,29,66,32,66.5,34,64.5,37,63.8,40.5,64.7,44,66,44,68.5,53,68.6,58,68.8,66,69.5,69,73,73,72,73.5,68.5,80,72.5,87,74.5,100,76.5,105,77.6,113,76,113,73.5,127,73.5,135,71.5,150,71.5,160,70,170,69.8,180,69,180,65,178.5,64.5,173,61.5,166,60,163,59.8,162,57.8,163,56,160,53,156.5,51,156,57,158,58,160.5,61,155,59.4,151,59,143,59.3,137,54,141,53,140.5,48,135.5,43.5,131,42.5,130,42.3,125,40,121.5,40.8,117.8,38.5,100,38,75,37,60,37,54,37,50,37.5,49,38,48.5,41,44,42.5,41.5,41.5,40,43.4,37.5,44.7,39.5,47.2,45,49,45,55],
    [11,78.5,16,80,27,80,22,77.3,16,76.6], [52,71,56,74.5,69,77,58,73,56,70.8], [142,54,143.5,53,144,49,142,46,141.8,52],
    // Turkey, Middle East, Arabia, Iran, Central Asia
    [26.2,40,26.6,41.5,28,41.6,29,41.2,31.5,41.2,33.5,42,36,41.7,39,41,41.6,41.6,44.5,39.5,44,37,42,37,36.2,36.6,35.9,36.8,32.5,36.1,30.5,36.3,28,36.7,26.4,38.3],
    [36.2,36.6,35.9,35.4,34.9,32.6,34.2,31.3,32.6,30,34.6,28.1,35.2,28,38.4,23.8,39,21.8,40.5,20,42.5,16.5,42.8,15.3,43.3,12.7,45,12.8,48.7,14,52,15.6,55,17,57.8,19,59.8,22.4,58.6,23.6,56.4,24.9,56.3,26.3,54,24.2,51.6,24.2,50.8,24.8,49.5,26.5,48,28.5,48.5,29.9,50,30.2,51.5,27.9,54,26.6,56.3,27.1,57.3,25.8,61.6,25.2,66.6,25.4,67,24,68.6,23.3,71,24,72,30,75,33,75,37,60,37,54,37,50,37.5,49,38,44.5,39.5,44,37,42,37],
    // South, South-East and East Asia
    [68.6,23.3,70,21,72.6,21.2,72.8,19.5,73.4,16,74.8,12.8,76.3,9.8,77.5,8,79.8,10.3,80.2,13,80.2,15.7,82.3,16.6,84.8,19.2,86.5,20,88,21.6,90,22,92,21.5,94,19,94.5,16,97.5,16.5,98.5,12,98.3,8,100.3,5,101.3,2.8,104,1.4,103.5,4,101,6.6,100.3,7.5,99.2,10,100.5,13.4,103,10.5,105,10.5,104.8,8.6,106.5,10,109.2,12,108.8,15.5,106,19,108,21.5,110.5,21,113.5,22.2,117,23.5,119.5,25.5,121.5,28,122,30,121,32,119.5,35,122.5,37,119,37.2,117.8,38.5,121.5,40.8,125,40,126.2,37.5,127,34.6,129.5,36,129.5,41,130,42.3,110,40,100,38,75,37,75,33,72,30,71,24],
    [79.8,9.8,81.9,7.5,81.2,6,80,6.2],
    [130,31,131.5,31.5,132,33.8,135,33.5,137,34.6,139.8,35,140.9,36,141,38.5,142,40,141.4,41.4,140,40.7,139.8,38.5,137,37,133,35.5,131,34.4,129.7,33.2],
    [140,41.5,141,45.4,145.5,43.3,143.5,42,141.5,42.6],
    [120.1,23,121.9,25.1,121.4,22.1], [108.7,19.5,111,19.7,109.5,18.2],
    [120,16,120.6,18.5,122.2,18.5,122,16.5,121.6,14,123.8,13,124,12.5,120.6,13.8], [122,7,125.5,9.8,126.6,7.2,125.4,5.6,123.5,7.8], [122,10.5,124,11.5,125.5,11.3,123.5,9.5],
    [95.3,5.6,97.5,5.2,100.4,2.2,104,-1,106,-3,105.8,-5.8,104.5,-5.9,102,-4,100.3,-1,98.6,1.7],
    [105.2,-6.8,106,-5.9,108.3,-6.2,111,-6.4,112.7,-6.9,114.5,-7.7,114.4,-8.7,111,-8.2,108,-7.8,106.4,-7.4],
    [109,1.5,109.6,-1,110.4,-3,114.5,-3.5,116.5,-3,116,-1,117.8,0.8,119,5,117.2,7,116,6,113,3.2,111,1.9],
    [119,-5.5,120.5,-5.5,120.5,-2.5,121,-1.5,123.4,-0.9,120,0.5,121,1.3,125,1.5,124.4,0.4,120.3,0.1,119.5,-1,119,-3.5],
    [131,-1,134,-0.8,138,-1.7,141,-2.6,145,-4.3,147.5,-6,147.8,-8,150,-10.3,147,-10,144,-7.8,141,-9.1,138,-8.4,138.8,-6.8,137.8,-5.2,135,-4.3,132.8,-4,132,-2.7],
    // Australia and New Zealand
    [113.4,-22,114,-26,115,-34,118,-35,123,-33.8,126,-32.3,131,-31.5,134,-32.5,136,-35,138,-34.8,138.5,-34,139.5,-36.5,141,-38,144,-38.3,146.3,-39,148,-37.8,150,-36.5,151.3,-33.5,153,-31,153.6,-28,153,-25,150.8,-22.5,149,-20.5,146.3,-18.5,145.4,-14.5,143.5,-14,142.5,-10.7,141.6,-13,141.5,-16.5,140.5,-17.5,139,-16.8,136.5,-15.5,136.8,-12.2,132.5,-11.5,130.2,-12.5,129.5,-15,127.8,-14.5,125,-15,122.2,-17.4,121,-19.5,117,-20.6],
    [144.6,-40.7,148.3,-40.9,148,-43.2,146,-43.6],
    [172.6,-34.4,174.5,-35.5,176,-37.6,178.5,-37.7,177,-39.3,175,-41.5,173.8,-39.2,174.6,-37],
    [172.7,-40.5,174.3,-41.7,172.8,-43.6,171,-45,169,-46.6,166.5,-46,167.5,-44.5,171,-42],
    // Africa and Madagascar
    [-17,21,-16.5,24,-14.5,26,-13,27.8,-9.8,29.5,-9.7,32,-6.8,34,-5.9,35.8,-2,35.1,1,36.5,5,36.8,10,37.3,11.1,36.9,10.2,35,11,33.4,15.2,32.3,19.5,30.4,20,32,23,32.6,25,31.7,29,30.9,32.3,31.3,32.6,30,33.5,28,35.5,24,37.2,21,38.5,18,39.7,15.5,42.4,12.5,43.3,11.8,44.5,10.4,51.1,11.9,51,10.4,48.8,5.5,46,2,43,-0.5,41,-2,39.3,-4.6,39,-7,39.5,-10,40.5,-11,40.6,-15,37,-17.5,35,-20,35.5,-23,33,-25.8,32.8,-28.5,30.5,-31,27.5,-33.5,25.5,-34,22.5,-34,20,-34.8,18.4,-34,18,-31.5,16.5,-28.5,15,-26.5,14.5,-22.5,13,-20,11.8,-17,12.3,-13.5,13.6,-11.5,13,-8.5,12.2,-6,12,-5,9.5,-2.5,9.3,-0.5,9.8,3,8.5,4.5,6,4.3,4.5,6.3,1.5,6.2,-2,4.8,-4.5,5.2,-7.5,4.4,-9.5,5.6,-11.5,6.9,-13.2,8.8,-15,10.8,-16.7,12.4,-17.2,14.7,-16.5,16.2,-16.3,19.3],
    [44,-25,47.1,-25,50.5,-15.5,49.3,-12,47,-15.5,44.2,-16.5,43.3,-22],
  ];
  const WATER = [
    [-95,59,-92,57,-85,55.3,-80,51.5,-79,55,-77,60,-78,62.5,-87,64,-94,61], // Hudson Bay
    [27.5,42,28,43.5,29.5,45,30.5,46.3,33,45.9,33.3,44.5,35.5,45,36.6,45.3,38,46.8,39.2,47,37.5,45.3,38.5,44.3,40,43.4,41.6,41.6,39,41,36,41.7,33.5,42,31.5,41.2,29,41.2,28,41.5], // Black Sea
    [47,44.5,49.5,46.5,53,47,53.5,45,51,44,52.5,42,54,40.5,53.5,37.5,50.5,37,49,38.5,49.5,40.5,48,42], // Caspian
  ];
  const prep = list => list.map(a => {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < a.length; i += 2){ x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); y0 = Math.min(y0, a[i + 1]); y1 = Math.max(y1, a[i + 1]); }
    return { a, x0, x1, y0, y1 };
  });
  const LP = prep(LAND), WP = prep(WATER);
  function inside(P, x, y){
    if (x < P.x0 || x > P.x1 || y < P.y0 || y > P.y1) return false;
    const a = P.a, n = a.length; let c = false;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2){
      const xi = a[i], yi = a[i + 1], xj = a[j], yj = a[j + 1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  const isLand = (lon, lat) => LP.some(p => inside(p, lon, lat)) && !WP.some(p => inside(p, lon, lat));

  const TOP = 76, BOT = -56; // latitudes shown
  const COL = { turns: [241, 201, 106], realtime: [94, 240, 200] };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const esc = s => (window.C2 ? C2.esc(s) : String(s ?? ''));
  const flag = cc => (window.C2 && C2.flag ? C2.flag(cc) : '');
  const MODE = { turns: 'Turn-based', realtime: 'Real-time' };

  function mount(root){
    root.classList.add('wm');
    root.innerHTML = `<div class="wm-stage"><canvas class="wm-land" aria-hidden="true"></canvas><canvas class="wm-fx" aria-hidden="true"></canvas><div class="wm-tip" role="tooltip" hidden></div></div>
      <p class="wm-cap"><span class="wm-dot" aria-hidden="true"></span><b class="wm-n">0</b> games being played right now <span class="wm-legend"><i class="t"></i>Turn-based <i class="r"></i>Real-time</span></p>`;
    const stage = root.querySelector('.wm-stage'), land = root.querySelector('.wm-land'), fx = root.querySelector('.wm-fx');
    const tip = root.querySelector('.wm-tip'), num = root.querySelector('.wm-n');
    const g2 = fx.getContext('2d');
    let W = 0, H = 0, dpr = 1, games = new Map(), raf = 0, visible = true, hover = null;
    const X = lon => (lon + 180) / 360 * W, Y = lat => (TOP - lat) / (TOP - BOT) * H;

    function drawLand(){
      const r = stage.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(280, r.width); H = Math.round(W * (TOP - BOT) / 360 * 1.12);
      stage.style.height = H + 'px';
      for (const c of [land, fx]){ c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px'; }
      const g = land.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const step = Math.max(4.2, W / 170), rad = Math.max(0.8, step * 0.27);
      for (let y = step / 2; y < H; y += step){
        const lat = TOP - y / H * (TOP - BOT);
        for (let x = step / 2; x < W; x += step){
          const lon = x / W * 360 - 180;
          if (!isLand(lon, lat)) continue;
          // a faint shimmer band across the middle, like the hero's hologram
          const glow = 0.16 + 0.14 * Math.exp(-Math.pow((lat - 25) / 40, 2));
          g.fillStyle = `rgba(80,226,190,${glow.toFixed(3)})`;
          g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
        }
      }
    }

    function update(list){
      if (!Array.isArray(list)) return;
      const t = performance.now(), seen = new Set();
      for (const g of list){
        seen.add(g.id);
        const have = games.get(g.id);
        if (have){ have.g = g; have.out = 0; }
        else games.set(g.id, { g, born: t, out: 0, phase: Math.random() * Math.PI * 2 });
      }
      for (const [id, s] of games) if (!seen.has(id) && !s.out) s.out = t;
      num.textContent = list.length.toLocaleString();
      if (reduce.matches) frame(t + 5000);
    }

    function frame(t){
      g2.setTransform(dpr, 0, 0, dpr, 0, 0);
      g2.clearRect(0, 0, W, H);
      const still = reduce.matches;
      g2.globalCompositeOperation = 'lighter';
      for (const [id, s] of games){
        let a = still ? 1 : Math.min(1, (t - s.born) / 1400);
        if (s.out){ a *= Math.max(0, 1 - (t - s.out) / 1400); if (a <= 0 && !still){ games.delete(id); continue; } if (still){ games.delete(id); continue; } }
        const g = s.g, c = COL[g.mode] || COL.turns;
        const ax = X(g.a.lon), ay = Y(g.a.lat), bx = X(g.b.lon), by = Y(g.b.lat);
        const far = g.a.country !== g.b.country;
        if (far){
          const mx = (ax + bx) / 2, my = (ay + by) / 2 - Math.hypot(bx - ax, by - ay) * 0.28;
          g2.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${(0.22 * a).toFixed(3)})`;
          g2.lineWidth = 1;
          g2.beginPath(); g2.moveTo(ax, ay); g2.quadraticCurveTo(mx, my, bx, by); g2.stroke();
          if (!still){
            // a spark running along the arc
            const u = ((t / 2600 + s.phase) % 1), v = 1 - u;
            const px = v * v * ax + 2 * u * v * mx + u * u * bx, py = v * v * ay + 2 * u * v * my + u * u * by;
            g2.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${(0.7 * a).toFixed(3)})`;
            g2.beginPath(); g2.arc(px, py, 1.3, 0, Math.PI * 2); g2.fill();
          }
        }
        const pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(t / 520 + s.phase);
        const hot = hover && hover.id === id;
        for (const [x, y] of far ? [[ax, ay], [bx, by]] : [[ax, ay]]){
          const r = (hot ? 9 : 6) + pulse * 4;
          const grd = g2.createRadialGradient(x, y, 0, x, y, r);
          grd.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${(0.75 * a).toFixed(3)})`);
          grd.addColorStop(0.35, `rgba(${c[0]},${c[1]},${c[2]},${(0.28 * a).toFixed(3)})`);
          grd.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
          g2.fillStyle = grd; g2.beginPath(); g2.arc(x, y, r, 0, Math.PI * 2); g2.fill();
          g2.fillStyle = `rgba(255,255,255,${(0.85 * a).toFixed(3)})`;
          g2.beginPath(); g2.arc(x, y, hot ? 2.2 : 1.5, 0, Math.PI * 2); g2.fill();
        }
      }
      g2.globalCompositeOperation = 'source-over';
    }
    function loop(t){
      raf = 0;
      if (!visible || document.hidden || reduce.matches) return;
      frame(t);
      raf = requestAnimationFrame(loop);
    }
    const kick = () => { if (!raf && visible && !document.hidden && !reduce.matches) raf = requestAnimationFrame(loop); else if (reduce.matches) frame(performance.now() + 5000); };

    // tooltip: the nearest game dot under the pointer
    function pickAt(px, py){
      let best = null, bd = 14 * 14;
      for (const [id, s] of games){
        if (s.out) continue;
        const g = s.g;
        for (const p of [g.a, g.b]){
          const d = (X(p.lon) - px) ** 2 + (Y(p.lat) - py) ** 2;
          if (d < bd){ bd = d; best = { id, g, x: X(p.lon), y: Y(p.lat) }; }
        }
      }
      return best;
    }
    function showTip(e){
      const r = stage.getBoundingClientRect();
      const h = pickAt(e.clientX - r.left, e.clientY - r.top);
      hover = h;
      if (!h){ tip.hidden = true; stage.style.cursor = ''; if (reduce.matches) frame(performance.now() + 5000); return; }
      const g = h.g, who = p => `<span class="wm-p">${flag(p.country)} <b>${esc(p.username)}</b> <span class="wm-elo">${esc(p.elo)}</span></span>`;
      tip.innerHTML = `${who(g.a)}<span class="wm-vs">vs</span>${who(g.b)}<span class="wm-mode">${MODE[g.mode] || ''}${g.watch ? ' \u00B7 press to watch' : ''}</span>`;
      stage.style.cursor = g.watch ? 'pointer' : '';
      tip.hidden = false;
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.left = Math.max(4, Math.min(W - tw - 4, h.x - tw / 2)) + 'px';
      tip.style.top = (h.y - th - 14 < 4 ? h.y + 14 : h.y - th - 14) + 'px';
      if (reduce.matches) frame(performance.now() + 5000);
    }
    stage.addEventListener('pointermove', showTip);
    stage.addEventListener('pointerdown', showTip);
    // only games that can really be watched carry `watch` (server/presence.js)
    stage.addEventListener('click', () => { if (hover && hover.g.watch) location.href = '/watch?g=' + encodeURIComponent(hover.g.watch); });
    stage.addEventListener('pointerleave', () => { hover = null; tip.hidden = true; });

    drawLand();
    let rw = W;
    new ResizeObserver(() => { const w = stage.getBoundingClientRect().width; if (Math.abs(w - rw) > 2){ rw = w; drawLand(); kick(); frame(performance.now()); } }).observe(stage);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); kick(); }).observe(stage);
    document.addEventListener('visibilitychange', kick);
    reduce.addEventListener?.('change', kick);
    window.addEventListener('c2:presence', e => { update(e.detail && e.detail.games); kick(); });
    if (window.__c2presence) update(window.__c2presence.games);
    kick();
    return { update };
  }

  window.C2Map = { mount, isLand };
  document.addEventListener('DOMContentLoaded', () => { for (const el of document.querySelectorAll('[data-worldmap]')) mount(el); });
})();
