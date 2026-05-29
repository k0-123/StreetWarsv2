/**
 * leaderboard.jsx — Phase 5: Real data from /api/users
 * All-time: total_blocks ranking
 * Weekly: blocks from runs in last 7 days
 * Tap runner → /runner/[id] profile
 * Landmark titles shown next to names
 */
import { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { MotiView } from "moti";
import { Share2 } from "lucide-react-native";
import { useAuth } from "../../context/AuthContext";
import { getLevelInfo } from "../../data/mockData";

const RANK_BADGES = {
  1: { bg: "#FEF9C3", border: "#FDE047", label: "🥇" },
  2: { bg: "#F1F5F9", border: "#CBD5E1", label: "🥈" },
  3: { bg: "#FFF7ED", border: "#FED7AA", label: "🥉" },
};

async function fetchLeaderboard(weekly) {
  const url = weekly
    ? "/api/users?city=jaipur&weekly=1&limit=50"
    : "/api/users?city=jaipur&limit=50";
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch leaderboard");
  const data = await res.json();
  return data.users || [];
}

export default function LeaderboardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const [tab, setTab] = useState("alltime");

  const {
    data: users = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["leaderboard", tab],
    queryFn: () => fetchLeaderboard(tab === "weekly"),
    staleTime: 1000 * 60,
  });

  const displayRunners = [...users].sort((a, b) =>
    tab === "weekly"
      ? (b.weekly_blocks || 0) - (a.weekly_blocks || 0)
      : b.total_blocks - a.total_blocks,
  );
  const maxBlocks = Math.max(
    ...displayRunners.map((r) =>
      tab === "weekly" ? r.weekly_blocks || 0 : r.total_blocks,
    ),
    1,
  );
  const getBlocks = (r) =>
    tab === "weekly" ? r.weekly_blocks || 0 : r.total_blocks;
  const getMiles = (r) =>
    parseFloat(
      tab === "weekly" ? r.weekly_miles || 0 : r.total_miles || 0,
    ).toFixed(1);

  return (
    <View
      style={{ flex: 1, backgroundColor: "#FFFFFF", paddingTop: insets.top }}
    >
      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: 4,
          }}
        >
          <View>
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 26,
                color: "#111827",
                letterSpacing: -0.5,
              }}
            >
              City Rankings
            </Text>
            <Text
              style={{
                fontFamily: "Inter_400Regular",
                fontSize: 13,
                color: "#6B7280",
              }}
            >
              Jaipur, India · {displayRunners.length} runners
            </Text>
          </View>
          <TouchableOpacity
            style={{
              backgroundColor: "#F9FAFB",
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderWidth: 1,
              borderColor: "#E5E7EB",
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Share2 size={13} color="#374151" />
            <Text
              style={{
                fontFamily: "Inter_500Medium",
                fontSize: 12,
                color: "#374151",
              }}
            >
              Share
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tab switcher */}
      <View style={{ paddingHorizontal: 20, paddingBottom: 16 }}>
        <View
          style={{
            flexDirection: "row",
            backgroundColor: "#F3F4F6",
            borderRadius: 10,
            padding: 3,
          }}
        >
          {[
            { key: "alltime", label: "All-Time" },
            { key: "weekly", label: "This Week" },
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
                  fontSize: 13,
                  color: tab === t.key ? "#111827" : "#6B7280",
                }}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {isLoading ? (
        <View
          style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
          <ActivityIndicator color="#2563EB" size="large" />
          <Text
            style={{
              fontFamily: "Inter_400Regular",
              fontSize: 14,
              color: "#9CA3AF",
              marginTop: 12,
            }}
          >
            Loading Jaipur rankings...
          </Text>
        </View>
      ) : (
        <>
          {/* Podium top 3 */}
          {displayRunners.length >= 3 && (
            <MotiView
              key={tab}
              from={{ opacity: 0, translateY: 10 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: "timing", duration: 300 }}
            >
              <View
                style={{
                  flexDirection: "row",
                  paddingHorizontal: 20,
                  marginBottom: 20,
                  alignItems: "flex-end",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                {[displayRunners[1], displayRunners[0], displayRunners[2]].map(
                  (runner, idx) => {
                    if (!runner) return null;
                    const actualRank = idx === 0 ? 2 : idx === 1 ? 1 : 3;
                    const badge = RANK_BADGES[actualRank];
                    const height =
                      actualRank === 1 ? 80 : actualRank === 2 ? 60 : 48;
                    const isMe = runner.id === currentUser?.id;
                    const color = runner.territory_color || "#2563EB";
                    const name = isMe
                      ? currentUser?.display_name?.split(" ")[0] || "You"
                      : runner.display_name?.split(" ")[0];
                    return (
                      <View
                        key={runner.id}
                        style={{ flex: 1, alignItems: "center" }}
                      >
                        <View
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 22,
                            backgroundColor: color,
                            justifyContent: "center",
                            alignItems: "center",
                            marginBottom: 6,
                            borderWidth: 2.5,
                            borderColor: "#FFFFFF",
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: "Inter_700Bold",
                              fontSize: 17,
                              color: "#FFFFFF",
                            }}
                          >
                            {(name || "R")[0].toUpperCase()}
                          </Text>
                        </View>
                        <Text
                          style={{
                            fontFamily: "Inter_600SemiBold",
                            fontSize: 11,
                            color: "#111827",
                            marginBottom: 4,
                          }}
                          numberOfLines={1}
                        >
                          {name}
                        </Text>
                        <Text
                          style={{
                            fontFamily: "Inter_400Regular",
                            fontSize: 10,
                            color: "#6B7280",
                            marginBottom: 6,
                          }}
                        >
                          {getBlocks(runner)} blks
                        </Text>
                        <View
                          style={{
                            width: "100%",
                            height,
                            backgroundColor: badge.bg,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: badge.border,
                            justifyContent: "center",
                            alignItems: "center",
                          }}
                        >
                          <Text style={{ fontSize: 20 }}>{badge.label}</Text>
                        </View>
                      </View>
                    );
                  },
                )}
              </View>
            </MotiView>
          )}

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
            <View
              style={{
                borderWidth: 1,
                borderColor: "#E5E7EB",
                borderRadius: 16,
                overflow: "hidden",
              }}
            >
              {displayRunners.length === 0 && (
                <View style={{ padding: 40, alignItems: "center" }}>
                  <Text style={{ fontSize: 36, marginBottom: 12 }}>🏙️</Text>
                  <Text
                    style={{
                      fontFamily: "Inter_600SemiBold",
                      fontSize: 16,
                      color: "#111827",
                      marginBottom: 6,
                    }}
                  >
                    No runners yet!
                  </Text>
                  <Text
                    style={{
                      fontFamily: "Inter_400Regular",
                      fontSize: 14,
                      color: "#9CA3AF",
                      textAlign: "center",
                    }}
                  >
                    Be the first to claim blocks in Jaipur and take the #1 spot.
                  </Text>
                </View>
              )}
              {displayRunners.map((runner, index) => {
                const rank = index + 1;
                const isMe = runner.id === currentUser?.id;
                const blocks = getBlocks(runner);
                const miles = getMiles(runner);
                const barWidth = (blocks / maxBlocks) * 100;
                const levelInfo = getLevelInfo(runner.total_xp || 0);
                const color = runner.territory_color || "#2563EB";
                const name = isMe
                  ? currentUser?.display_name?.split(" ")[0] || "You"
                  : runner.display_name || runner.username;

                return (
                  <MotiView
                    key={runner.id}
                    from={{ opacity: 0, translateX: -20 }}
                    animate={{ opacity: 1, translateX: 0 }}
                    transition={{
                      type: "timing",
                      duration: 300,
                      delay: index * 50,
                    }}
                  >
                    <TouchableOpacity
                      onPress={() => {
                        if (!isMe) router.push(`/runner/${runner.id}`);
                      }}
                      activeOpacity={isMe ? 1 : 0.7}
                      style={{
                        padding: 14,
                        backgroundColor: isMe ? "#F8FBFF" : "#FFFFFF",
                        borderBottomWidth:
                          index < displayRunners.length - 1 ? 1 : 0,
                        borderBottomColor: "#F3F4F6",
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      <View style={{ width: 28, alignItems: "center" }}>
                        {rank <= 3 ? (
                          <Text style={{ fontSize: 16 }}>
                            {RANK_BADGES[rank].label}
                          </Text>
                        ) : (
                          <Text
                            style={{
                              fontFamily: "Inter_600SemiBold",
                              fontSize: 14,
                              color: "#9CA3AF",
                            }}
                          >
                            {rank}
                          </Text>
                        )}
                      </View>
                      <View
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 19,
                          backgroundColor: color,
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: "Inter_700Bold",
                            fontSize: 15,
                            color: "#FFFFFF",
                          }}
                        >
                          {(name || "R")[0].toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 6,
                            marginBottom: 3,
                            flexWrap: "wrap",
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: "Inter_600SemiBold",
                              fontSize: 14,
                              color: "#111827",
                            }}
                          >
                            {isMe ? "You" : name}
                          </Text>
                          {runner.landmark_title && (
                            <View
                              style={{
                                backgroundColor: "#FEF9C3",
                                borderRadius: 999,
                                paddingHorizontal: 6,
                                paddingVertical: 1,
                              }}
                            >
                              <Text
                                style={{
                                  fontFamily: "Inter_500Medium",
                                  fontSize: 9,
                                  color: "#854D0E",
                                }}
                              >
                                👑{" "}
                                {runner.landmark_title
                                  .split(" ")
                                  .slice(0, 2)
                                  .join(" ")}
                              </Text>
                            </View>
                          )}
                          <View
                            style={{
                              backgroundColor: levelInfo.bg,
                              borderRadius: 999,
                              paddingHorizontal: 7,
                              paddingVertical: 2,
                            }}
                          >
                            <Text
                              style={{
                                fontFamily: "Inter_500Medium",
                                fontSize: 10,
                                color: levelInfo.color,
                              }}
                            >
                              {levelInfo.name}
                            </Text>
                          </View>
                        </View>
                        <View
                          style={{
                            height: 4,
                            backgroundColor: "#F3F4F6",
                            borderRadius: 999,
                            overflow: "hidden",
                            marginBottom: 3,
                          }}
                        >
                          <View
                            style={{
                              width: `${barWidth}%`,
                              height: "100%",
                              backgroundColor: color,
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
                          @{runner.username}
                        </Text>
                      </View>
                      <View style={{ alignItems: "flex-end" }}>
                        <Text
                          style={{
                            fontFamily: "Inter_600SemiBold",
                            fontSize: 15,
                            color: "#111827",
                          }}
                        >
                          {blocks}
                        </Text>
                        <Text
                          style={{
                            fontFamily: "Inter_400Regular",
                            fontSize: 10,
                            color: "#9CA3AF",
                          }}
                        >
                          blocks
                        </Text>
                        <Text
                          style={{
                            fontFamily: "Inter_500Medium",
                            fontSize: 11,
                            color: "#6B7280",
                            marginTop: 2,
                          }}
                        >
                          {miles}mi
                        </Text>
                      </View>
                      {!isMe && (
                        <Text style={{ fontSize: 14, color: "#D1D5DB" }}>
                          ›
                        </Text>
                      )}
                    </TouchableOpacity>
                  </MotiView>
                );
              })}
            </View>

            {/* Landmark challenge banner */}
            <View
              style={{
                marginTop: 16,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: "#DBEAFE",
                backgroundColor: "#EFF6FF",
                padding: 16,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
              }}
            >
              <Text style={{ fontSize: 28 }}>🏰</Text>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: "Inter_600SemiBold",
                    fontSize: 14,
                    color: "#1D4ED8",
                    marginBottom: 2,
                  }}
                >
                  Jaipur Landmark Titles
                </Text>
                <Text
                  style={{
                    fontFamily: "Inter_400Regular",
                    fontSize: 12,
                    color: "#3B82F6",
                    lineHeight: 17,
                  }}
                >
                  - Own Hawa Mahal → Keeper of the Pink City{"\n"}- Own Amber
                  Fort → Lord of Amber{"\n"}- Own City Palace → Ruler of the
                  Walled City
                </Text>
              </View>
            </View>
          </ScrollView>
        </>
      )}
    </View>
  );
}
