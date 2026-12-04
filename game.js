import * as THREE from './three.module.js';
const $=id=>document.getElementById(id), canvas=$('world');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x87d9e2);scene.fog=new THREE.Fog(0xafe4e5,1100,4000);
const camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,1,6000);const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
scene.add(new THREE.HemisphereLight(0xfff5d9,0x429eaa,2.1));const sun=new THREE.DirectionalLight(0xffe5b4,2.3);sun.position.set(-160,300,150);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-250,right:250,top:250,bottom:-250,near:1,far:800});scene.add(sun);scene.add(sun.target);
const mat=(c,roughness=1)=>new THREE.MeshStandardMaterial({color:c,roughness});const colors={water:mat(0x4ab9c5),grass:mat(0x82bf70),sand:mat(0xf3dc9b),dark:mat(0x315b56),white:mat(0xfff6df),red:mat(0xe87556),yellow:mat(0xffcd57),roof:mat(0x9b5946)};
function box(w,h,d,m,x=0,y=0,z=0,parent=scene){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}function cylinder(rt,rb,h,m,x,y,z,parent=scene,n=12){const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,n),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
const water=new THREE.Mesh(new THREE.PlaneGeometry(26000,26000),colors.water);water.rotation.x=-Math.PI/2;water.receiveShadow=true;scene.add(water);
const towns=[{name:'Sunny Side',x:0,z:0,r:95,desc:'A cheerful little town and the unofficial headquarters of your questionable airline.',kind:'village'}, {name:'Fish Cove',x:-290,z:-240,r:88,desc:'A colourful fishing village where the boats are busy and the kettle is always on.',kind:'fish'}, {name:'Skyscraper City',x:310,z:-300,r:105,desc:'Big buildings, bigger dreams, and a suspicious number of pigeons.',kind:'city'}, {name:'Pinecone Point',x:-330,z:260,r:85,desc:'A sleepy forest town with excellent views and very opinionated squirrels.',kind:'forest'}, {name:'Marmalade Bay',x:300,z:250,r:90,desc:'A sunny seaside village famous for its jam and extremely relaxed locals.',kind:'village'}];
// A larger lake gives each island room for a town and a separate airport.
const WORLD_SCALE=9, WORLD_EDGE=5850;
const islandProfiles=[
  {size:3.1,stretchX:1.2,stretchZ:.86,phase:.4},
  {size:2.7,stretchX:.88,stretchZ:1.23,phase:2.1},
  {size:3.3,stretchX:1.16,stretchZ:1.02,phase:4.3},
  {size:2.6,stretchX:1.27,stretchZ:.88,phase:1.2},
  {size:2.9,stretchX:1.03,stretchZ:1.14,phase:3.3}
];
towns.forEach((town,i)=>{town.x*=WORLD_SCALE;town.z*=WORLD_SCALE;Object.assign(town,islandProfiles[i]);town.r*=town.size*1.9;town.airportX=town.x-260;town.airportZ=town.z;town.townX=town.x+200;town.townZ=town.z});
let seed=19;function rand(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}const houseColors=[0xf0a27d,0xf6d77b,0x7dc6bd,0xef7971,0xb4a4d2,0xf5e3b5];
function tree(x,z,s=1){cylinder(2*s,2.5*s,13*s,mat(0x95684a),x,9*s,z);const crown=new THREE.Mesh(new THREE.ConeGeometry(10*s,23*s,7),mat(rand()>.5?0x4e9b68:0x65ad70));crown.position.set(x,26*s,z);crown.castShadow=true;scene.add(crown)}
function building(x,z,city=false){const w=city?13+rand()*8:9+rand()*5,h=city?30+rand()*65:8+rand()*9,d=city?13:9;const color=mat(houseColors[Math.floor(rand()*houseColors.length)]);box(w,h,d,color,x,h/2+5,z);if(!city){const roof=new THREE.Mesh(new THREE.ConeGeometry(w*.84,7,4),colors.roof);roof.rotation.y=Math.PI/4;roof.position.set(x,h+8,z);roof.castShadow=true;scene.add(roof)}else{for(let y=12;y<h-3;y+=10)for(let dx=-w/2+3;dx<w/2-1;dx+=6)box(3,4,.3,mat(0xc8eddf),x+dx,y,z+d/2+.2)}box(3,4,.3,mat(0x477c80),x,10,z+d/2+.2)}
// A shared shoreline profile drives both the land meshes and the flight map.
function shoreRadius(t,a){return t.r*(1+.14*Math.sin(3*a+t.phase)+.09*Math.sin(5*a-t.phase*1.4)+.045*Math.cos(8*a+t.phase))}
function shorePoint(t,a,scale=1){let r=shoreRadius(t,a)*scale;return [Math.cos(a)*r*t.stretchX,Math.sin(a)*r*t.stretchZ]}
function islandLayer(t,scale,height,y,material){
  const shape=new THREE.Shape();
  for(let i=0;i<=64;i++){const [x,z]=shorePoint(t,i*Math.PI*2/64,scale);if(i===0)shape.moveTo(x,-z);else shape.lineTo(x,-z)}
  const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:1}),material);
  mesh.rotation.x=-Math.PI/2;mesh.position.set(t.x,y,t.z);mesh.receiveShadow=true;scene.add(mesh);
}
function addIsland(t){islandLayer(t,1,9,-1,colors.sand);islandLayer(t,.965,4,7,colors.grass)}
for(const t of towns){
  addIsland(t);
  // Runway, apron and terminal form a recognizable airport district.
  const ax=t.airportX, az=t.airportZ;
  box(160,.5,270,mat(0x9eac96),ax,11.3,az);
  box(38,1,220,mat(0x657773),ax,11.6,az);
  for(let z=-96;z<=96;z+=16)box(2,.2,8,colors.white,ax,12.2,az+z);
  for(const z of [-102,102]) for(let x=-12;x<=12;x+=6)box(3,.2,7,colors.white,ax+x,12.2,az+z);
  box(65,.7,65,mat(0x899c98),ax+53,11.7,az+35);
  box(35,12,22,colors.white,ax+58,18,az+45);
  box(39,2,26,colors.red,ax+58,25,az+45);
  box(10,24,10,colors.white,ax+90,24,az+48);
  box(14,5,14,mat(0x8fd7dc),ax+90,38,az+48);
  // A road connects the airport to a compact, walkable-looking town grid.
  box(460,.4,14,mat(0xb7aa8e),t.x-30,11.4,t.z+135);
  box(14,.4,270,mat(0xb7aa8e),t.townX,11.4,t.z+10);
  box(290,.4,12,mat(0xb7aa8e),t.townX,11.45,t.z);
  for(let row=-3;row<=3;row++)for(let col=-3;col<=3;col++){
    if(row===0||col===0||rand()<.15)continue;
    const x=t.townX+col*35+(rand()-.5)*7,z=t.townZ+row*35+(rand()-.5)*7;
    building(x,z,t.kind==='city'&&Math.abs(col)<3&&Math.abs(row)<3);
  }
  for(let i=0;i<105;i++){
    const a=rand()*Math.PI*2, fraction=.25+Math.sqrt(rand())*.63;
    const [dx,dz]=shorePoint(t,a,fraction),x=t.x+dx,z=t.z+dz;
    if((Math.abs(x-ax)<135&&Math.abs(z-az)<155)||
       (Math.abs(x-t.townX)<160&&Math.abs(z-t.townZ)<160)||
       (Math.abs(z-t.z-135)<20&&x>ax&&x<t.townX))continue;
    tree(x,z,.6+rand()*.65);
  }
  if(t.kind==='fish'){
    const [shoreX]=shorePoint(t,Math.PI,.97),dockX=t.x+shoreX;
    box(45,2,8,mat(0xb28c65),dockX,5,t.z);
    for(let i=0;i<4;i++){
      const boat=box(7,3,15,mat(houseColors[i]),dockX-30-i*10,2,t.z+12+i*10);boat.rotation.y=.4;
    }
  }
}
// Scatter small irregular islets between the inhabited islands.
for(let i=0;i<35;i++){
  let x=(rand()-.5)*10500,z=(rand()-.5)*10500;
  if(towns.some(t=>Math.hypot(x-t.x,z-t.z)<t.r*1.5+180))continue;
  let t={x,z,r:30+rand()*65,stretchX:.8+rand()*.6,stretchZ:.8+rand()*.6,phase:rand()*6.28};
  addIsland(t);
  for(let j=0;j<3;j++){const [dx,dz]=shorePoint(t,rand()*6.28,rand()*.5);tree(x+dx,z+dz,.5+rand()*.35)}
}
// Puffy clouds are intentionally chunky, just like the airline's safety manual.
for(let i=0;i<100;i++){let g=new THREE.Group();for(let j=0;j<4;j++){let puff=new THREE.Mesh(new THREE.SphereGeometry(10+rand()*12,8,6),mat(0xffffff));puff.position.set(j*13,rand()*7,rand()*7);g.add(puff)}g.position.set((rand()-.5)*11500,180+rand()*180,(rand()-.5)*11500);scene.add(g)}
const plane=new THREE.Group();plane.scale.setScalar(.48);scene.add(plane);let props=[];
const glass=mat(0x8fd7dc), navy=mat(0x315b72), teal=mat(0x43a99d), orange=mat(0xf3a94b);
function capsule(radius,length,material,z=0){const o=new THREE.Mesh(new THREE.CapsuleGeometry(radius,length,6,12),material);o.rotation.x=Math.PI/2;o.position.z=z;o.castShadow=true;plane.add(o);return o}
function spinningProp(x,y,z,size){const p=new THREE.Group();p.position.set(x,y,z);box(1,size*2,1,colors.dark,0,0,0,p);box(size*2,1,1,colors.dark,0,0,0,p);cylinder(2,2,2,colors.yellow,0,0,0,p);plane.add(p);props.push(p)}
function wing(span,chord,z,material,sweep=0){const left=box(span/2,2,chord,material,-span/4,0,z,plane),right=box(span/2,2,chord,material,span/4,0,z,plane);left.rotation.y=-sweep;right.rotation.y=sweep}
function tail(span,z,material){box(span,1.5,6,material,0,3,z,plane);box(2,12,8,material,0,8,z,plane)}
function windows(length,zStart,radius){for(let z=zStart;z<zStart+length;z+=6){box(.5,3,3,glass,radius,3,z,plane);box(.5,3,3,glass,-radius,3,z,plane)}}
function buildPlane(level){
  plane.clear();props=[];
  if(level===0){ // A cheerful little single-engine bush plane.
    capsule(4,19,colors.red);wing(38,8,0,colors.yellow);tail(16,12,colors.red);
    box(6,3,7,glass,0,3,-1,plane);spinningProp(0,0,-14,8);
    box(3,3,16,colors.dark,-10,-5,1,plane);box(3,3,16,colors.dark,10,-5,1,plane);
  }else if(level===1){ // Sturdy high-wing twin prop.
    capsule(5,28,teal);wing(54,10,-1,colors.white);tail(22,18,orange);
    box(7,4,8,glass,0,4,-9,plane);windows(22,-4,5);
    for(const x of [-15,15]){box(6,6,13,orange,x,-1,-5,plane);spinningProp(x,0,-12,7)}
  }else if(level===2){ // A long-nosed commuter with twin tail fins.
    capsule(6,39,colors.white);wing(62,13,0,navy,.2);tail(25,24,navy);
    for(const x of [-9,9])box(2,8,5,teal,x,7,24,plane);
    box(8,4,8,glass,0,5,-18,plane);windows(33,-12,6);
    for(const x of [-17,17]){box(7,7,16,teal,x,-2,-5,plane);spinningProp(x,0,-14,8)}
    box(11,1,43,orange,0,0,0,plane);
  }else{ // Big Cheese: a proper jet airliner, with swept wings and four engines.
    capsule(8,61,colors.white);wing(86,19,1,colors.white,.33);tail(35,36,orange);
    box(3,18,12,orange,0,11,35,plane);box(12,4,7,glass,0,7,-30,plane);windows(50,-24,8);
    for(const x of [-27,-15,15,27]){const engine=new THREE.Mesh(new THREE.CylinderGeometry(4,4,15,12),navy);engine.rotation.x=Math.PI/2;engine.position.set(x,-4,0);engine.castShadow=true;plane.add(engine);box(2,2,2,orange,x,-4,-8,plane)}
    box(15,1,66,orange,0,-1,0,plane);
  }
}
const planes=[{name:'The Puddle Jumper',price:0,desc:'Small, scrappy, and held together by optimism.'},{name:'The Sky Hopper',price:120,desc:'A colorful high-wing twin prop with a bit more oomph.'},{name:'The Cloud Cruiser',price:350,desc:'A sleek twin-tail commuter for longer hops.'},{name:'The Big Cheese Airliner',price:800,desc:'A four-engine jet with room for all the peanuts.'}];
let state={money:0,level:0,mission:null,landed:true,town:0,x:towns[0].airportX,z:towns[0].airportZ,y:16,heading:Math.PI};try{let save=JSON.parse(localStorage.getItem('wings-save'));if(save&&Number.isFinite(save.money)&&save.level>=0&&save.level<4){state.money=save.money;state.level=save.level}}catch{}buildPlane(state.level);function save(){localStorage.setItem('wings-save',JSON.stringify({money:state.money,level:state.level}))}
let started=false,keys={},clock=new THREE.Clock(),time=0;function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').classList.remove('show'),3000)}
function refresh(){ $('money').textContent=state.money;$('planeName').textContent=planes[state.level].name;$('missionTitle').textContent=state.mission?`${state.mission.icon} ${state.mission.label}`:'Ready for adventure?';$('missionSub').textContent=state.mission?`Deliver to ${towns[state.mission.to].name} · ${state.mission.reward} coins`:'Land at an airstrip to find a job.'; }
function showTown(arrival=''){const t=towns[state.town];$('townName').textContent=t.name;$('townDesc').textContent=t.desc;$('arrival').textContent=arrival;const jobs=$('jobs');jobs.innerHTML='';if(state.mission){jobs.innerHTML=`<div class="job"><span class="job-type">ON BOARD</span><strong>${state.mission.icon} ${state.mission.label}</strong><small>Head to ${towns[state.mission.to].name}</small><span class="reward">🪙 ${state.mission.reward} on arrival</span></div>`}else{let options=towns.map((v,i)=>i).filter(i=>i!==state.town);options.forEach((to,i)=>{let passenger=i%2===0, distance=Math.hypot(t.x-towns[to].x,t.z-towns[to].z),reward=Math.round((45+distance/(7*WORLD_SCALE))/5)*5;let labels=passenger?['A very chatty tourist','A ukulele enthusiast']:['A box of mystery pies','Extremely fragile rubber ducks'];let job={to,reward,icon:passenger?'🧳':'📦',label:labels[Math.floor(i/2)%2]};let b=document.createElement('button');b.className='job';b.innerHTML=`<span class="job-type">${passenger?'PASSENGER':'PACKAGE'}</span><strong>${job.icon} ${job.label}</strong><small>To ${towns[to].name}</small><span class="reward">🪙 ${reward} coins</span>`;b.onclick=()=>{state.mission=job;refresh();showTown('All aboard! Your delivery is ready to go.')};jobs.appendChild(b)})}let next=planes[state.level+1];$('upgradeTitle').textContent=next?`Upgrade to ${next.name}`:'You own the Big Cheese!';$('upgradeDesc').textContent=next?next.desc:'You have reached peak aviation. Congratulations.';$('upgradeBtn').textContent=next?`🪙 ${next.price} COINS`:'MAX LEVEL';$('upgradeBtn').disabled=!next||state.money<next.price;$('upgradeBtn').onclick=()=>{if(!next||state.money<next.price)return;state.money-=next.price;state.level++;buildPlane(state.level);save();refresh();showTown('Shiny new plane acquired! The sky is impressed.')};$('overlay').classList.remove('hidden');$('welcome').classList.add('hidden');$('townPanel').classList.remove('hidden')}
function takeoff(){state.landed=false;state.y=19;state.z+=state.heading===Math.PI?0:0;$('overlay').classList.add('hidden');toast('Cleared for takeoff! W climbs, A and D turn.');}function action(){if(!started)return;if(state.landed){takeoff();return}let near=towns.map((t,i)=>({i,d:Math.hypot(state.x-t.airportX,state.z-t.airportZ)})).sort((a,b)=>a.d-b.d)[0];if(near.d<95&&state.y<55){state.landed=true;state.town=near.i;state.x=towns[near.i].airportX;state.z=towns[near.i].airportZ;state.y=16;let msg='';if(state.mission&&state.mission.to===near.i){state.money+=state.mission.reward;msg=`Delivery complete! You earned ${state.mission.reward} coins. Nice flying!`;state.mission=null;save()}refresh();showTown(msg)}else toast(near.d>=95?'Get closer to an airstrip before landing!':'Descend below 55 m before landing!')}
$('startBtn').onclick=()=>{started=true;showTown('Welcome, pilot! Pick a delivery or head out exploring.')};$('takeoffBtn').onclick=takeoff;$('closeTown').onclick=takeoff;$('actionBtn').onclick=action;$('helpBtn').onclick=()=>{ $('overlay').classList.remove('hidden');$('townPanel').classList.add('hidden');$('welcome').classList.remove('hidden');$('startBtn').textContent='BACK TO THE SKY ✦';$('startBtn').onclick=()=>{if(state.landed)showTown();else $('overlay').classList.add('hidden')}};
addEventListener('keydown',e=>{if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='Space'&&!e.repeat&&$('overlay').classList.contains('hidden'))action();keys[e.code]=true});addEventListener('keyup',e=>keys[e.code]=false);addEventListener('blur',()=>keys={});
const ctx=$('map').getContext('2d');function drawMap(){ctx.fillStyle='#a9dfe0';ctx.fillRect(0,0,220,160);const px=x=>110+x*95/WORLD_EDGE,pz=z=>80+z*65/WORLD_EDGE;for(let i=0;i<towns.length;i++){let t=towns[i];ctx.beginPath();for(let j=0;j<=48;j++){const [dx,dz]=shorePoint(t,j*Math.PI*2/48);if(j===0)ctx.moveTo(px(t.x+dx),pz(t.z+dz));else ctx.lineTo(px(t.x+dx),pz(t.z+dz))}ctx.closePath();ctx.fillStyle='#8fc786';ctx.fill();ctx.fillStyle='#365f5b';ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.fillText(t.name,px(t.townX),pz(t.townZ)+3);ctx.fillStyle='#627675';ctx.fillRect(px(t.airportX)-1,pz(t.airportZ)-3,2,6);if(state.mission?.to===i){ctx.fillStyle='#f6b62f';ctx.font='bold 18px sans-serif';ctx.fillText('★',px(t.x),pz(t.z)-10)}}ctx.save();ctx.translate(px(state.x),pz(state.z));ctx.rotate(-state.heading);ctx.fillStyle='#ed785c';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,5);ctx.lineTo(0,3);ctx.lineTo(-5,5);ctx.fill();ctx.restore()}
function animate(){requestAnimationFrame(animate);let dt=Math.min(clock.getDelta(),.05);time+=dt;if(started&&!state.landed&&$('overlay').classList.contains('hidden')){let turn=(keys.KeyA||keys.ArrowLeft?1:0)-(keys.KeyD||keys.ArrowRight?1:0);state.heading+=turn*dt*1.1;state.y+=((keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0))*dt*30;state.y=THREE.MathUtils.clamp(state.y,16,180);let velocity=180+state.level*30;state.x-=Math.sin(state.heading)*velocity*dt;state.z-=Math.cos(state.heading)*velocity*dt;state.x=THREE.MathUtils.clamp(state.x,-WORLD_EDGE,WORLD_EDGE);state.z=THREE.MathUtils.clamp(state.z,-WORLD_EDGE,WORLD_EDGE);plane.rotation.z=THREE.MathUtils.lerp(plane.rotation.z,turn*.3,.08)}else plane.rotation.z*=.9;plane.position.set(state.x,state.y+Math.sin(time*3)*.4,state.z);plane.rotation.y=state.heading;for(const prop of props)prop.rotation.z+=dt*25;const behind=new THREE.Vector3(Math.sin(state.heading)*(105+state.level*20),55+state.level*7,Math.cos(state.heading)*(105+state.level*20));const desired=plane.position.clone().add(behind);camera.position.lerp(desired,.035);camera.lookAt(state.x,state.y+2,state.z);sun.position.set(state.x-160,300,state.z+150);sun.target.position.set(state.x,0,state.z);sun.target.updateMatrixWorld();$('alt').textContent=Math.round(state.y);$('speed').textContent=state.landed?'0':Math.round(180+state.level*30);let nearest=towns.map(t=>({t,d:Math.hypot(state.x-t.x,state.z-t.z)})).sort((a,b)=>a.d-b.d)[0];$('location').textContent=nearest.d<nearest.t.r*.9?nearest.t.name:'The Big Lake';const airportDistance=Math.hypot(state.x-nearest.t.airportX,state.z-nearest.t.airportZ);$('locationSub').textContent=airportDistance<200?(state.landed?'Parked up and ready for business.':'Airstrip nearby. Descend and press SPACE to land.'):'A whole lot of water, a little bit of sky.';drawMap();renderer.render(scene,camera)}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});refresh();camera.position.set(100,90,120);animate();
