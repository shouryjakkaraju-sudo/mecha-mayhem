// ============================================================
// MECHA MAYHEM — 3D mech action game
// ============================================================
import * as THREE from 'three';

// ---------- Renderer / scene / camera ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x0a0a1a);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0a0a1a, 60, 320);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 8, 16);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Lights ----------
scene.add(new THREE.HemisphereLight(0x88aaff, 0x221122, 0.6));
const sun = new THREE.DirectionalLight(0xffeebb, 1.2);
sun.position.set(40, 80, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -80; sun.shadow.camera.right = 80;
sun.shadow.camera.top = 80;   sun.shadow.camera.bottom = -80;
scene.add(sun);

// ---------- Ground ----------
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(600, 600, 40, 40),
  new THREE.MeshStandardMaterial({ color: 0x222a3a, roughness: 0.9, metalness: 0.2 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(600, 60, 0x00ffe7, 0x113344);
grid.material.transparent = true; grid.material.opacity = 0.25;
scene.add(grid);

// ---------- Cover ----------
const coverObjects = [];
const crateMat = new THREE.MeshStandardMaterial({ color: 0x884422, roughness: 0.6 });
const rockMat  = new THREE.MeshStandardMaterial({ color: 0x556677, roughness: 1.0 });
for (let i = 0; i < 80; i++) {
  const x = (Math.random() - 0.5) * 300;
  const z = (Math.random() - 0.5) * 300;
  if (Math.abs(x) < 10 && Math.abs(z) < 10) continue;
  const isCrate = Math.random() < 0.5;
  const g = isCrate
    ? new THREE.BoxGeometry(2, 2, 2)
    : new THREE.DodecahedronGeometry(1 + Math.random() * 1.5);
  const m = new THREE.Mesh(g, isCrate ? crateMat : rockMat);
  m.position.set(x, isCrate ? 1 : 0.5, z);
  m.castShadow = true; m.receiveShadow = true;
  m.userData.hp = 25;
  scene.add(m);
  coverObjects.push(m);
}

// ---------- Mech builder ----------
function buildMech(color = 0x224466) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, metalness: 0.8, roughness: 0.3 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x00ffe7, metalness: 0.6, roughness: 0.3, emissive: 0x00ffe7, emissiveIntensity: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111122, metalness: 0.9, roughness: 0.4 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 2.4, 1.6), bodyMat);
  body.castShadow = true;
  g.add(body);
  const cock = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.4), accentMat);
  cock.position.set(0, 0.8, 0.6);
  g.add(cock);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 0.9), bodyMat);
  head.position.y = 1.7;
  head.castShadow = true;
  g.add(head);
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.05), new THREE.MeshBasicMaterial({ color: 0xff0044 }));
  eye.position.set(0, 1.7, 0.46);
  g.add(eye);

  for (const s of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.7), bodyMat);
    shoulder.position.set(s * 1.4, 0.6, 0);
    g.add(shoulder);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), darkMat);
    arm.position.set(s * 1.4, -0.4, 0);
    g.add(arm);
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 1.2), darkMat);
    gun.position.set(s * 1.4, -0.4, 0.7);
    g.add(gun);
    if (s > 0) g.userData.gun_r = gun; else g.userData.gun_l = gun;
  }
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.6, 0.7), bodyMat);
    leg.position.set(s * 0.6, -2.0, 0);
    leg.castShadow = true;
    g.add(leg);
    if (s > 0) g.userData.leg_r = leg; else g.userData.leg_l = leg;
  }
  const thr = new THREE.Mesh(
    new THREE.ConeGeometry(0.5, 0.6, 8),
    new THREE.MeshBasicMaterial({ color: 0x00ddff, transparent: true, opacity: 0.8 })
  );
  thr.position.set(0, -2.9, 0);
  thr.rotation.x = Math.PI;
  g.add(thr);
  g.userData.thruster = thr;
  return g;
}

// ---------- Player ----------
const player = {
  group: null,
  hp: 100, maxHp: 100,
  energy: 100, maxEnergy: 100,
  boost: 100, maxBoost: 100,
  vel: new THREE.Vector3(),
  yVel: 0,
  onGround: true,
  weapons: ['BLASTER', 'SHOTGUN', 'RAILGUN', 'PLASMA'],
  weaponIdx: 0,
  cooldowns: { missile: 0, shock: 0, slow: 0, heal: 0 },
  charges:  { missile: Infinity, shock: 3, slow: 2, heal: 1 },
  invuln: 0,
  kills: 0,
  fireCooldown: 0,
  altCooldown: 0,
  reloading: 0,
};

