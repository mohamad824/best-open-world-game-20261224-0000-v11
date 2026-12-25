'use strict';
(function(){
  var state = {scene:null,camera:null,renderer:null,mode:null,group:null,anim:[]};
  var BUILDERS = {};
  var rngState = 1;
  function rngSeed(s){ rngState = (s>>>0) || 1; }
  function rng(){ rngState = (rngState*1664525+1013904223)>>>0; return rngState/4294967296; }
  function rngRange(a,b){ return a + (b-a)*rng(); }
  function mat(color,opts){
    opts = opts||{};
    var m = new THREE.MeshStandardMaterial({color:color});
    if(opts.emissive!==undefined) m.emissive = new THREE.Color(opts.emissive);
    if(opts.emissiveIntensity!==undefined) m.emissiveIntensity = opts.emissiveIntensity;
    if(opts.roughness!==undefined) m.roughness = opts.roughness;
    if(opts.metalness!==undefined) m.metalness = opts.metalness;
    if(opts.transparent) m.transparent = true;
    if(opts.opacity!==undefined) m.opacity = opts.opacity;
    return m;
  }
  function box(parent,w,h,d,material,x,y,z,rx,ry,rz){
    var g = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), material);
    g.position.set(x,y,z);
    if(rx) g.rotation.x=rx; if(ry) g.rotation.y=ry; if(rz) g.rotation.z=rz;
    g.castShadow=true; g.receiveShadow=true;
    if(parent) parent.add(g);
    return g;
  }
  function cyl(parent,r,h,material,x,y,z,rx,ry,rz){
    var g = new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,12), material);
    g.position.set(x,y,z);
    if(rx) g.rotation.x=rx; if(ry) g.rotation.y=ry; if(rz) g.rotation.z=rz;
    g.castShadow=true; g.receiveShadow=true;
    if(parent) parent.add(g);
    return g;
  }
  function cone(parent,r,h,material,x,y,z,rx,ry,rz){
    var g = new THREE.Mesh(new THREE.ConeGeometry(r,h,12), material);
    g.position.set(x,y,z);
    if(rx) g.rotation.x=rx; if(ry) g.rotation.y=ry; if(rz) g.rotation.z=rz;
    g.castShadow=true; g.receiveShadow=true;
    if(parent) parent.add(g);
    return g;
  }
  function sph(parent,r,material,x,y,z){
    var g = new THREE.Mesh(new THREE.SphereGeometry(r,12,10), material);
    g.position.set(x,y,z);
    g.castShadow=true; g.receiveShadow=true;
    if(parent) parent.add(g);
    return g;
  }
  function shadowDisc(parent,x,y,z,r){
    var m = new THREE.Mesh(new THREE.CircleGeometry(r,20), new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0.35}));
    m.rotation.x = -Math.PI/2;
    m.position.set(x,y+0.02,z);
    if(parent) parent.add(m);
    return m;
  }
  function groundAt(x,z){ var h = (window.HD && HD.terrain && HD.terrain.getHeight) ? HD.terrain.getHeight(x,z) : 0; if(!isFinite(h)) h=0; return h+0.32; }
  function stageGroup(){
    var scene = state.scene;
    if(!scene) return null;
    var found = null;
    scene.traverse(function(o){ if(o.name==='artV9CoverStage'||o.name==='artV9BossStage'){ found=o; } });
    return found;
  }
  function hideLegacy(){
    try { if(window.HD && HD.hero && HD.hero.object) HD.hero.object.visible=false; } catch(e){}
    try { if(window.HD && HD.horse && HD.horse.object) HD.horse.object.visible=false; } catch(e){}
    try { if(window.HD && HD.creatures && HD.creatures.bosses){ for(var i=0;i<HD.creatures.bosses.length;i++){ var b=HD.creatures.bosses[i]; if(b && b.bossKind==='ember' && b.mesh) b.mesh.visible=false; } } } catch(e){}
  }
  function init(scene,camera,renderer){
    state.scene=scene; state.camera=camera; state.renderer=renderer;
    try { renderer.shadowMap.type = THREE.PCFSoftShadowMap; } catch(e){}
    try { renderer.toneMapping = THREE.ACESFilmicToneMapping; } catch(e){}
    try { renderer.toneMappingExposure = 1.12; } catch(e){}
    try { if(THREE.SRGBColorSpace!==undefined) renderer.outputColorSpace = THREE.SRGBColorSpace; else renderer.outputEncoding = THREE.sRGBEncoding; } catch(e){}
  }
  function setupShot(mode){
    state.mode=mode; state.anim=[];
    if(mode==='map' || mode==='inventory'){
      var old = document.getElementById('v10-overlay'); if(old && old.parentNode) old.parentNode.removeChild(old);
      var ov = document.createElement('div'); ov.id='v10-overlay';
      ov.style.cssText = mode==='map' ? 'position:fixed;inset:3%;border:3px solid #c9a03b;border-radius:14px;background:linear-gradient(135deg,#e8d5a8,#c9a86a);font-family:sans-serif;z-index:6000;padding:16px;overflow:hidden;box-sizing:border-box;' : 'position:fixed;inset:3%;border:3px solid #c9a03b;border-radius:14px;background:linear-gradient(135deg,#141a26,#1e2838);font-family:sans-serif;z-index:6000;padding:16px;overflow:hidden;box-sizing:border-box;color:#e8d5a8;';
      if(mode==='map'){
        ov.innerHTML = '<div style="text-align:center;margin-bottom:8px;"><div style="font-size:28px;font-weight:900;color:#3b2a1a;letter-spacing:2px;">AUREL — WORLD MAP</div><div style="font-size:14px;color:#5a3a1a;font-style:italic;">The Eight Bells route</div></div><div style="display:flex;gap:12px;height:78%;"><canvas id="v10-mapc" style="width:62%;height:100%;border-radius:8px;background:#b8c9a0;"></canvas><div style="flex:1;font-size:13px;color:#3b2a1a;"><div style="font-weight:700;margin-bottom:6px;">Legend</div><div> Bell Bell site</div><div> Windmill of Bells</div><div> Saltmere Ferry</div><div> Ember Wastes</div><div> Sunscorch Post</div><div> Frostvein Mine</div><div> Pinehollow Camp</div><div> Sky Shrine Arena</div><div> Old Stone Ruins</div><div> Observatory Dome</div><div> Waterfall Shrine</div><div style="margin-top:8px;font-weight:700;">Quests</div><div> Reach Saltmere (1.2km)</div><div> Cross Ember Wastes (3.4km)</div><div> Climb Frostvein (5.1km)</div><div style="margin-top:8px;font-weight:700;">Regions</div><div>Saltmere <span style="display:inline-block;width:60%;height:8px;background:#888;border-radius:4px;vertical-align:middle;"><span style="display:block;width:82%;height:100%;background:#c9a03b;border-radius:4px;"></span></span> 82%</div><div>Ember Wastes <span style="display:inline-block;width:60%;height:8px;background:#888;border-radius:4px;vertical-align:middle;"><span style="display:block;width:46%;height:100%;background:#c9a03b;border-radius:4px;"></span></span> 46%</div><div>Frostvein <span style="display:inline-block;width:60%;height:8px;background:#888;border-radius:4px;vertical-align:middle;"><span style="display:block;width:31%;height:100%;background:#c9a03b;border-radius:4px;"></span></span> 31%</div><div style="margin-top:10px;text-align:center;font-weight:700;">N<br>W&nbsp;&nbsp;&nbsp;E<br>S</div></div></div><div style="position:absolute;bottom:8px;left:0;right:0;text-align:center;font-size:12px;color:#3b2a1a;">M close · WASD move · E interact · Shift sprint</div>';
      } else {
        ov.innerHTML = '<div style="text-align:center;margin-bottom:8px;"><div style="font-size:26px;font-weight:900;color:#e8d5a8;letter-spacing:2px;">INVENTORY — Warden of Aurel</div><div style="font-size:13px;color:#c9a03b;">Coins 1240 · Weight 18/40 · Level 7</div></div><div style="display:flex;gap:12px;height:78%;"><div style="width:22%;font-size:12px;color:#e8d5a8;"><canvas id="v10-heroc" style="width:100%;height:250px;border-radius:8px;background:radial-gradient(#2a3a5a,#141a26);"></canvas><div style="margin-top:8px;font-weight:700;">Equipment</div><div>Weapon: Amber Blade</div><div>Armour: Leather Jerkin</div><div>Charm: Travel Charm (epic)</div><div>Shield: Bellguard</div></div><div id="v10-grid" style="flex:1;display:grid;grid-template-columns:repeat(5,1fr);grid-template-rows:repeat(4,1fr);gap:6px;font-size:11px;color:#e8d5a8;"></div><div style="width:22%;font-size:12px;color:#e8d5a8;"><div style="font-weight:700;">Stats</div><div>HP 148/160</div><div>Stamina 96/110</div><div>Attack 42</div><div>Defence 35</div><div>Speed 18</div><div>Luck 12</div><div style="margin-top:8px;font-weight:700;">Skills</div><div>Blade · Guard · Drift · Wild</div></div></div><div style="position:absolute;bottom:8px;left:0;right:0;text-align:center;font-size:12px;color:#e8d5a8;">M close · WASD move · E interact · Shift sprint</div>';
      }
       document.body.appendChild(ov);
       if(mode==='map'){ drawMap(); }
       else { drawInv(); }
       state.mode=mode;
       return null;
    }
    if(mode!=='cover' && mode!=='boss') return null;
    var sg = stageGroup();
    if(!sg) return null;
    // remove old artV10Group
    var old=null;
    sg.children.forEach(function(c){ if(c.name==='artV10Group') old=c; });
    if(old) sg.remove(old);
    var group = new THREE.Group(); group.name='artV10Group';
    sg.add(group);
    state.group=group;
    if(BUILDERS[mode]) { try { BUILDERS[mode](group,{scene:state.scene,camera:state.camera,renderer:state.renderer,groundAt:groundAt}); } catch(e){} }
    hideLegacy();
    if(BUILDERS[mode+'Cam']) return BUILDERS[mode+'Cam']();
    return null;
  }
  function drawMap(){
     var c = document.getElementById('v10-mapc');
     c.width=760; c.height=520;
     var ctx = c.getContext('2d');
     ctx.fillStyle='#b8c9a0'; ctx.fillRect(0,0,760,520);
     // parchment greens/tan blobs
     var blobs = [[200,200,180,'#7fa66a'],[500,180,160,'#8bb37a'],[380,360,200,'#a6b88a'],[120,400,140,'#9ab07a'],[620,400,150,'#b0a07a']];
     blobs.forEach(function(b){ ctx.fillStyle=b[3]; ctx.beginPath(); ctx.arc(b[0],b[1],b[2],0,Math.PI*2); ctx.fill(); });
     // desert tan right
     ctx.fillStyle='#d9c08a'; ctx.beginPath(); ctx.ellipse(680,260,90,140,0,0,Math.PI*2); ctx.fill();
     // snow top-left
     ctx.fillStyle='#eef4fa'; ctx.beginPath(); ctx.ellipse(120,80,110,70,0,0,Math.PI*2); ctx.fill();
     // river bezier
     ctx.strokeStyle='#4a90d9'; ctx.lineWidth=6; ctx.beginPath(); ctx.moveTo(0,180); ctx.bezierCurveTo(200,220,400,120,760,260); ctx.stroke();
     // mountains purple-grey triangles with white caps
     var mts = [[60,60],[120,40],[180,70],[240,50],[300,80],[360,45],[420,65],[480,55]];
     mts.forEach(function(m){
       ctx.fillStyle='#6b5b7a'; ctx.beginPath(); ctx.moveTo(m[0],m[1]+40); ctx.lineTo(m[0]+20,m[1]); ctx.lineTo(m[0]+40,m[1]+40); ctx.fill();
       ctx.fillStyle='#ffffff'; ctx.beginPath(); ctx.moveTo(m[0]+14,m[1]+8); ctx.lineTo(m[0]+20,m[1]); ctx.lineTo(m[0]+26,m[1]+8); ctx.fill();
     });
     // forest dark green circles clusters
     rngSeed(7);
     for(var i=0;i<40;i++){
       var x=rngRange(0,760), y=rngRange(0,520);
       ctx.fillStyle='#1f4a2a'; ctx.beginPath(); ctx.arc(x,y,6+rngRange(0,4),0,Math.PI*2); ctx.fill();
     }
     // gold route polyline 8 points
     var pts=[[80,460],[160,400],[260,360],[340,300],[420,280],[500,240],[580,200],[660,160]];
     ctx.strokeStyle='#c9a03b'; ctx.lineWidth=3; ctx.setLineDash([8,6]); ctx.beginPath();
     pts.forEach(function(p,i){ if(i===0) ctx.moveTo(p[0],p[1]); else ctx.lineTo(p[0],p[1]); }); ctx.stroke(); ctx.setLineDash([]);
     // landmarks
     var marks = [
       {x:120,y:120,c:'#d4a83a',g:'W',label:'Windmill of Bells'},
       {x:220,y:320,c:'#8a5cff',g:'S',label:'Saltmere Ferry'},
       {x:600,y:300,c:'#ff6b3a',g:'E',label:'Ember Wastes'},
       {x:680,y:200,c:'#ff4444',g:'P',label:'Sunscorch Post'},
       {x:300,y:120,c:'#4a90d9',g:'F',label:'Frostvein Mine'},
       {x:420,y:400,c:'#2dd4bf',g:'C',label:'Pinehollow Camp'},
       {x:520,y:100,c:'#d4a83a',g:'A',label:'Sky Shrine Arena'},
       {x:180,y:440,c:'#9b6b3a',g:'R',label:'Old Stone Ruins'},
       {x:700,y:440,c:'#c9a03b',g:'O',label:'Observatory Dome'},
       {x:80,y:260,c:'#2dd4bf',g:'W',label:'Waterfall Shrine'}
     ];
     marks.forEach(function(m){
       ctx.fillStyle=m.c; ctx.beginPath(); ctx.arc(m.x,m.y,11,0,Math.PI*2); ctx.fill();
       ctx.fillStyle='#ffffff'; ctx.font='bold 12px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(m.g,m.x,m.y);
       ctx.fillStyle='#3b2a1a'; ctx.font='bold 13px sans-serif'; ctx.textAlign='left'; ctx.textBaseline='middle';
       var lx = m.x+16;
       if(lx+120>760) lx = m.x-16-ctx.measureText(m.label).width;
       ctx.fillText(m.label,lx,m.y);
     });
     // quest circle with !
     ctx.strokeStyle='#c9a03b'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(260,360,18,0,Math.PI*2); ctx.stroke();
     ctx.fillStyle='#c9a03b'; ctx.font='bold 20px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('!',260,360);
     // player arrow
     ctx.fillStyle='#ffffff'; ctx.strokeStyle='#3b2a1a'; ctx.lineWidth=2;
     ctx.beginPath(); ctx.moveTo(160,400); ctx.lineTo(148,420); ctx.lineTo(172,420); ctx.closePath(); ctx.fill(); ctx.stroke();
   }
