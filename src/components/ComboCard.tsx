"use client";
import { providerName } from "@/lib/providers";
import { useStore } from "@/lib/store";
import type { Combo, Family } from "@/lib/types";
import { dateTime, duration, money } from "./ui";

export function ComboCard({ combo, families, rank, cheapest }: { combo: Combo; families: Family[]; rank: number; cheapest: number }) {
  const { compare, toggleCompare, trip } = useStore();
  const selected = compare.includes(combo.id);
  const cur = trip.currency;
  const extra = combo.total - cheapest;
  const fetched = [
    ...combo.parts.map((p) => p.flight?.fetchedAt),
    combo.stay?.fetchedAt,
    ...(combo.packages ?? []).map((p) => p.fetchedAt),
  ].filter(Boolean) as string[];
  const oldest = fetched.sort()[0];

  return (
    <article className={`card overflow-hidden ${selected ? "ring-2 ring-brand-500" : ""}`}>
      <div className="flex gap-3 p-4">
        {combo.stay?.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={combo.stay.thumbnail} alt="" className="h-20 w-20 flex-none rounded-xl object-cover" loading="lazy" referrerPolicy="no-referrer" />
        ) : (
          <div className="flex h-20 w-20 flex-none items-center justify-center rounded-xl bg-brand-50 text-3xl">{combo.kind === "package" ? "🧳" : "🏖️"}</div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="badge bg-slate-100 text-slate-700">#{rank}</span>
            <span className={`badge ${combo.kind === "package" ? "bg-violet-100 text-violet-800" : "bg-brand-100 text-brand-700"}`}>
              {combo.kind === "package" ? "Pacchetto" : "Volo + alloggio"}
            </span>
            {rank === 1 && <span className="badge bg-amber-100 text-amber-800">Più conveniente</span>}
          </div>
          <h3 className="mt-1 line-clamp-2 font-semibold text-slate-900">{combo.label}</h3>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{money(combo.total, cur)}</span>
            <span className="text-sm text-slate-500">totale gruppo</span>
          </div>
          {extra > 0 && <p className="text-xs text-slate-500">+{money(extra, cur)} rispetto alla più economica</p>}
        </div>
      </div>

      <div className="grid gap-2 border-t border-slate-100 bg-slate-50/60 p-4 text-sm sm:grid-cols-2">
        {families.map((f) => {
          const part = combo.parts.find((p) => p.familyId === f.id);
          const fl = part?.flight;
          return (
            <div key={f.id} className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
              <div className="flex justify-between font-semibold">
                <span>{f.name}</span>
                <span>{money(combo.shares[f.id] ?? 0, cur)}</span>
              </div>
              {fl && (
                <p className="mt-1 text-slate-600">
                  ✈️ {fl.origin} → {fl.outbound.at(-1)?.to} · {fl.airlines.join(", ")} · {fl.stops === 0 ? "diretto" : `${fl.stops} scal${fl.stops > 1 ? "i" : "o"}`} · {duration(fl.totalMinutes)}
                  <br />
                  <span className="text-slate-500">
                    Partenza {fl.outbound[0]?.departure.slice(11)} · volo A/R {money(fl.price, cur)}
                  </span>
                </p>
              )}
              {part && part.groundCost > 0 && <p className="text-slate-500">🚆 Trasferimento aeroporto {money(part.groundCost, cur)}</p>}
            </div>
          );
        })}
      </div>

      {combo.stay && (
        <div className="border-t border-slate-100 p-4 text-sm">
          <p className="font-medium">
            🏠 {combo.stay.kind === "rental" ? "Casa vacanza" : "Hotel"} · {money(combo.stay.totalPrice, cur)} soggiorno
            {combo.stay.pricePerNight ? ` (${money(combo.stay.pricePerNight, cur)}/notte)` : ""}
          </p>
          <p className="text-slate-500">
            {combo.stay.rating ? `★ ${combo.stay.rating.toFixed(1)} (${combo.stay.reviews ?? 0} recensioni)` : "Nessuna valutazione"}
            {combo.stay.bedrooms ? ` · ${combo.stay.bedrooms} camere` : ""}
            {combo.stay.hotelClass ? ` · ${combo.stay.hotelClass}★` : ""}
          </p>
          {combo.stay.offers.length > 0 && (
            <p className="mt-1 text-slate-500">
              Prezzi per notte: {combo.stay.offers.slice(0, 5).map((o) => `${o.source}${o.pricePerNight ? ` ${money(o.pricePerNight, cur)}` : ""}`).join(" · ")}
            </p>
          )}
          {combo.stay.kind === "hotel" && (
            <p className="mt-1 text-xs text-amber-700">Verifica sul portale che il prezzo copra camere sufficienti per entrambe le famiglie.</p>
          )}
        </div>
      )}

      {combo.packages && (
        <div className="border-t border-slate-100 p-4 text-sm">
          {combo.packages.map((p) => (
            <p key={p.id}>
              🧳 {providerName(p.providerId)} · {money(p.totalPrice, p.currency)} per{" "}
              {p.familyIds.map((id) => families.find((f) => f.id === id)?.name ?? "famiglia").join(" + ")}
              {p.origin ? ` · da ${p.origin}` : ""}
              {p.notes ? <span className="block text-slate-500">{p.notes}</span> : null}
            </p>
          ))}
        </div>
      )}

      {combo.warnings.length > 0 && (
        <ul className="space-y-1 border-t border-slate-100 px-4 py-3 text-sm text-amber-800">
          {combo.warnings.map((w) => (
            <li key={w}>⚠️ {w}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 p-4">
        <button
          type="button"
          className={selected ? "btn-primary" : "btn-ghost"}
          aria-pressed={selected}
          onClick={() => {
            if (!toggleCompare(combo.id)) alert("Puoi confrontare al massimo 5 combinazioni.");
          }}
        >
          {selected ? "✓ Nel confronto" : "Confronta"}
        </button>
        {combo.parts.map((p) => p.flight?.bookingUrl).filter((u, i, a) => u && a.indexOf(u) === i).slice(0, 1).map((u) => (
          <a key={u} className="btn-ghost" href={u} target="_blank" rel="noopener noreferrer">Voli ↗</a>
        ))}
        {combo.stay?.link && <a className="btn-ghost" href={combo.stay.link} target="_blank" rel="noopener noreferrer">Alloggio ↗</a>}
        {combo.packages?.filter((p) => p.url).map((p) => (
          <a key={p.id} className="btn-ghost" href={p.url} target="_blank" rel="noopener noreferrer nofollow">Offerta ↗</a>
        ))}
      </div>
      <p className="px-4 pb-3 text-xs text-slate-400">
        Fonti: {combo.sources.map(providerName).join(", ")}
        {oldest ? ` · aggiornato ${dateTime(oldest)}` : ""} · prezzi indicativi, da confermare al momento della prenotazione
      </p>
    </article>
  );
}
