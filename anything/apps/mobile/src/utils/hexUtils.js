/**
 * hexUtils.js — City-agnostic grid system for StreetWars
 *
 * Uses a flat lat/lng quantized grid (~150m × 150m cells).
 * Cell ID format: "${latQ}_${lngQ}"
 *   latQ = Math.floor(lat / LAT_STEP)
 *   lngQ = Math.floor(lng / LNG_STEP)
 *
 * City detection uses Nominatim reverse geocoding (no API key needed).
 * All Jaipur-specific constants removed — city is dynamic.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

// ─── Grid resolution (~150m per cell) ────────────────────────────────────────
export const LAT_STEP = 0.00135;
export const LNG_STEP = 0.00162;

// ─── City radius ──────────────────────────────────────────────────────────────
export const CITY_RADIUS_KM = 50;

// ─── Nominatim headers (required — they block requests without User-Agent) ────
const NOMINATIM_HEADERS = {
  "User-Agent": "StreetWars/1.0 (contact@streetwars.app)",
  Accept: "application/json",
};

// ─── Sleep helper for Nominatim rate limit (1 req/sec) ───────────────────────
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── Core grid functions ──────────────────────────────────────────────────────

/** Convert lat/lng to cell ID */
export function latLngToCell(lat, lng) {
  const latQ = Math.floor(lat / LAT_STEP);
  const lngQ = Math.floor(lng / LNG_STEP);
  return `${latQ}_${lngQ}`;
}

/** Get cell center lat/lng from cell ID */
export function cellToLatLng(cellId) {
  const [latQ, lngQ] = cellId.split("_").map(Number);
  return {
    lat: (latQ + 0.5) * LAT_STEP,
    lng: (lngQ + 0.5) * LNG_STEP,
  };
}

/** Get cell boundary as polygon coords for react-native-maps */
export function cellToBoundary(cellId) {
  const [latQ, lngQ] = cellId.split("_").map(Number);
  const sw_lat = latQ * LAT_STEP;
  const sw_lng = lngQ * LNG_STEP;
  const ne_lat = sw_lat + LAT_STEP;
  const ne_lng = sw_lng + LNG_STEP;

  return [
    { latitude: sw_lat, longitude: sw_lng },
    { latitude: ne_lat, longitude: sw_lng },
    { latitude: ne_lat, longitude: ne_lng },
    { latitude: sw_lat, longitude: ne_lng },
  ];
}

/** Haversine distance between two points in miles */
export function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 3958.8;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Haversine distance in meters */
export function haversineMeters(lat1, lng1, lat2, lng2) {
  return haversineDistance(lat1, lng1, lat2, lng2) * 1609.344;
}

/** Get neighbor cell IDs (4-connected grid) */
export function getNeighborCells(cellId) {
  const [latQ, lngQ] = cellId.split("_").map(Number);
  return [
    `${latQ + 1}_${lngQ}`,
    `${latQ - 1}_${lngQ}`,
    `${latQ}_${lngQ + 1}`,
    `${latQ}_${lngQ - 1}`,
  ];
}

// ─── City detection (Nominatim reverse geocoding) ─────────────────────────────

/**
 * Detect city name from GPS coordinates using Nominatim.
 * Returns a lowercase, underscore-separated city slug.
 * e.g. "Jaipur" → "jaipur", "New York" → "new_york"
 * Caches result in AsyncStorage under "userCity".
 * Returns "unknown" on network failure.
 */
export async function detectCity(latitude, longitude) {
  console.log(`[hexUtils] detectCity(${latitude}, ${longitude})`);
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&zoom=10`;
    const res = await fetch(url, { headers: NOMINATIM_HEADERS });
    if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
    const data = await res.json();
    const raw =
      data?.address?.city ||
      data?.address?.town ||
      data?.address?.county ||
      data?.address?.state_district ||
      "unknown";
    const slug = raw.toLowerCase().trim().replace(/\s+/g, "_");
    console.log(`[hexUtils] detectCity result: "${raw}" → "${slug}"`);
    await AsyncStorage.setItem("userCity", slug).catch(() => {});
    return slug;
  } catch (e) {
    console.warn("[hexUtils] detectCity failed:", e.message);
    return "unknown";
  }
}

/**
 * Get the lat/lng center of a city by name using Nominatim search.
 * Returns { latitude, longitude }.
 * Caches result in AsyncStorage under "cityCenter_{cityName}".
 * Falls back to { latitude: 0, longitude: 0 } on failure.
 */
export async function getCityCenter(cityName) {
  console.log(`[hexUtils] getCityCenter("${cityName}")`);
  const cacheKey = `cityCenter_${cityName}`;
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      console.log("[hexUtils] getCityCenter cache hit:", parsed);
      return parsed;
    }
  } catch (_) {}

  try {
    const displayName = cityName.replace(/_/g, " ");
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(displayName)}&format=json&limit=1`;
    const res = await fetch(url, { headers: NOMINATIM_HEADERS });
    if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
    const data = await res.json();
    if (!data || data.length === 0) throw new Error("No results");
    const center = {
      latitude: parseFloat(data[0].lat),
      longitude: parseFloat(data[0].lon),
    };
    console.log("[hexUtils] getCityCenter result:", center);
    await AsyncStorage.setItem(cacheKey, JSON.stringify(center)).catch(
      () => {},
    );
    return center;
  } catch (e) {
    console.warn("[hexUtils] getCityCenter failed:", e.message);
    return { latitude: 20.5937, longitude: 78.9629 }; // India center fallback
  }
}

