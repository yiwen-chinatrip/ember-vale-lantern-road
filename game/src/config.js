// Ember Vale — world constants, palette and the named places of the vale.

export const WORLD = { w: 2600, h: 1900, squash: 0.72 };

export const PALETTE = {
  ink: "#22303c",
  parchment: "#f6ead2",
  gold: "#f2b544",
  ember: "#ff7a3c",
  teal: "#1f7a78",
  cream: "#fff7e6",
};

export const LANDMARKS = [
  { id: "town", name: "Emberwick", x: 650, y: 1150, icon: "⌂" },
  { id: "shrine", name: "Moss Shrine", x: 330, y: 700, icon: "✦" },
  { id: "windmill", name: "Gale Windmill", x: 1380, y: 640, icon: "✳" },
  { id: "ruin", name: "Sunken Ruin", x: 1580, y: 330, icon: "♜" },
  { id: "harbor", name: "Lantern Harbor", x: 2080, y: 1420, icon: "⚓" },
  { id: "lighthouse", name: "Dawn Lighthouse", x: 2320, y: 480, icon: "☀" },
  { id: "farm", name: "Barley Farm", x: 900, y: 1520, icon: "❀" },
];

export const BEACONS = [
  { id: "shrine", name: "Moss Shrine beacon", x: 330, y: 640 },
  { id: "windmill", name: "Gale Windmill beacon", x: 1450, y: 600 },
  { id: "lighthouse", name: "Dawn Lighthouse beacon", x: 2320, y: 430 },
];

// The lantern road: one network of waypoints every route is drawn along.
export const ROAD_NODES = {
  town: [650, 1150], bridgeW: [980, 1080], bridge: [1100, 1060], bridgeE: [1230, 1020],
  cross: [1400, 900], windmill: [1380, 700], ruinGate: [1520, 470], ruin: [1580, 380],
  harborRoad: [1700, 1180], harbor: [2050, 1400], coast: [2240, 1050], lighthouse: [2300, 560],
  shrineRoad: [480, 900], shrine: [340, 730], farm: [900, 1480],
};
export const ROAD_EDGES = [
  ["town", "bridgeW"], ["bridgeW", "bridge"], ["bridge", "bridgeE"], ["bridgeE", "cross"],
  ["cross", "windmill"], ["windmill", "ruinGate"], ["ruinGate", "ruin"],
  ["cross", "harborRoad"], ["harborRoad", "harbor"], ["harbor", "coast"], ["coast", "lighthouse"],
  ["town", "shrineRoad"], ["shrineRoad", "shrine"], ["town", "farm"], ["farm", "harborRoad"],
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const lerp = (a, b, t) => a + (b - a) * t;

export function hash2(x, y) {
  let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return dist(px, py, ax + dx * t, ay + dy * t);
}
