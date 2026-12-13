"use client";
import { useState } from "react";
import { AIRPORTS } from "@/lib/airports";
import { PROVIDERS } from "@/lib/providers";
import { packageSchema } from "@/lib/schemas";
import { newId, useStore } from "@/lib/store";
import { Notice, num } from "./ui";

/** Salva un'offerta trovata su un portale senza API (prezzo, link, data in cui è stata vista). */
export function PackageForm({ initialProvider, onDone }: { initialProvider?: string; onDone?: () => void }) {
  const { families, trip, addPackage } = useStore();
  const [providerId, setProviderId] = useState(initialProvider ?? "voyage-prive");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [price, setPrice] = useState("");
  const [familyIds, setFamilyIds] = useState(families.map((f) => f.id));
  const [origin, setOrigin] = useState("ZRH");
  const [notes, setNotes] = useState("");
  const [seenOn, setSeenOn] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = packageSchema.safeParse({
      id: newId(),
      providerId,
      title,
      url: url.trim() || undefined,
      familyIds,
      totalPrice: num(price),
      currency: trip.currency,
      origin: origin || undefined,
      notes: notes.trim() || undefined,
      fetchedAt: seenOn,
    });
    if (!parsed.success) {
      setError(parsed.error.issues.map((i) => i.message).join(" · "));
      return;
    }
    addPackage(parsed.data);
    setTitle("");
    setUrl("");
    setPrice("");
    setNotes("");
    setError("");
    onDone?.();
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="pf-provider">Portale</label>
          <select id="pf-provider" className="input" value={providerId} onChange={(e) => setProviderId(e.target.value)}>
            {PROVIDERS.filter((p) => !p.api).map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="pf-title">Struttura / offerta</label>
          <input id="pf-title" className="input" required placeholder="Hotel Playa, 7 notti mezza pensione" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="pf-price">Prezzo totale ({trip.currency})</label>
          <input id="pf-price" className="input" required inputMode="decimal" placeholder="5480" value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="pf-origin">Aeroporto di partenza</label>
          <select id="pf-origin" className="input" value={origin} onChange={(e) => setOrigin(e.target.value)}>
            <option value="">Solo alloggio / non incluso</option>
            {AIRPORTS.map((a) => (
              <option key={a.code} value={a.code}>{a.code} · {a.name}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="pf-url">Link all&apos;offerta</label>
          <input id="pf-url" className="input" type="url" placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} />
        </div>
        <div>
          <span className="label">Il prezzo copre</span>
          <div className="flex flex-wrap gap-2">
            {families.map((f) => {
              const on = familyIds.includes(f.id);
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={on}
                  className={on ? "chip-on" : "chip-off"}
                  onClick={() => setFamilyIds(on ? familyIds.filter((x) => x !== f.id) : [...familyIds, f.id])}
                >
                  {f.name}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="pf-date">Prezzo visto il</label>
          <input id="pf-date" className="input" type="date" value={seenOn} onChange={(e) => setSeenOn(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="pf-notes">Note (trattamento, camere, condizioni)</label>
          <input id="pf-notes" className="input" maxLength={400} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <button type="submit" className="btn-primary w-full sm:w-auto">Salva offerta nel confronto</button>
    </form>
  );
}
