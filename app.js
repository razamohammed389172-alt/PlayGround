(() => {
  const canvas = document.getElementById('world');
  const ctx = canvas.getContext('2d');
  const mini = document.getElementById('minimap');
  const mctx = mini.getContext('2d');
  const W = 2200, H = 1600;
  const ui = id => document.getElementById(id);
  const player = { x: 390, y: 335, dir: 0, walk: 0, supplies: 2 };
  let vw = 0, vh = 0, dpr = 1, camX = 0, camY = 0, active = false, paused = false, ended = false;
  let mission = 0, trackCount = 0, gameMinutes = 14 * 60 + 32, lastTime = 0, toastTimer = 0;
  let mapVisible = true, soundOn = true;
  const keys = Object.create(null), touches = Object.create(null);
  const rnd = (() => { let s = 90217; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
  const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const calf = {x:575,y:405};
  const tracks = [{x:940,y:665},{x:1048,y:719},{x:1150,y:680}];
  const camp = {x:1515,y:1002};
  const tiger = {x:1770,y:395};
  const tower = {x:380,y:1275};
  const supplyPoints = [{x:840,y:545,taken:false},{x:1300,y:810,taken:false},{x:1270,y:1190,taken:false}];
  const landmarks = [
    {x:255,y:240,label:'RANGER STATION',type:'station'},
    {x:575,y:405,label:'ELEPHANT CALF',type:'calf'},
    {x:940,y:665,label:'MYSTERIOUS TRACKS',type:'track'},
    {x:1515,y:1002,label:'HUNTER CAMP',type:'camp'},
    {x:1770,y:395,label:'SHER · TIGER DEN',type:'tiger'},
    {x:380,y:1275,label:'RIDGE WATCHTOWER',type:'tower'}
  ];
  const objective = () => [calf, tracks[Math.min(trackCount,2)], camp, tiger, tower][mission] || tower;
  const missions = [
    ['A CALL IN THE CANOPY','The monitoring station has gone dark. Find the frightened elephant calf near the old ranger post.','LOCATE THE ELEPHANT CALF'],
    ['FOLLOW THE SIGNS','Fresh paw marks lead east. Read the tracks carefully—something large was dragged through the ravine.','EXAMINE THE MYSTERIOUS TRACKS'],
    ['A CAMP IN THE GREEN','Someone has been here. Search the hidden camp for proof before they return.','INVESTIGATE THE HUNTER CAMP'],
    ['SHER IN THE SHADOWS','The missing tiger is alive. Reach the den and free SHER from the hunters’ snare.','RESCUE SHER · THE BENGAL TIGER'],
    ['THE LAST SIGNAL','The sanctuary is yours to save. Reach the ridge tower and restore the forest network.','RESTORE THE WATCHTOWER SIGNAL']
  ];
  function resize(){
    const r=canvas.getBoundingClientRect(); vw=r.width; vh=r.height; dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(vw*dpr); canvas.height=Math.round(vh*dpr); ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  addEventListener('resize',resize); resize();

  // A dense, hand-seeded canopy keeps the whole sanctuary deterministic and lightweight.
  const trees=[];
  const clearSpots=[{x:255,y:240,r:130},{x:575,y:405,r:135},{x:1515,y:1002,r:180},{x:1770,y:395,r:160},{x:380,y:1275,r:130},{x:1200,y:810,r:85}];
  for(let i=0;i<560;i++){
    const x=35+rnd()*(W-70), y=30+rnd()*(H-60), r=15+rnd()*24;
    if(clearSpots.some(p=>Math.hypot(x-p.x,y-p.y)<p.r+r))continue;
    // Leave the main winding foot trails open.
    if(Math.abs(y-(210+.37*x+85*Math.sin(x/260)))<55 && x<1500)continue;
    if(Math.abs(y-(1050-.52*(x-1450)))<48 && x>1400)continue;
    trees.push({x,y,r,shade:rnd(),lean:(rnd()-.5)*8,seed:rnd()});
  }
  const groundSpecks=[];
  for(let i=0;i<520;i++)groundSpecks.push({x:rnd()*W,y:rnd()*H,r:.4+rnd()*1.8,a:.025+rnd()*.085,c:rnd()});
  const fireflies=Array.from({length:34},()=>({x:rnd()*W,y:rnd()*H,p:rnd()*6.28,r:1+rnd()*1.4}));
  const rain=Array.from({length:75},()=>({x:rnd()*1600,y:rnd()*900,l:7+rnd()*12,s:120+rnd()*220}));

  function pathStroke(c,width,color){c.save();c.lineCap='round';c.lineJoin='round';c.lineWidth=width;c.strokeStyle=color;c.stroke();c.restore();}
  function drawWorldBase(){
    const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#50663e');g.addColorStop(.4,'#405b37');g.addColorStop(1,'#344e32');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    // Soft glades and shaded slopes.
    for(let i=0;i<24;i++){
      const x=(i*397+120)%W,y=(i*271+120)%H,r=110+(i%4)*35;
      const gr=ctx.createRadialGradient(x,y,4,x,y,r);gr.addColorStop(0,i%3===0?'#76804a30':'#99a25a20');gr.addColorStop(1,'#72814a00');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
    for(const s of groundSpecks){ctx.globalAlpha=s.a;ctx.fillStyle=s.c>.5?'#c5bb7b':'#152b20';ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
    // Narrow river and layered banks.
    ctx.beginPath();ctx.moveTo(1840,-100);ctx.bezierCurveTo(1650,180,2050,360,1820,610);ctx.bezierCurveTo(1610,850,1940,1010,1730,1250);ctx.bezierCurveTo(1610,1390,1700,1490,1550,1700);
    pathStroke(ctx,75,'#263d2d');pathStroke(ctx,55,'#78917b');pathStroke(ctx,42,'#52777a');pathStroke(ctx,29,'#668b8a');
    ctx.globalAlpha=.22;ctx.strokeStyle='#e2dfb6';ctx.lineWidth=2;ctx.setLineDash([5,22]);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
    // Ranger trail, passing each discovery in sequence.
    ctx.beginPath();ctx.moveTo(190,205);ctx.bezierCurveTo(360,250,375,350,575,405);ctx.bezierCurveTo(735,450,760,565,940,665);ctx.bezierCurveTo(1050,730,1080,730,1160,680);ctx.bezierCurveTo(1320,610,1400,800,1515,1002);ctx.bezierCurveTo(1620,1170,1440,1290,1200,1270);ctx.bezierCurveTo(875,1240,670,1370,380,1275);
    pathStroke(ctx,42,'#35442d');pathStroke(ctx,27,'#867b51');pathStroke(ctx,19,'#9b8c5c');pathStroke(ctx,2,'#b7a87677');
    // Tiger ridge trail.
    ctx.beginPath();ctx.moveTo(1515,1002);ctx.bezierCurveTo(1650,870,1500,650,1600,530);ctx.bezierCurveTo(1670,450,1690,390,1770,395);pathStroke(ctx,34,'#35442d');pathStroke(ctx,21,'#8e8054');pathStroke(ctx,14,'#a29461');
    // Little clearings and stream crossing stones.
    ctx.fillStyle='#748151';ctx.beginPath();ctx.ellipse(1110,890,110,62,-.3,0,Math.PI*2);ctx.fill();
    for(let i=0;i<7;i++){ctx.fillStyle=['#a39c74','#c0b58a','#838b71'][i%3];ctx.beginPath();ctx.ellipse(1792+i*13,626+i*7,7,4,.2,0,Math.PI*2);ctx.fill();}
  }
  function treeDraw(t){
    const {x,y,r,shade,lean}=t;
    // cast shadow, exposed trunk, layered rounded crown
    ctx.fillStyle='#14271d55';ctx.beginPath();ctx.ellipse(x+8,y+12,r*1.17,r*.55,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#583e27';ctx.fillRect(x-3+lean*.2,y-r*.05,6,r*.67);
    const colors=['#263f2a','#2e4b2d','#365634','#405d34','#4c6235'];const c=colors[Math.floor(shade*colors.length)];
    const grad=ctx.createRadialGradient(x-r*.32,y-r*.42,r*.07,x,y,r*1.22);grad.addColorStop(0,shade>.55?'#75804a': '#526e3d');grad.addColorStop(.32,c);grad.addColorStop(1,'#1d3625');
    ctx.fillStyle=grad;ctx.beginPath();ctx.ellipse(x+lean,y-r*.36,r*1.04,r*.78,lean*.012,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#86905827';ctx.beginPath();ctx.ellipse(x-r*.34+lean,y-r*.55,r*.38,r*.23,-.25,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#182e2266';ctx.beginPath();ctx.ellipse(x+r*.36,y-r*.15,r*.48,r*.28,.2,0,Math.PI*2);ctx.fill();
  }
  function bush(x,y,s=1){ctx.fillStyle='#172c20';ctx.beginPath();ctx.ellipse(x+2,y+5,13*s,6*s,0,0,Math.PI*2);ctx.fill();for(let i=0;i<4;i++){ctx.fillStyle=['#3c5a35','#4c683c','#2e4e32'][i%3];ctx.beginPath();ctx.arc(x+(i-1.5)*7*s,y-Math.sin(i*1.2)*5*s,7*s,0,Math.PI*2);ctx.fill();}}
  function drawBuilding(x,y,type){
    ctx.fillStyle='#13211955';ctx.beginPath();ctx.ellipse(x,y+20,50,16,0,0,Math.PI*2);ctx.fill();
    if(type==='station'||type==='camp'){
      const w=type==='station'?76:63,h=type==='station'?49:39;
      ctx.fillStyle='#735a3c';ctx.fillRect(x-w/2,y-h/2,w,h);
      ctx.fillStyle='#a18a5c';ctx.beginPath();ctx.moveTo(x-w/2-8,y-h/2+4);ctx.lineTo(x,y-h/2-24);ctx.lineTo(x+w/2+8,y-h/2+4);ctx.closePath();ctx.fill();
      ctx.fillStyle='#24342a';ctx.fillRect(x-10,y+2,20,h/2);ctx.fillStyle='#d3bd7a';ctx.fillRect(x-28,y-7,10,9);ctx.fillRect(x+18,y-7,10,9);
      if(type==='camp'){ctx.fillStyle='#6b4932';ctx.beginPath();ctx.moveTo(x-23,y+5);ctx.lineTo(x,y-20);ctx.lineTo(x+23,y+5);ctx.closePath();ctx.fill();ctx.fillStyle='#db8446';ctx.beginPath();ctx.arc(x+48,y+21,5,0,Math.PI*2);ctx.fill();}
    }else if(type==='tower'){
      ctx.fillStyle='#5e4932';ctx.fillRect(x-4,y-44,8,74);ctx.fillStyle='#88734e';ctx.fillRect(x-31,y-45,62,7);ctx.fillRect(x-26,y-67,52,22);ctx.fillStyle='#1f392b';ctx.fillRect(x-19,y-61,38,12);ctx.strokeStyle='#806d48';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x-25,y-45);ctx.lineTo(x-2,y+14);ctx.lineTo(x+26,y-45);ctx.stroke();ctx.fillStyle='#d5ee83';ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(x+22,y-60,3,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    }
  }
  function drawCalf(t){
    const bob=Math.sin(performance.now()/400)*2;
    ctx.fillStyle='#17251d55';ctx.beginPath();ctx.ellipse(t.x,t.y+15,28,10,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#8c7657';ctx.beginPath();ctx.ellipse(t.x,t.y+bob,23,18,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(t.x-3,t.y-13+bob,14,13,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#a48c68';ctx.beginPath();ctx.ellipse(t.x-18,t.y-14+bob,8,12,-.2,0,Math.PI*2);ctx.ellipse(t.x+10,t.y-14+bob,8,12,.2,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#aa936e';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(t.x-4,t.y-5+bob);ctx.quadraticCurveTo(t.x-12,t.y+4+bob,t.x-7,t.y+12+bob);ctx.stroke();ctx.fillStyle='#191f18';ctx.beginPath();ctx.arc(t.x-8,t.y-16+bob,1.5,0,Math.PI*2);ctx.fill();
    if(mission===0){ctx.strokeStyle='#e5c16e';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(t.x,t.y,31+Math.sin(performance.now()/250)*3,0,Math.PI*2);ctx.stroke();}
  }
  function drawTiger(t,free=false){
    const bob=Math.sin(performance.now()/500)*1.4;ctx.fillStyle='#18241b66';ctx.beginPath();ctx.ellipse(t.x,t.y+13,34,11,0,0,Math.PI*2);ctx.fill();
    ctx.save();ctx.translate(t.x,t.y+bob);ctx.rotate(-.08);ctx.fillStyle='#d98d39';ctx.beginPath();ctx.ellipse(0,0,31,15,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(-22,-7,11,0,Math.PI*2);ctx.fill();ctx.fillStyle='#1c2720';for(let i=-1;i<4;i++){ctx.beginPath();ctx.moveTo(i*11-10,-13);ctx.lineTo(i*11-4,-13);ctx.lineTo(i*11+1,12);ctx.lineTo(i*11-4,12);ctx.closePath();ctx.fill();}ctx.strokeStyle='#d98d39';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(27,0);ctx.quadraticCurveTo(47,-2,43,-17);ctx.stroke();ctx.fillStyle='#f0d7ae';ctx.beginPath();ctx.ellipse(-28,-4,6,5,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#151d17';ctx.beginPath();ctx.arc(-29,-7,1.7,0,Math.PI*2);ctx.fill();ctx.restore();
    if(!free){ctx.strokeStyle='#ba8356';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(t.x,t.y+1,45,29,.2,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#ae8356';ctx.fillRect(t.x-39,t.y+20,78,3);}
  }
  function drawRanger(){
    const x=player.x,y=player.y, stride=Math.sin(player.walk)*2.5;
    ctx.fillStyle='#101b1670';ctx.beginPath();ctx.ellipse(x,y+13,13,6,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#313c2b';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x-3,y+1);ctx.lineTo(x-4+stride,y+10);ctx.moveTo(x+3,y+1);ctx.lineTo(x+4-stride,y+10);ctx.stroke();
    ctx.fillStyle='#c9d0ad';ctx.beginPath();ctx.ellipse(x,y-2,8,11,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#597546';ctx.fillRect(x-8,y-7,16,4);ctx.fillStyle='#c59a66';ctx.beginPath();ctx.arc(x,y-14,6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#e2b77f';ctx.fillRect(x-7,y-20,14,4);ctx.fillStyle='#202c21';ctx.fillRect(x+5,y-3,3,9);
    const dx=Math.cos(player.dir),dy=Math.sin(player.dir);ctx.strokeStyle='#e9efdb';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+dx*18,y-4+dy*18);ctx.lineTo(x+dx*24,y-4+dy*24);ctx.stroke();
  }
  function drawBeacon(p,color='#eaa66c'){
    const pulse=(Math.sin(performance.now()/300)+1)/2;ctx.save();ctx.globalAlpha=.36;ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(p.x,p.y-15,13+pulse*12,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=.8;ctx.beginPath();ctx.moveTo(p.x,p.y-48-pulse*9);ctx.lineTo(p.x,p.y-18);ctx.stroke();ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y-48-pulse*9,3,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function drawWorld(){
    ctx.save();ctx.translate(-camX,-camY);drawWorldBase();
    // Ferns clustered beside trails.
    for(let i=0;i<64;i++){const x=(i*173+40)%W,y=(i*283+60)%H;if(i%2===0)bush(x,y,.7+(i%3)*.2);}
    // Objects placed behind the tree canopy for depth.
    drawBuilding(255,240,'station');drawBuilding(camp.x,camp.y,'camp');drawBuilding(tower.x,tower.y,'tower');
    supplyPoints.forEach((s,i)=>{if(!s.taken){ctx.fillStyle='#17251d6b';ctx.beginPath();ctx.ellipse(s.x,s.y+8,12,5,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ad9a68';ctx.fillRect(s.x-8,s.y-7,16,14);ctx.fillStyle='#d5c389';ctx.fillRect(s.x-6,s.y-5,12,2);ctx.fillStyle='#46583a';ctx.fillRect(s.x-3,s.y-11,6,4);}});
    if(mission<=0)drawCalf(calf);
    if(mission>=1&&mission<=2){tracks.forEach((p,i)=>{if(i>=trackCount){ctx.fillStyle='#d8c69a';ctx.globalAlpha=.9;ctx.beginPath();ctx.ellipse(p.x,p.y,7,4,-.3,0,Math.PI*2);ctx.ellipse(p.x+8,p.y-4,3,2,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;if(i===trackCount)drawBeacon(p,'#dec77b');}});}
    if(mission>=2) {ctx.fillStyle='#d7bd69';ctx.font='9px DM Mono';ctx.fillText('EVIDENCE',camp.x-27,camp.y+37);}
    drawTiger(tiger,mission>3);
    if(mission===3){ctx.strokeStyle='#eaa66c';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(tiger.x,tiger.y,48+Math.sin(performance.now()/300)*3,0,Math.PI*2);ctx.stroke();}
    // Layering sorts trunks and characters by depth.
    const depthTrees=trees.filter(t=>t.y>player.y-150&&Math.abs(t.x-player.x)<1100).sort((a,b)=>a.y-b.y);
    for(const t of depthTrees){if(t.y<player.y)treeDraw(t);}
    drawRanger();
    for(const t of depthTrees){if(t.y>=player.y)treeDraw(t);}
    // Waypoint indicator and accessible field supplies.
    if(active&&!ended)drawBeacon(objective());
    ctx.restore();
  }
  function drawMinimap(){
    const w=mini.width,h=mini.height;mctx.fillStyle='#3d5738';mctx.fillRect(0,0,w,h);mctx.strokeStyle='#8e875c';mctx.lineWidth=4;mctx.beginPath();mctx.moveTo(16,18);mctx.bezierCurveTo(58,25,48,42,78,52);mctx.bezierCurveTo(99,62,97,77,121,77);mctx.bezierCurveTo(145,82,130,111,92,111);mctx.lineTo(37,124);mctx.stroke();mctx.strokeStyle='#557d7a';mctx.lineWidth=6;mctx.beginPath();mctx.moveTo(154,0);mctx.bezierCurveTo(135,36,174,55,147,84);mctx.bezierCurveTo(132,101,150,121,130,142);mctx.stroke();
    trees.forEach(t=>{if(t.x%5<.7){mctx.fillStyle='#263f2b';mctx.fillRect(t.x/W*w,t.y/H*h,2,2);}});
    landmarks.forEach(l=>{mctx.fillStyle=l===landmarks[mission+1]?'#f0a36d':'#a9b39a';mctx.beginPath();mctx.arc(l.x/W*w,l.y/H*h,2.1,0,Math.PI*2);mctx.fill();});
    const o=objective();mctx.fillStyle='#f2a36e';mctx.beginPath();mctx.arc(o.x/W*w,o.y/H*h,3,0,Math.PI*2);mctx.fill();
    mctx.fillStyle='#e8f4bd';mctx.beginPath();mctx.arc(player.x/W*w,player.y/H*h,3,0,Math.PI*2);mctx.fill();mctx.strokeStyle='#e8f4bd88';mctx.lineWidth=1;mctx.beginPath();mctx.arc(player.x/W*w,player.y/H*h,6,0,Math.PI*2);mctx.stroke();
  }
  function objectiveTarget(){return objective();}
  function getNearby(){
    if(mission===0&&dist(player,calf)<72)return {label:'CALM THE ELEPHANT CALF',fn:()=>advance('The calf is safe. Its mother’s tracks head east—follow them, Ranger.')};
    if(mission===1&&trackCount<tracks.length&&dist(player,tracks[trackCount])<55)return {label:'EXAMINE THE PAW PRINTS',fn:()=>{trackCount++; if(trackCount>=3)advance('Tiger tracks. And boot prints. Someone is leading SHER toward the northern ridge.');else{toast(`Track ${trackCount} of 3 recorded. Keep following the trail.`);updateMission();}}};
    if(mission===2&&dist(player,camp)<90)return {label:'SEARCH THE HUNTER CAMP',fn:()=>advance('A snare diagram and radio frequency. SHER is being held at the ridge den.')};
    if(mission===3&&dist(player,tiger)<86)return {label:'DISARM THE SNARE · FREE SHER',fn:()=>advance('SHER is free! The old watchtower can reconnect the sanctuary network.')};
    if(mission===4&&dist(player,tower)<82)return {label:'RESTORE THE FOREST SIGNAL',fn:()=>finish()};
    const s=supplyPoints.find(p=>!p.taken&&dist(player,p)<38);
    if(s)return {label:'COLLECT FIELD SUPPLIES',fn:()=>{s.taken=true;player.supplies++;ui('supplyCount').textContent=String(player.supplies).padStart(2,'0');toast('Field supplies collected. Good thinking, Ranger.');}};
    return null;
  }
  function updateMission(){
    const m=missions[mission];ui('missionId').textContent=`0${mission+1} / 05`;ui('missionTitle').textContent=m[0];ui('missionText').textContent=m[1];ui('objectiveText').textContent=m[2];
    ui('progressLabel').textContent=mission===1?`${trackCount} / 3`:(mission===0?'0 / 1':'0 / 1');ui('progressFill').style.width=mission===1?`${trackCount/3*100}%`:'0%';
    if(mission===1){ui('progressLabel').textContent=`${trackCount} / 3`;ui('progressFill').style.width=`${trackCount/3*100}%`;}
  }
  function advance(message){mission++;if(mission>=5){finish();return;}updateMission();toast(message);}
  function toast(text){const el=ui('toast');el.textContent=text;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3100);}
  function finish(){ended=true;ui('endingScreen').classList.remove('hidden');}
  function interact(){if(!active||paused||ended)return;const n=getNearby();if(n)n.fn();else toast('Nothing to interact with here. Follow the marked trail.');}
  function timeText(){const hh=Math.floor(gameMinutes/60)%24,mm=Math.floor(gameMinutes%60);return `${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;}
  function move(dt){
    if(!active||paused||ended)return;
    let x=(keys.ArrowRight||keys.d||touches.right?1:0)-(keys.ArrowLeft||keys.a||touches.left?1:0),y=(keys.ArrowDown||keys.s||touches.down?1:0)-(keys.ArrowUp||keys.w||touches.up?1:0);
    const mag=Math.hypot(x,y);if(mag){x/=mag;y/=mag;player.dir=Math.atan2(y,x);player.walk+=dt*(keys.Shift?15:10);const speed=(keys.Shift?220:142)*dt;const nx=Math.max(24,Math.min(W-24,player.x+x*speed)),ny=Math.max(24,Math.min(H-24,player.y+y*speed));
      // Soft canopy collision nudges the ranger around trunks instead of snagging movement.
      const block=trees.find(t=>Math.hypot(nx-t.x,ny-t.y)<t.r*.55+7);if(!block){player.x=nx;player.y=ny;}else{if(!trees.some(t=>Math.hypot(nx-t.x,player.y-t.y)<t.r*.55+7))player.x=nx;if(!trees.some(t=>Math.hypot(player.x-t.x,ny-t.y)<t.r*.55+7))player.y=ny;}
    }
    camX=Math.max(0,Math.min(W-vw,player.x-vw*.5));camY=Math.max(0,Math.min(H-vh,player.y-vh*.5));
    const n=getNearby();ui('interaction').classList.toggle('show',!!n);if(n)ui('interactionText').textContent=n.label;
  }
  function drawRain(dt){
    const night=(gameMinutes%1440<360||gameMinutes%1440>1120);if(!night)return;
    ctx.fillStyle='#10231d';ctx.globalAlpha=.18;ctx.fillRect(0,0,vw,vh);ctx.globalAlpha=1;
    for(const f of fireflies){const x=(f.x-camX+vw)%vw,y=(f.y-camY+vh)%vh,a=.3+.5*Math.sin(performance.now()/450+f.p);ctx.globalAlpha=Math.max(0,a);ctx.fillStyle='#dbf496';ctx.beginPath();ctx.arc(x,y,f.r,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
  }
  function render(now){
    const dt=Math.min(.04,(now-lastTime)/1000||0);lastTime=now;move(dt);
    if(active&&!paused&&!ended){gameMinutes+=dt*.32;ui('timeReadout').textContent=timeText();ui('weather').textContent=(gameMinutes%1440<360?'DAWN':gameMinutes%1440>1080?'DUSK':'MONSOON')+' · '+timeText();}
    ctx.clearRect(0,0,vw,vh);drawWorld();drawRain(dt);drawMinimap();
    const dx=objective().x-player.x,dy=objective().y-player.y,d=Math.hypot(dx,dy);if(active&&d>210){ctx.save();ctx.translate(vw/2,vh/2);ctx.rotate(Math.atan2(dy,dx));ctx.fillStyle='#e8edda';ctx.globalAlpha=.68;ctx.beginPath();ctx.moveTo(37,0);ctx.lineTo(27,-5);ctx.lineTo(27,5);ctx.closePath();ctx.fill();ctx.restore();}
    const px=player.x/W*100,py=player.y/H*100;ui('coords').textContent=`12° ${String(Math.floor(4+py*.11)).padStart(2,'0')}' N  ·  76° ${String(Math.floor(32+px*.08)).padStart(2,'0')}' E`;ui('elevation').textContent=`ELEV. ${Math.round(842+Math.sin(player.x/240)*38)} M`;
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
  function start(){active=true;ui('introScreen').classList.add('hidden');toast('Ranger Arjun: Raza, the station just went dark. Find the calf.');}
  ui('beginBtn').addEventListener('click',start);
  ui('pauseBtn').addEventListener('click',()=>{if(!active)return;paused=!paused;ui('pauseScreen').classList.toggle('hidden',!paused);ui('pauseBtn').classList.toggle('active',paused);});
  ui('resumeBtn').addEventListener('click',()=>{paused=false;ui('pauseScreen').classList.add('hidden');ui('pauseBtn').classList.remove('active');});
  ui('restartBtn').addEventListener('click',()=>location.reload());
  ui('mapToggle').addEventListener('click',()=>{mapVisible=!mapVisible;ui('mapPanel').classList.toggle('closed',!mapVisible);ui('mapToggle').classList.toggle('active',!mapVisible);});
  ui('soundToggle').addEventListener('click',()=>{soundOn=!soundOn;ui('soundToggle').classList.toggle('active',!soundOn);toast(soundOn?'Field audio enabled.':'Field audio muted.');});
  ui('touchAction').addEventListener('pointerdown',e=>{e.preventDefault();interact();});
  document.querySelectorAll('.move').forEach(b=>{const d=b.dataset.dir;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touches[d]=true;});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>touches[d]=false);});
  addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();keys[e.key]=true;if(e.key.toLowerCase()==='e'&&!e.repeat)interact();if(e.key==='Escape'&&active){paused=!paused;ui('pauseScreen').classList.toggle('hidden',!paused);}});
  addEventListener('keyup',e=>keys[e.key]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false;for(const k in touches)touches[k]=false;});
  updateMission();
})();
