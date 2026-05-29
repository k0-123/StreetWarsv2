/**
 * crew.jsx — Phase 7: Real crew system
 * Create crew, join with invite code, view members, leave crew
 * All backed by /api/crews
 */
import { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { MotiView, AnimatePresence } from "moti";
import { Users, Plus, Search, Copy, ChevronRight } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useAuth } from "../../context/AuthContext";
import { CREW_COLORS } from "../../data/mockData";

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

async function fetchMyCrew(crewId) {
  if (!crewId) return null;
  const res = await fetch(`/api/crews?id=${crewId}`);
  if (!res.ok) return null;
  return res.json();
}

async function fetchCrewRankings() {
  const res = await fetch("/api/crews?city=jaipur");
  if (!res.ok) return [];
  const d = await res.json();
  return d.crews || [];
}

export default function CrewScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user, refreshUser } = useAuth();
  const [tab, setTab] = useState("mycrew");
  const [searchText, setSearchText] = useState("");
  const [copied, setCopied] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [crewName, setCrewName] = useState("");
  const [crewTag, setCrewTag] = useState("");
  const [crewColor, setCrewColor] = useState(CREW_COLORS[0]);

  const crewId = user?.crew_id;
  const userId = user?.id;

  const {
    data: crewData,
    isLoading: crewLoading,
    refetch: refetchCrew,
  } = useQuery({
    queryKey: ["my-crew", crewId],
    queryFn: () => fetchMyCrew(crewId),
    enabled: !!crewId,
    staleTime: 1000 * 60,
  });

  const {
    data: rankings = [],
    isLoading: rankLoading,
    refetch: refetchRank,
    isRefetching,
  } = useQuery({
    queryKey: ["crew-rankings"],
    queryFn: fetchCrewRankings,
    staleTime: 1000 * 60 * 2,
  });

  const crew = crewData?.crew;
  const members = crewData?.members || [];

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/crews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          user_id: userId,
          name: crewName.trim(),
          tag: crewTag.trim().toUpperCase().slice(0, 5),
          color: crewColor,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to create crew");
      return d;
    },
    onSuccess: async () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshUser();
      queryClient.invalidateQueries(["my-crew"]);
      queryClient.invalidateQueries(["crew-rankings"]);
      setShowCreate(false);
      setCrewName("");
      setCrewTag("");
    },
    onError: (e) => Alert.alert("Error", e.message),
  });

  const joinMutation = useMutation({
    mutationFn: async (code) => {
      const res = await fetch("/api/crews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "join",
          user_id: userId,
          invite_code: code,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Invalid code");
      return d;
    },
    onSuccess: async () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshUser();
      queryClient.invalidateQueries(["my-crew"]);
      queryClient.invalidateQueries(["crew-rankings"]);
      setJoinCode("");
    },
    onError: (e) => Alert.alert("Invalid Code", e.message),
  });

  const leaveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/crews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "leave",
          user_id: userId,
          crew_id: crewId,
        }),
      });
      if (!res.ok) throw new Error("Failed to leave");
    },
    onSuccess: async () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      await refreshUser();
      queryClient.invalidateQueries(["my-crew"]);
      queryClient.invalidateQueries(["crew-rankings"]);
    },
    onError: (e) => Alert.alert("Error", e.message),
  });

  const handleLeave = () => {
    Alert.alert("Leave Crew", `Are you sure you want to leave ${crew?.name}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Leave",
        style: "destructive",
        onPress: () => leaveMutation.mutate(),
      },
    ]);
  };

  const handleCopy = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <View
      style={{ flex: 1, backgroundColor: "#FFFFFF", paddingTop: insets.top }}
    >
      {/* Header */}
      <View
        style={{
          paddingHorizontal: 20,
          paddingTop: 20,
          paddingBottom: 4,
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-start",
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
            Crew
          </Text>
          <Text
            style={{
              fontFamily: "Inter_400Regular",
              fontSize: 13,
              color: "#6B7280",
              marginTop: 2,
            }}
          >
            Run together. Dominate Jaipur.
          </Text>
        </View>
        {!crewId && (
          <TouchableOpacity
            onPress={() => setShowCreate((v) => !v)}
            style={{
              backgroundColor: "#111827",
              borderRadius: 10,
              paddingHorizontal: 14,
              paddingVertical: 9,
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
            }}
          >
            <Plus size={13} color="#FFFFFF" />
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 12,
                color: "#FFFFFF",
              }}
            >
              New Crew
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Tab switcher */}
      <View
        style={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12 }}
      >
        <View
          style={{
            flexDirection: "row",
            backgroundColor: "#F3F4F6",
            borderRadius: 10,
            padding: 3,
          }}
        >
          {[
            { key: "mycrew", label: "🐺 My Crew" },
            { key: "rankings", label: "🏆 Rankings" },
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

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetchCrew();
              refetchRank();
            }}
            tintColor="#2563EB"
          />
        }
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + 20,
        }}
      >
        {/* Create Crew form */}
        {showCreate && !crewId && (
          <MotiView
            from={{ opacity: 0, translateY: -10 }}
            animate={{ opacity: 1, translateY: 0 }}
            style={{
              borderWidth: 1,
              borderColor: "#E5E7EB",
              borderRadius: 14,
              padding: 16,
              marginBottom: 16,
              backgroundColor: "#FAFAFA",
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 15,
                color: "#111827",
                marginBottom: 12,
              }}
            >
              Create Your Crew
            </Text>
            <TextInput
              value={crewName}
              onChangeText={setCrewName}
              placeholder="Crew name (e.g. Jaipur Wolves)"
              placeholderTextColor="#9CA3AF"
              style={{
                borderWidth: 1,
                borderColor: "#E5E7EB",
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 11,
                fontFamily: "Inter_400Regular",
                fontSize: 14,
                color: "#111827",
                marginBottom: 10,
                backgroundColor: "#FFFFFF",
              }}
            />
            <TextInput
              value={crewTag}
              onChangeText={(t) => setCrewTag(t.toUpperCase().slice(0, 5))}
              placeholder="Short tag (max 5 chars, e.g. WOLF)"
              placeholderTextColor="#9CA3AF"
              autoCapitalize="characters"
              style={{
                borderWidth: 1,
                borderColor: "#E5E7EB",
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 11,
                fontFamily: "Inter_400Regular",
                fontSize: 14,
                color: "#111827",
                marginBottom: 12,
                backgroundColor: "#FFFFFF",
              }}
            />
            <Text
              style={{
                fontFamily: "Inter_500Medium",
                fontSize: 12,
                color: "#6B7280",
                marginBottom: 8,
              }}
            >
              Crew Color
            </Text>
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}>
              {CREW_COLORS.map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setCrewColor(c);
                  }}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: c,
                    borderWidth: crewColor === c ? 3 : 0,
                    borderColor: "#111827",
                  }}
                />
              ))}
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TouchableOpacity
                onPress={() => setShowCreate(false)}
                style={{
                  flex: 1,
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                  borderRadius: 8,
                  paddingVertical: 11,
                  alignItems: "center",
                }}
              >
                <Text
                  style={{
                    fontFamily: "Inter_500Medium",
                    fontSize: 14,
                    color: "#374151",
                  }}
                >
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  if (crewName.trim().length < 3 || crewTag.trim().length < 2) {
                    Alert.alert("Fill all fields");
                    return;
                  }
                  createMutation.mutate();
                }}
                style={{
                  flex: 2,
                  backgroundColor: "#111827",
                  borderRadius: 8,
                  paddingVertical: 11,
                  alignItems: "center",
                  flexDirection: "row",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                {createMutation.isPending && (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                )}
                <Text
                  style={{
                    fontFamily: "Inter_600SemiBold",
                    fontSize: 14,
                    color: "#FFFFFF",
                  }}
                >
                  Create Crew
                </Text>
              </TouchableOpacity>
            </View>
          </MotiView>
        )}

        {tab === "mycrew" && (
          <MotiView
            key="mycrew"
            from={{ opacity: 0, translateY: 10 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: "timing", duration: 250 }}
          >
            {!crewId ? (
              <NoCrew
                onJoin={(code) => joinMutation.mutate(code)}
                joinCode={joinCode}
                setJoinCode={setJoinCode}
                joining={joinMutation.isPending}
              />
            ) : crewLoading ? (
              <View style={{ padding: 40, alignItems: "center" }}>
                <ActivityIndicator color="#2563EB" />
              </View>
            ) : crew ? (
              <>
                {/* Crew card */}
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: hexToRgba(crew.color, 0.3),
                    borderRadius: 16,
                    overflow: "hidden",
                    marginBottom: 16,
                  }}
                >
                  <View
                    style={{
                      backgroundColor: hexToRgba(crew.color, 0.08),
                      padding: 16,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      borderBottomWidth: 1,
                      borderBottomColor: hexToRgba(crew.color, 0.15),
                    }}
                  >
                    <View
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 14,
                        backgroundColor: crew.color,
                        justifyContent: "center",
                        alignItems: "center",
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: "Inter_700Bold",
                          fontSize: 14,
                          color: "#FFFFFF",
                        }}
                      >
                        {crew.tag}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontFamily: "Inter_700Bold",
                          fontSize: 17,
                          color: "#111827",
                        }}
                      >
                        {crew.name}
                      </Text>
                      <Text
                        style={{
                          fontFamily: "Inter_400Regular",
                          fontSize: 12,
                          color: "#6B7280",
                        }}
                      >
                        {members.length} members · Jaipur
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={handleLeave}
                      style={{
                        backgroundColor: "#FEE2E2",
                        borderRadius: 8,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: "Inter_600SemiBold",
                          fontSize: 11,
                          color: "#DC2626",
                        }}
                      >
                        Leave
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <View
                    style={{
                      flexDirection: "row",
                      borderBottomWidth: 1,
                      borderBottomColor: "#F3F4F6",
                    }}
                  >
                    {[
                      { label: "Total Blocks", value: crew.total_blocks },
                      { label: "This Week", value: `+${crew.weekly_blocks}` },
                      { label: "Members", value: members.length },
                    ].map((s, i) => (
                      <View
                        key={s.label}
                        style={{
                          flex: 1,
                          padding: 14,
                          alignItems: "center",
                          borderRightWidth: i < 2 ? 1 : 0,
                          borderRightColor: "#F3F4F6",
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: "Inter_700Bold",
                            fontSize: 18,
                            color: "#111827",
                          }}
                        >
                          {s.value}
                        </Text>
                        <Text
                          style={{
                            fontFamily: "Inter_400Regular",
                            fontSize: 10,
                            color: "#9CA3AF",
                            marginTop: 1,
                          }}
                        >
                          {s.label}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <TouchableOpacity
                    onPress={handleCopy}
                    style={{
                      padding: 14,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontFamily: "Inter_500Medium",
                          fontSize: 11,
                          color: "#9CA3AF",
                          marginBottom: 2,
                        }}
                      >
                        INVITE CODE
                      </Text>
                      <Text
                        style={{
                          fontFamily: "Inter_700Bold",
                          fontSize: 18,
                          color: "#111827",
                          letterSpacing: 2,
                        }}
                      >
                        {crew.invite_code}
                      </Text>
                    </View>
                    <View
                      style={{
                        backgroundColor: copied ? "#D1FAE5" : "#F3F4F6",
                        borderRadius: 8,
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 5,
                        borderWidth: 1,
                        borderColor: copied ? "#A7F3D0" : "#E5E7EB",
                      }}
                    >
                      <Copy size={12} color={copied ? "#16A34A" : "#374151"} />
                      <Text
                        style={{
                          fontFamily: "Inter_500Medium",
                          fontSize: 12,
                          color: copied ? "#16A34A" : "#374151",
                        }}
                      >
                        {copied ? "Copied!" : "Copy"}
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>

                {/* Members */}
                <Text
                  style={{
                    fontFamily: "Inter_600SemiBold",
                    fontSize: 15,
                    color: "#111827",
                    marginBottom: 10,
                  }}
                >
                  Members
                </Text>
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: "#E5E7EB",
                    borderRadius: 14,
                    overflow: "hidden",
                  }}
                >
                  {members.map((m, i) => {
                    const isLeader = crew.leader_id === m.id;
                    const isMe = m.id === userId;
                    return (
                      <View
                        key={m.id}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          padding: 12,
                          borderBottomWidth: i < members.length - 1 ? 1 : 0,
                          borderBottomColor: "#F3F4F6",
                          backgroundColor: isMe ? "#F8FBFF" : "#FFFFFF",
                        }}
                      >
                        <View
                          style={{
                            width: 24,
                            alignItems: "center",
                            marginRight: 10,
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: "Inter_600SemiBold",
                              fontSize: 13,
                              color: "#9CA3AF",
                            }}
                          >
                            {i + 1}
                          </Text>
                        </View>
                        <View
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 18,
                            backgroundColor: m.territory_color || "#2563EB",
                            justifyContent: "center",
                            alignItems: "center",
                            marginRight: 10,
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: "Inter_700Bold",
                              fontSize: 14,
                              color: "#FFFFFF",
                            }}
                          >
                            {(m.display_name ||
                              m.username ||
                              "R")[0].toUpperCase()}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <Text
                              style={{
                                fontFamily: "Inter_600SemiBold",
                                fontSize: 14,
                                color: "#111827",
                              }}
                            >
                              {isMe ? "You" : m.display_name || m.username}
                            </Text>
                            {isLeader && (
                              <View
                                style={{
                                  backgroundColor: "#FEF9C3",
                                  borderRadius: 999,
                                  paddingHorizontal: 6,
                                  paddingVertical: 2,
                                }}
                              >
                                <Text
                                  style={{
                                    fontFamily: "Inter_500Medium",
                                    fontSize: 10,
                                    color: "#854D0E",
                                  }}
                                >
                                  Leader
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text
                            style={{
                              fontFamily: "Inter_400Regular",
                              fontSize: 11,
                              color: "#9CA3AF",
                            }}
                          >
                            @{m.username}
                          </Text>
                        </View>
                        <Text
                          style={{
                            fontFamily: "Inter_700Bold",
                            fontSize: 15,
                            color: "#111827",
                          }}
                        >
                          {m.total_blocks}
                        </Text>
                        <Text
                          style={{
                            fontFamily: "Inter_400Regular",
                            fontSize: 10,
                            color: "#9CA3AF",
                            marginLeft: 2,
                          }}
                        >
                          blks
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </>
            ) : null}
          </MotiView>
        )}

        {tab === "rankings" && (
          <MotiView
            key="rankings"
            from={{ opacity: 0, translateY: 10 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: "timing", duration: 250 }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                borderWidth: 1,
                borderColor: "#E5E7EB",
                borderRadius: 10,
                paddingHorizontal: 12,
                gap: 8,
                marginBottom: 14,
                backgroundColor: "#F9FAFB",
              }}
            >
              <Search size={14} color="#9CA3AF" />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Search crews in Jaipur..."
                placeholderTextColor="#9CA3AF"
                style={{
                  flex: 1,
                  paddingVertical: 11,
                  fontFamily: "Inter_400Regular",
                  fontSize: 14,
                  color: "#111827",
                }}
              />
            </View>

            {rankLoading ? (
              <View style={{ padding: 32, alignItems: "center" }}>
                <ActivityIndicator color="#2563EB" />
                <Text
                  style={{
                    fontFamily: "Inter_400Regular",
                    fontSize: 13,
                    color: "#9CA3AF",
                    marginTop: 10,
                  }}
                >
                  Loading Jaipur crews...
                </Text>
              </View>
            ) : (
              <>
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: "#E5E7EB",
                    borderRadius: 14,
                    overflow: "hidden",
                    marginBottom: 14,
                  }}
                >
                  {rankings.length === 0 && (
                    <View style={{ padding: 32, alignItems: "center" }}>
                      <Text style={{ fontSize: 32, marginBottom: 10 }}>👥</Text>
                      <Text
                        style={{
                          fontFamily: "Inter_600SemiBold",
                          fontSize: 15,
                          color: "#111827",
                          marginBottom: 4,
                        }}
                      >
                        No crews yet
                      </Text>
                      <Text
                        style={{
                          fontFamily: "Inter_400Regular",
                          fontSize: 13,
                          color: "#9CA3AF",
                          textAlign: "center",
                        }}
                      >
                        Create the first crew in Jaipur and dominate the
                        leaderboard!
                      </Text>
                    </View>
                  )}
                  {rankings
                    .filter((c) =>
                      c.name.toLowerCase().includes(searchText.toLowerCase()),
                    )
                    .map((crew, i, arr) => {
                      const rankEmoji =
                        i === 0
                          ? "🥇"
                          : i === 1
                            ? "🥈"
                            : i === 2
                              ? "🥉"
                              : `#${i + 1}`;
                      const isMyCrew = crew.id === crewId;
                      return (
                        <View
                          key={crew.id}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            padding: 14,
                            borderBottomWidth: i < arr.length - 1 ? 1 : 0,
                            borderBottomColor: "#F3F4F6",
                            backgroundColor: isMyCrew
                              ? hexToRgba(crew.color, 0.04)
                              : "#FFFFFF",
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: "Inter_600SemiBold",
                              fontSize: 14,
                              color: "#9CA3AF",
                              width: 28,
                            }}
                          >
                            {rankEmoji}
                          </Text>
                          <View
                            style={{
                              width: 40,
                              height: 40,
                              borderRadius: 10,
                              backgroundColor: crew.color,
                              justifyContent: "center",
                              alignItems: "center",
                              marginRight: 10,
                            }}
                          >
                            <Text
                              style={{
                                fontFamily: "Inter_700Bold",
                                fontSize: 12,
                                color: "#FFFFFF",
                              }}
                            >
                              {crew.tag}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <View
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 5,
                              }}
                            >
                              <Text
                                style={{
                                  fontFamily: "Inter_600SemiBold",
                                  fontSize: 14,
                                  color: "#111827",
                                }}
                              >
                                {crew.name}
                              </Text>
                              {isMyCrew && (
                                <View
                                  style={{
                                    backgroundColor: "#EFF6FF",
                                    borderRadius: 999,
                                    paddingHorizontal: 5,
                                    paddingVertical: 1,
                                  }}
                                >
                                  <Text
                                    style={{
                                      fontFamily: "Inter_600SemiBold",
                                      fontSize: 9,
                                      color: "#2563EB",
                                    }}
                                  >
                                    YOU
                                  </Text>
                                </View>
                              )}
                            </View>
                            <Text
                              style={{
                                fontFamily: "Inter_400Regular",
                                fontSize: 11,
                                color: "#9CA3AF",
                              }}
                            >
                              {crew.member_count || 0} members · +
                              {crew.weekly_blocks} blks this week
                            </Text>
                          </View>
                          <View style={{ alignItems: "flex-end" }}>
                            <Text
                              style={{
                                fontFamily: "Inter_700Bold",
                                fontSize: 15,
                                color: "#111827",
                              }}
                            >
                              {crew.total_blocks}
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
                          </View>
                        </View>
                      );
                    })}
                </View>

                {/* Join with code */}
                {!crewId && (
                  <View
                    style={{
                      borderWidth: 1,
                      borderColor: "#E5E7EB",
                      borderRadius: 14,
                      padding: 16,
                      backgroundColor: "#FAFAFA",
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: "Inter_600SemiBold",
                        fontSize: 14,
                        color: "#111827",
                        marginBottom: 8,
                      }}
                    >
                      Join with invite code
                    </Text>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      <View
                        style={{
                          flex: 1,
                          borderWidth: 1,
                          borderColor: "#E5E7EB",
                          borderRadius: 8,
                          backgroundColor: "#FFFFFF",
                        }}
                      >
                        <TextInput
                          value={joinCode}
                          onChangeText={(t) => setJoinCode(t.toUpperCase())}
                          placeholder="e.g. WOLF-7X2K"
                          placeholderTextColor="#9CA3AF"
                          autoCapitalize="characters"
                          style={{
                            paddingHorizontal: 12,
                            paddingVertical: 10,
                            fontFamily: "Inter_400Regular",
                            fontSize: 14,
                            color: "#111827",
                            letterSpacing: 1,
                          }}
                        />
                      </View>
                      <TouchableOpacity
                        onPress={() =>
                          joinCode.length >= 4
                            ? joinMutation.mutate(joinCode)
                            : Alert.alert("Enter a valid code")
                        }
                        style={{
                          backgroundColor: joinMutation.isPending
                            ? "#9CA3AF"
                            : "#111827",
                          borderRadius: 8,
                          paddingHorizontal: 16,
                          justifyContent: "center",
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: "Inter_600SemiBold",
                            fontSize: 13,
                            color: "#FFFFFF",
                          }}
                        >
                          Join
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </>
            )}
          </MotiView>
        )}
      </ScrollView>
    </View>
  );
}

