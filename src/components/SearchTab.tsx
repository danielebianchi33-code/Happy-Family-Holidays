"use client";
import { useEffect, useMemo, useState } from "react";
import { buildCombos } from "@/lib/combine";
import { PROVIDERS, providerName } from "@/lib/providers";
import { runSearch, validateTripForSearch } from "@/lib/search";
import { useStore } from "@/lib/store";
import { ComboCard } from "./ComboCard";
import { PackageForm } from "./PackageForm";
import { dateTime, money, Notice, num, Section } from "./ui";

interface Status {
  liveSearch: boolean;
  accessCodeRequired: boolean;
}

export function SearchTab({ goTo }: { goTo: (tab: string) => void }) {
  const s = useStore();
  const { trip, families, flights, stays, packages } = s;
  const [status, setStatus] = useState<Status>();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<[number, number]>([0, 0]);
  const [errors, setErrors] = useState<string[]>([]);
  const [kindFilter, setKindFilter] = useState<"all" | "diy" | "package">("all");
  const [maxTotal, setMaxTotal] = useState("");
  const [showForm, setShowForm] = useState<string | null>(null);
  const [shown, setShown] = useState(12);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus({ liveSearch: false, accessCodeRequired: false }));
  }, []);

  const combos = useMemo(
    () => buildCombos({ families, trip, flights, stays, packages }),
    [families, trip, flights, stays, packages],
  );
  const visible = combos.filter(
    (c) => (kindFilter === "all" || c.kind === kindFilter) && (!num(maxTotal) || c.total <= num(maxTotal)),
  );
  const cheapest = combos[0]?.total ?? 0;
  const tripErrors = validateTripForSearch(trip, families);

  const search = async () => {
    setBusy(true);
    setErrors([]);
    try {
      const r = await runSearch(trip, families, s.accessCode, (d, t) => setProgress([d, t]));
      s.setResults({ flights: r.flights, stays: r.stays, at: new Date().toISOString() });
      setErrors(r.errors);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Section
        title="Ricerca automatica voli + alloggi"
        subtitle={`${trip.destinationAirport || "—"} · ${trip.departDate || "?"} → ${trip.returnDate || "?"} · partenze da ${[...new Set(families.flatMap((f) => f.airports))].join(", ")}`}
      >
        {status && !status.liveSearch && (
          <Notice tone="warn">
            Ricerca automatica non attiva: il server non ha una chiave SerpApi (Google Flights / Google Hotels). Puoi comunque usare i portali qui sotto e salvare le offerte trovate: il confronto funziona lo stesso.
          </Notice>
        )}
        {status?.accessCodeRequired && (
          <div className="mt-3">
            <label className="label" htmlFor="code">Codice di accesso alla ricerca</label>
            <input id="code" className="input" type="password" value={s.accessCode} onChange={(e) => s.setAccessCode(e.target.value)} />
          </div>
        )}
        {tripErrors.length > 0 && (
          <div className="mt-3 space-y-2">
            <Notice tone="info">
              Completa prima i dati del viaggio:
              <ul className="ml-4 list-disc">{tripErrors.map((e) => <li key={e}>{e}</li>)}</ul>
            </Notice>
            <button type="button" className="btn-ghost" onClick={() => goTo("trip")}>Vai al viaggio</button>
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !status?.liveSearch || tripErrors.length > 0}
            onClick={search}
          >
            {busy ? `Ricerca in corso… ${progress[0]}/${progress[1]}` : "🔎 Cerca le migliori combinazioni"}
          </button>
          {s.lastSearchAt && (
            <span className="text-sm text-slate-500">
              Ultima ricerca {dateTime(s.lastSearchAt)} · {flights.length} voli · {stays.length} alloggi
            </span>
          )}
        </div>
        {errors.length > 0 && (
          <div className="mt-3">
            <Notice tone="error">
              Alcune ricerche non sono riuscite:
              <ul className="ml-4 list-disc">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
            </Notice>
          </div>
        )}
      </Section>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold">Combinazioni ({visible.length})</h2>
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["all", "Tutte"],
              ["diy", "Volo + alloggio"],
              ["package", "Pacchetti"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" className={kindFilter === k ? "chip-on" : "chip-off"} onClick={() => setKindFilter(k)}>
              {l}
            </button>
          ))}
          <input className="input !w-36 !py-1.5" inputMode="decimal" placeholder="Max totale CHF" value={maxTotal} onChange={(e) => setMaxTotal(e.target.value)} aria-label="Totale massimo" />
          {s.compare.length > 0 && (
            <button type="button" className="btn-primary !py-1.5" onClick={() => goTo("compare")}>Confronta ({s.compare.length})</button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="card p-8 text-center text-slate-500">
          Nessuna combinazione ancora. Avvia la ricerca automatica o salva un&apos;offerta da un portale.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.slice(0, shown).map((c) => (
            <ComboCard key={c.id} combo={c} families={families} rank={combos.indexOf(c) + 1} cheapest={cheapest} />
          ))}
        </div>
      )}
      {visible.length > shown && (
        <button type="button" className="btn-ghost w-full" onClick={() => setShown(shown + 12)}>
          Mostra altre ({visible.length - shown})
        </button>
      )}
      <Section
        title="Portali senza ricerca automatica"
        subtitle="Tour operator e vendite flash non offrono API pubbliche: apri il sito, poi salva qui l'offerta per confrontarla."
      >
        <ul className="grid gap-2 sm:grid-cols-2">
          {PROVIDERS.filter((p) => !p.api && p.id !== "other").map((p) => {
            const href = p.deepLink?.(trip, families) ?? p.url;
            return (
              <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl p-3 ring-1 ring-slate-200">
                <div className="min-w-0">
                  <p className="font-medium">{p.name}</p>
                  {p.note && <p className="text-xs text-slate-500">{p.note}</p>}
                </div>
                <div className="flex flex-none gap-1">
                  {href && (
                    <a className="btn-ghost !px-3 !py-2 text-sm" href={href} target="_blank" rel="noopener noreferrer">Apri ↗</a>
                  )}
                  <button type="button" className="btn-ghost !px-3 !py-2 text-sm" onClick={() => setShowForm(p.id)}>+ Offerta</button>
                </div>
              </li>
            );
          })}
        </ul>
        <button type="button" className="btn-ghost mt-3" onClick={() => setShowForm("other")}>+ Offerta da agenzia o altro sito</button>
        {showForm && (
          <div className="mt-4 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">Nuova offerta · {providerName(showForm)}</h3>
              <button type="button" className="text-slate-500" onClick={() => setShowForm(null)} aria-label="Chiudi">✕</button>
            </div>
            <PackageForm key={showForm} initialProvider={showForm} onDone={() => setShowForm(null)} />
          </div>
        )}
        {packages.length > 0 && (
          <div className="mt-4">
            <h3 className="mb-2 text-sm font-semibold text-slate-600">Offerte salvate ({packages.length})</h3>
            <ul className="space-y-1 text-sm">
              {packages.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                  <span className="min-w-0 truncate">
                    {providerName(p.providerId)} · {p.title} · {money(p.totalPrice, p.currency)}
                  </span>
                  <button type="button" className="text-rose-600" onClick={() => s.removePackage(p.id)} aria-label={`Elimina ${p.title}`}>Elimina</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>

    </div>
  );
}
