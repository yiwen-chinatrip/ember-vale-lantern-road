// Drawing the vale: terrain, landmarks, villagers, the traveler and the wind-cart.
import { WORLD, PALETTE, BEACONS, clamp, dist, hash2 } from "./config.js";

export function makeView(w, h, cam, scale) {
  return {
    w, h, scale,
    x: (wx) => (wx - cam.x) * scale + w / 2,
    y: (wy) => (wy - cam.y) * WORLD.squash * scale + h / 2,
    worldX: (sx) => (sx - w / 2) / scale + cam.x,
    worldY: (sy) => (sy - h / 2) / (WORLD.squash * scale) + cam.y,
  };
}

export function drawWorld(g, s, view) {
  const { w, h, scale } = view;
  g.fillStyle = "#2e7fa8"; g.fillRect(0, 0, w, h);
  const tw = WORLD.w * scale, th = WORLD.h * WORLD.squash * scale;
  g.drawImage(s.terrain, view.x(0), view.y(0), tw, th);
  drawRoute(g, s, view);
  drawPickups(g, s, view);
  drawObjectivePillar(g, s, view);

  const drawables = [];
  for (const p of s.props) {
    const sx = view.x(p.x), sy = view.y(p.y);
    if (sx < -180 || sx > w + 180 || sy < -240 || sy > h + 160) continue;
    drawables.push({ y: p.y, draw: () => drawProp(g, s, view, p) });
  }
  for (const lm of s.structures) {
    drawables.push({ y: lm.y, draw: () => drawStructure(g, s, view, lm) });
  }
  for (const npc of s.npcs) drawables.push({ y: npc.y, draw: () => drawNpc(g, s, view, npc) });
  for (const e of [...s.enemies, s.guardian]) {
    if (!e.dead) drawables.push({ y: e.y, draw: () => drawEnemy(g, s, view, e) });
  }
  drawables.push({ y: s.cart.y, draw: () => drawCart(g, s, view) });
  if (!s.player.mounted) drawables.push({ y: s.player.y, draw: () => drawPlayer(g, s, view) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawParticles(g, s, view);
  drawAmbience(g, s, view);
}

function drawRoute(g, s, view) {
  if (!s.route || s.route.length < 2) return;
  g.save();
  g.strokeStyle = "rgba(255,196,64,0.85)";
  g.lineWidth = Math.max(3, 5 * view.scale);
  g.lineCap = "round";
  g.setLineDash([2, 17]);
  g.lineDashOffset = -s.time * 42;
  g.beginPath();
  s.route.forEach(([x, y], i) => {
    const sx = view.x(x), sy = view.y(y);
    if (i === 0) g.moveTo(sx, sy); else g.lineTo(sx, sy);
  });
  g.stroke();
  g.restore();
}

function drawObjectivePillar(g, s, view) {
  const t = s.objective;
  if (!t) return;
  const sx = view.x(t.x), sy = view.y(t.y);
  if (sx < -80 || sx > view.w + 80 || sy < -320 || sy > view.h + 80) return;
  const pulse = 0.75 + Math.sin(s.time * 3.2) * 0.25;
  const grad = g.createLinearGradient(sx, sy - 260 * view.scale, sx, sy);
  grad.addColorStop(0, "rgba(255,205,80,0)");
  grad.addColorStop(1, `rgba(255,205,80,${0.34 * pulse})`);
  g.fillStyle = grad;
  const bw = 30 * view.scale * pulse;
  g.beginPath();
  g.moveTo(sx - bw * 0.35, sy - 260 * view.scale);
  g.lineTo(sx + bw * 0.35, sy - 260 * view.scale);
  g.lineTo(sx + bw, sy); g.lineTo(sx - bw, sy);
  g.closePath(); g.fill();
  g.save();
  g.translate(sx, sy - (92 + Math.sin(s.time * 3.2) * 8) * view.scale);
  g.rotate(Math.PI / 4);
  const r = 11 * view.scale;
  g.fillStyle = PALETTE.gold; g.strokeStyle = "#8a5a12"; g.lineWidth = 2;
  g.fillRect(-r, -r, r * 2, r * 2); g.strokeRect(-r, -r, r * 2, r * 2);
  g.restore();
  if (!s.npcs.some((n) => dist(n.x, n.y, t.x, t.y) < 140) && t.label !== "Thorn Guardian") {
    label(g, t.label, sx, Math.max(28, sy - 122 * view.scale), 15);
  }
}

export function label(g, text, x, y, size = 14, color = "#fff7e6") {
  g.save();
  g.font = `700 ${size}px Georgia, serif`;
  g.textAlign = "center"; g.textBaseline = "middle";
  const w = g.measureText(text).width + 18;
  g.fillStyle = "rgba(28,38,48,0.72)";
  roundRect(g, x - w / 2, y - size * 0.85, w, size * 1.7, size * 0.8); g.fill();
  g.fillStyle = color;
  g.fillText(text, x, y + 1);
  g.restore();
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function shadow(g, x, y, rx, ry, alpha = 0.24) {
  g.fillStyle = `rgba(24,44,32,${alpha})`;
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
}

function drawPickups(g, s, view) {
  const sc = view.scale;
  for (const sh of s.shards) {
    if (sh.taken) continue;
    const x = view.x(sh.x), y = view.y(sh.y) - (14 + Math.sin(s.time * 3 + sh.x) * 5) * sc;
    glow(g, x, y, 30 * sc, "rgba(255,140,50,0.55)");
    g.save(); g.translate(x, y); g.rotate(Math.sin(s.time * 2 + sh.y) * 0.35);
    g.fillStyle = "#ff8a3c"; g.strokeStyle = "#a34a12"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -15 * sc); g.lineTo(9 * sc, 4 * sc); g.lineTo(0, 15 * sc); g.lineTo(-9 * sc, 4 * sc);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#ffd9a0"; g.beginPath(); g.moveTo(0, -15 * sc); g.lineTo(4 * sc, 2 * sc); g.lineTo(-4 * sc, 2 * sc); g.closePath(); g.fill();
    g.restore();
  }
  for (const st of s.stars) {
    if (st.taken) continue;
    const x = view.x(st.x), y = view.y(st.y) - (18 + Math.sin(s.time * 2.4 + st.x * 0.1) * 5) * sc;
    if (x < -40 || x > view.w + 40 || y < -40 || y > view.h + 40) continue;
    glow(g, x, y, 24 * sc, "rgba(255,220,110,0.5)");
    star(g, x, y, 12 * sc, "#ffe27a", "#b8860b");
  }
  for (const ch of s.chests) {
    const x = view.x(ch.x), y = view.y(ch.y);
    shadow(g, x, y + 4 * sc, 24 * sc, 8 * sc);
    g.fillStyle = ch.opened ? "#7a5a38" : "#96683c";
    roundRect(g, x - 22 * sc, y - 18 * sc, 44 * sc, 24 * sc, 5 * sc); g.fill();
    g.fillStyle = ch.opened ? "#5d4429" : "#b07f49";
    roundRect(g, x - 22 * sc, y - (ch.opened ? 34 : 27) * sc, 44 * sc, 13 * sc, 6 * sc); g.fill();
    if (!ch.opened) {
      g.fillStyle = PALETTE.gold;
      roundRect(g, x - 5 * sc, y - 18 * sc, 10 * sc, 13 * sc, 3 * sc); g.fill();
      glow(g, x, y - 14 * sc, 26 * sc, "rgba(255,210,90,0.35)");
    }
  }
}

function star(g, x, y, r, fill, stroke) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + i * Math.PI / 5;
    const rad = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath(); g.fillStyle = fill; g.fill();
  g.strokeStyle = stroke; g.lineWidth = 1.6; g.stroke();
}

function glow(g, x, y, r, color) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color); grad.addColorStop(1, "rgba(255,200,80,0)");
  g.fillStyle = grad;
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}