const mech = buildMech(0x2244aa);
player.group = mech;
mech.position.set(0, 3, 0);
scene.add(mech);

// ---------- Bullets / enemies / particles ----------
const bullets = [];
const enemies = [];
const pickups = [];
const particles = [];

function spawnBullet(origin, dir, opts = {}) {
  const color = opts.color ?? 0x00ffe7;
  const speed = opts.speed ?? 80;
  const life  = opts.life  ?? 1.2;
  const dmg   = opts.dmg   ?? 12;
  const size  = opts.size  ?? 0.18;
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(size, 8, 8),
    new THREE.MeshBasicMaterial({ color })
  );
  m.position.copy(origin);
  scene.add(m);
  bullets.push({
    mesh: m,
    vel: dir.clone().multiplyScalar(speed),
    life,
    dmg,
    pierce: !!opts.pierce,
    explosive: !!opts.explosive,
  });
}

function spawnExplosion(pos, color = 0xffaa00, count = 20, scale = 1) {
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.2 * scale, 6, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
    );
    m.position.copy(pos);
    scene.add(m);
    const v = new THREE.Vector3(
      (Math.random() - 0.5),
      Math.random() * 0.8 + 0.2,
      (Math.random() - 0.5)
    ).normalize().multiplyScalar(8 + Math.random() * 12);
    particles.push({ mesh: m, vel: v, life: 0.8 + Math.random() * 0.6, max: 1 });
  }
  const flash = new THREE.PointLight(color, 4, 25);
  flash.position.copy(pos);
  scene.add(flash);
  setTimeout(() => scene.remove(flash), 120);
}

function spawnEnemy(kind = 'grunt') {
  const angle = Math.random() * Math.PI * 2;
  const dist = 40 + Math.random() * 30;
  const x = mech.position.x + Math.cos(angle) * dist;
  const z = mech.position.z + Math.sin(angle) * dist;
  const isBoss = kind === 'boss';
  const group = buildMech(isBoss ? 0xaa2222 : 0x882244);
  group.position.set(x, 3, z);
  group.scale.setScalar(isBoss ? 2.2 : 0.85 + Math.random() * 0.2);
  scene.add(group);
  const e = {
    group,
    kind,
    hp: isBoss ? 800 : 40 + Math.random() * 20,
    maxHp: isBoss ? 800 : 60,
    speed: isBoss ? 6 : 5 + Math.random() * 3,
    dmg: isBoss ? 25 : 8,
    fireCooldown: 1 + Math.random() * 2,
    color: isBoss ? 0xff3344 : 0xaa2244,
    isBoss,
    dead: false,
    stun: 0,
  };
  enemies.push(e);
  if (isBoss) {
    bossActive = e;
    document.getElementById('bossBar').style.display = 'block';
    document.getElementById('bossName').textContent = '⚠ APEX WARFRAME ⚠';
    showMessage('⚠ BOSS APPROACHES ⚠');
  }
}

function spawnPickup(pos) {
  const kinds = [
    { color: 0x00ff66, type: 'health' },
    { color: 0x00aaff, type: 'energy' },
    { color: 0xffff00, type: 'boost' },
    { color: 0xff00ff, type: 'shock' },
    { color: 0xff8800, type: 'heal' },
  ];
  const k = kinds[Math.floor(Math.random() * kinds.length)];
  const m = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.6, 0),
    new THREE.MeshStandardMaterial({ color: k.color, emissive: k.color, emissiveIntensity: 0.6, metalness: 0.6 })
  );
  m.position.copy(pos);
  m.position.y = 1;
  scene.add(m);
  pickups.push({ mesh: m, type: k.type, life: 12 });
}

// ---------- Abilities ----------
let timeSlow = 0;
let healDrone = null;
let bossActive = null;
let bossSpawnTimer = 25;
let enemySpawnTimer = 1.5;

