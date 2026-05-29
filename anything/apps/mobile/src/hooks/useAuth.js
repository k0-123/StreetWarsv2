/**
 * useAuth — simple username-based auth backed by PostgreSQL via /api/users
 * No Twilio/Supabase required. User authenticates with username + 4-digit PIN.
 * Their UUID is stored in SecureStore and AsyncStorage.
 */
import {
  useState,
  useCallback,
  createContext,
  useContext,
  useEffect,
  useRef,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

const USER_KEY = "sw_user_id";
const USER_CACHE = "sw_user_cache";

export const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function useAuthState() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Keep a ref so refreshUser can read the latest user.id without being in deps
  const userRef = useRef(null);
  userRef.current = user;

  // Restore session on mount
  useEffect(() => {
    (async () => {
      try {
        const cachedRaw = await AsyncStorage.getItem(USER_CACHE);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          setUser(cached);
          userRef.current = cached;
        }
        const storedId = await SecureStore.getItemAsync(USER_KEY);
        if (storedId) {
          const res = await fetch(`/api/users?id=${storedId}`);
          if (res.ok) {
            const data = await res.json();
            if (data.user) {
              setUser(data.user);
              userRef.current = data.user;
              await AsyncStorage.setItem(USER_CACHE, JSON.stringify(data.user));
            }
          }
        }
      } catch (e) {
        console.error("useAuth restore:", e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const signUp = useCallback(
    async ({ username, display_name, territory_color, color_name, phone }) => {
      setError(null);
      try {
        const res = await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username,
            display_name,
            territory_color,
            color_name,
            phone,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          // Pass status so onboarding can special-case 409 (username taken)
          return {
            error: data.error || "Registration failed",
            status: res.status,
          };
        }
        const { user: newUser } = data;
        await SecureStore.setItemAsync(USER_KEY, newUser.id);
        await AsyncStorage.setItem(USER_CACHE, JSON.stringify(newUser));
        await AsyncStorage.setItem("hasOnboarded", "true");
        setUser(newUser);
        userRef.current = newUser;
        return { user: newUser };
      } catch (e) {
        const msg = "Network error — please try again";
        setError(msg);
        return { error: msg, status: 0 };
      }
    },
    [],
  );

  const signIn = useCallback(async ({ username }) => {
    setError(null);
    try {
      const res = await fetch(
        `/api/users?username_exact=${encodeURIComponent(username)}`,
      );
      const data = await res.json();
      if (!res.ok || !data.user) return { error: "User not found" };
      await SecureStore.setItemAsync(USER_KEY, data.user.id);
      await AsyncStorage.setItem(USER_CACHE, JSON.stringify(data.user));
      setUser(data.user);
      userRef.current = data.user;
      return { user: data.user };
    } catch (e) {
      return { error: "Network error" };
    }
  }, []);

  const updateUser = useCallback(async (fields) => {
    const currentId = userRef.current?.id;
    if (!currentId) return;
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: currentId, ...fields }),
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        userRef.current = data.user;
        await AsyncStorage.setItem(USER_CACHE, JSON.stringify(data.user));
      }
    } catch (e) {
      console.error("updateUser:", e);
    }
  }, []);

  const signOut = useCallback(async () => {
    await SecureStore.deleteItemAsync(USER_KEY);
    await AsyncStorage.multiRemove([USER_CACHE, "hasOnboarded"]);
    setUser(null);
    userRef.current = null;
  }, []);

  // Stable refreshUser — reads stored ID directly, no user in deps
  const refreshUser = useCallback(async () => {
    try {
      const storedId = await SecureStore.getItemAsync(USER_KEY);
      if (!storedId) return;
      const res = await fetch(`/api/users?id=${storedId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
          userRef.current = data.user;
          await AsyncStorage.setItem(USER_CACHE, JSON.stringify(data.user));
        }
      }
    } catch (e) {
      console.error("refreshUser:", e);
    }
  }, []); // stable — no deps

  return {
    user,
    loading,
    error,
    signUp,
    signIn,
    signOut,
    updateUser,
    refreshUser,
  };
}