function drawProp(g, s, view, p) {
  const x = view.x(p.x), y = view.y(p.y), sc = view.scale * p.s;
  if (p.kind === "tree" || p.kind === "pine") return drawTree(g, x, y, sc, p);
  if (p.kind === "rock") {
    shadow(g, x, y + 3 * sc, 20 * sc, 7 * sc, 0.18);
    g.fillStyle = p.hue > 0.5 ? "#93a0a8" : "#7f8d96";
    g.beginPath();
    g.moveTo(x - 20 * sc, y); g.lineTo(x - 10 * sc, y - 20 * sc); g.lineTo(x + 6 * sc, y - 26 * sc);
    g.lineTo(x + 20 * sc, y - 8 * sc); g.lineTo(x + 14 * sc, y); g.closePath(); g.fill();
    g.fillStyle = "rgba(255,255,255,0.35)";
    g.beginPath(); g.moveTo(x - 10 * sc, y - 20 * sc); g.lineTo(x + 6 * sc, y - 26 * sc); g.lineTo(x + 8 * sc, y - 12 * sc); g.closePath(); g.fill();
    return;
  }
  if (p.kind === "lamp") {
    shadow(g, x, y + 2, 12 * sc, 4 * sc, 0.2);
    g.strokeStyle = "#4c3a26"; g.lineWidth = 4 * sc; g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 52 * sc); g.stroke();
    glow(g, x, y - 58 * sc, 34 * sc, "rgba(255,190,80,0.55)");
    g.fillStyle = "#ffcf7a"; g.strokeStyle = "#6b4a1f"; g.lineWidth = 2;
    roundRect(g, x - 7 * sc, y - 68 * sc, 14 * sc, 18 * sc, 4 * sc); g.fill(); g.stroke();
    g.fillStyle = "#6b4a1f";
    g.beginPath(); g.moveTo(x - 10 * sc, y - 68 * sc); g.lineTo(x, y - 78 * sc); g.lineTo(x + 10 * sc, y - 68 * sc); g.closePath(); g.fill();
    return;
  }
  if (p.kind === "house") return drawHouse(g, s, x, y, view.scale, p.house);
}

function drawTree(g, x, y, sc, p) {
  const sway = Math.sin(performance.now() / 1400 + p.x * 0.05) * 2 * sc;
  shadow(g, x + 8 * sc, y + 4 * sc, 30 * sc, 10 * sc, 0.2);
  g.fillStyle = "#6b4a2f";
  g.fillRect(x - 4 * sc, y - 34 * sc, 8 * sc, 36 * sc);
  if (p.kind === "pine") {
    const greens = ["#2f6b46", "#357550", "#2a5f3e"];
    for (let i = 0; i < 3; i++) {
      g.fillStyle = greens[i];
      const w = (40 - i * 10) * sc, top = y - (58 + i * 30) * sc;
      g.beginPath();
      g.moveTo(x - w + sway, top + 44 * sc); g.lineTo(x + sway, top); g.lineTo(x + w + sway, top + 44 * sc);
      g.closePath(); g.fill();
    }
    return;
  }
  const autumn = p.hue > 0.88;
  const cols = autumn ? ["#d97b36", "#e08a3e", "#c96a2e"] : ["#3e7d3a", "#4c8f42", "#357035"];
  const blobs = [[0, -78, 36], [-28, -58, 27], [28, -58, 27], [-12, -92, 26], [16, -94, 24]];
  blobs.forEach(([bx, by, r], i) => {
    g.fillStyle = cols[i % 3];
    g.beginPath(); g.arc(x + (bx + sway) * sc, y + by * sc, r * sc, 0, 7); g.fill();
  });
  g.fillStyle = "rgba(255,255,220,0.28)";
  g.beginPath(); g.arc(x + (-12 + sway) * sc, y - 92 * sc, 15 * sc, 0, 7); g.fill();
  if (p.hue > 0.55 && p.hue <= 0.88) {
    g.fillStyle = "#e4573d";
    for (let i = 0; i < 6; i++) {
      const a = hash2(p.x + i, p.y) * 6.28, r = (14 + hash2(i, p.x) * 22) * sc;
      g.beginPath(); g.arc(x + Math.cos(a) * r, y - 72 * sc + Math.sin(a) * r * 0.7, 3.2 * sc, 0, 7); g.fill();
    }
  }
}