function useAbility(name) {
  if (player.cooldowns[name] > 0) return;
  if (name !== 'missile' && player.charges[name] <= 0) return;
  if (name === 'missile') {
    player.cooldowns.missile = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      spawnBullet(mech.position.clone().add(new THREE.Vector3(0, 1, 0)), dir, {
        color: 0xff8800, speed: 40, life: 2.5, dmg: 18, size: 0.3,
      });
    }
    spawnExplosion(mech.position.clone().add(new THREE.Vector3(0, 1, 0)), 0xffaa00, 30, 1.5);
    showMessage('MISSILE BARRAGE');
  }
  if (name === 'shock') {
    player.charges.shock--;
    player.cooldowns.shock = 8;
    spawnExplosion(mech.position.clone(), 0x00ffff, 40, 3);
    for (const e of enemies) {
      if (!e.dead && e.group.position.distanceTo(mech.position) < 18) {
        e.hp -= 60;
        e.stun = 1.5;
      }
    }
    showMessage('SHOCK PULSE');
  }
  if (name === 'slow') {
    player.charges.slow--;
    player.cooldowns.slow = 12;
    timeSlow = 6;
    showMessage('TIME SLOW');
  }
  if (name === 'heal') {
    player.charges.heal--;
    player.cooldowns.heal = 20;
    spawnHealDrone();
    showMessage('HEAL DRONE DEPLOYED');
  }
  updateAbilityUI();
}

function spawnHealDrone() {
  const m = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.6, 1),
    new THREE.MeshStandardMaterial({ color: 0x00ff88, emissive: 0x00ff88, emissiveIntensity: 0.8 })
  );
  m.position.copy(mech.position);
  scene.add(m);
  healDrone = { mesh: m, life: 10 };
}

function updateAbilityUI() {
  document.getElementById('ammo1').textContent = 'CD ' + player.cooldowns.missile.toFixed(1);
  document.getElementById('ammo2').textContent = player.charges.shock + (player.cooldowns.shock > 0 ? ' (CD ' + player.cooldowns.shock.toFixed(1) + ')' : '');
  document.getElementById('ammo3').textContent = player.charges.slow  + (player.cooldowns.slow  > 0 ? ' (CD ' + player.cooldowns.slow.toFixed(1)  + ')' : '');
  document.getElementById('ammo4').textContent = player.charges.heal  + (player.cooldowns.heal  > 0 ? ' (CD ' + player.cooldowns.heal.toFixed(1)  + ')' : '');
}

// ---------- Weapons ----------
const WEAPONS = {
  BLASTER:  { fireRate: 0.12, dmg: 12, speed: 90,  spread: 0.02, color: 0x00ffe7, maxAmmo: 30, projectiles: 1 },
  SHOTGUN:  { fireRate: 0.55, dmg: 8,  speed: 70,  spread: 0.18, color: 0xffaa00, maxAmmo: 8,  projectiles: 7 },
  RAILGUN:  { fireRate: 1.2,  dmg: 80, speed: 200, spread: 0.0,  color: 0xffffff, maxAmmo: 5,  projectiles: 1 },
  PLASMA:   { fireRate: 0.35, dmg: 18, speed: 60,  spread: 0.05, color: 0xaa00ff, maxAmmo: 20, projectiles: 1 },
};
const ammo = { BLASTER: 30, SHOTGUN: 8, RAILGUN: 5, PLASMA: 20 };
const curWName = () => player.weapons[player.weaponIdx];
const curW     = () => WEAPONS[curWName()];

function tryShoot(alt = false) {
  const name = curWName();
  const w = curW();
  if (player.reloading > 0) return;
  if (alt) {
    if (player.altCooldown > 0) return;
    if (name === 'BLASTER') {
      for (let i = 0; i < 3; i++) {
        setTimeout(() => {
          const dir = new THREE.Vector3();
          camera.getWorldDirection(dir);
          spawnBullet(mech.position.clone().add(new THREE.Vector3(0, 0.5, 0)), dir, { color: 0x00aaff, speed: 110, dmg: 6 });
        }, i * 60);
      }
    } else if (name === 'SHOTGUN') {
      const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
      spawnBullet(mech.position.clone().add(new THREE.Vector3(0, 0.5, 0)), dir, { color: 0xff5500, speed: 120, dmg: 40, size: 0.35, life: 1.5 });
    } else if (name === 'RAILGUN') {
      const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
      spawnBullet(mech.position.clone().add(new THREE.Vector3(0, 0.5, 0)), dir, { color: 0xffffff, speed: 250, dmg: 120, size: 0.4, life: 2, pierce: true });
    } else if (name === 'PLASMA') {
      const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
      spawnBullet(mech.position.clone().add(new THREE.Vector3(0, 0.5, 0)), dir, { color: 0xff00ff, speed: 50, dmg: 25, size: 0.6, life: 3, explosive: true });
    }
    player.altCooldown = 0.6;
  } else {
    if (player.fireCooldown > 0) return;
    if (ammo[name] <= 0) { if (player.reloading === 0) startReload(); return; }
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    for (let i = 0; i < w.projectiles; i++) {
      const d = dir.clone();
      d.x += (Math.random() - 0.5) * w.spread;
      d.y += (Math.random() - 0.5) * w.spread;
      d.z += (Math.random() - 0.5) * w.spread;
      d.normalize();
      spawnBullet(mech.position.clone().add(new THREE.Vector3(0, 0.5, 0)), d, { color: w.color, speed: w.speed, dmg: w.dmg, life: 1.2 });
    }
    ammo[name]--;
    player.fireCooldown = w.fireRate;
    updateWeaponLabel();
  }
}

