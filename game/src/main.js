// Ember Vale — The Lantern Road. Main loop, quests, combat and interactions.
// The lantern route is lit one beacon at a time, so progress stays visible on the road ahead.
import { WORLD, BEACONS, clamp, dist } from "./config.js";
import { paintTerrain, scatterProps, routeTo } from "./world.js";
import {
  makePlayer, makeCart, makeNpcs, makeEnemies, makeGuardian,
  updatePlayer, updateNpcs, updateEnemies, updateParticles, damageEnemy, spawnParticle,
} from "./entities.js";
import { QUESTS, ELDER_LINES, NPC_LINES } from "./quests.js";
import { initInput, input, endFrame } from "./input.js";
import { startAudio, sfx, toggleMute } from "./audio.js";
import { makeView, drawWorld } from "./render.js";
import { drawHud, drawFullMap, drawTitle, drawHelp, drawEndScreen } from "./hud.js";

const canvas = document.getElementById("game");
const g = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

const SHARD_SPOTS = [[520, 880], [860, 900], [760, 1360], [1180, 820], [420, 1320], [1450, 1080], [980, 560], [1700, 1320]];
const STAR_SPOTS = [
  [330, 560], [650, 880], [1100, 980], [1380, 520], [1580, 210], [2320, 360], [2240, 1050],
  [2080, 1560], [900, 1620], [300, 1600], [430, 300], [760, 640], [1240, 1420], [1850, 520],
  [1980, 900], [560, 420], [1500, 760], [1180, 300], [240, 980], [1760, 1680],
];
const CHEST_SPOTS = [[360, 820], [1480, 540], [2200, 640], [980, 1580], [1660, 260]];
// Waypoints stay hand-placed so each detour rewards looking off the main path.

function freshState() {
  return {
    mode: "title", // title | play | map | help | pause | won | dead
    time: 0, elapsed: 0,
    terrain: paintTerrain(),
    props: scatterProps(),
    structures: [
      { id: "windmill", x: 1380, y: 640 }, { id: "lighthouse", x: 2320, y: 480 },
      { id: "shrine", x: 330, y: 700 }, { id: "ruin", x: 1580, y: 330 },
      { id: "fountain", x: 650, y: 1150 }, { id: "boats", x: 2220, y: 1400 },
    ],
    player: makePlayer(650, 1230),
    cart: makeCart(790, 1200),
    npcs: makeNpcs(),
    enemies: makeEnemies(),
    guardian: makeGuardian(),
    particles: [],
    shards: SHARD_SPOTS.map(([x, y]) => ({ x, y, taken: false })),
    stars: STAR_SPOTS.map(([x, y]) => ({ x, y, taken: false })),
    chests: CHEST_SPOTS.map(([x, y]) => ({ x, y, opened: false })),
    quest: 0, shardsHeld: 0, starsFound: 0, chestsOpened: 0,
    beaconsLit: [], cartNearHarbor: false, arrivedInCart: false,
    objective: null, route: [], routeTimer: 0,
    cam: { x: 650, y: 1080 },
    prompt: "", toast: "", toastT: 0,
    dialogue: null, dialogueQueue: [], dialogueDone: null,
    millerGift: false,
  };
}

let s = freshState();
let viewW = 1280, viewH = 720, dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth; viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
}
window.addEventListener("resize", resize);
resize();

initInput(canvas, () => startAudio());

function toast(text, seconds = 3.4) {
  s.toast = text; s.toastT = seconds;
}

function say(lines, onDone = null) {
  s.dialogueQueue = [...lines];
  s.dialogue = s.dialogueQueue.shift() || null;
  s.dialogueDone = onDone;
}

function advanceDialogue() {
  if (s.dialogueQueue.length) {
    s.dialogue = s.dialogueQueue.shift();
    sfx("pickup");
  } else {
    s.dialogue = null;
    const done = s.dialogueDone;
    s.dialogueDone = null;
    if (done) done();
  }
}

function gainXp(amount) {
  const p = s.player;
  p.xp += amount;
  const need = 50 + (p.level - 1) * 40;
  if (p.xp >= need) {
    p.xp -= need; p.level += 1; p.maxHp += 12; p.hp = p.maxHp;
    toast(`Level ${p.level}! The road feels shorter already.`);
    sfx("level");
    for (let i = 0; i < 22; i++) spawnParticle(s, p.x, p.y - 30, "burst");
  }
}

