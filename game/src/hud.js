// Interface: quest card, compass, minimap, full map, title and end screens.
import { WORLD, PALETTE, LANDMARKS, clamp } from "./config.js";
import { QUESTS, questProgress } from "./quests.js";
import { roundRect, label } from "./render.js";

function panel(g, x, y, w, h, alpha = 0.82) {
  g.save();
  g.shadowColor = "rgba(10,20,28,0.45)"; g.shadowBlur = 16; g.shadowOffsetY = 4;
  g.fillStyle = `rgba(30,42,52,${alpha})`;
  roundRect(g, x, y, w, h, 14); g.fill();
  g.shadowColor = "transparent";
  g.strokeStyle = "rgba(242,181,68,0.75)"; g.lineWidth = 2; g.stroke();
  g.restore();
}

function wrapText(g, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxWidth && line) {
      g.fillText(line, x, yy); line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) g.fillText(line, x, yy);
  return yy;
}

export function drawHud(g, s, view) {
  const { w, h } = view;
  drawQuestCard(g, s);
  drawCompass(g, s, view);
  drawMinimap(g, s, view);
  drawBars(g, s, h);
  drawSatchel(g, s, w, h);
  drawObjectiveArrow(g, s, view);
  if (s.guardian.state === "awake" && !s.guardian.dead) drawBossBar(g, s, w);
  if (s.prompt) {
    g.font = "700 17px Georgia, serif";
    const tw = g.measureText(s.prompt).width + 44;
    panel(g, w / 2 - tw / 2, h - 118, tw, 42, 0.88);
    g.fillStyle = PALETTE.cream; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(s.prompt, w / 2, h - 96);
  }
  if (s.toast && s.toastT > 0) {
    const a = clamp(s.toastT, 0, 1);
    g.save(); g.globalAlpha = a;
    g.font = "700 24px Georgia, serif";
    const tw = g.measureText(s.toast).width + 56;
    const ty = s.guardian.state === "awake" && !s.guardian.dead ? 138 : 86;
    panel(g, w / 2 - tw / 2, ty, tw, 52, 0.9);
    g.fillStyle = "#ffe6a8"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(s.toast, w / 2, ty + 27);
    g.restore();
  }
  if (s.dialogue) drawDialogue(g, s, w, h);
}

function drawQuestCard(g, s) {
  const quest = QUESTS[s.quest];
  panel(g, 18, 18, 356, 136);
  g.textAlign = "left"; g.textBaseline = "alphabetic";
  g.fillStyle = PALETTE.gold;
  g.font = "700 13px Georgia, serif";
  g.fillText(`✦ QUEST ${Math.min(s.quest + 1, 6)} OF 6`, 38, 44);
  g.fillStyle = PALETTE.cream;
  g.font = "700 23px Georgia, serif";
  g.fillText(quest.title, 38, 72);
  g.font = "16px Georgia, serif";
  g.fillStyle = "#e8ddc4";
  const endY = wrapText(g, quest.objective, 38, 96, 316, 20);
  const progress = questProgress(s);
  if (progress) {
    g.fillStyle = "#ffd98a"; g.font = "700 16px Georgia, serif";
    g.fillText(progress, 38, Math.min(endY + 24, 142));
  }
}

function drawCompass(g, s, view) {
  const w = view.w;
  const cw = Math.min(430, w * 0.36), x = w / 2 - cw / 2;
  panel(g, x, 18, cw, 40, 0.72);
  const heading = s.player.mounted ? s.cart.angle : Math.atan2(s.player.vy, s.player.vx);
  const facing = s.player.moving || s.player.mounted ? heading : (s.player.face > 0 ? 0 : Math.PI);
  g.save();
  g.beginPath(); roundRect(g, x + 6, 22, cw - 12, 32, 10); g.clip();
  g.textAlign = "center"; g.textBaseline = "middle";
  const dirs = [["E", 0], ["SE", Math.PI / 4], ["S", Math.PI / 2], ["SW", 3 * Math.PI / 4],
    ["W", Math.PI], ["NW", -3 * Math.PI / 4], ["N", -Math.PI / 2], ["NE", -Math.PI / 4]];
  for (const [name, ang] of dirs) {
    let rel = ang - facing;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.25) continue;
    const px = w / 2 + rel * (cw / 2.4);
    g.fillStyle = name.length === 1 ? PALETTE.gold : "#cfd8dc";
    g.font = name.length === 1 ? "700 18px Georgia, serif" : "700 13px Georgia, serif";
    g.fillText(name, px, 39);
  }
  if (s.objective) {
    const ang = Math.atan2(s.objective.y - s.player.y, s.objective.x - s.player.x);
    let rel = ang - facing;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) <= 1.25) {
      const px = w / 2 + rel * (cw / 2.4);
      g.save(); g.translate(px, 39); g.rotate(Math.PI / 4);
      g.fillStyle = PALETTE.gold; g.strokeStyle = "#8a5a12"; g.lineWidth = 1.5;
      g.fillRect(-6, -6, 12, 12); g.strokeRect(-6, -6, 12, 12);
      g.restore();
    }
  }
  g.restore();
  g.fillStyle = PALETTE.ember;
  g.beginPath();
  g.moveTo(w / 2 - 7, 18); g.lineTo(w / 2 + 7, 18); g.lineTo(w / 2, 28);
  g.closePath(); g.fill();
}

