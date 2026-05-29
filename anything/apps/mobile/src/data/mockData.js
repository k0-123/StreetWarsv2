/**
 * mockData.js — StreetWars V2 · Jaipur, India
 * Real data flows from /api/* endpoints.
 * This file provides: constants, territory colors, map config,
 * level system, challenge templates, and IST utilities.
 */

// ─── Territory Colors ─────────────────────────────────────────────────────────
export const TERRITORY_COLORS = [
  { id: "blue", hex: "#2563EB", name: "Cobalt" },
  { id: "red", hex: "#DC2626", name: "Crimson" },
  { id: "green", hex: "#16A34A", name: "Forest" },
  { id: "purple", hex: "#9333EA", name: "Violet" },
  { id: "orange", hex: "#EA580C", name: "Blaze" },
  { id: "pink", hex: "#EC4899", name: "Neon" },
];

// ─── Jaipur Map Config ────────────────────────────────────────────────────────
export const INITIAL_MAP_REGION = {
  latitude: 26.9124,
  longitude: 75.7873,
  latitudeDelta: 0.12,
  longitudeDelta: 0.12,
};

export const JAIPUR_CENTER = { latitude: 26.9124, longitude: 75.7873 };

export const MAP_STYLE = [
  { featureType: "poi", elementType: "all", stylers: [{ visibility: "off" }] },
  {
    featureType: "transit",
    elementType: "all",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "road",
    elementType: "labels.icon",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "landscape",
    elementType: "geometry",
    stylers: [{ color: "#f8f3ee" }],
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#ffffff" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#e8dfd0" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#c5dde8" }],
  },
  {
    featureType: "road",
    elementType: "labels.text.fill",
    stylers: [{ color: "#9ca3af" }],
  },
  {
    featureType: "administrative",
    elementType: "labels.text.fill",
    stylers: [{ color: "#374151" }],
  },
  {
    featureType: "road.arterial",
    elementType: "geometry",
    stylers: [{ color: "#f1f0eb" }],
  },
];

// ─── Level System ─────────────────────────────────────────────────────────────
export const LEVELS = [
  { level: 1, name: "Pavement Rookie", color: "#6B7280", bg: "#F3F4F6", xp: 0 },
  {
    level: 2,
    name: "Street Claimer",
    color: "#16A34A",
    bg: "#F0FDF4",
    xp: 500,
  },
  { level: 3, name: "Block Baron", color: "#9333EA", bg: "#F5F3FF", xp: 1500 },
  {
    level: 4,
    name: "Empire Builder",
    color: "#2563EB",
    bg: "#EFF6FF",
    xp: 3500,
  },
  { level: 5, name: "City Legend", color: "#DC2626", bg: "#FEF2F2", xp: 7000 },
  {
    level: 6,
    name: "Lord of Jaipur",
    color: "#854D0E",
    bg: "#FEF9C3",
    xp: 15000,
  },
];

export const XP_THRESHOLDS = LEVELS.map((l) => l.xp);

export function getLevelInfo(xp = 0) {
  let info = LEVELS[0];
  for (const l of LEVELS) {
    if (xp >= l.xp) info = l;
  }
  const nextIdx = LEVELS.indexOf(info) + 1;
  const nextLevel = LEVELS[nextIdx] || null;
  const xpInLevel = xp - info.xp;
  const xpRange = nextLevel ? nextLevel.xp - info.xp : 1;
  return {
    ...info,
    nextLevel,
    xpInLevel,
    xpRange,
    percent: Math.min(Math.round((xpInLevel / xpRange) * 100), 100),
  };
}

// ─── Block Level Info ─────────────────────────────────────────────────────────
export const BLOCK_LEVELS = [
  { level: 1, name: "Explored", color: "#9CA3AF", runsNeeded: 1 },
  { level: 2, name: "Claimed", color: "#3B82F6", runsNeeded: 3 },
  { level: 3, name: "Stronghold", color: "#8B5CF6", runsNeeded: 10 },
  { level: 4, name: "Fortress", color: "#F59E0B", runsNeeded: 25 },
];

// ─── Daily Challenge Templates ────────────────────────────────────────────────
export const DAILY_CHALLENGES = [
  {
    id: "dc1",
    icon: "🏃",
    title: "Run 2 Miles",
    desc: "Complete a 2-mile run today",
    xp: 50,
    metric: "miles",
    target: 2,
  },
  {
    id: "dc2",
    icon: "⚔️",
    title: "Steal a Block",
    desc: "Conquer one rival territory",
    xp: 80,
    metric: "conquered",
    target: 1,
  },
  {
    id: "dc3",
    icon: "🛡️",
    title: "Defend Turf",
    desc: "Run through 3 blocks you own",
    xp: 40,
    metric: "defended",
    target: 3,
  },
  {
    id: "dc4",
    icon: "🌅",
    title: "Dawn Runner",
    desc: "Complete a run before 8am",
    xp: 100,
    metric: "dawn",
    target: 1,
  },
];