function drawHouse(g, s, x, y, sc, house) {
  const w = house.w * sc, h = house.h * sc;
  shadow(g, x + 10 * sc, y + 6 * sc, w * 0.62, 14 * sc, 0.22);
  g.fillStyle = house.wall;
  roundRect(g, x - w / 2, y - h, w, h, 5 * sc); g.fill();
  g.strokeStyle = "rgba(110,80,45,0.5)"; g.lineWidth = 2; g.stroke();
  // timber beams
  g.strokeStyle = "rgba(122,84,45,0.65)"; g.lineWidth = 4 * sc;
  g.beginPath();
  g.moveTo(x - w / 2, y - h * 0.52); g.lineTo(x + w / 2, y - h * 0.52);
  g.moveTo(x - w * 0.28, y - h); g.lineTo(x - w * 0.28, y);
  g.moveTo(x + w * 0.28, y - h); g.lineTo(x + w * 0.28, y);
  g.stroke();
  // roof
  g.fillStyle = house.roof;
  g.beginPath();
  g.moveTo(x - w * 0.62, y - h + 6 * sc);
  g.lineTo(x, y - h - h * 0.52);
  g.lineTo(x + w * 0.62, y - h + 6 * sc);
  g.closePath(); g.fill();
  g.fillStyle = "rgba(255,255,255,0.18)";
  g.beginPath();
  g.moveTo(x, y - h - h * 0.52); g.lineTo(x + w * 0.62, y - h + 6 * sc); g.lineTo(x + w * 0.2, y - h + 6 * sc);
  g.closePath(); g.fill();
  // chimney smoke
  const puff = (s.time * 0.35 + house.x * 0.01) % 1;
  g.fillStyle = `rgba(255,255,255,${0.5 * (1 - puff)})`;
  g.beginPath(); g.arc(x + w * 0.3 + puff * 18 * sc, y - h - h * 0.42 - puff * 42 * sc, (6 + puff * 10) * sc, 0, 7); g.fill();
  g.fillStyle = "#8a7a68"; g.fillRect(x + w * 0.26, y - h - h * 0.48, 13 * sc, 26 * sc);
  // door and glowing windows
  g.fillStyle = "#6b4a2f";
  roundRect(g, x - 13 * sc, y - 42 * sc, 26 * sc, 42 * sc, 10 * sc); g.fill();
  g.fillStyle = PALETTE.gold;
  g.beginPath(); g.arc(x + 7 * sc, y - 21 * sc, 3 * sc, 0, 7); g.fill();
  for (const wx of [-w * 0.34, w * 0.34]) {
    glow(g, x + wx, y - h * 0.62, 24 * sc, "rgba(255,200,90,0.4)");
    g.fillStyle = "#ffd98a"; g.strokeStyle = "#7a5a34"; g.lineWidth = 2.5 * sc;
    roundRect(g, x + wx - 11 * sc, y - h * 0.62 - 13 * sc, 22 * sc, 26 * sc, 4 * sc); g.fill(); g.stroke();
    g.beginPath();
    g.moveTo(x + wx, y - h * 0.62 - 13 * sc); g.lineTo(x + wx, y - h * 0.62 + 13 * sc);
    g.moveTo(x + wx - 11 * sc, y - h * 0.62); g.lineTo(x + wx + 11 * sc, y - h * 0.62);
    g.stroke();
  }
  if (house.hall) label(g, "Emberwick Hall", x, y - h - h * 0.62, 14);
}

function drawStructure(g, s, view, lm) {
  const x = view.x(lm.x), y = view.y(lm.y), sc = view.scale;
  if (x < -320 || x > view.w + 320 || y < -420 || y > view.h + 200) return;
  if (lm.id === "windmill") return drawWindmill(g, s, x, y, sc);
  if (lm.id === "lighthouse") return drawLighthouse(g, s, x, y, sc);
  if (lm.id === "shrine") return drawShrine(g, s, x, y, sc);
  if (lm.id === "ruin") return drawRuin(g, s, x, y, sc);
  if (lm.id === "fountain") return drawFountain(g, s, x, y, sc);
  if (lm.id === "boats") return drawBoats(g, s, x, y, sc);
}

function beaconFlame(g, s, x, y, sc, lit) {
  if (lit) glow(g, x, y, 90 * sc, "rgba(255,170,60,0.65)");
  const flick = Math.sin(s.time * 9 + x) * 3 * sc;
  g.fillStyle = lit ? "#ff9a3c" : "#8b98a3";
  g.beginPath();
  g.moveTo(x, y - (lit ? 34 : 12) * sc + flick);
  g.quadraticCurveTo(x + 12 * sc, y - 8 * sc, x + 7 * sc, y + 4 * sc);
  g.quadraticCurveTo(x, y + 10 * sc, x - 7 * sc, y + 4 * sc);
  g.quadraticCurveTo(x - 12 * sc, y - 8 * sc, x, y - (lit ? 34 : 12) * sc + flick);
  g.fill();
  if (lit) {
    g.fillStyle = "#ffe6a8";
    g.beginPath(); g.ellipse(x, y - 6 * sc, 5 * sc, 11 * sc, 0, 0, 7); g.fill();
  }
}

function drawWindmill(g, s, x, y, sc) {
  shadow(g, x + 16 * sc, y + 8 * sc, 74 * sc, 18 * sc, 0.22);
  g.fillStyle = "#e8dcc0";
  g.beginPath();
  g.moveTo(x - 46 * sc, y); g.lineTo(x - 30 * sc, y - 168 * sc);
  g.lineTo(x + 30 * sc, y - 168 * sc); g.lineTo(x + 46 * sc, y);
  g.closePath(); g.fill();
  g.strokeStyle = "rgba(110,80,45,0.55)"; g.lineWidth = 3 * sc;
  for (const t of [0.3, 0.55, 0.8]) {
    const yy = y - 168 * sc * t, ww = (46 - 16 * t) * sc;
    g.beginPath(); g.moveTo(x - ww, yy); g.lineTo(x + ww, yy); g.stroke();
  }
  g.fillStyle = "#8c4a63";
  g.beginPath();
  g.moveTo(x - 44 * sc, y - 164 * sc); g.lineTo(x, y - 212 * sc); g.lineTo(x + 44 * sc, y - 164 * sc);
  g.closePath(); g.fill();
  g.fillStyle = "#6b4a2f";
  roundRect(g, x - 14 * sc, y - 48 * sc, 28 * sc, 48 * sc, 12 * sc); g.fill();
  g.fillStyle = "#ffd98a";
  roundRect(g, x - 10 * sc, y - 118 * sc, 20 * sc, 24 * sc, 4 * sc); g.fill();
  // sails
  const hubY = y - 186 * sc;
  g.save(); g.translate(x, hubY); g.rotate(s.time * 0.55);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    g.strokeStyle = "#6b4a2f"; g.lineWidth = 6 * sc; g.lineCap = "round";
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -104 * sc); g.stroke();
    g.fillStyle = "rgba(250,240,214,0.94)";
    g.beginPath();
    g.moveTo(4 * sc, -30 * sc); g.lineTo(38 * sc, -44 * sc);
    g.lineTo(38 * sc, -102 * sc); g.lineTo(4 * sc, -102 * sc);
    g.closePath(); g.fill();
    g.strokeStyle = "rgba(140,105,60,0.6)"; g.lineWidth = 2; g.stroke();
  }
  g.restore();
  g.fillStyle = "#6b4a2f";
  g.beginPath(); g.arc(x, hubY, 10 * sc, 0, 7); g.fill();
  beaconFlame(g, s, x + 70 * sc, y - 40 * sc, sc, s.beaconsLit.includes("windmill"));
  g.strokeStyle = "#5d4429"; g.lineWidth = 5 * sc;
  g.beginPath(); g.moveTo(x + 70 * sc, y); g.lineTo(x + 70 * sc, y - 34 * sc); g.stroke();
  label(g, "Gale Windmill", x, y - 238 * sc, 15);
}