const events = {
  toast,
  hurtPlayer(amount, fromX, fromY) {
    const p = s.player;
    p.hp -= amount; p.hurtCd = 0.9;
    const ang = Math.atan2(p.y - fromY, p.x - fromX);
    p.vx += Math.cos(ang) * 300; p.vy += Math.sin(ang) * 300;
    sfx("hurt");
    for (let i = 0; i < 8; i++) spawnParticle(s, p.x, p.y - 30, "hit");
    if (p.hp <= 0) {
      p.hp = 0; s.mode = "dead"; sfx("hurt");
    }
  },
  enemyDown(e) {
    sfx("hit");
    if (e.kind === "guardian") {
      s.player.gold += 120; gainXp(120);
      toast("The Thorn Guardian bows and roots itself to sleep. +120 gold");
      sfx("quest");
      if (s.quest === 4) s.quest = 5;
      return;
    }
    const gold = e.kind === "sprite" ? 9 : 5;
    s.player.gold += gold;
    if (Math.random() < 0.3) s.player.hp = clamp(s.player.hp + 14, 0, s.player.maxHp);
    gainXp(e.kind === "sprite" ? 22 : 14);
    toast(`${e.kind === "sprite" ? "Thorn sprite" : "Thorn slime"} scattered! +${gold} gold`, 1.8);
  },
};

function nearestInteractable() {
  const p = s.player;
  const options = [];
  if (p.mounted) {
    options.push({ kind: "dismount", x: p.x, y: p.y, d: 0, prompt: "E — Step off the wind-cart" });
  } else {
    const cartD = dist(p.x, p.y, s.cart.x, s.cart.y);
    if (cartD < 110) options.push({ kind: "mount", d: cartD, prompt: "E — Ride the wind-cart" });
    for (const npc of s.npcs) {
      const d = dist(p.x, p.y, npc.x, npc.y);
      if (d < 92) options.push({ kind: "npc", npc, d, prompt: `E — Talk to ${npc.name}` });
    }
    for (const b of BEACONS) {
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < 120 && !s.beaconsLit.includes(b.id)) {
        options.push({ kind: "beacon", beacon: b, d, prompt: `E — Light the ${b.name}` });
      }
    }
    for (const ch of s.chests) {
      const d = dist(p.x, p.y, ch.x, ch.y);
      if (d < 84 && !ch.opened) options.push({ kind: "chest", chest: ch, d, prompt: "E — Open the treasure chest" });
    }
  }
  options.sort((a, b) => a.d - b.d);
  return options[0] || null;
}

function interact(target) {
  const p = s.player;
  if (!target) return;
  if (target.kind === "mount") {
    p.mounted = true; p.x = s.cart.x; p.y = s.cart.y - 6;
    sfx("mount");
    toast("Wind-cart: W drives, A/D steer, Space brakes, E steps off.", 3);
    return;
  }
  if (target.kind === "dismount") {
    p.mounted = false;
    p.x = s.cart.x + Math.cos(s.cart.angle + Math.PI / 2) * 56;
    p.y = s.cart.y + Math.sin(s.cart.angle + Math.PI / 2) * 56;
    p.vx = 0; p.vy = 0;
    return;
  }
  if (target.kind === "chest") {
    target.chest.opened = true; s.chestsOpened += 1;
    const gold = 40 + s.chestsOpened * 15;
    p.gold += gold; p.potions += 1;
    sfx("chest");
    toast(`Treasure! +${gold} gold and a potion. (${s.chestsOpened}/5 chests)`);
    for (let i = 0; i < 18; i++) spawnParticle(s, target.chest.x, target.chest.y - 20, "burst");
    return;
  }
  if (target.kind === "beacon") {
    s.beaconsLit.push(target.beacon.id);
    sfx("beacon");
    for (let i = 0; i < 30; i++) spawnParticle(s, target.beacon.x, target.beacon.y - 60, "burst");
    toast(`☀ ${target.beacon.name} lit! (${s.beaconsLit.length}/3)`);
    if (s.quest === 3 && s.beaconsLit.length >= 3) {
      s.quest = 4;
      setTimeout(() => toast("Something ancient stirs in the Sunken Ruin…"), 3600);
    }
    return;
  }
  if (target.kind === "npc") talkTo(target.npc);
}

