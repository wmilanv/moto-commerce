import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { apiClient } from '../lib/api-client';

export interface GarageEntry {
  id: string;
  motorcycleModelId: string;
  brandName: string;
  modelName: string;
  year: number;
  displacement: number;
  isPrimary: boolean;
}

interface GarageState {
  bikes: GarageEntry[];
  activeBikeId: string | null;
  onlyCompatible: boolean;
  setActiveBike: (id: string) => void;
  toggleOnlyCompatible: () => void;
  addBike: (bike: Omit<GarageEntry, 'id'>, isAuthenticated: boolean) => Promise<void>;
  syncWithServer: () => Promise<void>;
}

export const useGarageStore = create<GarageState>()(
  persist(
    (set, get) => ({
      bikes: [],
      activeBikeId: null,
      onlyCompatible: true,

      setActiveBike: (id) => set({ activeBikeId: id }),

      toggleOnlyCompatible: () =>
        set((state) => ({ onlyCompatible: !state.onlyCompatible })),

      addBike: async (bike, isAuthenticated) => {
        if (isAuthenticated) {
          const { data } = await apiClient.post('/garage', bike);
          set((state) => ({
            bikes: [...state.bikes, data],
            activeBikeId: data.id,
          }));
          return;
        }

        const localEntry: GarageEntry = {
          ...bike,
          id: `local-${Date.now()}`,
        };
        set((state) => ({
          bikes: [...state.bikes, localEntry],
          activeBikeId: localEntry.id,
        }));
      },

      syncWithServer: async () => {
        const localBikes = get().bikes.filter((b) => b.id.startsWith('local-'));
        if (localBikes.length > 0) {
          await apiClient.post('/garage/bulk-sync', { bikes: localBikes });
        }
        const { data } = await apiClient.get('/garage');
        set({
          bikes: data,
          activeBikeId: data.find((b: GarageEntry) => b.isPrimary)?.id ?? data[0]?.id ?? null,
        });
      },
    }),
    { name: 'motocommerce-garage-v1' },
  ),
);
