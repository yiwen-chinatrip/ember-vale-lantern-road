// Living things of the vale: the traveler, the wind-cart, villagers and thorn sprites.
import { clamp, dist, mulberry32 } from "./config.js";
import { biomeAt, isWater, roadDistance, colliders, clampToWorld } from "./world.js";
import { moveVector, input } from "./input.js";

const COLLIDERS = colliders();

export function makePlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, face: 1, aim: 0, hp: 100, maxHp: 100, stamina: 100,
    level: 1, xp: 0, gold: 12, potions: 2, mounted: false,
    swing: 0, swingCd: 0, hurtCd: 0, walkPhase: 0, moving: false,
  };
}

export function makeCart(x, y) {
  return { x, y, angle: -0.4, speed: 0, wheel: 0 };
}

export function makeNpcs() {
  return [
    { id: "elder", name: "Elder Maro", x: 650, y: 1090, homeX: 650, homeY: 1090, robe: "#7a4a8c", wander: 26, phase: 1 },
    { id: "child", name: "Pip", x: 720, y: 1210, homeX: 700, homeY: 1200, robe: "#d97b36", wander: 90, phase: 3 },
    { id: "merchant", name: "Merchant Sella", x: 560, y: 1200, homeX: 560, homeY: 1200, robe: "#1f7a78", wander: 40, phase: 5 },
    { id: "miller", name: "Miller Bram", x: 1320, y: 730, homeX: 1320, homeY: 730, robe: "#8c6a3c", wander: 55, phase: 2 },
    { id: "fisher", name: "Fisher Wren", x: 2080, y: 1360, homeX: 2080, homeY: 1360, robe: "#31597e", wander: 60, phase: 4 },
    { id: "keeper", name: "Keeper Ivo", x: 2260, y: 560, homeX: 2260, homeY: 560, robe: "#b4552f", wander: 45, phase: 6 },
  ];
}

export function makeEnemies() {
  const rng = mulberry32(777);
  const spots = [
    [420, 980], [900, 760], [1250, 1250], [1650, 820], [1850, 1050], [700, 1600],
    [1750, 1550], [1450, 480], [2050, 760], [350, 1450], [1000, 420], [2200, 1150],
  ];
  return spots.map(([x, y], i) => ({
    kind: i % 3 === 2 ? "sprite" : "slime",
    x: x + rng() * 60 - 30, y: y + rng() * 60 - 30,
    homeX: x, homeY: y, hp: i % 3 === 2 ? 3 : 2, maxHp: i % 3 === 2 ? 3 : 2,
    vx: 0, vy: 0, phase: rng() * 9, hurt: 0, dead: false, respawn: 0,
  }));
}

export function makeGuardian() {
  return {
    kind: "guardian", x: 1580, y: 300, homeX: 1580, homeY: 300,
    hp: 34, maxHp: 34, vx: 0, vy: 0, phase: 0, hurt: 0, dead: false,
    state: "sleep", chargeCd: 3, summonCd: 8,
  };
}

function blocked(x, y, r) {
  if (isWater(x, y)) return true;
  if (biomeAt(x, y) === "mountain" && y < 190) return true;
  return COLLIDERS.some((c) => dist(x, y, c.x, c.y) < c.r + r);
}

function tryMove(e, dx, dy, r) {
  if (!blocked(e.x + dx, e.y, r)) e.x += dx;
  if (!blocked(e.x, e.y + dy, r)) e.y += dy;
  clampToWorld(e, r + 6);
}

export function updatePlayer(s, dt) {
  const p = s.player;
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.hurtCd = Math.max(0, p.hurtCd - dt);
  p.swing = Math.max(0, p.swing - dt * 3.4);
  const mv = moveVector();
  p.moving = Math.hypot(mv.x, mv.y) > 0.1;
  if (p.mounted) return updateCart(s, dt, mv);
  const sprinting = (input.keys.has("shift") || input.touchButtons.size > 1) && p.stamina > 2 && p.moving;
  p.stamina = clamp(p.stamina + (sprinting ? -26 : 17) * dt, 0, 100);
  const speed = sprinting ? 318 : 212;
  const accel = 9;
  p.vx += (mv.x * speed - p.vx) * Math.min(1, accel * dt);
  p.vy += (mv.y * speed - p.vy) * Math.min(1, accel * dt);
  tryMove(p, p.vx * dt, p.vy * dt, 16);
  if (Math.abs(p.vx) > 14) p.face = Math.sign(p.vx);
  if (p.moving) p.walkPhase += dt * (sprinting ? 13 : 9.5);
  if (sprinting && Math.random() < dt * 14) spawnParticle(s, p.x, p.y + 16, "dust");
}

function updateCart(s, dt, mv) {
  const p = s.player, cart = s.cart;
  const onRoad = roadDistance(cart.x, cart.y) < 34;
  const top = onRoad ? 470 : 315;
  const throttle = -mv.y; // W drives forward, S brakes/reverses
  if (throttle > 0.1) cart.speed += 300 * dt;
  else if (throttle < -0.1) cart.speed -= 380 * dt;
  else cart.speed -= cart.speed * 0.55 * dt;
  if (input.keys.has(" ")) cart.speed -= cart.speed * 3.2 * dt;
  cart.speed = clamp(cart.speed, -120, top);
  const steer = mv.x * (cart.speed < 0 ? -1 : 1);
  cart.angle += steer * 1.85 * dt * clamp(Math.abs(cart.speed) / 190, 0, 1);
  const dx = Math.cos(cart.angle) * cart.speed * dt;
  const dy = Math.sin(cart.angle) * cart.speed * dt;
  const beforeX = cart.x, beforeY = cart.y;
  tryMove(cart, dx, dy, 26);
  if (Math.hypot(cart.x - beforeX, cart.y - beforeY) < Math.abs(cart.speed * dt) * 0.3 && Math.abs(cart.speed) > 60) {
    cart.speed *= 0.35;
    spawnParticle(s, cart.x, cart.y, "bump");
  }
  cart.wheel += cart.speed * dt / 17;
  p.x = cart.x; p.y = cart.y - 6;
  p.face = Math.cos(cart.angle) >= 0 ? 1 : -1;
  p.moving = Math.abs(cart.speed) > 24;
  if (Math.abs(cart.speed) > 150 && Math.random() < dt * 22) {
    spawnParticle(s, cart.x - Math.cos(cart.angle) * 34, cart.y - Math.sin(cart.angle) * 34 + 14, "dust");
  }
  s.cartNearHarbor = dist(cart.x, cart.y, 2080, 1360) < 260;
}

