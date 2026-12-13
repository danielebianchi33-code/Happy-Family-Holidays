"use client";
import { AIRPORTS } from "@/lib/airports";
import { useStore } from "@/lib/store";
import type { Family } from "@/lib/types";
import { num, Section, Stepper } from "./ui";

function FamilyEditor({ family }: { family: Family }) {
  const update = useStore((s) => s.updateFamily);
  const set = (patch: Partial<Family>) => update(family.id, patch);

  const toggleAirport = (code: string) => {
    const has = family.airports.includes(code);
    set({ airports: has ? family.airports.filter((a) => a !== code) : [...family.airports, code] });
  };

  return (
    <Section title={family.name || "Famiglia"} subtitle={`${family.adults} adulti · ${family.childrenAges.length} bambini`}>
      <div className="space-y-5">
        <div>
          <label className="label" htmlFor={`name-${family.id}`}>Nome della famiglia</label>
          <input id={`name-${family.id}`} className="input" value={family.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="label !mb-0">Adulti</span>
          <Stepper label="adulti" value={family.adults} min={1} max={9} onChange={(adults) => set({ adults })} />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <span className="label !mb-0">Bambini ed età</span>
            <button
              type="button"
              className="text-sm font-semibold text-brand-700 disabled:opacity-40"
              disabled={family.childrenAges.length >= 8}
              onClick={() => set({ childrenAges: [...family.childrenAges, 5] })}
            >
              + Aggiungi bambino
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {family.childrenAges.length === 0 && <p className="text-sm text-slate-500">Nessun bambino</p>}
            {family.childrenAges.map((age, i) => (
              <div key={i} className="flex items-center gap-1 rounded-xl bg-slate-50 p-1 ring-1 ring-slate-200">
                <select
                  aria-label={`Età bambino ${i + 1}`}
                  className="rounded-lg bg-transparent px-2 py-1.5"
                  value={age}
                  onChange={(e) => set({ childrenAges: family.childrenAges.map((a, j) => (j === i ? Number(e.target.value) : a)) })}
                >
                  {Array.from({ length: 18 }, (_, n) => (
                    <option key={n} value={n}>{n === 0 ? "< 1 anno" : `${n} anni`}</option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label={`Rimuovi bambino ${i + 1}`}
                  className="px-2 text-slate-400 hover:text-rose-600"
                  onClick={() => set({ childrenAges: family.childrenAges.filter((_, j) => j !== i) })}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <p className="mt-1 text-xs text-slate-500">Le età servono per le tariffe aeree (bambini 2-11 anni, neonati sotto i 2) e per gli alloggi.</p>
        </div>

        <div>
          <span className="label">Aeroporti da cui potete partire</span>
          <div className="flex flex-wrap gap-2">
            {AIRPORTS.map((a) => (
              <button
                key={a.code}
                type="button"
                aria-pressed={family.airports.includes(a.code)}
                className={family.airports.includes(a.code) ? "chip-on" : "chip-off"}
                onClick={() => toggleAirport(a.code)}
              >
                {a.code} · {a.name}
              </button>
            ))}
          </div>
        </div>

        {family.airports.length > 0 && (
          <div>
            <span className="label">Come arrivate in aeroporto (andata e ritorno, tutta la famiglia)</span>
            <div className="space-y-2">
              {family.airports.map((ap) => (
                <div key={ap} className="grid grid-cols-[3.5rem_1fr_1fr] items-center gap-2">
                  <span className="font-semibold">{ap}</span>
                  <label className="relative">
                    <span className="sr-only">Costo trasferimento {ap}</span>
                    <input
                      className="input pr-12"
                      inputMode="decimal"
                      value={family.groundCost[ap] ?? 0}
                      onChange={(e) => set({ groundCost: { ...family.groundCost, [ap]: num(e.target.value) } })}
                    />
                    <span className="pointer-events-none absolute right-3 top-3 text-sm text-slate-400">CHF</span>
                  </label>
                  <label className="relative">
                    <span className="sr-only">Minuti di viaggio verso {ap}</span>
                    <input
                      className="input pr-12"
                      inputMode="numeric"
                      value={family.groundMinutes[ap] ?? 0}
                      onChange={(e) => set({ groundMinutes: { ...family.groundMinutes, [ap]: num(e.target.value) } })}
                    />
                    <span className="pointer-events-none absolute right-3 top-3 text-sm text-slate-400">min</span>
                  </label>
                </div>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-500">Treno, auto, parcheggio: il costo viene sommato al volo, così Zurigo e Milano si confrontano in modo equo.</p>
          </div>
        )}

        <div>
          <label className="label" htmlFor={`budget-${family.id}`}>Budget massimo della famiglia (CHF, facoltativo)</label>
          <input
            id={`budget-${family.id}`}
            className="input"
            inputMode="decimal"
            value={family.budget || ""}
            placeholder="es. 4000"
            onChange={(e) => set({ budget: num(e.target.value) })}
          />
        </div>
      </div>
    </Section>
  );
}

export function FamiliesTab() {
  const families = useStore((s) => s.families);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {families.map((f) => (
        <FamilyEditor key={f.id} family={f} />
      ))}
    </div>
  );
}