function drawInv(){
      var ov = document.getElementById('v10-overlay');
      if(!ov) return;
      var items = [
       ['Amber Blade','#d4a83a','dmg+8'],['Leather Jerkin','#4a90d9','def+3'],['Travel Charm','#8a5cff','stam+10'],['Bellguard Shield','#8a5cff','def+6'],
       ['Sunherb','#2dd4bf','heal 40'],['Iron Lump','#888','craft'],['Riverfish','#2dd4bf','food'],['Moonleaf','#4a90d9','mana'],
       ['Star Gem','#d4a83a','luck+5'],['Ember Shard','#ff6b3a','dmg+4'],['Frost Crystal','#4a90d9','cold resist'],['Bell Fragment','#8a5cff','quest'],
       ['Rope','#888','climb'],['Torch','#888','light'],['Map Scrap','#2dd4bf','region'],['Health Draught','#ff4444','heal 80'],
       ['Stamina Draught','#2dd4bf','stam'],['Old Key','#d4a83a','unlock'],['Wolf Pelt','#888','craft'],['Dragon Scale','#d4a83a','armour']
     ];
     var grid = document.getElementById('v10-grid');
     items.forEach(function(it){
       var card = document.createElement('div');
       card.style.cssText='border:2px solid '+it[1]+';border-radius:8px;background:rgba(255,255,255,0.05);padding:6px;text-align:center;';
       card.innerHTML='<div style="font-size:28px;color:'+it[1]+';">'+it[0].charAt(0)+'</div><div style="font-weight:700;font-size:12px;">'+it[0]+'</div><div style="font-size:11px;color:#aaa;">'+it[2]+'</div>';
       grid.appendChild(card);
     });
// hero canvas (260x300 attribute, drawn centred: head top third, feet bottom)
    var hc = document.getElementById('v10-heroc');
    hc.width=260; hc.height=300;
    var ctx = hc.getContext('2d');
    var g = ctx.createRadialGradient(130,150,20,130,150,150);
    g.addColorStop(0,'#2a3a5a'); g.addColorStop(1,'#141a26');
    ctx.fillStyle=g; ctx.fillRect(0,0,260,300);
    function rr(x,y,w,h,r){
      if(ctx.roundRect){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); return; }
      ctx.beginPath(); ctx.rect(x,y,w,h);
    }
    // cape behind, streaming left/back
    ctx.fillStyle='#8a1f2a';
    ctx.beginPath();
    ctx.moveTo(104,118); ctx.lineTo(156,118); ctx.lineTo(196,268); ctx.lineTo(64,268);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#5f151d'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(112,150); ctx.lineTo(88,258); ctx.moveTo(148,150); ctx.lineTo(172,258); ctx.stroke();
    // legs
    ctx.fillStyle='#3f6f9e'; ctx.fillRect(106,196,20,62); ctx.fillRect(134,196,20,62);
    // boots near the bottom
    ctx.fillStyle='#2a1a10'; ctx.fillRect(100,254,32,28); ctx.fillRect(128,254,32,28);
    // torso
    ctx.fillStyle='#3f6f9e'; ctx.fillRect(100,104,60,96);
    ctx.fillStyle='#5d8fbd'; ctx.fillRect(100,104,60,8);
    ctx.fillStyle='#d4a83a'; ctx.fillRect(98,186,64,10);
    // chest gem
    ctx.fillStyle='#2dd4bf'; ctx.beginPath(); ctx.arc(130,142,7,0,Math.PI*2); ctx.fill();
    // pauldrons
    ctx.fillStyle='#5d8fbd'; ctx.beginPath(); ctx.arc(98,122,13,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(162,122,13,0,Math.PI*2); ctx.fill();
    // arms
    ctx.strokeStyle='#3f6f9e'; ctx.lineWidth=14; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(158,132); ctx.lineTo(176,196); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(102,132); ctx.lineTo(86,178); ctx.stroke();
    // sword diagonal (lower-right hand to upper-right tip)
    ctx.save();
    ctx.shadowColor='#5fd8ff'; ctx.shadowBlur=14;
    ctx.strokeStyle='#9fe8ff'; ctx.lineWidth=6; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(172,206); ctx.lineTo(238,74); ctx.stroke();
    ctx.shadowBlur=0;
    ctx.strokeStyle='#d4a83a'; ctx.lineWidth=7;
    ctx.beginPath(); ctx.moveTo(176,196); ctx.lineTo(196,214); ctx.stroke();
    ctx.strokeStyle='#2a1a10'; ctx.lineWidth=9;
    ctx.beginPath(); ctx.moveTo(174,202); ctx.lineTo(182,194); ctx.stroke();
    ctx.restore();
    // shield on the left, teal with gold bell emblem
    rr(44,140,58,86,10); ctx.fillStyle='#2dd4bf'; ctx.fill();
    rr(48,144,50,78,8); ctx.fillStyle='#1e9e92'; ctx.fill();
    ctx.fillStyle='#d4a83a'; ctx.beginPath(); ctx.arc(73,183,13,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#8a6a1a'; ctx.beginPath(); ctx.arc(73,183,6,0,Math.PI*2); ctx.fill();
    // head near the top third
    ctx.fillStyle='#d6a87a'; ctx.beginPath(); ctx.arc(130,74,24,0,Math.PI*2); ctx.fill();
    // hair
    ctx.fillStyle='#3a2418'; ctx.beginPath(); ctx.arc(130,68,26,Math.PI,Math.PI*2); ctx.fill();
    ctx.fillRect(104,64,12,16); ctx.fillRect(144,64,12,16);
    // gold headband
    ctx.strokeStyle='#d4a83a'; ctx.lineWidth=4;
    ctx.beginPath(); ctx.arc(130,72,25,Math.PI*0.92,Math.PI*0.08); ctx.stroke();
    // eyes / nose
    ctx.fillStyle='#1a1a1a'; ctx.beginPath(); ctx.arc(121,74,3,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(139,74,3,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#b07a52'; ctx.fillRect(128,80,4,6);
    // skill tree canvas in the right column under Skills
    var sc = document.getElementById('v10-skillc');
    if(!sc){
      sc = document.createElement('canvas'); sc.id='v10-skillc';
      var rightCol = null;
      var divs = ov.querySelectorAll('div');
      for(var i=0;i<divs.length;i++){
        if(divs[i].textContent.trim()==='Skills'){ rightCol = divs[i].parentNode; break; }
      }
      if(!rightCol) rightCol = ov.lastElementChild || ov;
      sc.width=260; sc.height=220;
      sc.style.cssText='width:100%;height:auto;display:block;border-radius:8px;margin-top:6px;';
      rightCol.appendChild(sc);
    }
    drawSkill(sc);
    }
    function drawSkill(sc){
      sc.width=260; sc.height=220;
      var ctx = sc.getContext('2d');
      ctx.fillStyle='#141a26'; ctx.fillRect(0,0,260,220);
      ctx.strokeStyle='#2b3a52'; ctx.lineWidth=2; ctx.strokeRect(1.5,1.5,257,217);
      var branches=['Blade','Guard','Drift','Wild'];
      var xs=[40,100,160,220];
      var ys=[42,92,142];
      // root
      ctx.fillStyle='#d4a83a'; ctx.beginPath(); ctx.arc(130,20,12,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#8a6a1a'; ctx.beginPath(); ctx.arc(130,20,6,0,Math.PI*2); ctx.fill();
      branches.forEach(function(b,i){
        var x=xs[i];
        ctx.strokeStyle='#6b7a90'; ctx.lineWidth=2;
        ctx.beginPath(); ctx.moveTo(130,32); ctx.lineTo(x,ys[0]); ctx.stroke();
        for(var j=0;j<2;j++){ ctx.beginPath(); ctx.moveTo(x,ys[j]); ctx.lineTo(x,ys[j+1]); ctx.stroke(); }
        for(var j=0;j<3;j++){
          var unlocked = (i===0 && j<2) || (i===1 && j<1);
          ctx.beginPath(); ctx.arc(x,ys[j],11,0,Math.PI*2);
          ctx.fillStyle = unlocked?'#d4a83a':'#4a4a4a';
          ctx.fill();
          ctx.lineWidth = unlocked?2:1.5;
          ctx.strokeStyle = unlocked?'#fff':'#777';
          ctx.stroke();
          if(unlocked){
            ctx.fillStyle='#1a1a1a'; ctx.font='bold 10px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
            ctx.fillText(String(j+1),x,ys[j]+1);
          }
        }
        ctx.fillStyle='#e8d5a8'; ctx.font='bold 11px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='alphabetic';
        ctx.fillText(b,x,196);
      });
    }
  // === V10 BUILDERS APPEND HERE ===
  function tapCyl(parent,rTop,rBot,h,material,x,y,z,rx,ry,rz){
    var g = new THREE.Mesh(new THREE.CylinderGeometry(rTop,rBot,h,12), material);
    g.position.set(x,y,z);
    if(rx) g.rotation.x=rx; if(ry) g.rotation.y=ry; if(rz) g.rotation.z=rz;
    g.castShadow=true; g.receiveShadow=true;
    if(parent) parent.add(g);
    return g;
  }
  function limb(parent,r,x1,y1,z1,x2,y2,z2,material){
    var dx=x2-x1, dy=y2-y1, dz=z2-z1;
    var len=Math.sqrt(dx*dx+dy*dy+dz*dz);
    var g = new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,10), material);
    g.position.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), new THREE.Vector3(dx/len,dy/len,dz/len));
    g.castShadow=true; g.receiveShadow=true;
    parent.add(g);
    return g;
  }
  BUILDERS.cover = function(group,ctx){
    rngSeed(1001);
    var gy = groundAt(-631.5,-382.5);
    var hero = new THREE.Group();
    hero.position.set(-631.5, gy, -382.5);
    // three-quarter facing toward camera at (-633.6,-393)
    hero.rotation.y = Math.PI + 0.35;
    // feet built at local y=0 so setScalar keeps ground contact
    hero.scale.setScalar(1.32);
    group.add(hero);

    var skin = mat(0xd6a87a,{roughness:0.7});
    var hair = mat(0x3a2418,{roughness:0.9});
    var steel = mat(0x4a6a8a,{metalness:0.7,roughness:0.3});
    var gold = mat(0xd4a83a,{metalness:0.8,roughness:0.3});
    var teal = mat(0x2dd4bf,{emissive:0x2dd4bf,emissiveIntensity:0.6,roughness:0.4});
    var cloth = mat(0x8a2020,{roughness:0.8});
    var dark = mat(0x1a1a1a,{roughness:0.8});
    var boot = mat(0x2a1a10,{roughness:0.9});

    var SHIFT = 1.05; // boots bottom at local y=0

    // legs
    cyl(hero,0.11,0.9,steel,-0.18,0.45+SHIFT,0); // left thigh
    cyl(hero,0.11,0.9,steel,0.18,0.45+SHIFT,0);
    cyl(hero,0.10,0.85,steel,-0.18,-0.45+SHIFT,0);
    cyl(hero,0.10,0.85,steel,0.18,-0.45+SHIFT,0);
    // boots (bottom at local y=0)
    box(hero,0.18,0.2,0.32,boot,-0.18,-0.95+SHIFT,0.05,0,0,0);
    box(hero,0.18,0.2,0.32,boot,0.18,-0.95+SHIFT,0.05,0,0,0);
    // torso
    box(hero,0.54,0.78,0.34,steel,0,1.35+SHIFT,0,0,0,0);
    // gold trim line
    box(hero,0.64,0.06,0.36,gold,0,1.72+SHIFT,0,0,0,0);
    // chest gem
    sph(hero,0.07,teal,0,1.45+SHIFT,0.18);
    // pauldrons
    sph(hero,0.15,steel,-0.42,1.75+SHIFT,0);
    sph(hero,0.15,steel,0.42,1.75+SHIFT,0);
    // head
    sph(hero,0.22,skin,0,2.05+SHIFT,0);
    // hair
    box(hero,0.42,0.22,0.42,hair,0,2.18+SHIFT,-0.05,0,0,0);
    box(hero,0.12,0.2,0.12,hair,0.12,2.32+SHIFT,0.05,0,0,0.3);
    box(hero,0.12,0.2,0.12,hair,-0.12,2.32+SHIFT,0.05,0,0,-0.3);
    // gold headband
    cyl(hero,0.23,0.04,gold,0,2.08+SHIFT,0,Math.PI/2,0,0);
    // eyes
    sph(hero,0.025,dark, -0.07,2.08+SHIFT,0.18);
    sph(hero,0.025,dark, 0.07,2.08+SHIFT,0.18);
    // nose
    box(hero,0.04,0.06,0.04,skin,0,2.02+SHIFT,0.2,0,0,0);
    // belt
    box(hero,0.64,0.08,0.36,gold,0,0.9+SHIFT,0,0,0,0);
    // pouches
    box(hero,0.12,0.12,0.1,dark,-0.25,0.82+SHIFT,0.2,0,0,0);
    box(hero,0.12,0.12,0.1,dark,0.25,0.82+SHIFT,0.2,0,0,0);
    // tassets
    box(hero,0.18,0.22,0.08,steel,-0.22,0.62+SHIFT,0,0,0,0);
    box(hero,0.18,0.22,0.08,steel,0.22,0.62+SHIFT,0,0,0,0);
    // greaves
    cyl(hero,0.115,0.7,steel,-0.18,-0.1+SHIFT,0,0,0,0);
    cyl(hero,0.115,0.7,steel,0.18,-0.1+SHIFT,0,0,0,0);
    // right arm raised with sword
    var rArm = new THREE.Group(); rArm.position.set(0.38,1.35+SHIFT,0.05); rArm.rotation.z=-1.0; rArm.rotation.x=0.3; hero.add(rArm);
    box(rArm,0.16,0.7,0.16,steel,0,-0.35,0,0,0,0);
    // sword (raised up-right, enlarged blade for thumbnail read)
    var sword = new THREE.Group(); sword.position.set(0.12,-0.75,0); rArm.add(sword);
    var bladeMat = mat(0xcffafe,{emissive:0x7dd3fc,emissiveIntensity:1.2,roughness:0.2,metalness:0.9});
    box(sword,0.12,2.0,0.09,bladeMat,0,1.15,0,0,0,0);
    box(sword,0.28,0.1,0.12,gold,0,0.1,0,0,0,0);
    box(sword,0.09,0.4,0.09,dark,0,-0.2,0,0,0,0);
    // left arm forward
    var lArm = new THREE.Group(); lArm.position.set(-0.38,1.35+SHIFT,0.1); lArm.rotation.z=0.6; lArm.rotation.x=-0.4; hero.add(lArm);
    box(lArm,0.16,0.7,0.16,steel,0,-0.35,0,0,0,0);
    // heater shield (upright, facing camera, teal/gold with bell emblem), parented to hero
    var shieldYaw = -0.22;
    var shield = new THREE.Group(); shield.position.set(-0.58,1.05+SHIFT,0.28); shield.rotation.y = shieldYaw; hero.add(shield);
    box(shield,0.5,0.85,0.06,teal,0,0,0,0,0,0);
    box(shield,0.36,0.78,0.02,gold,0,0,0.032,0,0,0);
    var emblem = new THREE.Mesh(new THREE.CircleGeometry(0.22,16), gold);
    emblem.position.set(0,0,0.05); emblem.rotation.y = shieldYaw + Math.PI; shield.add(emblem);
    // cape panels stream left behind hero at larger scale
    for(var i=0;i<5;i++){
      var p = box(hero,0.2,1.9,0.04,cloth, -0.32 + i*0.14, 1.15+SHIFT, -0.42, -0.12, 0, (i-2)*0.12);
      p.name='cape'+i;
    }
    // scarf ring
    cyl(hero,0.22,0.06,cloth,0,1.80+SHIFT,0,Math.PI/2,0,0);
    // two tails stream left behind
    box(hero,0.07,0.9,0.04,cloth,0.18,1.55+SHIFT,-0.35,0,0,0.4);
    box(hero,0.07,0.9,0.04,cloth,-0.18,1.55+SHIFT,-0.35,0,0,-0.4);
    // contact shadow sized to new scale
    shadowDisc(group, -631.5, gy, -382.5, 1.6);

    // --- v10 cover set dressing ---
    var horse = new THREE.Group();
    horse.position.set(-619.5, groundAt(-619.5,-375.5), -375.5);
    horse.rotation.y = -2.3;
    group.add(horse);
    var chestnut = mat(0x7a4526,{roughness:0.8});
    var chestnutBelly = mat(0x9a6a42,{roughness:0.85});
    var maneDark = mat(0x2e1c10,{roughness:0.9});
    var hoofDark = mat(0x2a160c,{roughness:0.9});
    var blanketRed = mat(0x8a1f2a,{roughness:0.8});
    var saddleBrown = mat(0x5a3a1a,{roughness:0.85});
    var bridleDark = mat(0x2a1a10,{roughness:0.9});
    var goldTrim = mat(0xd4a83a,{metalness:0.8,roughness:0.3});
    cyl(horse,0.55,2.3,chestnut,0,1.6,0,0,0,Math.PI/2);
    box(horse,2.35,0.6,0.84,chestnutBelly,0,1.30,0);
    limb(horse,0.34,0.8,1.8,0,1.45,2.42,0,chestnut);
    var horseHead = new THREE.Group();
    horseHead.position.set(1.5,2.36,0);
    horse.add(horseHead);
    box(horseHead,0.55,0.36,0.34,chestnut,0.28,0.02,0);
    box(horseHead,0.38,0.18,0.26,chestnut,0.62,-0.12,0);
    cone(horseHead,0.08,0.22,hoofDark,-0.06,0.28,0.12,0,0,0.35);
    cone(horseHead,0.08,0.22,hoofDark,-0.06,0.28,-0.12,0,0,-0.35);
    sph(horseHead,0.035,hoofDark,0.48,0.08,0.15);
    sph(horseHead,0.035,hoofDark,0.48,0.08,-0.15);
    box(horseHead,0.4,0.07,0.07,bridleDark,0.35,0.24,0.16);
    box(horseHead,0.4,0.07,0.07,bridleDark,0.35,0.24,-0.16);
    box(horseHead,0.08,0.26,0.3,bridleDark,0.16,0.0,0);
    var horseMane = [];
    var manePos = [[0.55,1.92,0.6],[0.8,2.02,0.65],[1.05,2.18,0.7],[1.3,2.34,0.75],[1.5,2.48,0.8]];
    for(var mi=0;mi<5;mi++){
      var mp = manePos[mi];
      var m = box(horse,0.5,0.12,0.24,maneDark,mp[0],mp[1],0.02,0,0,mp[2]);
      m.name='hMane'+mi;
      horseMane.push(m);
    }
    var horseTail = [];
    var horseTailBase = [];
    var tailPos = [[-1.28,1.58,0.55],[-1.5,1.28,0.78],[-1.7,0.96,1.0]];
    for(var ti=0;ti<3;ti++){
      var tp = tailPos[ti];
      var t = box(horse,0.16,0.66,0.12,maneDark,tp[0],tp[1],0,0,0,tp[2]);
      t.name='hTail'+ti;
      horseTail.push(t); horseTailBase.push(tp[2]);
    }
    var legXs = [0.65,-0.65], legZs = [0.34,-0.34];
    for(var li=0;li<4;li++){
      var lx = legXs[li%2], lz = legZs[Math.floor(li/2)];
      limb(horse,0.16,lx,1.55,lz,lx,0.9,lz,chestnut);
      limb(horse,0.13,lx,0.9,lz,lx,0.16,lz,chestnut);
      cyl(horse,0.14,0.18,hoofDark,lx,0.09,lz);
    }
    box(horse,1.15,0.12,0.95,blanketRed,0,2.16,0);
    box(horse,1.2,0.06,0.12,goldTrim,0,2.24,0.5);
    box(horse,1.2,0.06,0.12,goldTrim,0,2.24,-0.5);
    box(horse,0.12,0.06,1.0,goldTrim,0.58,2.24,0);
    box(horse,0.12,0.06,1.0,goldTrim,-0.58,2.24,0);
    box(horse,0.8,0.24,0.8,saddleBrown,0,2.32,0);
    box(horse,0.2,0.12,0.2,goldTrim,0,2.46,0);
    shadowDisc(group,-619.5,groundAt(-619.5,-375.5),-375.5,1.9);

    // windmill
    var wmX=-606, wmZ=-350;
    var wmY=groundAt(wmX,wmZ);
    var wmStone=mat(0x8a8278,{roughness:0.95});
    var wmStoneL=mat(0xa0988c,{roughness:0.9});
    var wmRoof=mat(0x5a3a2a,{roughness:0.9});
    var wmWood=mat(0x4a3420,{roughness:0.9});
    var wmGlow=mat(0xffb347,{emissive:0xffb347,emissiveIntensity:1.8,roughness:0.4});
    tapCyl(group,2.2,3.0,11,wmStone,wmX,wmY+5.5,wmZ);
    box(group,6.4,0.5,6.4,wmStoneL,wmX,wmY+1.1,wmZ);
    box(group,5.2,0.4,5.2,wmStoneL,wmX,wmY+5.0,wmZ);
    box(group,4.0,0.4,4.0,wmStoneL,wmX,wmY+9.0,wmZ);
    cone(group,2.8,3.4,wmRoof,wmX,wmY+12.7,wmZ);
    var wmAng=Math.atan2(-633.6-wmX,-393-wmZ);
    box(group,1.1,2.4,0.35,wmWood,wmX+Math.sin(wmAng)*3.05,wmY+1.2,wmZ+Math.cos(wmAng)*3.05,0,wmAng,0);
    for(var wi=0;wi<3;wi++){
      var wa=wmAng+(wi-1)*0.45;
      box(group,0.5,0.9,0.18,wmGlow,wmX+Math.sin(wa)*3.05,wmY+(3+wi*3),wmZ+Math.cos(wa)*3.05,0,wa,0);
    }
    var wmDX = -633.6 - wmX, wmDZ = -393 - wmZ;
    var wmDL = Math.sqrt(wmDX*wmDX + wmDZ*wmDZ) || 1;
    wmDX /= wmDL; wmDZ /= wmDL;
    var wmHub=new THREE.Group();
    wmHub.position.set(wmX + wmDX*3.4, wmY + 10.0, wmZ + wmDZ*3.4);
    wmHub.rotation.y = Math.atan2(wmDX, wmDZ);
    group.add(wmHub);
    var wmSpin=new THREE.Group();
    wmHub.add(wmSpin);
    cyl(wmHub,0.5,1.2,wmWood,0,0,0,Math.PI/2,0,0);
    var wmLightWood = mat(0xc9a878,{roughness:0.85});
    var wmDarkSlat = mat(0x3a2414,{roughness:0.9});
    for(var bi=0;bi<4;bi++){
      var blade=new THREE.Group();
      blade.rotation.z = bi*Math.PI/2;
      wmSpin.add(blade);
      box(blade,4.5,0.55,0.12,wmLightWood,2.25,0,0);
      for(var si=0;si<5;si++) box(blade,0.09,0.62,0.16,wmDarkSlat,0.75+si*0.85,0,0);
      box(blade,0.3,0.7,0.2,wmStoneL,0.15,0,0);
    }

    // bell tower
    var btX=-650, btZ=-346;
    var btY=groundAt(btX,btZ);
    var btStone=mat(0x7d766c,{roughness:0.95});
    var btStoneL=mat(0x9a9286,{roughness:0.9});
    var btRoof=mat(0x4a2f24,{roughness:0.9});
    var btGold=mat(0xd4a83a,{metalness:0.8,roughness:0.3});
    var btGlow=mat(0xffb347,{emissive:0xffb347,emissiveIntensity:1.8,roughness:0.4});
    var btDark=mat(0x141018,{roughness:0.9});
    box(group,3.4,13,3.4,btStone,btX,btY+6.5,btZ);
    box(group,3.6,0.6,3.6,btStoneL,btX,btY+1.0,btZ);
    box(group,3.6,0.6,3.6,btStoneL,btX,btY+12.0,btZ);
    box(group,2.3,2.7,0.2,btDark,btX,btY+10.4,btZ-1.70);
    box(group,2.8,0.5,0.5,btStoneL,btX,btY+11.9,btZ-1.78);
    box(group,0.5,2.4,0.5,btStoneL,btX-1.4,btY+10.4,btZ-1.78);
    box(group,0.5,2.4,0.5,btStoneL,btX+1.4,btY+10.4,btZ-1.78);
    sph(group,0.55,btGold,btX,btY+12.15,btZ-1.70);
    cone(group,0.5,0.9,btGold,btX,btY+12.75,btZ-1.70,0,0,0);
    cone(group,3.0,3.6,btRoof,btX,btY+14.8,btZ);
    box(group,0.8,1.1,0.25,btGlow,btX,btY+5.5,btZ-1.72);
    box(group,1.0,2.2,0.12,mat(0x8a1f2a,{roughness:0.85}),btX-2.0,btY+10.8,btZ-1.9);
    box(group,1.0,0.5,0.14,mat(0x8a1f2a,{roughness:0.85}),btX-2.0,btY+9.6,btZ-1.9);
    sph(group,0.22,btGold,btX-2.0,btY+10.9,btZ-1.82);

    // arched bridge crossing the river east-west
    var brX=-616, brZ=-355;
    var brY=groundAt(brX,brZ);
    var brStone=mat(0x7d766c,{roughness:0.95});
    var brStoneL=mat(0x9a9286,{roughness:0.9});
    var bridge=new THREE.Group();
    bridge.position.set(brX,0,brZ);
    group.add(bridge);
    for(var di=0;di<7;di++){
      var dx=-6+di*2;
      var darc=1.2*(1-Math.pow(dx/6,2));
      box(bridge,2.2,0.9,3.0,brStone,dx,brY+0.45+darc,0);
      box(bridge,2.2,0.16,0.2,brStoneL,dx,brY+0.9+darc+0.02,-1.55);
      box(bridge,2.2,0.16,0.2,brStoneL,dx,brY+0.9+darc+0.02,1.55);
    }
    for(var pi=0;pi<5;pi++){
      var px=-6+pi*3;
      var parc=1.2*(1-Math.pow(px/6,2));
      var py=brY+0.9+parc+0.55;
      cyl(bridge,0.14,1.1,brStoneL,px,py,-1.9);
      cyl(bridge,0.14,1.1,brStoneL,px,py,1.9);
    }
    for(var di2=0;di2<7;di2++){
      var dx2=-6+di2*2;
      var darc2=1.2*(1-Math.pow(dx2/6,2));
      var ry=brY+0.9+darc2+0.62;
      box(bridge,2.2,0.18,0.18,brStoneL,dx2,ry,-1.9);
      box(bridge,2.2,0.18,0.18,brStoneL,dx2,ry,1.9);
    }
    for(var lni=0;lni<2;lni++){
      var lx=lni===0?-6.8:6.8;
      cyl(bridge,0.14,3.2,wmWood,lx,brY+1.6,0);
      sph(bridge,0.35,wmGlow,lx,brY+3.4,0);
      box(bridge,0.9,0.18,0.9,wmWood,lx,brY+3.05,0);
    }
    var brLight=new THREE.PointLight(0xffb347,1.2,14);
    brLight.position.set(-6.8,brY+3.4,0);
    bridge.add(brLight);

    // villagers
    var dressNPCs=[];
    function makeVillager(x,z,yaw,tunic,pants,crate,wave,lantern){
      var v=new THREE.Group();
      v.position.set(x,groundAt(x,z),z);
      v.rotation.y=yaw;
      group.add(v);
      var vSkin=mat(0xd6a87a,{roughness:0.7});
      var vHair=mat(0x3a2418,{roughness:0.9});
      var vTunic=mat(tunic,{roughness:0.85});
      var vPants=mat(pants,{roughness:0.9});
      var vBoot=mat(0x2a1a10,{roughness:0.9});
      var vGlow=mat(0xffb347,{emissive:0xffb347,emissiveIntensity:1.8,roughness:0.4});
      shadowDisc(group,x,groundAt(x,z),z,0.55);
      cyl(v,0.11,0.7,vPants,-0.12,0.55,0);
      cyl(v,0.11,0.7,vPants,0.12,0.55,0);
      box(v,0.16,0.18,0.28,vBoot,-0.12,0.09,0.05);
      box(v,0.16,0.18,0.28,vBoot,0.12,0.09,0.05);
      box(v,0.62,0.9,0.4,vTunic,0,1.45,0);
      box(v,0.68,0.12,0.44,mat(0x8a6a3a,{roughness:0.9}),0,1.02,0);
      var armL=new THREE.Group(); armL.position.set(-0.38,1.75,0); v.add(armL);
      box(armL,0.14,0.75,0.14,vSkin,0,-0.35,0);
      var armR=new THREE.Group(); armR.position.set(0.38,1.75,0); v.add(armR);
      box(armR,0.14,0.75,0.14,vSkin,0,-0.35,0);
      sph(v,0.24,vSkin,0,2.12,0);
      box(v,0.4,0.2,0.36,vHair,0,2.24,-0.04);
      sph(v,0.025,dark,-0.08,2.16,0.2);
      sph(v,0.025,dark,0.08,2.16,0.2);
      if(crate){
        box(v,0.55,0.55,0.55,mat(0x7a5a3a,{roughness:0.9}),0,0.78,0.55);
        box(v,0.58,0.08,0.58,mat(0x5a4028,{roughness:0.9}),0,1.08,0.55);
      }
      if(wave) armR.rotation.x=-2.3;
      if(lantern){
        cyl(v,0.05,3.0,wmWood,0.55,1.6,0.35);
        sph(v,0.28,vGlow,0.55,3.2,0.35);
        box(v,0.7,0.16,0.7,wmWood,0.55,2.95,0.35);
        armR.rotation.x=-0.2;
      }
      return {group:v,armR:armR,baseY:v.position.y,wave:wave,lantern:lantern};
    }
    var npc1=makeVillager(-624,-366,Math.PI+0.4,0x3a6a8a,0x3a3a44,true,false,false);
    var npc2=makeVillager(-614,-362,Math.PI-0.3,0x8a5a2a,0x3a3a44,false,true,false);
    var npc3=makeVillager(-640,-364,Math.PI+0.2,0x4a6a2a,0x3a3a44,false,false,true);
    dressNPCs.push(npc1,npc2,npc3);

    // birds and clouds
    var birdMat=mat(0x1a1a1a,{roughness:0.9});
    var dressBirds=[];
    for(var bgi=0;bgi<9;bgi++){
      var bx=-622+Math.cos(bgi*2.399)*rngRange(9,18);
      var bz=-350+Math.sin(bgi*2.399)*rngRange(9,18);
      var by=groundAt(bx,bz)+rngRange(26,34);
      var bird=new THREE.Group();
      bird.position.set(bx,by,bz);
      group.add(bird);
      box(bird,0.55,0.12,0.22,birdMat,0,0,0);
      var wl=box(bird,0.12,0.06,1.0,birdMat,-0.42,0.02,-0.25,0,0,0.6);
      var wr=box(bird,0.12,0.06,1.0,birdMat,0.42,0.02,0.25,0,0,-0.6);
      dressBirds.push({group:bird,wingL:wl,wingR:wr,radius:rngRange(9,18),phase:rngRange(0,Math.PI*2),speed:rngRange(0.25,0.55),baseY:by,cx:bx,cz:bz,amp:rngRange(0.5,1.2)});
    }
    var cloudMat=mat(0xf2f6fa,{roughness:1});
    var dressClouds=[];
    for(var cci=0;cci<5;cci++){
      var ccX=-665+cci*30+rngRange(-12,12);
      var ccZ=-430-cci*18+rngRange(-12,12);
      var ccY=groundAt(ccX,ccZ)+rngRange(30,40);
      var cloud=new THREE.Group();
      cloud.position.set(ccX,ccY,ccZ);
      group.add(cloud);
      var count=4+(cci%3);
      for(var sfi=0;sfi<count;sfi++){
        var sf=sph(cloud,rngRange(1.4,3.0),cloudMat,rngRange(-4,4),rngRange(-0.6,0.6),rngRange(-3,3));
        sf.scale.set(1,0.45,1);
      }
      dressClouds.push({group:cloud,baseX:ccX,baseZ:ccZ,phase:rngRange(0,Math.PI*2)});
    }

    // lights
    var warm = new THREE.PointLight(0xffaa66,1.2,12); warm.position.set(-628, gy+2, -378); group.add(warm);
    var cool = new THREE.PointLight(0x66aaff,0.9,12); cool.position.set(-632, gy+2.5, -382); group.add(cool);

    // anim
    var capeTime=0;
    state.anim.push(function(dt,t){
      capeTime += dt;
      for(var i=0;i<5;i++){
        var c = hero.getObjectByName('cape'+i);
        if(c) c.rotation.z = (i-2)*0.12 + Math.sin(t*1.2+i)*0.08;
      }
      bladeMat.emissiveIntensity = 1.0 + 0.4*Math.sin(t*3);
    });
    state.anim.push(function(dt,t){
      for(var i=0;i<horseTail.length;i++){
        horseTail[i].rotation.z = horseTailBase[i] + Math.sin(t*2.4+i*0.7)*0.08;
      }
      horseHead.rotation.x = Math.sin(t*1.8)*0.07;
      for(var mh=0;mh<horseMane.length;mh++){
        horseMane[mh].rotation.z = manePos[mh][2] + Math.sin(t*2.2+mh*0.9)*0.05;
      }
      wmSpin.rotation.z += dt*0.55;
      for(var i=0;i<dressBirds.length;i++){
        var b=dressBirds[i];
        var ang=b.phase+t*b.speed;
        b.group.position.set(b.cx+Math.cos(ang)*b.radius,b.baseY+Math.sin(t*0.8+b.phase)*b.amp,b.cz+Math.sin(ang)*b.radius*0.6);
        b.wingL.rotation.z = 0.6+Math.sin(t*9+b.phase)*0.45;
        b.wingR.rotation.z = -0.6-Math.sin(t*9+b.phase)*0.45;
      }
      for(var i=0;i<dressClouds.length;i++){
        var c=dressClouds[i];
        c.group.position.x=c.baseX+Math.sin(t*0.08+c.phase)*2.0;
        c.group.position.z=c.baseZ+Math.cos(t*0.06+c.phase)*1.5;
      }
      for(var i=0;i<dressNPCs.length;i++){
        var n=dressNPCs[i];
        n.group.position.y=n.baseY+Math.sin(t*2.2+i*1.7)*0.035;
        if(n.armR) n.armR.rotation.x=n.wave?-2.3+Math.sin(t*4+i*1.7)*0.25:(n.lantern?-0.2:-0.08);
      }
    });
  };
  BUILDERS.boss = function(group,ctx){
    rngSeed(20261213);
    var ay = groundAt(1255,-950);
    var yaw = Math.atan2(1243.5-1254, -981+948);

    var basalt = mat(0x2a2433,{roughness:0.95});
    var basaltL = mat(0x453d55,{roughness:0.9});
    var obsidian = mat(0x1c1426,{roughness:0.55,metalness:0.25});
    var obsidianTip = mat(0x9a6bff,{emissive:0x8a5cff,emissiveIntensity:2.4,roughness:0.3});
    var lava = mat(0x6e1802,{emissive:0xc23402,emissiveIntensity:1.15,roughness:0.35});
    var magma = mat(0x7a1c02,{emissive:0xd63c02,emissiveIntensity:1.25,roughness:0.35});
    var floorMat = mat(0x241f2e,{roughness:0.97});
    var goldDark = mat(0x8a5a1a,{metalness:0.8,roughness:0.35});
    var rimDark = mat(0x6a2408,{roughness:0.9});

    // arena floor: disc r30, h0.3, top ay+0.02
    cyl(group,30,0.3,floorMat,1255,ay-0.13,-950);
    // 14 flat lava cracks radiating outward
    for(var i=0;i<14;i++){
      var a = (i/14)*Math.PI*2 + rngRange(-0.22,0.22);
      var len = rngRange(3,9), w = rngRange(0.14,0.3), r0 = rngRange(0,5);
      box(group,w,0.06,len,lava,1255+Math.cos(a)*(r0+len*0.5),ay+0.06,-950+Math.sin(a)*(r0+len*0.5),0,a,0);
    }
    // lava pools with rims and bubbles
    function pool(px,pz,r){
      var m = new THREE.Mesh(new THREE.CircleGeometry(r,32), lava);
      m.rotation.x=-Math.PI/2; m.position.set(px,ay+0.07,pz); group.add(m);
      var rim = new THREE.Mesh(new THREE.TorusGeometry(r,0.22,8,40), rimDark);
      rim.rotation.x=-Math.PI/2; rim.position.set(px,ay+0.06,pz); group.add(rim);
    }
    pool(1244,-958,3.2);
    pool(1268,-942,1.8);
    for(var i=0;i<3;i++){
      var a = rngRange(0,Math.PI*2), rr = rngRange(0,2.2);
      sph(group, rngRange(0.14,0.3), lava, 1244+Math.cos(a)*rr, ay+0.14, -958+Math.sin(a)*rr);
    }

    // 40 scattered dark basalt rocks across the disc, clear of the camera-golem sightline
    var rockCount = 0, rockTries = 0;
    while(rockCount < 40 && rockTries < 800){
      rockTries++;
      var rad = rngRange(0.4,1.2);
      var dist = rngRange(6,28);
      var ra = rngRange(0,Math.PI*2);
      var rx = 1255 + Math.cos(ra)*dist, rz = -950 + Math.sin(ra)*dist;
      var lx = rx - 1242, lz = rz + 984;
      var sx = 1254 - 1242, sz = -948 + 984;
      var den = sx*sx + sz*sz;
      var t = Math.max(0, Math.min(1, (lx*sx + lz*sz)/den));
      var px = 1242 + sx*t, pz = -984 + sz*t;
      if(Math.hypot(rx-px, rz-pz) < 2.5) continue;
      var ry = ay + 0.02 + rad*0.5;
      var rock;
      if(rng() < 0.5){
        rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rad,0), basalt);
        rock.position.set(rx, ry, rz);
        rock.rotation.set(rngRange(0,3),rngRange(0,3),rngRange(0,3));
      } else {
        rock = new THREE.Mesh(new THREE.BoxGeometry(rad*1.4, rad*0.8, rad), basalt);
        rock.position.set(rx, ay + 0.02 + rad*0.4, rz);
        rock.rotation.y = rngRange(0,3);
      }
      rock.castShadow = true; rock.receiveShadow = true;
      group.add(rock);
      rockCount++;
    }

    // golem
    var golem = new THREE.Group();
    golem.position.set(1254, ay, -948);
    golem.rotation.y = yaw;
    group.add(golem);
    shadowDisc(golem, 0, 0, 0, 5);

    // feet + toes
    box(golem,2.2,1.0,3.0,basaltL,-1.9,0.5,0.4);
    box(golem,2.2,1.0,3.0,basaltL, 1.9,0.5,0.4);
    box(golem,0.8,0.6,0.9,basalt,-2.25,0.28,1.55,0,0,-0.2);
    box(golem,0.8,0.6,0.9,basalt, 2.25,0.28,1.55,0,0,0.2);
    // thighs (tapered, slight outward tilt)
    tapCyl(golem,1.4,1.1,3.6,basalt,-1.7,3.4,0,0,0,0.12);
    tapCyl(golem,1.4,1.1,3.6,basalt, 1.7,3.4,0,0,0,-0.12);
    // shins
    tapCyl(golem,1.6,1.3,3.0,basalt,-1.7,1.5,0);
    tapCyl(golem,1.6,1.3,3.0,basalt, 1.7,1.5,0);
    // pelvis / abdomen / chest
    box(golem,4.6,2.0,3.0,basalt,0,5.6,0);
    tapCyl(golem,2.5,2.0,2.6,basalt,0,7.6,0);
    box(golem,6.4,3.4,3.6,basalt,0,10.2,0);
    // lighter rock plates angled on shoulders/chest
    box(golem,3.0,0.9,0.5,basaltL,-2.6,11.4,1.45,0,0,0.5);
    box(golem,3.0,0.9,0.5,basaltL, 2.6,11.4,1.45,0,0,-0.5);
    box(golem,2.6,0.8,0.5,basaltL,0,11.2,1.9,0,0,0);
    box(golem,5.6,0.7,0.6,basaltL,0,9.0,1.7,0,0,0);
    // head group, forward +0.9 z and up +0.9 y so it clears the shoulder boulders
    var head = new THREE.Group();
    head.position.set(0,0.9,0.9);
    golem.add(head);
    // head
    box(head,2.7,2.3,2.4,basalt,0,12.9,0);
    box(head,2.6,0.4,0.9,basaltL,0,13.65,0.85,0,0,-0.08);
    sph(head,0.30,magma,-0.55,13.0,1.32);
    sph(head,0.30,magma, 0.55,13.0,1.32);
    box(head,1.2,0.14,0.18,magma,0,12.5,1.32,0,0,0);
    // 3 crystal horns with emissive tips
    function horn(x,y,z,r,h,rx,rz){
      cone(head,r,h,obsidian,x,y,z,rx,0,rz);
      var ax=Math.cos(rx), az=Math.sin(rx);
      var th=h*0.28, tr=r*0.3;
      cone(head,tr,th,obsidianTip,x,y+(h/2)*ax+(th/2)*ax,z+(h/2)*az+(th/2)*az,rx,0,rz);
    }
    horn(-1.05,13.95,0.35,0.45,1.9,-0.35,0.12);
    horn( 1.05,13.95,0.35,0.45,1.9,-0.35,-0.12);
    horn(0,14.2,-1.35,0.5,2.3,-0.5,0);
    // back crystals along spine, angled back
    var backCrystals = [[-1.6,9.0,-1.95,0.5,2.0,-0.5],[-1.0,10.4,-1.95,0.55,2.5,-0.55],[0,11.7,-1.95,0.6,2.9,-0.6],[1.0,10.6,-1.95,0.55,2.4,-0.55],[1.6,9.2,-1.95,0.5,1.9,-0.5]];
    for(var i=0;i<backCrystals.length;i++){
      var b = backCrystals[i];
      cone(golem,b[3],b[4],obsidian,b[0],b[1],b[2],b[5],0,0);
    }
    // arms as cylinders between joints (no floating parts)
    // left: raised overhead slam
    limb(golem,1.0,-3.6,11.2,0,-6.6,14.2,0.3,basalt);
    limb(golem,1.2,-6.6,14.2,0.3,-6.2,16.2,0.4,basalt);
    box(golem,2.6,2.6,2.6,basalt,-6.2,16.2,0.4);
    box(golem,0.5,0.1,1.4,lava,-6.2,16.2,1.75,0,0,0.3);
    box(golem,1.2,0.1,0.4,lava,-5.0,16.9,0.6,0,0,0.4);
    // right: reaching down-forward toward camera, fist on floor
    limb(golem,1.0,3.6,11.2,0,4.6,8.0,1.4,basalt);
    limb(golem,1.2,4.6,8.0,1.4,4.8,3.2,2.3,basalt);
    box(golem,2.0,2.0,2.0,basalt,4.8,2.2,2.5);
    // magma core + rings
    sph(golem,1.3,magma,0,10.0,1.9);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(1.55,0.14,8,32), goldDark);
    ring.position.set(0,10.0,1.9); golem.add(ring);
    var ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.85,0.08,6,32), obsidianTip);
    ring2.position.set(0,10.0,1.9); ring2.rotation.y=0.6; golem.add(ring2);
    // 8 lava crack strips on chest/abdomen/legs front
    var strips = [
      [-1.8,11.0,1.86,0.45,1.2,0.12,0.15],
      [-0.9,11.4,1.86,0.35,0.9,0.12,-0.1],
      [0.9,11.2,1.86,0.4,1.0,0.12,0.1],
      [1.8,10.6,1.86,0.45,1.1,0.12,-0.15],
      [0,8.9,2.38,0.5,1.4,0.12,0],
      [-1.1,8.2,2.38,0.4,1.0,0.12,0.2],
      [1.1,8.2,2.38,0.4,1.0,0.12,-0.2],
      [-1.7,4.6,1.35,0.4,0.9,0.12,0.1]
    ];
    for(var i=0;i<strips.length;i++){
      var s = strips[i];
      box(golem,s[3],s[4],s[5],lava,s[0],s[1],s[2],0,s[6],0);
    }
    // emissive crack star under the right fist (world xz of local 4.8,2.5)
    var wx = 1254 + 4.8*Math.cos(yaw) + 2.5*Math.sin(yaw);
    var wz = -948 - 4.8*Math.sin(yaw) + 2.5*Math.cos(yaw);
    for(var i=0;i<5;i++){
      var ca = i*(Math.PI*2/5) + 0.4;
      box(group,0.16,0.06,2.2,lava,wx+Math.sin(ca)*0.9,ay+0.06,wz+Math.cos(ca)*0.9,0,ca,0);
    }
    shadowDisc(group,wx,ay,wz,2.2);

    // set dressing on arena edge (r16-26), clear of camera/hero sightlines
    var clusterAngles = [-1.75,-1.22,-0.70,-0.17,0.35,0.87,1.40,1.92];
    for(var i=0;i<8;i++){
      var a = clusterAngles[i] + rngRange(-0.08,0.08);
      var rad = rngRange(19,25);
      if(rad < 20) rad = rngRange(21,26);
      var x = 1255 + Math.cos(a)*rad, z = -950 + Math.sin(a)*rad;
      for(var k=0;k<3;k++){
        var ha = rngRange(0,Math.PI*2), hr = rngRange(0.8,2.0);
        var hx = x + Math.cos(ha)*hr, hz = z + Math.sin(ha)*hr;
        var r = rngRange(0.5,1.1), h = rngRange(2.5,5.5);
        cone(group,r*0.65,h*0.65,obsidian,hx,ay+h*0.65/2,hz,rngRange(-0.2,0.2),0,rngRange(-0.2,0.2));
        cone(group,r*0.3*0.65,h*0.25*0.65,obsidianTip,hx,ay+h*0.82*0.65,hz,rngRange(-0.2,0.2),0,rngRange(-0.2,0.2));
      }
    }
    var pillarAngles = [-1.9,-1.0,0.2,1.3,2.4];
    for(var i=0;i<5;i++){
      var a = pillarAngles[i] + rngRange(-0.06,0.06);
      var rad = rngRange(18,23);
      var x = 1255 + Math.cos(a)*rad, z = -950 + Math.sin(a)*rad;
      var h = rngRange(3,7), r = rngRange(0.7,1.1);
      cyl(group,r,r,h,basalt,x,ay+h/2,z);
      box(group,r*1.6,r*0.7,r*1.6,basaltL,x+rngRange(-0.4,0.4),ay+h+r*0.35,z+rngRange(-0.4,0.4),0,rngRange(0,3),0);
      var fa = a + Math.PI + rngRange(-0.5,0.5);
      var fx = x + Math.cos(fa)*rngRange(2.5,4.5);
      var fz = z + Math.sin(fa)*rngRange(2.5,4.5);
      box(group,r*2.2,r*0.8,r*3.2,basaltL,fx,ay+r*0.4,fz,0,fa+Math.PI/2,0);
    }
    // 6 intentional floating rocks: rune disc + beam beneath
    var floaters = [];
    var floatAngles = [0.6,1.9,2.4,2.9,4.3,5.4];
    for(var i=0;i<6;i++){
      var a = floatAngles[i];
      var rad = rngRange(21,26);
      var x = 1255 + Math.cos(a)*rad, z = -950 + Math.sin(a)*rad;
      var y = ay + rngRange(7.5,10);
      var s = rngRange(0.9,1.6);
      var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s,0), obsidian);
      rock.position.set(x,y,z);
      rock.rotation.set(rngRange(0,3),rngRange(0,3),rngRange(0,3));
      rock.castShadow=true; rock.receiveShadow=true; group.add(rock);
      sph(group,0.35,magma,x,y-1.0,z);
      var rune = new THREE.Mesh(new THREE.CircleGeometry(s*0.55,20), mat(0xff7a1a,{emissive:0xff5a10,emissiveIntensity:2.2,roughness:0.4}));
      rune.rotation.x=-Math.PI/2; rune.position.set(x,y-1.2,z); group.add(rune);
      var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,1.2,6), mat(0xff7a1a,{emissive:0xff5a10,emissiveIntensity:2.0,transparent:true,opacity:0.5}));
      beam.position.set(x,y-0.6,z); group.add(beam);
      floaters.push({mesh:rock,baseY:y});
    }
    // 12 tall dark volcanic spires on the far ring, clear of the SW camera arc
    for(var i=0;i<12;i++){
      var a = -20*Math.PI/180 + i*(220*Math.PI/180)/11 + rngRange(-0.02,0.02);
      var srad = rngRange(34,42);
      var x = 1255 + Math.cos(a)*srad, z = -950 + Math.sin(a)*srad;
      var h = rngRange(8,14), r = rngRange(1.2,2.2);
      cone(group,r,h,obsidian,x,ay+h/2,z,rngRange(-0.12,0.12),0,rngRange(-0.12,0.12));
    }
    // ember particles: 220 in r24 x h12 above arena
    var emberCount = 220;
    var emberPos = new Float32Array(emberCount*3);
    var emberBase = [], emberPhase = [], emberSpeed = [];
    for(var i=0;i<emberCount;i++){
      var a = rngRange(0,Math.PI*2), rr = Math.sqrt(rng())*22;
      var x = 1255 + Math.cos(a)*rr, z = -950 + Math.sin(a)*rr;
      var y = ay + rngRange(0,12);
      emberPos[i*3]=x; emberPos[i*3+1]=y; emberPos[i*3+2]=z;
      emberBase.push([x,z]); emberPhase.push(rngRange(0,Math.PI*2)); emberSpeed.push(rngRange(0.25,0.8));
    }
    var emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos,3));
    var embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({color:0xff8a3a,size:0.16,transparent:true,opacity:0.85,depthWrite:false}));
    group.add(embers);

    // hero foreground right, 4.4 tall, facing golem (back 3/4 to camera)
    var hero = new THREE.Group();
    hero.position.set(1258.5, ay, -966.5);
    hero.rotation.y = Math.atan2(1254-1258.5, -948+966.5);
    hero.scale.setScalar(1.15);
    group.add(hero);
    var hSteel = mat(0x3f6f9e,{metalness:0.7,roughness:0.35});
    var hSteelL = mat(0x5d8fbd,{metalness:0.6,roughness:0.4});
    var hCrimson = mat(0x8a1f2a,{roughness:0.85});
    var hSkin = mat(0xd6a87a,{roughness:0.7});
    var hHair = mat(0x3a2418,{roughness:0.9});
    var hGold = mat(0xd4a83a,{metalness:0.8,roughness:0.3});
    var hTeal = mat(0x2dd4bf,{emissive:0x2dd4bf,emissiveIntensity:0.6,roughness:0.4});
    var hSword = mat(0x9fe8ff,{emissive:0x5fd8ff,emissiveIntensity:2.0,roughness:0.2,metalness:0.9});
    var hBoot = mat(0x2a1a10,{roughness:0.9});
    var hDark = mat(0x141018,{roughness:0.9});
    // legs / boots
    box(hero,0.46,1.0,0.6,hSteel,-0.24,0.9,0.05);
    box(hero,0.46,1.0,0.6,hSteel, 0.24,0.9,0.05);
    box(hero,0.5,0.28,0.8,hBoot,-0.24,0.14,0.18);
    box(hero,0.5,0.28,0.8,hBoot, 0.24,0.14,0.18);
    // pelvis / torso
    box(hero,1.05,1.0,0.65,hSteel,0,1.85,0);
    box(hero,1.15,0.22,0.7,hGold,0,2.35,0);
    box(hero,1.15,1.45,0.6,hSteel,0,3.0,0);
    box(hero,1.3,0.3,0.7,hSteelL,0,2.25,0.02);
    box(hero,1.3,0.22,0.7,hGold,0,3.72,0);
    sph(hero,0.26,hSteel,-0.62,3.5,0);
    sph(hero,0.26,hSteel, 0.62,3.5,0);
    // head / hair / eyes
    sph(hero,0.33,hSkin,0,4.02,0);
    box(hero,0.56,0.24,0.44,hHair,0,4.22,-0.06);
    box(hero,0.14,0.34,0.34,hHair,-0.31,4.05,0);
    box(hero,0.14,0.34,0.34,hHair, 0.31,4.05,0);
    sph(hero,0.035,hDark,-0.11,4.06,0.3);
    sph(hero,0.035,hDark, 0.11,4.06,0.3);
    // cape panels streaming toward camera (-Z local)
    for(var i=0;i<5;i++){
      var p = box(hero,0.22,2.1,0.07,hCrimson,-0.55+i*0.28,2.35,-0.75,-0.1,0,(i-2)*0.12);
      p.name='heroCape'+i;
    }
    // right arm raised, glowing cyan sword diagonal
    limb(hero,0.14,0.62,3.45,0,1.05,3.9,0.12);
    limb(hero,0.14,1.05,3.9,0.12,0.9,4.35,0.18);
    var sword = new THREE.Group(); sword.position.set(0.9,4.35,0.18); sword.rotation.z=-0.6; hero.add(sword);
    box(sword,0.14,1.1,0.1,hSword,0,0.55,0);
    box(sword,0.34,0.14,0.16,hGold,0,0.02,0);
    sph(sword,0.12,hGold,0,-0.05,0);
    // left arm + upright teal/gold shield
    limb(hero,0.14,-0.62,3.45,0,-1.0,2.95,0.15);
    limb(hero,0.14,-1.0,2.95,0.15,-0.95,2.45,0.3);
    var shield = new THREE.Group(); shield.position.set(-0.98,2.65,0.45); shield.rotation.y=-0.2; hero.add(shield);
    box(shield,0.72,1.25,0.12,hGold,0,0,-0.04);
    box(shield,0.6,1.1,0.1,hTeal,0,0,0.02);
    box(shield,0.42,0.85,0.06,hSteel,0,0,0.085);
    var emblem = new THREE.Mesh(new THREE.CircleGeometry(0.2,16), hGold);
    emblem.position.set(0,0,0.12); shield.add(emblem);
    shadowDisc(group,1258.5,ay,-966.5,1.8);

    // lights: core, lava, cool rim behind golem (halved)
    var coreLight = new THREE.PointLight(0xff7a2a,0.8,20,2);
    coreLight.position.set(0,10,2.8); golem.add(coreLight);
    var lavaLight = new THREE.PointLight(0xff5a10,0.7,18,2);
    lavaLight.position.set(1244,ay+2,-958); group.add(lavaLight);
    var rimLight = new THREE.PointLight(0x66aaff,0.45,18,2);
    rimLight.position.set(1259,ay+5,-933); group.add(rimLight);

    // animation: pulses, ember rise/swirl, rock bob, cape sway
    state.anim.push(function(dt,t){
      magma.emissiveIntensity = 1.8 + 0.5*Math.sin(t*3.1);
      lava.emissiveIntensity = 1.5 + 0.4*Math.sin(t*2.3+1);
      ring.rotation.z = t*0.4;
      ring2.rotation.z = -t*0.3;
      var arr = emberGeo.attributes.position.array;
      for(var i=0;i<emberCount;i++){
        var ph = emberPhase[i];
        arr[i*3] = emberBase[i][0] + Math.sin(t*0.9+ph)*1.6;
        arr[i*3+1] = ay + 12*((t*emberSpeed[i] + ph/(Math.PI*2)) % 1);
        arr[i*3+2] = emberBase[i][1] + Math.cos(t*0.7+ph)*1.6;
      }
      emberGeo.attributes.position.needsUpdate = true;
      for(var i=0;i<floaters.length;i++){
        floaters[i].mesh.position.y = floaters[i].baseY + Math.sin(t*0.8+i*1.3)*0.4;
      }
      for(var i=0;i<5;i++){
        var c = hero.getObjectByName('heroCape'+i);
        if(c) c.rotation.z = (i-2)*0.12 + Math.sin(t*1.4+i)*0.08;
      }
      sword.children[0].material.emissiveIntensity = 2.0 + 0.8*Math.sin(t*4);
    });
  };
  BUILDERS.bossCam = function(){
    var ay = groundAt(1255,-950);
    return {pos: new THREE.Vector3(1242, ay+6.5, -984), look: new THREE.Vector3(1254, ay+6.0, -948)};
  };
  function update(dt,t){
    if(state.mode!=='cover' && state.mode!=='boss') return;
    hideLegacy();
    if(state.group) state.group.visible=true;
    var anims = state.anim;
    for(var i=0;i<anims.length;i++){ try { anims[i](dt,t); } catch(e){} }
  }
   window.HD = window.HD || {};
  window.HD.artV10 = {init:init,setupShot:setupShot,update:update, _x:{state:state,mat:mat,box:box,cyl:cyl,cone:cone,sph:sph,shadowDisc:shadowDisc,groundAt:groundAt,BUILDERS:BUILDERS,rng:rng,rngSeed:rngSeed,rngRange:rngRange}};
})();
