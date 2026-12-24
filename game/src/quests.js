// The Lantern Road quest chain: five errands that cross the whole vale.
import { BEACONS } from "./config.js";

export const QUESTS = [
  {
    title: "The Lantern Road",
    objective: "Speak with Elder Maro in Emberwick",
    target: () => ({ x: 650, y: 1090, label: "Elder Maro" }),
  },
  {
    title: "Embers for the Dark",
    objective: "Gather ember shards from the meadows",
    target: (s) => nearestShard(s),
  },
  {
    title: "Oil for the Harbor",
    objective: "Take the wind-cart (E) and deliver lantern oil to Fisher Wren at Lantern Harbor",
    target: (s) => (s.player.mounted || s.cartNearHarbor
      ? { x: 2080, y: 1360, label: "Fisher Wren" }
      : { x: s.cart.x, y: s.cart.y, label: "Wind-cart" }),
  },
  {
    title: "Three Beacons",
    objective: "Light the beacons: Moss Shrine, Gale Windmill, Dawn Lighthouse",
    target: (s) => {
      const next = BEACONS.find((b) => !s.beaconsLit.includes(b.id));
      return next ? { x: next.x, y: next.y, label: next.name } : { x: 1580, y: 330, label: "Sunken Ruin" };
    },
  },
  {
    title: "The Thorn Guardian",
    objective: "Defeat the Thorn Guardian at the Sunken Ruin",
    target: () => ({ x: 1580, y: 330, label: "Thorn Guardian" }),
  },
  {
    title: "Dawn over Ember Vale",
    objective: "Return to Elder Maro in Emberwick",
    target: () => ({ x: 650, y: 1090, label: "Elder Maro" }),
  },
  {
    title: "Keeper of the Lantern Road",
    objective: "Free roam: find the 20 vale stars and 5 treasure chests",
    target: (s) => nearestStar(s),
  },
];

function nearestShard(s) {
  const left = s.shards.filter((sh) => !sh.taken);
  if (!left.length) return { x: 650, y: 1090, label: "Elder Maro" };
  const best = left.reduce((a, b) =>
    Math.hypot(b.x - s.player.x, b.y - s.player.y) < Math.hypot(a.x - s.player.x, a.y - s.player.y) ? b : a);
  return { x: best.x, y: best.y, label: "Ember shard" };
}

function nearestStar(s) {
  const left = s.stars.filter((st) => !st.taken);
  if (!left.length) return { x: 650, y: 1150, label: "Emberwick" };
  const best = left.reduce((a, b) =>
    Math.hypot(b.x - s.player.x, b.y - s.player.y) < Math.hypot(a.x - s.player.x, a.y - s.player.y) ? b : a);
  return { x: best.x, y: best.y, label: "Vale star" };
}

export function questProgress(s) {
  switch (s.quest) {
    case 1: return `${Math.min(s.shardsHeld, 5)} / 5 shards`;
    case 3: return `${s.beaconsLit.length} / 3 beacons lit`;
    case 6: return `${s.starsFound} / 20 stars · ${s.chestsOpened} / 5 chests`;
    default: return "";
  }
}

export const ELDER_LINES = {
  start: [
    "Elder Maro: \"Ah, a traveler with a lantern. Ember Vale has gone dim, friend.\"",
    "\"Gather 5 ember shards from the meadows, then take my wind-cart east.\"",
    "\"Light the three beacons, and the road will remember its way home.\"",
  ],
  waiting: ["Elder Maro: \"The shards glow where the grass is tall. Follow the gold route on your map (M).\""],
  done: [
    "Elder Maro: \"Look — every beacon burning, and the harbor lit like a festival.\"",
    "\"You are Keeper of the Lantern Road now. The vale is yours to wander.\"",
  ],
};

export const NPC_LINES = {
  fisher: [
    "Fisher Wren: \"Lantern oil, at last! The boats will find the quay tonight.\"",
    "\"Now the beacons: shrine west, windmill north, lighthouse on the dawn coast.\"",
  ],
  miller: ["Miller Bram: \"Wind's up! Mind the sails, and take a barley bun for the road.\""],
  child: ["Pip: \"I hid twenty vale stars all over! Bet you can't find them all!\""],
  merchant: ["Merchant Sella: \"Shards, stars, stories — I buy them all. Well, mostly stories.\""],
  keeper: ["Keeper Ivo: \"The lighthouse beam turns for whoever lights it. That could be you.\""],
};
