// The vale itself: terrain, roads, props, colliders and route-finding along the lantern road.
import { WORLD, ROAD_NODES, ROAD_EDGES, mulberry32, clamp, dist, hash2, distToSegment } from "./config.js";

const RIVER = [[1080, 120], [1040, 420], [1120, 720], [1100, 1060], [1180, 1380], [1300, 1720], [1420, 1920]];

export function roadDistance(x, y) {
  let best = 1e9;
  for (const [a, b] of ROAD_EDGES) {
    const A = ROAD_NODES[a], B = ROAD_NODES[b];
    best = Math.min(best, distToSegment(x, y, A[0], A[1], B[0], B[1]));
  }
  return best;
}

export function biomeAt(x, y) {
  const coast = 2340 - 260 * Math.exp(-((y - 1050) ** 2) / 260000) - 90 * Math.sin(y / 330);
  if (x > coast + 46) return "sea";
  if (x > coast - 26) return "beach";
  const lake = ((x - 430) / 300) ** 2 + ((y - 430) / 190) ** 2;
  if (lake < 0.82) return "lake";
  if (lake < 1.05) return "shore";
  for (let i = 0; i < RIVER.length - 1; i++) {
    if (distToSegment(x, y, ...RIVER[i], ...RIVER[i + 1]) < 42) return "river";
  }
  if (y < 240 + 90 * Math.sin(x / 380) + 60 * hash2(Math.floor(x / 130), 7)) return "mountain";
  if (dist(x, y, 650, 1150) < 235) return "town";
  if (dist(x, y, 2080, 1420) < 190) return "harbor";
  if (x > 700 && x < 1120 && y > 1360 && y < 1660) return "field";
  const forest = hash2(Math.floor(x / 340), Math.floor(y / 340));
  if ((x < 560 && y > 900) || (x > 1500 && x < 2050 && y < 760) || forest > 0.86) return "forest";
  return "meadow";
}

export const isWater = (x, y) => ["sea", "lake", "river"].includes(biomeAt(x, y));

const TILE_COLORS = {
  meadow: ["#79b657", "#71ad52", "#84c05f", "#6da84e"],
  forest: ["#4d8a4a", "#468043", "#558f4e", "#417a3f"],
  town: ["#a8b06a", "#9fa866", "#b0b572"],
  harbor: ["#b3a06e", "#a99868", "#bba977"],
  field: ["#d9b45c", "#cfa950", "#e3bd68"],
  beach: ["#ecd9a0", "#e6d194", "#f2e0aa"],
  shore: ["#d9cf9a", "#cfc48e"],
  mountain: ["#8d99a6", "#7e8b99", "#9aa6b2", "#74828f"],
  sea: ["#2e7fa8", "#2a76a0", "#3589b2"],
  lake: ["#3d94b8", "#3790b2", "#45a0c2"],
  river: ["#3d94b8", "#3790b2"],
};

