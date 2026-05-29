/**
 * Onboarding — Phase 1 Real Auth
 * Step 0: Welcome
 * Step 1: Display name + username (unique check against DB)
 * Step 2: Pick territory color
 * Step 3: Location permission + create account
 */
import { useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { MotiView, AnimatePresence } from "moti";
import { useAuth } from "../context/AuthContext";
import { useLocation } from "../hooks/useLocation";
import { TERRITORY_COLORS } from "../data/mockData";
import { detectCity } from "../utils/hexUtils";
import * as ExpoLocation from "expo-location";

const { width } = Dimensions.get("window");

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signUp } = useAuth();
  const { requestForeground } = useLocation();

  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [selectedColor, setSelectedColor] = useState(TERRITORY_COLORS[0]);
  const [usernameStatus, setUsernameStatus] = useState(null); // null | 'checking' | 'ok' | 'taken'
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [detectedCity, setDetectedCity] = useState(""); // e.g. "Jaipur"
  const checkTimer = useRef(null);

  const handleUsernameChange = (text) => {
    const clean = text
      .replace(/[^a-z0-9_]/gi, "")
      .toLowerCase()
      .slice(0, 20);
    setUsername(clean);
    setUsernameStatus(null);
    if (clean.length < 3) return;
    clearTimeout(checkTimer.current);
    setUsernameStatus("checking");
    checkTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/users?username=${encodeURIComponent(clean)}`,
        );
        const data = await res.json();
        setUsernameStatus(data.available ? "ok" : "taken");
      } catch {
        setUsernameStatus(null);
      }
    }, 600);
  };

  const goNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setStep((s) => s + 1);
  };
  const goBack = () => {
    if (step > 0) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setStep((s) => s - 1);
    }
  };

  const handleFinish = async () => {
    setSubmitting(true);
    setError("");
    try {
      await requestForeground();

      // ── City detection ────────────────────────────────────────────────────
      let citySlug = "unknown";
      try {
        const loc = await ExpoLocation.getCurrentPositionAsync({
          accuracy: ExpoLocation.Accuracy.Balanced,
          timeout: 8000,
        });
        console.log("[Onboarding] Got GPS, detecting city...");
        citySlug = await detectCity(loc.coords.latitude, loc.coords.longitude);
        const displayLabel = citySlug
          .replace(/_/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());
        setDetectedCity(displayLabel);
        console.log("[Onboarding] City detected:", citySlug);
      } catch (locErr) {
        console.warn("[Onboarding] City detection failed:", locErr.message);
        setDetectedCity("Unknown");
      }

      // ── Create account ───────────────────────────────────────────────────
      const result = await signUp({
        username,
        display_name: displayName.trim(),
        territory_color: selectedColor.hex,
        color_name: selectedColor.name,
        city: citySlug,
      });

      if (result.error) {
        console.log(
          "[Onboarding] signUp error:",
          result.error,
          "status:",
          result.status,
        );
        if (result.status === 409) {
          setError("Username taken, try another one");
          setStep(1);
        } else {
          setError("Something went wrong. Please try again.");
        }
        setSubmitting(false);
        return;
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      console.log("[Onboarding] Account created:", result.user?.username);
      router.replace("/(tabs)/map");
    } catch (e) {
      console.error("[Onboarding] handleFinish error:", e);
      setError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  };

  const canStep1 =
    displayName.trim().length >= 2 &&
    username.length >= 3 &&
    usernameStatus === "ok";

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#FFFFFF" }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View
        style={{
          flex: 1,
          paddingTop: insets.top,
          paddingBottom: insets.bottom + 16,
        }}
      >
        {step > 0 && (
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              paddingTop: 20,
              gap: 6,
            }}
          >
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={{
                  width: i === step ? 20 : 6,
                  height: 6,
                  borderRadius: 999,
                  backgroundColor: i <= step ? selectedColor.hex : "#E5E7EB",
                }}
              />
            ))}
          </View>
        )}
        {step > 0 && (
          <TouchableOpacity
            onPress={goBack}
            style={{
              position: "absolute",
              top: insets.top + 16,
              left: 20,
              zIndex: 10,
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_500Medium",
                fontSize: 14,
                color: "#6B7280",
              }}
            >
              ← Back
            </Text>
          </TouchableOpacity>
        )}

        <AnimatePresence exitBeforeEnter>
          {step === 0 && (
            <MotiView
              key="s0"
              from={{ opacity: 0, translateY: 20 }}
              animate={{ opacity: 1, translateY: 0 }}
              exit={{ opacity: 0, translateY: -20 }}
              transition={{ type: "timing", duration: 300 }}
              style={{ flex: 1, paddingHorizontal: 24 }}
            >
              <WelcomeStep onNext={goNext} />
            </MotiView>
          )}
          {step === 1 && (
            <MotiView
              key="s1"
              from={{ opacity: 0, translateX: 40 }}
              animate={{ opacity: 1, translateX: 0 }}
              exit={{ opacity: 0, translateX: -40 }}
              transition={{ type: "timing", duration: 300 }}
              style={{ flex: 1, paddingHorizontal: 24 }}
            >
              <IdentityStep
                displayName={displayName}
                setDisplayName={setDisplayName}
                username={username}
                onUsernameChange={handleUsernameChange}
                usernameStatus={usernameStatus}
                canContinue={canStep1}
                onNext={goNext}
              />
            </MotiView>
          )}
          {step === 2 && (
            <MotiView
              key="s2"
              from={{ opacity: 0, translateX: 40 }}
              animate={{ opacity: 1, translateX: 0 }}
              exit={{ opacity: 0, translateX: -40 }}
              transition={{ type: "timing", duration: 300 }}
              style={{ flex: 1, paddingHorizontal: 24 }}
            >
              <ColorStep
                selectedColor={selectedColor}
                setSelectedColor={setSelectedColor}
                onNext={goNext}
              />
            </MotiView>
          )}
          {step === 3 && (
            <MotiView
              key="s3"
              from={{ opacity: 0, translateX: 40 }}
              animate={{ opacity: 1, translateX: 0 }}
              exit={{ opacity: 0, translateX: -40 }}
              transition={{ type: "timing", duration: 300 }}
              style={{ flex: 1, paddingHorizontal: 24 }}
            >
              <ReadyStep
                displayName={displayName.trim() || "Runner"}
                selectedColor={selectedColor}
                error={error}
                submitting={submitting}
                detectedCity={detectedCity}
                onFinish={handleFinish}
              />
            </MotiView>
          )}
        </AnimatePresence>
      </View>
    </KeyboardAvoidingView>
  );
}

// ─── Step Components ────────────────────────────────────────────────────────

function WelcomeStep({ onNext }) {
  return (
    <View style={{ flex: 1, justifyContent: "center" }}>
      <View style={{ alignSelf: "center", marginBottom: 36 }}>
        <View style={{ width: 160, height: 160, position: "relative" }}>
          {[
            { top: 0, left: 0, color: "#DC2626", w: 68, h: 44 },
            { top: 0, left: 76, color: "#2563EB", w: 84, h: 44 },
            { top: 52, left: 0, color: "#16A34A", w: 44, h: 44 },
            { top: 52, left: 52, color: "#2563EB", w: 56, h: 44 },
            { top: 52, left: 116, color: "#EA580C", w: 44, h: 44 },
            { top: 104, left: 0, color: "#9333EA", w: 60, h: 44 },
            { top: 104, left: 68, color: "#DC2626", w: 92, h: 44 },
          ].map((block, i) => (
            <MotiView
              key={i}
              from={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 0.25, scale: 1 }}
              transition={{ type: "timing", duration: 400, delay: i * 80 }}
              style={{
                position: "absolute",
                top: block.top,
                left: block.left,
                width: block.w,
                height: block.h,
                backgroundColor: block.color,
                borderRadius: 6,
              }}
            />
          ))}
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                backgroundColor: "#FFFFFF",
                borderWidth: 1,
                borderColor: "#E5E7EB",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Text style={{ fontSize: 32 }}>⚔️</Text>
            </View>
          </View>
        </View>
      </View>

      <View
        style={{
          alignSelf: "center",
          marginBottom: 14,
          backgroundColor: "#FEF9C3",
          borderRadius: 999,
          paddingHorizontal: 14,
          paddingVertical: 5,
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
        }}
      >
        <Text
          style={{
            fontSize: 11,
            fontFamily: "Inter_500Medium",
            color: "#854D0E",
          }}
        >
          📍 Jaipur, India — V1 Launch City
        </Text>
      </View>

      <Text
        style={{
          fontFamily: "Inter_600SemiBold",
          fontSize: 32,
          color: "#111827",
          textAlign: "center",
          letterSpacing: -0.5,
          marginBottom: 12,
        }}
      >
        Run Jaipur.{"\n"}Own the streets.
      </Text>
      <Text
        style={{
          fontFamily: "Inter_400Regular",
          fontSize: 15,
          color: "#6B7280",
          textAlign: "center",
          lineHeight: 22,
          marginBottom: 32,
        }}
      >
        Claim real city blocks by running through them.{"\n"}
        Hawa Mahal, Amber Fort — all up for grabs.
      </Text>

      <View
        style={{
          flexDirection: "row",
          justifyContent: "center",
          gap: 8,
          marginBottom: 44,
          flexWrap: "wrap",
        }}
      >
        {[
          "🏃 Claim Blocks",
          "⚔️ Beat Rivals",
          "🏆 Own Jaipur",
          "👥 Join Crews",
        ].map((f) => (
          <View
            key={f}
            style={{
              backgroundColor: "#FFFFFF",
              borderWidth: 1,
              borderColor: "#E5E7EB",
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 6,
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_500Medium",
                fontSize: 12,
                color: "#374151",
              }}
            >
              {f}
            </Text>
          </View>
        ))}
      </View>

      <TouchableOpacity
        onPress={onNext}
        style={{
          backgroundColor: "#111827",
          borderRadius: 14,
          paddingVertical: 17,
          alignItems: "center",
        }}
      >
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize: 16,
            color: "#FFFFFF",
          }}
        >
          Claim Your Territory →
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function IdentityStep({
  displayName,
  setDisplayName,
  username,
  onUsernameChange,
  usernameStatus,
  canContinue,
  onNext,
}) {
  const statusColor =
    usernameStatus === "ok"
      ? "#16A34A"
      : usernameStatus === "taken"
        ? "#DC2626"
        : "#9CA3AF";
  const statusText =
    usernameStatus === "ok"
      ? "✓ Username available"
      : usernameStatus === "taken"
        ? "✗ Already taken"
        : usernameStatus === "checking"
          ? "Checking..."
          : "";

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 60 }}>
      <Text
        style={{
          fontFamily: "Inter_600SemiBold",
          fontSize: 28,
          color: "#111827",
          letterSpacing: -0.5,
          marginBottom: 6,
        }}
      >
        Who are you?
      </Text>
      <Text
        style={{
          fontFamily: "Inter_400Regular",
          fontSize: 15,
          color: "#6B7280",
          marginBottom: 32,
        }}
      >
        Your Jaipur empire needs an identity.
      </Text>

      <Text
        style={{
          fontFamily: "Inter_500Medium",
          fontSize: 11,
          color: "#6B7280",
          marginBottom: 6,
        }}
      >
        DISPLAY NAME
      </Text>
      <TextInput
        value={displayName}
        onChangeText={setDisplayName}
        placeholder="e.g. Arjun Sharma"
        placeholderTextColor="#9CA3AF"
        style={{
          borderWidth: 1,
          borderColor: "#E5E7EB",
          borderRadius: 10,
          paddingHorizontal: 14,
          paddingVertical: 14,
          fontFamily: "Inter_400Regular",
          fontSize: 15,
          color: "#111827",
          marginBottom: 18,
          backgroundColor: "#FFFFFF",
        }}
      />

      <Text
        style={{
          fontFamily: "Inter_500Medium",
          fontSize: 11,
          color: "#6B7280",
          marginBottom: 6,
        }}
      >
        USERNAME
      </Text>
      <View
        style={{
          borderWidth: 1,
          borderColor:
            usernameStatus === "ok"
              ? "#16A34A"
              : usernameStatus === "taken"
                ? "#DC2626"
                : "#E5E7EB",
          borderRadius: 10,
          paddingHorizontal: 14,
          marginBottom: 4,
          backgroundColor: "#FFFFFF",
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        <Text
          style={{
            fontFamily: "Inter_400Regular",
            fontSize: 15,
            color: "#9CA3AF",
            marginRight: 2,
          }}
        >
          @
        </Text>
        <TextInput
          value={username}
          onChangeText={onUsernameChange}
          placeholder="yourname"
          placeholderTextColor="#9CA3AF"
          autoCapitalize="none"
          autoCorrect={false}
          style={{
            flex: 1,
            paddingVertical: 14,
            fontFamily: "Inter_400Regular",
            fontSize: 15,
            color: "#111827",
          }}
        />
        {usernameStatus === "checking" && (
          <ActivityIndicator size="small" color="#9CA3AF" />
        )}
      </View>
      <View style={{ marginBottom: 32, minHeight: 18 }}>
        {statusText ? (
          <Text
            style={{
              fontFamily: "Inter_500Medium",
              fontSize: 12,
              color: statusColor,
            }}
          >
            {statusText}
          </Text>
        ) : null}
      </View>

      <TouchableOpacity
        onPress={canContinue ? onNext : undefined}
        style={{
          backgroundColor: canContinue ? "#2563EB" : "#E5E7EB",
          borderRadius: 12,
          paddingVertical: 16,
          alignItems: "center",
        }}
      >
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize: 16,
            color: canContinue ? "#FFFFFF" : "#9CA3AF",
          }}
        >
          Continue
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function ColorStep({ selectedColor, setSelectedColor, onNext }) {
  return (
    <View style={{ flex: 1, paddingTop: 60 }}>
      <Text
        style={{
          fontFamily: "Inter_600SemiBold",
          fontSize: 28,
          color: "#111827",
          letterSpacing: -0.5,
          marginBottom: 6,
        }}
      >
        Pick your war color
      </Text>
      <Text
        style={{
          fontFamily: "Inter_400Regular",
          fontSize: 15,
          color: "#6B7280",
          marginBottom: 32,
        }}
      >
        Every block you claim turns this color on Jaipur's map.
      </Text>

      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 28,
        }}
      >
        {TERRITORY_COLORS.map((color) => {
          const sel = selectedColor.id === color.id;
          return (
            <TouchableOpacity
              key={color.id}
              onPress={() => {
                Haptics.selectionAsync();
                setSelectedColor(color);
              }}
              style={{
                width: (width - 48 - 24) / 3,
                alignItems: "center",
                paddingVertical: 16,
                borderRadius: 12,
                borderWidth: sel ? 2 : 1,
                borderColor: sel ? color.hex : "#E5E7EB",
                backgroundColor: sel ? hexToRgba(color.hex, 0.06) : "#FFFFFF",
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: color.hex,
                  marginBottom: 8,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                {sel && (
                  <Text style={{ color: "#FFFFFF", fontSize: 16 }}>✓</Text>
                )}
              </View>
              <Text
                style={{
                  fontFamily: sel ? "Inter_600SemiBold" : "Inter_400Regular",
                  fontSize: 12,
                  color: sel ? color.hex : "#6B7280",
                }}
              >
                {color.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View
        style={{
          borderWidth: 1,
          borderColor: "#E5E7EB",
          borderRadius: 12,
          padding: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          marginBottom: 28,
          backgroundColor: "#F9FAFB",
        }}
      >
        <View
          style={{
            flex: 1,
            height: 32,
            borderRadius: 6,
            backgroundColor: hexToRgba(selectedColor.hex, 0.35),
            borderWidth: 1.5,
            borderColor: selectedColor.hex,
          }}
        />
        <Text
          style={{
            fontFamily: "Inter_500Medium",
            fontSize: 12,
            color: "#6B7280",
          }}
        >
          Your territory on Jaipur map
        </Text>
      </View>

      <TouchableOpacity
        onPress={onNext}
        style={{
          backgroundColor: selectedColor.hex,
          borderRadius: 12,
          paddingVertical: 16,
          alignItems: "center",
        }}
      >
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize: 16,
            color: "#FFFFFF",
          }}
        >
          Claim this color →
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function ReadyStep({
  displayName,
  selectedColor,
  error,
  submitting,
  onFinish,
  detectedCity,
}) {
  return (
    <ScrollView contentContainerStyle={{ paddingTop: 60, paddingBottom: 20 }}>
      <View style={{ alignItems: "center", marginBottom: 24 }}>
        <MotiView
          from={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", damping: 14 }}
        >
          <View
            style={{
              width: 100,
              height: 100,
              borderRadius: 50,
              backgroundColor: selectedColor.hex,
              justifyContent: "center",
              alignItems: "center",
              marginBottom: 16,
            }}
          >
            <Text
              style={{
                fontFamily: "Inter_700Bold",
                fontSize: 40,
                color: "#FFFFFF",
              }}
            >
              {displayName[0]?.toUpperCase() || "R"}
            </Text>
          </View>
        </MotiView>
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize: 28,
            color: "#111827",
            letterSpacing: -0.5,
            textAlign: "center",
            marginBottom: 6,
          }}
        >
          Ready, {displayName.split(" ")[0]}!
        </Text>
        <Text
          style={{
            fontFamily: "Inter_400Regular",
            fontSize: 15,
            color: "#6B7280",
            textAlign: "center",
          }}
        >
          Your empire starts now.
        </Text>
      </View>

      <View
        style={{
          borderWidth: 1,
          borderColor: "#E5E7EB",
          borderRadius: 12,
          padding: 16,
          marginBottom: 8,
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
          📍 Location Permission Required
        </Text>
        <Text
          style={{
            fontFamily: "Inter_400Regular",
            fontSize: 13,
            color: "#6B7280",
            lineHeight: 20,
          }}
        >
          StreetWars uses real GPS to track your runs and claim blocks in your
          city. Location is only active during runs.
        </Text>
      </View>

      {detectedCity ? (
        <View style={{ marginBottom: 16, paddingHorizontal: 4 }}>
          <Text
            style={{
              fontFamily: "Inter_500Medium",
              fontSize: 12,
              color: "#16A34A",
            }}
          >
            ✓ Detected: {detectedCity}
          </Text>
        </View>
      ) : (
        <View style={{ marginBottom: 16, paddingHorizontal: 4 }}>
          <Text
            style={{
              fontFamily: "Inter_400Regular",
              fontSize: 12,
              color: "#9CA3AF",
            }}
          >
            City will be detected when you tap below
          </Text>
        </View>
      )}

      <View
        style={{
          borderWidth: 1,
          borderColor: "#E5E7EB",
          borderRadius: 12,
          padding: 14,
          marginBottom: 24,
          backgroundColor: "#FAFAFA",
        }}
      >
        {[
          "- Run streets to paint them your color",
          "- Own landmarks for special titles",
          "- Blocks need defending — rivals can steal them",
          "- Join a crew to dominate neighbourhoods",
        ].map((item, i) => (
          <Text
            key={i}
            style={{
              fontFamily: "Inter_400Regular",
              fontSize: 13,
              color: "#6B7280",
              lineHeight: 22,
            }}
          >
            {item}
          </Text>
        ))}
      </View>

      {error ? (
        <View
          style={{
            backgroundColor: "#FEF2F2",
            borderRadius: 10,
            padding: 12,
            marginBottom: 14,
            borderWidth: 1,
            borderColor: "#FECACA",
          }}
        >
          <Text
            style={{
              fontFamily: "Inter_500Medium",
              fontSize: 13,
              color: "#DC2626",
            }}
          >
            {error}
          </Text>
        </View>
      ) : null}

      <TouchableOpacity
        onPress={submitting ? undefined : onFinish}
        style={{
          backgroundColor: submitting ? "#9CA3AF" : selectedColor.hex,
          borderRadius: 14,
          paddingVertical: 17,
          alignItems: "center",
          flexDirection: "row",
          justifyContent: "center",
          gap: 8,
        }}
      >
        {submitting && <ActivityIndicator color="#FFFFFF" size="small" />}
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize: 16,
            color: "#FFFFFF",
          }}
        >
          {submitting ? "Detecting city..." : "Begin Conquering 🚀"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
