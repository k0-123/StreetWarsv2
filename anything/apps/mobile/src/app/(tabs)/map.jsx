/**
 * map.jsx — StreetWars Live Map (City-Agnostic + Enhanced UI)
 *
 * Task 2D: Dynamic city from AsyncStorage / GPS detection
 * Task 2E: Dynamic bbox passed to locationTask.setBbox()
 * Task 3A: Block tap bottom sheet (owner, stats, bounty, landmark)
 * Task 3B: Conquest ripple animations on newly claimed blocks
 * Task 3C: War zone ⚔️ markers on hot blocks (defended < 24h by rivals)
 * Task 3D: Landmark glow — dashed gold for unclaimed, solid + 👑 for owned
 * Task 3E: Mini stats bar above tab bar (rank, rival gap)
 * Task 3F: Live rival dots every 30s during active runs
 * Task 3G: Fog of war overlay (dark hexes user hasn't visited)
 */
import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  ScrollView,
  Modal,
  Pressable,
  Alert,
  Easing,
} from "react-native";
import MapView, {
  Polygon,
  Marker,
  Polyline,
  PROVIDER_GOOGLE,
} from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { MotiView } from "moti";
import {
  Bell,
  Play,
  Square,
  Zap,
  X,
  Navigation,
  Eye,
  EyeOff,
} from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import { useLocation } from "../../hooks/useLocation";
import {
  cellToBoundary,
  cellToLatLng,
  blockOpacity,
  hexToRgba,
  haversineDistance,
  latLngToCell,
  getCityCenter,
  getCityBbox,
  CITY_RADIUS_KM,
  MAP_STYLE,
} from "../../utils/hexUtils";
import {
  setBbox,
  startBackgroundTracking,
  stopBackgroundTracking,
  getTrackedPoints,
  clearTrackedPoints,
} from "../../tasks/locationTask";

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatTime(secs) {
  const m = Math.floor(secs / 60)
    .toString()
    .padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function daysAgo(dateStr) {
  const ms = Date.now() - new Date(dateStr).getTime();
  const d = Math.floor(ms / 86400000);
  if (d === 0) return "today";
  if (d === 1) return "1 day ago";
  return `${d} days ago`;
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { fgGranted, requestForeground, startTracking, stopTracking } =
    useLocation();

  // ── Refs ──────────────────────────────────────────────────────────────────
  const mapRef = useRef(null);
  const timerRef = useRef(null);
  const bgIntervalRef = useRef(null);
  const rivalIntervalRef = useRef(null);
  const locationPushRef = useRef(null);
  const toastAnim = useRef(new Animated.Value(-120)).current;
  const notifAnim = useRef(new Animated.Value(-420)).current;
  const sheetAnim = useRef(new Animated.Value(500)).current;
  const visitedCellsRef = useRef(new Set());
  const routePointsRef = useRef([]);
  const lastPositionRef = useRef(null);
  const ripplesRef = useRef([]); // { id, cellId, anim, opacAnim }
  const landmarksRef = useRef([]); // populated from blocks
  const fogVisitedRef = useRef(new Set()); // user's ever-visited hexes

  // ── State ─────────────────────────────────────────────────────────────────
  const [city, setCity] = useState("jaipur");
  const [cityCenter, setCityCenter] = useState({
    latitude: 26.9124,
    longitude: 75.7873,
  });
  const [blocks, setBlocks] = useState([]);
  const [ghostRuns, setGhostRuns] = useState([]);
  const [bounties, setBounties] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [rivalDots, setRivalDots] = useState([]); // live rival positions
  const [userPosition, setUserPosition] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [runTime, setRunTime] = useState(0);
  const [runDistance, setRunDistance] = useState(0);
  const [newCells, setNewCells] = useState([]);
  const [toastText, setToastText] = useState("");
  const [showNotifs, setShowNotifs] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [visibleRegion, setVisibleRegion] = useState(null);

  // Task 3A — block detail sheet
  const [selectedBlock, setSelectedBlock] = useState(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [sheetLoading, setSheetLoading] = useState(false);

  // Task 3B — ripple animations
  const [ripples, setRipples] = useState([]);

  // Task 3E — mini stats
  const [leaderboard, setLeaderboard] = useState([]);

  // Task 3G — fog of war
  const [fogEnabled, setFogEnabled] = useState(true);
  const [fogHexes, setFogHexes] = useState(new Set()); // all city hexes user HASN'T visited

  const userColor = user?.territory_color || "#2563EB";
  const userId = user?.id;
  const username = user?.username || "runner";

  // ── City init ─────────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem("userCity");
        const c = stored || "jaipur";
        console.log("[map] city:", c);
        setCity(c);
        const center = await getCityCenter(c);
        setCityCenter(center);
        mapRef.current?.animateToRegion(
          {
            latitude: center.latitude,
            longitude: center.longitude,
            latitudeDelta: 0.12,
            longitudeDelta: 0.12,
          },
          800,
        );
      } catch (e) {
        console.warn("[map] city init failed:", e.message);
      }
    })();
  }, []);

  // ── Fog of war: load user's visited hexes ─────────────────────────────────
  useEffect(() => {
    if (!userId) return;
    (async () => {
      try {
        const cacheKey = `visitedHexes_${userId}`;
        const cached = await AsyncStorage.getItem(cacheKey);
        const base = cached ? new Set(JSON.parse(cached)) : new Set();

        // Fetch recent runs from API (up to 200)
        const res = await fetch(`/api/sw-runs?user_id=${userId}&limit=200`);
        if (res.ok) {
          const d = await res.json();
          const runs = d.runs || [];
          for (const run of runs) {
            for (const hex of run.cell_ids_claimed || []) base.add(hex);
            for (const hex of run.cell_ids_conquered || []) base.add(hex);
          }
          fogVisitedRef.current = base;
          await AsyncStorage.setItem(cacheKey, JSON.stringify([...base]));
          console.log("[map] fog: loaded", base.size, "visited hexes");
        }
      } catch (e) {
        console.warn("[map] fog load failed:", e.message);
      }
    })();
  }, [userId]);

  // ── Data loading ──────────────────────────────────────────────────────────
  const loadBlocks = useCallback(async () => {
    try {
      console.log("[map] loadBlocks city:", city);
      const res = await fetch(`/api/blocks?city=${encodeURIComponent(city)}`);
      if (res.ok) {
        const d = await res.json();
        const blks = d.blocks || [];
        setBlocks(blks);
        // Update landmarksRef
        landmarksRef.current = blks.filter((b) => b.is_landmark);
      }
    } catch (e) {
      console.error("[map] loadBlocks:", e);
    }
  }, [city]);

  const loadGhostRuns = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch(
        `/api/sw-runs?ghost=1&city=${encodeURIComponent(city)}&user_id=${userId}`,
      );
      if (res.ok) {
        const d = await res.json();
        setGhostRuns(d.runs || []);
      }
    } catch (e) {
      console.error("[map] loadGhostRuns:", e);
    }
  }, [userId, city]);

  const loadBounties = useCallback(async () => {
    try {
      const res = await fetch(`/api/bounties?city=${encodeURIComponent(city)}`);
      if (res.ok) {
        const d = await res.json();
        setBounties(d.bounties || []);
      }
    } catch (e) {
      console.error("[map] loadBounties:", e);
    }
  }, [city]);

  const loadNotifications = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch(`/api/notifications?user_id=${userId}`);
      if (res.ok) {
        const d = await res.json();
        setNotifications(d.notifications || []);
        setUnreadCount(d.unread_count || 0);
      }
    } catch (e) {
      console.error("[map] loadNotifications:", e);
    }
  }, [userId]);

  const loadLeaderboard = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/users?city=${encodeURIComponent(city)}&limit=50`,
      );
      if (res.ok) {
        const d = await res.json();
        setLeaderboard(d.users || []);
      }
    } catch (e) {
      console.error("[map] loadLeaderboard:", e);
    }
  }, [city]);

  useFocusEffect(
    useCallback(() => {
      loadBlocks();
      loadGhostRuns();
      loadBounties();
      loadNotifications();
      loadLeaderboard();
      const poll = setInterval(loadBlocks, 30000);
      return () => clearInterval(poll);
    }, [
      loadBlocks,
      loadGhostRuns,
      loadBounties,
      loadNotifications,
      loadLeaderboard,
    ]),
  );

  // ── Mini stats (Task 3E) ───────────────────────────────────────────────────
  const miniStats = useMemo(() => {
    if (!leaderboard.length || !userId) return null;
    const idx = leaderboard.findIndex((u) => u.id === userId);
    if (idx === -1) return null;
    const rank = idx + 1;
    const myBlocks = leaderboard[idx].total_blocks || 0;
    const rival = idx > 0 ? leaderboard[idx - 1] : null;
    const rivalGap = rival ? (rival.total_blocks || 0) - myBlocks : 0;
    return { rank, myBlocks, rival, rivalGap };
  }, [leaderboard, userId]);

  // ── War zone blocks (Task 3C) ──────────────────────────────────────────────
  const warZoneBlocks = useMemo(() => {
    const cutoff = Date.now() - 24 * 3600 * 1000;
    return blocks
      .filter((b) => {
        if (!b.last_defended_at) return false;
        if (b.owner_username === username) return false;
        return new Date(b.last_defended_at).getTime() >= cutoff;
      })
      .slice(0, 20);
  }, [blocks, username]);

  // ── Fog of war hexes in viewport (Task 3G) ────────────────────────────────
  const fogPolygons = useMemo(() => {
    if (!fogEnabled || !visibleRegion) return [];
    const { latitude, longitude, latitudeDelta, longitudeDelta } =
      visibleRegion;
    const minLat = latitude - latitudeDelta / 2;
    const maxLat = latitude + latitudeDelta / 2;
    const minLng = longitude - longitudeDelta / 2;
    const maxLng = longitude + longitudeDelta / 2;

    const LAT_STEP = 0.00135;
    const LNG_STEP = 0.00162;

    const result = [];
    let count = 0;
    for (
      let lat = minLat - LAT_STEP;
      lat < maxLat + LAT_STEP;
      lat += LAT_STEP
    ) {
      for (
        let lng = minLng - LNG_STEP;
        lng < maxLng + LNG_STEP;
        lng += LNG_STEP
      ) {
        const cellId = latLngToCell(lat, lng);
        // Only render fog over cells user hasn't visited
        if (!fogVisitedRef.current.has(cellId)) {
          result.push(cellId);
          count++;
          if (count >= 300) break;
        }
      }
      if (count >= 300) break;
    }
    return result;
  }, [fogEnabled, visibleRegion]);

  // ── Toast ─────────────────────────────────────────────────────────────────
  const showToast = useCallback(
    (text) => {
      setToastText(text);
      Animated.sequence([
        Animated.timing(toastAnim, {
          toValue: insets.top + 12,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.delay(2200),
        Animated.timing(toastAnim, {
          toValue: -120,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    },
    [insets.top, toastAnim],
  );

  // ── Task 3B: Conquest ripple ──────────────────────────────────────────────
  const triggerRipple = useCallback((cellId) => {
    const id = `${cellId}_${Date.now()}`;
    const anim = new Animated.Value(0);
    const opacAnim = new Animated.Value(0.8);

    // Keep max 5 ripples
    if (ripplesRef.current.length >= 5) {
      ripplesRef.current.shift();
    }
    ripplesRef.current.push({ id, cellId, anim, opacAnim });
    setRipples([...ripplesRef.current]);

    Animated.parallel([
      Animated.timing(anim, {
        toValue: 1.8,
        duration: 600,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(opacAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start(() => {
      ripplesRef.current = ripplesRef.current.filter((r) => r.id !== id);
      setRipples([...ripplesRef.current]);
    });
  }, []);

  // ── Task 3A: Block tap ────────────────────────────────────────────────────
  const openBlockSheet = useCallback(
    async (block) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setSheetLoading(true);
      setSheetVisible(true);
      Animated.spring(sheetAnim, {
        toValue: 0,
        useNativeDriver: true,
        damping: 22,
        stiffness: 280,
      }).start();

      try {
        const res = await fetch(`/api/blocks?cell_ids=${block.cell_id}`);
        if (res.ok) {
          const d = await res.json();
          setSelectedBlock(d.blocks?.[0] || block);
        } else {
          setSelectedBlock(block);
        }
      } catch {
        setSelectedBlock(block);
      }
      setSheetLoading(false);
    },
    [sheetAnim],
  );

  const closeBlockSheet = useCallback(() => {
    Animated.timing(sheetAnim, {
      toValue: 500,
      duration: 260,
      useNativeDriver: true,
    }).start(() => {
      setSheetVisible(false);
      setSelectedBlock(null);
    });
  }, [sheetAnim]);

  const placeBounty = useCallback(
    async (cellId) => {
      if (!userId) return;
      try {
        const res = await fetch("/api/bounties", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cell_id: cellId,
            placed_by_user_id: userId,
            placed_by_username: username,
            city,
          }),
        });
        if (res.ok) {
          showToast("⚡ Bounty placed! +150 XP for whoever claims it.");
          closeBlockSheet();
          loadBounties();
        } else {
          const e = await res.json();
          showToast(e.error || "Failed to place bounty");
        }
      } catch {
        showToast("Network error");
      }
    },
    [userId, username, city, showToast, closeBlockSheet, loadBounties],
  );

  // ── Task 3F: Live rival dots ───────────────────────────────────────────────
  const fetchRivals = useCallback(async () => {
    if (!city) return;
    try {
      const res = await fetch(
        `/api/users?city=${encodeURIComponent(city)}&active=true`,
      );
      if (res.ok) {
        const d = await res.json();
        const others = (d.users || [])
          .filter((u) => u.id !== userId)
          .slice(0, 10);
        setRivalDots(others);
        console.log("[map] rival dots:", others.length);
      }
    } catch (e) {
      console.warn("[map] fetchRivals failed:", e.message);
    }
  }, [city, userId]);

  // Push own position to backend every 30s during run
  const pushLocation = useCallback(
    async (lat, lng) => {
      if (!userId) return;
      try {
        await fetch("/api/users", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: userId, last_lat: lat, last_lng: lng }),
        });
      } catch (_) {}
    },
    [userId],
  );

  // ── Start Run ─────────────────────────────────────────────────────────────
  const startRun = useCallback(async () => {
    let hasPerm = fgGranted;
    if (!hasPerm) hasPerm = await requestForeground();
    if (!hasPerm) {
      Alert.alert(
        "Location Required",
        "Please allow location access to start a run.",
      );
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    visitedCellsRef.current = new Set();
    routePointsRef.current = [];
    lastPositionRef.current = null;
    setIsRunning(true);
    setRunTime(0);
    setRunDistance(0);
    setNewCells([]);

    // Task 2E: set dynamic city bbox before starting background GPS
    const bbox = getCityBbox(
      cityCenter.latitude,
      cityCenter.longitude,
      CITY_RADIUS_KM,
    );
    setBbox(bbox);
    console.log("[map] startRun bbox:", bbox);

    await startTracking({
      onUpdate: ({ lat, lng, timestamp }) => {
        const point = { lat, lng, timestamp };
        routePointsRef.current.push(point);
        setUserPosition({ latitude: lat, longitude: lng });
        if (lastPositionRef.current) {
          const dist = haversineDistance(
            lastPositionRef.current.lat,
            lastPositionRef.current.lng,
            lat,
            lng,
          );
          setRunDistance((d) => parseFloat((d + dist).toFixed(4)));
        }
        lastPositionRef.current = point;
        mapRef.current?.animateCamera(
          { center: { latitude: lat, longitude: lng }, zoom: 16 },
          { duration: 500 },
        );
      },
      onCellVisit: (cellId, lat, lng) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        visitedCellsRef.current.add(cellId);

        // Update fog
        fogVisitedRef.current.add(cellId);

        const existing = blocks.find((b) => b.cell_id === cellId);
        const isLandmark = existing?.is_landmark || false;
        const label = isLandmark
          ? existing?.landmark_name || "Landmark"
          : "block";

        if (!existing) {
          showToast(`⚡ Claiming ${label}!`);
          setNewCells((prev) => [...prev, { cell_id: cellId }]);
          triggerRipple(cellId); // Task 3B
        } else if (existing.owner_username === username) {
          showToast(`🛡️ Defending ${label}`);
        } else {
          showToast(`⚔️ Conquering ${label}!`);
          setNewCells((prev) => [...prev, { cell_id: cellId }]);
          triggerRipple(cellId); // Task 3B
        }
      },
    });

    timerRef.current = setInterval(() => setRunTime((t) => t + 1), 1000);

    // Background GPS accumulator
    startBackgroundTracking().catch((e) =>
      console.warn("[map] startBackgroundTracking failed:", e),
    );

    // Drain bg points into visited set every 5s
    bgIntervalRef.current = setInterval(() => {
      const pts = getTrackedPoints();
      pts.forEach((pt) => {
        const cellId = latLngToCell(pt.latitude, pt.longitude);
        visitedCellsRef.current.add(cellId);
        fogVisitedRef.current.add(cellId);
      });
    }, 5000);

    // Task 3F: rival dots every 30s
    fetchRivals();
    rivalIntervalRef.current = setInterval(fetchRivals, 30000);

    // Push own location every 30s
    locationPushRef.current = setInterval(() => {
      if (lastPositionRef.current) {
        pushLocation(lastPositionRef.current.lat, lastPositionRef.current.lng);
      }
    }, 30000);
  }, [
    fgGranted,
    requestForeground,
    startTracking,
    blocks,
    username,
    showToast,
    triggerRipple,
    cityCenter,
    fetchRivals,
    pushLocation,
  ]);

  // ── Stop Run ──────────────────────────────────────────────────────────────
  const stopRun = useCallback(async () => {
    clearInterval(timerRef.current);
    clearInterval(bgIntervalRef.current);
    clearInterval(rivalIntervalRef.current);
    clearInterval(locationPushRef.current);
    bgIntervalRef.current = null;
    rivalIntervalRef.current = null;
    locationPushRef.current = null;

    await stopTracking();
    await stopBackgroundTracking();

    // Drain remaining bg points
    const finalPts = getTrackedPoints();
    finalPts.forEach((pt) => {
      const cellId = latLngToCell(pt.latitude, pt.longitude);
      visitedCellsRef.current.add(cellId);
      fogVisitedRef.current.add(cellId);
    });
    clearTrackedPoints();

    // Persist fog state
    if (userId) {
      const cacheKey = `visitedHexes_${userId}`;
      AsyncStorage.setItem(
        cacheKey,
        JSON.stringify([...fogVisitedRef.current]),
      ).catch(() => {});
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setIsRunning(false);
    setRivalDots([]);

    const cellIds = Array.from(visitedCellsRef.current);
    const route = routePointsRef.current;
    const distParam = runDistance.toFixed(4);
    const durParam = String(runTime);

    if (cellIds.length === 0 && runDistance < 0.05) {
      showToast("Run too short — keep going next time!");
      return;
    }

    router.push({
      pathname: "/run-summary",
      params: {
        distance: distParam,
        duration: durParam,
        blocks: String(cellIds.length),
        streets: cellIds.join("|"),
        started_at: new Date(Date.now() - runTime * 1000).toISOString(),
      },
    });

    if (userId && cellIds.length > 0) {
      fetch("/api/process-run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          username,
          user_color: userColor,
          cell_ids: cellIds,
          route,
          distance_miles: parseFloat(distParam),
          duration_seconds: parseInt(durParam, 10),
          started_at: new Date(Date.now() - runTime * 1000).toISOString(),
          city,
        }),
      })
        .then(() => loadBlocks())
        .catch(console.error);
    }
  }, [
    runDistance,
    runTime,
    userId,
    username,
    userColor,
    stopTracking,
    showToast,
    router,
    loadBlocks,
    city,
  ]);

  // ── Notifications ─────────────────────────────────────────────────────────
  const openNotifs = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowNotifs(true);
    Animated.spring(notifAnim, {
      toValue: 0,
      useNativeDriver: true,
      damping: 22,
      stiffness: 260,
    }).start();
  }, [notifAnim]);

  const closeNotifs = useCallback(() => {
    Animated.timing(notifAnim, {
      toValue: -420,
      duration: 240,
      useNativeDriver: true,
    }).start(() => setShowNotifs(false));
    if (userId && unreadCount > 0) {
      fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId }),
      });
      setUnreadCount(0);
    }
  }, [notifAnim, userId, unreadCount]);

  // ── Memoized polygon arrays (performance) ─────────────────────────────────
  const blockPolygons = useMemo(
    () =>
      blocks.map((b) => {
        const coords = cellToBoundary(b.cell_id);
        const isLandmark = b.is_landmark;
        const isOwn = b.owner_username === username;
        const color = b.owner_color || "#6B7280";
        return (
          <Polygon
            key={b.cell_id}
            coordinates={coords}
            fillColor={hexToRgba(color, blockOpacity(b.block_level || 1))}
            strokeColor={
              isLandmark ? "#F59E0B" : hexToRgba(color, isOwn ? 1 : 0.7)
            }
            strokeWidth={isLandmark ? 2.5 : 1}
            tappable
            onPress={() => openBlockSheet(b)}
          />
        );
      }),
    [blocks, username, openBlockSheet],
  );

  const newCellPolygons = useMemo(
    () =>
      newCells.map((cell) => (
        <Polygon
          key={`n_${cell.cell_id}`}
          coordinates={cellToBoundary(cell.cell_id)}
          fillColor={hexToRgba(userColor, 0.55)}
          strokeColor={userColor}
          strokeWidth={2}
        />
      )),
    [newCells, userColor],
  );

  const ghostPolylines = useMemo(
    () =>
      ghostRuns
        .map((run) => {
          const pts = (run.route || []).map((p) => ({
            latitude: p.lat,
            longitude: p.lng,
          }));
          if (pts.length < 2) return null;
          const ageMs = Date.now() - new Date(run.ended_at).getTime();
          const alpha = Math.max(0.05, 0.18 - (ageMs / (24 * 3600000)) * 0.13);
          return (
            <Polyline
              key={run.id}
              coordinates={pts}
              strokeColor={hexToRgba(run.user_color || "#6B7280", alpha)}
              strokeWidth={2}
              lineDashPattern={[4, 4]}
            />
          );
        })
        .filter(Boolean),
    [ghostRuns],
  );

  const fogPolygonElements = useMemo(
    () =>
      fogPolygons.map((cellId) => (
        <Polygon
          key={`fog_${cellId}`}
          coordinates={cellToBoundary(cellId)}
          fillColor="rgba(0,0,0,0.42)"
          strokeColor="rgba(0,0,0,0)"
          strokeWidth={0}
        />
      )),
    [fogPolygons],
  );

  // ── Ripple overlays (Task 3B) — rendered outside MapView as screen overlays
  // We approximate position by converting cellId center to screen coords via
  // a Marker with custom view (simpler than projecting lat/lng to pixels)
  const rippleMarkers = useMemo(
    () =>
      ripples.map((r) => {
        const { lat, lng } = cellToLatLng(r.cellId);
        return (
          <Marker
            key={r.id}
            coordinate={{ latitude: lat, longitude: lng }}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={true}
          >
            <Animated.View
              style={{
                width: 60,
                height: 60,
                borderRadius: 30,
                borderWidth: 2,
                borderColor: userColor,
                backgroundColor: hexToRgba(userColor, 0.2),
                transform: [{ scale: r.anim }],
                opacity: r.opacAnim,
              }}
            />
          </Marker>
        );
      }),
    [ripples, userColor],
  );

  // ── Landmark markers (Task 3D) ────────────────────────────────────────────
  const landmarkMarkers = useMemo(
    () =>
      landmarksRef.current.map((b) => {
        const { lat, lng } = cellToLatLng(b.cell_id);
        const hasOwner = !!b.owner_username;
        return (
          <Marker
            key={`lm_${b.cell_id}`}
            coordinate={{ latitude: lat, longitude: lng }}
            anchor={{ x: 0.5, y: 1 }}
            tracksViewChanges={false}
          >
            <View
              style={{
                alignItems: "center",
                backgroundColor: hasOwner
                  ? b.owner_color || "#F59E0B"
                  : "#FFFFFF",
                borderRadius: 8,
                paddingHorizontal: 6,
                paddingVertical: 3,
                borderWidth: 1.5,
                borderColor: "#F59E0B",
                maxWidth: 100,
                flexDirection: "row",
                gap: 3,
              }}
            >
              {hasOwner && <Text style={{ fontSize: 9 }}>👑</Text>}
              <Text
                style={{
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 9,
                  color: hasOwner ? "#FFFFFF" : "#111827",
                }}
                numberOfLines={1}
              >
                {b.landmark_name}
              </Text>
            </View>
          </Marker>
        );
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [blocks],
  );

  // ── War zone markers (Task 3C) ────────────────────────────────────────────
  const warZoneMarkers = useMemo(
    () =>
      warZoneBlocks.map((b) => {
        const { lat, lng } = cellToLatLng(b.cell_id);
        return (
          <Marker
            key={`wz_${b.cell_id}`}
            coordinate={{ latitude: lat, longitude: lng }}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
          >
            <View
              style={{
                backgroundColor: "rgba(0,0,0,0)",
                width: 20,
                height: 20,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Text style={{ fontSize: 14 }}>⚔️</Text>
            </View>
          </Marker>
        );
      }),
    [warZoneBlocks],
  );

  // ── Bounty markers ────────────────────────────────────────────────────────
  const bountyMarkers = useMemo(
    () =>
      bounties
        .map((b) => {
          const { lat, lng } = cellToLatLng(b.cell_id || b.hex_id || "");
          if (!lat && !lng) return null;
          return (
            <Marker
              key={b.id}
              coordinate={{ latitude: lat, longitude: lng }}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}
            >
              <View
                style={{
                  backgroundColor: "#FEF9C3",
                  borderRadius: 999,
                  width: 22,
                  height: 22,
                  justifyContent: "center",
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: "#FDE047",
                }}
              >
                <Text style={{ fontSize: 11 }}>⚡</Text>
              </View>
            </Marker>
          );
        })
        .filter(Boolean),
    [bounties],
  );

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1 }}>
      {/* ── Map ──────────────────────────────────────────────────────────── */}
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        initialRegion={{
          latitude: cityCenter.latitude,
          longitude: cityCenter.longitude,
          latitudeDelta: 0.12,
          longitudeDelta: 0.12,
        }}
        customMapStyle={MAP_STYLE}
        showsUserLocation={false}
        showsCompass={false}
        showsScale={false}
        toolbarEnabled={false}
        onMapReady={() => setMapReady(true)}
        onRegionChangeComplete={(region) => setVisibleRegion(region)}
      >
        {mapReady && blockPolygons}
        {mapReady && newCellPolygons}
        {mapReady && ghostPolylines}
        {mapReady && fogEnabled && fogPolygonElements}
        {mapReady && landmarkMarkers}
        {mapReady && warZoneMarkers}
        {mapReady && bountyMarkers}
        {mapReady && rippleMarkers}

        {/* User position dot */}
        {userPosition && (
          <Marker
            coordinate={userPosition}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={isRunning}
          >
            <View
              style={{
                width: 36,
                height: 36,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              {isRunning && (
                <MotiView
                  from={{ scale: 1, opacity: 0.7 }}
                  animate={{ scale: 2.4, opacity: 0 }}
                  transition={{ type: "timing", duration: 1000, loop: true }}
                  style={{
                    position: "absolute",
                    width: 16,
                    height: 16,
                    borderRadius: 8,
                    backgroundColor: userColor,
                  }}
                />
              )}
              <View
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  backgroundColor: userColor,
                  borderWidth: 2.5,
                  borderColor: "#FFFFFF",
                }}
              />
            </View>
          </Marker>
        )}

        {/* Task 3F: Live rival dots */}
        {isRunning &&
          rivalDots.map((rival) => (
            <Marker
              key={`rival_${rival.id}`}
              coordinate={{
                latitude: rival.last_lat,
                longitude: rival.last_lng,
              }}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}
            >
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: rival.territory_color || "#6B7280",
                  borderWidth: 1.5,
                  borderColor: "#FFFFFF",
                  opacity: 0.85,
                }}
              />
            </Marker>
          ))}
      </MapView>

      {/* ── Toast ────────────────────────────────────────────────────────── */}
      <Animated.View
        style={{
          position: "absolute",
          left: 16,
          right: 16,
          zIndex: 100,
          transform: [{ translateY: toastAnim }],
        }}
      >
        <View
          style={{
            backgroundColor: "#111827",
            borderRadius: 12,
            paddingHorizontal: 16,
            paddingVertical: 12,
          }}
        >
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 14,
              color: "#FFFFFF",
            }}
          >
            {toastText}
          </Text>
        </View>
      </Animated.View>

      {/* ── Top Bar ──────────────────────────────────────────────────────── */}
      <View
        style={{
          position: "absolute",
          top: insets.top + 12,
          left: 16,
          right: 16,
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          zIndex: 10,
        }}
      >
        <View
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 999,
            paddingHorizontal: 14,
            paddingVertical: 9,
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            borderWidth: 1,
            borderColor: "#E5E7EB",
          }}
        >
          <Text style={{ fontSize: 15 }}>⚔️</Text>
          <Text
            style={{
              fontFamily: "Inter_700Bold",
              fontSize: 14,
              color: "#111827",
            }}
          >
            StreetWars ·{" "}
            {city.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
          </Text>
          {isRunning && rivalDots.length > 0 && (
            <View
              style={{
                backgroundColor: "#DC2626",
                borderRadius: 999,
                paddingHorizontal: 6,
                paddingVertical: 1,
              }}
            >
              <Text
                style={{
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 9,
                  color: "#FFFFFF",
                }}
              >
                {rivalDots.length} nearby 👀
              </Text>
            </View>
          )}
        </View>
        <TouchableOpacity
          onPress={openNotifs}
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 999,
            width: 40,
            height: 40,
            justifyContent: "center",
            alignItems: "center",
            borderWidth: 1,
            borderColor: "#E5E7EB",
          }}
        >
          <Bell size={18} color="#111827" />
          {unreadCount > 0 && (
            <View
              style={{
                position: "absolute",
                top: 7,
                right: 7,
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: "#DC2626",
                borderWidth: 1.5,
                borderColor: "#FFFFFF",
              }}
            />
          )}
        </TouchableOpacity>
      </View>

      {/* ── Right controls ───────────────────────────────────────────────── */}
      <View
        style={{
          position: "absolute",
          top: insets.top + 64,
          right: 16,
          gap: 8,
          zIndex: 10,
        }}
      >
        {userPosition && (
          <TouchableOpacity
            onPress={() =>
              mapRef.current?.animateCamera(
                { center: userPosition, zoom: 16 },
                { duration: 400 },
              )
            }
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 999,
              width: 38,
              height: 38,
              justifyContent: "center",
              alignItems: "center",
              borderWidth: 1,
              borderColor: "#E5E7EB",
            }}
          >
            <Navigation size={16} color="#374151" />
          </TouchableOpacity>
        )}
        {/* Task 3G: Fog toggle */}
        <TouchableOpacity
          onPress={() => setFogEnabled((f) => !f)}
          style={{
            backgroundColor: fogEnabled ? "#111827" : "#FFFFFF",
            borderRadius: 999,
            width: 38,
            height: 38,
            justifyContent: "center",
            alignItems: "center",
            borderWidth: 1,
            borderColor: "#E5E7EB",
          }}
        >
          {fogEnabled ? (
            <Eye size={16} color="#FFFFFF" />
          ) : (
            <EyeOff size={16} color="#374151" />
          )}
        </TouchableOpacity>
      </View>

      {/* ── Task 3E: Mini stats bar (idle only) ──────────────────────────── */}
      {!isRunning && miniStats && (
        <TouchableOpacity
          onPress={() => router.push("/(tabs)/leaderboard")}
          style={{
            position: "absolute",
            bottom: 180,
            alignSelf: "center",
            zIndex: 10,
            backgroundColor: "rgba(17,24,39,0.88)",
            borderRadius: 999,
            paddingHorizontal: 16,
            paddingVertical: 8,
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
          }}
        >
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 12,
              color: "#FFFFFF",
            }}
          >
            🏴 {miniStats.myBlocks} blocks
          </Text>
          <View
            style={{
              width: 1,
              height: 12,
              backgroundColor: "rgba(255,255,255,0.2)",
            }}
          />
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 12,
              color: "#FFFFFF",
            }}
          >
            #{miniStats.rank} in city
          </Text>
          <View
            style={{
              width: 1,
              height: 12,
              backgroundColor: "rgba(255,255,255,0.2)",
            }}
          />
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 12,
              color: miniStats.rivalGap > 0 ? "#EF4444" : "#4ADE80",
            }}
          >
            ⚔️ {miniStats.rivalGap > 0 ? `${miniStats.rivalGap} behind` : "Top!"}
          </Text>
        </TouchableOpacity>
      )}

      {/* ── Notifications Modal ───────────────────────────────────────────── */}
      {showNotifs && (
        <Modal
          transparent
          visible
          animationType="none"
          onRequestClose={closeNotifs}
        >
          <Pressable
            onPress={closeNotifs}
            style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.22)" }}
          >
            <Animated.View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                backgroundColor: "#FFFFFF",
                borderBottomLeftRadius: 22,
                borderBottomRightRadius: 22,
                paddingTop: insets.top + 8,
                paddingBottom: 20,
                transform: [{ translateY: notifAnim }],
              }}
            >
              <Pressable onPress={() => {}}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingHorizontal: 20,
                    paddingBottom: 14,
                    borderBottomWidth: 1,
                    borderBottomColor: "#F3F4F6",
                  }}
                >
                  <View>
                    <Text
                      style={{
                        fontFamily: "Inter_600SemiBold",
                        fontSize: 18,
                        color: "#111827",
                      }}
                    >
                      Notifications
                    </Text>
                    <Text
                      style={{
                        fontFamily: "Inter_400Regular",
                        fontSize: 12,
                        color: "#6B7280",
                        marginTop: 1,
                      }}
                    >
                      Territory activity · {city.replace(/_/g, " ")}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={closeNotifs}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 999,
                      backgroundColor: "#F3F4F6",
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    <X size={15} color="#374151" />
                  </TouchableOpacity>
                </View>
                <ScrollView style={{ maxHeight: 320 }}>
                  {notifications.length === 0 && (
                    <View style={{ padding: 28, alignItems: "center" }}>
                      <Text style={{ fontSize: 24, marginBottom: 8 }}>🏙️</Text>
                      <Text
                        style={{
                          fontFamily: "Inter_400Regular",
                          fontSize: 14,
                          color: "#9CA3AF",
                        }}
                      >
                        No activity yet — start a run!
                      </Text>
                    </View>
                  )}
                  {notifications.map((n, i) => (
                    <View
                      key={n.id}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                        paddingHorizontal: 20,
                        paddingVertical: 13,
                        borderBottomWidth: i < notifications.length - 1 ? 1 : 0,
                        borderBottomColor: "#F9FAFB",
                        backgroundColor: n.read ? "#FFFFFF" : "#F8FBFF",
                      }}
                    >
                      <View
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 19,
                          backgroundColor:
                            n.type === "conquered"
                              ? "#FEE2E2"
                              : n.type === "bounty"
                                ? "#FEF9C3"
                                : "#EFF6FF",
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        <Text style={{ fontSize: 16 }}>
                          {n.type === "conquered"
                            ? "⚔️"
                            : n.type === "bounty"
                              ? "⚡"
                              : "🛡️"}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            fontFamily: "Inter_500Medium",
                            fontSize: 13,
                            color: "#111827",
                            lineHeight: 17,
                          }}
                        >
                          {n.message}
                        </Text>
                        <Text
                          style={{
                            fontFamily: "Inter_400Regular",
                            fontSize: 11,
                            color: "#9CA3AF",
                            marginTop: 2,
                          }}
                        >
                          {new Date(n.created_at).toLocaleTimeString("en-IN", {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </Text>
                      </View>
                      {!n.read && (
                        <View
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: 999,
                            backgroundColor: "#2563EB",
                          }}
                        />
                      )}
                    </View>
                  ))}
                </ScrollView>
                <TouchableOpacity
                  onPress={closeNotifs}
                  style={{
                    marginHorizontal: 20,
                    marginTop: 12,
                    paddingVertical: 12,
                    backgroundColor: "#F3F4F6",
                    borderRadius: 10,
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: "Inter_600SemiBold",
                      fontSize: 13,
                      color: "#374151",
                    }}
                  >
                    Mark All as Read
                  </Text>
                </TouchableOpacity>
              </Pressable>
            </Animated.View>
          </Pressable>
        </Modal>
      )}

      {/* ── Task 3A: Block Detail Bottom Sheet ───────────────────────────── */}
      {sheetVisible && (
        <Modal
          transparent
          visible
          animationType="none"
          onRequestClose={closeBlockSheet}
        >
          <Pressable
            onPress={closeBlockSheet}
            style={{
              flex: 1,
              backgroundColor: "rgba(0,0,0,0.28)",
              justifyContent: "flex-end",
            }}
          >
            <Animated.View style={{ transform: [{ translateY: sheetAnim }] }}>
              <Pressable onPress={() => {}}>
                <View
                  style={{
                    backgroundColor: "#FFFFFF",
                    borderTopLeftRadius: 24,
                    borderTopRightRadius: 24,
                    paddingBottom: insets.bottom + 16,
                    paddingTop: 12,
                    paddingHorizontal: 20,
                  }}
                >
                  {/* Drag handle */}
                  <View
                    style={{
                      width: 40,
                      height: 4,
                      borderRadius: 2,
                      backgroundColor: "#E5E7EB",
                      alignSelf: "center",
                      marginBottom: 16,
                    }}
                  />

                  {sheetLoading || !selectedBlock ? (
                    <View style={{ paddingVertical: 32, alignItems: "center" }}>
                      <Text style={{ fontSize: 20, marginBottom: 8 }}>📡</Text>
                      <Text
                        style={{
                          fontFamily: "Inter_400Regular",
                          fontSize: 14,
                          color: "#9CA3AF",
                        }}
                      >
                        Loading block info...
                      </Text>
                    </View>
                  ) : (
                    <BlockSheetContent
                      block={selectedBlock}
                      username={username}
                      userId={userId}
                      onPlaceBounty={placeBounty}
                      onClose={closeBlockSheet}
                    />
                  )}
                </View>
              </Pressable>
            </Animated.View>
          </Pressable>
        </Modal>
      )}

      {/* ── Bottom Panel ─────────────────────────────────────────────────── */}
      <View
        style={{
          position: "absolute",
          bottom: 12,
          left: 12,
          right: 12,
          backgroundColor: "#FFFFFF",
          borderRadius: 20,
          borderWidth: 1,
          borderColor: "#E5E7EB",
          padding: 16,
          zIndex: 10,
        }}
      >
        {isRunning ? (
          <RunningPanel
            runTime={runTime}
            runDistance={runDistance}
            cellCount={newCells.length}
            userColor={userColor}
            city={city}
            onStop={stopRun}
          />
        ) : (
          <IdlePanel
            user={user}
            blocks={blocks}
            city={city}
            onStartRun={startRun}
          />
        )}
      </View>
    </View>
  );
}

// ─── Task 3A: Block Sheet Content ────────────────────────────────────────────
function BlockSheetContent({
  block,
  username,
  userId,
  onPlaceBounty,
  onClose,
}) {
  const isOwn = block.owner_username === username;
  const isLandmark = block.is_landmark;
  const hasBounty = !!block.bounty_reward;
  const color = block.owner_color || "#6B7280";
  const level = block.block_level || 1;
  const levelNames = ["", "Explored", "Claimed", "Stronghold", "Fortress"];

  return (
    <View>
      {/* Owner row */}
      {block.owner_username ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            marginBottom: 14,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: color,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_700Bold",
                fontSize: 18,
                color: "#FFFFFF",
              }}
            >
              {block.owner_username[0]?.toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 16,
                color: "#111827",
              }}
            >
              @{block.owner_username}
            </Text>
            <View
              style={{
                backgroundColor: color + "22",
                borderRadius: 999,
                paddingHorizontal: 8,
                paddingVertical: 2,
                alignSelf: "flex-start",
                marginTop: 2,
              }}
            >
              <Text
                style={{ fontFamily: "Inter_600SemiBold", fontSize: 10, color }}
              >
                Lv {level} · {levelNames[level] || "Claimed"}
              </Text>
            </View>
          </View>
          {isOwn && (
            <View
              style={{
                backgroundColor: "#EFF6FF",
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 5,
              }}
            >
              <Text
                style={{
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 11,
                  color: "#2563EB",
                }}
              >
                Your block
              </Text>
            </View>
          )}
        </View>
      ) : (
        <View style={{ marginBottom: 14 }}>
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 16,
              color: "#111827",
            }}
          >
            Unclaimed Block
          </Text>
          <Text
            style={{
              fontFamily: "Inter_400Regular",
              fontSize: 13,
              color: "#9CA3AF",
            }}
          >
            Run through this block to claim it!
          </Text>
        </View>
      )}

      {/* Landmark title */}
      {isLandmark && (
        <View
          style={{
            backgroundColor: "#FFFBEB",
            borderRadius: 10,
            padding: 10,
            marginBottom: 12,
            borderWidth: 1,
            borderColor: "#FDE68A",
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
          }}
        >
          <Text style={{ fontSize: 16 }}>🏛️</Text>
          <View>
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 13,
                color: "#92400E",
              }}
            >
              {block.landmark_name}
            </Text>
            {block.owner_username && (
              <Text
                style={{
                  fontFamily: "Inter_400Regular",
                  fontSize: 11,
                  color: "#B45309",
                }}
              >
                Owner title unlocked
              </Text>
            )}
          </View>
        </View>
      )}

      {/* Stats */}
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
        {[
          { label: "Defended", value: block.run_count || 1 },
          {
            label: "Owned since",
            value: block.claimed_at ? formatDate(block.claimed_at) : "—",
          },
          {
            label: "Last contested",
            value: block.last_defended_at
              ? daysAgo(block.last_defended_at)
              : "never",
          },
        ].map((s) => (
          <View
            key={s.label}
            style={{
              flex: 1,
              backgroundColor: "#F9FAFB",
              borderRadius: 10,
              padding: 8,
              borderWidth: 1,
              borderColor: "#E5E7EB",
              alignItems: "center",
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 12,
                color: "#111827",
              }}
            >
              {s.value}
            </Text>
            <Text
              style={{
                fontFamily: "Inter_400Regular",
                fontSize: 9,
                color: "#9CA3AF",
                marginTop: 2,
                textAlign: "center",
              }}
            >
              {s.label}
            </Text>
          </View>
        ))}
      </View>

      {/* Bounty badge */}
      {hasBounty && (
        <View
          style={{
            backgroundColor: "#FFFBEB",
            borderRadius: 10,
            padding: 10,
            marginBottom: 12,
            borderWidth: 1,
            borderColor: "#FDE047",
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}
        >
          <Text style={{ fontSize: 18 }}>⚡</Text>
          <View>
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 13,
                color: "#854D0E",
              }}
            >
              Active Bounty
            </Text>
            <Text
              style={{
                fontFamily: "Inter_400Regular",
                fontSize: 11,
                color: "#92400E",
              }}
            >
              Claim this block to earn +{block.bounty_reward} XP
            </Text>
          </View>
        </View>
      )}

      {/* Action button */}
      {!isOwn && block.owner_username && !hasBounty && (
        <TouchableOpacity
          onPress={() => onPlaceBounty(block.cell_id)}
          style={{
            backgroundColor: "#111827",
            borderRadius: 12,
            paddingVertical: 14,
            alignItems: "center",
            flexDirection: "row",
            justifyContent: "center",
            gap: 8,
          }}
        >
          <Text style={{ fontSize: 15 }}>⚡</Text>
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 15,
              color: "#FFFFFF",
            }}
          >
            Place Bounty (−50 XP)
          </Text>
        </TouchableOpacity>
      )}

      {!isOwn && !block.owner_username && (
        <View
          style={{
            backgroundColor: "#F0FDF4",
            borderRadius: 12,
            paddingVertical: 12,
            alignItems: "center",
            borderWidth: 1,
            borderColor: "#A7F3D0",
          }}
        >
          <Text
            style={{
              fontFamily: "Inter_500Medium",
              fontSize: 13,
              color: "#16A34A",
            }}
          >
            🏃 Run through this block to claim it!
          </Text>
        </View>
      )}
    </View>
  );
}

// ─── Idle panel ───────────────────────────────────────────────────────────────
function IdlePanel({ user, blocks, city, onStartRun }) {
  const firstName = user?.display_name?.split(" ")[0] || "Runner";
  const cityLabel = city
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <View>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <View>
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 15,
              color: "#111827",
            }}
          >
            {firstName}'s Empire
          </Text>
          <Text
            style={{
              fontFamily: "Inter_400Regular",
              fontSize: 12,
              color: "#6B7280",
              marginTop: 1,
            }}
          >
            {cityLabel} · {blocks.length} total blocks
          </Text>
        </View>
        <View
          style={{
            backgroundColor: "#EFF6FF",
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 5,
          }}
        >
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 12,
              color: "#2563EB",
            }}
          >
            🏙️ {user?.total_blocks || 0} owned
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}>
        {[
          { label: "My Blocks", value: user?.total_blocks || 0, icon: "🏙️" },
          {
            label: "Miles",
            value: `${(user?.total_miles || 0).toFixed(1)}`,
            icon: "📍",
          },
          {
            label: "XP",
            value: (user?.total_xp || 0).toLocaleString(),
            icon: "⚡",
          },
        ].map((stat) => (
          <View
            key={stat.label}
            style={{
              flex: 1,
              backgroundColor: "#F9FAFB",
              borderRadius: 10,
              padding: 10,
              borderWidth: 1,
              borderColor: "#E5E7EB",
              alignItems: "center",
            }}
          >
            <Text style={{ fontSize: 14, marginBottom: 2 }}>{stat.icon}</Text>
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 13,
                color: "#111827",
              }}
            >
              {stat.value}
            </Text>
            <Text
              style={{
                fontFamily: "Inter_400Regular",
                fontSize: 9,
                color: "#6B7280",
              }}
            >
              {stat.label}
            </Text>
          </View>
        ))}
      </View>
      <TouchableOpacity
        onPress={onStartRun}
        style={{
          backgroundColor: "#111827",
          borderRadius: 12,
          paddingVertical: 15,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        <Play size={16} color="#FFFFFF" fill="#FFFFFF" />
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize: 15,
            color: "#FFFFFF",
          }}
        >
          Start Run
        </Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Running panel ────────────────────────────────────────────────────────────
function RunningPanel({
  runTime,
  runDistance,
  cellCount,
  userColor,
  city,
  onStop,
}) {
  const pace =
    runDistance > 0
      ? `${Math.floor(runTime / 60 / runDistance)}:${Math.round(
          ((runTime / 60 / runDistance) % 1) * 60,
        )
          .toString()
          .padStart(2, "0")}/mi`
      : "--";
  const cityLabel = city.replace(/_/g, " ").toUpperCase();
  return (
    <View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          marginBottom: 14,
        }}
      >
        <MotiView
          from={{ opacity: 1 }}
          animate={{ opacity: 0.2 }}
          transition={{ type: "timing", duration: 600, loop: true }}
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: "#DC2626",
          }}
        />
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize: 13,
            color: "#DC2626",
          }}
        >
          LIVE · {cityLabel}
        </Text>
        <Text
          style={{
            fontFamily: "Inter_700Bold",
            fontSize: 13,
            color: "#111827",
            marginLeft: 6,
          }}
        >
          {formatTime(runTime)}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}>
        {[
          { label: "Distance", value: `${runDistance.toFixed(2)}mi` },
          { label: "Blocks", value: String(cellCount) },
          { label: "Pace", value: pace },
        ].map((s) => (
          <View
            key={s.label}
            style={{
              flex: 1,
              backgroundColor: "#F9FAFB",
              borderRadius: 10,
              padding: 10,
              borderWidth: 1,
              borderColor: "#E5E7EB",
              alignItems: "center",
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_700Bold",
                fontSize: 16,
                color: "#111827",
              }}
            >
              {s.value}
            </Text>
            <Text
              style={{
                fontFamily: "Inter_400Regular",
                fontSize: 9,
                color: "#6B7280",
                marginTop: 2,
              }}
            >
              {s.label}
            </Text>
          </View>
        ))}
      </View>
      <View
        style={{
          backgroundColor: "#EFF6FF",
          borderRadius: 10,
          padding: 10,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          marginBottom: 14,
          borderWidth: 1,
          borderColor: "#DBEAFE",
        }}
      >
        <Zap size={14} color="#2563EB" />
        <Text
          style={{
            fontFamily: "Inter_500Medium",
            fontSize: 12,
            color: "#2563EB",
            flex: 1,
          }}
        >
          {cellCount === 0
            ? "GPS locked — keep running to claim!"
            : `${cellCount} blocks captured! Keep going!`}
        </Text>
      </View>
      <TouchableOpacity
        onPress={onStop}
        style={{
          backgroundColor: "#DC2626",
          borderRadius: 12,
          paddingVertical: 15,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        <Square size={14} color="#FFFFFF" fill="#FFFFFF" />
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize: 15,
            color: "#FFFFFF",
          }}
        >
          Finish Run
        </Text>
      </TouchableOpacity>
    </View>
  );
}