export function paintTerrain() {
  const c = document.createElement("canvas");
  c.width = WORLD.w; c.height = Math.ceil(WORLD.h * WORLD.squash);
  const g = c.getContext("2d");
  const step = 26;
  for (let y = 0; y < WORLD.h; y += step) {
    for (let x = 0; x < WORLD.w; x += step) {
      const b = biomeAt(x + step / 2, y + step / 2);
      const colors = TILE_COLORS[b];
      g.fillStyle = colors[Math.floor(hash2(x / step, y / step) * colors.length)];
      g.fillRect(x - 1, y * WORLD.squash - 1, step + 2, step * WORLD.squash + 2);
    }
  }
  const Y = (y) => y * WORLD.squash;
  // soft meadow light patches and flower speckle
  const rng = mulberry32(20261224);
  for (let i = 0; i < 2600; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    const b = biomeAt(x, y);
    if (b === "meadow" || b === "forest" || b === "town") {
      g.fillStyle = rng() > 0.72 ? "rgba(255,244,190,0.5)" : "rgba(255,255,255,0.16)";
      g.beginPath(); g.arc(x, Y(y), 1.6 + rng() * 2.2, 0, 7); g.fill();
    }
    if (b === "sea" || b === "lake" || b === "river") {
      g.strokeStyle = "rgba(255,255,255,0.28)"; g.lineWidth = 2;
      g.beginPath(); g.arc(x, Y(y), 7 + rng() * 12, 0.15 * Math.PI, 0.7 * Math.PI); g.stroke();
    }
  }
  // barley rows
  g.strokeStyle = "rgba(146,104,32,0.35)"; g.lineWidth = 3;
  for (let x = 716; x < 1110; x += 26) { g.beginPath(); g.moveTo(x, Y(1372)); g.lineTo(x + 40, Y(1648)); g.stroke(); }
  // town plaza and harbor quay
  g.fillStyle = "#cdbb96";
  g.beginPath(); g.ellipse(650, Y(1150), 150, 108, 0, 0, 7); g.fill();
  g.strokeStyle = "rgba(120,96,58,0.45)"; g.lineWidth = 4;
  for (const r of [52, 96, 140]) { g.beginPath(); g.ellipse(650, Y(1150), r, r * WORLD.squash, 0, 0, 7); g.stroke(); }
  g.fillStyle = "#b7a37e"; g.fillRect(1960, Y(1330), 330, 150 * WORLD.squash);
  // the lantern road
  const drawRoad = (width, style) => {
    g.strokeStyle = style; g.lineWidth = width; g.lineCap = "round"; g.lineJoin = "round";
    for (const [a, b] of ROAD_EDGES) {
      const A = ROAD_NODES[a], B = ROAD_NODES[b];
      g.beginPath(); g.moveTo(A[0], Y(A[1])); g.lineTo(B[0], Y(B[1])); g.stroke();
    }
  };
  drawRoad(46, "#b99a68"); drawRoad(38, "#d8bd8a"); drawRoad(30, "#e6cd9c");
  g.setLineDash([4, 26]); drawRoad(5, "rgba(140,105,55,0.55)"); g.setLineDash([]);
  // bridge over the river
  g.save(); g.translate(1100, Y(1060)); g.rotate(-0.06);
  g.fillStyle = "#8a6844"; g.fillRect(-95, -30, 190, 60);
  g.fillStyle = "#a37c52";
  for (let x = -92; x < 92; x += 16) g.fillRect(x, -30, 11, 60);
  g.fillStyle = "#6f5133"; g.fillRect(-98, -38, 196, 9); g.fillRect(-98, 29, 196, 9);
  g.restore();
  // mountain snow and shading
  for (let i = 0; i < 90; i++) {
    const x = rng() * WORLD.w, y = rng() * 300;
    if (biomeAt(x, y) !== "mountain") continue;
    const s = 46 + rng() * 90;
    g.fillStyle = "rgba(70,84,98,0.5)";
    g.beginPath(); g.moveTo(x - s, Y(y + s * 0.7)); g.lineTo(x, Y(y - s * 0.55)); g.lineTo(x + s, Y(y + s * 0.7)); g.closePath(); g.fill();
    g.fillStyle = "rgba(255,255,255,0.9)";
    g.beginPath(); g.moveTo(x - s * 0.3, Y(y - s * 0.16)); g.lineTo(x, Y(y - s * 0.55)); g.lineTo(x + s * 0.3, Y(y - s * 0.16));
    g.lineTo(x + s * 0.1, Y(y - s * 0.26)); g.lineTo(x - s * 0.08, Y(y - s * 0.2)); g.closePath(); g.fill();
  }
  return c;
}

export const HOUSES = [
  { x: 500, y: 1030, w: 118, h: 92, roof: "#b4552f", wall: "#f3e2c2" },
  { x: 800, y: 1020, w: 108, h: 86, roof: "#8c4a63", wall: "#f6ead2" },
  { x: 470, y: 1260, w: 104, h: 84, roof: "#2f6f6a", wall: "#efe0bd" },
  { x: 830, y: 1270, w: 122, h: 94, roof: "#b4552f", wall: "#f8ecd4" },
  { x: 650, y: 950, w: 132, h: 100, roof: "#7a4a2b", wall: "#f3e2c2", hall: true },
  { x: 1960, y: 1330, w: 104, h: 82, roof: "#31597e", wall: "#eef0e2" },
  { x: 2140, y: 1310, w: 96, h: 78, roof: "#b4552f", wall: "#f6ead2" },
  { x: 2020, y: 1540, w: 110, h: 84, roof: "#2f6f6a", wall: "#efe0bd" },
  { x: 880, y: 1460, w: 116, h: 88, roof: "#a03d2d", wall: "#f3e2c2" },
  { x: 1290, y: 760, w: 92, h: 74, roof: "#8c4a63", wall: "#f6ead2" },
];

