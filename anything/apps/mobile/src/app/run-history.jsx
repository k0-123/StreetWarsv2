/**
 * run-history.jsx — Uses /api/sw-runs for real Jaipur run history
 */
import { useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { MotiView } from "moti";
import { ChevronLeft, RotateCcw } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import {
  formatRunDate,
  toISTString,
  formatDuration,
  formatPace,
} from "../data/mockData";

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

async function fetchRunHistory(userId) {
  if (!userId) return [];
  const res = await fetch(`/api/sw-runs?user_id=${userId}&limit=30`);
  if (!res.ok) throw new Error("Failed to fetch run history");
  const data = await res.json();
  return data.runs || [];
}

export default function RunHistoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const userColor = user?.territory_color || "#2563EB";
  const userId = user?.id;

  const {
    data: runs = [],
    isLoading,
    refetch,
    isRefetching,
    error,
  } = useQuery({
    queryKey: ["run-history", userId],
    queryFn: () => fetchRunHistory(userId),
    enabled: !!userId,
    staleTime: 1000 * 60,
  });

  // Aggregate stats
  const totalRuns = runs.length;
  const totalMiles = runs.reduce(
    (s, r) => s + parseFloat(r.distance_miles || 0),
    0,
  );
  const totalBlocks = runs.reduce(
    (s, r) => s + (r.blocks_claimed || 0) + (r.blocks_conquered || 0),
    0,
  );
  const totalXP = runs.reduce((s, r) => s + (r.xp_earned || 0), 0);

  return (
    <View
      style={{ flex: 1, backgroundColor: "#FFFFFF", paddingTop: insets.top }}
    >
      {/* Header */}
      <View
        style={{
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: 16,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        }}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={{
            width: 36,
            height: 36,
            borderRadius: 999,
            backgroundColor: "#F3F4F6",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <ChevronLeft size={18} color="#111827" />
        </TouchableOpacity>
        <View>
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 20,
              color: "#111827",
            }}
          >
            Run History
          </Text>
          <Text
            style={{
              fontFamily: "Inter_400Regular",
              fontSize: 12,
              color: "#6B7280",
              marginTop: 1,
            }}
          >
            {totalRuns} runs in Jaipur · {totalMiles.toFixed(1)} miles
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={userColor}
          />
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        {/* Stats bar */}
        <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {[
              { label: "Total Runs", value: totalRuns, icon: "🏃" },
              {
                label: "Total Miles",
                value: `${totalMiles.toFixed(1)}mi`,
                icon: "📍",
              },
              { label: "Blocks", value: totalBlocks, icon: "🏙️" },
              {
                label: "Total XP",
                value: `${totalXP.toLocaleString()}`,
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
                    fontSize: 15,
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

        {/* Run list */}
        <View style={{ paddingHorizontal: 20 }}>
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 15,
              color: "#111827",
              marginBottom: 12,
            }}
          >
            All Runs
          </Text>

          {isLoading && (
            <View style={{ paddingVertical: 40, alignItems: "center" }}>
              <ActivityIndicator color={userColor} size="large" />
              <Text
                style={{
                  fontFamily: "Inter_400Regular",
                  fontSize: 13,
                  color: "#9CA3AF",
                  marginTop: 10,
                }}
              >
                Loading your runs...
              </Text>
            </View>
          )}

          {error && (
            <View style={{ padding: 20, alignItems: "center" }}>
              <Text
                style={{
                  fontFamily: "Inter_400Regular",
                  fontSize: 14,
                  color: "#DC2626",
                }}
              >
                Could not load runs. Pull to refresh.
              </Text>
            </View>
          )}

          {!isLoading && !error && (
            <View style={{ gap: 10 }}>
              {runs.length === 0 && (
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: "#E5E7EB",
                    borderRadius: 16,
                    padding: 32,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ fontSize: 36, marginBottom: 10 }}>🏃</Text>
                  <Text
                    style={{
                      fontFamily: "Inter_600SemiBold",
                      fontSize: 16,
                      color: "#111827",
                      marginBottom: 6,
                    }}
                  >
                    No runs yet!
                  </Text>
                  <Text
                    style={{
                      fontFamily: "Inter_400Regular",
                      fontSize: 14,
                      color: "#9CA3AF",
                      textAlign: "center",
                    }}
                  >
                    Start your first run in Jaipur to claim territory.
                  </Text>
                </View>
              )}
              {runs.map((run, i) => {
                const pace = formatPace(
                  run.duration_seconds,
                  parseFloat(run.distance_miles),
                );
                const cells = run.cell_ids_claimed || [];
                const total =
                  (run.blocks_claimed || 0) + (run.blocks_conquered || 0);
                return (
                  <MotiView
                    key={run.id}
                    from={{ opacity: 0, translateY: 12 }}
                    animate={{ opacity: 1, translateY: 0 }}
                    transition={{
                      type: "timing",
                      duration: 280,
                      delay: i * 50,
                    }}
                    style={{
                      borderWidth: 1,
                      borderColor: "#E5E7EB",
                      borderRadius: 16,
                      overflow: "hidden",
                      backgroundColor: "#FFFFFF",
                    }}
                  >
                    <View style={{ height: 4, backgroundColor: userColor }} />
                    <View style={{ padding: 14 }}>
                      {/* Date + XP */}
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
                              fontSize: 14,
                              color: "#111827",
                            }}
                          >
                            {formatRunDate(run.ended_at)}
                          </Text>
                          <Text
                            style={{
                              fontFamily: "Inter_400Regular",
                              fontSize: 11,
                              color: "#9CA3AF",
                              marginTop: 1,
                            }}
                          >
                            {toISTString(run.ended_at)} IST
                          </Text>
                        </View>
                        <View
                          style={{
                            backgroundColor: hexToRgba(userColor, 0.1),
                            borderRadius: 999,
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 4,
                          }}
                        >
                          <Text style={{ fontSize: 12 }}>⚡</Text>
                          <Text
                            style={{
                              fontFamily: "Inter_700Bold",
                              fontSize: 13,
                              color: userColor,
                            }}
                          >
                            +{run.xp_earned} XP
                          </Text>
                        </View>
                      </View>

                      {/* Stats */}
                      <View
                        style={{
                          flexDirection: "row",
                          gap: 8,
                          marginBottom: total > 0 ? 12 : 0,
                        }}
                      >
                        {[
                          {
                            label: "Distance",
                            value: `${parseFloat(run.distance_miles).toFixed(2)}mi`,
                          },
                          {
                            label: "Time",
                            value: formatDuration(run.duration_seconds),
                          },
                          { label: "Pace", value: pace },
                          { label: "Blocks", value: total },
                        ].map((s) => (
                          <View
                            key={s.label}
                            style={{
                              flex: 1,
                              backgroundColor: "#F9FAFB",
                              borderRadius: 8,
                              padding: 8,
                              alignItems: "center",
                              borderWidth: 1,
                              borderColor: "#F3F4F6",
                            }}
                          >
                            <Text
                              style={{
                                fontFamily: "Inter_700Bold",
                                fontSize: 13,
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
                                marginTop: 1,
                              }}
                            >
                              {s.label}
                            </Text>
                          </View>
                        ))}
                      </View>

                      {/* Block type badges */}
                      {(run.blocks_claimed > 0 ||
                        run.blocks_conquered > 0 ||
                        run.blocks_defended > 0) && (
                        <View
                          style={{
                            flexDirection: "row",
                            flexWrap: "wrap",
                            gap: 5,
                          }}
                        >
                          {run.blocks_claimed > 0 && (
                            <View
                              style={{
                                backgroundColor: hexToRgba(userColor, 0.1),
                                borderRadius: 999,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderWidth: 1,
                                borderColor: hexToRgba(userColor, 0.25),
                              }}
                            >
                              <Text
                                style={{
                                  fontFamily: "Inter_500Medium",
                                  fontSize: 10,
                                  color: userColor,
                                }}
                              >
                                ⚡ {run.blocks_claimed} claimed
                              </Text>
                            </View>
                          )}
                          {run.blocks_conquered > 0 && (
                            <View
                              style={{
                                backgroundColor: "#FEE2E2",
                                borderRadius: 999,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderWidth: 1,
                                borderColor: "#FCA5A5",
                              }}
                            >
                              <Text
                                style={{
                                  fontFamily: "Inter_500Medium",
                                  fontSize: 10,
                                  color: "#DC2626",
                                }}
                              >
                                ⚔️ {run.blocks_conquered} conquered
                              </Text>
                            </View>
                          )}
                          {run.blocks_defended > 0 && (
                            <View
                              style={{
                                backgroundColor: "#F0FDF4",
                                borderRadius: 999,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderWidth: 1,
                                borderColor: "#A7F3D0",
                              }}
                            >
                              <Text
                                style={{
                                  fontFamily: "Inter_500Medium",
                                  fontSize: 10,
                                  color: "#16A34A",
                                }}
                              >
                                🛡️ {run.blocks_defended} defended
                              </Text>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  </MotiView>
                );
              })}
            </View>
          )}

          <TouchableOpacity
            onPress={() => router.replace("/(tabs)/map")}
            style={{
              marginTop: 16,
              borderWidth: 1.5,
              borderColor: userColor,
              borderRadius: 14,
              paddingVertical: 14,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              borderStyle: "dashed",
            }}
          >
            <RotateCcw size={15} color={userColor} />
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 14,
                color: userColor,
              }}
            >
              Start a New Run in Jaipur
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}
