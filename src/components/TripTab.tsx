"use client";
import { useState } from "react";
import { DESTINATION_PRESETS } from "@/lib/airports";
import { encodeShare, useStore } from "@/lib/store";
import type { SplitMode, Trip } from "@/lib/types";
import { Notice, num, Section } from "./ui";

const SPLIT_LABELS: Record<SplitMode, string> = {
  equal: "50% per famiglia",
  perPerson: "In base alle persone",
  perAdult: "In base agli adulti",
  custom: "Quote personalizzate",
};

export function TripTab() {
  const { trip, families, packages, updateTrip, reset } = useStore();
  const set = (p: Partial<Trip>) => updateTrip(p);
  const [shareMsg, setShareMsg] = useState("");
  const today = new Date().toISOString().slice(0, 10);

  const share = async () => {
    const code = encodeShare({ v: 1, families, trip, packages });
    const url = `${location.origin}/#share=${code}`;
    try {
      if (navigator.share) await navigator.share({ title: trip.name, text: "Il nostro viaggio insieme", url });
      else {
        await navigator.clipboard.writeText(url);
        setShareMsg("Link copiato: invialo all'altra famiglia.");
      }
    } catch {
      setShareMsg(url);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title="Destinazione e date">
        <div className="space-y-4">
          <div>
            <label className="label" htmlFor="trip-name">Nome del viaggio</label>
            <input id="trip-name" className="input" value={trip.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} />
          </div>
          <div>
            <span className="label">Idee family-friendly</span>
            <div className="flex flex-wrap gap-2">
              {DESTINATION_PRESETS.map((d) => (
                <button
                  key={d.label}
                  type="button"
                  className={trip.destinationAirport === d.airport ? "chip-on" : "chip-off"}
                  onClick={() => set({ destinationAirport: d.airport, stayQuery: d.stayQuery })}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="dest">Aeroporto di arrivo</label>
              <input
                id="dest"
                className="input uppercase"
                placeholder="PMI"
                value={trip.destinationAirport}
                onChange={(e) => set({ destinationAirport: e.target.value.toUpperCase().replace(/[^A-Z,]/g, "") })}
              />
              <p className="mt-1 text-xs text-slate-500">Codice IATA, anche più di uno: OLB,CAG</p>
            </div>
            <div>
              <label className="label" htmlFor="stayq">Località alloggio</label>
              <input id="stayq" className="input" placeholder="Alcúdia, Maiorca" value={trip.stayQuery} onChange={(e) => set({ stayQuery: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="d1">Andata</label>
              <input id="d1" type="date" min={today} className="input" value={trip.departDate} onChange={(e) => set({ departDate: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="d2">Ritorno</label>
              <input id="d2" type="date" min={trip.departDate || today} className="input" value={trip.returnDate} onChange={(e) => set({ returnDate: e.target.value })} />
            </div>
          </div>
        </div>
      </Section>

      <Section title="Preferenze di ricerca">
        <div className="space-y-4">
          <label className="flex items-center justify-between gap-3">
            <span>
              <span className="block font-medium">Partire tutti dallo stesso aeroporto</span>
              <span className="text-sm text-slate-500">Se disattivo, ogni famiglia può partire dall&apos;aeroporto più conveniente</span>
            </span>
            <input type="checkbox" className="h-6 w-6 accent-brand-600" checked={trip.sameAirport} onChange={(e) => set({ sameAirport: e.target.checked })} />
          </label>

          <div>
            <label className="label" htmlFor="stops">Scali</label>
            <select id="stops" className="input" value={trip.maxStops} onChange={(e) => set({ maxStops: Number(e.target.value) as Trip["maxStops"] })}>
              <option value={1}>Solo voli diretti</option>
              <option value={2}>Massimo 1 scalo</option>
              <option value={3}>Massimo 2 scali</option>
              <option value={0}>Qualsiasi</option>
            </select>
          </div>

          <div>
            <span className="label">Tipo di alloggio</span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["both", "Hotel e case"],
                  ["hotel", "Hotel / resort"],
                  ["rental", "Case / appartamenti"],
                ] as const
              ).map(([k, l]) => (
                <button key={k} type="button" className={trip.stayKind === k ? "chip-on" : "chip-off"} onClick={() => set({ stayKind: k })}>
                  {l}
                </button>
              ))}
            </div>
          </div>

          {trip.stayKind !== "hotel" && (
            <div>
              <label className="label" htmlFor="beds">Camere da letto minime (case vacanza)</label>
              <input id="beds" className="input" inputMode="numeric" value={trip.minBedrooms} onChange={(e) => set({ minBedrooms: Math.min(10, num(e.target.value)) })} />
            </div>
          )}

          <div>
            <label className="label" htmlFor="split">Divisione delle spese comuni (alloggio, pacchetti condivisi)</label>
            <select id="split" className="input" value={trip.splitMode} onChange={(e) => set({ splitMode: e.target.value as SplitMode })}>
              {Object.entries(SPLIT_LABELS).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
            {trip.splitMode === "custom" && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {families.map((f) => (
                  <label key={f.id} className="text-sm">
                    {f.name} (%)
                    <input
                      className="input mt-1"
                      inputMode="numeric"
                      value={trip.customShares?.[f.id] ?? 50}
                      onChange={(e) => set({ customShares: { ...trip.customShares, [f.id]: Math.min(100, num(e.target.value)) } })}
                    />
                  </label>
                ))}
              </div>
            )}
            <p className="mt-1 text-xs text-slate-500">Voli e trasferimenti restano a carico di ciascuna famiglia.</p>
          </div>
        </div>
      </Section>

      <Section title="Condividi con l'altra famiglia" subtitle="Il link contiene famiglie, viaggio e offerte salvate. Non passa da nessun server.">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={share}>Condividi link</button>
          <button
            type="button"
            className="btn-ghost text-rose-700"
            onClick={() => {
              if (confirm("Cancellare tutti i dati salvati su questo dispositivo?")) reset();
            }}
          >
            Cancella dati
          </button>
        </div>
        {shareMsg && <div className="mt-3 break-all"><Notice tone="ok">{shareMsg}</Notice></div>}
      </Section>
    </div>
  );
}
