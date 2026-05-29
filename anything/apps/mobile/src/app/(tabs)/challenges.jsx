/**
 * challenges.jsx — Phase 8: Real challenge progress from /api/sw-runs
 * Daily challenges reset at midnight IST (UTC+5:30)
 * Weekly challenges reset every Monday IST
 * Progress computed from today's/this week's runs from DB
 */
import { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { MotiView } from "moti";
import { CheckCircle, Lock } from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import {
  getLevelInfo,
  DAILY_CHALLENGES,
  WEEKLY_CHALLENGES,
  SPECIAL_CHALLENGES,
} from "../../data/mockData";

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// Get IST midnight as UTC
function getISTMidnightUTC() {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 3600000);
  ist.setHours(0, 0, 0, 0);
  return new Date(ist.getTime() - 5.5 * 3600000);
}

// Get IST Monday as UTC
function getISTMondayUTC() {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 3600000);
  const day = ist.getDay();
  const daysToMon = (day + 6) % 7;
  ist.setDate(ist.getDate() - daysToMon);
  ist.setHours(0, 0, 0, 0);
  return new Date(ist.getTime() - 5.5 * 3600000);
}

function msUntilNextIST() {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 3600000);
  const next = new Date(ist);
  next.setDate(next.getDate() + 1);
  next.setHours(0, 0, 0, 0);
  const ms = next - ist;
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return `${h}h ${m}m`;
}

async function fetchRunsForChallenges(userId) {
  if (!userId) return { today: [], week: [] };
  const todayFrom = getISTMidnightUTC().toISOString();
  const weekFrom = getISTMondayUTC().toISOString();
  try {
    const [todayRes, weekRes] = await Promise.all([
      fetch(`/api/sw-runs?user_id=${userId}&limit=20`),
      fetch(`/api/sw-runs?user_id=${userId}&limit=50`),
    ]);
    const [todayData, weekData] = await Promise.all([
      todayRes.json(),
      weekRes.json(),
    ]);
    const allRuns = weekData.runs || [];
    const todayRuns = allRuns.filter(
      (r) => new Date(r.ended_at) >= new Date(todayFrom),
    );
    const weekRuns = allRuns.filter(
      (r) => new Date(r.ended_at) >= new Date(weekFrom),
    );
    return { today: todayRuns, week: weekRuns };
  } catch {
    return { today: [], week: [] };
  }
}

function computeProgress(runs, metric) {
  if (metric === "miles")
    return runs.reduce((s, r) => s + parseFloat(r.distance_miles || 0), 0);
  if (metric === "conquered")
    return runs.reduce((s, r) => s + (r.blocks_conquered || 0), 0);
  if (metric === "claimed")
    return runs.reduce((s, r) => s + (r.blocks_claimed || 0), 0);
  if (metric === "defended")
    return runs.reduce((s, r) => s + (r.blocks_defended || 0), 0);
  if (metric === "dawn")
    return runs.filter((r) => new Date(r.started_at).getHours() < 8).length;
  if (metric === "run_days") {
    const days = new Set(runs.map((r) => new Date(r.ended_at).toDateString()));
    return days.size;
  }
  return 0;
}