export const WEEKLY_CHALLENGES = [
  {
    id: "wc1",
    icon: "🏙️",
    title: "City Expander",
    desc: "Claim 15 new blocks this week",
    xp: 300,
    metric: "claimed",
    target: 15,
  },
  {
    id: "wc2",
    icon: "🗺️",
    title: "Rival Slayer",
    desc: "Steal from 3 rival territories",
    xp: 250,
    metric: "conquered",
    target: 3,
  },
  {
    id: "wc3",
    icon: "💪",
    title: "Endurance King",
    desc: "Run 20 miles total this week",
    xp: 400,
    metric: "miles",
    target: 20,
  },
  {
    id: "wc4",
    icon: "🔥",
    title: "Consistent",
    desc: "Run at least once every day",
    xp: 500,
    metric: "run_days",
    target: 7,
  },
];

export const SPECIAL_CHALLENGES = [
  {
    id: "sc1",
    icon: "🏰",
    title: "Keeper of the Pink City",
    desc: "Own Hawa Mahal",
    xp: 2000,
    special: "hawa_mahal",
    locked: false,
  },
  {
    id: "sc2",
    icon: "🌙",
    title: "Night Owl",
    desc: "Claim a block after 10pm",
    xp: 200,
    special: "night",
    locked: false,
  },
  {
    id: "sc3",
    icon: "🏆",
    title: "Top Dog",
    desc: "Reach #1 on leaderboard",
    xp: 1000,
    special: "rank1",
    locked: true,
  },
  {
    id: "sc4",
    icon: "👑",
    title: "Empire 100",
    desc: "Own 100+ blocks at once",
    xp: 5000,
    special: "empire100",
    locked: true,
  },
];

// ─── Achievements (static definitions) ───────────────────────────────────────
export const ACHIEVEMENTS = [
  {
    id: "a1",
    title: "First Blood",
    desc: "Claimed your first block",
    icon: "🏃",
    check: (u) => u.total_blocks >= 1,
  },
  {
    id: "a2",
    title: "Block Baron",
    desc: "Own 10+ city blocks",
    icon: "👑",
    check: (u) => u.total_blocks >= 10,
  },
  {
    id: "a3",
    title: "Marathoner",
    desc: "26+ miles total distance",
    icon: "🥇",
    check: (u) => u.total_miles >= 26,
  },
  {
    id: "a4",
    title: "Rival Slayer",
    desc: "Conquered a rival block",
    icon: "⚔️",
    check: () => false,
  }, // from runs
  {
    id: "a5",
    title: "Empire Builder",
    desc: "Own 50+ city blocks",
    icon: "🏙️",
    check: (u) => u.total_blocks >= 50,
  },
  {
    id: "a6",
    title: "Pink City Keeper",
    desc: "Own Hawa Mahal",
    icon: "🏰",
    check: () => false,
  }, // from landmarks
  {
    id: "a7",
    title: "Speed Demon",
    desc: "5+ miles in a single run",
    icon: "⚡",
    check: () => false,
  }, // from runs
  {
    id: "a8",
    title: "Unstoppable",
    desc: "Own 100+ blocks",
    icon: "🛡️",
    check: (u) => u.total_blocks >= 100,
  },
];

// ─── IST Display Utilities ────────────────────────────────────────────────────

