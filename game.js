import * as THREE from './three.module.js';
import { RUNWAY, aircraftPerformance, createFlight, runwayPosition, stepFlight } from './flight.js';
const $=id=>document.getElementById(id), canvas=$('world');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x87d9e2);scene.fog=new THREE.Fog(0xafe4e5,1900,6800);
const camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,1,9500);const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
scene.add(new THREE.HemisphereLight(0xfff5d9,0x429eaa,2.1));const sun=new THREE.DirectionalLight(0xffe5b4,2.3);sun.position.set(-160,300,150);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-250,right:250,top:250,bottom:-250,near:1,far:800});scene.add(sun);scene.add(sun.target);
const materials = new Map();
function mat(color, roughness = 1) {
  const key = `${color}:${roughness}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness }));
  return materials.get(key);
}
const colors = {
  water: mat(0x4ab9c5), grass: mat(0x82bf70), sand: mat(0xf3dc9b), dark: mat(0x315b56),
  white: mat(0xfff6df), red: mat(0xe87556), yellow: mat(0xffcd57), roof: mat(0x9b5946)
};
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const treeTrunk = new THREE.CylinderGeometry(2, 2.5, 13, 8);
const treeCrown = new THREE.ConeGeometry(10, 23, 7);
const batches = new Map();
const obstacles = [];
const islands = [];

function box(w, h, d, material, x = 0, y = 0, z = 0, parent = scene) {
  const mesh = new THREE.Mesh(unitBox, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.castShadow = h > 3;
  mesh.receiveShadow = true;
  if (parent === scene) batch(mesh);
  else parent.add(mesh);
  return mesh;
}

function batch(mesh) {
  const key = `${mesh.geometry.id}:${mesh.material.id}:${mesh.castShadow}`;
  if (!batches.has(key)) batches.set(key, []);
  batches.get(key).push(mesh);
}

function flushBatches() {
  for (const meshes of batches.values()) {
    const first = meshes[0];
    const instances = new THREE.InstancedMesh(first.geometry, first.material, meshes.length);
    instances.castShadow = first.castShadow;
    instances.receiveShadow = true;
    meshes.forEach((mesh, index) => {
      mesh.updateMatrix();
      instances.setMatrixAt(index, mesh.matrix);
    });
    instances.instanceMatrix.needsUpdate = true;
    scene.add(instances);
  }
  batches.clear();
}

function obstacle(x, z, halfX, halfZ, top, bottom = 8) {
  obstacles.push({ x, z, halfX, halfZ, top, bottom });
}

function solidBox(w, h, d, material, x, y, z) {
  obstacle(x, z, w / 2, d / 2, y + h / 2, y - h / 2);
  return box(w, h, d, material, x, y, z);
}
const water=new THREE.Mesh(new THREE.PlaneGeometry(33000,33000),colors.water);water.rotation.x=-Math.PI/2;water.receiveShadow=true;scene.add(water);
const towns=[{name:'Sunny Side',x:0,z:0,r:95,desc:'Your home island, with a cheerful town and a hangar for your growing fleet.',kind:'village'}, {name:'Fish Cove',x:-290,z:-240,r:88,desc:'A colourful fishing village where the boats are busy and the kettle is always on.',kind:'fish'}, {name:'Skyscraper City',x:310,z:-300,r:105,desc:'Big buildings, bigger dreams, and a suspicious number of pigeons.',kind:'city'}, {name:'Pinecone Point',x:-330,z:260,r:85,desc:'A sleepy forest town with excellent views and very opinionated squirrels.',kind:'forest'}, {name:'Marmalade Bay',x:300,z:250,r:90,desc:'A sunny seaside village famous for its jam and extremely relaxed locals.',kind:'village'}];
// A larger lake gives each island room for a town and a separate airport.
const WORLD_SCALE=14, WORLD_EDGE=9000;
const islandProfiles=[
  {size:3.1,stretchX:1.2,stretchZ:.86,phase:.4},
  {size:2.7,stretchX:.88,stretchZ:1.23,phase:2.1},
  {size:3.3,stretchX:1.16,stretchZ:1.02,phase:4.3},
  {size:2.6,stretchX:1.27,stretchZ:.88,phase:1.2},
  {size:2.9,stretchX:1.03,stretchZ:1.14,phase:3.3}
];
towns.forEach((town,i)=>{town.x*=WORLD_SCALE;town.z*=WORLD_SCALE;Object.assign(town,islandProfiles[i]);town.r*=town.size*3;town.airportX=town.x-360;town.airportZ=town.z;town.townX=town.x+300;town.townZ=town.z});
let seed=19;function rand(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}const houseColors=[0xf0a27d,0xf6d77b,0x7dc6bd,0xef7971,0xb4a4d2,0xf5e3b5];
function tree(x, z, size = 1) {
  const trunk = new THREE.Mesh(treeTrunk, mat(0x95684a));
  const crown = new THREE.Mesh(treeCrown, mat(rand() > .5 ? 0x4e9b68 : 0x65ad70));
  trunk.position.set(x, 11 + 6 * size, z);
  crown.position.set(x, 11 + 20 * size, z);
  for (const mesh of [trunk, crown]) {
    mesh.scale.setScalar(size);
    mesh.castShadow = true;
    batch(mesh);
  }
  obstacle(x, z, 5.5 * size, 5.5 * size, 11 + 31.5 * size);
}

function building(x, z, city = false) {
  const w = city ? 24 + rand() * 16 : 13 + rand() * 7;
  const h = city ? 55 + rand() * 100 : 9 + rand() * 12;
  const d = city ? 22 : 13;
  const color = mat(houseColors[Math.floor(rand() * houseColors.length)]);
  obstacle(x, z, w / 2 + 1, d / 2 + 1, 11 + h + (city ? 0 : 8));
  box(w, h, d, color, x, h / 2 + 11, z);
  if (!city) {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * .84, 8, 4), colors.roof);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(x, h + 14, z);
    roof.castShadow = true;
    scene.add(roof);
  } else {
    for (let y = 23; y < h + 6; y += 11) {
      for (let dx = -w / 2 + 4; dx < w / 2 - 2; dx += 7) {
        box(3, 5, .3, mat(0xc8eddf), x + dx, y, z + d / 2 + .2);
      }
    }
  }
  box(3, 4, .3, mat(0x477c80), x, 13, z + d / 2 + .2);
}

// A shared shoreline profile drives both the land meshes and the flight map.
function shoreRadius(t,a){return t.r*(1+.14*Math.sin(3*a+t.phase)+.09*Math.sin(5*a-t.phase*1.4)+.045*Math.cos(8*a+t.phase))}
function shorePoint(t,a,scale=1){let r=shoreRadius(t,a)*scale;return [Math.cos(a)*r*t.stretchX,Math.sin(a)*r*t.stretchZ]}
function islandLayer(t,scale,height,y,material){
  const shape=new THREE.Shape();
  for(let i=0;i<=64;i++){const [x,z]=shorePoint(t,i*Math.PI*2/64,scale);if(i===0)shape.moveTo(x,-z);else shape.lineTo(x,-z)}
  const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:1}),material);
  mesh.rotation.x=-Math.PI/2;mesh.position.set(t.x,y,t.z);mesh.receiveShadow=true;scene.add(mesh);
}
function addIsland(t) {
  islands.push(t);
  islandLayer(t, 1, 9, -1, colors.sand);
  islandLayer(t, .965, 4, 7, colors.grass);
}

function landSurface(t, x, z) {
  const dx = (x - t.x) / t.stretchX, dz = (z - t.z) / t.stretchZ;
  if (Math.abs(dx) > t.r * 1.28 || Math.abs(dz) > t.r * 1.28) return 0;
  const distance = Math.hypot(dx, dz);
  const shore = shoreRadius(t, Math.atan2(dz, dx));
  return distance <= shore * .965 ? 11 : distance <= shore ? 8 : 0;
}

function surfaceAt(x, z) {
  for (const t of towns) {
    const dx = x - t.airportX, dz = z - t.airportZ;
    if ((Math.abs(dx) <= RUNWAY.halfWidth && Math.abs(dz) <= RUNWAY.halfLength)
      || (dx >= 0 && dx <= 87 && Math.abs(dz - 112) <= 17)
      || (dx >= 27 && dx <= 95 && dz >= -4 && dz <= 126)) return RUNWAY.surface;
    if (Math.abs(dx) <= 89 && Math.abs(dz) <= 151) return 11.5;
  }
  let surface = 0;
  for (const island of islands) surface = Math.max(surface, landSurface(island, x, z));
  return surface;
}
for(const t of towns){
  addIsland(t);
  // Runway, apron and terminal form a recognizable airport district.
  const ax=t.airportX, az=t.airportZ;
  box(178, .5, 302, mat(0x9eac96), ax, 11.25, az);
  box(RUNWAY.halfWidth * 2, 1, RUNWAY.halfLength * 2, mat(0x657773), ax, 11.7, az);
  const taxiwayWidth = 87 - RUNWAY.halfWidth;
  box(taxiwayWidth, .7, 34, mat(0x899c98), ax + RUNWAY.halfWidth + taxiwayWidth / 2, 11.85, az + 112);
  box(68, .7, 130, mat(0x899c98), ax + 61, 11.85, az + 61);
  for (let z = -96; z <= 96; z += 16) box(2, .12, 8, colors.white, ax, 12.25, az + z);
  for (const z of [-125, 125]) {
    for (let x = -18; x <= 18; x += 6) box(3, .12, 9, colors.white, ax + x, 12.25, az + z);
  }
  for (let z = -124; z <= 124; z += 31) {
    for (const side of [-1, 1]) box(1.6, .35, 3.2, colors.yellow, ax + side * 24, 12.35, az + z);
  }
  box(40, .12, 1, colors.yellow, ax + 48, 12.25, az + 112);
  solidBox(35, 12, 22, colors.white, ax + 73, 18, az + 40);
  solidBox(39, 2, 26, colors.red, ax + 73, 25, az + 40);
  solidBox(10, 24, 10, colors.white, ax + 106, 24, az + 43);
  solidBox(14, 5, 14, mat(0x8fd7dc), ax + 106, 38, az + 43);
  if (t === towns[0]) {
    solidBox(82, 28, 55, mat(0xf1d8a2), ax + 118, 25, az - 69);
    solidBox(88, 5, 61, colors.red, ax + 118, 41, az - 69);
    box(56, 20, 1, mat(0x536e70), ax + 118, 22, az - 97);
    for (let x = -21; x <= 21; x += 14) box(1, 19, 1, colors.white, ax + 118 + x, 22, az - 98);
  }
  // Keep the approach clear on both ends. The road leaves from the apron side.
  const roadStart = ax + 55;
  box(t.townX - roadStart, .4, 14, mat(0xb7aa8e), (roadStart + t.townX) / 2, 11.4, az + 162);
  box(14, .4, 50, mat(0xb7aa8e), roadStart, 11.4, az + 137);
  box(14, .4, 365, mat(0xb7aa8e), t.townX, 11.4, t.z);
  box(365, .4, 12, mat(0xb7aa8e), t.townX, 11.45, t.z);
  for (let row = -4; row <= 4; row++) {
    for (let col = -4; col <= 4; col++) {
      if (row === 0 || col === 0 || rand() < .12) continue;
      const x = t.townX + col * 43 + (rand() - .5) * 7;
      const z = t.townZ + row * 43 + (rand() - .5) * 7;
      if (landSurface(t, x, z) < 11) continue;
      building(x, z, t.kind === 'city' && Math.abs(col) < 3 && Math.abs(row) < 3);
    }
  }
  for (let i = 0; i < 170; i++) {
    const a = rand() * Math.PI * 2, fraction = .18 + Math.sqrt(rand()) * .72;
    const [dx, dz] = shorePoint(t, a, fraction), x = t.x + dx, z = t.z + dz;
    if ((Math.abs(x - ax) < 67 && Math.abs(z - az) < 440)
      || (Math.abs(x - ax) < 178 && Math.abs(z - az) < 175)
      || (Math.abs(x - t.townX) < 201 && Math.abs(z - t.townZ) < 200)
      || (Math.abs(z - az - 162) < 22 && x > roadStart - 15 && x < t.townX)) continue;
    tree(x, z, .65 + rand() * .85);
  }
  if(t.kind==='fish'){
    const [shoreX]=shorePoint(t,Math.PI,.97),dockX=t.x+shoreX;
    box(45,2,8,mat(0xb28c65),dockX,5,t.z);
    for(let i=0;i<4;i++){
      const boat=box(7,3,15,mat(houseColors[i]),dockX-30-i*10,2,t.z+12+i*10);boat.rotation.y=.4;
    }
  }
  flushBatches();
}
// Scatter small irregular islets between the inhabited islands.
for(let i=0;i<35;i++){
  let x=(rand()-.5)*17400,z=(rand()-.5)*17400;
  if(towns.some(t=>Math.hypot(x-t.x,z-t.z)<t.r*1.5+180))continue;
  let t={x,z,r:30+rand()*65,stretchX:.8+rand()*.6,stretchZ:.8+rand()*.6,phase:rand()*6.28};
  addIsland(t);
  for(let j=0;j<3;j++){const [dx,dz]=shorePoint(t,rand()*6.28,rand()*.5);tree(x+dx,z+dz,.5+rand()*.35)}
}
flushBatches();
// Puffy clouds are intentionally chunky, just like the airline's safety manual.
for(let i=0;i<100;i++){let g=new THREE.Group();for(let j=0;j<4;j++){let puff=new THREE.Mesh(new THREE.SphereGeometry(10+rand()*12,8,6),mat(0xffffff));puff.position.set(j*13,rand()*7,rand()*7);g.add(puff)}g.position.set((rand()-.5)*17600,180+rand()*180,(rand()-.5)*17600);scene.add(g)}
const plane = new THREE.Group();
plane.rotation.order = 'YXZ';
plane.scale.setScalar(.48);
scene.add(plane);
let props = [];
const glass = mat(0x8fd7dc), navy = mat(0x315b72), teal = mat(0x43a99d), orange = mat(0xf3a94b);
const rubber = mat(0x293b41);
const planes = [
  { name: 'The Puddle Jumper', price: 0, reputation: 0, desc: 'Small, scrappy, and held together by optimism.', radius: 4, body: 9.5, color: colors.red, gear: 8 },
  { name: 'The Sky Hopper', price: 120, reputation: 2, desc: 'A colorful high-wing twin prop.', radius: 5, body: 14, color: teal, gear: 10 },
  { name: 'The Cloud Cruiser', price: 350, reputation: 6, desc: 'A sleek twin-tail commuter for longer hops.', radius: 6, body: 19.5, color: colors.white, gear: 12 },
  { name: 'The Big Cheese Airliner', price: 800, reputation: 12, desc: 'A four-engine jet with room for all the peanuts.', radius: 8, body: 30.5, color: colors.white, gear: 17 }
];
const catalog = {
  nose: { label: 'Nose shape', options: [
    { name: 'Factory round' }, { name: 'Bullet', price: 40, reputation: 1 },
    { name: 'Chisel', price: 90, reputation: 4 }
  ] },
  wings: { label: 'Wings', options: [
    { name: 'Factory wings' }, { name: 'Sport wings', price: 65, reputation: 2 },
    { name: 'Aero wings', price: 135, reputation: 5 }
  ] },
  engine: { label: 'Engine', options: [
    { name: 'Factory engine' }, { name: 'High-output', price: 75, reputation: 2 },
    { name: 'Supercharged', price: 160, reputation: 6 }
  ] }
};
const freshParts = () => ({
  equipped: { nose: 0, wings: 0, engine: 0 },
  owned: { nose: [0], wings: [0], engine: [0] }
});
const state = { money: 0, reputation: 0, level: 0, unlocked: 0, mission: null, parts: planes.map(freshParts) };

function loadSave() {
  try {
    const saved = JSON.parse(localStorage.getItem('wings-save'));
    if (!saved || !Number.isFinite(saved.money) || !planes[saved.level] || !Number.isInteger(saved.level)) return;
    state.money = Math.max(0, saved.money);
    state.reputation = Number.isInteger(saved.reputation) ? Math.max(0, saved.reputation) : 0;
    state.level = saved.level;
    state.unlocked = Number.isInteger(saved.unlocked) && planes[saved.unlocked]
      ? Math.max(saved.level, saved.unlocked) : saved.level;
    state.parts.forEach((parts, index) => {
      const stored = saved.parts?.[index];
      for (const [type, category] of Object.entries(catalog)) {
        if (!Array.isArray(stored?.owned?.[type])) continue;
        parts.owned[type] = [0, ...new Set(stored.owned[type].filter(id => Number.isInteger(id) && id > 0 && id < category.options.length))];
        if (parts.owned[type].includes(stored.equipped?.[type])) parts.equipped[type] = stored.equipped[type];
      }
    });
  } catch {
    // Storage may be unavailable or contain an invalid save.
  }
}

function save() {
  try {
    const { money, reputation, level, unlocked, parts } = state;
    localStorage.setItem('wings-save', JSON.stringify({ money, reputation, level, unlocked, parts }));
  } catch {
    toast('Progress could not be saved in this browser.');
  }
}

function fuselage(aircraft, shape) {
  const { radius, body, color } = aircraft;
  const length = radius * (shape === 1 ? 1.75 : shape === 2 ? 1.32 : 1);
  const bodyProfile = [[radius, -body], [radius, body * .68], [radius * .85, body],
    [radius * .32, body + radius * .8], [0, body + radius]];
  const noses = [
    [[0, 0], [.45, .12], [.78, .36], [.95, .68], [1, 1]],
    [[0, 0], [.27, .15], [.67, .49], [.92, .8], [1, 1]],
    [[0, 0], [.44, 0], [.6, .23], [1, 1]]
  ];
  const noseProfile = noses[shape].map(([r, t]) => [r * radius, -body - length * (1 - t)]);
  for (const [profile, material, segments] of [
    [bodyProfile, color, 16],
    [noseProfile, [color, orange, navy][shape], shape === 2 ? 6 : 16]
  ]) {
    const points = profile.map(([r, z]) => new THREE.Vector2(r, z));
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(points, segments), material);
    mesh.rotation.x = Math.PI / 2;
    mesh.castShadow = true;
    plane.add(mesh);
  }
  return -body - length;
}

function spinningProp(x, y, z, size) {
  const prop = new THREE.Group();
  prop.position.set(x, y, z);
  box(1, size * 2, 1, colors.dark, 0, 0, 0, prop);
  box(size * 2, 1, 1, colors.dark, 0, 0, 0, prop);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8), colors.yellow);
  prop.add(hub);
  plane.add(prop);
  props.push(prop);
}

function wings(span, chord, z, material, sweep = 0) {
  const tier = state.parts[state.level].equipped.wings;
  span *= 1 + .07 * tier;
  for (const side of [-1, 1]) {
    const panel = new THREE.Group();
    panel.position.set(side * span / 4, 0, z);
    panel.rotation.y = side * (sweep + .13 * tier);
    plane.add(panel);
    box(span / 2, 1.9, chord, material, 0, 0, 0, panel);
    if (tier) box(2.5, tier * 1.6, chord * .67, tier === 1 ? orange : teal, side * (span / 4 - 1), .9, 0, panel);
    box(1.1, 1.05, 1.6, side < 0 ? colors.red : teal, side * (span / 4 - .25), .7, -chord / 2, panel);
  }
}

function tail(span, z, material) {
  box(span, 1.5, 6, material, 0, 3, z, plane);
  box(2, 12, 8, material, 0, 8, z, plane);
}

function windows(length, zStart, radius) {
  for (let z = zStart; z < zStart + length; z += 6) {
    for (const side of [-1, 1]) box(.65, 2.5, 3, glass, side * radius * .92, radius * .35, z, plane);
  }
}

function engine(x, y, z, width, length, material, tier, propSize) {
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(width, width, length + tier * 2, 12), material);
  cowl.rotation.x = Math.PI / 2;
  cowl.position.set(x, y, z);
  cowl.castShadow = true;
  plane.add(cowl);
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(width * 1.02, width * 1.02, 1.4, 12),
    tier ? [null, orange, teal][tier] : navy);
  lip.rotation.x = Math.PI / 2;
  const front = z - (length + tier * 2) / 2;
  lip.position.set(x, y, front);
  plane.add(lip);
  if (propSize) spinningProp(x, y, front - 1, propSize + tier * .5);
}

function landingGear(aircraft, clearance) {
  const wheel = new THREE.CylinderGeometry(1.9, 1.9, 1.7, 12);
  const y = 1.9 - clearance / plane.scale.y;
  for (const [x, z] of [[-aircraft.gear, 1.5], [aircraft.gear, 1.5], [0, -aircraft.body * .63]]) {
    box(1, -y, 1.2, navy, x, y / 2, z, plane);
    const tire = new THREE.Mesh(wheel, rubber);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(x, y, z);
    tire.castShadow = true;
    plane.add(tire);
  }
}

function buildPlane() {
  plane.traverse(mesh => {
    if (mesh.isMesh && mesh.geometry !== unitBox) mesh.geometry.dispose();
  });
  plane.clear();
  props = [];
  const level = state.level;
  const aircraft = planes[level];
  const parts = state.parts[level].equipped;
  const nose = fuselage(aircraft, parts.nose);
  if (level === 0) {
    wings(38, 8, 0, colors.yellow);
    tail(16, 12, colors.red);
    box(6, 3, 7, glass, 0, 3, -1, plane);
    if (parts.engine) engine(0, 0, nose + .5, 2.25, 2, aircraft.color, parts.engine, 8);
    else spinningProp(0, 0, nose - .7, 8);
  } else if (level === 1) {
    wings(54, 10, -1, colors.white);
    tail(22, 18, orange);
    box(7, 4, 8, glass, 0, 4, -9, plane);
    windows(22, -4, 5);
    for (const x of [-15, 15]) engine(x, -1, -5, 3, 13, orange, parts.engine, 7);
  } else if (level === 2) {
    wings(62, 13, 0, navy, .2);
    tail(25, 24, navy);
    for (const x of [-9, 9]) box(2, 8, 5, teal, x, 7, 24, plane);
    box(8, 4, 8, glass, 0, 5, -18, plane);
    windows(33, -12, 6);
    for (const x of [-17, 17]) engine(x, -2, -5, 3.5, 16, teal, parts.engine, 8);
    box(11, 1, 35, orange, 0, 0, 0, plane);
  } else {
    wings(86, 19, 1, colors.white, .33);
    tail(35, 36, orange);
    box(3, 18, 12, orange, 0, 11, 35, plane);
    box(12, 4, 7, glass, 0, 7, -28, plane);
    windows(50, -24, 8);
    for (const x of [-27, -15, 15, 27]) engine(x, -4, 0, 4, 15, navy, parts.engine);
    box(15, 1, 58, orange, 0, -1, 0, plane);
  }
  landingGear(aircraft, performance.clearance);
  updatePreview();
}

loadSave();
let performance = aircraftPerformance(state.level, state.parts[state.level].equipped);
const flight = createFlight(towns[0], 0, performance);
const world = { towns, obstacles, surfaceAt, edge: WORLD_EDGE };
let started = false;
let keys = {};
let tab = 'jobs';
let wideCamera = false;
let arrivalNotice = '';
let preview;
const clock = new THREE.Clock();

function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $('toast').classList.remove('show'), 3000);
}

const kmh = speed => Math.round(speed * 3.6);
const menuOpen = () => !$('overlay').classList.contains('hidden');
const home = () => flight.airport === 0;
const canAfford = item => state.money >= item.price && state.reputation >= item.reputation;
const priceLabel = item => `${item.price} coins · ${item.reputation} rep`;
const rewardLabel = job => `${job.reward} coins · +${job.reputation} rep`;

function refresh() {
  $('money').textContent = state.money;
  $('reputation').textContent = state.reputation;
  $('airportWallet').textContent = `${state.money} coins · ${state.reputation} reputation`;
  $('planeName').textContent = planes[state.level].name;
  $('missionTitle').textContent = state.mission ? `${state.mission.icon} ${state.mission.label}` : 'Ready for adventure?';
  $('missionSub').textContent = state.mission
    ? `Deliver to ${towns[state.mission.to].name} · ${rewardLabel(state.mission)}`
    : 'Visit an airport job board to find work.';
}

function jobBoard() {
  const jobs = $('jobs');
  jobs.replaceChildren();
  if (state.mission) {
    const job = state.mission;
    const card = document.createElement('div');
    card.className = 'job';
    card.innerHTML = `<span class="job-type">ON BOARD</span><strong>${job.icon} ${job.label}</strong><small>Head to ${towns[job.to].name}</small><span class="reward">${rewardLabel(job)} on arrival</span>`;
    jobs.append(card);
    return;
  }
  const from = towns[flight.airport];
  let index = 0;
  towns.forEach((town, to) => {
    if (town === from) return;
    const passenger = index % 2 === 0;
    const labels = passenger ? ['A very chatty tourist', 'A ukulele enthusiast']
      : ['A box of mystery pies', 'Extremely fragile rubber ducks'];
    const distance = Math.hypot(from.airportX - town.airportX, from.airportZ - town.airportZ);
    const job = {
      to, reward: Math.round((45 + distance / (7 * WORLD_SCALE)) / 5) * 5,
      reputation: distance > 6500 ? 2 : 1, icon: passenger ? '🧳' : '📦',
      label: labels[Math.floor(index / 2)]
    };
    index++;
    const button = document.createElement('button');
    button.className = 'job';
    button.innerHTML = `<span class="job-type">${passenger ? 'PASSENGER' : 'PACKAGE'}</span><strong>${job.icon} ${job.label}</strong><small>To ${town.name}</small><span class="reward">${rewardLabel(job)}</span>`;
    button.onclick = () => {
      state.mission = job;
      refresh();
      jobBoard();
      $('arrival').textContent = 'All aboard! Your delivery is ready to go.';
    };
    jobs.append(button);
  });
}

function equipPlane(level) {
  state.level = level;
  performance = aircraftPerformance(level, state.parts[level].equipped);
  flight.y = surfaceAt(flight.x, flight.z) + performance.clearance;
  buildPlane();
  refresh();
  const next = planes[state.unlocked + 1];
  $('upgradeBtn').disabled = !next || !canAfford(next);
  save();
}

function updatePreview() {
  if (!preview) return;
  preview.model?.removeFromParent();
  preview.model = plane.clone();
  preview.model.position.set(0, 0, 0);
  preview.model.rotation.set(0, 0, 0);
  preview.scene.add(preview.model);
  const distance = 22 + state.level * 11;
  preview.camera.position.set(distance, distance * .55, -distance * .87);
  preview.camera.lookAt(0, 0, 0);
}

function preparePreview() {
  if (preview) return;
  const canvas = $('aircraftPreview');
  const previewRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  previewRenderer.setSize(260, 130, false);
  const previewScene = new THREE.Scene();
  previewScene.add(new THREE.HemisphereLight(0xfff5df, 0x789a8f, 2.8));
  const light = new THREE.DirectionalLight(0xffebc8, 2.6);
  light.position.set(20, 35, -20);
  previewScene.add(light);
  preview = { renderer: previewRenderer, scene: previewScene, camera: new THREE.PerspectiveCamera(38, 2, .1, 150) };
  updatePreview();
}

function renderWorkshop() {
  preparePreview();
  const fleet = $('fleet');
  fleet.replaceChildren();
  planes.slice(0, state.unlocked + 1).forEach((aircraft, index) => {
    const button = document.createElement('button');
    button.className = 'fleet-plane' + (index === state.level ? ' selected' : '');
    button.textContent = aircraft.name;
    button.disabled = index === state.level;
    button.onclick = () => {
      equipPlane(index);
      renderWorkshop();
    };
    fleet.append(button);
  });
  $('workshopPlane').textContent = planes[state.level].name;
  $('workshopStats').textContent = `${kmh(performance.maxSpeed)} km/h top speed · ${Math.round(performance.turnRate * 180 / Math.PI)}°/s turn rate`;
  const container = $('parts');
  container.replaceChildren();
  const parts = state.parts[state.level];
  for (const [type, category] of Object.entries(catalog)) {
    const group = document.createElement('fieldset');
    const heading = document.createElement('legend');
    heading.textContent = category.label;
    group.append(heading);
    category.options.forEach((option, index) => {
      const selected = parts.equipped[type] === index;
      const owned = parts.owned[type].includes(index);
      const button = document.createElement('button');
      button.className = 'part' + (selected ? ' selected' : '');
      button.disabled = selected || (!owned && !canAfford(option));
      const effect = type === 'engine' && index ? `+${kmh(index * (16 + state.level * 3))} km/h`
        : type === 'wings' && index ? `+${Math.round(index * .16 * 180 / Math.PI)}°/s turn` : '';
      button.innerHTML = `<strong>${option.name}</strong>${effect ? `<small>${effect}</small>` : ''}<small>${selected ? 'Equipped' : owned ? 'Equip' : priceLabel(option)}</small>`;
      button.onclick = () => {
        if (!owned) {
          if (!canAfford(option)) return;
          state.money -= option.price;
          parts.owned[type].push(index);
        }
        parts.equipped[type] = index;
        equipPlane(state.level);
        const position = $('townPanel').scrollTop;
        renderWorkshop();
        $('townPanel').scrollTop = position;
      };
      group.append(button);
    });
    container.append(group);
  }
  preview.renderer.render(preview.scene, preview.camera);
}

function showTab(next) {
  tab = next;
  $('jobsPanel').classList.toggle('hidden', tab !== 'jobs');
  $('fleetSection').classList.toggle('hidden', tab !== 'workshop');
  $('jobsTab').setAttribute('aria-pressed', tab === 'jobs');
  $('workshopTab').setAttribute('aria-pressed', tab === 'workshop');
  if (tab === 'workshop') renderWorkshop();
}

function showTown(arrival = '') {
  const town = towns[flight.airport];
  flight.speed = flight.vx = flight.vz = flight.throttle = 0;
  flight.turn = 0;
  $('townName').textContent = town.name;
  $('townDesc').textContent = town.desc;
  $('arrival').textContent = arrival;
  $('toast').classList.remove('show');
  $('townTabs').classList.toggle('hidden', !home());
  $('overlay').classList.remove('hidden');
  $('welcome').classList.add('hidden');
  $('townPanel').classList.remove('hidden');
  jobBoard();
  showTab('jobs');
  const next = planes[state.unlocked + 1];
  $('aircraftPurchase').classList.toggle('hidden', !next);
  if (next) {
    $('upgradeTitle').textContent = next.name;
    $('upgradeDesc').textContent = next.desc;
    $('upgradeBtn').textContent = priceLabel(next);
    $('upgradeBtn').disabled = !canAfford(next);
    $('upgradeBtn').onclick = () => {
      if (!canAfford(next)) return;
      state.money -= next.price;
      state.unlocked++;
      equipPlane(state.unlocked);
      showTown(`${next.name} is ready to fly.`);
      if (home()) showTab('workshop');
    };
  }
  $('townPanel').scrollTop = 0;
}

function resume() {
  keys = {};
  $('overlay').classList.add('hidden');
}

function useAirport() {
  if (!started || menuOpen()) return;
  if (!flight.grounded) {
    toast('To land, line up with the runway, reduce throttle and descend.');
    return;
  }
  if (flight.speed > 2) {
    toast('Hold S to brake before opening the airport.');
    return;
  }
  const airport = towns[flight.airport];
  if (Math.hypot(flight.x - airport.airportX, flight.z - airport.airportZ) > 190) {
    toast('Taxi back to the runway or apron to open the airport.');
    return;
  }
  showTown(arrivalNotice);
  arrivalNotice = '';
}

function handleFlightEvent(event) {
  if (event === 'bounce') toast('Bump! Give the controls a moment to settle.');
  if (event === 'takeoff') toast('Airborne! Adjust throttle for the climb.');
  if (event !== 'landing') return;
  const job = state.mission;
  if (job?.to === flight.airport) {
    state.money += job.reward;
    state.reputation += job.reputation;
    state.mission = null;
    refresh();
    save();
    arrivalNotice = `Delivery complete · ${rewardLabel(job)} earned`;
    toast(arrivalNotice);
  } else {
    arrivalNotice = '';
    toast(`Touchdown at ${towns[flight.airport].name}. Taxi or stop and press Space for the job board.`);
  }
}

$('startBtn').onclick = () => {
  if (started) resume();
  else {
    started = true;
    showTown('Welcome, pilot! Pick a delivery or head out exploring.');
  }
};
$('taxiBtn').onclick = resume;
$('closeTown').onclick = resume;
$('actionBtn').onclick = useAirport;
$('jobsTab').onclick = () => showTab('jobs');
$('workshopTab').onclick = () => showTab('workshop');
$('helpBtn').onclick = () => {
  $('overlay').classList.remove('hidden');
  $('townPanel').classList.add('hidden');
  $('welcome').classList.remove('hidden');
  if (started) $('startBtn').textContent = 'RESUME ✦';
};

const flightKeys = new Set([
  'Space', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyC', 'ArrowUp', 'ArrowDown',
  'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight',
  'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'
]);
addEventListener('keydown', event => {
  if (menuOpen() || !flightKeys.has(event.code) || event.metaKey || event.altKey) return;
  event.preventDefault();
  if (!event.repeat && event.code === 'Space') useAirport();
  if (!event.repeat && event.code === 'KeyC') {
    wideCamera = !wideCamera;
    toast(wideCamera ? 'Wide chase camera' : 'Close chase camera');
  }
  keys[event.code] = true;
});
addEventListener('keyup', event => { keys[event.code] = false; });
addEventListener('blur', () => { keys = {}; });

const mapContext = $('map').getContext('2d');
const mapBackground = document.createElement('canvas');
mapBackground.width = 220;
mapBackground.height = 160;
const mapX = x => 110 + x * 101 / WORLD_EDGE;
const mapZ = z => 80 + z * 71 / WORLD_EDGE;

function drawMapBackground() {
  const ctx = mapBackground.getContext('2d');
  ctx.fillStyle = '#a9dfe0';
  ctx.fillRect(0, 0, 220, 160);
  for (const island of islands) {
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const [dx, dz] = shorePoint(island, i * Math.PI * 2 / 48);
      ctx.lineTo(mapX(island.x + dx), mapZ(island.z + dz));
    }
    ctx.closePath();
    ctx.fillStyle = '#8fc786';
    ctx.fill();
  }
  for (const t of towns) {
    const x = mapX(t.airportX), z = mapZ(t.airportZ);
    ctx.fillStyle = '#365f5b';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    const labelMargin = ctx.measureText(t.name).width / 2 + 3;
    ctx.fillText(t.name, THREE.MathUtils.clamp(x, labelMargin, mapBackground.width - labelMargin), z + 12);
    ctx.fillStyle = '#627675';
    ctx.fillRect(x - 1, z - 3, 2, 6);
  }
}

function drawMap() {
  const ctx = mapContext;
  ctx.drawImage(mapBackground, 0, 0);
  if (state.mission) {
    const target = towns[state.mission.to];
    ctx.beginPath();
    ctx.setLineDash([2, 3]);
    ctx.moveTo(mapX(flight.x), mapZ(flight.z));
    ctx.lineTo(mapX(target.airportX), mapZ(target.airportZ));
    ctx.strokeStyle = '#80672b';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#b17510';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', mapX(target.airportX), mapZ(target.airportZ) - 5);
  }
  ctx.save();
  ctx.translate(mapX(flight.x), mapZ(flight.z));
  ctx.rotate(-flight.heading);
  ctx.fillStyle = '#d4543a';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4, 5);
  ctx.lineTo(0, 3);
  ctx.lineTo(-4, 5);
  ctx.fill();
  ctx.restore();
}

const desiredCamera = new THREE.Vector3();
const aim = new THREE.Vector3();
const anchor = new THREE.Vector3();
const targetPoint = new THREE.Vector3();
let cameraHeading = flight.heading;

function moveCamera(dt) {
  const angle = flight.heading - cameraHeading;
  cameraHeading += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-4.3 * dt));
  anchor.lerp(plane.position, 1 - Math.exp(-9 * dt));
  const speed = Math.hypot(flight.vx, flight.vz);
  const distance = 30 + state.level * 8 + speed * .18 + (wideCamera ? 32 : 0);
  const height = (flight.grounded ? 18 : 12) + state.level * 4 + speed * .07 + (wideCamera ? 16 : 0);
  desiredCamera.set(
    anchor.x + Math.sin(cameraHeading) * distance,
    anchor.y + height,
    anchor.z + Math.cos(cameraHeading) * distance
  );
  desiredCamera.y = Math.max(desiredCamera.y, surfaceAt(desiredCamera.x, desiredCamera.z) + 9);
  camera.position.lerp(desiredCamera, 1 - Math.exp(-7 * dt));
  const lookAhead = (flight.grounded ? 9 : 12) + speed * .09;
  aim.set(anchor.x - Math.sin(cameraHeading) * lookAhead, anchor.y + 2,
    anchor.z - Math.cos(cameraHeading) * lookAhead);
  camera.lookAt(aim);
  const fov = 52 + Math.min(10, speed * .06) + (wideCamera ? 8 : 0);
  camera.fov = THREE.MathUtils.lerp(camera.fov, fov, 1 - Math.exp(-2.5 * dt));
  camera.updateProjectionMatrix();
}

function drawDestination() {
  const marker = $('destination');
  if (!state.mission || flight.grounded || menuOpen()) {
    marker.hidden = true;
    return;
  }
  const t = towns[state.mission.to];
  targetPoint.set(t.airportX, 44, t.airportZ);
  const distance = Math.hypot(targetPoint.x - flight.x, targetPoint.z - flight.z);
  targetPoint.project(camera);
  marker.hidden = targetPoint.z >= 1 || Math.abs(targetPoint.x) > .89 || Math.abs(targetPoint.y) > .7;
  if (marker.hidden) return;
  marker.style.left = `${(targetPoint.x + 1) * 50}%`;
  marker.style.top = `${(1 - targetPoint.y) * 50}%`;
  marker.textContent = `★ ${t.name} · ${(distance / 1000).toFixed(1)} km`;
}

function updateHud() {
  const speed = Math.hypot(flight.vx, flight.vz);
  $('alt').textContent = Math.max(0, Math.round(flight.y - performance.clearance));
  $('speed').textContent = kmh(speed);
  $('speedLabel').textContent = flight.grounded ? 'GROUND SPEED' : 'AIRSPEED';
  $('throttle').textContent = Math.round(flight.throttle * 100);
  $('actionBtn').textContent = flight.grounded ? 'AIRPORT' : 'LANDING HELP';
  const nearest = towns.reduce((best, town) =>
    Math.hypot(town.airportX - flight.x, town.airportZ - flight.z) <
    Math.hypot(best.airportX - flight.x, best.airportZ - flight.z) ? town : best
  );
  const distance = Math.hypot(nearest.airportX - flight.x, nearest.airportZ - flight.z);
  const runway = runwayPosition(nearest, flight.x, flight.z, flight.heading);
  const onIsland = towns.find(town => landSurface(town, flight.x, flight.z) > 0);
  $('location').textContent = onIsland?.name || 'The Big Lake';
  if (flight.grounded) {
    $('locationSub').textContent = flight.rolling ? 'Takeoff roll · Keep holding W.'
      : runway.onRunway && runway.aligned && runway.remaining > 72
        ? 'Runway aligned · Raise throttle and hold W.'
        : 'Taxi to a striped runway end · A/D steer, S brakes.';
  } else if (distance < 650) {
    $('locationSub').textContent = `Runway north–south · Touch down below ${kmh(performance.liftSpeed * 1.37)} km/h.`;
  } else {
    $('locationSub').textContent = 'A whole lot of water, a little bit of sky.';
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .05);
  const active = started && !menuOpen();
  if (active) {
    const input = {
      throttle: Number(!!(keys.ShiftLeft || keys.ShiftRight || keys.Equal || keys.NumpadAdd))
        - Number(!!(keys.ControlLeft || keys.ControlRight || keys.Minus || keys.NumpadSubtract)),
      pitch: Number(!!(keys.KeyW || keys.ArrowUp)) - Number(!!(keys.KeyS || keys.ArrowDown)),
      turn: Number(!!(keys.KeyA || keys.ArrowLeft)) - Number(!!(keys.KeyD || keys.ArrowRight))
    };
    const step = dt / Math.max(1, Math.ceil(dt / .0167));
    for (let elapsed = 0; step > 0 && elapsed < dt - .000001; elapsed += step) {
      handleFlightEvent(stepFlight(flight, input, performance, world, step));
    }
  }
  plane.position.set(flight.x, flight.y, flight.z);
  plane.rotation.set(flight.pitch, flight.heading, flight.bank);
  for (const prop of props) prop.rotation.z += dt * (3 + flight.throttle * 37);
  moveCamera(dt);
  sun.position.set(flight.x - 160, 300, flight.z + 150);
  sun.target.position.set(flight.x, 0, flight.z);
  sun.target.updateMatrixWorld();
  updateHud();
  drawMap();
  renderer.render(scene, camera);
  drawDestination();
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

buildPlane();
refresh();
drawMapBackground();
anchor.set(flight.x, flight.y, flight.z);
camera.position.set(flight.x + 39, flight.y + 20, flight.z);
animate();
