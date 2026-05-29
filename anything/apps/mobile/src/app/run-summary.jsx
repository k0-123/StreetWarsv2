import { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Animated,
  Share,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { MotiView } from "moti";
import * as Haptics from "expo-haptics";
import { Share2, RotateCcw, Map } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatTime(secs) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60)
    .toString()
    .padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

function formatPace(secs, miles) {
  if (!miles || miles <= 0) return "--";
  const paceMin = secs / 60 / miles;
  const paceM = Math.floor(paceMin);
  const paceS = Math.round((paceMin - paceM) * 60)
    .toString()
    .padStart(2, "0");
  return `${paceM}:${paceS}`;
}

const XP_PER_BLOCK = 30;
const XP_PER_MILE = 20;

const MILESTONE_MESSAGES = [
  {
    min: 1,
    msg: "🏃 First steps taken!",
    sub: "Every empire starts somewhere.",
  },
  {
    min: 3,
    msg: "⚡ On a roll!",
    sub: "The streets are starting to notice you.",
  },
  { min: 7, msg: "🔥 City Threat!", sub: "Rivals should be worried." },
  {
    min: 12,
    msg: "👑 Dominant Run!",
    sub: "You absolutely owned these streets.",
  },
  { min: 0, msg: "✅ Run Complete", sub: "Every block counts. Keep grinding." },
];