/** Format a UTC ISO date to IST time string */
export function toISTString(isoDate) {
  if (!isoDate) return "";
  const ist = new Date(new Date(isoDate).getTime() + 5.5 * 3600 * 1000);
  return ist.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/** Relative date label (Today / Yesterday / N days ago / date) */
export function formatRunDate(isoDate) {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  const now = new Date();
  const diff = Math.floor((now - d) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return `${diff} days ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/** Format duration in seconds as mm:ss or hh:mm:ss */
export function formatDuration(secs) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60)
    .toString()
    .padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

/** Format pace in min/mi from (seconds, miles) */
export function formatPace(secs, miles) {
  if (!miles || miles <= 0) return "--";
  const paceMin = secs / 60 / miles;
  const paceM = Math.floor(paceMin);
  const paceS = Math.round((paceMin - paceM) * 60)
    .toString()
    .padStart(2, "0");
  return `${paceM}:${paceS}/mi`;
}

// ─── Weekly activity placeholder ─────────────────────────────────────────────
export const EMPTY_WEEKLY = [
  { day: "M", miles: 0, blocks: 0 },
  { day: "T", miles: 0, blocks: 0 },
  { day: "W", miles: 0, blocks: 0 },
  { day: "T", miles: 0, blocks: 0 },
  { day: "F", miles: 0, blocks: 0 },
  { day: "S", miles: 0, blocks: 0 },
  { day: "S", miles: 0, blocks: 0 },
];

// ─── Crew colors ──────────────────────────────────────────────────────────────
export const CREW_COLORS = [
  "#2563EB",
  "#DC2626",
  "#16A34A",
  "#9333EA",
  "#EA580C",
  "#EC4899",
  "#0891B2",
];

// ─── Backward-compat shims (screens being migrated to real API data) ──────────
export const runners = [
  {
    id: "user",
    name: "You",
    username: "@you",
    color: "#2563EB",
    streets: 0,
    miles: 0,
    rank: 1,
    weeklyStreets: 0,
    level: "Pavement Rookie",
    avatar: "Y",
    weeklyMiles: 0,
  },
  {
    id: "u2",
    name: "Arjun Sharma",
    username: "@arjun_s",
    color: "#DC2626",
    streets: 42,
    miles: 28.1,
    rank: 2,
    weeklyStreets: 8,
    level: "Block Baron",
    avatar: "A",
    weeklyMiles: 5.4,
  },
  {
    id: "u3",
    name: "Rohan Kumar",
    username: "@rohan_k",
    color: "#16A34A",
    streets: 38,
    miles: 25.6,
    rank: 3,
    weeklyStreets: 11,
    level: "Block Baron",
    avatar: "R",
    weeklyMiles: 7.1,
  },
  {
    id: "u4",
    name: "Priya Mehta",
    username: "@priya_m",
    color: "#9333EA",
    streets: 31,
    miles: 21.2,
    rank: 4,
    weeklyStreets: 6,
    level: "Street Claimer",
    avatar: "P",
    weeklyMiles: 3.8,
  },
  {
    id: "u5",
    name: "Vikram Joshi",
    username: "@vikram_j",
    color: "#EA580C",
    streets: 24,
    miles: 16.8,
    rank: 5,
    weeklyStreets: 4,
    level: "Pavement Rookie",
    avatar: "V",
    weeklyMiles: 2.6,
  },
];

export const achievements = [
  {
    id: "a1",
    title: "First Blood",
    desc: "Claimed your first block",
    icon: "🏃",
    earned: true,
  },
  {
    id: "a2",
    title: "Block Baron",
    desc: "Own 10+ city blocks",
    icon: "👑",
    earned: true,
  },
  {
    id: "a3",
    title: "Dawn Patrol",
    desc: "Ran before 6am",
    icon: "🌅",
    earned: false,
  },
  {
    id: "a4",
    title: "Rival Slayer",
    desc: "Conquered a rival block",
    icon: "⚔️",
    earned: false,
  },
  {
    id: "a5",
    title: "Empire Builder",
    desc: "Own 50+ city blocks",
    icon: "🏙️",
    earned: false,
  },
  {
    id: "a6",
    title: "Pink City Keeper",
    desc: "Own Hawa Mahal",
    icon: "🏰",
    earned: false,
  },
  {
    id: "a7",
    title: "Marathoner",
    desc: "26+ miles covered",
    icon: "🥇",
    earned: false,
  },
  {
    id: "a8",
    title: "Unstoppable",
    desc: "Own 100+ blocks",
    icon: "🛡️",
    earned: false,
  },
];

export const recentActivity = [
  {
    id: "r1",
    type: "claimed",
    text: "You claimed Hawa Mahal block",
    time: "2m ago",
    color: "#2563EB",
  },
  {
    id: "r2",
    type: "stolen",
    text: "Arjun stole your MI Road block!",
    time: "18m ago",
    color: "#DC2626",
  },
  {
    id: "r3",
    type: "claimed",
    text: "You claimed Albert Hall area",
    time: "1h ago",
    color: "#2563EB",
  },
  {
    id: "r4",
    type: "claimed",
    text: "Rohan claimed City Palace",
    time: "2h ago",
    color: "#16A34A",
  },
  {
    id: "r5",
    type: "alert",
    text: "Johri Bazaar territory fading!",
    time: "3h ago",
    color: "#9333EA",
  },
];

export const weeklyActivity = [
  { day: "M", miles: 3.2, streets: 4 },
  { day: "T", miles: 0, streets: 0 },
  { day: "W", miles: 5.8, streets: 7 },
  { day: "T", miles: 2.1, streets: 2 },
  { day: "F", miles: 4.5, streets: 5 },
  { day: "S", miles: 6.2, streets: 8 },
  { day: "S", miles: 3.1, streets: 3 },
];
