import { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Switch,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { MotiView } from "moti";
import {
  ChevronLeft,
  ChevronRight,
  Bell,
  Map,
  Zap,
  Shield,
  Trash2,
  LogOut,
  Moon,
} from "lucide-react-native";
import { TERRITORY_COLORS } from "../data/mockData";
import { useAuth } from "../context/AuthContext";

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, updateUser, signOut } = useAuth();

  const userName = user?.display_name || "Runner";
  const userUsername = `@${user?.username || "runner"}`;
  const [userColor, setUserColor] = useState(
    user?.territory_color || "#2563EB",
  );
  const [colorName, setColorName] = useState(user?.color_name || "Cobalt");

  const [notifRival, setNotifRival] = useState(true);
  const [notifChallenges, setNotifChallenges] = useState(true);
  const [notifCrew, setNotifCrew] = useState(true);
  const [notifFading, setNotifFading] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState(true);
  const [showRivals, setShowRivals] = useState(true);
  const [haptics, setHaptics] = useState(true);
  const [showColorPicker, setShowColorPicker] = useState(false);

  const handleColorSelect = async (color) => {
    Haptics.selectionAsync();
    setUserColor(color.hex);
    setColorName(color.name);
    setShowColorPicker(false);
    await updateUser({ territory_color: color.hex, color_name: color.name });
  };

  const handleReset = () => {
    Alert.alert(
      "Reset Progress",
      "This will delete your account and all territory data. Cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            await signOut();
            router.replace("/onboarding");
          },
        },
      ],
    );
  };

  const handleLogOut = async () => {
    await signOut();
    router.replace("/onboarding");
  };

  const SettingRow = ({
    icon: Icon,
    iconColor = "#374151",
    label,
    sublabel,
    right,
    onPress,
    danger,
  }) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        paddingVertical: 14,
        gap: 12,
      }}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 8,
          backgroundColor: danger ? "#FEE2E2" : "#F3F4F6",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Icon size={16} color={danger ? "#DC2626" : iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontFamily: "Inter_500Medium",
            fontSize: 14,
            color: danger ? "#DC2626" : "#111827",
          }}
        >
          {label}
        </Text>
        {sublabel && (
          <Text
            style={{
              fontFamily: "Inter_400Regular",
              fontSize: 12,
              color: "#9CA3AF",
              marginTop: 1,
            }}
          >
            {sublabel}
          </Text>
        )}
      </View>
      {right}
    </TouchableOpacity>
  );

  const SectionHeader = ({ title }) => (
    <Text
      style={{
        fontFamily: "Inter_500Medium",
        fontSize: 11,
        color: "#9CA3AF",
        letterSpacing: 0.5,
        paddingHorizontal: 16,
        paddingTop: 20,
        paddingBottom: 6,
      }}
    >
      {title}
    </Text>
  );

  const Card = ({ children }) => (
    <View
      style={{
        marginHorizontal: 20,
        borderWidth: 1,
        borderColor: "#E5E7EB",
        borderRadius: 14,
        overflow: "hidden",
        backgroundColor: "#FFFFFF",
      }}
    >
      {children}
    </View>
  );

  const Divider = () => (
    <View style={{ height: 1, backgroundColor: "#F3F4F6", marginLeft: 58 }} />
  );

  return (
    <View
      style={{ flex: 1, backgroundColor: "#F9FAFB", paddingTop: insets.top }}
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
            backgroundColor: "#FFFFFF",
            borderWidth: 1,
            borderColor: "#E5E7EB",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <ChevronLeft size={18} color="#111827" />
        </TouchableOpacity>
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize: 20,
            color: "#111827",
          }}
        >
          Settings
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      >
        {/* Profile card */}
        <View style={{ paddingHorizontal: 20, marginBottom: 6 }}>
          <View
            style={{
              borderWidth: 1,
              borderColor: "#E5E7EB",
              borderRadius: 16,
              padding: 16,
              backgroundColor: "#FFFFFF",
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
            }}
          >
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: userColor,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: "Inter_700Bold",
                  fontSize: 22,
                  color: "#FFFFFF",
                }}
              >
                {userName[0]?.toUpperCase() || "R"}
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
                {userName}
              </Text>
              <Text
                style={{
                  fontFamily: "Inter_400Regular",
                  fontSize: 13,
                  color: "#6B7280",
                  marginTop: 1,
                }}
              >
                {userUsername}
              </Text>
            </View>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: userColor,
                }}
              />
              <Text
                style={{
                  fontFamily: "Inter_500Medium",
                  fontSize: 12,
                  color: "#374151",
                }}
              >
                {colorName}
              </Text>
            </View>
          </View>
        </View>

        {/* Territory color */}
        <SectionHeader title="TERRITORY" />
        <Card>
          <TouchableOpacity
            onPress={() => setShowColorPicker(!showColorPicker)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 14,
              paddingVertical: 14,
              gap: 12,
            }}
          >
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                backgroundColor: userColor,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Map size={16} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: "Inter_500Medium",
                  fontSize: 14,
                  color: "#111827",
                }}
              >
                Territory Color
              </Text>
              <Text
                style={{
                  fontFamily: "Inter_400Regular",
                  fontSize: 12,
                  color: "#9CA3AF",
                  marginTop: 1,
                }}
              >
                {colorName} — your map color
              </Text>
            </View>
            <ChevronRight
              size={16}
              color="#D1D5DB"
              style={{
                transform: [{ rotate: showColorPicker ? "90deg" : "0deg" }],
              }}
            />
          </TouchableOpacity>
          {showColorPicker && (
            <MotiView
              from={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              transition={{ type: "timing", duration: 250 }}
            >
              <View style={{ height: 1, backgroundColor: "#F3F4F6" }} />
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 10,
                  padding: 14,
                }}
              >
                {TERRITORY_COLORS.map((color) => {
                  const isSelected = userColor === color.hex;
                  return (
                    <TouchableOpacity
                      key={color.id}
                      onPress={() => handleColorSelect(color)}
                      style={{
                        alignItems: "center",
                        gap: 4,
                        paddingVertical: 8,
                        paddingHorizontal: 10,
                        borderRadius: 10,
                        borderWidth: isSelected ? 2 : 1,
                        borderColor: isSelected ? color.hex : "#E5E7EB",
                        backgroundColor: isSelected
                          ? hexToRgba(color.hex, 0.06)
                          : "#FFFFFF",
                        minWidth: 64,
                      }}
                    >
                      <View
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 14,
                          backgroundColor: color.hex,
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        {isSelected && (
                          <Text style={{ color: "#FFFFFF", fontSize: 13 }}>
                            ✓
                          </Text>
                        )}
                      </View>
                      <Text
                        style={{
                          fontFamily: isSelected
                            ? "Inter_600SemiBold"
                            : "Inter_400Regular",
                          fontSize: 11,
                          color: isSelected ? color.hex : "#6B7280",
                        }}
                      >
                        {color.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </MotiView>
          )}
        </Card>

        {/* Notifications */}
        <SectionHeader title="NOTIFICATIONS" />
        <Card>
          <SettingRow
            icon={Bell}
            iconColor="#2563EB"
            label="Rival Attacks"
            sublabel="When someone steals your block"
            right={
              <Switch
                value={notifRival}
                onValueChange={setNotifRival}
                trackColor={{ true: "#2563EB" }}
              />
            }
          />
          <Divider />
          <SettingRow
            icon={Zap}
            iconColor="#EA580C"
            label="Daily Challenges"
            sublabel="Reminders for daily missions"
            right={
              <Switch
                value={notifChallenges}
                onValueChange={setNotifChallenges}
                trackColor={{ true: "#2563EB" }}
              />
            }
          />
          <Divider />
          <SettingRow
            icon={Shield}
            iconColor="#16A34A"
            label="Crew Activity"
            sublabel="Updates from your crew"
            right={
              <Switch
                value={notifCrew}
                onValueChange={setNotifCrew}
                trackColor={{ true: "#2563EB" }}
              />
            }
          />
          <Divider />
          <SettingRow
            icon={Moon}
            iconColor="#9333EA"
            label="Territory Fading Alerts"
            sublabel="When your blocks are about to fade"
            right={
              <Switch
                value={notifFading}
                onValueChange={setNotifFading}
                trackColor={{ true: "#2563EB" }}
              />
            }
          />
        </Card>

        {/* Map */}
        <SectionHeader title="MAP & TRACKING" />
        <Card>
          <SettingRow
            icon={Map}
            iconColor="#2563EB"
            label="High Accuracy GPS"
            sublabel="Better tracking, uses more battery"
            right={
              <Switch
                value={gpsAccuracy}
                onValueChange={setGpsAccuracy}
                trackColor={{ true: "#2563EB" }}
              />
            }
          />
          <Divider />
          <SettingRow
            icon={Shield}
            iconColor="#16A34A"
            label="Show Rival Territories"
            sublabel="See other runners on the map"
            right={
              <Switch
                value={showRivals}
                onValueChange={setShowRivals}
                trackColor={{ true: "#2563EB" }}
              />
            }
          />
          <Divider />
          <SettingRow
            icon={Zap}
            iconColor="#EA580C"
            label="Haptic Feedback"
            sublabel="Vibrate when claiming blocks"
            right={
              <Switch
                value={haptics}
                onValueChange={setHaptics}
                trackColor={{ true: "#2563EB" }}
              />
            }
          />
        </Card>

        {/* Danger zone */}
        <SectionHeader title="ACCOUNT" />
        <Card>
          <SettingRow
            icon={LogOut}
            label="Log Out"
            onPress={handleLogOut}
            right={<ChevronRight size={16} color="#D1D5DB" />}
          />
          <Divider />
          <SettingRow
            icon={Trash2}
            label="Reset All Progress"
            sublabel="Start from scratch — cannot be undone"
            onPress={handleReset}
            danger
            right={<ChevronRight size={16} color="#FCA5A5" />}
          />
        </Card>

        {/* App info */}
        <View style={{ alignItems: "center", marginTop: 28, gap: 4 }}>
          <Text
            style={{
              fontFamily: "Inter_500Medium",
              fontSize: 13,
              color: "#9CA3AF",
            }}
          >
            ⚔️ StreetWars
          </Text>
          <Text
            style={{
              fontFamily: "Inter_400Regular",
              fontSize: 12,
              color: "#D1D5DB",
            }}
          >
            Version 1.0.0 · Built with ❤️
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
