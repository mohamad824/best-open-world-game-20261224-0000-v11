(function () {
  'use strict';
  if (typeof window === 'undefined') return;
  var HD = window.HD;
  if (!HD || HD.artV9) return;

  var COVER = { x: -630, z: -380 };
  var BOSS = { x: 1255, z: -950 };
  var SUN_DIR = new THREE.Vector3(-0.45, 0.16, 0.88).normalize();

  var state = {
    scene: null, camera: null, renderer: null,
    sky: null, hemi: null, sun: null, sunTarget: null, rim: null, warm: null,
    built: null, group: null, mode: null, stage: null,
    river: null, windmillBlades: null,
    birds: [], clouds: [], motes: null, petals: null,
    lanterns: [], cape: null, shadowDiscs: [],
    embers: null, emberBase: null
  };

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rr(rng, a, b) { return a + (b - a) * rng(); }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function makeCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function makeTexture(c, repeat) {
    var t = new THREE.CanvasTexture(c);
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
    t.needsUpdate = true;
    return t;
  }
  function srgb(t) {
    if (THREE.SRGBColorSpace !== undefined) t.colorSpace = THREE.SRGBColorSpace;
    else if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function glowTexture() {
    var c = makeCanvas(128, 128), g = c.getContext('2d');
    var grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(255,230,180,0.8)');
    grd.addColorStop(0.6, 'rgba(255,160,80,0.25)');
    grd.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    return srgb(makeTexture(c));
  }
  function noiseTexture() {
    var c = makeCanvas(128, 128), g = c.getContext('2d');
    var img = g.createImageData(128, 128);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = 120 + ((i * 37) % 80);
      img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return srgb(makeTexture(c, 6));
  }
  function plasterTexture() {
    var c = makeCanvas(64, 64), g = c.getContext('2d');
    g.fillStyle = '#d9c7a8'; g.fillRect(0, 0, 64, 64);
    for (var i = 0; i < 200; i++) {
      var a = (i * 97) % 64, b = (i * 131) % 64;
      g.fillStyle = 'rgba(120,90,60,' + (((i * 17) % 12) / 100) + ')';
      g.fillRect(a, b, 2, 2);
    }
    return srgb(makeTexture(c, 4));
  }
  function shingleTexture() {
    var c = makeCanvas(64, 64), g = c.getContext('2d');
    g.fillStyle = '#6b4a3a'; g.fillRect(0, 0, 64, 64);
    for (var y = 0; y < 64; y += 8) {
      for (var x = (y / 8 % 2) * 4; x < 64; x += 8) {
        g.fillStyle = 'rgba(40,25,15,0.35)';
        g.fillRect(x, y, 7, 7);
      }
    }
    return srgb(makeTexture(c, 5));
  }
  function woodTexture() {
    var c = makeCanvas(64, 64), g = c.getContext('2d');
    g.fillStyle = '#7a5230'; g.fillRect(0, 0, 64, 64);
    for (var i = 0; i < 12; i++) {
      g.strokeStyle = 'rgba(40,25,10,' + (0.2 + ((i*7)%30)/100) + ')';
      g.beginPath();
      g.moveTo(0, i * 5 + (i * 3 % 3));
      g.lineTo(64, i * 5 + (i * 3 % 3));
      g.stroke();
    }
    return srgb(makeTexture(c, 3));
  }
  function stoneTexture() {
    var c = makeCanvas(64, 64), g = c.getContext('2d');
    g.fillStyle = '#8a8378'; g.fillRect(0, 0, 64, 64);
    for (var i = 0; i < 60; i++) {
      g.fillStyle = 'rgba(60,55,50,' + (0.1 + ((i*13)%25)/100) + ')';
      g.fillRect((i*37)%64, (i*71)%64, 3, 3);
    }
    return srgb(makeTexture(c, 4));
  }
  function glowRadial() { return glowTexture(); }

  function mat(color, opts) {
    opts = opts || {};
    var m = new THREE.MeshStandardMaterial({ color: color });
    if (opts.roughness !== undefined) m.roughness = opts.roughness;
    if (opts.metalness !== undefined) m.metalness = opts.metalness;
    if (opts.emissive !== undefined) m.emissive = new THREE.Color(opts.emissive);
    if (opts.emissiveIntensity !== undefined) m.emissiveIntensity = opts.emissiveIntensity;
    if (opts.map) m.map = opts.map;
    if (opts.transparent) m.transparent = true;
    if (opts.opacity !== undefined) m.opacity = opts.opacity;
    if (opts.side !== undefined) m.side = opts.side;
    if (opts.flatShading) m.flatShading = true;
    return m;
  }
  function basicMat(color, opts) {
    opts = opts || {};
    var m = new THREE.MeshBasicMaterial({ color: color });
    if (opts.transparent) m.transparent = true;
    if (opts.opacity !== undefined) m.opacity = opts.opacity;
    if (opts.side !== undefined) m.side = opts.side;
    if (opts.depthWrite === false) m.depthWrite = false;
    return m;
  }

  function baseY(cx, cz) { return HD.terrain.getHeight(cx, cz) + 0.32; }
  function stageY(cx, cz, x, z) {
    var dist = Math.hypot(x - cx, z - cz);
    return baseY(cx, cz) + smooth(35, 95, dist) * (1.2 + 0.8 * Math.sin(x * 0.05) * Math.cos(z * 0.06));
  }
  function groundObject(obj, groundY) {
    if (!obj) return;
    obj.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(obj);
    obj.position.y += groundY - box.min.y;
  }

  function box(parent, w, h, d, material, x, y, z, rx, ry, rz) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function cyl(parent, rt, rb, h, segs, material, x, y, z, rx, ry, rz) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs || 8), material);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function cone(parent, r, h, segs, material, x, y, z, rx, ry, rz) {
    var m = new THREE.Mesh(new THREE.ConeGeometry(r, h, segs || 8), material);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function sph(parent, r, segs, material, x, y, z) {
    var m = new THREE.Mesh(new THREE.SphereGeometry(r, segs || 10, segs || 8), material);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function shadowDisc(parent, x, y, z, r) {
    var geo = new THREE.CircleGeometry(r, 16);
    var mmat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false });
    var m = new THREE.Mesh(geo, mmat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y + 0.03, z);
    m.renderOrder = -5;
    parent.add(m);
    state.shadowDiscs.push(m);
    return m;
  }

  // sky
  function buildSky() {
    if (state.sky) return state.sky;
    var geo = new THREE.SphereGeometry(850, 32, 16);
    var uniforms = {
      topColor: { value: new THREE.Color(0x24104d) },
      midColor: { value: new THREE.Color(0xa83a6e) },
      bottomColor: { value: new THREE.Color(0xff9a4d) },
      sunDir: { value: SUN_DIR.clone() }
    };
    var mat = new THREE.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: [
        'varying vec3 vDir;',
        'void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }'
      ].join('\n'),
      fragmentShader: [
        'varying vec3 vDir;',
        'uniform vec3 topColor;',
        'uniform vec3 midColor;',
        'uniform vec3 bottomColor;',
        'uniform vec3 sunDir;',
        'float hash(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453); }',
        'void main(){',
        '  vec3 d = normalize(vDir);',
        '  float h = d.y;',
        '  vec3 col = mix(bottomColor, midColor, smoothstep(-0.05, 0.35, h));',
        '  col = mix(col, topColor, smoothstep(0.25, 0.9, h));',
        '  float sd = max(dot(d, normalize(sunDir)), 0.0);',
        '  float disc = smoothstep(0.996, 0.999, sd);',
        '  float halo = pow(sd, 32.0) * 0.35;',
        '  col += vec3(1.0,0.85,0.55) * (disc * 1.6 + halo);',
        '  if (h > 0.35) {',
        '    float st = step(0.985, hash(floor(d*120.0)));',
        '    col += vec3(0.9,0.9,1.0) * st * 0.6 * smoothstep(0.35,0.9,h);',
        '  }',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n'),
      side: THREE.BackSide,
      depthWrite: false
    });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'artV9Sky';
    mesh.frustumCulled = false;
    mesh.renderOrder = -1000;
    state.sky = mesh;
    return mesh;
  }

  function applyBase(scene, camera, renderer) {
    if (scene) {
      scene.fog = new THREE.Fog(0xe8906a, 90, 620);
    }
    if (renderer) {
      try { renderer.toneMapping = THREE.ACESFilmicToneMapping; } catch (e) {}
      renderer.toneMappingExposure = 1.22;
      try { renderer.outputEncoding = THREE.sRGBEncoding; } catch (e) {}
      try { if (THREE.SRGBColorSpace !== undefined) renderer.outputColorSpace = THREE.SRGBColorSpace; } catch (e) {}
    }
    if (scene && !state.sky) {
      var sky = buildSky();
      scene.add(sky);
    }
    if (scene && !state.hemi) {
      state.hemi = new THREE.HemisphereLight(0xffc0a0, 0x2a6060, 0.7);
      scene.add(state.hemi);
      state.sun = new THREE.DirectionalLight(0xffb066, 1.7);
      state.sun.castShadow = true;
       state.sun.shadow.mapSize.width = 1024;
       state.sun.shadow.mapSize.height = 1024;
      state.sun.shadow.camera.left = -60;
      state.sun.shadow.camera.right = 60;
      state.sun.shadow.camera.top = 60;
      state.sun.shadow.camera.bottom = -60;
      state.sun.shadow.camera.near = 1;
      state.sun.shadow.camera.far = 500;
      state.sunTarget = new THREE.Object3D();
      state.sun.target = state.sunTarget;
      scene.add(state.sun);
      scene.add(state.sunTarget);
      state.rim = new THREE.DirectionalLight(0x8fb6ff, 0.6);
      scene.add(state.rim);
      state.warm = new THREE.PointLight(0xffb066, 1.0, 60);
      scene.add(state.warm);
    }
    if (HD.sky) {
      if (HD.sky.skyDome) HD.sky.skyDome.visible = false;
      if (HD.sky.sun) HD.sky.sun.visible = false;
      if (HD.sky.moon) HD.sky.moon.visible = false;
    }
  }

  function updateLightCenter(cx, cz) {
    if (!state.sun) return;
    var by = baseY(cx, cz);
    var center = new THREE.Vector3(cx, by, cz);
    state.sun.position.copy(center.clone().add(SUN_DIR.clone().multiplyScalar(300)));
    if (state.sunTarget) state.sunTarget.position.copy(center);
    state.rim.position.copy(center.clone().add(new THREE.Vector3(-200, 100, -150)));
    if (state.rim.target) {} else { state.rim.target = new THREE.Object3D(); state.scene.add(state.rim.target); }
    state.rim.target.position.copy(center);
    state.warm.position.set(cx - 3, by + 2, cz - 4);
  }

  function heroObj() { return (HD.hero && (HD.hero.object || HD.hero.mesh)) || null; }
  function horseObj() { return HD.horse ? HD.horse.object : null; }

  function hideLegacy(scene, group) {
    if (!scene) return;
    var hero = heroObj();
    var horse = horseObj();
    var bosses = (HD.creatures && HD.creatures.bosses) ? HD.creatures.bosses : [];
    scene.children.forEach(function (child) {
      if (child === group) return;
      if (child === state.sky) return;
      if (hero && child === hero) return;
      if (horse && child === horse) return;
      for (var i = 0; i < bosses.length; i++) { if (bosses[i] && bosses[i].mesh && child === bosses[i].mesh) return; }
      if (child instanceof THREE.Light) return;
      if (child.isLight) return;
      child.visible = false;
    });
  }

  function ensureOverlay() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('artV9Grade')) return;
    var d = document.createElement('div');
    d.id = 'artV9Grade';
    d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2;background:radial-gradient(ellipse at center, rgba(20,8,30,0) 40%, rgba(35,10,35,0.30) 74%, rgba(15,5,20,0.42) 100%),linear-gradient(180deg, rgba(255,150,90,0.06), rgba(40,10,60,0.09) 45%, rgba(10,5,20,0.16));mix-blend-mode:multiply;';
    document.body.appendChild(d);
  }

  // ---- cover stage ----
  function buildCover(group, cx, cz, rng) {
    var by = baseY(cx, cz);
    // ground disc
    var rings = 36, segs = 64, radius = 95;
    var pos = [], col = [], uv = [], idx = [];
    var cE = new THREE.Color(0x1e6b3a), cT = new THREE.Color(0x14524a), cG = new THREE.Color(0xc9a24a), cD = new THREE.Color(0x8a6238);
    var tmp = new THREE.Color();
    for (var r = 0; r <= rings; r++) {
      var rad = radius * r / rings;
      for (var s = 0; s <= segs; s++) {
        var a = (s / segs) * Math.PI * 2;
        var x = cx + Math.cos(a) * rad;
        var z = cz + Math.sin(a) * rad;
        var y = stageY(cx, cz, x, z);
        pos.push(x, y, z);
        var n = 0.5 + 0.5 * Math.sin(x * 0.09 + 2.0) * Math.cos(z * 0.077 - 1.1);
        var n2 = 0.5 + 0.5 * Math.sin(x * 0.021 - 0.7) * Math.cos(z * 0.027 + 1.9);
        tmp.copy(cE).lerp(cT, n2 * 0.6).lerp(cG, Math.pow(n, 2.0) * 0.35);
        if (rad > radius * 0.82) tmp.lerp(cD, 0.25);
        col.push(tmp.r, tmp.g, tmp.b);
        uv.push(rad / 12, (s / segs));
      }
    }
    for (r = 0; r < rings; r++) {
      for (s = 0; s < segs; s++) {
        var a2 = r * (segs + 1) + s;
        var b2 = a2 + segs + 1;
        idx.push(a2, a2 + 1, b2, a2 + 1, b2 + 1, b2);
      }
    }
    var ggeo = new THREE.BufferGeometry();
    ggeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    ggeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    ggeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    ggeo.setIndex(idx);
    ggeo.computeVertexNormals();
    var ground = new THREE.Mesh(ggeo, new THREE.MeshStandardMaterial({ vertexColors: true, map: noiseTexture(), roughness: 0.95, metalness: 0, side: THREE.DoubleSide }));
    ground.receiveShadow = true;
    ground.name = 'artV9Ground';
    group.add(ground);

    // stone path slabs along curve
    var pts = [{x:-3,z:-7},{x:-1,z:-1},{x:3,z:6},{x:8,z:14},{x:9,z:20}];
    // build curve
    var vpts = [];
    for (var i = 0; i < pts.length; i++) vpts.push(new THREE.Vector3(cx + pts[i].x, 0, cz + pts[i].z));
    var curve = new THREE.CatmullRomCurve3(vpts, false, 'catmullrom', 0.5);
    var N = 16;
    for (var i = 0; i < N; i++) {
      var t = i / (N - 1);
      var p = curve.getPoint(t);
      var tan = curve.getTangent(t);
      var ang = Math.atan2(tan.x, tan.z);
      var w = 2.2;
      var slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.9), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x9a9388 : 0x8a8278, roughness: 0.9, map: stoneTexture() }));
      slab.position.set(p.x, stageY(cx, cz, p.x, p.z) + 0.07, p.z);
      slab.rotation.y = ang;
      slab.receiveShadow = true; slab.castShadow = true;
      group.add(slab);
      shadowDisc(group, p.x, stageY(cx, cz, p.x, p.z), p.z, w * 0.45);
    }

    // river ribbon
    var rgeo = new THREE.PlaneGeometry(96, 4, 48, 6);
    var rpos = rgeo.attributes.position;
    for (var vi = 0; vi < rpos.count; vi++) {
      var lx = rpos.getX(vi), lz = rpos.getY(vi);
      var wx = cx + lx;
      var wz = cz + 17 + lz;
      rpos.setXYZ(vi, wx, stageY(cx, cz, wx, wz) + 0.08, wz);
    }
    rgeo.computeVertexNormals();
    var riverMat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, sunDir: { value: SUN_DIR } },
      vertexShader: 'varying vec2 vUv; varying vec3 vWorld; void main(){ vUv=uv; vec4 wp=modelMatrix*vec4(position,1.0); vWorld=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }',
      fragmentShader: [
        'uniform float time; varying vec2 vUv; varying vec3 vWorld;',
        'void main(){',
        '  vec2 q=vUv;',
        '  float edge=smoothstep(0.0,0.15,q.y)*smoothstep(1.0,0.85,q.y);',
        '  float wave=sin(q.x*60.0-time*2.0+q.y*10.0)*0.5+0.5;',
        '  float spark=pow(max(0.0,sin(q.x*120.0-time*3.0+q.y*20.0)),24.0);',
        '  vec3 col=mix(vec3(0.0,0.55,0.75),vec3(0.25,0.95,1.0),q.y);',
        '  col+=vec3(0.15,0.55,0.6)*wave*0.3;',
        '  col+=vec3(0.9,1.0,1.0)*spark*0.7;',
        '  col+=vec3(1.0)*edge*0.45;',
        '  gl_FragColor=vec4(col,1.0);',
        '}'
      ].join('\n'),
      side: THREE.DoubleSide
    });
    var river = new THREE.Mesh(rgeo, riverMat);
    river.name = 'artV9River';
    group.add(river);
    state.river = river;

    // bridge at x=9, z 14..24
    var bg = new THREE.Group();
    bg.name = 'artV9Bridge';
    var stoneMat = mat(0x8b8478, { roughness: 0.95, map: stoneTexture() });
    var railMat = mat(0x3b3530, { roughness: 0.9, map: woodTexture() });
    var lampMat = mat(0xffd27a, { emissive: 0xffa040, emissiveIntensity: 1.2, map: glowTexture() });
    for (var zi = 14; zi <= 24; zi++) {
      var t2 = (zi - 14) / 10;
      var yArc = stageY(cx, cz, cx + 7, cz + zi) + 0.08 + Math.sin(Math.PI * t2) * 1.6;
      var slab2 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 1.0), stoneMat);
      slab2.position.set(cx + 7, yArc, cz + zi);
      slab2.castShadow = true; slab2.receiveShadow = true;
      bg.add(slab2);
      shadowDisc(group, cx + 7, yArc - 0.35, cz + zi, 1.0);
    }
    // side rails
    for (var side = -1; side <= 1; side += 2) {
      for (var zi = 14; zi <= 24; zi += 2) {
        var t2 = (zi - 14) / 10;
        var yArc = stageY(cx, cz, cx + 7, cz + zi) + 0.08 + Math.sin(Math.PI * t2) * 1.6 + 0.9;
        var post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.8, 0.15), railMat);
        post.position.set(cx + 7 + side * 1.05, yArc, cz + zi);
        post.castShadow = true;
        bg.add(post);
      }
    }
    // 2 lanterns
    for (var li = 0; li < 2; li++) {
      var zl = cz + 16 + li * 6;
      var yl = stageY(cx, cz, cx + 7, zl) + 0.08 + Math.sin(Math.PI * ((zl - (cz + 14)) / 10)) * 1.6 + 2.0;
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.0, 6), railMat);
      pole.position.set(cx + 7 + (li === 0 ? -1.05 : 1.05), yl - 1.0, zl);
      bg.add(pole);
      var lamp = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, 0.25), lampMat);
      lamp.position.set(cx + 7 + (li === 0 ? -1.05 : 1.05), yl, zl);
      bg.add(lamp);
      state.lanterns.push(lamp);
    }
    group.add(bg);

    // village houses
    var houses = [
      { x: 10, z: 20, s: 2.295, roof: 0xb05a3a, ry: -0.4 },
      { x: 18, z: 24, s: 2.55, roof: 0x2a6b6b, ry: -0.25 },
      { x: 3, z: 26, s: 2.04, roof: 0x5a5a6a, ry: 0.15 },
      { x: 24, z: 18, s: 1.87, roof: 0x6a3a6a, ry: -0.55 },
      { x: -12, z: 24, s: 2.125, roof: 0xb05a3a, ry: 0.35 }
    ];
    var wallMat = mat(0xe8d9b8, { roughness: 0.85, map: plasterTexture() });
    var woodMat = mat(0x5a3a22, { roughness: 0.9, map: woodTexture() });
    for (var hi = 0; hi < houses.length; hi++) {
      var h = houses[hi];
      var hx = cx + h.x, hz = cz + h.z;
      var hy = stageY(cx, cz, hx, hz);
      var g = new THREE.Group();
      g.position.set(hx, hy, hz);
      g.rotation.y = h.ry + Math.PI;
      var sc = h.s * 0.78;
      // walls
      var walls = new THREE.Mesh(new THREE.BoxGeometry(3.2 * sc, 2.6 * sc, 2.8 * sc), wallMat);
      walls.position.y = 1.3 * sc;
      walls.castShadow = true; walls.receiveShadow = true;
      g.add(walls);
      // roof prism (cone-ish) using cylinder 4 sides
      var roof = new THREE.Mesh(new THREE.ConeGeometry(2.6 * sc, 1.9 * sc, 4), mat(h.roof, { roughness: 0.85, map: shingleTexture() }));
      roof.position.y = 2.6 * sc + 0.95 * sc;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      g.add(roof);
      // door
      var door = new THREE.Mesh(new THREE.BoxGeometry(0.7 * sc, 1.5 * sc, 0.1), woodMat);
      door.position.set(0, 0.75 * sc, 1.4 * sc + 0.05);
      g.add(door);
      // timber beam strips on camera-facing wall
      var beamMat = mat(0x5a3a22, { roughness: 0.9, map: woodTexture() });
      for (var bsi = 0; bsi < 3; bsi++) {
        var beam = new THREE.Mesh(new THREE.BoxGeometry(3.0 * sc, 0.12 * sc, 0.12), beamMat);
        beam.position.set(0, (0.6 + bsi * 0.9) * sc, 1.42 * sc);
        g.add(beam);
      }
      // windows glowing
      var winMat = mat(0xffd27a, { emissive: 0xffa040, emissiveIntensity: 2.4, map: glowTexture() });
      for (var wi = 0; wi < 2; wi++) {
        var wx = (wi === 0 ? -0.9 : 0.9) * sc;
        var wz = 1.42 * sc;
        var win = new THREE.Mesh(new THREE.BoxGeometry(0.5 * sc, 0.6 * sc, 0.08), winMat);
        win.position.set(wx, 1.6 * sc, wz);
        g.add(win);
        // frame
        var frame = new THREE.Mesh(new THREE.BoxGeometry(0.55 * sc, 0.65 * sc, 0.05), woodMat);
        frame.position.set(wx, 1.6 * sc, wz - 0.03);
        g.add(frame);
      }
      // chimney
      var chim = new THREE.Mesh(new THREE.BoxGeometry(0.45 * sc, 1.2 * sc, 0.45 * sc), mat(0x8a6a5a, { roughness: 0.9, map: stoneTexture() }));
      chim.position.set(0.9 * sc, 3.0 * sc, -0.9 * sc);
      g.add(chim);
      group.add(g);
      shadowDisc(group, hx, hy, hz, 1.8 * sc);
    }

    // windmill
    var wmx = cx - 19, wmz = cz + 34;
    var wmy = stageY(cx, cz, wmx, wmz);
    var wmg = new THREE.Group();
    wmg.position.set(wmx, wmy, wmz);
    // tower tapered stone
    var tower = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.0, 17, 8), mat(0x9a9388, { roughness: 0.9, map: stoneTexture() }));
    tower.position.y = 7.5;
    tower.castShadow = true; tower.receiveShadow = true;
    wmg.add(tower);
    // bell arch
    var arch = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.25, 8, 16, Math.PI), mat(0x7a5a3a, { roughness: 0.9 }));
    arch.position.y = 17.2;
    arch.rotation.x = Math.PI / 2;
    wmg.add(arch);
    // lit window
    var wwin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.1), mat(0xffd27a, { emissive: 0xffa040, emissiveIntensity: 1.4, map: glowTexture() }));
    wwin.position.set(0, 4, 1.9);
    wmg.add(wwin);
    // blades
    var bladeGroup = new THREE.Group();
    bladeGroup.position.set(0, 17, 0);
    bladeGroup.rotation.y = Math.PI;
    for (var bi = 0; bi < 4; bi++) {
      var blade = new THREE.Mesh(new THREE.BoxGeometry(0.15, 6, 0.6), mat(0x7a5230, { roughness: 0.9, map: woodTexture() }));
      blade.position.set(0, 3.0, 0);
      var arm = new THREE.Group();
      arm.rotation.z = bi * (Math.PI / 2);
      arm.add(blade);
      // lattice
      for (var li2 = 0; li2 < 3; li2++) {
        var rung = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.5), mat(0x5a3a22, { roughness: 0.9 }));
        rung.position.set(0, 1 + li2 * 1.2, 0);
        arm.add(rung);
      }
      bladeGroup.add(arm);
    }
    wmg.add(bladeGroup);
    group.add(wmg);
    state.windmillBlades = bladeGroup;
    shadowDisc(group, wmx, wmy, wmz, 2.2);

    // trees ~26
    var treeSpots = [
      [-11,6],[13,5],
      [-40,12],[-34,16],[-28,13],[-20,14],[-12,15],[-6,14],[6,13],[12,15],[18,14],[24,16],[30,15],[36,17],[40,19],
      [-38,24],[-30,26],[-22,22],[-14,28],[-4,26],[4,24],[10,28],[16,25],[22,27],[28,26],[34,29],[40,30],
      [-36,40],[-26,42],[-16,38],[-6,41],[8,39],[18,43],[28,41],[38,44],
      [-30,52],[-18,54],[-4,53],[10,55],[24,54],[36,55]
    ];
    // filter avoid corridor x -4..6 z<20 and houses
    var greens = [0x1f5e3a, 0x2e7a4a, 0x3a8a55, 0x4a9a5a];
    var trunkMat = mat(0x5a3a22, { roughness: 0.9, map: woodTexture() });
    var cnt = 0;
    for (var ti = 0; ti < treeSpots.length && cnt < 28; ti++) {
       var ts = treeSpots[ti];
       var isFrame = (ts[0] === -11 && ts[1] === 6) || (ts[0] === 13 && ts[1] === 5);
       if (ts[1] < 11 && !isFrame) continue;
       var tx = cx + ts[0], tz = cz + ts[1];
       if (tx - cx > -4 && tx - cx < 6 && tz - cz < 20) continue;
      // avoid houses
      var skip = false;
      for (var hi2 = 0; hi2 < houses.length; hi2++) {
        var hh = houses[hi2];
        if (Math.abs(ts[0] - hh.x) < 4 && Math.abs(ts[1] - hh.z) < 4) { skip = true; break; }
      }
      if (skip) continue;
       cnt++;
       var sc = rr(rng, 0.9, 1.7);
       if (isFrame) sc = Math.min(sc, 1.1);
      var ty = stageY(cx, cz, tx, tz);
      var isPine = rng() < 0.55;
      var tree = new THREE.Group();
      tree.position.set(tx, ty, tz);
      if (isPine) {
        var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.3 * sc, 2.6 * sc, 6), trunkMat);
        trunk.position.y = 1.3 * sc;
        tree.add(trunk);
        for (var ci = 0; ci < 4; ci++) {
          var coneR = (1.6 - ci * 0.35) * sc;
          var coneH = (1.5 - ci * 0.2) * sc;
          var tier = new THREE.Mesh(new THREE.ConeGeometry(coneR, coneH, 8), mat(greens[Math.floor(rng() * greens.length)], { roughness: 0.85 }));
          tier.position.y = 2.0 * sc + ci * 1.1 * sc;
          tier.castShadow = true;
          tree.add(tier);
        }
      } else {
        var trunk2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * sc, 0.35 * sc, 2.8 * sc, 6), trunkMat);
        trunk2.position.y = 1.4 * sc;
        tree.add(trunk2);
        // branches
        for (var bi2 = 0; bi2 < 3; bi2++) {
          var br = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * sc, 0.12 * sc, 1.4 * sc, 5), trunkMat);
          br.position.set((bi2 - 1) * 0.4 * sc, 2.4 * sc, 0);
          br.rotation.z = (bi2 - 1) * 0.6;
          tree.add(br);
        }
        var canopyColors = [0x3a7a3a, 0x4a8a3a, 0xc97a2a, 0x5a9a4a];
        for (var ci2 = 0; ci2 < 5; ci2++) {
          var blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 * sc, 0), mat(canopyColors[Math.floor(rng() * canopyColors.length)], { roughness: 0.9 }));
          blob.position.set(rr(rng, -0.8, 0.8) * sc, (2.6 + rr(rng, 0, 1.2)) * sc, rr(rng, -0.8, 0.8) * sc);
          blob.scale.setScalar(rr(rng, 0.8, 1.3));
          blob.castShadow = true;
          tree.add(blob);
        }
      }
      group.add(tree);
      shadowDisc(group, tx, ty, tz, 0.9 * sc);
    }

    // background trees layer 20 pines/broadleaf
    var bgTrunkMat = mat(0x5a3a22, { roughness: 0.9, map: woodTexture() });
    var bgGreens = [0x1f5e3a, 0x2e7a4a, 0x3a8a55, 0x4a9a5a, 0x3a7a3a, 0xc97a2a];
    for (var bti = 0; bti < 20; bti++) {
      var btx = cx + rr(rng, -45, 45);
      var btz = cz + rr(rng, 30, 58);
      var bty = stageY(cx, cz, btx, btz);
      var bsc = rr(rng, 1.3, 2.0);
      var bisPine = rng() < 0.5;
      var btree = new THREE.Group();
      btree.position.set(btx, bty, btz);
      if (bisPine) {
        var btrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * bsc, 0.3 * bsc, 2.6 * bsc, 6), bgTrunkMat);
        btrunk.position.y = 1.3 * bsc;
        btree.add(btrunk);
        for (var bci = 0; bci < 4; bci++) {
          var btier = new THREE.Mesh(new THREE.ConeGeometry((1.6 - bci * 0.35) * bsc, (1.5 - bci * 0.2) * bsc, 8), mat(bgGreens[Math.floor(rng() * bgGreens.length)], { roughness: 0.85 }));
          btier.position.y = 2.0 * bsc + bci * 1.1 * bsc;
          btier.castShadow = true;
          btree.add(btier);
        }
      } else {
        var btrunk2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * bsc, 0.35 * bsc, 2.8 * bsc, 6), bgTrunkMat);
        btrunk2.position.y = 1.4 * bsc;
        btree.add(btrunk2);
        for (var bci2 = 0; bci2 < 5; bci2++) {
          var bblob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 * bsc, 0), mat(bgGreens[Math.floor(rng() * bgGreens.length)], { roughness: 0.9 }));
          bblob.position.set(rr(rng, -0.8, 0.8) * bsc, (2.6 + rr(rng, 0, 1.2)) * bsc, rr(rng, -0.8, 0.8) * bsc);
          bblob.scale.setScalar(rr(rng, 0.8, 1.3));
          bblob.castShadow = true;
          btree.add(bblob);
        }
      }
      group.add(btree);
      shadowDisc(group, btx, bty, btz, 0.9 * bsc);
    }

    // foreground fence segments
    var fenceMat = mat(0x7a5230, { roughness: 0.9, map: woodTexture() });
    function fenceSeg(x1, z1, x2, z2) {
      var dx = x2 - x1, dz = z2 - z1;
      var len = Math.sqrt(dx * dx + dz * dz);
      var ang = Math.atan2(dx, dz);
      var steps = Math.max(2, Math.round(len / 1.6));
      for (var i = 0; i <= steps; i++) {
        var t3 = i / steps;
        var fx = x1 + dx * t3, fz = z1 + dz * t3;
        var fy = stageY(cx, cz, cx + fx, cz + fz);
        var post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.1, 6), fenceMat);
        post.position.set(cx + fx, fy + 0.55, cz + fz);
        group.add(post);
      }
      // rails
      for (var rli = 0; rli < 2; rli++) {
        var rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), fenceMat);
        rail.position.set(cx + (x1 + x2) / 2, stageY(cx, cz, cx + (x1 + x2) / 2, cz + (z1 + z2) / 2) + 0.45 + rli * 0.35, cz + (z1 + z2) / 2);
        rail.rotation.y = ang;
        group.add(rail);
      }
    }
    fenceSeg(-6.5, -3, -4, 5);
    fenceSeg(5.5, -4, 7, 4);

    // lantern posts
    var poleMat = mat(0x3b3530, { roughness: 0.9, map: woodTexture() });
    var glowMat = mat(0xffd27a, { emissive: 0xffa040, emissiveIntensity: 1.6, map: glowTexture() });
    var lampPositions = [{ x: -3.4, z: -2.5 }, { x: 4.6, z: 3.5 }];
    for (var lpi = 0; lpi < lampPositions.length; lpi++) {
      var lp = lampPositions[lpi];
      var lx = cx + lp.x, lz = cz + lp.z;
      var ly = stageY(cx, cz, lx, lz);
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 6), poleMat);
      pole.position.set(lx, ly + 1.2, lz);
      group.add(pole);
      var lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), glowMat);
      lamp.position.set(lx, ly + 2.45, lz);
      group.add(lamp);
      state.lanterns.push(lamp);
      // glow sprite
      var spriteMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffd27a, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending });
      var sprite = new THREE.Sprite(spriteMat);
      sprite.position.set(lx, ly + 2.45, lz);
      sprite.scale.set(1.5, 1.5, 1);
      group.add(sprite);
      shadowDisc(group, lx, ly, lz, 0.4);
    }

    // instanced grass 2200
    var grassGeo = new THREE.ConeGeometry(0.06, 0.35, 4);
    var grassMat = mat(0x3a8a4a, { roughness: 0.9 });
    var grass = new THREE.InstancedMesh(grassGeo, grassMat, 2200);
    grass.name = 'artV9Grass';
    var dummy = new THREE.Object3D();
    var gcol = grass.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(2200 * 3), 3);
    var idxG = 0;
    for (var gi = 0; gi < 2200; gi++) {
      var gx = rr(rng, -18, 18);
      var gz = rr(rng, -8, 14);
      if (gx > -2 && gx < 2 && gz < 14 && gz > -8) { /* path corridor skip */ if (Math.abs(gx) < 2.5 && gz < 14) { gi--; continue; } }
      var wx = cx + gx, wz = cz + gz;
      var wy = stageY(cx, cz, wx, wz);
      dummy.position.set(wx, wy + 0.17, wz);
      dummy.rotation.y = rr(rng, 0, Math.PI * 2);
      dummy.scale.setScalar(rr(rng, 0.7, 1.3));
      dummy.updateMatrix();
      grass.setMatrixAt(idxG, dummy.matrix);
      var gc = new THREE.Color().setHSL(0.28 + rr(rng, -0.05, 0.08), 0.55, 0.35 + rr(rng, 0, 0.15));
      gcol.setXYZ(idxG, gc.r, gc.g, gc.b);
      idxG++;
      if (idxG >= 2200) break;
    }
    grass.instanceMatrix.needsUpdate = true;
    gcol.needsUpdate = true;
    group.add(grass);

    // instanced flowers 600
    var flowerGeo = new THREE.ConeGeometry(0.08, 0.25, 5);
    var flowerColors = [0xff66aa, 0xffdd44, 0xffffff, 0xaa66ff];
    var flowers = new THREE.InstancedMesh(flowerGeo, mat(0xff66aa, { roughness: 0.8 }), 600);
    flowers.name = 'artV9Flowers';
    var fcol = flowers.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(600 * 3), 3);
    var idxF = 0;
    for (var fi = 0; fi < 600; fi++) {
      var fx = rr(rng, -18, 18);
      var fz = rr(rng, -8, 14);
      var wx = cx + fx, wz = cz + fz;
      var wy = stageY(cx, cz, wx, wz);
      dummy.position.set(wx, wy + 0.12, wz);
      dummy.rotation.y = rr(rng, 0, Math.PI * 2);
      dummy.scale.setScalar(rr(rng, 0.6, 1.1));
      dummy.updateMatrix();
      flowers.setMatrixAt(idxF, dummy.matrix);
      var fc = new THREE.Color(pick(rng, flowerColors));
      fcol.setXYZ(idxF, fc.r, fc.g, fc.b);
      idxF++;
      if (idxF >= 600) break;
    }
    flowers.instanceMatrix.needsUpdate = true;
    fcol.needsUpdate = true;
    group.add(flowers);

    // rocks few corners
    var rockMat = mat(0x7a7268, { roughness: 0.95, map: stoneTexture() });
    var rockSpots = [{x:-44,z:8},{x:42,z:10},{x:-40,z:52},{x:44,z:48},{x:0,z:58}];
    for (var rsi = 0; rsi < rockSpots.length; rsi++) {
      var rs = rockSpots[rsi];
      var rx = cx + rs.x, rz = cz + rs.z;
      var ry = stageY(cx, cz, rx, rz);
      var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rr(rng, 0.6, 1.2), 0), rockMat);
      rock.position.set(rx, ry + 0.4, rz);
      rock.scale.set(rr(rng, 0.8, 1.4), rr(rng, 0.6, 1.0), rr(rng, 0.8, 1.4));
      group.add(rock);
      shadowDisc(group, rx, ry, rz, 0.9);
    }

    // NPC figures x3
    var npcSpots = [{x:11.5,z:23.5},{x:17,z:24.5},{x:4.5,z:25.5}];
    var skinMat = mat(0xd9a07a, { roughness: 0.8 });
    var tunicColors = [0x3a5a8a, 0x8a3a3a, 0x3a7a5a];
    for (var npi = 0; npi < npcSpots.length; npi++) {
      var np = npcSpots[npi];
      var nx = cx + np.x, nz = cz + np.z;
      var ny = stageY(cx, cz, nx, nz);
      var ng = new THREE.Group();
      ng.position.set(nx, ny, nz);
      // legs
      for (var li3 = 0; li3 < 2; li3++) {
        var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.85, 6), mat(0x3a2a1a, { roughness: 0.9 }));
        leg.position.set((li3 === 0 ? -0.12 : 0.12), 0.42, 0);
        ng.add(leg);
      }
      // torso
      var torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.7, 8), mat(tunicColors[npi], { roughness: 0.85 }));
      torso.position.y = 1.18;
      ng.add(torso);
      // head
      var head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), skinMat);
      head.position.y = 1.72;
      ng.add(head);
      // hat
      var hat = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.2, 8), mat(0x5a3a22, { roughness: 0.9 }));
      hat.position.y = 1.92;
      ng.add(hat);
      // arms
      for (var ai = 0; ai < 2; ai++) {
        var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.6, 6), mat(tunicColors[npi], { roughness: 0.85 }));
        arm.position.set((ai === 0 ? -0.32 : 0.32), 1.18, 0);
        arm.rotation.z = (ai === 0 ? 0.4 : -0.4);
        ng.add(arm);
      }
      group.add(ng);
      shadowDisc(group, nx, ny, nz, 0.35);
    }

    // background mountains 6
    var mtnColors = [0x4a2a6a, 0x5a3a7a];
    for (var mi = 0; mi < 6; mi++) {
      var mx = cx + rr(rng, -160, 160);
      var mz = cz + rr(rng, 170, 230);
      var mh = rr(rng, 60, 90) * 0.75;
      var mr = rr(rng, 18, 30) * 1.6;
      var mtn = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 12), mat(mtnColors[mi % 2], { roughness: 0.95 }));
      mtn.position.set(mx, baseY(cx, cz) + mh * 0.5 - 2, mz);
      group.add(mtn);
      // snow cap
      var cap = new THREE.Mesh(new THREE.ConeGeometry(mr * 0.3, mh * 0.15, 12), mat(0xeaeaf0, { roughness: 0.8 }));
      cap.position.set(mx, baseY(cx, cz) + mh - mh * 0.07, mz);
      group.add(cap);
    }

    // low ridge cones (replacing hill cylinders)
    var ridgeColors = [0x2a3a4a, 0x2a3a4a, 0x2a3a4a];
    for (var ri = 0; ri < 3; ri++) {
      var rrx = [-90, 0, 90][ri];
      var rrz = rr(rng, 130, 165);
      var rrr = rr(rng, 26, 40);
      var rrh = rr(rng, 14, 22);
      var ridge = new THREE.Mesh(new THREE.ConeGeometry(rrr, rrh, 8), mat(0x2a3a4a, { roughness: 1 }));
      ridge.position.set(cx + rrx, baseY(cx, cz) + rrh * 0.5, cz + rrz);
      group.add(ridge);
    }

    // clouds 6 groups flattened spheres
    var cloudMat = mat(0xf5e0d0, { roughness: 1, transparent: true, opacity: 0.75 });
    for (var cli = 0; cli < 6; cli++) {
      var cg = new THREE.Group();
      var cy = rr(rng, 34, 54);
      var czc = cz + rr(rng, 75, 125);
      var cxc = cx + rr(rng, -80, 80);
      cg.position.set(cxc, cy, czc);
      for (var ci = 0; ci < 4; ci++) {
        var sp = new THREE.Mesh(new THREE.SphereGeometry(rr(rng, 4, 8), 8, 6), cloudMat);
        sp.position.set(rr(rng, -6, 6), rr(rng, -2, 2), rr(rng, -4, 4));
        sp.scale.set(1.4, 0.4, 1.2);
        cg.add(sp);
      }
      group.add(cg);
      state.clouds.push(cg);
    }

    // birds 7 two-triangle wings
    var birdMat = mat(0x2a1a2a, { roughness: 1 });
    for (var bri = 0; bri < 7; bri++) {
      var bg2 = new THREE.Group();
      var wingL = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.4), birdMat);
      var wingR = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.4), birdMat);
      wingL.position.x = -0.6; wingR.position.x = 0.6;
      bg2.add(wingL); bg2.add(wingR);
      bg2.position.set(cx + rr(rng, -60, 60), rr(rng, 28, 40), cz + rr(rng, 60, 110));
      bg2.userData = { phase: rng() * Math.PI * 2, speed: rr(rng, 0.4, 0.9), baseX: bg2.position.x, baseZ: bg2.position.z };
      group.add(bg2);
      state.birds.push(bg2);
    }

    // particles golden motes 160
    var moteGeo = new THREE.BufferGeometry();
    var mpos = new Float32Array(160 * 3);
    for (var mi2 = 0; mi2 < 160; mi2++) {
      mpos[mi2 * 3] = cx + rr(rng, -12, 12);
      mpos[mi2 * 3 + 1] = by + rr(rng, 0.5, 4.5);
      mpos[mi2 * 3 + 2] = cz + rr(rng, -12, 12);
    }
    moteGeo.setAttribute('position', new THREE.Float32BufferAttribute(mpos, 3));
    var moteMat = new THREE.PointsMaterial({ color: 0xffd27a, size: 0.12, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    var motes = new THREE.Points(moteGeo, moteMat);
    motes.name = 'artV9Motes';
    group.add(motes);
    state.motes = motes;
    state.moteBase = mpos.slice();

    // petals 120
    var petalGeo = new THREE.BufferGeometry();
    var ppos = new Float32Array(120 * 3);
    for (var pi = 0; pi < 120; pi++) {
      ppos[pi * 3] = cx + rr(rng, -20, 20);
      ppos[pi * 3 + 1] = by + rr(rng, 0.2, 3.5);
      ppos[pi * 3 + 2] = cz + rr(rng, -20, 20);
    }
    petalGeo.setAttribute('position', new THREE.Float32BufferAttribute(ppos, 3));
    var petalMat = new THREE.PointsMaterial({ color: 0xff88aa, size: 0.15, transparent: true, opacity: 0.8, blending: THREE.NormalBlending, depthWrite: false });
    var petals = new THREE.Points(petalGeo, petalMat);
    petals.name = 'artV9Petals';
    group.add(petals);
    state.petals = petals;
    state.petalBase = ppos.slice();
  }

  function dressHero() {
    var hero = heroObj();
    if (!hero || !HD.hero || !HD.hero.rig) return;
    var rig = HD.hero.rig;
    // pose
    try {
      if (rig.hipL) rig.hipL.rotation.x = -0.55;
      if (rig.kneeL) rig.kneeL.rotation.x = 1.0;
      if (rig.hipR) rig.hipR.rotation.x = 0.25;
      if (rig.torso) rig.torso.rotation.y = 0.2;
      if (rig.shoulderR) { rig.shoulderR.rotation.z = 2.2; rig.shoulderR.rotation.x = -0.4; }
      if (rig.elbowR) rig.elbowR.rotation.x = -0.3;
      if (rig.shoulderL) { rig.shoulderL.rotation.x = -0.9; rig.shoulderL.rotation.z = -0.3; }
      if (rig.head) rig.head.rotation.y = -0.25;
    } catch (e) {}
    // scale
    hero.scale.setScalar(2.15);
    try { if (rig.head) rig.head.scale.setScalar(1.18); } catch (e) {}
    // guard
    if (!rig.torso) return;
    // cape
    if (state.cape) { try { if (state.cape.parent) state.cape.parent.remove(state.cape); } catch (e) {} state.cape = null; }
    if (!state.cape) {
      var capeGeo = new THREE.PlaneGeometry(0.7, 1.5, 6, 8);
      var capeMat = mat(0x8a1a2a, { roughness: 0.9, side: THREE.DoubleSide });
      var cape = new THREE.Mesh(capeGeo, capeMat);
      cape.position.set(0, 0.55, -0.38);
      cape.rotation.x = 0.18;
      rig.torso.add(cape);
      state.cape = cape;
    }
    // shield disc attached handL
    if (rig.handL && !rig.handL.__shield) {
      var shGeo = new THREE.CircleGeometry(0.55, 16);
      var shMat = mat(0xc9a24a, { roughness: 0.6, metalness: 0.4 });
      var shield = new THREE.Mesh(shGeo, shMat);
      shield.position.set(0, 0, 0.1);
      shield.rotation.x = 0;
      rig.handL.add(shield);
      // emblem
      var emb = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), mat(0x8a1a2a, { roughness: 0.8 }));
      emb.position.z = 0.02;
      shield.add(emb);
      rig.handL.__shield = true;
    }
    // sword blade attached swordPivot or handR
    var attach = rig.swordPivot || rig.handR;
    if (attach && !attach.__sword) {
      var blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.04), mat(0xd0d0e0, { roughness: 0.3, metalness: 0.7, emissive: 0xccffff, emissiveIntensity: 0.8 }));
      blade.position.y = 0.8;
      attach.add(blade);
      // guard
      var guard = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.12), mat(0xc9a24a, { roughness: 0.6, metalness: 0.4 }));
      attach.add(guard);
      attach.__sword = true;
    }
    // scarf tails
    if (rig.torso && !rig.torso.__scarf) {
      for (var si = 0; si < 2; si++) {
        var tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.6), mat(0x8a1a2a, { roughness: 0.9 }));
        tail.position.set((si === 0 ? 0.12 : -0.12), 0.9, -0.25);
        tail.rotation.x = 0.3;
        rig.torso.add(tail);
      }
      rig.torso.__scarf = true;
    }
    // hair spikes
    if (rig.head && !rig.head.__hair) {
      for (var hi3 = 0; hi3 < 5; hi3++) {
        var spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 4), mat(0x3a2a1a, { roughness: 0.9 }));
        spike.position.set((hi3 - 2) * 0.08, 0.18, -0.05);
        spike.rotation.x = -0.3;
        rig.head.add(spike);
      }
      rig.head.__hair = true;
    }
    // belt pouches
    if (rig.hips && !rig.hips.__pouch) {
      for (var pi2 = 0; pi2 < 2; pi2++) {
        var pouch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.08), mat(0x5a3a22, { roughness: 0.9 }));
        pouch.position.set((pi2 === 0 ? 0.25 : -0.25), -0.05, 0.15);
        rig.hips.add(pouch);
      }
      rig.hips.__pouch = true;
    }
    // rim point light behind hero
    if (!state.heroRim) {
      state.heroRim = new THREE.PointLight(0x8fb6ff, 0.8, 20);
      hero.add(state.heroRim);
      state.heroRim.position.set(0, 1.5, -1.5);
    }
  }

  function dressHorse() {
    var horse = horseObj();
    if (!horse) return;
    horse.scale.setScalar(1.3);
    horse.rotation.y = 0; // set later
    // saddle blanket
    if (!horse.__blanket) {
      var blanket = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.15, 1.6), mat(0x8a1a2a, { roughness: 0.9 }));
      blanket.position.set(0, 0.95, 0);
      horse.add(blanket);
      // gold trim
      var trim = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.05, 1.65), mat(0xc9a24a, { roughness: 0.6, metalness: 0.4 }));
      trim.position.set(0, 1.03, 0);
      horse.add(trim);
      horse.__blanket = true;
    }
  }

  function buildBoss(group, cx, cz, rng) {
    var by = baseY(cx, cz);
    // ground disc radius 72 dark basalt
    var rings = 24, segs = 48, radius = 85;
    var pos = [], col = [], idx = [];
    var c0 = new THREE.Color(0x2e262c), c1 = new THREE.Color(0x3a3238), c2 = new THREE.Color(0x4a3a32);
    var tmp = new THREE.Color();
    for (var r = 0; r <= rings; r++) {
      var rad = radius * r / rings;
      for (var ss = 0; ss <= segs; ss++) {
        var a = (ss / segs) * Math.PI * 2;
        var x = cx + Math.cos(a) * rad;
        var z = cz + Math.sin(a) * rad;
        var y = stageY(cx, cz, x, z);
        pos.push(x, y, z);
        var n = 0.5 + 0.5 * Math.sin(x * 0.12 + 1.0) * Math.cos(z * 0.09 - 0.7);
        tmp.copy(c0).lerp(c1, n * 0.6).lerp(c2, Math.pow(n, 2) * 0.3);
        if (rad > radius * 0.75) tmp.lerp(new THREE.Color(0x0a0a10), 0.3);
        col.push(tmp.r, tmp.g, tmp.b);
      }
    }
    for (r = 0; r < rings; r++) {
      for (ss = 0; ss < segs; ss++) {
        var a2 = r * (segs + 1) + ss;
        var b2 = a2 + segs + 1;
        idx.push(a2, a2 + 1, b2, a2 + 1, b2 + 1, b2);
      }
    }
    var ggeo = new THREE.BufferGeometry();
    ggeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    ggeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    ggeo.setIndex(idx);
    ggeo.computeVertexNormals();
    var ground = new THREE.Mesh(ggeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.1, side: THREE.DoubleSide }));
    ground.receiveShadow = true;
    ground.name = 'artV9BossGround';
    group.add(ground);

    // lava crack lines
    var crackMat = mat(0xff6633, { emissive: 0xff6633, emissiveIntensity: 3.5, roughness: 0.4 });
    for (var ci = 0; ci < 18; ci++) {
      var ang = rng() * Math.PI * 2;
      var len = rr(rng, 8, 26);
      var radc = rr(rng, 4, 58);
      var x1 = cx + Math.cos(ang) * radc;
      var z1 = cz + Math.sin(ang) * radc;
      var dx = Math.cos(ang + rr(rng, -0.4, 0.4)) * len;
      var dz = Math.sin(ang + rr(rng, -0.4, 0.4)) * len;
      var segsN = Math.max(1, Math.round(len / 2.5));
      for (var si = 0; si < segsN; si++) {
        var t = si / segsN;
        var px = x1 + dx * t;
        var pz = z1 + dz * t;
        var py = stageY(cx, cz, px, pz) + 0.05;
        var seglen = len / segsN;
        var cb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, seglen), crackMat);
        cb.position.set(px, py, pz);
        cb.rotation.y = Math.atan2(dx, dz);
        group.add(cb);
      }
    }

    // 5 lava pools
    var poolMat = mat(0xff7a1a, { emissive: 0xff7a1a, emissiveIntensity: 1.6, roughness: 0.3 });
    var rimMat = mat(0x3a1a10, { roughness: 0.9 });
    for (var pi = 0; pi < 5; pi++) {
      var pang = rng() * Math.PI * 2;
      var prad = rr(rng, 12, 48);
      var pxp = cx + Math.cos(pang) * prad;
      var pzp = cz + Math.sin(pang) * prad;
      var pyp = stageY(cx, cz, pxp, pzp) + 0.04;
      var rPool = rr(rng, 1.5, 3.2);
      var pool = new THREE.Mesh(new THREE.CircleGeometry(rPool, 24), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(pxp, pyp, pzp);
      group.add(pool);
      var rim = new THREE.Mesh(new THREE.RingGeometry(rPool, rPool + 0.6, 24), rimMat);
      rim.rotation.x = -Math.PI / 2;
      rim.position.set(pxp, pyp + 0.01, pzp);
      group.add(rim);
      var spMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff7a1a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
      var sp = new THREE.Sprite(spMat);
      sp.position.set(pxp, pyp + 0.5, pzp);
      sp.scale.set(rPool * 1.2, rPool * 1.2, 1);
      group.add(sp);
    }

    // 10 amber crystal clusters hand-placed ring r14-30
    var crystalAmber = mat(0xb85a1e, { emissive: 0xff6a1a, emissiveIntensity: 0.7, roughness: 0.35, metalness: 0.25 });
    var crystalPositions = [[16,4],[22,14],[12,24],[-4,26],[-18,20],[-24,6],[-20,-8],[-8,-16],[8,-18],[18,-12]];
    for (var ci2 = 0; ci2 < crystalPositions.length; ci2++) {
      var lx = crystalPositions[ci2][0], lz = crystalPositions[ci2][1];
      if (Math.hypot(lx + 11, lz + 29) < 6) continue;
      var cxp = cx + lx, czp = cz + lz;
      var cyp = stageY(cx, cz, cxp, czp);
      var cl = new THREE.Group();
      cl.position.set(cxp, cyp, czp);
      var ncr = 3 + (ci2 % 3);
      for (var k = 0; k < ncr; k++) {
        var h = 1.4 + (k * 0.35);
        var r = 0.35 + (k % 3) * 0.12;
        var geo = (k % 2 === 0) ? new THREE.OctahedronGeometry(r, 0) : new THREE.ConeGeometry(r, h, 6);
        var mesh = new THREE.Mesh(geo, crystalAmber);
        mesh.position.set((k - 1) * 0.4, 0.5 + k * 0.25, (k % 2 - 0.5) * 0.4);
        mesh.rotation.set(0.2, k * 0.7, -0.1);
        mesh.scale.set(1, 1.2, 1);
        mesh.castShadow = true;
        cl.add(mesh);
      }
      group.add(cl);
      shadowDisc(group, cxp, cyp, czp, 0.9);
    }

    // 6 obsidian spikes hand-placed ring r14-30
    var obsMat = mat(0x1a1a22, { roughness: 0.6, metalness: 0.35 });
    var obsPositions = [[14,-4],[-14,-4],[0,18],[20,-20],[-20,-20],[8,-24]];
    for (var oi = 0; oi < obsPositions.length; oi++) {
      var olx = obsPositions[oi][0], olz = obsPositions[oi][1];
      if (Math.hypot(olx + 11, olz + 29) < 6) continue;
      var ox = cx + olx, oz = cz + olz;
      var oy = stageY(cx, cz, ox, oz);
      var h = 2.4 + (oi % 3) * 0.6;
      var spike = new THREE.Mesh(new THREE.ConeGeometry(0.35 + (oi % 2) * 0.1, h, 6), obsMat);
      spike.position.set(ox, oy + h * 0.5, oz);
      spike.rotation.set(0.1, oi * 1.1, -0.1);
      spike.castShadow = true;
      group.add(spike);
    }

    // ruined pillars
    var stoneMat = mat(0x2e262c, { roughness: 0.95, metalness: 0.1, map: stoneTexture() });
    var pillarSpots = [{ x: 26, z: 0 }, { x: -26, z: 0 }, { x: 0, z: 28 }, { x: 12, z: -20 }];
    for (var psi = 0; psi < pillarSpots.length; psi++) {
      var ps = pillarSpots[psi];
      if (Math.hypot(ps.x - (-11), ps.z - (-29)) < 6) continue;
      if (Math.hypot(ps.x - (-7), ps.z - (-4.5)) < 6) continue;
      var px = cx + ps.x, pz = cz + ps.z;
      var py = stageY(cx, cz, px, pz);
      var h = rr(rng, 4, 7);
      var pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, h, 8), stoneMat);
      pillar.position.set(px, py + h * 0.5, pz);
      pillar.rotation.set(rr(rng, -0.08, 0.08), rng() * Math.PI * 2, rr(rng, -0.08, 0.08));
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      group.add(pillar);
      for (var ri = 0; ri < 3; ri++) {
        var rubble = new THREE.Mesh(new THREE.BoxGeometry(rr(rng, 0.3, 0.7), rr(rng, 0.2, 0.4), rr(rng, 0.3, 0.7)), stoneMat);
        rubble.position.set(px + rr(rng, -0.8, 0.8), py + h + rr(rng, 0, 0.6), pz + rr(rng, -0.8, 0.8));
        rubble.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
        group.add(rubble);
      }
      shadowDisc(group, px, py, pz, 1.2);
    }

    // ember particles
    var emGeo = new THREE.BufferGeometry();
    var epos = new Float32Array(180 * 3);
    for (var ei = 0; ei < 180; ei++) {
      epos[ei * 3] = cx + rr(rng, -30, 30);
      epos[ei * 3 + 1] = by + rr(rng, 0, 6);
      epos[ei * 3 + 2] = cz + rr(rng, -30, 30);
    }
    emGeo.setAttribute('position', new THREE.Float32BufferAttribute(epos, 3));
    var emMat = new THREE.PointsMaterial({ color: 0xff6622, size: 0.18, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    var embers = new THREE.Points(emGeo, emMat);
    embers.name = 'artV9Embers';
    group.add(embers);
    state.embers = embers;
    state.emberBase = epos.slice();
  }

  function buildSmall(group, cx, cz, rng) {
    var by = baseY(cx, cz);
    // ground disc r46
    var rings = 18, segs = 40, radius = 46;
    var pos = [], col = [], idx = [];
    var cE = new THREE.Color(0x1e6b3a), cT = new THREE.Color(0x14524a), cG = new THREE.Color(0xc9a24a), cD = new THREE.Color(0x8a6238);
    var tmp = new THREE.Color();
    for (var r = 0; r <= rings; r++) {
      var rad = radius * r / rings;
      for (var ss = 0; ss <= segs; ss++) {
        var a = (ss / segs) * Math.PI * 2;
        var x = cx + Math.cos(a) * rad;
        var z = cz + Math.sin(a) * rad;
        var y = stageY(cx, cz, x, z);
        pos.push(x, y, z);
        var n = 0.5 + 0.5 * Math.sin(x * 0.09 + 2.0) * Math.cos(z * 0.077 - 1.1);
        var n2 = 0.5 + 0.5 * Math.sin(x * 0.021 - 0.7) * Math.cos(z * 0.027 + 1.9);
        tmp.copy(cE).lerp(cT, n2 * 0.6).lerp(cG, Math.pow(n, 2.0) * 0.35);
        if (rad > radius * 0.82) tmp.lerp(cD, 0.25);
        col.push(tmp.r, tmp.g, tmp.b);
      }
    }
    for (r = 0; r < rings; r++) {
      for (ss = 0; ss < segs; ss++) {
        var a2 = r * (segs + 1) + ss;
        var b2 = a2 + segs + 1;
        idx.push(a2, a2 + 1, b2, a2 + 1, b2 + 1, b2);
      }
    }
    var ggeo = new THREE.BufferGeometry();
    ggeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    ggeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    ggeo.setIndex(idx);
    ggeo.computeVertexNormals();
    var ground = new THREE.Mesh(ggeo, new THREE.MeshStandardMaterial({ vertexColors: true, map: noiseTexture(), roughness: 0.95, metalness: 0, side: THREE.DoubleSide }));
    ground.receiveShadow = true;
    ground.name = 'artV9SmallGround';
    group.add(ground);

    // ~18 trees
    var trunkMat = mat(0x5a3a22, { roughness: 0.9, map: woodTexture() });
    var greens = [0x1f5e3a, 0x2e7a4a, 0x3a8a55, 0x4a9a5a];
    var treeCount = 0;
    var attempts = 0;
    while (treeCount < 18 && attempts < 80) {
      attempts++;
      var ang = rng() * Math.PI * 2;
      var radt = rr(rng, 8, 40);
      var tx = cx + Math.cos(ang) * radt;
      var tz = cz + Math.sin(ang) * radt;
      if (Math.sqrt((tx - cx) * (tx - cx) + (tz - cz) * (tz - cz)) < 5) continue;
      var ty = stageY(cx, cz, tx, tz);
      var sc = rr(rng, 0.8, 1.4);
      var isPine = rng() < 0.5;
      var tree = new THREE.Group();
      tree.position.set(tx, ty, tz);
      if (isPine) {
        var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.3 * sc, 2.6 * sc, 6), trunkMat);
        trunk.position.y = 1.3 * sc;
        tree.add(trunk);
        for (var ci = 0; ci < 3; ci++) {
          var tier = new THREE.Mesh(new THREE.ConeGeometry((1.4 - ci * 0.3) * sc, (1.3 - ci * 0.2) * sc, 8), mat(greens[Math.floor(rng() * greens.length)], { roughness: 0.85 }));
          tier.position.y = 2.0 * sc + ci * 1.0 * sc;
          tier.castShadow = true;
          tree.add(tier);
        }
      } else {
        var trunk2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * sc, 0.35 * sc, 2.8 * sc, 6), trunkMat);
        trunk2.position.y = 1.4 * sc;
        tree.add(trunk2);
        for (var ci2 = 0; ci2 < 4; ci2++) {
          var blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8 * sc, 0), mat(greens[Math.floor(rng() * greens.length)], { roughness: 0.9 }));
          blob.position.set(rr(rng, -0.7, 0.7) * sc, (2.6 + rr(rng, 0, 1.0)) * sc, rr(rng, -0.7, 0.7) * sc);
          blob.scale.setScalar(rr(rng, 0.8, 1.2));
          blob.castShadow = true;
          tree.add(blob);
        }
      }
      group.add(tree);
      shadowDisc(group, tx, ty, tz, 0.8 * sc);
      treeCount++;
    }

    // grass instanced reduced
    var grassGeo = new THREE.ConeGeometry(0.06, 0.35, 4);
    var grassMat = mat(0x3a8a4a, { roughness: 0.9 });
    var gCount = 500;
    var grass = new THREE.InstancedMesh(grassGeo, grassMat, gCount);
    grass.name = 'artV9SmallGrass';
    var dummy = new THREE.Object3D();
    var gcol = grass.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(gCount * 3), 3);
    var idxG = 0;
    for (var gi = 0; gi < gCount; gi++) {
      var gx = rr(rng, -40, 40);
      var gz = rr(rng, -40, 40);
      var wx = cx + gx, wz = cz + gz;
      var wy = stageY(cx, cz, wx, wz);
      dummy.position.set(wx, wy + 0.17, wz);
      dummy.rotation.y = rr(rng, 0, Math.PI * 2);
      dummy.scale.setScalar(rr(rng, 0.7, 1.3));
      dummy.updateMatrix();
      grass.setMatrixAt(idxG, dummy.matrix);
      var gc = new THREE.Color().setHSL(0.28 + rr(rng, -0.05, 0.08), 0.55, 0.35 + rr(rng, 0, 0.15));
      gcol.setXYZ(idxG, gc.r, gc.g, gc.b);
      idxG++;
    }
    grass.instanceMatrix.needsUpdate = true;
    gcol.needsUpdate = true;
    group.add(grass);

    // flowers instanced reduced
    var flowerGeo = new THREE.ConeGeometry(0.08, 0.25, 5);
    var flowerColors = [0xff66aa, 0xffdd44, 0xffffff, 0xaa66ff];
    var fCount = 150;
    var flowers = new THREE.InstancedMesh(flowerGeo, mat(0xff66aa, { roughness: 0.8 }), fCount);
    flowers.name = 'artV9SmallFlowers';
    var fcol = flowers.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(fCount * 3), 3);
    var idxF = 0;
    for (var fi = 0; fi < fCount; fi++) {
      var fx = rr(rng, -40, 40);
      var fz = rr(rng, -40, 40);
      var wx = cx + fx, wz = cz + fz;
      var wy = stageY(cx, cz, wx, wz);
      dummy.position.set(wx, wy + 0.12, wz);
      dummy.rotation.y = rr(rng, 0, Math.PI * 2);
      dummy.scale.setScalar(rr(rng, 0.6, 1.1));
      dummy.updateMatrix();
      flowers.setMatrixAt(idxF, dummy.matrix);
      var fc = new THREE.Color(pick(rng, flowerColors));
      fcol.setXYZ(idxF, fc.r, fc.g, fc.b);
      idxF++;
    }
    flowers.instanceMatrix.needsUpdate = true;
    fcol.needsUpdate = true;
    group.add(flowers);
  }

  function setupShot(mode) {
    if (!state.scene || !state.camera || !state.renderer) return null;
    applyBase(state.scene, state.camera, state.renderer);
    var m = String(mode || '').toLowerCase();
    if (state.group) { state.scene.remove(state.group); state.group = null; state.built = null; }

    if (m === 'cover') {
      state.group = new THREE.Group();
      state.group.name = 'artV9CoverStage';
      state.scene.add(state.group);
      var rng = mulberry32(20261225);
      buildCover(state.group, COVER.x, COVER.z, rng);
      state.built = 'cover';
      state.mode = 'cover';
      hideLegacy(state.scene, state.group);

      var cx = COVER.x, cz = COVER.z;
      var ch = baseY(cx, cz);
       // hero
       var hero = heroObj();
       if (hero) {
         hero.scale.setScalar(1.85);
         var hy = stageY(cx, cz, cx, cz);
         hero.position.set(cx, hy, cz);
         HD.hero.position.set(cx, hy + 0.9, cz);
         dressHero();
         hero.scale.setScalar(1.85);
       }
       // horse
       var horse = horseObj();
       if (horse) {
         horse.scale.setScalar(1.2);
         var hx = cx + 7.6, hz = cz + 5.2;
         var hy = stageY(cx, cz, hx, hz);
         horse.position.set(hx, hy, hz);
         horse.rotation.y = -2.6;
         dressHorse();
         horse.scale.setScalar(1.2);
         // bbox centre x/z align to target
         horse.updateMatrixWorld(true);
         var hBox = new THREE.Box3().setFromObject(horse);
         var hCenter = hBox.getCenter(new THREE.Vector3());
         horse.position.x += hx - hCenter.x;
         horse.position.z += hz - hCenter.z;
         groundObject(horse, stageY(cx, cz, hx, hz));
         shadowDisc(state.group, hx, stageY(cx, cz, hx, hz), hz, 1.1);
       }
       if (hero) shadowDisc(state.group, cx, stageY(cx, cz, cx, cz), cz, 0.9);

       // camera
       var camX = cx - 3.6;
       var camZ = cz - 13.0;
       var camY = baseY(cx, cz) + 3.6;
       // hero rotation 3/4
       if (hero) {
         hero.rotation.y = Math.atan2(camX - cx, camZ - cz) - 0.30;
         groundObject(hero, stageY(cx, cz, cx, cz));
       }

      updateLightCenter(cx, cz);
       state.stage = {
         mode: 'cover',
         heroPos: new THREE.Vector3(cx, hero ? hero.position.y : stageY(cx, cz, cx, cz), cz),
         heroRotY: Math.atan2(camX - cx, camZ - cz) - 0.30,
         heroScale: 1.85,
         horsePos: new THREE.Vector3(horse ? horse.position.x : cx + 7.6, horse ? horse.position.y : stageY(cx, cz, cx + 7.6, cz + 5.2), horse ? horse.position.z : cz + 5.2),
         horseRotY: -2.6,
         horseScale: 1.2,
        golemPos: null,
        golemRotY: null,
        golemScale: null
      };
      if (state.hemi) state.hemi.intensity = 0.65;
      if (state.sun) state.sun.intensity = 1.7;
      if (state.rim) state.rim.intensity = 0.6;
      if (state.warm) {
        state.warm.position.set(cx - 3.5, ch + 1.8, cz - 4.5);
        state.warm.intensity = 0.45;
        state.warm.distance = 60;
      }
      if (state.renderer) state.renderer.toneMappingExposure = 1.15;
      state.scene.fog = new THREE.Fog(0xe8a06a, 130, 850);

      // sky follow
      if (state.sky && state.camera) state.sky.position.copy(state.camera.position);

       return {
         pos: new THREE.Vector3(camX, camY, camZ),
         look: new THREE.Vector3(cx + 2.4, baseY(cx, cz) + 2.1, cz + 8)
       };
    }

    // boss stage
    if (m === 'boss') {
      state.group = new THREE.Group();
      state.group.name = 'artV9BossStage';
      state.scene.add(state.group);
      var rngB = mulberry32(20261227);
      buildBoss(state.group, BOSS.x, BOSS.z, rngB);
      state.built = 'boss';
      state.mode = 'boss';
      hideLegacy(state.scene, state.group);

      var cx = BOSS.x, cz = BOSS.z;
      var by = baseY(cx, cz);
      // ember golem
       var ember = (HD.creatures && HD.creatures.bosses) ? HD.creatures.bosses.find(function (b) { return b.bossKind === 'ember'; }) : null;
       if (ember) {
          var gx = cx + 6, gz = cz + 13;
          var gh = stageY(cx, cz, gx, gz);
          ember.x = gx; ember.z = gz;
          if (ember.mesh) {
               ember.mesh.scale.set(0.98, 0.72, 0.98);
               ember.mesh.position.set(gx, gh, gz);
              var camX0 = cx - 11.5, camZ0 = cz - 31;
              ember.mesh.rotation.y = Math.atan2(camX0 - gx, camZ0 - gz) + 0.35;
           var rig = ember.mesh.rig;
           if (rig) {
             if (rig.shoulderL) { rig.shoulderL.rotation.x = -2.4; rig.shoulderL.rotation.z = -0.5; }
             if (rig.shoulderR) { rig.shoulderR.rotation.x = -2.4; rig.shoulderR.rotation.z = 0.5; }
             if (rig.elbowL) rig.elbowL.rotation.x = -0.4;
             if (rig.elbowR) rig.elbowR.rotation.x = -0.4;
             if (rig.head) rig.head.rotation.x = 0.35;
           }
            ember.mesh.traverse(function (o) {
              if (o.isMesh && o.material) {
                var mats = Array.isArray(o.material) ? o.material : [o.material];
                mats.forEach(function (mm) {
                  if (mm.color) mm.color.setHex(0x3a3238);
                  if (mm.emissive) {
                    var nm = ((o.name || '') + ' ' + (mm.name || '')).toLowerCase();
                    var hadEmissive = (mm.emissive.getHex() !== 0);
                    var isHot = hadEmissive || /eye|core|crack/.test(nm);
                    if (isHot) {
                      mm.emissive.setHex(0xff5511);
                      mm.emissiveIntensity = Math.max(mm.emissiveIntensity || 0, 1.2);
                    } else {
                      mm.emissive.setHex(0x000000);
                      mm.emissiveIntensity = 0;
                    }
                  }
                });
              }
            });
            if (!ember.mesh.__bodyFix) {
              var basaltMat = mat(0x2e262c, { roughness: 0.95, flatShading: true });
              var crackMat = mat(0xff5511, { emissive: 0xff5511, emissiveIntensity: 2.0, roughness: 0.4 });
              var hipMat = mat(0x2e262c, { roughness: 0.9, metalness: 0.1 });
               var pelvisBox = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 1.9), basaltMat);
               pelvisBox.position.set(0, -0.2, 0);
               pelvisBox.castShadow = true; pelvisBox.receiveShadow = true;
               ember.mesh.add(pelvisBox);
               var abdomenBox = new THREE.Mesh(new THREE.BoxGeometry(2.0, 5.4, 1.7), basaltMat);
               abdomenBox.position.set(0, 1.1, 0);
               abdomenBox.castShadow = true; abdomenBox.receiveShadow = true;
               ember.mesh.add(abdomenBox);
               for (var thi = 0; thi < 2; thi++) {
                 var thigh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.2, 0.95), basaltMat);
                 thigh.position.set(thi === 0 ? -0.62 : 0.62, -1.8, 0);
                 thigh.castShadow = true; thigh.receiveShadow = true;
                 ember.mesh.add(thigh);
               }
               for (var csi = 0; csi < 4; csi++) {
                var strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.08), crackMat);
                strip.position.set(-0.6 + csi * 0.4, 2.2, 0.9);
                ember.mesh.add(strip);
              }
              for (var hpi = 0; hpi < 2; hpi++) {
                var hp = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.9, 0.25), hipMat);
                hp.position.set((hpi === 0 ? -1.05 : 1.05), 0.2, 0.6);
                ember.mesh.add(hp);
              }
              ember.mesh.__bodyFix = true;
            }
            groundObject(ember.mesh, gh);
            shadowDisc(state.group, gx, gh, gz, 2.6);
         }
       }
       // hero
       var hero = heroObj();
       if (hero) {
         var hx = cx - 7, hz = cz - 4.5;
         var hy = stageY(cx, cz, hx, hz);
         hero.scale.setScalar(1.5);
         hero.position.set(hx, hy, hz);
         HD.hero.position.set(hx, hy + 0.9, hz);
         var golemX = cx + 6, golemZ = cz + 13;
         hero.rotation.y = Math.atan2((cx - 10.5) - hx, (cz - 27) - hz) - 0.55;
         dressHero();
         hero.scale.setScalar(1.5);
         if (HD.hero.rig) {
           var r = HD.hero.rig;
           if (r.shoulderR) { r.shoulderR.rotation.z = -1.6; r.shoulderR.rotation.x = -0.6; }
           if (r.elbowR) r.elbowR.rotation.x = -0.8;
           if (r.shoulderL) r.shoulderL.rotation.x = -0.4;
         }
         groundObject(hero, hy);
         shadowDisc(state.group, hx, hy, hz, 0.9);
       }
      // horse hidden
      var horse = horseObj();
      if (horse) horse.visible = false;

        var camX = cx - 11.5, camZ = cz - 31;
        var camY = baseY(cx, cz) + 5.8;
        var lookX = cx + 3.5, lookZ = cz + 11;
        var lookY = baseY(cx, cz) + 4.2;
       if (state.camera) { state.camera.fov = 55; state.camera.updateProjectionMatrix(); }
       updateLightCenter(cx, cz);
       state.stage = {
         mode: 'boss',
         heroPos: new THREE.Vector3(cx - 7, hero ? hero.position.y : stageY(cx, cz, cx - 7, cz - 4.5), cz - 4.5),
         heroRotY: Math.atan2((cx - 11) - (cx - 7), (cz - 29) - (cz - 4.5)) - 0.55,
         heroScale: 1.5,
         horsePos: null,
         horseRotY: null,
         horseScale: null,
         golemPos: new THREE.Vector3(cx + 6, ember && ember.mesh ? ember.mesh.position.y : stageY(cx, cz, cx + 6, cz + 13), cz + 13),
           golemRotY: Math.atan2((cx - 11.5) - (cx + 6), (cz - 31) - (cz + 13)) + 0.35,
            golemScale: new THREE.Vector3(0.98, 0.72, 0.98)
       };
      if (state.hemi) state.hemi.intensity = 0.7;
      if (state.sun) state.sun.intensity = 1.5;
      if (state.rim) state.rim.intensity = 0.8;
      if (state.warm) {
        var coreX = cx + 6, coreZ = cz + 11;
        var coreY = stageY(cx, cz, coreX, coreZ) + 4;
        state.warm.position.set(coreX, coreY, coreZ);
        state.warm.intensity = 2.0;
        state.warm.distance = 80;
        state.warm.color.setHex(0xff6622);
      }
      if (state.renderer) state.renderer.toneMappingExposure = 1.12;
      state.scene.fog = new THREE.Fog(0x7a4a5a, 60, 420);
      if (state.sky && state.sky.material && state.sky.material.uniforms) {
        state.sky.material.uniforms.topColor.value.setHex(0x3a1a4a);
        state.sky.material.uniforms.midColor.value.setHex(0xa84a3a);
        state.sky.material.uniforms.bottomColor.value.setHex(0xff7a3a);
      }
      if (state.sky && state.camera) state.sky.position.copy(state.camera.position);
      return { pos: new THREE.Vector3(camX, camY, camZ), look: new THREE.Vector3(lookX, lookY, lookZ) };
    }

    // small modes
    var smallModes = ['map', 'inventory', 'forest', 'snow', 'mobile'];
    if (smallModes.indexOf(m) !== -1) {
      var heroS = heroObj();
      var scx = heroS ? heroS.position.x : 0;
      var scz = heroS ? heroS.position.z : 0;
      if (heroS) {
        // ensure hero scale
        heroS.scale.setScalar(1.7);
        if (HD.hero) HD.hero.position.copy(heroS.position);
      }
      // ground disc + dressing
      state.group = new THREE.Group();
      state.group.name = 'artV9SmallStage';
      state.scene.add(state.group);
      var rngS = mulberry32(20261228 + (m.charCodeAt(0) || 0));
      buildSmall(state.group, scx, scz, rngS);
      state.built = 'small';
      state.mode = m;
      // no hideLegacy: keep world

      updateLightCenter(scx, scz);
      if (state.hemi) state.hemi.intensity = 0.75;
      if (state.sun) state.sun.intensity = 1.6;
      if (state.rim) state.rim.intensity = 0.6;
      if (state.warm) {
        state.warm.position.set(scx - 3, baseY(scx, scz) + 2, scz - 4);
        state.warm.intensity = 0.9;
        state.warm.distance = 50;
      }
      if (state.renderer) state.renderer.toneMappingExposure = 1.2;
      state.scene.fog = new THREE.Fog(0xb0c4de, 60, 500);
      if (state.sky && state.sky.material && state.sky.material.uniforms) {
        state.sky.material.uniforms.topColor.value.setHex(0x2a3a6a);
        state.sky.material.uniforms.midColor.value.setHex(0x7a9acc);
        state.sky.material.uniforms.bottomColor.value.setHex(0xcfe0f5);
      }

      // camera
      var isMapInv = (m === 'map' || m === 'inventory');
      var camDist = 9.5;
      var camX, camZ, lookX, lookZ;
      if (isMapInv) {
        camX = scx - 7.5; camZ = scz - 4.0;
      } else {
        camX = scx - 4.0; camZ = scz - 8.5;
      }
      var camY = baseY(scx, scz) + 4.0;
      lookX = scx; lookZ = scz;
      var lookY = baseY(scx, scz) + 1.6;
      if (state.sky && state.camera) state.sky.position.copy(state.camera.position);
      return { pos: new THREE.Vector3(camX, camY, camZ), look: new THREE.Vector3(lookX, lookY, lookZ) };
    }

    // fallback
    var hero2 = heroObj();
    if (hero2) updateLightCenter(hero2.position.x, hero2.position.z);
    if (state.sky && state.camera) state.sky.position.copy(state.camera.position);
    return null;
  }

  function update(dt, t) {
    if (!state.scene || !state.camera) return;
    if (state.sky) state.sky.position.copy(state.camera.position);
    // re-assert staging every frame for cover/boss
    if (state.mode === 'cover' || state.mode === 'boss') {
      hideLegacy(state.scene, state.group);
      if (state.mode === 'cover') {
        state.scene.fog = new THREE.Fog(0xe8a06a, 130, 850);
        if (state.sky && state.sky.material && state.sky.material.uniforms) {
          state.sky.material.uniforms.topColor.value.setHex(0x24104d);
          state.sky.material.uniforms.midColor.value.setHex(0xa83a6e);
          state.sky.material.uniforms.bottomColor.value.setHex(0xff9a4d);
        }
      } else if (state.mode === 'boss') {
        state.scene.fog = new THREE.Fog(0x7a4a5a, 60, 420);
      }
      if (state.stage) {
        var hero = heroObj();
        if (hero && state.stage.heroPos) {
          hero.position.copy(state.stage.heroPos);
          hero.rotation.y = state.stage.heroRotY;
          hero.scale.setScalar(state.stage.heroScale);
        }
        if (state.mode === 'cover') {
          var horse = horseObj();
          if (horse && state.stage.horsePos) {
            horse.visible = true;
            horse.position.copy(state.stage.horsePos);
            horse.rotation.y = state.stage.horseRotY;
            horse.scale.setScalar(state.stage.horseScale);
          }
        } else {
          var horse2 = horseObj();
          if (horse2) horse2.visible = false;
        }
        if (state.mode === 'boss') {
          var ember = (HD.creatures && HD.creatures.bosses) ? HD.creatures.bosses.find(function (b) { return b && b.bossKind === 'ember'; }) : null;
           if (ember && ember.mesh && state.stage.golemPos) {
             ember.mesh.visible = true;
             ember.mesh.position.copy(state.stage.golemPos);
             ember.mesh.rotation.y = state.stage.golemRotY;
              ember.mesh.scale.set(0.98, 0.72, 0.98);
             var rig = ember.mesh.rig;
             if (rig) {
               if (rig.shoulderL) { rig.shoulderL.rotation.x = -2.4; rig.shoulderL.rotation.z = -0.5; }
               if (rig.shoulderR) { rig.shoulderR.rotation.x = -2.4; rig.shoulderR.rotation.z = 0.5; }
               if (rig.elbowL) rig.elbowL.rotation.x = -0.4;
               if (rig.elbowR) rig.elbowR.rotation.x = -0.4;
               if (rig.head) rig.head.rotation.x = 0.35;
             }
           }
        }
      }
      if (state.sky && state.camera) state.sky.position.copy(state.camera.position);
    }
    // river
    if (state.river && state.river.material && state.river.material.uniforms) {
      state.river.material.uniforms.time.value = t;
    }
    // windmill blades
    if (state.windmillBlades) state.windmillBlades.rotation.z += dt * 1.2;
    // birds
    for (var i = 0; i < state.birds.length; i++) {
      var b = state.birds[i];
      if (!b) continue;
      var ud = b.userData || {};
      b.position.x = (ud.baseX || b.position.x) + Math.sin(t * (ud.speed || 0.5) + (ud.phase || 0)) * 6;
      b.position.z = (ud.baseZ || b.position.z) + Math.cos(t * (ud.speed || 0.5) * 0.7 + (ud.phase || 0)) * 4;
      b.position.y += Math.sin(t * 2 + (ud.phase || 0)) * 0.02;
      // flap wings
      if (b.children && b.children.length >= 2) {
        var flap = Math.sin(t * 6 + (ud.phase || 0)) * 0.6;
        b.children[0].rotation.z = flap;
        b.children[1].rotation.z = -flap;
      }
    }
    // lantern flicker
    for (var li = 0; li < state.lanterns.length; li++) {
      var lamp = state.lanterns[li];
      if (lamp && lamp.material) {
        lamp.material.emissiveIntensity = 1.3 + Math.sin(t * 4 + li) * 0.3;
      }
    }
    // motes drift
    if (state.motes && state.moteBase) {
      var arr = state.motes.geometry.attributes.position.array;
      for (var mi = 0; mi < arr.length / 3; mi++) {
        arr[mi * 3 + 1] = state.moteBase[mi * 3 + 1] + Math.sin(t * 0.6 + mi * 0.3) * 0.4;
        arr[mi * 3] = state.moteBase[mi * 3] + Math.sin(t * 0.3 + mi * 0.1) * 0.2;
      }
      state.motes.geometry.attributes.position.needsUpdate = true;
    }
    // petals drift
    if (state.petals && state.petalBase) {
      var arr2 = state.petals.geometry.attributes.position.array;
      for (var pi = 0; pi < arr2.length / 3; pi++) {
        arr2[pi * 3 + 1] = state.petalBase[pi * 3 + 1] + Math.sin(t * 0.5 + pi * 0.4) * 0.3 - (t * 0.05 % 2);
        arr2[pi * 3] = state.petalBase[pi * 3] + Math.sin(t * 0.2 + pi * 0.2) * 0.3;
        arr2[pi * 3 + 2] = state.petalBase[pi * 3 + 2] + Math.cos(t * 0.25 + pi * 0.15) * 0.2;
      }
      state.petals.geometry.attributes.position.needsUpdate = true;
    }
    // ember particles rising
    if (state.embers && state.emberBase) {
      var earr = state.embers.geometry.attributes.position.array;
      for (var ei = 0; ei < earr.length / 3; ei++) {
        var baseY0 = state.emberBase[ei * 3 + 1];
        var ny = baseY0 + ((t * 0.9 + ei * 0.37) % 6.0);
        earr[ei * 3 + 1] = ny;
        earr[ei * 3] = state.emberBase[ei * 3] + Math.sin(t * 0.5 + ei * 0.7) * 0.6;
        earr[ei * 3 + 2] = state.emberBase[ei * 3 + 2] + Math.cos(t * 0.4 + ei * 0.9) * 0.6;
      }
      state.embers.geometry.attributes.position.needsUpdate = true;
    }
    // cape sway
    if (state.cape) {
      state.cape.rotation.y = Math.sin(t * 1.2) * 0.08;
      state.cape.rotation.x = 0.18 + Math.sin(t * 0.9) * 0.05;
    }
    // clouds slow drift
    for (var ci = 0; ci < state.clouds.length; ci++) {
      var cl = state.clouds[ci];
      if (cl) cl.position.x += Math.sin(t * 0.1 + ci) * 0.002;
    }
    // warm point near hero flicker
    if (state.warm) {
      if (state.mode === 'cover') state.warm.intensity = 0.45 + Math.sin(t * 3) * 0.05;
      else if (state.mode === 'boss') state.warm.intensity = 2.0 + Math.sin(t * 3) * 0.1;
      else state.warm.intensity = 1.0 + Math.sin(t * 3) * 0.15;
    }
  }

  var api = { init: init, setupShot: setupShot, update: update };

  function init(scene, camera, renderer) {
    state.scene = scene || null;
    state.camera = camera || null;
    state.renderer = renderer || null;
    applyBase(scene, camera, renderer);
    ensureOverlay();
  }

  HD.artV9 = api;
  window.HD.artV9 = api;
})();
