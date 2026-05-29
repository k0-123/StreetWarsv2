/**
 * notifications.js — Expo Push Notifications (free via Expo Push Service)
 * No Firebase required. Uses https://exp.host/--/api/v2/push/send
 */
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/**
 * Register device for push notifications and return Expo push token.
 * Save the token to your backend via /api/users PATCH.
 */
export async function registerForPushNotifications() {
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    let finalStatus = existing;

    if (existing !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") return null;

    const token = (
      await Notifications.getExpoPushTokenAsync({
        projectId: process.env.EXPO_PUBLIC_PROJECT_ID,
      })
    ).data;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "StreetWars",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#2563EB",
      });
    }

    return token;
  } catch (err) {
    console.error("registerForPushNotifications:", err);
    return null;
  }
}

/**
 * Send a push notification via Expo's free push service.
 * This is called from the server (process-run API), but can also be called client-side.
 */
export async function sendPushNotification(
  expoPushToken,
  title,
  body,
  data = {},
) {
  if (!expoPushToken) return;
  try {
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        to: expoPushToken,
        title,
        body,
        data,
        sound: "default",
        priority: "high",
      }),
    });
  } catch (err) {
    console.error("sendPushNotification:", err);
  }
}

/** Listen to incoming notifications while app is open */
export function useNotificationListener(onNotification) {
  const sub = Notifications.addNotificationReceivedListener(onNotification);
  return () => sub.remove();
}