function NoCrew({ onJoin, joinCode, setJoinCode, joining }) {
  return (
    <View>
      <View
        style={{
          borderWidth: 1,
          borderColor: "#E5E7EB",
          borderRadius: 16,
          padding: 24,
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 20,
            backgroundColor: "#F3F4F6",
            justifyContent: "center",
            alignItems: "center",
            marginBottom: 14,
          }}
        >
          <Text style={{ fontSize: 32 }}>👥</Text>
        </View>
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize: 18,
            color: "#111827",
            marginBottom: 6,
          }}
        >
          No Crew Yet
        </Text>
        <Text
          style={{
            fontFamily: "Inter_400Regular",
            fontSize: 14,
            color: "#6B7280",
            textAlign: "center",
            lineHeight: 20,
            marginBottom: 20,
          }}
        >
          Join a crew to conquer Jaipur together.{"\n"}Crew blocks count toward
          a combined territory.
        </Text>
        <View
          style={{
            width: "100%",
            borderWidth: 1,
            borderColor: "#E5E7EB",
            borderRadius: 10,
            padding: 14,
            backgroundColor: "#F9FAFB",
          }}
        >
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 13,
              color: "#111827",
              marginBottom: 8,
            }}
          >
            Join with invite code
          </Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View
              style={{
                flex: 1,
                borderWidth: 1,
                borderColor: "#E5E7EB",
                borderRadius: 8,
                backgroundColor: "#FFFFFF",
              }}
            >
              <TextInput
                value={joinCode}
                onChangeText={(t) => setJoinCode(t.toUpperCase())}
                placeholder="e.g. WOLF-7X2K"
                placeholderTextColor="#9CA3AF"
                autoCapitalize="characters"
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  fontFamily: "Inter_400Regular",
                  fontSize: 14,
                  color: "#111827",
                  letterSpacing: 1,
                }}
              />
            </View>
            <TouchableOpacity
              onPress={() => (joinCode.length >= 4 ? onJoin(joinCode) : null)}
              style={{
                backgroundColor: joining ? "#9CA3AF" : "#111827",
                borderRadius: 8,
                paddingHorizontal: 16,
                justifyContent: "center",
                flexDirection: "row",
                gap: 4,
              }}
            >
              {joining && <ActivityIndicator color="#FFFFFF" size="small" />}
              <Text
                style={{
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 13,
                  color: "#FFFFFF",
                }}
              >
                Join
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}