function drawLighthouse(g, s, x, y, sc) {
  const lit = s.beaconsLit.includes("lighthouse");
  shadow(g, x + 18 * sc, y + 8 * sc, 66 * sc, 16 * sc, 0.22);
  if (lit) {
    const ang = s.time * 0.5;
    const grad = g.createLinearGradient(x, y - 238 * sc, x + Math.cos(ang) * 520 * sc, y - 238 * sc + Math.sin(ang) * 190 * sc);
    grad.addColorStop(0, "rgba(255,230,150,0.5)"); grad.addColorStop(1, "rgba(255,230,150,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x, y - 238 * sc);
    g.lineTo(x + Math.cos(ang - 0.09) * 540 * sc, y - 238 * sc + Math.sin(ang - 0.09) * 220 * sc);
    g.lineTo(x + Math.cos(ang + 0.09) * 540 * sc, y - 238 * sc + Math.sin(ang + 0.09) * 220 * sc);
    g.closePath(); g.fill();
  }
  for (let i = 0; i < 5; i++) {
    const t0 = i / 5, t1 = (i + 1) / 5;
    const w0 = (52 - 22 * t0) * sc, w1 = (52 - 22 * t1) * sc;
    g.fillStyle = i % 2 ? "#f3ead8" : "#c7503c";
    g.beginPath();
    g.moveTo(x - w0, y - 218 * sc * t0); g.lineTo(x - w1, y - 218 * sc * t1);
    g.lineTo(x + w1, y - 218 * sc * t1); g.lineTo(x + w0, y - 218 * sc * t0);
    g.closePath(); g.fill();
  }
  g.fillStyle = "#33424f";
  g.fillRect(x - 38 * sc, y - 232 * sc, 76 * sc, 14 * sc);
  glow(g, x, y - 248 * sc, (lit ? 90 : 36) * sc, "rgba(255,220,120,0.7)");
  g.fillStyle = lit ? "#ffe9a8" : "#c8d4da";
  roundRect(g, x - 22 * sc, y - 266 * sc, 44 * sc, 36 * sc, 6 * sc); g.fill();
  g.strokeStyle = "#33424f"; g.lineWidth = 4 * sc; g.stroke();
  g.fillStyle = "#33424f";
  g.beginPath();
  g.moveTo(x - 30 * sc, y - 266 * sc); g.lineTo(x, y - 300 * sc); g.lineTo(x + 30 * sc, y - 266 * sc);
  g.closePath(); g.fill();
  g.fillStyle = "#5d3a26";
  roundRect(g, x - 13 * sc, y - 44 * sc, 26 * sc, 44 * sc, 11 * sc); g.fill();
  label(g, "Dawn Lighthouse", x, y - 326 * sc, 15);
}

function drawShrine(g, s, x, y, sc) {
  const lit = s.beaconsLit.includes("shrine");
  shadow(g, x, y + 8 * sc, 84 * sc, 18 * sc, 0.2);
  g.fillStyle = "#b9c2b2";
  g.beginPath(); g.ellipse(x, y, 88 * sc, 34 * sc, 0, 0, 7); g.fill();
  g.fillStyle = "#a7b39c";
  g.beginPath(); g.ellipse(x, y - 8 * sc, 66 * sc, 25 * sc, 0, 0, 7); g.fill();
  for (const dx of [-52, 52]) {
    g.fillStyle = "#8d9a8c";
    roundRect(g, x + (dx - 11) * sc, y - 104 * sc, 22 * sc, 104 * sc, 6 * sc); g.fill();
    g.fillStyle = "#6f8f5f";
    g.beginPath(); g.arc(x + dx * sc, y - 104 * sc, 17 * sc, 0, 7); g.fill();
  }
  g.fillStyle = "#7d8d7c";
  roundRect(g, x - 66 * sc, y - 126 * sc, 132 * sc, 20 * sc, 8 * sc); g.fill();
  g.fillStyle = "#5d7a52";
  for (let i = 0; i < 7; i++) {
    g.beginPath(); g.arc(x + (-54 + i * 18) * sc, y - 128 * sc, 11 * sc, 0, 7); g.fill();
  }
  // offering bowl with the beacon flame
  g.fillStyle = "#5d4a34";
  g.beginPath(); g.ellipse(x, y - 34 * sc, 30 * sc, 12 * sc, 0, 0, 7); g.fill();
  g.fillRect(x - 6 * sc, y - 34 * sc, 12 * sc, 30 * sc);
  beaconFlame(g, s, x, y - 44 * sc, sc * 1.15, lit);
  label(g, "Moss Shrine", x, y - 152 * sc, 15);
}

function drawRuin(g, s, x, y, sc) {
  shadow(g, x, y + 14 * sc, 190 * sc, 42 * sc, 0.24);
  g.fillStyle = "#9aa39b";
  g.beginPath(); g.ellipse(x, y + 6 * sc, 196 * sc, 66 * sc, 0, 0, 7); g.fill();
  g.fillStyle = "#8b968e";
  g.beginPath(); g.ellipse(x, y, 160 * sc, 52 * sc, 0, 0, 7); g.fill();
  g.strokeStyle = "rgba(70,84,76,0.6)"; g.lineWidth = 3 * sc;
  for (const r of [70, 116, 152]) {
    g.beginPath(); g.ellipse(x, y, r * sc, r * 0.34 * sc, 0, 0, 7); g.stroke();
  }
  const pillars = [[-150, -30, 150], [-96, -58, 196], [96, -58, 168], [150, -30, 118], [-170, 26, 82], [170, 26, 96]];
  for (const [dx, dy, hgt] of pillars) {
    g.fillStyle = "#aeb8ac";
    roundRect(g, x + (dx - 17) * sc, y + (dy - hgt) * sc, 34 * sc, hgt * sc, 7 * sc); g.fill();
    g.fillStyle = "#98a496";
    g.fillRect(x + (dx - 21) * sc, y + (dy - hgt) * sc, 42 * sc, 14 * sc);
    g.fillStyle = "#5d7a52";
    g.beginPath(); g.arc(x + dx * sc, y + (dy - hgt - 4) * sc, 16 * sc, 0, 7); g.fill();
    g.strokeStyle = "rgba(80,96,84,0.7)"; g.lineWidth = 2.5 * sc;
    g.beginPath();
    g.moveTo(x + dx * sc, y + (dy - hgt + 16) * sc);
    g.quadraticCurveTo(x + (dx + 14) * sc, y + (dy - hgt * 0.55) * sc, x + (dx - 6) * sc, y + (dy - 12) * sc);
    g.stroke();
  }
  // broken arch
  g.strokeStyle = "#aeb8ac"; g.lineWidth = 24 * sc; g.lineCap = "round";
  g.beginPath(); g.arc(x, y - 60 * sc, 104 * sc, Math.PI * 1.04, Math.PI * 1.62); g.stroke();
  g.beginPath(); g.arc(x, y - 60 * sc, 104 * sc, Math.PI * 1.78, Math.PI * 1.98); g.stroke();
}

function drawFountain(g, s, x, y, sc) {
  shadow(g, x, y + 8 * sc, 56 * sc, 15 * sc, 0.2);
  g.fillStyle = "#a8b6ba";
  g.beginPath(); g.ellipse(x, y, 54 * sc, 22 * sc, 0, 0, 7); g.fill();
  g.fillStyle = "#57a8c4";
  g.beginPath(); g.ellipse(x, y - 4 * sc, 44 * sc, 16 * sc, 0, 0, 7); g.fill();
  g.fillStyle = "#93a6ab";
  g.fillRect(x - 6 * sc, y - 58 * sc, 12 * sc, 54 * sc);
  g.beginPath(); g.ellipse(x, y - 58 * sc, 24 * sc, 9 * sc, 0, 0, 7); g.fill();
  g.strokeStyle = "rgba(190,235,250,0.9)"; g.lineWidth = 3 * sc; g.lineCap = "round";
  for (const side of [-1, 1]) {
    const wob = Math.sin(s.time * 6 + side) * 2 * sc;
    g.beginPath();
    g.moveTo(x + side * 8 * sc, y - 66 * sc);
    g.quadraticCurveTo(x + side * 30 * sc, y - 52 * sc + wob, x + side * 36 * sc, y - 8 * sc);
    g.stroke();
  }
  glow(g, x, y - 70 * sc, 30 * sc, "rgba(160,225,250,0.45)");
}

function drawBoats(g, s, x, y, sc) {
  const boats = [[-40, 30, "#c7503c"], [90, 86, "#31597e"], [170, -6, "#2f6f6a"]];
  for (const [dx, dy, color] of boats) {
    const bx = x + dx * sc, by = y + dy * sc + Math.sin(s.time * 1.6 + dx) * 3 * sc;
    shadow(g, bx, by + 16 * sc, 52 * sc, 12 * sc, 0.18);
    g.fillStyle = "#7a5636";
    g.beginPath();
    g.moveTo(bx - 52 * sc, by); g.lineTo(bx + 52 * sc, by);
    g.lineTo(bx + 34 * sc, by + 24 * sc); g.lineTo(bx - 34 * sc, by + 24 * sc);
    g.closePath(); g.fill();
    g.fillStyle = color; g.fillRect(bx - 52 * sc, by - 7 * sc, 104 * sc, 9 * sc);
    g.strokeStyle = "#5d4429"; g.lineWidth = 4 * sc;
    g.beginPath(); g.moveTo(bx, by); g.lineTo(bx, by - 74 * sc); g.stroke();
    g.fillStyle = "rgba(250,240,214,0.96)";
    g.beginPath();
    g.moveTo(bx + 3 * sc, by - 72 * sc); g.lineTo(bx + 40 * sc, by - 8 * sc); g.lineTo(bx + 3 * sc, by - 8 * sc);
    g.closePath(); g.fill();
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(bx, by - 74 * sc); g.lineTo(bx + 20 * sc, by - 66 * sc); g.lineTo(bx, by - 58 * sc);
    g.closePath(); g.fill();
  }
}

function drawNpc(g, s, view, npc) {
  const x = view.x(npc.x), y = view.y(npc.y), sc = view.scale;
  const bob = Math.sin(npc.phase * 3) * 1.6 * sc;
  shadow(g, x, y + 3 * sc, 17 * sc, 6 * sc);
  g.fillStyle = npc.robe;
  g.beginPath();
  g.moveTo(x - 15 * sc, y); g.quadraticCurveTo(x - 13 * sc, y - 34 * sc + bob, x, y - 40 * sc + bob);
  g.quadraticCurveTo(x + 13 * sc, y - 34 * sc + bob, x + 15 * sc, y);
  g.closePath(); g.fill();
  g.fillStyle = "rgba(255,255,255,0.22)";
  g.fillRect(x - 3 * sc, y - 38 * sc + bob, 6 * sc, 36 * sc);
  g.fillStyle = "#f2c79b";
  g.beginPath(); g.arc(x, y - 47 * sc + bob, 11 * sc, 0, 7); g.fill();
  g.fillStyle = npc.id === "elder" ? "#e8e4da" : "#5d4429";
  g.beginPath(); g.arc(x, y - 51 * sc + bob, 11 * sc, Math.PI, 0); g.fill();
  if (npc.id === "elder") {
    g.fillStyle = "#e8e4da";
    g.beginPath(); g.ellipse(x, y - 36 * sc + bob, 7 * sc, 11 * sc, 0, 0, 7); g.fill();
    g.strokeStyle = "#6b4a2f"; g.lineWidth = 3.5 * sc; g.lineCap = "round";
    g.beginPath(); g.moveTo(x + 16 * sc, y); g.lineTo(x + 18 * sc, y - 52 * sc); g.stroke();
    glow(g, x + 18 * sc, y - 58 * sc, 26 * sc, "rgba(255,190,80,0.6)");
    g.fillStyle = "#ffcf7a";
    roundRect(g, x + 12 * sc, y - 66 * sc, 12 * sc, 15 * sc, 4 * sc); g.fill();
  }
  if (dist(s.player.x, s.player.y, npc.x, npc.y) < 330) label(g, npc.name, x, y - 76 * sc, 13);
}

function drawEnemy(g, s, view, e) {
  const x = view.x(e.x), y = view.y(e.y), sc = view.scale;
  const flash = e.hurt > 0.4;
  if (e.kind === "guardian") return drawGuardian(g, s, x, y, sc, e, flash);
  const squash = 1 + Math.sin(e.phase * 7) * 0.1;
  shadow(g, x, y + 3 * sc, 22 * sc, 7 * sc);
  if (e.kind === "slime") {
    g.fillStyle = flash ? "#ffffff" : "#69b84f";
    g.beginPath();
    g.ellipse(x, y - 17 * sc * squash, 24 * sc, 19 * sc * squash, 0, Math.PI, 0);
    g.lineTo(x + 24 * sc, y); g.lineTo(x - 24 * sc, y);
    g.closePath(); g.fill();
    g.fillStyle = "rgba(255,255,255,0.4)";
    g.beginPath(); g.ellipse(x - 8 * sc, y - 28 * sc * squash, 8 * sc, 5 * sc, -0.5, 0, 7); g.fill();
    // thorn sprout
    g.strokeStyle = "#3d6b34"; g.lineWidth = 3 * sc; g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y - 35 * sc * squash); g.quadraticCurveTo(x + 4 * sc, y - 48 * sc, x + 12 * sc, y - 50 * sc); g.stroke();
    g.fillStyle = "#4c8f42";
    g.beginPath(); g.ellipse(x + 14 * sc, y - 51 * sc, 8 * sc, 4.5 * sc, -0.6, 0, 7); g.fill();
  } else {
    const hover = Math.sin(e.phase * 4.4) * 6 * sc;
    g.fillStyle = flash ? "#ffffff" : "#7a4a8c";
    g.beginPath(); g.ellipse(x, y - 30 * sc + hover, 19 * sc, 23 * sc, 0, 0, 7); g.fill();
    g.fillStyle = flash ? "#eee" : "#5d3670";
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + e.phase * 0.7;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * 15 * sc, y - 30 * sc + hover + Math.sin(a) * 19 * sc);
      g.lineTo(x + Math.cos(a) * 30 * sc, y - 30 * sc + hover + Math.sin(a) * 34 * sc);
      g.lineTo(x + Math.cos(a + 0.4) * 15 * sc, y - 30 * sc + hover + Math.sin(a + 0.4) * 19 * sc);
      g.closePath(); g.fill();
    }
    glow(g, x, y - 30 * sc + hover, 34 * sc, "rgba(170,110,220,0.4)");
  }
  // eyes
  const ey = e.kind === "slime" ? y - 18 * sc : y - 34 * sc + Math.sin(e.phase * 4.4) * 6 * sc;
  g.fillStyle = "#22303c";
  g.beginPath(); g.arc(x - 7 * sc, ey, 3.2 * sc, 0, 7); g.arc(x + 7 * sc, ey, 3.2 * sc, 0, 7); g.fill();
  if (e.hp < e.maxHp) {
    g.fillStyle = "rgba(28,38,48,0.7)";
    roundRect(g, x - 20 * sc, y - 58 * sc, 40 * sc, 6 * sc, 3 * sc); g.fill();
    g.fillStyle = "#e4573d";
    roundRect(g, x - 19 * sc, y - 57 * sc, 38 * sc * clamp(e.hp / e.maxHp, 0, 1), 4 * sc, 2 * sc); g.fill();
  }
}

