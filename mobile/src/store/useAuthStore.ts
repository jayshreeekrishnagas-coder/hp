import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'SKG_AUTH_TOKEN';
const OWNER_KEY = 'SKG_OWNER_PROFILE';
const EXPIRES_AT_KEY = 'SKG_SESSION_EXPIRES_AT';
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export interface OwnerProfile {
  id: string;
  name: string;
  mobile: string;
  lastLoginAt?: string;
}

interface AuthState {
  token: string | null;
  owner: OwnerProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string, owner: OwnerProfile) => Promise<void>;
  logout: () => Promise<void>;
  checkSession: () => Promise<boolean>;
}

// Memory fallback if localStorage or SecureStore is unavailable
const memoryStorage: Record<string, string> = {};

const secureStorage = {
  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        memoryStorage[key] = value;
      }
      return;
    }
    try {
      await SecureStore.setItemAsync(key, value);
    } catch {
      memoryStorage[key] = value;
    }
  },
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      try {
        return window.localStorage.getItem(key) ?? (memoryStorage[key] || null);
      } catch {
        return memoryStorage[key] || null;
      }
    }
    try {
      const val = await SecureStore.getItemAsync(key);
      return val ?? (memoryStorage[key] || null);
    } catch {
      return memoryStorage[key] || null;
    }
  },
  async deleteItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // ignore
      }
      delete memoryStorage[key];
      return;
    }
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      delete memoryStorage[key];
    }
  },
};

function getJwtExpirationMs(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json =
      typeof atob === 'function'
        ? atob(base64)
        : Buffer.from(base64, 'base64').toString('utf8');
    const payload = JSON.parse(json);
    if (typeof payload.exp === 'number') {
      return payload.exp * 1000;
    }
  } catch {
    // ignore malformed JWT payload
  }
  return null;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  owner: null,
  isAuthenticated: false,
  isLoading: true,

  login: async (token: string, owner: OwnerProfile) => {
    const jwtExp = getJwtExpirationMs(token);
    const expiresAt = jwtExp || Date.now() + ONE_WEEK_MS;
    await secureStorage.setItem(TOKEN_KEY, token);
    await secureStorage.setItem(OWNER_KEY, JSON.stringify(owner));
    await secureStorage.setItem(EXPIRES_AT_KEY, String(expiresAt));
    set({ token, owner, isAuthenticated: true, isLoading: false });
  },

  logout: async () => {
    await secureStorage.deleteItem(TOKEN_KEY);
    await secureStorage.deleteItem(OWNER_KEY);
    await secureStorage.deleteItem(EXPIRES_AT_KEY);
    set({ token: null, owner: null, isAuthenticated: false, isLoading: false });
  },

  checkSession: async (): Promise<boolean> => {
    try {
      const [token, ownerJson, expiresAtStr] = await Promise.all([
        secureStorage.getItem(TOKEN_KEY),
        secureStorage.getItem(OWNER_KEY),
        secureStorage.getItem(EXPIRES_AT_KEY),
      ]);

      if (token && ownerJson) {
        const jwtExp = getJwtExpirationMs(token);
        const storedExp = expiresAtStr ? Number(expiresAtStr) : null;
        const effectiveExp = jwtExp || storedExp;

        if (effectiveExp && Date.now() >= effectiveExp) {
          // 1-week session expired
          await secureStorage.deleteItem(TOKEN_KEY);
          await secureStorage.deleteItem(OWNER_KEY);
          await secureStorage.deleteItem(EXPIRES_AT_KEY);
          set({ token: null, owner: null, isAuthenticated: false, isLoading: false });
          return false;
        }

        const owner = JSON.parse(ownerJson);
        set({ token, owner, isAuthenticated: true, isLoading: false });
        return true;
      }
    } catch (err) {
      console.warn('[AuthStore] Session check error:', err);
    }

    set({ token: null, owner: null, isAuthenticated: false, isLoading: false });
    return false;
  },
}));
