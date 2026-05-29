/**
 * profile.jsx — Phase 5: Real data from /api/users, /api/blocks, /api/sw-runs
 * - Auth context provides user profile
 * - Real blocks count, XP, level progress
 * - Weekly activity from recent runs
 * - Achievements computed from real stats
 * - Run history shortcut → /run-history
 */
import { useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import Svg, { Circle } from "react-native-svg";
import { MotiView } from "moti";
import { Share2, Settings, Flame } from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import {
  getLevelInfo,
  ACHIEVEMENTS,
  formatDuration,
} from "../../data/mockData";

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function TerritoryRing({ percent, color, size = 90, strokeWidth = 7 }) {
  const r = (size - strokeWidth * 2) / 2;
  const circ = 2 * Math.PI * r;
  const dash = Math.min(percent / 100, 1) * circ;
  const cx = size / 2;
  const cy = size / 2;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="#F3F4F6"
        strokeWidth={strokeWidth}
      />
      <Circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cy})`}
      />
    </Svg>
  );
}

const MAX_BAR_MILES = 8;

async function fetchRecentRuns(userId) {
  if (!userId) return [];
  const res = await fetch(`/api/sw-runs?user_id=${userId}&limit=7`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.runs || [];
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, refreshUser } = useAuth();

  const userId = user?.id;
  const userColor = user?.territory_color || "#2563EB";

  const {
    data: recentRuns = [],
    isLoading: runsLoading,
    refetch: refetchRuns,
  } = useQuery({
    queryKey: ["profile-runs", userId],
    queryFn: () => fetchRecentRuns(userId),
    enabled: !!userId,
    staleTime: 1000 * 60,
  });

  const onRefresh = useCallback(async () => {
    await refreshUser();
    refetchRuns();
  }, [refreshUser, refetchRuns]);

  useFocusEffect(
    useCallback(() => {
      refreshUser();
    }, [refreshUser]),
  );

  if (!user) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#FFFFFF",
        }}
      >
        <ActivityIndicator color="#2563EB" size="large" />
      </View>
    );
  }

  // Level progress
  const levelInfo = getLevelInfo(user.total_xp || 0);
  const xpPercent = levelInfo.percent;
  const nextLevelName = levelInfo.nextLevel?.name || "Max Level";
  const xpToNext = levelInfo.nextLevel
    ? levelInfo.nextLevel.xp - (user.total_xp || 0)
    : 0;

  // Use landmark_title from user object directly (returned by /api/users JOIN)
  const landmarkTitle = user.landmark_title || null;

  // Build weekly activity from recent runs
  const weeklyData = buildWeekly(recentRuns);

  // Compute achievements based on real user stats
  const earnedAchievements = ACHIEVEMENTS.map((a) => ({
    ...a,
    earned: a.check ? a.check(user) : false,
  }));
  const earnedCount = earnedAchievements.filter((a) => a.earned).length;

  // Calculate streak
  const streak = computeStreak(recentRuns);

  const totalMiles = parseFloat(user.total_miles || 0).toFixed(1);

  return (
    <View
      style={{ flex: 1, backgroundColor: "#FFFFFF", paddingTop: insets.top }}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={onRefresh}
            tintColor={userColor}
          />
        }
      >
        {/* Header */}
        <View
          style={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20 }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 20,
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 26,
                color: "#111827",
                letterSpacing: -0.5,
              }}
            >
              Profile
            </Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TouchableOpacity
                style={{
                  backgroundColor: "#F9FAFB",
                  borderRadius: 999,
                  width: 36,
                  height: 36,
                  justifyContent: "center",
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                }}
              >
                <Share2 size={15} color="#374151" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push("/settings")}
                style={{
                  backgroundColor: "#F9FAFB",
                  borderRadius: 999,
                  width: 36,
                  height: 36,
                  justifyContent: "center",
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                }}
              >
                <Settings size={15} color="#374151" />
              </TouchableOpacity>
            </View>
          </View>

          {/* User Card */}
          <View
            style={{
              borderWidth: 1,
              borderColor: "#E5E7EB",
              borderRadius: 20,
              padding: 20,
              backgroundColor: "#FFFFFF",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 16,
                marginBottom: 16,
              }}
            >
              <View
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 36,
                  backgroundColor: userColor,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Text
                  style={{
                    fontFamily: "Inter_700Bold",
                    fontSize: 30,
                    color: "#FFFFFF",
                  }}
                >
                  {(user.display_name || user.username || "R")[0].toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: "Inter_700Bold",
                    fontSize: 20,
                    color: "#111827",
                    marginBottom: 3,
                  }}
                >
                  {user.display_name || user.username}
                </Text>
                <Text
                  style={{
                    fontFamily: "Inter_400Regular",
                    fontSize: 13,
                    color: "#6B7280",
                    marginBottom: 6,
                  }}
                >
                  @{user.username}
                </Text>
                <View
                  style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}
                >
                  <View
                    style={{
                      backgroundColor: hexToRgba(levelInfo.color, 0.1),
                      borderRadius: 999,
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: "Inter_600SemiBold",
                        fontSize: 11,
                        color: levelInfo.color,
                      }}
                    >
                      Lv.{levelInfo.level} {levelInfo.name}
                    </Text>
                  </View>
                  {landmarkTitle && (
                    <View
                      style={{
                        backgroundColor: "#FEF9C3",
                        borderRadius: 999,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderWidth: 1,
                        borderColor: "#FDE047",
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: "Inter_600SemiBold",
                          fontSize: 10,
                          color: "#854D0E",
                        }}
                      >
                        👑 {landmarkTitle}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </View>

            <View
              style={{
                flexDirection: "row",
                borderTopWidth: 1,
                borderTopColor: "#F3F4F6",
                paddingTop: 14,
              }}
            >
              {[
                {
                  label: "Blocks",
                  value: String(user.total_blocks || 0),
                  sub:
                    user.total_blocks >= 50
                      ? "🏙️ Empire"
                      : `→ ${50 - (user.total_blocks || 0)} to go`,
                },
                { label: "Miles", value: totalMiles, sub: "Covered" },
                { label: "Streak", value: String(streak), sub: "🔥 Days" },
              ].map((stat, i) => (
                <View
                  key={stat.label}
                  style={{
                    flex: 1,
                    alignItems: "center",
                    borderRightWidth: i < 2 ? 1 : 0,
                    borderRightColor: "#F3F4F6",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: "Inter_700Bold",
                      fontSize: 22,
                      color: "#111827",
                    }}
                  >
                    {stat.value}
                  </Text>
                  <Text
                    style={{
                      fontFamily: "Inter_500Medium",
                      fontSize: 11,
                      color: "#6B7280",
                    }}
                  >
                    {stat.label}
                  </Text>
                  <Text
                    style={{
                      fontFamily: "Inter_400Regular",
                      fontSize: 10,
                      color: "#9CA3AF",
                    }}
                  >
                    {stat.sub}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* XP / Level Progress */}
        <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 16,
              color: "#111827",
              marginBottom: 12,
            }}
          >
            Level Progress
          </Text>
          <View
            style={{
              borderWidth: 1,
              borderColor: "#E5E7EB",
              borderRadius: 16,
              padding: 16,
              flexDirection: "row",
              alignItems: "center",
              gap: 16,
            }}
          >
            <View
              style={{
                position: "relative",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <TerritoryRing percent={xpPercent} color={userColor} size={90} />
              <View style={{ position: "absolute", alignItems: "center" }}>
                <Text
                  style={{
                    fontFamily: "Inter_700Bold",
                    fontSize: 17,
                    color: "#111827",
                  }}
                >
                  {xpPercent}%
                </Text>
                <Text
                  style={{
                    fontFamily: "Inter_400Regular",
                    fontSize: 9,
                    color: "#9CA3AF",
                  }}
                >
                  of level
                </Text>
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 14,
                  color: "#111827",
                  marginBottom: 4,
                }}
              >
                {levelInfo.nextLevel
                  ? `Next: ${nextLevelName}`
                  : "🏆 Max Level!"}
              </Text>
              <Text
                style={{
                  fontFamily: "Inter_400Regular",
                  fontSize: 12,
                  color: "#6B7280",
                  marginBottom: 10,
                  lineHeight: 17,
                }}
              >
                {levelInfo.nextLevel
                  ? `${xpToNext.toLocaleString()} XP to reach ${nextLevelName}`
                  : "You have conquered Jaipur."}
              </Text>
              <View
                style={{
                  height: 6,
                  backgroundColor: "#F3F4F6",
                  borderRadius: 999,
                  overflow: "hidden",
                }}
              >
                <MotiView
                  from={{ width: "0%" }}
                  animate={{ width: `${xpPercent}%` }}
                  transition={{ type: "timing", duration: 800, delay: 300 }}
                  style={{
                    height: "100%",
                    backgroundColor: userColor,
                    borderRadius: 999,
                  }}
                />
              </View>
              <Text
                style={{
                  fontFamily: "Inter_400Regular",
                  fontSize: 11,
                  color: "#9CA3AF",
                  marginTop: 4,
                }}
              >
                {(user.total_xp || 0).toLocaleString()} /{" "}
                {(
                  levelInfo.nextLevel?.xp ||
                  user.total_xp ||
                  0
                ).toLocaleString()}{" "}
                XP
              </Text>
            </View>
          </View>
        </View>

        {/* Weekly Activity */}
        <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 16,
                color: "#111827",
              }}
            >
              This Week
            </Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                backgroundColor: "#FFF7ED",
                borderRadius: 999,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderWidth: 1,
                borderColor: "#FED7AA",
              }}
            >
              <Flame size={11} color="#EA580C" />
              <Text
                style={{
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 11,
                  color: "#EA580C",
                }}
              >
                {streak} day streak
              </Text>
            </View>
          </View>
          <View
            style={{
              borderWidth: 1,
              borderColor: "#E5E7EB",
              borderRadius: 16,
              padding: 16,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-end",
                justifyContent: "space-between",
                height: 72,
                marginBottom: 8,
              }}
            >
              {weeklyData.map((day, i) => {
                const barH =
                  day.miles > 0
                    ? Math.max((day.miles / MAX_BAR_MILES) * 64, 8)
                    : 4;
                const isToday = i === weeklyData.length - 1;
                return (
                  <View key={i} style={{ alignItems: "center", flex: 1 }}>
                    <MotiView
                      from={{ height: 0 }}
                      animate={{ height: barH }}
                      transition={{
                        type: "timing",
                        duration: 500,
                        delay: i * 80,
                      }}
                      style={{
                        width: 20,
                        backgroundColor:
                          day.miles > 0
                            ? isToday
                              ? userColor
                              : hexToRgba(userColor, 0.35)
                            : "#F3F4F6",
                        borderRadius: 4,
                      }}
                    />
                  </View>
                );
              })}
            </View>
            <View
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              {weeklyData.map((day, i) => (
                <View key={i} style={{ flex: 1, alignItems: "center" }}>
                  <Text
                    style={{
                      fontFamily: "Inter_400Regular",
                      fontSize: 10,
                      color: "#9CA3AF",
                    }}
                  >
                    {day.day}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Run History shortcut */}
        <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
          <TouchableOpacity
            onPress={() => router.push("/run-history")}
            style={{
              borderWidth: 1,
              borderColor: "#E5E7EB",
              borderRadius: 14,
              padding: 14,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              backgroundColor: "#FAFAFA",
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                backgroundColor: "#F3F4F6",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Text style={{ fontSize: 20 }}>🏃</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 14,
                  color: "#111827",
                }}
              >
                Run History
              </Text>
              <Text
                style={{
                  fontFamily: "Inter_400Regular",
                  fontSize: 12,
                  color: "#9CA3AF",
                  marginTop: 1,
                }}
              >
                {user.total_runs || 0} runs · {totalMiles} miles in Jaipur
              </Text>
            </View>
            <Text style={{ fontSize: 18, color: "#D1D5DB" }}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Achievements */}
        <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 16,
                color: "#111827",
              }}
            >
              Achievements
            </Text>
            <Text
              style={{
                fontFamily: "Inter_500Medium",
                fontSize: 12,
                color: "#6B7280",
              }}
            >
              {earnedCount}/{ACHIEVEMENTS.length} earned
            </Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {ACHIEVEMENTS.map((a, i) => {
              const earned = a.check(user);
              return (
                <MotiView
                  key={a.id}
                  from={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "timing", duration: 300, delay: i * 50 }}
                  style={{
                    width: "47%",
                    borderWidth: 1,
                    borderColor: earned ? hexToRgba(userColor, 0.3) : "#E5E7EB",
                    borderRadius: 14,
                    padding: 12,
                    backgroundColor: earned
                      ? hexToRgba(userColor, 0.05)
                      : "#F9FAFB",
                    opacity: earned ? 1 : 0.55,
                  }}
                >
                  <Text style={{ fontSize: 24, marginBottom: 6 }}>
                    {a.icon}
                  </Text>
                  <Text
                    style={{
                      fontFamily: "Inter_600SemiBold",
                      fontSize: 12,
                      color: earned ? "#111827" : "#6B7280",
                      marginBottom: 2,
                    }}
                  >
                    {a.title}
                  </Text>
                  <Text
                    style={{
                      fontFamily: "Inter_400Regular",
                      fontSize: 11,
                      color: "#9CA3AF",
                      lineHeight: 15,
                    }}
                  >
                    {a.desc}
                  </Text>
                  {earned && (
                    <View
                      style={{
                        position: "absolute",
                        top: 10,
                        right: 10,
                        width: 18,
                        height: 18,
                        borderRadius: 9,
                        backgroundColor: userColor,
                        justifyContent: "center",
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ fontSize: 10, color: "#FFFFFF" }}>✓</Text>
                    </View>
                  )}
                </MotiView>
              );
            })}
          </View>
        </View>

        {/* Recent Runs */}
        {recentRuns.length > 0 && (
          <View style={{ paddingHorizontal: 20 }}>
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 16,
                color: "#111827",
                marginBottom: 12,
              }}
            >
              Recent Runs
            </Text>
            <View
              style={{
                borderWidth: 1,
                borderColor: "#E5E7EB",
                borderRadius: 16,
                overflow: "hidden",
              }}
            >
              {recentRuns.slice(0, 3).map((run, i) => (
                <View
                  key={run.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    padding: 14,
                    borderBottomWidth:
                      i < Math.min(recentRuns.length, 3) - 1 ? 1 : 0,
                    borderBottomColor: "#F3F4F6",
                  }}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      backgroundColor: hexToRgba(userColor, 0.1),
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ fontSize: 18 }}>🏃</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontFamily: "Inter_500Medium",
                        fontSize: 13,
                        color: "#111827",
                      }}
                    >
                      {parseFloat(run.distance_miles).toFixed(2)}mi ·{" "}
                      {run.blocks_claimed + run.blocks_conquered} blocks
                    </Text>
                    <Text
                      style={{
                        fontFamily: "Inter_400Regular",
                        fontSize: 11,
                        color: "#9CA3AF",
                        marginTop: 1,
                      }}
                    >
                      {formatRunDate(run.ended_at)} ·{" "}
                      {formatDuration(run.duration_seconds)}
                    </Text>
                  </View>
                  <View
                    style={{
                      backgroundColor: hexToRgba(userColor, 0.1),
                      borderRadius: 999,
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: "Inter_600SemiBold",
                        fontSize: 11,
                        color: userColor,
                      }}
                    >
                      +{run.xp_earned} XP
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildWeekly(runs) {
  const days = ["M", "T", "W", "T", "F", "S", "S"];
  const now = new Date();
  const dayOfWeek = (now.getDay() + 6) % 7; // Mon = 0
  return days.map((day, i) => {
    const targetDay = i;
    const run = runs.find((r) => {
      const d = new Date(r.ended_at);
      return (d.getDay() + 6) % 7 === targetDay;
    });
    return {
      day,
      miles: run ? parseFloat(run.distance_miles) : 0,
      blocks: run ? run.blocks_claimed || 0 : 0,
    };
  });
}

function computeStreak(runs) {
  if (!runs || runs.length === 0) return 0;
  const sorted = [...runs].sort(
    (a, b) => new Date(b.ended_at) - new Date(a.ended_at),
  );
  let streak = 0;
  let checkDate = new Date();
  checkDate.setHours(0, 0, 0, 0);
  for (const run of sorted) {
    const runDate = new Date(run.ended_at);
    runDate.setHours(0, 0, 0, 0);
    const diff = Math.floor((checkDate - runDate) / 86400000);
    if (diff <= 1) {
      streak++;
      checkDate = runDate;
    } else break;
  }
  return Math.min(streak, 999);
}

function formatRunDate(isoDate) {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  const now = new Date();
  const diff = Math.floor((now - d) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return `${diff} days ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
