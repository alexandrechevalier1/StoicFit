import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

const STORAGE_KEY = '@stoicfit/exercise-favorites';

interface FavoritesStore {
  /** Identifiants du catalogue. */
  favoriteIds: string[];
  toggleFavorite: (catalogId: string) => void;
}

export const useFavoritesStore = create<FavoritesStore>()(
  persist(
    (set) => ({
      favoriteIds: [],
      toggleFavorite: (catalogId) =>
        set((state) => ({
          favoriteIds: state.favoriteIds.includes(catalogId)
            ? state.favoriteIds.filter((id) => id !== catalogId)
            : [...state.favoriteIds, catalogId],
        })),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ favoriteIds: state.favoriteIds }),
    }
  )
);