function mapTransform(x, y, w, h) {
  const scale = Math.min(w / WORLD.w, h / (WORLD.h * WORLD.squash));
  const ox = x + (w - WORLD.w * scale) / 2;
  const oy = y + (h - WORLD.h * WORLD.squash * scale) / 2;
  return {
    scale,
    px: (wx) => ox + wx * scale,
    py: (wy) => oy + wy * WORLD.squash * scale,
  };
}

function drawMapContents(g, s, x, y, w, h, detailed) {
  const t = mapTransform(x, y, w, h);
  g.save();
  roundRect(g, x, y, w, h, 12); g.clip();
  g.fillStyle = "#2e7fa8"; g.fillRect(x, y, w, h);
  g.drawImage(s.terrain, t.px(0), t.py(0), WORLD.w * t.scale, WORLD.h * WORLD.squash * t.scale);
  if (s.route && s.route.length > 1) {
    g.strokeStyle = "#ffcf4d"; g.lineWidth = detailed ? 4.5 : 3.4;
    g.lineCap = "round"; g.setLineDash([2, detailed ? 13 : 9]);
    g.lineDashOffset = -s.time * 30;
    g.beginPath();
    s.route.forEach(([rx, ry], i) => {
      if (i === 0) g.moveTo(t.px(rx), t.py(ry)); else g.lineTo(t.px(rx), t.py(ry));
    });
    g.stroke(); g.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    const px = t.px(lm.x), py = t.py(lm.y);
    g.fillStyle = "rgba(30,42,52,0.85)";
    g.beginPath(); g.arc(px, py, detailed ? 15 : 10, 0, 7); g.fill();
    g.strokeStyle = PALETTE.gold; g.lineWidth = 2; g.stroke();
    g.fillStyle = "#ffe6a8";
    g.font = `${detailed ? 16 : 11}px Georgia, serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(lm.icon, px, py + 1);
    if (detailed) label(g, lm.name, px, py - 28, 15);
  }
  if (s.objective) {
    const px = t.px(s.objective.x), py = t.py(s.objective.y);
    const r = (detailed ? 15 : 11) + Math.sin(s.time * 4) * 3.5;
    g.strokeStyle = "#fff3cf"; g.lineWidth = 3;
    g.beginPath(); g.arc(px, py, r, 0, 7); g.stroke();
    g.save(); g.translate(px, py); g.rotate(Math.PI / 4);
    g.fillStyle = PALETTE.gold;
    const d = detailed ? 8 : 6;
    g.fillRect(-d, -d, d * 2, d * 2);
    g.restore();
  }
  // player arrow
  const px = t.px(s.player.x), py = t.py(s.player.y);
  const ang = s.player.mounted ? s.cart.angle : (s.player.face > 0 ? 0 : Math.PI);
  g.save(); g.translate(px, py); g.rotate(ang);
  g.fillStyle = "#ffffff"; g.strokeStyle = "#1f7a78"; g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(detailed ? 15 : 11, 0); g.lineTo(detailed ? -10 : -8, detailed ? 8 : 6);
  g.lineTo(detailed ? -5 : -4, 0); g.lineTo(detailed ? -10 : -8, detailed ? -8 : -6);
  g.closePath(); g.fill(); g.stroke();
  g.restore();
  g.restore();
  g.strokeStyle = "rgba(242,181,68,0.9)"; g.lineWidth = 2.5;
  roundRect(g, x, y, w, h, 12); g.stroke();
}

function drawMinimap(g, s, view) {
  const size = clamp(view.w * 0.17, 168, 224);
  const x = view.w - size - 18, y = 18;
  panel(g, x - 8, y - 8, size + 16, size * 0.78 + 44, 0.78);
  g.fillStyle = PALETTE.gold; g.font = "700 13px Georgia, serif";
  g.textAlign = "left"; g.textBaseline = "alphabetic";
  g.fillText("EMBER VALE", x, y + 12);
  g.fillStyle = "#cfd8dc"; g.font = "12px Georgia, serif"; g.textAlign = "right";
  g.fillText("M — map", x + size, y + 12);
  drawMapContents(g, s, x, y + 20, size, size * 0.78, false);
}

function drawBars(g, s, h) {
  const p = s.player;
  panel(g, 18, h - 104, 300, 86, 0.78);
  g.textAlign = "left"; g.textBaseline = "alphabetic";
  g.fillStyle = PALETTE.cream; g.font = "700 16px Georgia, serif";
  g.fillText(`Traveler · Lv ${p.level}`, 36, h - 76);
  const bar = (y, frac, color, text) => {
    g.fillStyle = "rgba(255,255,255,0.16)";
    roundRect(g, 36, y, 264, 14, 7); g.fill();
    g.fillStyle = color;
    if (frac > 0) { roundRect(g, 36, y, Math.max(14, 264 * clamp(frac, 0, 1)), 14, 7); g.fill(); }
    g.fillStyle = "#fff7e6"; g.font = "700 11px Georgia, serif";
    g.fillText(text, 44, y + 11);
  };
  bar(h - 66, p.hp / p.maxHp, "#e4573d", `♥ ${Math.ceil(p.hp)} / ${p.maxHp}`);
  bar(h - 46, p.mounted ? Math.abs(s.cart.speed) / 470 : p.stamina / 100,
    p.mounted ? "#f2b544" : "#69b84f", p.mounted ? "WIND-CART SPEED" : "STAMINA");
}

function drawSatchel(g, s, w, h) {
  const p = s.player;
  panel(g, w - 318, h - 104, 300, 86, 0.78);
  g.textAlign = "left"; g.textBaseline = "alphabetic";
  g.font = "700 17px Georgia, serif"; g.fillStyle = PALETTE.cream;
  g.fillText(`◆ ${s.shardsHeld} shards    ★ ${s.starsFound}/20`, w - 296, h - 72);
  g.fillText(`◎ ${p.gold} gold     ✚ ${p.potions} potions (Q)`, w - 296, h - 44);
  g.font = "13px Georgia, serif"; g.fillStyle = "#cfd8dc";
  g.font = "12.5px Georgia, serif";
  g.fillText(s.player.mounted ? "W/S drive · A/D steer · E step off · Space brake"
    : "WASD · Shift sprint · Click/J sword · E interact", w - 296, h - 26);
}

function drawObjectiveArrow(g, s, view) {
  if (!s.objective) return;
  const sx = view.x(s.objective.x), sy = view.y(s.objective.y);
  if (sx > 60 && sx < view.w - 60 && sy > 60 && sy < view.h - 60) return;
  const cx = clamp(sx, 96, view.w - 96);
  let cy = clamp(sy, 170, view.h - 150);
  if (cx > view.w - 300) cy = Math.max(cy, 292); // keep clear of the minimap
  const ang = Math.atan2(sy - view.h / 2, sx - view.w / 2);
  const meters = Math.round(Math.hypot(s.objective.x - s.player.x, s.objective.y - s.player.y) / 10);
  g.save(); g.translate(cx, cy); g.rotate(ang);
  g.fillStyle = PALETTE.gold; g.strokeStyle = "#8a5a12"; g.lineWidth = 2;
  g.beginPath();
  g.moveTo(22, 0); g.lineTo(-12, 13); g.lineTo(-6, 0); g.lineTo(-12, -13);
  g.closePath(); g.fill(); g.stroke();
  g.restore();
  label(g, `${s.objective.label} · ${meters}m`, cx, cy + 34, 13, "#ffe6a8");
}

function drawBossBar(g, s, w) {
  const bw = Math.min(540, w * 0.46), x = w / 2 - bw / 2;
  panel(g, x, 70, bw, 54, 0.85);
  g.fillStyle = "#ffd9a0"; g.font = "700 17px Georgia, serif";
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.fillText("♜ THE THORN GUARDIAN ♜", w / 2, 92);
  g.fillStyle = "rgba(255,255,255,0.16)";
  roundRect(g, x + 18, 100, bw - 36, 13, 6); g.fill();
  g.fillStyle = "#e4573d";
  const frac = clamp(s.guardian.hp / s.guardian.maxHp, 0, 1);
  if (frac > 0) { roundRect(g, x + 18, 100, Math.max(13, (bw - 36) * frac), 13, 6); g.fill(); }
}

function drawDialogue(g, s, w, h) {
  const bw = Math.min(820, w - 80), x = w / 2 - bw / 2, y = h - 196;
  panel(g, x, y, bw, 76, 0.92);
  g.fillStyle = PALETTE.cream; g.font = "19px Georgia, serif";
  g.textAlign = "left"; g.textBaseline = "alphabetic";
  wrapText(g, s.dialogue, x + 28, y + 34, bw - 56, 24);
  g.fillStyle = PALETTE.gold; g.font = "700 13px Georgia, serif"; g.textAlign = "right";
  g.fillText("E / Click ▸", x + bw - 24, y + 64);
}

export function drawFullMap(g, s, view) {
  const { w, h } = view;
  g.fillStyle = "rgba(18,28,38,0.72)"; g.fillRect(0, 0, w, h);
  const mw = Math.min(w - 90, 1060), mh = Math.min(h - 150, mw * 0.56);
  const x = w / 2 - mw / 2, y = h / 2 - mh / 2 - 22;
  panel(g, x - 22, y - 64, mw + 44, mh + 128, 0.94);
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.fillStyle = PALETTE.gold; g.font = "700 30px Georgia, serif";
  g.fillText("✦ Map of Ember Vale ✦", w / 2, y - 22);
  drawMapContents(g, s, x, y, mw, mh, true);
  const quest = QUESTS[s.quest];
  g.fillStyle = PALETTE.cream; g.font = "700 18px Georgia, serif";
  g.fillText(`${quest.title} — ${quest.objective}`, w / 2, y + mh + 38);
  g.fillStyle = "#cfd8dc"; g.font = "15px Georgia, serif";
  g.fillText("Gold dashes: the lantern road route · ◆ objective · M or Esc to close", w / 2, y + mh + 62);
}

export function drawTitle(g, s, view) {
  const { w, h } = view;
  const grad = g.createLinearGradient(0, 0, w * 0.72, 0);
  grad.addColorStop(0, "rgba(20,34,46,0.92)");
  grad.addColorStop(0.62, "rgba(20,34,46,0.78)");
  grad.addColorStop(1, "rgba(20,34,46,0.08)");
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  const x = clamp(w * 0.07, 36, 110);
  g.textAlign = "left"; g.textBaseline = "alphabetic";
  g.fillStyle = PALETTE.gold; g.font = "700 17px Georgia, serif";
  g.fillText("✦ AN OPEN-WORLD ADVENTURE ✦", x, h * 0.17);
  g.fillStyle = PALETTE.cream;
  g.font = `700 ${clamp(w * 0.062, 46, 84)}px Georgia, serif`;
  g.fillText("EMBER VALE", x, h * 0.17 + clamp(w * 0.07, 54, 92));
  g.fillStyle = "#ffd98a";
  g.font = `italic 700 ${clamp(w * 0.026, 24, 36)}px Georgia, serif`;
  g.fillText("The Lantern Road", x + 4, h * 0.17 + clamp(w * 0.07, 54, 92) + 46);
  g.fillStyle = "#e8ddc4"; g.font = "18px Georgia, serif";
  wrapText(g, "Cross a living vale on foot or by sail-driven wind-cart. Follow the lantern road from Emberwick to the dawn coast, light three beacons, and wake what sleeps in the Sunken Ruin.",
    x, h * 0.17 + clamp(w * 0.07, 54, 92) + 92, Math.min(520, w * 0.44), 26);
  const feats = [
    "⌂  7 landmarks · one road that ties them together",
    "✳  Ride the wind-cart · sail the harbor roads",
    "♜  Quests, thorn sprites and a guardian to face",
    "★  20 hidden vale stars · 5 treasure chests",
  ];
  g.font = "700 17px Georgia, serif"; g.fillStyle = PALETTE.cream;
  feats.forEach((f, i) => g.fillText(f, x, h * 0.68 + i * 30));
  const bw = 300, bh = 58, bx = x, by = h - 118;
  const pulse = 0.5 + Math.sin(s.time * 3.4) * 0.5;
  g.save();
  g.shadowColor = `rgba(242,181,68,${0.45 + pulse * 0.4})`; g.shadowBlur = 24;
  g.fillStyle = "#c7503c";
  roundRect(g, bx, by, bw, bh, 16); g.fill();
  g.restore();
  g.strokeStyle = "#ffd98a"; g.lineWidth = 2.5;
  roundRect(g, bx, by, bw, bh, 16); g.stroke();
  g.fillStyle = "#fff7e6"; g.font = "700 24px Georgia, serif"; g.textAlign = "center";
  g.fillText("▶  Begin the journey", bx + bw / 2, by + 38);
  g.textAlign = "left"; g.font = "15px Georgia, serif"; g.fillStyle = "#cfd8dc";
  g.fillText("WASD move · Shift sprint · E talk & ride · Click/J sword · M map · H help", x, h - 28);
}

export function drawHelp(g, s, view) {
  const { w, h } = view;
  g.fillStyle = "rgba(18,28,38,0.72)"; g.fillRect(0, 0, w, h);
  const bw = Math.min(640, w - 70), bh = 470;
  const x = w / 2 - bw / 2, y = h / 2 - bh / 2;
  panel(g, x, y, bw, bh, 0.95);
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.fillStyle = PALETTE.gold; g.font = "700 30px Georgia, serif";
  g.fillText("How to wander Ember Vale", w / 2, y + 56);
  const rows = [
    ["W A S D / Arrows", "Walk the vale"],
    ["Shift", "Sprint (uses stamina)"],
    ["E", "Talk, light beacons, open chests, ride / leave the wind-cart"],
    ["Click / J", "Swing your sword toward the mouse"],
    ["W/S + A/D in cart", "Drive and steer the wind-cart · Space brakes"],
    ["M", "Full map with the gold lantern-road route"],
    ["Q", "Drink a potion"],
    ["P / Esc", "Pause"],
    ["H", "This help"],
  ];
  g.textAlign = "left";
  rows.forEach(([key, what], i) => {
    const yy = y + 104 + i * 38;
    g.fillStyle = "#ffd98a"; g.font = "700 16px Georgia, serif";
    g.fillText(key, x + 42, yy);
    g.fillStyle = PALETTE.cream; g.font = "16px Georgia, serif";
    g.fillText(what, x + 218, yy);
  });
  g.textAlign = "center"; g.fillStyle = "#cfd8dc"; g.font = "15px Georgia, serif";
  g.fillText("Press H or Esc to return to the road", w / 2, y + bh - 26);
}

export function drawEndScreen(g, s, view, won) {
  const { w, h } = view;
  g.fillStyle = won ? "rgba(30,38,30,0.62)" : "rgba(40,22,22,0.68)";
  g.fillRect(0, 0, w, h);
  const bw = Math.min(680, w - 70), bh = 430;
  const x = w / 2 - bw / 2, y = h / 2 - bh / 2;
  panel(g, x, y, bw, bh, 0.95);
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.font = "52px Georgia, serif";
  g.fillText(won ? "☀" : "✦", w / 2, y + 84);
  g.fillStyle = won ? "#ffe6a8" : PALETTE.cream;
  g.font = "700 38px Georgia, serif";
  g.fillText(won ? "Dawn over Ember Vale" : "The lantern gutters…", w / 2, y + 140);
  g.font = "18px Georgia, serif"; g.fillStyle = "#e8ddc4";
  const lines = won
    ? ["Every beacon burns and the harbor glows.", "You are Keeper of the Lantern Road."]
    : ["You wake at the Moss Shrine, lantern still lit.", "The vale gives second chances."];
  lines.forEach((line, i) => g.fillText(line, w / 2, y + 182 + i * 28));
  const mins = Math.floor(s.elapsed / 60), secs = Math.floor(s.elapsed % 60);
  g.font = "700 19px Georgia, serif"; g.fillStyle = PALETTE.cream;
  const stats = [
    `Time on the road   ${mins}:${String(secs).padStart(2, "0")}`,
    `Vale stars   ★ ${s.starsFound} / 20      Chests   ${s.chestsOpened} / 5`,
    `Level ${s.player.level}      Gold ◎ ${s.player.gold}      Beacons ${s.beaconsLit.length} / 3`,
  ];
  stats.forEach((line, i) => g.fillText(line, w / 2, y + 268 + i * 34));
  g.fillStyle = PALETTE.gold; g.font = "700 20px Georgia, serif";
  g.fillText(won ? "Enter — keep wandering the vale" : "Enter — rise and walk again", w / 2, y + bh - 36);
}