function talkTo(npc) {
  const p = s.player;
  if (npc.id === "elder" && s.quest === 0) {
    say(ELDER_LINES.start, () => {
      s.quest = 1; sfx("quest");
      toast("New quest: Embers for the Dark — follow the gold route.");
    });
  } else if (npc.id === "elder" && s.quest === 5) {
    say(ELDER_LINES.done, () => {
      s.quest = 6; s.mode = "won"; sfx("win");
    });
  } else if (npc.id === "elder") {
    say(ELDER_LINES.waiting);
  } else if (npc.id === "fisher" && s.quest === 2 && (p.mounted || s.arrivedInCart || s.cartNearHarbor)) {
    say(NPC_LINES.fisher, () => {
      s.quest = s.beaconsLit.length >= 3 ? 4 : 3;
      p.gold += 35; sfx("quest");
      toast("Delivered! +35 gold. New quest: Three Beacons.");
    });
  } else if (npc.id === "fisher" && s.quest === 2) {
    say(["Fisher Wren: \"That lantern oil is heavy — bring it by wind-cart, friend. The cart waits in Emberwick.\""]);
  } else if (npc.id === "miller" && !s.millerGift) {
    s.millerGift = true; p.potions += 1;
    say([...NPC_LINES.miller, "You received a potion. Press Q when the road gets rough."]);
  } else {
    say(NPC_LINES[npc.id] || [`${npc.name}: \"Fine day for the lantern road.\"`]);
  }
}

function attack(view) {
  const p = s.player;
  if (p.mounted || p.swingCd > 0) return;
  p.swing = 1; p.swingCd = 0.38;
  const mx = view.worldX(input.mouseX), my = view.worldY(input.mouseY);
  p.aim = Math.atan2(my - p.y, mx - p.x);
  if (Math.abs(Math.cos(p.aim)) > 0.25) p.face = Math.cos(p.aim) > 0 ? 1 : -1;
  sfx("swing");
  const dmg = 1 + Math.floor((p.level - 1) / 2);
  for (const e of [...s.enemies, s.guardian]) {
    if (e.dead) continue;
    const d = dist(p.x, p.y, e.x, e.y);
    const reach = e.kind === "guardian" ? 150 : 104;
    if (d > reach) continue;
    let diff = Math.atan2(e.y - p.y, e.x - p.x) - p.aim;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < 1.25 || d < 52) {
      damageEnemy(s, e, dmg, events);
      e.vx += Math.cos(p.aim) * 240; e.vy += Math.sin(p.aim) * 240;
      if (e.kind === "guardian") e.state = "awake";
    }
  }
}

function checkPickups() {
  const p = s.player;
  for (const sh of s.shards) {
    if (!sh.taken && dist(p.x, p.y, sh.x, sh.y) < 46) {
      sh.taken = true; s.shardsHeld += 1;
      sfx("pickup");
      for (let i = 0; i < 10; i++) spawnParticle(s, sh.x, sh.y - 16, "burst");
      if (s.quest === 1 && s.shardsHeld >= 5) {
        s.quest = 2; sfx("quest");
        toast("5 ember shards gathered! Take the wind-cart to Lantern Harbor.");
      } else {
        toast(`◆ Ember shard (${Math.min(s.shardsHeld, 5)}/5)`, 1.7);
      }
    }
  }
  for (const st of s.stars) {
    if (!st.taken && dist(p.x, p.y, st.x, st.y) < 46) {
      st.taken = true; s.starsFound += 1;
      s.player.gold += 15;
      sfx("pickup");
      toast(`★ Vale star ${s.starsFound}/20 · +15 gold`, 2);
      for (let i = 0; i < 12; i++) spawnParticle(s, st.x, st.y - 18, "burst");
    }
  }
  if (s.quest === 2 && p.mounted && dist(p.x, p.y, 2080, 1360) < 300) s.arrivedInCart = true;
}

