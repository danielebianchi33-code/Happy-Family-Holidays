"use client";
import { useMemo } from "react";
import { buildCombos } from "@/lib/combine";
import { providerName } from "@/lib/providers";
import { useStore } from "@/lib/store";
import type { Combo } from "@/lib/types";
import { duration, money } from "./ui";

/** Confronto affiancato di massimo 5 combinazioni. */
export function CompareTab({ goTo }: { goTo: (tab: string) => void }) {
  const { families, trip, flights, stays, packages, compare, toggleCompare } = useStore();
  const all = useMemo(() => buildCombos({ families, trip, flights, stays, packages, limit: 1000 }), [families, trip, flights, stays, packages]);
  const items = compare.map((id) => all.find((c) => c.id === id)).filter(Boolean) as Combo[];

  if (items.length === 0) {
    return (
      <div className="card p-8 text-center">
        <p className="text-slate-600">Seleziona fino a 5 combinazioni con “Confronta”.</p>
        <button type="button" className="btn-primary mt-4" onClick={() => goTo("search")}>Vai alle offerte</button>
      </div>
    );
  }

  const min = Math.min(...items.map((c) => c.total));
  const cur = trip.currency;
  const rows: { label: string; value: (c: Combo) => React.ReactNode }[] = [
    { label: "Totale gruppo", value: (c) => <span className={c.total === min ? "font-bold text-emerald-700" : "font-semibold"}>{money(c.total, cur)}</span> },
    ...families.map((f) => ({ label: `Quota ${f.name}`, value: (c: Combo) => money(c.shares[f.id] ?? 0, cur) })),
    { label: "Tipo", value: (c) => (c.kind === "package" ? "Pacchetto" : "Volo + alloggio") },
    ...families.map((f) => ({
      label: `Volo ${f.name}`,
      value: (c: Combo) => {
        const fl = c.parts.find((p) => p.familyId === f.id)?.flight;
        if (!fl) return c.packages?.find((p) => p.familyIds.includes(f.id))?.origin ? `Incluso, da ${c.packages.find((p) => p.familyIds.includes(f.id))?.origin}` : "Incluso / n.d.";
        return `${fl.origin} · ${fl.airlines.join(", ")} · ${fl.stops === 0 ? "diretto" : `${fl.stops} scali`} · ${duration(fl.totalMinutes)} · ${money(fl.price, cur)}`;
      },
    })),
    { label: "Alloggio", value: (c) => c.stay?.name ?? c.packages?.map((p) => p.title).join(" + ") },
    { label: "Prezzo alloggio", value: (c) => (c.stay ? money(c.stay.totalPrice, cur) : "Incluso") },
    { label: "Valutazione", value: (c) => (c.stay?.rating ? `★ ${c.stay.rating.toFixed(1)} (${c.stay.reviews ?? 0})` : "–") },
    { label: "Servizi", value: (c) => c.stay?.amenities.slice(0, 6).join(", ") || c.packages?.map((p) => p.notes).filter(Boolean).join(" · ") || "–" },
    { label: "Trasferimenti aeroporto", value: (c) => money(c.parts.reduce((a, p) => a + p.groundCost, 0), cur) },
    { label: "Avvisi", value: (c) => (c.warnings.length ? c.warnings.join(" · ") : "–") },
    { label: "Fonti", value: (c) => c.sources.map(providerName).join(", ") },
  ];

  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="sticky left-0 bg-white p-3 text-slate-500">Confronto</th>
            {items.map((c) => (
              <th key={c.id} className="p-3 align-top font-semibold">
                <span className="line-clamp-3">{c.label}</span>
                <button type="button" className="mt-1 block text-xs font-normal text-rose-600" onClick={() => toggleCompare(c.id)}>Rimuovi</button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-b border-slate-100 last:border-0">
              <th scope="row" className="sticky left-0 bg-white p-3 font-medium text-slate-500">{r.label}</th>
              {items.map((c) => (
                <td key={c.id} className="p-3 align-top">{r.value(c)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
