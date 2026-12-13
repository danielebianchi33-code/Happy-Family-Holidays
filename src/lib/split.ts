import type { Family, SplitMode } from "./types";

/**
 * Restituisce le frazioni (somma = 1) con cui ripartire una spesa condivisa.
 * - equal:     50% per famiglia (o 1/n)
 * - perPerson: in base al numero di partecipanti (bambini inclusi)
 * - perAdult:  in base al numero di adulti
 * - custom:    percentuali indicate dall'utente (normalizzate)
 */
export function splitWeights(
  families: Family[],
  mode: SplitMode,
  customShares?: Record<string, number>,
): Record<string, number> {
  if (families.length === 0) return {};
  const raw: Record<string, number> = {};
  for (const f of families) {
    switch (mode) {
      case "perPerson":
        raw[f.id] = f.adults + f.childrenAges.length;
        break;
      case "perAdult":
        raw[f.id] = f.adults;
        break;
      case "custom":
        raw[f.id] = Math.max(0, customShares?.[f.id] ?? 0);
        break;
      default:
        raw[f.id] = 1;
    }
  }
  const sum = Object.values(raw).reduce((a, b) => a + b, 0);
  if (sum <= 0) {
    // Dati incoerenti (es. quote personalizzate tutte a zero): ripiego sul 50/50.
    return Object.fromEntries(families.map((f) => [f.id, 1 / families.length]));
  }
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v / sum]));
}

/** Ripartisce un importo arrotondando ai centesimi senza perdere centesimi. */
export function splitAmount(amount: number, weights: Record<string, number>): Record<string, number> {
  const ids = Object.keys(weights);
  const cents = Math.round(amount * 100);
  const result: Record<string, number> = {};
  let assigned = 0;
  ids.forEach((id, i) => {
    const c = i === ids.length - 1 ? cents - assigned : Math.round(cents * weights[id]);
    assigned += c;
    result[id] = c / 100;
  });
  return result;
}

/** Totale persone. */
export function headcount(families: Family[]) {
  const adults = families.reduce((a, f) => a + f.adults, 0);
  const children = families.reduce((a, f) => a + f.childrenAges.length, 0);
  return { adults, children, total: adults + children };
}
