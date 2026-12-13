"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import type { Family, FlightOption, PackageOffer, StayOption, Trip } from "./types";
import { PRIMARY_AIRPORTS } from "./airports";
import { sharedStateSchema } from "./schemas";

/**
 * Stato dell'app, salvato nel browser (localStorage): funziona offline e
 * non invia dati delle famiglie a server di terzi. La condivisione con
 * l'altra famiglia avviene tramite link (dati compressi nel frammento #,
 * che non viene mai inviato al server).
 */

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

const emptyFamily = (name: string): Family => ({
  id: newId(),
  name,
  adults: 2,
  childrenAges: [6, 9],
  airports: [...PRIMARY_AIRPORTS],
  groundCost: { ZRH: 0, MXP: 0 },
  groundMinutes: { ZRH: 0, MXP: 0 },
  budget: 0,
});

const defaultTrip: Trip = {
  name: "Vacanze insieme",
  currency: "CHF",
  destinationAirport: "",
  stayQuery: "",
  departDate: "",
  returnDate: "",
  sameAirport: false,
  maxStops: 2,
  stayKind: "both",
  minBedrooms: 3,
  splitMode: "equal",
};

interface State {
  families: Family[];
  trip: Trip;
  flights: FlightOption[];
  stays: StayOption[];
  packages: PackageOffer[];
  compare: string[]; // id combinazioni (max 5)
  accessCode: string;
  lastSearchAt?: string;
  updateFamily: (id: string, patch: Partial<Family>) => void;
  updateTrip: (patch: Partial<Trip>) => void;
  setResults: (r: { flights?: FlightOption[]; stays?: StayOption[]; at: string }) => void;
  addPackage: (p: PackageOffer) => void;
  removePackage: (id: string) => void;
  toggleCompare: (id: string) => boolean;
  setAccessCode: (c: string) => void;
  importShared: (s: SharedState) => void;
  reset: () => void;
}

export interface SharedState {
  v: 1;
  families: Family[];
  trip: Trip;
  packages: PackageOffer[];
}

export const MAX_COMPARE = 5;

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      families: [emptyFamily("Famiglia 1"), emptyFamily("Famiglia 2")],
      trip: defaultTrip,
      flights: [],
      stays: [],
      packages: [],
      compare: [],
      accessCode: "",
      updateFamily: (id, patch) =>
        set((s) => ({ families: s.families.map((f) => (f.id === id ? { ...f, ...patch } : f)) })),
      updateTrip: (patch) => set((s) => ({ trip: { ...s.trip, ...patch } })),
      setResults: ({ flights, stays, at }) =>
        set((s) => ({
          flights: flights ?? s.flights,
          stays: stays ?? s.stays,
          lastSearchAt: at,
          compare: [],
        })),
      addPackage: (p) => set((s) => ({ packages: [...s.packages, p] })),
      removePackage: (id) =>
        set((s) => ({ packages: s.packages.filter((p) => p.id !== id), compare: s.compare.filter((c) => !c.includes(id)) })),
      toggleCompare: (id) => {
        const c = get().compare;
        if (c.includes(id)) {
          set({ compare: c.filter((x) => x !== id) });
          return true;
        }
        if (c.length >= MAX_COMPARE) return false;
        set({ compare: [...c, id] });
        return true;
      },
      setAccessCode: (accessCode) => set({ accessCode }),
      importShared: (s) =>
        set((cur) => {
          // Le offerte già presenti vengono mantenute e unite a quelle ricevute.
          const ids = new Set(s.packages.map((p) => p.id));
          return {
            families: s.families,
            trip: s.trip,
            packages: [...s.packages, ...cur.packages.filter((p) => !ids.has(p.id))],
            flights: [],
            stays: [],
            compare: [],
          };
        }),
      reset: () =>
        set({
          families: [emptyFamily("Famiglia 1"), emptyFamily("Famiglia 2")],
          trip: defaultTrip,
          flights: [],
          stays: [],
          packages: [],
          compare: [],
        }),
    }),
    { name: "hfh-state-v1" },
  ),
);

export function encodeShare(s: SharedState) {
  return compressToEncodedURIComponent(JSON.stringify(s));
}

export function decodeShare(code: string): SharedState | undefined {
  try {
    const json = decompressFromEncodedURIComponent(code);
    if (!json) return undefined;
    const parsed = sharedStateSchema.safeParse(JSON.parse(json));
    return parsed.success ? (parsed.data as SharedState) : undefined;
  } catch {
    return undefined;
  }
}