function refreshObjective(dt) {
  s.objective = QUESTS[s.quest].target(s);
  s.routeTimer -= dt;
  if (s.routeTimer <= 0) {
    s.routeTimer = 0.6;
    const d = dist(s.player.x, s.player.y, s.objective.x, s.objective.y);
    s.route = d < 540
      ? [[s.player.x, s.player.y], [s.objective.x, s.objective.y]]
      : routeTo(s.player.x, s.player.y, s.objective.x, s.objective.y);
  }
}

function update(dt) {
  s.time += dt;
  if (shot) { updateParticles(s, dt); return; } // posed screenshot scene: animate, never simulate
  s.toastT = Math.max(0, s.toastT - dt);
  if (s.mode === "title") {
    s.cam.x = 950 + Math.sin(s.time * 0.07) * 420;
    s.cam.y = 960 + Math.cos(s.time * 0.05) * 190;
    updateNpcs(s, dt);
    updateParticles(s, dt);
    refreshObjective(1);
    if (input.pressed.has("enter") || input.clicked) startGame();
    return;
  }
  if (input.pressed.has("m") && (s.mode === "play" || s.mode === "map")) {
    s.mode = s.mode === "map" ? "play" : "map";
  }
  if (input.pressed.has("h") && (s.mode === "play" || s.mode === "help")) {
    s.mode = s.mode === "help" ? "play" : "help";
  }
  if ((input.pressed.has("p") || input.pressed.has("escape")) &&
      ["play", "map", "help", "pause"].includes(s.mode)) {
    s.mode = s.mode === "play" ? "pause" : "play";
  }
  if (input.pressed.has("n")) toast(toggleMute() ? "Sound off (N)" : "Sound on (N)", 1.6);
  if (s.mode === "won" || s.mode === "dead") {
    if (input.pressed.has("enter") || input.clicked) {
      if (s.mode === "dead") respawn();
      else s.mode = "play";
    }
    updateParticles(s, dt);
    return;
  }
  if (s.mode !== "play") return;

  s.elapsed += dt;
  const scale = clamp(Math.min(viewW / 1420, viewH / 820), 0.55, 1.05);
  const view = makeView(viewW, viewH, s.cam, scale);

  if (s.dialogue) {
    if (input.pressed.has("e") || input.clicked || input.pressed.has("enter")) advanceDialogue();
  } else {
    updatePlayer(s, dt);
    const target = nearestInteractable();
    s.prompt = target ? target.prompt : "";
    if (input.pressed.has("e")) interact(target);
    if ((input.clicked || input.pressed.has("j")) && !input.pressed.has("e")) attack(view);
    if (input.pressed.has("q")) usePotion();
  }
  if (s.dialogue) s.prompt = "";
  updateNpcs(s, dt);
  updateEnemies(s, dt, events);
  updateParticles(s, dt);
  checkPickups();
  refreshObjective(dt);

  // beacon embers drift upward
  if (Math.random() < dt * 6) {
    for (const b of BEACONS) {
      if (s.beaconsLit.includes(b.id)) spawnParticle(s, b.x + (Math.random() - 0.5) * 30, b.y - 70, "burst");
    }
  }

  // camera follows with a lookahead toward travel
  const p = s.player;
  const lookX = p.mounted ? Math.cos(s.cart.angle) * 130 : p.vx * 0.34;
  const lookY = p.mounted ? Math.sin(s.cart.angle) * 110 : p.vy * 0.3;
  const tx = clamp(p.x + lookX, viewW / scale / 2 - 120, WORLD.w - viewW / scale / 2 + 120);
  const ty = clamp(p.y + lookY, viewH / scale / WORLD.squash / 2 - 90, WORLD.h - viewH / scale / WORLD.squash / 2 + 90);
  s.cam.x += (tx - s.cam.x) * Math.min(1, dt * 4.2);
  s.cam.y += (ty - s.cam.y) * Math.min(1, dt * 4.2);

  statusEl.textContent = `${QUESTS[s.quest].title}: ${QUESTS[s.quest].objective}`;
}

function usePotion() {
  const p = s.player;
  if (p.potions <= 0) { toast("No potions left — chests and Miller Bram may help.", 2.2); return; }
  if (p.hp >= p.maxHp) { toast("Already at full health.", 1.6); return; }
  p.potions -= 1;
  p.hp = clamp(p.hp + 45, 0, p.maxHp);
  sfx("pickup");
  toast("✚ Potion drunk. +45 health", 1.8);
}

