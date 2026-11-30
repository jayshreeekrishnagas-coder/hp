import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'SKG_AUTH_TOKEN';
const OWNER_KEY = 'SKG_OWNER_PROFILE';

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

// Memory fallback for platforms where SecureStore is unavailable
const memoryStorage: Record<string, string> = {};

const secureStorage = {
  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      memoryStorage[key] = value;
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
      return memoryStorage[key] || null;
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

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  owner: null,
  isAuthenticated: false,
  isLoading: true,

  login: async (token: string, owner: OwnerProfile) => {
    await secureStorage.setItem(TOKEN_KEY, token);
    await secureStorage.setItem(OWNER_KEY, JSON.stringify(owner));
    set({ token, owner, isAuthenticated: true, isLoading: false });
  },

  logout: async () => {
    await secureStorage.deleteItem(TOKEN_KEY);
    await secureStorage.deleteItem(OWNER_KEY);
    set({ token: null, owner: null, isAuthenticated: false, isLoading: false });
  },

  checkSession: async (): Promise<boolean> => {
    try {
      const token = await secureStorage.getItem(TOKEN_KEY);
      const ownerJson = await secureStorage.getItem(OWNER_KEY);

      if (token && ownerJson) {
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