export default function ChallengesScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [tab, setTab] = useState("daily");

  const {
    data: runData,
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["challenge-runs", user?.id],
    queryFn: () => fetchRunsForChallenges(user?.id),
    enabled: !!user?.id,
    staleTime: 1000 * 60,
  });

  const todayRuns = runData?.today || [];
  const weekRuns = runData?.week || [];

  const levelInfo = getLevelInfo(user?.total_xp || 0);
  const xpPercent = levelInfo.percent;

  // Enrich daily challenges with real progress
  const dailyWithProgress = DAILY_CHALLENGES.map((c) => {
    const progress = computeProgress(todayRuns, c.metric);
    return {
      ...c,
      progress: parseFloat(progress.toFixed(2)),
      total: c.target, // ChallengeCard reads `total`, mockData exports `target`
      done: progress >= c.target,
      unit: getUnit(c.metric),
    };
  });

  // Enrich weekly challenges with real progress
  const weeklyWithProgress = WEEKLY_CHALLENGES.map((c) => {
    const progress = computeProgress(weekRuns, c.metric);
    return {
      ...c,
      progress: parseFloat(progress.toFixed(2)),
      total: c.target, // same fix
      done: progress >= c.target,
      unit: getUnit(c.metric),
    };
  });

  return (
    <View
      style={{ flex: 1, backgroundColor: "#FFFFFF", paddingTop: insets.top }}
    >
      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 4 }}>
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize: 26,
            color: "#111827",
            letterSpacing: -0.5,
          }}
        >
          Challenges
        </Text>
        <Text
          style={{
            fontFamily: "Inter_400Regular",
            fontSize: 13,
            color: "#6B7280",
            marginTop: 2,
          }}
        >
          Complete missions. Earn XP. Conquer Jaipur.
        </Text>
      </View>

      {/* XP Card */}
      <View style={{ paddingHorizontal: 20, paddingVertical: 14 }}>
        <View
          style={{
            borderWidth: 1,
            borderColor: "#E5E7EB",
            borderRadius: 16,
            padding: 16,
            backgroundColor: "#FAFAFA",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "flex-end",
              marginBottom: 10,
            }}
          >
            <View>
              <Text
                style={{
                  fontFamily: "Inter_400Regular",
                  fontSize: 11,
                  color: "#9CA3AF",
                  marginBottom: 2,
                }}
              >
                CURRENT LEVEL
              </Text>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: levelInfo.color,
                  }}
                />
                <Text
                  style={{
                    fontFamily: "Inter_600SemiBold",
                    fontSize: 15,
                    color: "#111827",
                  }}
                >
                  {levelInfo.name}
                </Text>
              </View>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text
                style={{
                  fontFamily: "Inter_700Bold",
                  fontSize: 22,
                  color: "#111827",
                }}
              >
                {(user?.total_xp || 0).toLocaleString()} XP
              </Text>
              <Text
                style={{
                  fontFamily: "Inter_400Regular",
                  fontSize: 11,
                  color: "#9CA3AF",
                }}
              >
                {levelInfo.nextLevel
                  ? `${(levelInfo.nextLevel.xp - (user?.total_xp || 0)).toLocaleString()} to ${levelInfo.nextLevel.name}`
                  : "MAX LEVEL 🏆"}
              </Text>
            </View>
          </View>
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
              transition={{ type: "timing", duration: 900, delay: 200 }}
              style={{
                height: "100%",
                backgroundColor: levelInfo.color,
                borderRadius: 999,
              }}
            />
          </View>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              marginTop: 4,
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_400Regular",
                fontSize: 10,
                color: "#9CA3AF",
              }}
            >
              {levelInfo.xp.toLocaleString()} XP
            </Text>
            <Text
              style={{
                fontFamily: "Inter_400Regular",
                fontSize: 10,
                color: "#9CA3AF",
              }}
            >
              {(
                levelInfo.nextLevel?.xp ||
                user?.total_xp ||
                0
              ).toLocaleString()}{" "}
              XP
            </Text>
          </View>
        </View>
      </View>

      {/* Tab switcher */}
      <View style={{ paddingHorizontal: 20, marginBottom: 12 }}>
        <View
          style={{
            flexDirection: "row",
            backgroundColor: "#F3F4F6",
            borderRadius: 10,
            padding: 3,
          }}
        >
          {[
            { key: "daily", label: "⚡ Daily" },
            { key: "weekly", label: "📅 Weekly" },
            { key: "special", label: "🌟 Special" },
          ].map((t) => (
            <TouchableOpacity
              key={t.key}
              onPress={() => setTab(t.key)}
              style={{
                flex: 1,
                paddingVertical: 9,
                borderRadius: 8,
                backgroundColor: tab === t.key ? "#FFFFFF" : "transparent",
                alignItems: "center",
                borderWidth: tab === t.key ? 1 : 0,
                borderColor: "#E5E7EB",
              }}
            >
              <Text
                style={{
                  fontFamily:
                    tab === t.key ? "Inter_600SemiBold" : "Inter_400Regular",
                  fontSize: 12,
                  color: tab === t.key ? "#111827" : "#6B7280",
                }}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor="#2563EB"
          />
        }
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + 20,
        }}
      >
        {isLoading ? (
          <View style={{ paddingVertical: 32, alignItems: "center" }}>
            <ActivityIndicator color="#2563EB" />
            <Text
              style={{
                fontFamily: "Inter_400Regular",
                fontSize: 13,
                color: "#9CA3AF",
                marginTop: 10,
              }}
            >
              Loading your progress...
            </Text>
          </View>
        ) : (
          <>
            {tab === "daily" && (
              <View style={{ gap: 10 }}>
                <View
                  style={{
                    backgroundColor: "#FFF7ED",
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderWidth: 1,
                    borderColor: "#FED7AA",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Text style={{ fontSize: 13 }}>⏱</Text>
                  <Text
                    style={{
                      fontFamily: "Inter_500Medium",
                      fontSize: 12,
                      color: "#EA580C",
                    }}
                  >
                    Resets in {msUntilNextIST()} (IST midnight)
                  </Text>
                </View>
                {dailyWithProgress.map((c, i) => (
                  <ChallengeCard key={c.id} challenge={c} index={i} />
                ))}
              </View>
            )}
            {tab === "weekly" && (
              <View style={{ gap: 10 }}>
                <View
                  style={{
                    backgroundColor: "#EFF6FF",
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderWidth: 1,
                    borderColor: "#DBEAFE",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Text style={{ fontSize: 13 }}>📅</Text>
                  <Text
                    style={{
                      fontFamily: "Inter_500Medium",
                      fontSize: 12,
                      color: "#2563EB",
                    }}
                  >
                    Resets Monday IST · {weekRuns.length} runs this week
                  </Text>
                </View>
                {weeklyWithProgress.map((c, i) => (
                  <ChallengeCard key={c.id} challenge={c} index={i} />
                ))}
              </View>
            )}
            {tab === "special" && (
              <View style={{ gap: 10 }}>
                <View
                  style={{
                    backgroundColor: "#F5F3FF",
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderWidth: 1,
                    borderColor: "#DDD6FE",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Text style={{ fontSize: 13 }}>🌟</Text>
                  <Text
                    style={{
                      fontFamily: "Inter_500Medium",
                      fontSize: 12,
                      color: "#7C3AED",
                    }}
                  >
                    One-time landmark achievements — no expiry
                  </Text>
                </View>
                {SPECIAL_CHALLENGES.map((c, i) => (
                  <SpecialCard
                    key={c.id}
                    challenge={{ ...c, done: checkSpecial(c, user) }}
                    index={i}
                  />
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function ChallengeCard({ challenge, index }) {
  const { icon, title, desc, xp, progress, total, unit, done } = challenge;
  const percent = Math.min((progress / total) * 100, 100);
  return (
    <MotiView
      from={{ opacity: 0, translateY: 12 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: "timing", duration: 280, delay: index * 60 }}
      style={{
        borderWidth: 1,
        borderColor: done ? "#D1FAE5" : "#E5E7EB",
        borderRadius: 14,
        padding: 14,
        backgroundColor: done ? "#F0FDF4" : "#FFFFFF",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            backgroundColor: done ? "#DCFCE7" : "#F9FAFB",
            borderWidth: 1,
            borderColor: done ? "#A7F3D0" : "#E5E7EB",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Text style={{ fontSize: 22 }}>{icon}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 2,
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 14,
                color: "#111827",
              }}
            >
              {title}
            </Text>
            {done ? (
              <CheckCircle size={16} color="#16A34A" />
            ) : (
              <View
                style={{
                  backgroundColor: "#FEF9C3",
                  borderRadius: 999,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderWidth: 1,
                  borderColor: "#FDE047",
                }}
              >
                <Text
                  style={{
                    fontFamily: "Inter_600SemiBold",
                    fontSize: 11,
                    color: "#854D0E",
                  }}
                >
                  +{xp} XP
                </Text>
              </View>
            )}
          </View>
          <Text
            style={{
              fontFamily: "Inter_400Regular",
              fontSize: 12,
              color: "#6B7280",
              marginBottom: 8,
              lineHeight: 16,
            }}
          >
            {desc}
          </Text>
          {!done ? (
            <>
              <View
                style={{
                  height: 5,
                  backgroundColor: "#F3F4F6",
                  borderRadius: 999,
                  overflow: "hidden",
                  marginBottom: 4,
                }}
              >
                <MotiView
                  from={{ width: "0%" }}
                  animate={{ width: `${percent}%` }}
                  transition={{
                    type: "timing",
                    duration: 700,
                    delay: 300 + index * 60,
                  }}
                  style={{
                    height: "100%",
                    backgroundColor: "#2563EB",
                    borderRadius: 999,
                  }}
                />
              </View>
              <Text
                style={{
                  fontFamily: "Inter_400Regular",
                  fontSize: 11,
                  color: "#9CA3AF",
                }}
              >
                {formatProgress(progress, unit)} / {formatProgress(total, unit)}
              </Text>
            </>
          ) : (
            <Text
              style={{
                fontFamily: "Inter_500Medium",
                fontSize: 12,
                color: "#16A34A",
              }}
            >
              ✓ Completed — +{xp} XP earned!
            </Text>
          )}
        </View>
      </View>
    </MotiView>
  );
}

function SpecialCard({ challenge, index }) {
  const { icon, title, desc, xp, locked, done } = challenge;
  return (
    <MotiView
      from={{ opacity: 0, translateY: 12 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: "timing", duration: 280, delay: index * 60 }}
      style={{
        borderWidth: 1,
        borderColor: done ? "#D1FAE5" : locked ? "#F3F4F6" : "#E5E7EB",
        borderRadius: 14,
        padding: 14,
        backgroundColor: done ? "#F0FDF4" : locked ? "#FAFAFA" : "#FFFFFF",
        opacity: locked ? 0.6 : 1,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            backgroundColor: done ? "#DCFCE7" : "#F9FAFB",
            borderWidth: 1,
            borderColor: done ? "#A7F3D0" : "#E5E7EB",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {locked ? (
            <Lock size={18} color="#9CA3AF" />
          ) : (
            <Text style={{ fontSize: 22 }}>{icon}</Text>
          )}
        </View>
        <View style={{ flex: 1 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 2,
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 14,
                color: locked ? "#9CA3AF" : "#111827",
              }}
            >
              {title}
            </Text>
            {done ? (
              <CheckCircle size={16} color="#16A34A" />
            ) : (
              <View
                style={{
                  backgroundColor: locked ? "#F3F4F6" : "#F5F3FF",
                  borderRadius: 999,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderWidth: 1,
                  borderColor: locked ? "#E5E7EB" : "#DDD6FE",
                }}
              >
                <Text
                  style={{
                    fontFamily: "Inter_600SemiBold",
                    fontSize: 11,
                    color: locked ? "#9CA3AF" : "#7C3AED",
                  }}
                >
                  +{xp.toLocaleString()} XP
                </Text>
              </View>
            )}
          </View>
          <Text
            style={{
              fontFamily: "Inter_400Regular",
              fontSize: 12,
              color: "#6B7280",
              lineHeight: 16,
            }}
          >
            {locked ? "🔒 Reach Block Baron level to unlock" : desc}
          </Text>
          {done && (
            <Text
              style={{
                fontFamily: "Inter_500Medium",
                fontSize: 12,
                color: "#16A34A",
                marginTop: 4,
              }}
            >
              ✓ Completed — +{xp.toLocaleString()} XP earned
            </Text>
          )}
        </View>
      </View>
    </MotiView>
  );
}

function getUnit(metric) {
  const units = {
    miles: "mi",
    conquered: "blocks",
    claimed: "blocks",
    defended: "blocks",
    dawn: "run",
    run_days: "days",
  };
  return units[metric] || "";
}

function formatProgress(value, unit) {
  if (unit === "mi") return `${parseFloat(value).toFixed(2)}mi`;
  return String(Math.round(value));
}

function checkSpecial(challenge, user) {
  if (!user) return false;
  if (challenge.special === "rank1") return false; // needs leaderboard check
  if (challenge.special === "empire100") return (user.total_blocks || 0) >= 100;
  return false;
}