function startReload() {
  if (player.reloading > 0) return;
  player.reloading = 2.0;
  showMessage('RELOADING');
  updateWeaponLabel();
}

function updateWeaponLabel() {
  const name = curWName();
  document.getElementById('weaponName').textContent =
    `WEAPON: ${name}  [${ammo[name]}/${curW().maxAmmo}]` + (player.reloading > 0 ? ' RELOADING' : '');
}

// ---------- Input ----------
const keys = {};
const mouse = { dx: 0, dy: 0, buttons: 0 };
let pointerLocked = false;

renderer.domElement.addEventListener('click', () => renderer.domElement.requestPointerLock());
document.addEventListener('pointerlockchange', () => {
  pointerLocked = (document.pointerLockElement === renderer.domElement);
  document.getElementById('help').style.display = pointerLocked ? 'none' : 'block';
});
document.addEventListener('mousemove', (e) => {
  if (!pointerLocked) return;
  mouse.dx += e.movementX;
  mouse.dy += e.movementY;
});
document.addEventListener('mousedown', (e) => { mouse.buttons |= (1 << e.button); });
document.addEventListener('mouseup',   (e) => { mouse.buttons &= ~(1 << e.button); });
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Digit1') useAbility('missile');
  if (e.code === 'Digit2') useAbility('shock');
  if (e.code === 'Digit3') useAbility('slow');
  if (e.code === 'Digit4') useAbility('heal');
  if (e.code === 'KeyQ') { player.weaponIdx = (player.weaponIdx - 1 + player.weapons.length) % player.weapons.length; updateWeaponLabel(); }
  if (e.code === 'KeyE') { player.weaponIdx = (player.weaponIdx + 1) % player.weapons.length; updateWeaponLabel(); }
  if (e.code === 'KeyR') startReload();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// ---------- Message ----------
const messageEl = document.getElementById('message');
let messageTimer = 0;
function showMessage(t) {
  messageEl.textContent = t;
  messageEl.style.opacity = 1;
  messageTimer = 2;
}

// ---------- HUD init ----------
updateWeaponLabel();
updateAbilityUI();

// ---------- Camera state ----------
let yaw = 0.3, pitch = 0;
let walkPhase = 0;

function damagePlayer(amount) {
  if (player.invuln > 0) return;
  player.hp = Math.max(0, player.hp - amount);
  if (player.hp <= 0) {
    showMessage('MECHA DESTROYED — reloading...');
    setTimeout(() => location.reload(), 2000);
  }
}