function drawGuardian(g, s, x, y, sc, e, flash) {
  const awake = e.state === "awake" || dist(s.player.x, s.player.y, e.x, e.y) < 430;
  const sway = Math.sin(e.phase * 1.7) * 4 * sc;
  shadow(g, x, y + 10 * sc, 74 * sc, 20 * sc, 0.3);
  // root feet
  g.strokeStyle = "#4c3a26"; g.lineWidth = 13 * sc; g.lineCap = "round";
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + side * 22 * sc, y - 46 * sc);
    g.quadraticCurveTo(x + side * 52 * sc, y - 18 * sc, x + side * 66 * sc, y + 4 * sc);
    g.stroke();
  }
  // trunk body
  g.fillStyle = flash ? "#f5efe2" : "#6b4a2f";
  g.beginPath();
  g.moveTo(x - 44 * sc, y - 30 * sc);
  g.quadraticCurveTo(x - 52 * sc, y - 120 * sc, x - 26 * sc + sway, y - 168 * sc);
  g.lineTo(x + 26 * sc + sway, y - 168 * sc);
  g.quadraticCurveTo(x + 52 * sc, y - 120 * sc, x + 44 * sc, y - 30 * sc);
  g.closePath(); g.fill();
  g.strokeStyle = "rgba(60,40,22,0.6)"; g.lineWidth = 4 * sc;
  for (const dx of [-22, 0, 22]) {
    g.beginPath();
    g.moveTo(x + dx * sc, y - 44 * sc);
    g.quadraticCurveTo(x + (dx + 8) * sc, y - 104 * sc, x + (dx * 0.7 + sway / sc) * sc, y - 156 * sc);
    g.stroke();
  }
  // thorn arms
  g.strokeStyle = flash ? "#e8dcc0" : "#5d4429"; g.lineWidth = 15 * sc;
  for (const side of [-1, 1]) {
    const reach = awake ? Math.sin(e.phase * 2.6 + side) * 16 * sc : 0;
    g.beginPath();
    g.moveTo(x + side * 38 * sc, y - 138 * sc);
    g.quadraticCurveTo(x + side * 92 * sc, y - 112 * sc + reach, x + side * 104 * sc, y - 52 * sc + reach);
    g.stroke();
    g.strokeStyle = "#3d6b34"; g.lineWidth = 5 * sc;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(x + side * (86 + i * 8) * sc, y - (76 - i * 14) * sc + reach);
      g.lineTo(x + side * (106 + i * 10) * sc, y - (62 - i * 14) * sc + reach);
      g.stroke();
    }
    g.strokeStyle = flash ? "#e8dcc0" : "#5d4429"; g.lineWidth = 15 * sc;
  }
  // canopy crown with antler branches
  const cols = ["#3d6b34", "#4c7d3e", "#35602e"];
  [[0, -206, 58], [-48, -184, 42], [48, -184, 42], [-20, -230, 40], [24, -232, 38]].forEach(([bx, by, r], i) => {
    g.fillStyle = flash ? "#dfe8d2" : cols[i % 3];
    g.beginPath(); g.arc(x + bx * sc + sway, y + by * sc, r * sc, 0, 7); g.fill();
  });
  g.strokeStyle = "#4c3a26"; g.lineWidth = 7 * sc;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + side * 30 * sc + sway, y - 196 * sc);
    g.quadraticCurveTo(x + side * 72 * sc + sway, y - 238 * sc, x + side * 84 * sc + sway, y - 282 * sc);
    g.stroke();
    g.lineWidth = 5 * sc;
    g.beginPath();
    g.moveTo(x + side * 62 * sc + sway, y - 228 * sc);
    g.lineTo(x + side * 96 * sc + sway, y - 248 * sc);
    g.stroke();
    g.lineWidth = 7 * sc;
  }
  // ember heart and eyes
  glow(g, x, y - 112 * sc, 52 * sc, "rgba(255,130,50,0.65)");
  g.fillStyle = "#ff8a3c";
  g.beginPath(); g.ellipse(x, y - 112 * sc, 13 * sc, 18 * sc, 0, 0, 7); g.fill();
  g.fillStyle = "#ffe6a8";
  g.beginPath(); g.ellipse(x, y - 112 * sc, 6 * sc, 10 * sc, 0, 0, 7); g.fill();
  if (awake) {
    glow(g, x - 16 * sc + sway, y - 162 * sc, 20 * sc, "rgba(255,160,60,0.8)");
    glow(g, x + 16 * sc + sway, y - 162 * sc, 20 * sc, "rgba(255,160,60,0.8)");
    g.fillStyle = "#ffb35c";
    g.beginPath();
    g.arc(x - 16 * sc + sway, y - 162 * sc, 5 * sc, 0, 7);
    g.arc(x + 16 * sc + sway, y - 162 * sc, 5 * sc, 0, 7);
    g.fill();
  }
}