function respawn() {
  const p = s.player;
  p.hp = p.maxHp; p.mounted = false;
  p.x = 330; p.y = 790; p.vx = 0; p.vy = 0;
  p.gold = Math.max(0, p.gold - 10);
  s.cam.x = p.x; s.cam.y = p.y;
  s.mode = "play";
  toast("You wake at the Moss Shrine. −10 gold for the ferryman of dreams.");
}

function startGame() {
  s.mode = "play";
  s.cam.x = s.player.x; s.cam.y = s.player.y - 40;
  toast("Speak with Elder Maro by the fountain. M opens the map.", 4);
  sfx("quest");
}

function draw() {
  const scale = clamp(Math.min(viewW / 1420, viewH / 820), 0.55, 1.05);
  const view = makeView(viewW, viewH, s.cam, scale);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawWorld(g, s, view);
  if (s.mode === "title") {
    drawTitle(g, s, view);
  } else {
    drawHud(g, s, view);
    if (s.mode === "map") drawFullMap(g, s, view);
    if (s.mode === "help") drawHelp(g, s, view);
    if (s.mode === "pause") drawHelp(g, s, view);
    if (s.mode === "won") drawEndScreen(g, s, view, true);
    if (s.mode === "dead") drawEndScreen(g, s, view, false);
  }
}

// Deterministic scenes for the entry screenshots: real gameplay states, posed.
function applyShot(name) {
  if (!name) return;
  s.mode = "play";
  s.elapsed = 754;
  s.player.level = 3; s.player.gold = 186; s.player.potions = 3;
  s.starsFound = 7; s.shardsHeld = 5;
  s.stars.slice(0, 7).forEach((st) => { st.taken = true; });
  s.shards.slice(0, 5).forEach((sh) => { sh.taken = true; });
  if (name === "cover") {
    s.quest = 3; s.beaconsLit = ["shrine"];
    s.player.x = 735; s.player.y = 1125; s.player.face = 1;
    s.cart.x = 945; s.cart.y = 1155; s.cart.angle = -0.18;
    s.cam.x = 960; s.cam.y = 990;
    s.toast = "☀ Moss Shrine beacon lit! (1/3)"; s.toastT = 99;
  } else if (name === "map") {
    s.quest = 3; s.beaconsLit = ["shrine", "windmill"];
    s.player.x = 1400; s.player.y = 900; s.player.face = 1;
    s.cart.x = 1330; s.cart.y = 960; s.cart.angle = 0.4;
    s.cam.x = 1400; s.cam.y = 900;
    s.mode = "map";
  } else if (name === "cart") {
    s.quest = 2; s.beaconsLit = [];
    s.cart.x = 1815; s.cart.y = 1295; s.cart.angle = 0.44; s.cart.speed = 440;
    s.player.mounted = true; s.player.x = s.cart.x; s.player.y = s.cart.y - 6;
    s.prompt = "E — Step off the wind-cart";
    s.cam.x = 1905; s.cam.y = 1345;
    s.toast = "Lantern oil for the harbor — hold on!"; s.toastT = 99;
    for (let i = 0; i < 26; i++) {
      spawnParticle(s, s.cart.x - 40 - Math.random() * 130, s.cart.y + 16 + (Math.random() - 0.5) * 36, "dust");
    }
  } else if (name === "guardian") {
    s.quest = 4; s.beaconsLit = ["shrine", "windmill", "lighthouse"];
    s.player.x = 1538; s.player.y = 472; s.player.face = 1; s.player.swing = 0.55;
    s.player.hp = 82;
    s.cart.x = 1390; s.cart.y = 560; s.cart.angle = -0.7;
    s.guardian.state = "awake"; s.guardian.hp = 21;
    s.enemies[7].x = 1450; s.enemies[7].y = 430;
    s.enemies[2].x = 1680; s.enemies[2].y = 470;
    s.cam.x = 1640; s.cam.y = 278;
  } else if (name === "title") {
    s.mode = "title"; s.cam.x = 900; s.cam.y = 1000;
  }
  refreshObjective(1);
  s.routeTimer = 0;
  refreshObjective(1);
}
applyShot(shot);

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  draw();
  endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for automated play-testing in the browser console.
window.__emberVale = { get state() { return s; }, startGame };
