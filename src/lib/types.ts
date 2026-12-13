/**
 * Modello dati del dominio. Tutti i prezzi sono in valuta `Trip.currency` (default CHF).
 * Ogni prezzo porta con sé la fonte (`source`) e il momento in cui è stato letto
 * (`fetchedAt`): l'app non mostra mai un prezzo senza la sua provenienza.
 */

export type AirportCode = string; // IATA, es. "ZRH"

export interface Family {
  id: string;
  name: string;
  adults: number;
  /** Età dei bambini in anni (0 = neonato). */
  childrenAges: number[];
  /** Aeroporti da cui la famiglia è disposta a partire. */
  airports: AirportCode[];
  /**
   * Costo stimato (A/R, intera famiglia) e tempo per raggiungere ciascun aeroporto
   * da casa: treno, auto + parcheggio, ecc. Inserito dalla famiglia.
   */
  groundCost: Record<AirportCode, number>;
  groundMinutes: Record<AirportCode, number>;
  budget: number;
}

export interface Trip {
  name: string;
  currency: string;
  /** IATA dell'aeroporto di arrivo, es. "PMI". Può essere una lista "OLB,CAG". */
  destinationAirport: string;
  /** Testo libero per la ricerca alloggi, es. "Alcúdia, Maiorca". */
  stayQuery: string;
  departDate: string; // YYYY-MM-DD
  returnDate: string; // YYYY-MM-DD
  /** Se true le due famiglie partono dallo stesso aeroporto. */
  sameAirport: boolean;
  maxStops: 0 | 1 | 2 | 3; // codifica SerpApi: 0 qualsiasi, 1 diretto, 2 max 1 scalo, 3 max 2 scali
  stayKind: "hotel" | "rental" | "both";
  minBedrooms: number;
  splitMode: SplitMode;
  customShares?: Record<string, number>; // familyId -> percentuale
}

export type SplitMode = "equal" | "perPerson" | "perAdult" | "custom";

export interface FlightLeg {
  from: AirportCode;
  to: AirportCode;
  departure: string; // "2027-07-10 07:05"
  arrival: string;
  airline: string;
  flightNumber: string;
}

export interface FlightOption {
  id: string;
  familyId: string;
  origin: AirportCode;
  /** Prezzo A/R per tutta la famiglia, come restituito dalla fonte. */
  price: number;
  currency: string;
  stops: number;
  totalMinutes: number;
  outbound: FlightLeg[];
  airlines: string[];
  source: string; // es. "Google Flights (via SerpApi)"
  bookingUrl?: string;
  fetchedAt: string; // ISO
}

export interface StayOption {
  id: string;
  name: string;
  kind: "hotel" | "rental";
  /** Prezzo totale del soggiorno per il gruppo, come restituito dalla fonte. */
  totalPrice: number;
  pricePerNight?: number;
  currency: string;
  rating?: number;
  reviews?: number;
  hotelClass?: number;
  bedrooms?: number;
  amenities: string[];
  thumbnail?: string;
  /** Offerte dei singoli portali (Booking.com, Expedia, sito ufficiale...). */
  offers: { source: string; pricePerNight?: number }[];
  source: string;
  link?: string;
  lat?: number;
  lng?: number;
  fetchedAt: string;
}

/**
 * Offerta "pacchetto" (volo + hotel) trovata su un portale senza API pubblica
 * (Voyage Privé, Hotelplan, ALDI SUISSE TOURS, ...) e inserita a mano.
 */
export interface PackageOffer {
  id: string;
  providerId: string;
  title: string;
  url?: string;
  /** Famiglie coperte dal prezzo indicato. */
  familyIds: string[];
  totalPrice: number;
  currency: string;
  origin?: AirportCode;
  notes?: string;
  addedBy?: string;
  fetchedAt: string; // data in cui il prezzo è stato visto
}

export interface ComboFamilyPart {
  familyId: string;
  flight?: FlightOption;
  groundCost: number;
  groundMinutes: number;
  flightPrice: number;
}

export interface Combo {
  id: string;
  kind: "diy" | "package";
  label: string;
  stay?: StayOption;
  packages?: PackageOffer[];
  parts: ComboFamilyPart[];
  stayPrice: number;
  /** Totale per il gruppo: voli + alloggio + trasferimenti verso l'aeroporto. */
  total: number;
  /** Quota spettante a ogni famiglia secondo la modalità di ripartizione. */
  shares: Record<string, number>;
  sources: string[];
  warnings: string[];
}
