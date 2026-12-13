import type { Family, Trip } from "./types";

/**
 * Catalogo dei portali consultati. `api` indica se l'app li interroga in automatico.
 *
 * Nessuno dei tour operator svizzeri (Voyage Privé, Hotelplan, ALDI SUISSE TOURS,
 * TUI, ecc.) offre un'API di ricerca pubblica: per questi l'app apre il sito
 * (con i parametri precompilati dove il formato URL è stabile) e permette di
 * salvare l'offerta trovata con prezzo, data e link, così entra nel confronto.
 * Lo scraping non è usato: viola i termini d'uso dei portali ed è fragile.
 */
export interface Provider {
  id: string;
  name: string;
  kind: "flash-sale" | "tour-operator" | "ota" | "rental" | "metasearch";
  url?: string;
  api: boolean;
  note?: string;
  deepLink?: (trip: Trip, families: Family[]) => string | undefined;
}

function bookingUrl(trip: Trip, families: Family[]) {
  if (!trip.stayQuery || !trip.departDate || !trip.returnDate) return undefined;
  const p = new URLSearchParams({
    ss: trip.stayQuery,
    checkin: trip.departDate,
    checkout: trip.returnDate,
    group_adults: String(families.reduce((a, f) => a + f.adults, 0)),
    group_children: String(families.reduce((a, f) => a + f.childrenAges.length, 0)),
    no_rooms: String(Math.max(1, families.length)),
    selected_currency: trip.currency,
  });
  for (const f of families) for (const age of f.childrenAges) p.append("age", String(age));
  return `https://www.booking.com/searchresults.html?${p.toString()}`;
}

export const PROVIDERS: Provider[] = [
  {
    id: "google-flights",
    name: "Google Flights",
    kind: "metasearch",
    url: "https://www.google.com/travel/flights",
    api: true,
    note: "Prezzi voli di tutte le compagnie e agenzie online (SWISS, Edelweiss, easyJet, ITA, ...)",
  },
  {
    id: "google-hotels",
    name: "Google Hotels",
    kind: "metasearch",
    url: "https://www.google.com/travel/hotels",
    api: true,
    note: "Confronta per ogni struttura Booking.com, Expedia, Hotels.com, Agoda, Trip.com e sito ufficiale",
  },
  {
    id: "booking",
    name: "Booking.com",
    kind: "ota",
    url: "https://www.booking.com",
    api: false,
    note: "Già incluso nei prezzi di Google Hotels; il link apre la ricerca precompilata",
    deepLink: bookingUrl,
  },
  {
    id: "voyage-prive",
    name: "Voyage Privé",
    kind: "flash-sale",
    url: "https://www.voyage-prive.ch",
    api: false,
    note: "Vendite flash riservate ai membri (registrazione gratuita)",
  },
  {
    id: "hotelplan",
    name: "Hotelplan (ex Migros Ferien)",
    kind: "tour-operator",
    url: "https://www.hotelplan.ch",
    api: false,
    note: "Pacchetti volo + hotel da ZRH/BSL/GVA",
  },
  {
    id: "aldi-suisse-tours",
    name: "ALDI SUISSE TOURS",
    kind: "tour-operator",
    url: "https://www.aldi-suisse-tours.ch",
    api: false,
    note: "Offerte a catalogo mensile, spesso con volo da Zurigo",
  },
  {
    id: "coop",
    name: "Coop (viaggi)",
    kind: "tour-operator",
    api: false,
    note: "Indirizzo del portale viaggi non verificato: inserisci il link dell'offerta quando la salvi",
  },
  {
    id: "easyjet-holidays",
    name: "easyJet holidays",
    kind: "tour-operator",
    url: "https://www.easyjet.com/ch-de/ferien",
    api: false,
    note: "Pacchetti con volo easyJet da ZRH, BSL, GVA e MXP",
  },
  { id: "tui", name: "TUI Suisse", kind: "tour-operator", url: "https://www.tui.ch", api: false },
  { id: "kuoni", name: "Kuoni / DERTOUR Suisse", kind: "tour-operator", url: "https://www.kuoni.ch", api: false },
  { id: "lastminute", name: "lastminute.ch", kind: "ota", url: "https://www.lastminute.ch", api: false },
  { id: "ebookers", name: "ebookers.ch", kind: "ota", url: "https://www.ebookers.ch", api: false },
  {
    id: "reka",
    name: "Reka",
    kind: "rental",
    url: "https://reka.ch",
    api: false,
    note: "Villaggi e appartamenti per famiglie, utile con Reka-Check",
  },
  { id: "interhome", name: "Interhome", kind: "rental", url: "https://www.interhome.ch", api: false },
  { id: "holidaycheck", name: "HolidayCheck", kind: "ota", url: "https://www.holidaycheck.ch", api: false },
  { id: "other", name: "Altro / agenzia viaggi", kind: "tour-operator", api: false },
];

export const providerName = (id: string) => PROVIDERS.find((p) => p.id === id)?.name ?? id;