export function updateNpcs(s, dt) {
  for (const npc of s.npcs) {
    npc.phase += dt;
    const tx = npc.homeX + Math.sin(npc.phase * 0.24) * npc.wander;
    const ty = npc.homeY + Math.cos(npc.phase * 0.19) * npc.wander * 0.6;
    npc.x += (tx - npc.x) * Math.min(1, dt * 0.7);
    npc.y += (ty - npc.y) * Math.min(1, dt * 0.7);
  }
}

export function updateEnemies(s, dt, events) {
  const p = s.player;
  const all = [...s.enemies, ...(s.guardian.dead ? [] : [s.guardian])];
  for (const e of all) {
    if (e.dead) {
      e.respawn -= dt;
      if (e.respawn <= 0 && e.kind !== "guardian") {
        e.dead = false; e.hp = e.maxHp; e.x = e.homeX; e.y = e.homeY;
      }
      continue;
    }
    e.phase += dt;
    e.hurt = Math.max(0, e.hurt - dt * 5);
    const d = dist(e.x, e.y, p.x, p.y);
    const aggro = e.kind === "guardian" ? 430 : 265;
    let tx = e.homeX + Math.sin(e.phase * 0.5) * 70;
    let ty = e.homeY + Math.cos(e.phase * 0.42) * 50;
    let speed = e.kind === "guardian" ? 62 : 46;
    if (d < aggro && !p.mounted) {
      tx = p.x; ty = p.y;
      speed = e.kind === "guardian" ? 104 : e.kind === "sprite" ? 118 : 96;
      if (e.kind === "guardian") guardianBrain(s, e, dt, d, events);
    }
    if (e.kind === "sprite" && d < 170 && d > 0) { tx = e.x + (e.x - p.x); ty = e.y + (e.y - p.y); }
    const ang = Math.atan2(ty - e.y, tx - e.x);
    e.vx += (Math.cos(ang) * speed - e.vx) * Math.min(1, dt * 2.6);
    e.vy += (Math.sin(ang) * speed - e.vy) * Math.min(1, dt * 2.6);
    if (!isWater(e.x + e.vx * dt, e.y + e.vy * dt)) { e.x += e.vx * dt; e.y += e.vy * dt; }
    const touchR = e.kind === "guardian" ? 62 : 34;
    if (d < touchR && p.hurtCd <= 0 && !p.mounted) {
      events.hurtPlayer(e.kind === "guardian" ? 18 : 9, e.x, e.y);
    }
    if (p.mounted && d < 58 && Math.abs(s.cart.speed) > 240 && e.kind !== "guardian") {
      damageEnemy(s, e, 2, events);
    }
  }
}

function guardianBrain(s, e, dt, d, events) {
  e.state = "awake";
  e.chargeCd -= dt; e.summonCd -= dt;
  if (e.chargeCd <= 0 && d > 150 && d < 380) {
    e.chargeCd = 4.2;
    const ang = Math.atan2(s.player.y - e.y, s.player.x - e.x);
    e.vx = Math.cos(ang) * 430; e.vy = Math.sin(ang) * 430;
    events.toast("The Thorn Guardian charges!");
  }
  if (e.summonCd <= 0 && e.hp < e.maxHp * 0.65) {
    e.summonCd = 11;
    for (let i = 0; i < 2; i++) {
      s.enemies.push({
        kind: "slime", x: e.x + (i ? 90 : -90), y: e.y + 60, homeX: e.x, homeY: e.y,
        hp: 2, maxHp: 2, vx: 0, vy: 0, phase: i * 2, hurt: 0, dead: false, respawn: 0,
      });
    }
    events.toast("Thorn sprites sprout from the ruin!");
  }
}

export function damageEnemy(s, e, amount, events) {
  if (e.dead) return;
  e.hp -= amount; e.hurt = 1;
  spawnParticle(s, e.x, e.y - 24, "hit");
  if (e.hp <= 0) {
    e.dead = true; e.respawn = 45;
    for (let i = 0; i < 14; i++) spawnParticle(s, e.x, e.y - 16, "burst");
    events.enemyDown(e);
  }
}

export function spawnParticle(s, x, y, kind) {
  s.particles.push({
    x, y, kind, life: 0, maxLife: kind === "burst" ? 0.8 : 0.55,
    vx: (Math.random() - 0.5) * (kind === "burst" ? 190 : 46),
    vy: -Math.random() * (kind === "burst" ? 150 : 34) - 8,
    size: 2.5 + Math.random() * 4.5,
  });
  if (s.particles.length > 340) s.particles.splice(0, s.particles.length - 340);
}

export function updateParticles(s, dt) {
  for (const pt of s.particles) {
    pt.life += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    if (pt.kind === "burst") pt.vy += 260 * dt;
  }
  s.particles = s.particles.filter((pt) => pt.life < pt.maxLife);
}