/**
 * Calculate a bounding box from a center point and radius in km.
 * Uses simple degree-offset math (1° lat ≈ 111 km).
 * Returns { minLat, maxLat, minLng, maxLng }.
 */
export function getCityBbox(centerLat, centerLng, radiusKm = CITY_RADIUS_KM) {
  const latDelta = radiusKm / 111.0;
  const lngDelta = radiusKm / (111.0 * Math.cos((centerLat * Math.PI) / 180));
  return {
    minLat: centerLat - latDelta,
    maxLat: centerLat + latDelta,
    minLng: centerLng - lngDelta,
    maxLng: centerLng + lngDelta,
  };
}

/**
 * Check whether a lat/lng falls inside a bounding box.
 * bbox = { minLat, maxLat, minLng, maxLng }
 */
export function isInCity(lat, lng, bbox) {
  if (!bbox) return true; // no filter = accept all
  return (
    lat >= bbox.minLat &&
    lat <= bbox.maxLat &&
    lng >= bbox.minLng &&
    lng <= bbox.maxLng
  );
}

// ─── City grid generation (cached) ───────────────────────────────────────────

/**
 * Generate all cell IDs within the city bounding box.
 * Same logic as old getJaipurHexGrid() but uses dynamic bbox.
 * Caches result in AsyncStorage under "cityGrid_{cityName}".
 *
 * @param {number} centerLat
 * @param {number} centerLng
 * @param {number} radiusKm
 * @param {string} cityName  — used as cache key
 * @returns {Promise<string[]>}
 */
export async function getCityGrid(
  centerLat,
  centerLng,
  radiusKm = CITY_RADIUS_KM,
  cityName = "city",
) {
  const cacheKey = `cityGrid_${cityName}`;
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const arr = JSON.parse(cached);
      console.log(`[hexUtils] getCityGrid cache hit: ${arr.length} cells`);
      return arr;
    }
  } catch (_) {}

  console.log(`[hexUtils] getCityGrid generating for "${cityName}"...`);
  const bbox = getCityBbox(centerLat, centerLng, radiusKm);
  const cells = [];

  for (let lat = bbox.minLat; lat < bbox.maxLat; lat += LAT_STEP) {
    for (let lng = bbox.minLng; lng < bbox.maxLng; lng += LNG_STEP) {
      cells.push(latLngToCell(lat, lng));
    }
  }

  console.log(`[hexUtils] getCityGrid generated ${cells.length} cells`);
  AsyncStorage.setItem(cacheKey, JSON.stringify(cells)).catch(() => {});
  return cells;
}

// ─── Map style (clean minimal, no Google branding) ────────────────────────────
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
];

// Alias for backward-compat with mockData imports
export const JAIPUR_MAP_STYLE = MAP_STYLE;

// ─── Block rendering helpers ──────────────────────────────────────────────────

/** Block fill opacity by level (1–4) */
export function blockOpacity(level) {
  const opacities = [0.25, 0.38, 0.52, 0.7];
  return opacities[Math.max(0, Math.min(level - 1, 3))];
}

/** hex color + alpha → CSS rgba string */
export function hexToRgba(hex, alpha) {
  if (!hex || hex.length < 7) return `rgba(100,100,100,${alpha})`;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Convert a UTC date to IST (UTC+5:30) */
export function toIST(date) {
  const d = new Date(date);
  d.setMinutes(d.getMinutes() + 330);
  return d;
}

// ─── Backward-compat shims (kept so old imports don't break) ─────────────────
// These are stubbed — map.jsx now reads city dynamically.
export const JAIPUR_CENTER = { latitude: 26.9124, longitude: 75.7873 };
export const INITIAL_MAP_REGION = {
  latitude: 26.9124,
  longitude: 75.7873,
  latitudeDelta: 0.12,
  longitudeDelta: 0.12,
};
// Empty — landmarks now come from the database per-city
export const JAIPUR_LANDMARKS = [];
export const LANDMARK_CELL_SET = new Set();
export const LANDMARK_BY_CELL = {};
// Stub — use getCityGrid() instead
export async function getJaipurHexGrid() {
  return getCityGrid(26.9124, 75.7873, CITY_RADIUS_KM, "jaipur");
}