export function scatterProps() {
  const rng = mulberry32(112358);
  const props = [];
  const clearOf = (x, y, r) =>
    roadDistance(x, y) > r && HOUSES.every((h) => dist(x, y, h.x, h.y) > 150) &&
    dist(x, y, 650, 1150) > 285 && dist(x, y, 1580, 330) > 310 &&
    dist(x, y, 1380, 640) > 215 && dist(x, y, 2320, 480) > 205 &&
    dist(x, y, 330, 700) > 200 && dist(x, y, 2080, 1420) > 240;
  let guard = 0;
  while (props.filter((p) => p.kind === "tree").length < 330 && guard++ < 9000) {
    const x = 40 + rng() * (WORLD.w - 80), y = 60 + rng() * (WORLD.h - 120);
    const b = biomeAt(x, y);
    if (!["meadow", "forest", "town", "shore"].includes(b) || !clearOf(x, y, 80)) continue;
    if (b === "meadow" && rng() > 0.42) continue;
    props.push({ kind: rng() > 0.16 ? "tree" : "pine", x, y, s: 0.52 + rng() * 0.42, hue: rng() });
  }
  for (let i = 0; i < 130; i++) {
    const x = 40 + rng() * (WORLD.w - 80), y = 80 + rng() * (WORLD.h - 140);
    const b = biomeAt(x, y);
    if (["sea", "lake", "river"].includes(b) || !clearOf(x, y, 40)) continue;
    props.push({ kind: "rock", x, y, s: 0.5 + rng() * 1.1, hue: rng() });
  }
  // lantern posts along the road — the reason it is called the Lantern Road
  for (const [a, b] of ROAD_EDGES) {
    const A = ROAD_NODES[a], B = ROAD_NODES[b];
    const len = dist(A[0], A[1], B[0], B[1]);
    const steps = Math.floor(len / 230);
    for (let i = 1; i <= steps; i++) {
      const t = i / (steps + 1);
      const x = A[0] + (B[0] - A[0]) * t, y = A[1] + (B[1] - A[1]) * t;
      const side = i % 2 ? 34 : -34;
      const ang = Math.atan2(B[1] - A[1], B[0] - A[0]) + Math.PI / 2;
      props.push({ kind: "lamp", x: x + Math.cos(ang) * side, y: y + Math.sin(ang) * side, s: 1, hue: rng() });
    }
  }
  for (const h of HOUSES) props.push({ kind: "house", x: h.x, y: h.y, s: 1, house: h });
  return props.sort((p, q) => p.y - q.y);
}

export function colliders() {
  const list = HOUSES.map((h) => ({ x: h.x, y: h.y + 8, r: Math.max(h.w, h.h) * 0.46 }));
  list.push(
    { x: 1380, y: 640, r: 62 }, { x: 2320, y: 480, r: 58 }, { x: 330, y: 700, r: 54 },
    { x: 650, y: 1150, r: 40 },
  );
  return list;
}

// Shortest route along the road graph, snapped from/to the nearest nodes.
export function routeTo(fromX, fromY, toX, toY) {
  const names = Object.keys(ROAD_NODES);
  const nearest = (x, y) => names.reduce((best, n) =>
    dist(x, y, ...ROAD_NODES[n]) < dist(x, y, ...ROAD_NODES[best]) ? n : best, names[0]);
  const start = nearest(fromX, fromY), goal = nearest(toX, toY);
  const distMap = { [start]: 0 }, prev = {}, open = new Set(names);
  while (open.size) {
    let cur = null;
    for (const n of open) if (cur === null || (distMap[n] ?? 1e18) < (distMap[cur] ?? 1e18)) cur = n;
    if (cur === goal || distMap[cur] === undefined) break;
    open.delete(cur);
    for (const [a, b] of ROAD_EDGES) {
      const next = a === cur ? b : b === cur ? a : null;
      if (!next || !open.has(next)) continue;
      const d = distMap[cur] + dist(...ROAD_NODES[cur], ...ROAD_NODES[next]);
      if (d < (distMap[next] ?? 1e18)) { distMap[next] = d; prev[next] = cur; }
    }
  }
  const path = [];
  let cur = goal;
  while (cur) { path.unshift(ROAD_NODES[cur]); if (cur === start) break; cur = prev[cur]; }
  return [[fromX, fromY], ...path, [toX, toY]];
}

export const clampToWorld = (e, r = 30) => {
  e.x = clamp(e.x, r, WORLD.w - r);
  e.y = clamp(e.y, r + 40, WORLD.h - r);
};
