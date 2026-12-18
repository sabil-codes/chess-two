// Landing page 3D hero: Three.js ambient chess pucks, parallax camera, impulse physics.
// Falls back to 2D Canvas when WebGL is unavailable (headless / restricted browsers).
'use strict';
(function () {
  var use3d = typeof window !== 'undefined' && typeof window.THREE === 'function';
  var THREE = use3d ? window.THREE : null;

  // ---- 3D helpers (declared, not executed) ----
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function puckGeometry(radius, height) {
    return new THREE.CylinderGeometry(radius, radius, height, 32, 1);
  }
  function makePuckMaterial(color, emissive, emissiveIntensity) {
    return new THREE.MeshStandardMaterial({
      color: color, emissive: emissive || color, emissiveIntensity: emissiveIntensity || 0,
      metalness: 0.65, roughness: 0.35
    });
  }
  function spawnSpark(pos, color) {
    var geo = new THREE.SphereGeometry(0.04, 6, 6);
    var mat = new THREE.MeshBasicMaterial({ color: color });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    scene.add(mesh);
    sparks.push({ mesh: mesh, vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, Math.random() * 0.3, (Math.random() - 0.5) * 0.4), life: 1.0 });
  }

  // 3D state
  var pieces3d = [], sparks = [], hovered = null;
  var mouse = new THREE.Vector2(9999, 9999);
  var raycaster = new THREE.Raycaster();
  var cameraTarget = new THREE.Vector3();
  var clock = null;

  var COLORS = {
    obsidian: 0x0b1210, emerald: 0x24614a, emeraldBright: 0x3ab87a,
    brass: 0xd4a640, brassGlow: 0xf1c96a, ivory: 0xf2eee2, ebony: 0x2a2521, hit: 0xe0533d
  };

  // ---- 2D Canvas fallback (declared, not executed) ----
  function COLORS_2D() {
    return { obsidian: '#0b1210', emerald: '#24614a', brass: '#d4a640', brassGlow: '#f1c96a',
      ivory: '#f2eee2', ebony: '#2a2521', hit: '#e0533d', emeraldBright: '#3ab87a' };
  }
  function drawPuck2(ctx, x, y, r, col, glow) {
    var grad = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r);
    if (col === COLORS_2D().ivory) { grad.addColorStop(0, '#fff8e8'); grad.addColorStop(0.5, '#e8e0c8'); grad.addColorStop(1, '#c4b898'); }
    else if (col === COLORS_2D().ebony) { grad.addColorStop(0, '#3a3531'); grad.addColorStop(0.5, '#2a2521'); grad.addColorStop(1, '#1a1511'); }
    else if (col === COLORS_2D().brass) { grad.addColorStop(0, '#f1c96a'); grad.addColorStop(0.5, '#d4a640'); grad.addColorStop(1, '#8a6a20'); }
    else if (col === COLORS_2D().hit) { grad.addColorStop(0, '#ff8866'); grad.addColorStop(0.5, '#e0533d'); grad.addColorStop(1, '#8a2018'); }
    else { grad.addColorStop(0, '#88ddaa'); grad.addColorStop(0.5, '#3ab87a'); grad.addColorStop(1, '#1a6a4a'); }
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = grad; ctx.fill();
    if (glow) { ctx.shadowColor = col; ctx.shadowBlur = glow; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.strokeStyle = col; ctx.lineWidth = 0.5; ctx.stroke(); ctx.shadowBlur = 0; }
  }
  function spawnSpark2(sparks, x, y, col) {
    for (var i = 0; i < 6; i++) { sparks.push({ x: x, y: y, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, life: 1.0, col: col }); }
  }

  // 2D state
  var pieces2d = [], sparks2d = [];
  var mouse2 = { x: 9999, y: 9999 };
  var cW = 0, cH = 0;

  // ---- 3D init (declared, not executed) ----
  function init() {
    var hero = document.getElementById('hero-3d');
    if (!hero) return;

    try {
      var w = window.innerWidth, h = window.innerHeight;
      var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      hero.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      scene.background = new THREE.Color(COLORS.obsidian);
      scene.fog = new THREE.FogExp2(COLORS.obsidian, 0.012);

      camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 200);
      camera.position.set(0, 12, 18);
      camera.lookAt(0, 0, 0);

      scene.add(new THREE.AmbientLight(0x1a2e25, 0.5));
      var dirLight = new THREE.DirectionalLight(0xc8dcd0, 1.2); dirLight.position.set(5, 15, 8); scene.add(dirLight);
      var rimLight = new THREE.DirectionalLight(COLORS.emerald, 0.6); rimLight.position.set(-8, 3, -10); scene.add(rimLight);
      var bp1 = new THREE.PointLight(COLORS.brass, 1.5, 30, 2); bp1.position.set(3, 5, 5); scene.add(bp1);
      var bp2 = new THREE.PointLight(COLORS.brassGlow, 0.8, 25, 2); bp2.position.set(-4, 4, -3); scene.add(bp2);

      var groundMat = new THREE.MeshStandardMaterial({ color: 0x0e1a16, metalness: 0.4, roughness: 0.8 });
      var ground = new THREE.Mesh(puckGeometry(60, 0.05), groundMat); ground.position.y = -0.3; scene.add(ground);

      var types = [
        { r: 0.5, h: 0.35, y: 0.8, x: -3, z: -2, col: COLORS.ivory },
        { r: 0.5, h: 0.35, y: 1.5, x: 4, z: -4, col: COLORS.ebony },
        { r: 0.7, h: 0.45, y: 1.0, x: -1, z: -6, col: COLORS.ivory },
        { r: 0.7, h: 0.45, y: 2.0, x: 2, z: -8, col: COLORS.ebony },
        { r: 0.85, h: 0.55, y: 0.6, x: 6, z: -3, col: COLORS.brass },
        { r: 0.85, h: 0.55, y: 1.8, x: -5, z: -7, col: COLORS.brass },
        { r: 1.0, h: 0.6, y: 1.2, x: 0, z: -10, col: COLORS.ivory },
        { r: 1.0, h: 0.6, y: 2.5, x: -3, z: -12, col: COLORS.ebony },
        { r: 0.4, h: 0.3, y: 0.5, x: 7, z: -9, col: COLORS.hit },
        { r: 0.4, h: 0.3, y: 2.2, x: -7, z: -5, col: COLORS.hit },
        { r: 0.3, h: 0.2, y: 1.0, x: 3, z: -11, col: COLORS.emeraldBright },
        { r: 0.3, h: 0.2, y: 3.0, x: -2, z: -4, col: COLORS.emeraldBright },
        { r: 0.6, h: 0.4, y: 1.5, x: -6, z: -2, col: COLORS.ivory },
        { r: 0.6, h: 0.4, y: 0.7, x: 5, z: -6, col: COLORS.ebony },
        { r: 0.9, h: 0.5, y: 2.0, x: 1, z: -14, col: COLORS.brass },
        { r: 0.5, h: 0.35, y: 0.9, x: -8, z: -1, col: COLORS.ivory }
      ];

      for (var i = 0; i < types.length; i++) {
        var t = types[i];
        var geo = puckGeometry(t.r, t.h);
        var mat = makePuckMaterial(t.col, t.col, (t.col === COLORS.brass || t.col === COLORS.hit || t.col === COLORS.emeraldBright) ? 0.1 + Math.random() * 0.15 : 0.03);
        var mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(t.x, t.y, t.z);
        mesh.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.3);
        scene.add(mesh);
        pieces3d.push({
          mesh: mesh, vel: new THREE.Vector3((Math.random() - 0.5) * 0.08, (Math.random() - 0.3) * 0.04, (Math.random() - 0.5) * 0.06),
          angularVel: new THREE.Vector3((Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.02),
          baseY: t.y, phaseY: Math.random() * Math.PI * 2, phaseX: Math.random() * Math.PI * 2,
          bobSpeed: 0.3 + Math.random() * 0.5, bobAmpY: 0.15 + Math.random() * 0.25, bobAmpX: 0.3 + Math.random() * 0.5,
          glow: (t.col === COLORS.brass || t.col === COLORS.hit || t.col === COLORS.emeraldBright) ? 0.15 + Math.random() * 0.25 : 0,
          mass: t.r * 2, radius: t.r, material: mat, baseEmissive: mat.emissiveIntensity
        });
      }

      var pCount = 300, pGeo = new THREE.BufferGeometry(), pPos = new Float32Array(pCount * 3);
      for (var i = 0; i < pCount; i++) { pPos[i * 3] = (Math.random() - 0.5) * 60; pPos[i * 3 + 1] = Math.random() * 15; pPos[i * 3 + 2] = (Math.random() - 0.5) * 40 - 5; }
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      scene.add(new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xd4a640, size: 0.04, transparent: true, opacity: 0.25, sizeAttenuation: true })));

      hero.addEventListener('mousemove', function (e) {
        var rect = hero.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      }, false);
      hero.addEventListener('click', function (e) {
        raycaster.setFromCamera(mouse, camera);
        var meshes = pieces3d.map(function (p) { return p.mesh; });
        var intersects = raycaster.intersectObjects(meshes);
        if (intersects.length > 0) {
          var hitMesh = intersects[0].object;
          for (var i = 0; i < pieces3d.length; i++) {
            if (pieces3d[i].mesh === hitMesh) {
              var dir = new THREE.Vector3().subVectors(hitMesh.position, camera.position).normalize();
              pieces3d[i].vel.add(dir.multiplyScalar(0.5));
              pieces3d[i].vel.y += 0.3;
              for (var s = 0; s < 12; s++) spawnSpark(hitMesh.position.clone(), COLORS.brassGlow);
              break;
            }
          }
        }
      }, false);
      window.addEventListener('resize', function () {
        var w = window.innerWidth, h = window.innerHeight;
        camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
      }, false);

      clock = new THREE.Clock();
      animate();
    } catch (e) {
      do2dFallback();
    }
  }

  // ---- 3D animate (declared, not executed) ----
  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.05), t = clock.getElapsedTime();

    cameraTarget.x = lerp(cameraTarget.x, mouse.x * 4, 0.03);
    cameraTarget.y = lerp(cameraTarget.y, 12 + mouse.y * -2, 0.03);
    cameraTarget.z = lerp(cameraTarget.z, 18, 0.03);
    camera.position.x = lerp(camera.position.x, cameraTarget.x, 0.03);
    camera.position.y = lerp(camera.position.y, cameraTarget.y, 0.03);
    camera.position.z = lerp(camera.position.z, cameraTarget.z, 0.03);
    camera.lookAt(0, 1, -4);

    // Hover
    raycaster.setFromCamera(mouse, camera);
    var meshes = pieces3d.map(function (p) { return p.mesh; });
    var intersects = raycaster.intersectObjects(meshes);
    var newHovered = null;
    if (intersects.length > 0) {
      var hitMesh = intersects[0].object;
      for (var i = 0; i < pieces3d.length; i++) { if (pieces3d[i].mesh === hitMesh) { newHovered = pieces3d[i]; break; } }
    }
    if (hovered !== newHovered) {
      if (hovered) hovered.material.emissiveIntensity = hovered.baseEmissive || 0.02;
      hovered = newHovered;
      if (hovered) { hovered.baseEmissive = hovered.material.emissiveIntensity; hovered.material.emissiveIntensity = 0.3; }
    }

    // Physics
    for (var j = 0; j < pieces3d.length; j++) {
      var p = pieces3d[j];
      p.mesh.position.y = p.baseY + Math.sin(t * p.bobSpeed + p.phaseY) * p.bobAmpY;
      p.mesh.position.x += Math.sin(t * 0.2 + p.phaseX) * 0.001;
      p.mesh.position.add(p.vel);
      p.mesh.rotation.x += p.angularVel.x; p.mesh.rotation.z += p.angularVel.z; p.mesh.rotation.y += p.angularVel.y * 0.5;
      p.vel.multiplyScalar(0.995); p.angularVel.multiplyScalar(0.99);
      if (p.mesh.position.y > 6) { p.mesh.position.y = 6; p.vel.y = Math.abs(p.vel.y) * 0.4; }
      if (p.mesh.position.y < 0.2) { p.mesh.position.y = 0.2; p.vel.y = Math.abs(p.vel.y) * 0.4; }
      if (p.glow > 0) p.material.emissiveIntensity = p.glow * (0.7 + 0.3 * Math.sin(t * 1.5 + j));

      for (var k = j + 1; k < pieces3d.length; k++) {
        var q = pieces3d[k];
        var dx = p.mesh.position.x - q.mesh.position.x, dy = p.mesh.position.y - q.mesh.position.y, dz = p.mesh.position.z - q.mesh.position.z;
        var dist = Math.sqrt(dx * dx + dy * dy + dz * dz), minDist = (p.radius + q.radius) * 1.2;
        if (dist < minDist && dist > 0.001) {
          var nx = dx / dist, ny = dy / dist, nz = dz / dist, overlap = minDist - dist;
          p.mesh.position.x += nx * overlap * 0.5; p.mesh.position.y += ny * overlap * 0.5; p.mesh.position.z += nz * overlap * 0.5;
          q.mesh.position.x -= nx * overlap * 0.5; q.mesh.position.y -= ny * overlap * 0.5; q.mesh.position.z -= nz * overlap * 0.5;
          var relVel = new THREE.Vector3(p.vel.x - q.vel.x, p.vel.y - q.vel.y, p.vel.z - q.vel.z);
          var dot = relVel.dot(new THREE.Vector3(nx, ny, nz));
          if (dot < 0) { var imp = dot * 0.5; p.vel.x -= imp * nx; p.vel.y -= imp * ny; p.vel.z -= imp * nz; q.vel.x += imp * nx; q.vel.y += imp * ny; q.vel.z += imp * nz; }
          if (Math.random() < 0.05) spawnSpark(new THREE.Vector3().addVectors(p.mesh.position, q.mesh.position).multiplyScalar(0.5), COLORS.emeraldBright);
        }
      }
    }

    // Sparks update
    for (var s = sparks.length - 1; s >= 0; s--) {
      var sp = sparks[s]; sp.life -= dt * 1.5;
      if (sp.life <= 0) { scene.remove(sp.mesh); sp.mesh.geometry.dispose(); sp.mesh.material.dispose(); sparks.splice(s, 1); continue; }
      sp.mesh.position.add(sp.vel); sp.vel.y -= dt * 0.8; sp.mesh.material.opacity = sp.life; sp.mesh.scale.setScalar(0.5 + sp.life * 0.5);
    }

    // Particle drift
    scene.children.forEach(function (child) {
      if (child.isPoints) { var pos = child.geometry.attributes.position; for (var i = 0; i < pos.count; i++) { var y = pos.getY(i); y -= 0.003; if (y < 0) y = 15; pos.setY(i, y); } pos.needsUpdate = true; }
    });

    renderer.render(scene, camera);
  }

  // ---- 2D fallback functions (declared, not executed) ----
  function createPucks2() {
    var types = [
      { r: 18, col: COLORS_2D().ivory, y: 0.15, x: 0.2 },
      { r: 18, col: COLORS_2D().ebony, y: 0.25, x: 0.7 },
      { r: 24, col: COLORS_2D().ivory, y: 0.18, x: 0.5 },
      { r: 24, col: COLORS_2D().ebony, y: 0.35, x: 0.3 },
      { r: 28, col: COLORS_2D().brass, y: 0.12, x: 0.8 },
      { r: 28, col: COLORS_2D().brass, y: 0.3, x: 0.15 },
      { r: 32, col: COLORS_2D().ivory, y: 0.2, x: 0.55 },
      { r: 32, col: COLORS_2D().ebony, y: 0.4, x: 0.4 },
      { r: 14, col: COLORS_2D().hit, y: 0.1, x: 0.9 },
      { r: 14, col: COLORS_2D().hit, y: 0.35, x: 0.1 },
      { r: 12, col: COLORS_2D().emeraldBright, y: 0.22, x: 0.6 },
      { r: 12, col: COLORS_2D().emeraldBright, y: 0.45, x: 0.45 }
    ];
    for (var i = 0; i < types.length; i++) {
      var t = types[i];
      pieces2d.push({ x: cW * t.x + (Math.random() - 0.5) * 80, y: cH * t.y + (Math.random() - 0.5) * 40, vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.3) * 0.2, r: t.r, col: t.col, phase: Math.random() * Math.PI * 2 });
    }
  }

  function resize2() {
    var canvas = document.getElementById('hero-3d-canvas');
    if (!canvas) return;
    cW = canvas.width = window.innerWidth;
    cH = canvas.height = window.innerHeight;
  }

  function draw2d() {
    requestAnimationFrame(draw2d);
    resize2();
    var canvas = document.getElementById('hero-3d-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = COLORS_2D().obsidian;
    ctx.fillRect(0, 0, cW, cH);

    var bgGrad = ctx.createRadialGradient(cW * 0.3, cH * 0.3, 0, cW * 0.3, cH * 0.3, cW * 0.6);
    bgGrad.addColorStop(0, 'rgba(36,97,74,0.15)'); bgGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, cW, cH);
    var bgGrad2 = ctx.createRadialGradient(cW * 0.7, cH * 0.6, 0, cW * 0.7, cH * 0.6, cW * 0.3);
    bgGrad2.addColorStop(0, 'rgba(212,166,64,0.06)'); bgGrad2.addColorStop(1, 'transparent');
    ctx.fillStyle = bgGrad2; ctx.fillRect(0, 0, cW, cH);

    var cColors = COLORS_2D();
    for (var i = 0; i < pieces2d.length; i++) {
      var p = pieces2d[i];
      p.x += p.vx; p.y += p.vy + Math.sin(Date.now() * 0.0005 + p.phase) * 0.15;
      if (p.x < p.r) { p.x = p.r; p.vx = Math.abs(p.vx); }
      if (p.x > cW - p.r) { p.x = cW - p.r; p.vx = -Math.abs(p.vx); }
      if (p.y < p.r) { p.y = p.r; p.vy = Math.abs(p.vy); }
      if (p.y > cH - p.r) { p.y = cH - p.r; p.vy = -Math.abs(p.vy); }
      var glow = (p.col === cColors.brass || p.col === cColors.hit) ? 12 : 0;
      drawPuck2(ctx, p.x, p.y, p.r, p.col, glow);

      for (var j = i + 1; j < pieces2d.length; j++) {
        var q = pieces2d[j];
        var dx = p.x - q.x, dy = p.y - q.y, dist = Math.sqrt(dx * dx + dy * dy), minDist = (p.r + q.r) * 1.1;
        if (dist < minDist && dist > 0.001) {
          var nx = dx / dist, ny = dy / dist, overlap = (minDist - dist) * 0.5;
          p.x += nx * overlap; p.y += ny * overlap; q.x -= nx * overlap; q.y -= ny * overlap;
          var dot = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
          if (dot < 0) { p.vx -= dot * 0.3 * nx; p.vy -= dot * 0.3 * ny; q.vx += dot * 0.3 * nx; q.vy += dot * 0.3 * ny; }
          if (Math.random() < 0.03) spawnSpark2(sparks2d, (p.x + q.x) / 2, (p.y + q.y) / 2, cColors.emeraldBright);
        }
      }
    }

    // Sparks
    for (var s = sparks2d.length - 1; s >= 0; s--) {
      var sp = sparks2d[s]; sp.life -= 0.025;
      if (sp.life <= 0) { sparks2d.splice(s, 1); continue; }
      sp.x += sp.vx; sp.y += sp.vy; sp.vy += 0.05;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, 2 * sp.life, 0, Math.PI * 2); ctx.fillStyle = sp.col; ctx.globalAlpha = sp.life; ctx.fill(); ctx.globalAlpha = 1;
    }

    // Mouse interaction
    if (mouse2.x < 9999) {
      for (var i = 0; i < pieces2d.length; i++) {
        var p = pieces2d[i], dx = p.x - mouse2.x, dy = p.y - mouse2.y, dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < p.r * 3 && dist > 1) { p.vx += (dx / dist) * 0.15; p.vy += (dy / dist) * 0.15; }
      }
    }

    // Fog at edges
    var fogGrad = ctx.createRadialGradient(cW / 2, cH / 2, cW * 0.2, cW / 2, cH / 2, cW * 0.7);
    fogGrad.addColorStop(0, 'transparent'); fogGrad.addColorStop(1, COLORS_2D().obsidian);
    ctx.fillStyle = fogGrad; ctx.fillRect(0, 0, cW, cH);
  }

  function do2dFallback() {
    var hero = document.getElementById('hero-3d');
    if (!hero) return;

    var canvas = document.createElement('canvas');
    canvas.id = 'hero-3d-canvas';
    canvas.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;z-index:-2;pointer-events:none;';
    hero.appendChild(canvas);

    canvas.addEventListener('mousemove', function (e) { mouse2.x = e.clientX; mouse2.y = e.clientY; }, false);
    canvas.addEventListener('click', function (e) {
      for (var i = 0; i < pieces2d.length; i++) {
        var p = pieces2d[i], dx = p.x - e.clientX, dy = p.y - e.clientY, dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < p.r * 2) { p.vx += (dx / (dist || 1)) * 3; p.vy += (dy / (dist || 1)) * 3; spawnSpark2(sparks2d, p.x, p.y, COLORS_2D().brassGlow); }
      }
    }, false);
    window.addEventListener('resize', resize2, false);

    createPucks2();
    draw2d();
  }

  // ---- Boot (executed in browser, skipped in Node --check via guard) ----
  function boot() {
    if (use3d) init(); else do2dFallback();
  }

  if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else if (typeof document !== 'undefined') {
    boot();
  }

  // Expose for testing
  if (typeof window !== 'undefined') {
    window.__landing3d = { use3d: use3d };
  }
})();
