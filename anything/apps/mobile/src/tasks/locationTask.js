/**
 * locationTask.js — StreetWars GPS Point Accumulator (city-agnostic)
 *
 * Maintains a module-level GPS point store that map.jsx reads on a 5-second
 * interval during runs. The Jaipur-hardcoded bounding box has been replaced
 * with a dynamic bbox that callers set via setBbox() before starting a run.
 *
 * Exported API:
 *   setBbox(bbox)                        — set city bounding box filter before run
 *   startBackgroundTracking(onLocation?) — start accumulating GPS points
 *   stopBackgroundTracking()             — stop and remove the watcher
 *   getTrackedPoints()                   — shallow copy of current points
 *   clearTrackedPoints()                 — reset the array
 */

import * as Location from "expo-location";

// ─── Module-level state (survives component re-renders) ───────────────────────
/** @type {{ latitude: number, longitude: number, timestamp: number, accuracy: number, speed: number }[]} */
let _trackedPoints = [];

/** expo-location subscription handle */
let _watcher = null;

/**
 * Dynamic city bounding box.
 * Shape: { minLat, maxLat, minLng, maxLng }
 * If null, no city filter is applied (accept all geolocations).
 */
let _bbox = null;

// ─── Public: set city bounding box ───────────────────────────────────────────

/**
 * Set the bounding box filter for this run.
 * Call this with getCityBbox() result BEFORE calling startBackgroundTracking().
 *
 * @param {{ minLat: number, maxLat: number, minLng: number, maxLng: number } | null} bbox
 */
export function setBbox(bbox) {
  _bbox = bbox;
  console.log("[locationTask] bbox set:", bbox);
}

// ─── Filter helper ────────────────────────────────────────────────────────────
function passesFilters(latitude, longitude, accuracy, speed) {
  // Accuracy gate
  if (typeof accuracy !== "number" || accuracy > 25) return false;
  // Speed gates
  if (speed === null || speed === undefined || speed < 0) return false;
  if (speed > 7) return false; // >~25 km/h = vehicle, reject
  // City bounding box (optional)
  if (_bbox) {
    if (
      latitude < _bbox.minLat ||
      latitude > _bbox.maxLat ||
      longitude < _bbox.minLng ||
      longitude > _bbox.maxLng
    )
      return false;
  }
  return true;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Start accumulating GPS points.
 * Best-effort requests background location permission so the watcher
 * stays alive when the screen locks (requires UIBackgroundModes location
 * in app.json on iOS).
 *
 * @param {Function} [onLocation] — optional callback(point) per accepted fix
 * @returns {Promise<boolean>} true if started successfully
 */
export async function startBackgroundTracking(onLocation) {
  console.log("[locationTask] startBackgroundTracking called");

  // Stop any lingering watcher
  await stopBackgroundTracking();

  // Request background permission (best-effort — won't block if denied)
  try {
    const { status } = await Location.requestBackgroundPermissionsAsync();
    console.log("[locationTask] Background permission status:", status);
  } catch (e) {
    console.warn(
      "[locationTask] Background permission request failed:",
      e.message,
    );
  }

  _watcher = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.BestForNavigation,
      timeInterval: 3000, // fire every 3 seconds
      distanceInterval: 5, // or every 5 metres — whichever comes first
    },
    (loc) => {
      const { latitude, longitude, accuracy, speed } = loc.coords;

      if (!passesFilters(latitude, longitude, accuracy, speed)) return;

      const point = {
        latitude,
        longitude,
        timestamp: loc.timestamp,
        accuracy,
        speed,
      };

      _trackedPoints.push(point);
      onLocation?.(point);
    },
  );

  console.log(
    "[locationTask] Watcher started — points so far:",
    _trackedPoints.length,
  );
  return true;
}

/**
 * Stop the GPS watcher.
 * Safe to call multiple times or before startBackgroundTracking.
 */
export async function stopBackgroundTracking() {
  if (_watcher) {
    _watcher.remove();
    _watcher = null;
    console.log("[locationTask] Watcher removed");
  }
}

/**
 * Return a shallow copy of all accumulated GPS points since the last clear.
 * Call every 5 s during a run to update visited cells on the map.
 */
export function getTrackedPoints() {
  return [..._trackedPoints];
}

/**
 * Empty the point store.
 * Call after reading final points at run end — before the next run.
 */
export function clearTrackedPoints() {
  const count = _trackedPoints.length;
  _trackedPoints = [];
  console.log(`[locationTask] Cleared ${count} tracked points`);
}
