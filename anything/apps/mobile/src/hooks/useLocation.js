/**
 * useLocation — manages expo-location permissions and real-time GPS tracking.
 * Background location is requested before run starts.
 */
import { useState, useCallback, useRef } from "react";
import * as Location from "expo-location";
import { latLngToCell, haversineMeters } from "../utils/hexUtils";

export function useLocation() {
  const [fgGranted, setFgGranted] = useState(false);
  const [bgGranted, setBgGranted] = useState(false);
  const [checking, setChecking] = useState(false);
  const watcherRef = useRef(null);

  const requestForeground = useCallback(async () => {
    setChecking(true);
    const { status } = await Location.requestForegroundPermissionsAsync();
    const granted = status === "granted";
    setFgGranted(granted);
    setChecking(false);
    return granted;
  }, []);

  const requestBackground = useCallback(async () => {
    const { status } = await Location.requestBackgroundPermissionsAsync();
    const granted = status === "granted";
    setBgGranted(granted);
    return granted;
  }, []);

  /**
   * Start watching GPS position during a run.
   * Calls onUpdate({ lat, lng, accuracy, speed, cellId, timestamp }) for each valid fix.
   * Calls onCellVisit(cellId) when user spends 2+ consecutive fixes in same cell.
   */
  const startTracking = useCallback(async ({ onUpdate, onCellVisit }) => {
    if (watcherRef.current) {
      await watcherRef.current.remove();
    }

    let lastCellId = null;
    let consecutiveCount = 0;
    const visitedThisRun = new Set();

    watcherRef.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 3000, // every 3 seconds
        distanceInterval: 5, // or every 5 meters
      },
      (loc) => {
        const { latitude: lat, longitude: lng, accuracy, speed } = loc.coords;

        // Filter bad fixes
        if (accuracy > 25 || (speed !== null && speed > 7)) return;

        const cellId = latLngToCell(lat, lng);
        const timestamp = loc.timestamp;

        onUpdate?.({ lat, lng, accuracy, speed, cellId, timestamp });

        // Track consecutive time in same cell
        if (cellId === lastCellId) {
          consecutiveCount++;
          if (consecutiveCount >= 2 && !visitedThisRun.has(cellId)) {
            visitedThisRun.add(cellId);
            onCellVisit?.(cellId, lat, lng);
          }
        } else {
          lastCellId = cellId;
          consecutiveCount = 1;
        }
      },
    );

    return visitedThisRun;
  }, []);

  const stopTracking = useCallback(async () => {
    if (watcherRef.current) {
      await watcherRef.current.remove();
      watcherRef.current = null;
    }
  }, []);

  return {
    fgGranted,
    bgGranted,
    checking,
    requestForeground,
    requestBackground,
    startTracking,
    stopTracking,
  };
}