export default function RunSummaryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams();
  const { user } = useAuth();

  const distanceMiles = parseFloat(params.distance || "0");
  const durationSecs = parseInt(params.duration || "0", 10);
  const blocksClaimed = parseInt(params.blocks || "0", 10);

  const xpEarned = Math.round(
    blocksClaimed * XP_PER_BLOCK + distanceMiles * XP_PER_MILE,
  );

  const userColor = user?.territory_color || "#2563EB";
  const userName = user?.display_name?.split(" ")[0] || "Runner";

  // Run is already processed in background by map.jsx via /api/process-run
  const [processed] = useState(true);

  const xpAnim = useRef(new Animated.Value(0)).current;

  const milestone =
    MILESTONE_MESSAGES.find((m) => blocksClaimed >= m.min && m.min > 0) ||
    MILESTONE_MESSAGES[MILESTONE_MESSAGES.length - 1];

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Animated.timing(xpAnim, {
      toValue: xpEarned,
      duration: 1200,
      delay: 500,
      useNativeDriver: false,
    }).start();
  }, []);

  const handleShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await Share.share({
        message: `🏙️ Just claimed ${blocksClaimed} blocks in Jaipur & ran ${distanceMiles.toFixed(2)} miles on StreetWars! My empire grows. ⚔️ #StreetWarsJaipur`,
      });
    } catch (e) {
      console.error(e);
    }
  };

  const STATS = [
    { label: "Distance", value: `${distanceMiles.toFixed(2)} mi`, icon: "📍" },
    { label: "Duration", value: formatTime(durationSecs), icon: "⏱️" },
    {
      label: "Pace",
      value: `${formatPace(durationSecs, distanceMiles)}/mi`,
      icon: "💨",
    },
    { label: "Blocks", value: String(blocksClaimed), icon: "🏙️" },
    { label: "XP Earned", value: `+${xpEarned}`, icon: "⚡" },
    {
      label: "Calories",
      value: `~${Math.round(distanceMiles * 80)} kcal`,
      icon: "🔥",
    },
  ];

  return (
    <View
      style={{ flex: 1, backgroundColor: "#FFFFFF", paddingTop: insets.top }}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      >
        {/* Hero block */}
        <View
          style={{
            backgroundColor: userColor,
            paddingTop: 24,
            paddingBottom: 40,
            paddingHorizontal: 24,
            alignItems: "center",
          }}
        >
          {[...Array(8)].map((_, i) => (
            <MotiView
              key={i}
              from={{ opacity: 1, scale: 0, translateY: 0, translateX: 0 }}
              animate={{
                opacity: 0,
                scale: 1.4,
                translateY: -60 - i * 12,
                translateX: (i % 2 === 0 ? 1 : -1) * (20 + i * 8),
              }}
              transition={{
                type: "timing",
                duration: 900,
                delay: 100 + i * 60,
              }}
              style={{
                position: "absolute",
                top: 40,
                left: "50%",
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: [
                  "#FFFFFF",
                  "#FDE047",
                  "#F9FAFB",
                  "#FCA5A5",
                  "#A5F3FC",
                ][i % 5],
              }}
            />
          ))}
          <MotiView
            from={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", damping: 13, delay: 100 }}
            style={{
              width: 90,
              height: 90,
              borderRadius: 45,
              backgroundColor: "rgba(255,255,255,0.2)",
              justifyContent: "center",
              alignItems: "center",
              marginBottom: 16,
              borderWidth: 3,
              borderColor: "rgba(255,255,255,0.4)",
            }}
          >
            <Text style={{ fontSize: 42 }}>🏁</Text>
          </MotiView>
          <Text
            style={{
              fontFamily: "Inter_700Bold",
              fontSize: 28,
              color: "#FFFFFF",
              letterSpacing: -0.5,
              marginBottom: 4,
              textAlign: "center",
            }}
          >
            {milestone.msg}
          </Text>
          <Text
            style={{
              fontFamily: "Inter_400Regular",
              fontSize: 14,
              color: "rgba(255,255,255,0.8)",
              textAlign: "center",
            }}
          >
            {milestone.sub}
          </Text>
        </View>

        {/* XP Banner */}
        <MotiView
          from={{ translateY: 20, opacity: 0 }}
          animate={{ translateY: 0, opacity: 1 }}
          transition={{ type: "spring", damping: 18, delay: 300 }}
          style={{
            marginHorizontal: 20,
            marginTop: -24,
            backgroundColor: "#111827",
            borderRadius: 16,
            padding: 20,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View>
            <Text
              style={{
                fontFamily: "Inter_400Regular",
                fontSize: 12,
                color: "rgba(255,255,255,0.6)",
                marginBottom: 2,
              }}
            >
              XP EARNED THIS RUN
            </Text>
            <Animated.Text
              style={{
                fontFamily: "Inter_700Bold",
                fontSize: 32,
                color: "#FFFFFF",
              }}
            >
              +{xpEarned}
            </Animated.Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text
              style={{
                fontFamily: "Inter_400Regular",
                fontSize: 12,
                color: "rgba(255,255,255,0.6)",
                marginBottom: 4,
              }}
            >
              Jaipur Blocks
            </Text>
            <Text
              style={{
                fontFamily: "Inter_700Bold",
                fontSize: 24,
                color: userColor,
              }}
            >
              {blocksClaimed}
            </Text>
          </View>
        </MotiView>

        {/* Stats grid */}
        <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 15,
              color: "#111827",
              marginBottom: 12,
            }}
          >
            Run Stats
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {STATS.map((s, i) => (
              <MotiView
                key={s.label}
                from={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  type: "timing",
                  duration: 300,
                  delay: 400 + i * 70,
                }}
                style={{
                  width: "47%",
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                  borderRadius: 14,
                  padding: 14,
                  backgroundColor: "#FAFAFA",
                }}
              >
                <Text style={{ fontSize: 20, marginBottom: 6 }}>{s.icon}</Text>
                <Text
                  style={{
                    fontFamily: "Inter_700Bold",
                    fontSize: 20,
                    color: "#111827",
                    marginBottom: 2,
                  }}
                >
                  {s.value}
                </Text>
                <Text
                  style={{
                    fontFamily: "Inter_400Regular",
                    fontSize: 11,
                    color: "#9CA3AF",
                  }}
                >
                  {s.label}
                </Text>
              </MotiView>
            ))}
          </View>
        </View>

        {/* XP breakdown */}
        <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
          <Text
            style={{
              fontFamily: "Inter_600SemiBold",
              fontSize: 15,
              color: "#111827",
              marginBottom: 12,
            }}
          >
            XP Breakdown
          </Text>
          <View
            style={{
              borderWidth: 1,
              borderColor: "#E5E7EB",
              borderRadius: 14,
              overflow: "hidden",
            }}
          >
            {[
              {
                label: `${blocksClaimed} blocks × ${XP_PER_BLOCK} XP`,
                value: blocksClaimed * XP_PER_BLOCK,
              },
              {
                label: `${distanceMiles.toFixed(2)} miles × ${XP_PER_MILE} XP`,
                value: Math.round(distanceMiles * XP_PER_MILE),
              },
            ].map((row, i) => (
              <View
                key={i}
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingHorizontal: 16,
                  paddingVertical: 13,
                  borderBottomWidth: i === 0 ? 1 : 0,
                  borderBottomColor: "#F3F4F6",
                }}
              >
                <Text
                  style={{
                    fontFamily: "Inter_400Regular",
                    fontSize: 13,
                    color: "#374151",
                  }}
                >
                  {row.label}
                </Text>
                <Text
                  style={{
                    fontFamily: "Inter_600SemiBold",
                    fontSize: 14,
                    color: "#111827",
                  }}
                >
                  +{row.value} XP
                </Text>
              </View>
            ))}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingHorizontal: 16,
                paddingVertical: 14,
                backgroundColor: "#F9FAFB",
                borderTopWidth: 1,
                borderTopColor: "#E5E7EB",
              }}
            >
              <Text
                style={{
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 14,
                  color: "#111827",
                }}
              >
                Total
              </Text>
              <Text
                style={{
                  fontFamily: "Inter_700Bold",
                  fontSize: 16,
                  color: userColor,
                }}
              >
                +{xpEarned} XP
              </Text>
            </View>
          </View>
        </View>

        {/* Processed note */}
        <View style={{ paddingHorizontal: 20, paddingTop: 14 }}>
          <View
            style={{
              backgroundColor: "#F0FDF4",
              borderRadius: 10,
              paddingHorizontal: 14,
              paddingVertical: 10,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              borderWidth: 1,
              borderColor: "#D1FAE5",
            }}
          >
            <Text style={{ fontSize: 14 }}>✅</Text>
            <Text
              style={{
                fontFamily: "Inter_500Medium",
                fontSize: 12,
                color: "#166534",
              }}
            >
              Blocks claimed on Jaipur map · Run saved to history
            </Text>
          </View>
        </View>

        {/* Action buttons */}
        <View style={{ paddingHorizontal: 20, paddingTop: 20, gap: 10 }}>
          <TouchableOpacity
            onPress={handleShare}
            style={{
              backgroundColor: "#111827",
              borderRadius: 14,
              paddingVertical: 16,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Share2 size={16} color="#FFFFFF" />
            <Text
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 15,
                color: "#FFFFFF",
              }}
            >
              Share Your Run
            </Text>
          </TouchableOpacity>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <TouchableOpacity
              onPress={() => router.replace("/(tabs)/map")}
              style={{
                flex: 1,
                backgroundColor: userColor,
                borderRadius: 14,
                paddingVertical: 15,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              <RotateCcw size={14} color="#FFFFFF" />
              <Text
                style={{
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 14,
                  color: "#FFFFFF",
                }}
              >
                Run Again
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.replace("/(tabs)/profile")}
              style={{
                flex: 1,
                backgroundColor: "#F3F4F6",
                borderRadius: 14,
                paddingVertical: 15,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                borderWidth: 1,
                borderColor: "#E5E7EB",
              }}
            >
              <Map size={14} color="#374151" />
              <Text
                style={{
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 14,
                  color: "#374151",
                }}
              >
                My Profile
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
