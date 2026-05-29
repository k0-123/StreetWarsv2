import { Tabs } from "expo-router";
import { Map, Zap, Users, Trophy, User } from "lucide-react-native";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopWidth: 1,
          borderTopColor: "#E5E7EB",
          paddingTop: 6,
        },
        tabBarActiveTintColor: "#111827",
        tabBarInactiveTintColor: "#9CA3AF",
        tabBarLabelStyle: {
          fontSize: 10,
          fontFamily: "Inter_500Medium",
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="map"
        options={{
          title: "Territory",
          tabBarIcon: ({ color, focused }) => (
            <Map size={21} color={focused ? "#2563EB" : color} />
          ),
          tabBarActiveTintColor: "#2563EB",
        }}
      />
      <Tabs.Screen
        name="challenges"
        options={{
          title: "Challenges",
          tabBarIcon: ({ color, focused }) => (
            <Zap size={21} color={focused ? "#EA580C" : color} />
          ),
          tabBarActiveTintColor: "#EA580C",
        }}
      />
      <Tabs.Screen
        name="crew"
        options={{
          title: "Crew",
          tabBarIcon: ({ color, focused }) => (
            <Users size={21} color={focused ? "#16A34A" : color} />
          ),
          tabBarActiveTintColor: "#16A34A",
        }}
      />
      <Tabs.Screen
        name="leaderboard"
        options={{
          title: "Rankings",
          tabBarIcon: ({ color, focused }) => (
            <Trophy size={21} color={focused ? "#9333EA" : color} />
          ),
          tabBarActiveTintColor: "#9333EA",
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <User size={21} color={focused ? "#111827" : color} />
          ),
          tabBarActiveTintColor: "#111827",
        }}
      />
    </Tabs>
  );
}