function drawCart(g, s, view) {
  const cart = s.cart;
  const x = view.x(cart.x), y = view.y(cart.y), sc = view.scale;
  const flip = Math.cos(cart.angle) >= 0 ? 1 : -1;
  const tilt = Math.sin(cart.angle) * 0.16;
  shadow(g, x, y + 14 * sc, 62 * sc, 16 * sc, 0.26);
  g.save();
  g.translate(x, y); g.scale(flip * sc, sc); g.rotate(tilt * flip);
  // wheels
  for (const wx of [-34, 36]) {
    g.save(); g.translate(wx, 8); g.rotate(cart.wheel * flip);
    g.strokeStyle = "#5d4429"; g.lineWidth = 5;
    g.beginPath(); g.arc(0, 0, 17, 0, 7); g.stroke();
    g.lineWidth = 3.5;
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 4);
      g.beginPath(); g.moveTo(-16, 0); g.lineTo(16, 0); g.stroke();
    }
    g.restore();
    g.fillStyle = "#8a6844";
    g.beginPath(); g.arc(wx, 8, 5, 0, 7); g.fill();
  }
  // bed and cargo
  g.fillStyle = "#96683c";
  roundRect(g, -52, -16, 104, 24, 6); g.fill();
  g.strokeStyle = "rgba(90,60,30,0.7)"; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = "#b07f49"; g.fillRect(-52, -16, 104, 7);
  g.fillStyle = "#c7503c"; roundRect(g, -46, -34, 30, 20, 4); g.fill();
  g.fillStyle = "#d9b45c"; roundRect(g, -40, -48, 24, 16, 4); g.fill();
  // lantern-oil barrel
  g.fillStyle = "#7a5636";
  g.beginPath(); g.ellipse(38, -28, 15, 17, 0, 0, 7); g.fill();
  g.strokeStyle = "#4c3a26"; g.lineWidth = 3;
  g.beginPath(); g.ellipse(38, -36, 14, 5, 0, 0, Math.PI); g.stroke();
  g.beginPath(); g.ellipse(38, -20, 14, 5, 0, 0, Math.PI); g.stroke();
  // mast and sail
  g.strokeStyle = "#5d4429"; g.lineWidth = 5; g.lineCap = "round";
  g.beginPath(); g.moveTo(2, -14); g.lineTo(2, -118); g.stroke();
  const billow = 10 + Math.abs(cart.speed) * 0.045 + Math.sin(s.time * 3) * 3;
  g.fillStyle = "rgba(250,240,214,0.97)";
  g.beginPath();
  g.moveTo(6, -114);
  g.quadraticCurveTo(-34 - billow, -82, -40 - billow * 0.6, -34);
  g.lineTo(6, -34);
  g.closePath(); g.fill();
  g.strokeStyle = "rgba(160,120,70,0.65)"; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = "#ff8a3c";
  g.beginPath(); g.arc(-16 - billow * 0.4, -72, 10, 0, 7); g.fill();
  g.fillStyle = "#ffe6a8";
  g.beginPath(); g.arc(-16 - billow * 0.4, -72, 4.5, 0, 7); g.fill();
  // pennant
  g.fillStyle = "#c7503c";
  g.beginPath();
  g.moveTo(2, -118); g.lineTo(30 + Math.sin(s.time * 7) * 4, -111); g.lineTo(2, -104);
  g.closePath(); g.fill();
  // front lantern
  glow(g, 56, -30, 30, "rgba(255,190,80,0.6)");
  g.fillStyle = "#ffcf7a"; g.strokeStyle = "#6b4a1f"; g.lineWidth = 2;
  roundRect(g, 50, -40, 13, 17, 4); g.fill(); g.stroke();
  if (s.player.mounted) drawDriver(g, s);
  g.restore();
  if (!s.player.mounted && dist(s.player.x, s.player.y, cart.x, cart.y) < 360) {
    label(g, "Wind-cart", x, y - 142 * sc, 13);
  }
}