function update(dt) {
  // ---- movement ----
  const boosting = (keys['ShiftLeft'] || keys['ShiftRight']) && player.boost > 0;
  const speed = boosting ? 28 : 14;

  const forward = new THREE.Vector3();
  camera.getWorldDirection(forward); forward.y = 0; forward.normalize();
  const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
  const move = new THREE.Vector3();
  if (keys['KeyW']) move.add(forward);
  if (keys['KeyS']) move.sub(forward);
  if (keys['KeyD']) move.add(right);
  if (keys['KeyA']) move.sub(right);
  if (move.lengthSq() > 0) move.normalize();
  player.vel.copy(move.multiplyScalar(speed));

  if (boosting) player.boost = Math.max(0, player.boost - 20 * dt);
  else player.boost = Math.min(player.maxBoost, player.boost + 8 * dt);

  // jump
  if (keys['Space'] && player.onGround) {
    player.yVel = 12;
    player.onGround = false;
  }
  player.yVel -= 28 * dt;
  mech.position.x += player.vel.x * dt;
  mech.position.z += player.vel.z * dt;
  mech.position.y += player.yVel * dt;
  if (mech.position.y <= 3) { mech.position.y = 3; player.yVel = 0; player.onGround = true; }

  // face movement direction
  if (move.lengthSq() > 0) {
    const targetAngle = Math.atan2(move.x, move.z);
    let diff = targetAngle - mech.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    mech.rotation.y += diff * Math.min(1, dt * 8);
  }

  // camera follows mech from behind-above
  const camTarget = mech.position.clone().add(new THREE.Vector3(0, 5, 11));
  camera.position.lerp(camTarget, Math.min(1, dt * 6));
  if (pointerLocked) {
    yaw   = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, yaw + mouse.dy * 0.002));
    pitch -= mouse.dx * 0.002;
    mouse.dx = 0; mouse.dy = 0;
    camera.rotation.order = 'YXZ';
    camera.rotation.y = pitch;
    camera.rotation.x = -yaw;
  } else {
    camera.lookAt(mech.position.clone().add(new THREE.Vector3(0, 1, 0)));
  }

  // walk anim
  walkPhase += dt * (move.lengthSq() > 0 ? 12 : 0);
  const legSwing = Math.sin(walkPhase) * (move.lengthSq() > 0 ? 0.4 : 0);
  if (mech.userData.leg_l) mech.userData.leg_l.rotation.x = legSwing;
  if (mech.userData.leg_r) mech.userData.leg_r.rotation.x = -legSwing;
  if (mech.userData.gun_l) mech.userData.gun_l.rotation.x = -0.1 - Math.abs(legSwing) * 0.3;
  if (mech.userData.gun_r) mech.userData.gun_r.rotation.x = -0.1 - Math.abs(legSwing) * 0.3;
  if (mech.userData.thruster) {
    const s = 1 + Math.sin(performance.now() * 0.02) * 0.3;
    mech.userData.thruster.scale.set(s, 1 + (boosting ? 2 : 0.5), s);
  }

  // fire timers
  if (player.fireCooldown > 0) player.fireCooldown -= dt;
  if (player.altCooldown  > 0) player.altCooldown  -= dt;
  if (player.reloading > 0) {
    player.reloading -= dt;
    if (player.reloading <= 0) {
      ammo[curWName()] = curW().maxAmmo;
      showMessage('RELOADED');
      updateWeaponLabel();
    } else updateWeaponLabel();
  }
  if (pointerLocked && (mouse.buttons & 1)) tryShoot(false);
  if (pointerLocked && (mouse.buttons & 2)) tryShoot(true);

  // bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.mesh.position.addScaledVector(b.vel, dt);
    b.life -= dt;
    let removed = false;
    for (const e of enemies) {
      if (e.dead) continue;
      const r = e.isBoss ? 4 : 1.5;
      if (b.mesh.position.distanceTo(e.group.position) < r) {
        e.hp -= b.dmg;
        if (b.explosive) {
          spawnExplosion(b.mesh.position.clone(), 0xff00ff, 30, 2);
          for (const e2 of enemies) {
            if (!e2.dead && e2.group.position.distanceTo(b.mesh.position) < 5) e2.hp -= 30;
          }
        }
        if (!b.pierce) { scene.remove(b.mesh); bullets.splice(i, 1); removed = true; }
        break;
      }
    }
    if (removed) continue;
    for (const c of coverObjects) {
      if (b.mesh.position.distanceTo(c.position) < 1.2) {
        c.userData.hp -= b.dmg;
        spawnExplosion(b.mesh.position.clone(), 0xaaaaaa, 6, 0.6);
        scene.remove(b.mesh); bullets.splice(i, 1);
        if (c.userData.hp <= 0) { scene.remove(c); }
        removed = true;
        break;
      }
    }
    if (removed) continue;
    if (b.life <= 0) { scene.remove(b.mesh); bullets.splice(i, 1); }
  }

  // enemy spawning
  bossSpawnTimer -= dt;
  enemySpawnTimer -= dt;
  if (enemySpawnTimer <= 0 && enemies.length < (bossActive ? 6 : 12)) {
    spawnEnemy('grunt');
    enemySpawnTimer = 1.5 + Math.random() * 2;
  }
  if (bossSpawnTimer <= 0 && !bossActive) {
    spawnEnemy('boss');
    bossSpawnTimer = 45;
  }

  // enemy AI
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.dead) { enemies.splice(i, 1); continue; }
    if (e.hp <= 0) {
      spawnExplosion(e.group.position.clone(), e.color, e.isBoss ? 80 : 30, e.isBoss ? 4 : 1.5);
      if (e.isBoss || Math.random() < 0.35) spawnPickup(e.group.position);
      scene.remove(e.group);
      e.dead = true;
      if (e.isBoss) { bossActive = null; document.getElementById('bossBar').style.display = 'none'; showMessage('BOSS DEFEATED'); }
      player.kills += e.isBoss ? 10 : 1;
      document.getElementById('killCount').textContent = 'KILLS: ' + player.kills;
      continue;
    }
    if (e.stun > 0) { e.stun -= dt; }
    else {
      const toP = mech.position.clone().sub(e.group.position); toP.y = 0;
      const dist = toP.length();
      if (dist > (e.isBoss ? 6 : 3)) { toP.normalize().multiplyScalar(e.speed * dt); e.group.position.add(toP); }
      e.group.rotation.y = Math.atan2(toP.x, toP.z);
    }
    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0 && e.group.position.distanceTo(mech.position) < 60) {
      const dir = mech.position.clone().sub(e.group.position).normalize();
      const wobble = new THREE.Vector3((Math.random()-0.5)*0.1, (Math.random()-0.5)*0.1, (Math.random()-0.5)*0.1);
      dir.add(wobble).normalize();
      spawnBullet(e.group.position.clone().add(new THREE.Vector3(0, 0.5, 0)), dir, {
        color: e.color, speed: 50, dmg: e.dmg, life: 3, size: 0.22,
      });
      e.fireCooldown = e.isBoss ? 0.4 : 1.5 + Math.random();
    }
    if (e.group.position.distanceTo(mech.position) < (e.isBoss ? 4 : 1.8)) {
      damagePlayer(e.dmg * dt * 3);
    }
  }

  // pickups
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.life -= dt;
    p.mesh.rotation.y += dt * 2;
    p.mesh.position.y = 1 + Math.sin(performance.now() * 0.003 + i) * 0.3;
    if (p.life <= 0) { scene.remove(p.mesh); pickups.splice(i, 1); continue; }
    if (p.mesh.position.distanceTo(mech.position) < 2) {
      if (p.type === 'health') { player.hp = Math.min(player.maxHp, player.hp + 35); showMessage('+HEALTH'); }
      if (p.type === 'energy') { player.energy = Math.min(player.maxEnergy, player.energy + 50); showMessage('+ENERGY'); }
      if (p.type === 'boost')  { player.boost  = Math.min(player.maxBoost, player.boost + 60); showMessage('+BOOST'); }
      if (p.type === 'shock')  { player.charges.shock = Math.min(3, player.charges.shock + 1); showMessage('+SHOCK'); }
      if (p.type === 'heal')   { player.charges.heal  = Math.min(2, player.charges.heal + 1); showMessage('+HEAL'); }
      spawnExplosion(p.mesh.position.clone(), p.mesh.material.color.getHex(), 10, 0.8);
      scene.remove(p.mesh); pickups.splice(i, 1);
    }
  }

  // particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.vel.y -= 12 * dt;
    p.mesh.material.opacity = Math.max(0, p.life / p.max);
    p.mesh.scale.setScalar(0.5 + p.life);
    if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); }
  }

  // cooldowns & regen
  for (const k of Object.keys(player.cooldowns)) {
    if (player.cooldowns[k] > 0) player.cooldowns[k] = Math.max(0, player.cooldowns[k] - dt);
  }
  player.energy = Math.min(player.maxEnergy, player.energy + 6 * dt);
  if (player.invuln > 0) player.invuln -= dt;
  if (timeSlow > 0) timeSlow -= dt;

  if (healDrone) {
    healDrone.life -= dt;
    healDrone.mesh.position.lerp(mech.position.clone().add(new THREE.Vector3(0, 2, 0)), 0.05);
    healDrone.mesh.rotation.y += dt * 4;
    if (healDrone.life > 0) player.hp = Math.min(player.maxHp, player.hp + 18 * dt);
    else { scene.remove(healDrone.mesh); healDrone = null; }
  }

  // HUD
  if (bossActive) document.getElementById('bossHp').style.width = (100 * bossActive.hp / bossActive.maxHp) + '%';
  document.getElementById('hpBar').style.width     = (100 * player.hp / player.maxHp) + '%';
  document.getElementById('energyBar').style.width = (100 * player.energy / player.maxEnergy) + '%';
  document.getElementById('boostBar').style.width  = (100 * player.boost / player.maxBoost) + '%';
  updateAbilityUI();
  if (messageTimer > 0) {
    messageTimer -= dt;
    if (messageTimer <= 0) messageEl.style.opacity = 0;
  }
}

// ---------- Main loop ----------
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(0.05, clock.getDelta());
  const effectiveDt = timeSlow > 0 ? dt * 0.4 : dt;
  update(effectiveDt);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
loop();
