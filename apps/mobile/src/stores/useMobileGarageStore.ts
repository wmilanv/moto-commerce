import { create } from 'zustand';
import { fetchCatalogModels } from '../lib/mobile-api';

export interface SavedBike {
  id: string;
  modelId: string;
  brand: string;
  model: string;
  year: number;
  displacement: number;
}

const OFFLINE_FALLBACK_BIKES: SavedBike[] = [
  {
    id: 'offline-fz20',
    modelId: 'offline-fz20',
    brand: 'Yamaha',
    model: 'FZ 2.0',
    year: 2021,
    displacement: 149,
  },
  {
    id: 'offline-ns200',
    modelId: 'offline-ns200',
    brand: 'Bajaj',
    model: 'Pulsar NS 200',
    year: 2023,
    displacement: 199,
  },
];

interface MobileGarageState {
  bikes: SavedBike[];
  activeId: string;
  loading: boolean;
  error: string | null;
  usingOfflineFallback: boolean;
  setActiveBike: (id: string) => void;
  loadModels: () => Promise<void>;
}

export const useMobileGarageStore = create<MobileGarageState>((set, get) => ({
  bikes: OFFLINE_FALLBACK_BIKES,
  activeId: OFFLINE_FALLBACK_BIKES[0].id,
  loading: false,
  error: null,
  usingOfflineFallback: true,

  setActiveBike: (id) => set({ activeId: id }),

  loadModels: async () => {
    if (get().loading) return;
    set({ loading: true, error: null });

    try {
      const models = await fetchCatalogModels();
      if (models.length === 0) {
        set({
          bikes: OFFLINE_FALLBACK_BIKES,
          activeId: OFFLINE_FALLBACK_BIKES[0].id,
          loading: false,
          usingOfflineFallback: true,
        });
        return;
      }

      const mapped: SavedBike[] = models.map((model) => ({
        id: model.id,
        modelId: model.id,
        brand: model.brand.name,
        model: model.name,
        year: model.yearTo ?? model.yearFrom,
        displacement: model.displacement,
      }));

      const currentActive = get().activeId;
      const stillExists = mapped.some((b) => b.id === currentActive);

      set({
        bikes: mapped,
        activeId: stillExists ? currentActive : mapped[0].id,
        loading: false,
        error: null,
        usingOfflineFallback: false,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Sin conexion con el servidor; usando lista local.';
      set({
        loading: false,
        error: message,
        usingOfflineFallback: true,
      });
    }
  },
}));