function drawDriver(g, s) {
  // seated traveler, drawn in cart space
  g.fillStyle = "#1f7a78";
  g.beginPath();
  g.moveTo(-8, -14); g.quadraticCurveTo(-10, -40, 2, -46);
  g.quadraticCurveTo(14, -40, 13, -14); g.closePath(); g.fill();
  g.fillStyle = "#f2c79b";
  g.beginPath(); g.arc(2, -54, 11, 0, 7); g.fill();
  g.fillStyle = "#1f7a78";
  g.beginPath(); g.arc(2, -57, 12, Math.PI * 0.95, Math.PI * 2.05); g.fill();
  g.fillStyle = "#ff8a3c";
  g.beginPath();
  g.moveTo(-8, -44); g.lineTo(-30 - Math.abs(s.cart.speed) * 0.05, -36 + Math.sin(s.time * 8) * 3);
  g.lineTo(-8, -34); g.closePath(); g.fill();
}

function drawPlayer(g, s, view) {
  const p = s.player;
  const x = view.x(p.x), y = view.y(p.y), sc = view.scale;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 4 * sc : Math.sin(s.time * 2.2) * 1.4 * sc;
  const hurtFlash = p.hurtCd > 0.55;
  shadow(g, x, y + 3 * sc, 19 * sc, 7 * sc, 0.28);
  g.save();
  g.translate(x, y - bob);
  g.scale(p.face * sc, sc);
  // legs
  const stride = p.moving ? Math.sin(p.walkPhase) * 11 : 0;
  g.strokeStyle = "#4c3a4a"; g.lineWidth = 7; g.lineCap = "round";
  g.beginPath(); g.moveTo(0, -16); g.lineTo(stride, -1); g.stroke();
  g.beginPath(); g.moveTo(0, -16); g.lineTo(-stride, -1); g.stroke();
  g.fillStyle = "#6b4a2f";
  g.beginPath(); g.ellipse(stride + 3, -1, 6, 3.5, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(-stride + 3, -1, 6, 3.5, 0, 0, 7); g.fill();
  // cloak
  g.fillStyle = hurtFlash ? "#ffffff" : "#1f7a78";
  g.beginPath();
  g.moveTo(-14, -6);
  g.quadraticCurveTo(-17, -38, -6, -50);
  g.quadraticCurveTo(8, -56, 14, -44);
  g.quadraticCurveTo(17, -24, 13, -6);
  g.quadraticCurveTo(0, -1, -14, -6);
  g.closePath(); g.fill();
  g.fillStyle = "rgba(255,255,255,0.2)";
  g.beginPath();
  g.moveTo(-4, -52); g.quadraticCurveTo(4, -54, 9, -46); g.lineTo(6, -8); g.lineTo(-2, -8);
  g.closePath(); g.fill();
  // belt and satchel
  g.fillStyle = "#8a5a2b"; g.fillRect(-13, -24, 26, 6);
  g.fillStyle = PALETTE.gold; g.fillRect(-3, -24, 7, 6);
  g.fillStyle = "#a3683c"; roundRect(g, -19, -22, 13, 15, 3); g.fill();
  // scarf streaming behind
  const flutter = Math.sin(s.time * 6) * 3 + (p.moving ? 7 : 0);
  g.fillStyle = "#ff8a3c";
  g.beginPath();
  g.moveTo(-4, -48);
  g.quadraticCurveTo(-22 - flutter, -44, -30 - flutter, -32 + Math.sin(s.time * 7) * 3);
  g.quadraticCurveTo(-16, -34, -5, -38);
  g.closePath(); g.fill();
  // head and hood
  g.fillStyle = "#f2c79b";
  g.beginPath(); g.arc(2, -58, 11.5, 0, 7); g.fill();
  g.fillStyle = hurtFlash ? "#eee" : "#17635f";
  g.beginPath(); g.arc(0, -61, 13.5, Math.PI * 0.82, Math.PI * 2.18); g.fill();
  g.beginPath();
  g.moveTo(-13, -60); g.quadraticCurveTo(-16, -44, -10, -42); g.lineTo(-5, -52); g.closePath(); g.fill();
  g.fillStyle = "#5d3a26";
  g.beginPath(); g.arc(6, -58, 2.1, 0, 7); g.fill();
  g.fillStyle = "rgba(240,140,110,0.65)";
  g.beginPath(); g.arc(9, -53, 3.4, 0, 7); g.fill();
  // sword arm
  const swingT = p.swing > 0 ? 1 - p.swing : 0;
  const armAng = p.swing > 0 ? -2.1 + swingT * 2.6 : 0.55 + Math.sin(p.walkPhase) * (p.moving ? 0.35 : 0.06);
  const handX = 12 + Math.cos(armAng) * 15, handY = -40 + Math.sin(armAng) * 15;
  g.strokeStyle = hurtFlash ? "#fff" : "#1f7a78"; g.lineWidth = 7.5;
  g.beginPath(); g.moveTo(10, -42); g.lineTo(handX, handY); g.stroke();
  if (p.swing > 0) {
    g.strokeStyle = "rgba(220,240,255,0.75)"; g.lineWidth = 9;
    g.beginPath(); g.arc(12, -40, 40, armAng - 0.85, armAng + 0.15); g.stroke();
  }
  g.save();
  g.translate(handX, handY); g.rotate(armAng + 0.5);
  g.strokeStyle = "#6b4a2f"; g.lineWidth = 4.5;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 9); g.stroke();
  g.strokeStyle = "#d7e6ee"; g.lineWidth = 5;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -34); g.stroke();
  g.fillStyle = "#eaf4fa";
  g.beginPath(); g.moveTo(-2.5, -30); g.lineTo(0, -40); g.lineTo(2.5, -30); g.closePath(); g.fill();
  g.strokeStyle = PALETTE.gold; g.lineWidth = 4;
  g.beginPath(); g.moveTo(-7, -1); g.lineTo(7, -1); g.stroke();
  g.restore();
  // lantern in the other hand
  const lx = -16, ly = -30 + Math.sin(s.time * 3.1) * 2;
  g.strokeStyle = hurtFlash ? "#fff" : "#17635f"; g.lineWidth = 7;
  g.beginPath(); g.moveTo(-10, -42); g.lineTo(lx, ly - 8); g.stroke();
  glow(g, lx, ly + 4, 40, "rgba(255,190,80,0.55)");
  g.fillStyle = "#ffcf7a"; g.strokeStyle = "#6b4a1f"; g.lineWidth = 2;
  roundRect(g, lx - 7, ly - 5, 14, 18, 4); g.fill(); g.stroke();
  g.fillStyle = "#fff3cf";
  g.beginPath(); g.ellipse(lx, ly + 4, 3.5, 6, 0, 0, 7); g.fill();
  g.restore();
}

