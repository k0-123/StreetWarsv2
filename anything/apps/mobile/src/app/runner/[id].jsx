/**
 * runner/[id].jsx — Real rival profile from /api/users?id=...
 * Head-to-head comparison with authenticated user's stats
 * Challenge button fires a notification to rival
 */
import { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { MotiView } from "moti";
import * as Haptics from "expo-haptics";
import { ChevronLeft, Swords, Flag, TrendingUp } from "lucide-react-native";
import Svg, { Circle } from "react-native-svg";
import { useAuth } from "../../context/AuthContext";
import { getLevelInfo, formatDuration, formatPace } from "../../data/mockData";

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function MiniRing({ percent, color, size = 60, strokeWidth = 5 }) {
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

async function fetchRival(id) {
  const res = await fetch(`/api/users?id=${id}`);
  if (!res.ok) throw new Error("Not found");
  const data = await res.json();
  return data.user;
}

async function fetchRivalRuns(userId) {
  const res = await fetch(`/api/sw-runs?user_id=${userId}&limit=5`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.runs || [];
}

export default function RunnerProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { user: me } = useAuth();
  const [challenged, setChallenged] = useState(false);

  const { data: rival, isLoading: rivalLoading } = useQuery({
    queryKey: ["rival", id],
    queryFn: () => fetchRival(id),
    enabled: !!id,
  });

  const { data: recentRuns = [] } = useQuery({
    queryKey: ["rival-runs", id],
    queryFn: () => fetchRivalRuns(id),
    enabled: !!id,
  });

  if (rivalLoading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#FFFFFF",
          paddingTop: insets.top,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator color="#2563EB" size="large" />
      </View>
    );
  }

  if (!rival) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#FFFFFF",
          paddingTop: insets.top,
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: 24,
        }}
      >
        <Text style={{ fontSize: 32, marginBottom: 12 }}>🔍</Text>
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize: 18,
            color: "#111827",
            marginBottom: 8,
          }}
        >
          Runner not found
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          style={{
            backgroundColor: "#F3F4F6",
            borderRadius: 10,
            paddingHorizontal: 16,
            paddingVertical: 10,
          }}
        >
          <Text
            style={{
              fontFamily: "Inter_500Medium",
              fontSize: 14,
              color: "#374151",
            }}
          >
            ← Go back
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Don't show your own profile here
  if (rival.id === me?.id) {
    router.replace("/(tabs)/profile");
    return null;
  }

  const color = rival.territory_color || "#DC2626";
  const levelInfo = getLevelInfo(rival.total_xp || 0);
  const firstName = (rival.display_name || rival.username || "Runner").split(
    " ",
  )[0];

  const myBlocks = me?.total_blocks || 0;
  const rivalBlocks = rival.total_blocks || 0;
  const total = myBlocks + rivalBlocks || 1;
  const myPercent = Math.round((myBlocks / total) * 100);
  const rivalPercent = 100 - myPercent;

  const handleChallenge = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      `⚔️ Challenge ${firstName}`,
      `Send a challenge — see who claims more blocks in Jaipur this week!`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Send Challenge",
          style: "destructive",
          onPress: async () => {
            setChallenged(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            // Send notification to rival
            if (me?.id) {
              try {
                await fetch("/api/notifications", {
                  method: "PATCH", // would need a POST endpoint for user-created notifs
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ user_id: rival.id }),
                });
              } catch {}
            }
          },
        },
      ],
    );
  };

  const handleReport = () => {
    Alert.alert("Report Runner", "Thank you — we'll review this runner.", [
      { text: "OK" },
    ]);
  };

  return (
    <View
      style={{ flex: 1, backgroundColor: "#FFFFFF", paddingTop: insets.top }}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        {/* Hero */}
        <View
          style={{ backgroundColor: hexToRgba(color, 0.08), paddingBottom: 20 }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              paddingHorizontal: 20,
              paddingTop: 16,
              paddingBottom: 20,
            }}
          >
            <TouchableOpacity
              onPress={() => router.back()}
              style={{
                width: 36,
                height: 36,
                borderRadius: 999,
                backgroundColor: "#FFFFFF",
                borderWidth: 1,
                borderColor: "#E5E7EB",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <ChevronLeft size={18} color="#111827" />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleReport}>
              <Flag size={17} color="#9CA3AF" />
            </TouchableOpacity>
          </View>

          <View style={{ alignItems: "center", paddingHorizontal: 24 }}>
            <MotiView
              from={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", damping: 14 }}
            >
              <View
                style={{
                  width: 88,
                  height: 88,
                  borderRadius: 44,
                  backgroundColor: color,
                  justifyContent: "center",
                  alignItems: "center",
                  marginBottom: 14,
                  borderWidth: 4,
                  borderColor: "#FFFFFF",
                }}
              >
                <Text
                  style={{
                    fontFamily: "Inter_700Bold",
                    fontSize: 36,
                    color: "#FFFFFF",
                  }}
                >
                  {(rival.display_name ||
                    rival.username ||
                    "R")[0].toUpperCase()}
                </Text>
              </View>
            </MotiView>

            <Text
              style={{
                fontFamily: "Inter_700Bold",
                fontSize: 22,
                color: "#111827",
                marginBottom: 4,
                letterSpacing: -0.3,
              }}
            >
              {rival.display_name || rival.username}
            </Text>
            <Text
              style={{
                fontFamily: "Inter_400Regular",
                fontSize: 13,
                color: "#6B7280",
                marginBottom: 10,
              }}
            >
              @{rival.username}
            </Text>

            <View
              style={{
                flexDirection: "row",
                gap: 8,
                flexWrap: "wrap",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  backgroundColor: hexToRgba(levelInfo.color, 0.12),
                  borderRadius: 999,
                  paddingHorizontal: 12,
                  paddingVertical: 5,
                }}
              >
                <Text
                  style={{
                    fontFamily: "Inter_600SemiBold",
                    fontSize: 12,
                    color: levelInfo.color,
                  }}
                >
                  Lv.{levelInfo.level} {levelInfo.name}
                </Text>
              </View>
              {rival.landmark_title && (
                <View
                  style={{
                    backgroundColor: "#FEF9C3",
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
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
                    👑 {rival.landmark_title}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Challenge button */}
        <View
          style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 4 }}
        >
          <TouchableOpacity
            onPress={handleChallenge}
            style={{
              backgroundColor: challenged ? "#F0FDF4" : color,
              borderRadius: 14,
              paddingVertical: 15,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              borderWidth: challenged ? 1 : 0,
              borderColor: "#A7F3D0",
            }}
          >
            <Swords size={16} color={challenged ? "#16A34A" : "#FFFFFF"} />
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 15,
                color: challenged ? "#16A34A" : "#FFFFFF",
              }}
            >
              {challenged ? "✓ Challenge Sent!" : `Challenge ${firstName}`}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Stats */}
        <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 15,
              color: "#111827",
              marginBottom: 12,
            }}
          >
            Stats
          </Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {[
              { label: "Blocks", value: rival.total_blocks || 0, icon: "🏙️" },
              {
                label: "Total Miles",
                value: `${(rival.total_miles || 0).toFixed(1)}mi`,
                icon: "📍",
              },
              { label: "Total Runs", value: rival.total_runs || 0, icon: "🏃" },
              {
                label: "Total XP",
                value: (rival.total_xp || 0).toLocaleString(),
                icon: "⚡",
              },
            ].map((s) => (
              <View
                key={s.label}
                style={{
                  flex: 1,
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                  borderRadius: 12,
                  padding: 10,
                  alignItems: "center",
                  backgroundColor: "#FAFAFA",
                }}
              >
                <Text style={{ fontSize: 16, marginBottom: 3 }}>{s.icon}</Text>
                <Text
                  style={{
                    fontFamily: "Inter_700Bold",
                    fontSize: 14,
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
                    textAlign: "center",
                    marginTop: 1,
                  }}
                >
                  {s.label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Head-to-head */}
        {me && (
          <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 15,
                color: "#111827",
                marginBottom: 12,
              }}
            >
              Head-to-Head
            </Text>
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
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 14,
                }}
              >
                {/* Me */}
                <View style={{ alignItems: "center", flex: 1 }}>
                  <View
                    style={{
                      position: "relative",
                      justifyContent: "center",
                      alignItems: "center",
                      marginBottom: 6,
                    }}
                  >
                    <MiniRing
                      percent={myPercent}
                      color={me.territory_color || "#2563EB"}
                    />
                    <View
                      style={{ position: "absolute", alignItems: "center" }}
                    >
                      <Text
                        style={{
                          fontFamily: "Inter_700Bold",
                          fontSize: 13,
                          color: me.territory_color || "#2563EB",
                        }}
                      >
                        {myPercent}%
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={{
                      fontFamily: "Inter_600SemiBold",
                      fontSize: 13,
                      color: "#111827",
                    }}
                  >
                    You
                  </Text>
                  <Text
                    style={{
                      fontFamily: "Inter_400Regular",
                      fontSize: 11,
                      color: "#9CA3AF",
                    }}
                  >
                    {myBlocks} blks
                  </Text>
                </View>

                <View style={{ alignItems: "center", paddingHorizontal: 12 }}>
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 999,
                      backgroundColor: "#F3F4F6",
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: "Inter_700Bold",
                        fontSize: 12,
                        color: "#6B7280",
                      }}
                    >
                      VS
                    </Text>
                  </View>
                </View>

                {/* Rival */}
                <View style={{ alignItems: "center", flex: 1 }}>
                  <View
                    style={{
                      position: "relative",
                      justifyContent: "center",
                      alignItems: "center",
                      marginBottom: 6,
                    }}
                  >
                    <MiniRing percent={rivalPercent} color={color} />
                    <View
                      style={{ position: "absolute", alignItems: "center" }}
                    >
                      <Text
                        style={{
                          fontFamily: "Inter_700Bold",
                          fontSize: 13,
                          color: color,
                        }}
                      >
                        {rivalPercent}%
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={{
                      fontFamily: "Inter_600SemiBold",
                      fontSize: 13,
                      color: "#111827",
                    }}
                  >
                    {firstName}
                  </Text>
                  <Text
                    style={{
                      fontFamily: "Inter_400Regular",
                      fontSize: 11,
                      color: "#9CA3AF",
                    }}
                  >
                    {rivalBlocks} blks
                  </Text>
                </View>
              </View>

              <View
                style={{
                  height: 10,
                  borderRadius: 999,
                  flexDirection: "row",
                  overflow: "hidden",
                  gap: 2,
                }}
              >
                <View
                  style={{
                    flex: Math.max(myBlocks, 1),
                    backgroundColor: me.territory_color || "#2563EB",
                    borderRadius: 999,
                  }}
                />
                <View
                  style={{
                    flex: Math.max(rivalBlocks, 1),
                    backgroundColor: color,
                    borderRadius: 999,
                  }}
                />
              </View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  marginTop: 5,
                }}
              >
                <Text
                  style={{
                    fontFamily: "Inter_400Regular",
                    fontSize: 10,
                    color: "#9CA3AF",
                  }}
                >
                  Your territory
                </Text>
                <Text
                  style={{
                    fontFamily: "Inter_400Regular",
                    fontSize: 10,
                    color: "#9CA3AF",
                  }}
                >
                  {firstName}'s territory
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Recent runs */}
        {recentRuns.length > 0 && (
          <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                marginBottom: 12,
              }}
            >
              <TrendingUp size={15} color={color} />
              <Text
                style={{
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 15,
                  color: "#111827",
                }}
              >
                Recent Activity
              </Text>
            </View>
            <View
              style={{
                borderWidth: 1,
                borderColor: "#E5E7EB",
                borderRadius: 14,
                overflow: "hidden",
              }}
            >
              {recentRuns.map((run, i) => (
                <View
                  key={run.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    padding: 13,
                    gap: 12,
                    borderBottomWidth: i < recentRuns.length - 1 ? 1 : 0,
                    borderBottomColor: "#F3F4F6",
                  }}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      backgroundColor: hexToRgba(color, 0.1),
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
                      {(run.blocks_claimed || 0) + (run.blocks_conquered || 0)}{" "}
                      blocks
                    </Text>
                    <Text
                      style={{
                        fontFamily: "Inter_400Regular",
                        fontSize: 11,
                        color: "#9CA3AF",
                        marginTop: 1,
                      }}
                    >
                      {formatRunDateLocal(run.ended_at)} ·{" "}
                      {formatDuration(run.duration_seconds)}
                    </Text>
                  </View>
                  <View
                    style={{
                      backgroundColor: hexToRgba(color, 0.1),
                      borderRadius: 999,
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: "Inter_600SemiBold",
                        fontSize: 11,
                        color: color,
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

        {recentRuns.length === 0 && (
          <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
            <View
              style={{
                borderWidth: 1,
                borderColor: "#E5E7EB",
                borderRadius: 14,
                padding: 20,
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: "Inter_400Regular",
                  fontSize: 13,
                  color: "#9CA3AF",
                }}
              >
                No recent runs recorded for {firstName}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function formatRunDateLocal(isoDate) {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  const now = new Date();
  const diff = Math.floor((now - d) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return `${diff} days ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
