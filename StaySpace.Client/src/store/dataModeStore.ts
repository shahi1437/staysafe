import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface DataModeStore {
  lowData: boolean;
  setLowData: (lowData: boolean) => void;
}

/** Low-data mode: small photos everywhere and no map until the visitor asks for it. */
export const useDataModeStore = create<DataModeStore>()(
  persist(
    (set) => ({
      lowData: Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData),
      setLowData: (lowData) => set({ lowData }),
    }),
    { name: 'stayspace-low-data' },
  ),
);