function drawParticles(g, s, view) {
  for (const pt of s.particles) {
    const x = view.x(pt.x), y = view.y(pt.y);
    const a = 1 - pt.life / pt.maxLife;
    g.fillStyle = pt.kind === "burst" ? `rgba(255,170,70,${a})`
      : pt.kind === "hit" ? `rgba(255,240,200,${a})`
      : `rgba(230,215,180,${a * 0.55})`;
    g.beginPath(); g.arc(x, y, pt.size * view.scale, 0, 7); g.fill();
  }
}

function drawAmbience(g, s, view) {
  const { w, h } = view;
  // drifting cloud shadows
  g.fillStyle = "rgba(30,60,60,0.10)";
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 613 + s.time * 17) % (w + 560)) - 280;
    const cy = ((i * 271) % (h + 200)) - 80 + Math.sin(s.time * 0.2 + i) * 16;
    g.beginPath(); g.ellipse(cx, cy, 210, 52, -0.12, 0, 7); g.fill();
    g.beginPath(); g.ellipse(cx + 120, cy + 18, 140, 40, -0.12, 0, 7); g.fill();
  }
  // floating pollen and sparks
  for (let i = 0; i < 42; i++) {
    const px = (hash2(i, 3) * w + Math.sin(s.time * 0.7 + i * 2.1) * 26 + w) % w;
    const py = (hash2(i, 8) * h + Math.cos(s.time * 0.55 + i * 1.7) * 18 + h) % h;
    g.fillStyle = `rgba(255,240,190,${0.28 + 0.3 * Math.abs(Math.sin(s.time * 1.8 + i))})`;
    g.beginPath(); g.arc(px, py, 1.8, 0, 7); g.fill();
  }
  // birds crossing the vale
  g.strokeStyle = "rgba(40,58,72,0.75)"; g.lineWidth = 2.4; g.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const bx = ((s.time * 34 + i * 46) % (w + 320)) - 160;
    const by = 74 + (i % 3) * 30 + Math.sin(s.time * 2 + i) * 7 - Math.abs(i - 2) * 13;
    const flap = Math.sin(s.time * 9 + i * 1.4) * 5;
    g.beginPath();
    g.moveTo(bx - 11, by + flap); g.quadraticCurveTo(bx - 4, by - 4, bx, by);
    g.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap);
    g.stroke();
  }
  // golden-hour vignette
  const grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  grad.addColorStop(0, "rgba(255,180,90,0.05)");
  grad.addColorStop(1, "rgba(24,36,52,0.34)");
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
}
