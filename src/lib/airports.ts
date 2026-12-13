/** Aeroporti di partenza supportati. ZRH e MXP sono quelli richiesti; gli altri sono facoltativi. */
export const AIRPORTS = [
  { code: "ZRH", name: "Zurigo", primary: true },
  { code: "MXP", name: "Milano Malpensa", primary: true },
  { code: "LIN", name: "Milano Linate", primary: false },
  { code: "BGY", name: "Bergamo Orio al Serio", primary: false },
  { code: "BSL", name: "Basilea EuroAirport", primary: false },
  { code: "GVA", name: "Ginevra", primary: false },
] as const;

export const PRIMARY_AIRPORTS = AIRPORTS.filter((a) => a.primary).map((a) => a.code);

export function airportName(code: string) {
  return AIRPORTS.find((a) => a.code === code)?.name ?? code;
}

/**
 * Destinazioni family-friendly come scorciatoie di compilazione.
 * Contengono solo luogo e aeroporto: nessun prezzo.
 */
export const DESTINATION_PRESETS = [
  { label: "Maiorca (Alcúdia)", airport: "PMI", stayQuery: "Alcúdia, Maiorca" },
  { label: "Sardegna nord (Olbia)", airport: "OLB", stayQuery: "San Teodoro, Sardegna" },
  { label: "Puglia (Salento)", airport: "BDS", stayQuery: "Otranto, Puglia" },
  { label: "Creta (Chersonissos)", airport: "HER", stayQuery: "Hersonissos, Creta" },
  { label: "Tenerife sud", airport: "TFS", stayQuery: "Costa Adeje, Tenerife" },
  { label: "Algarve", airport: "FAO", stayQuery: "Albufeira, Algarve" },
  { label: "Sicilia (Cefalù)", airport: "PMO", stayQuery: "Cefalù, Sicilia" },
  { label: "Costa Brava", airport: "BCN,GRO", stayQuery: "Lloret de Mar, Costa Brava" },
] as const;
