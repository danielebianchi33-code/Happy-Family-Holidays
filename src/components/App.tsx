"use client";
import { useEffect, useState } from "react";
import { decodeShare, useStore } from "@/lib/store";
import { headcount } from "@/lib/split";
import { CompareTab } from "./CompareTab";
import { FamiliesTab } from "./FamiliesTab";
import { SearchTab } from "./SearchTab";
import { TripTab } from "./TripTab";
import { Notice } from "./ui";

const TABS = [
  { id: "families", label: "Famiglie", icon: "👨‍👩‍👧‍👦" },
  { id: "trip", label: "Viaggio", icon: "🗺️" },
  { id: "search", label: "Offerte", icon: "🔎" },
  { id: "compare", label: "Confronto", icon: "⚖️" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function App() {
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState<TabId>("families");
  const [importMsg, setImportMsg] = useState<{ tone: "ok" | "error"; text: string }>();
  const { families, trip, compare, importShared } = useStore();

  useEffect(() => {
    setMounted(true);
    const m = /#share=(.+)$/.exec(location.hash);
    if (m) {
      const data = decodeShare(m[1]);
      if (data) {
        importShared(data);
        setImportMsg({ tone: "ok", text: `Viaggio “${data.trip.name}” importato dal link condiviso.` });
        setTab("search");
      } else setImportMsg({ tone: "error", text: "Il link di condivisione non è valido o è danneggiato." });
      history.replaceState(null, "", location.pathname);
    }
  }, [importShared]);

  if (!mounted) return <div className="p-8 text-center text-slate-400">Caricamento…</div>;

  const hc = headcount(families);
  const goTo = (t: string) => setTab(t as TabId);

  return (
    <div className="mx-auto min-h-dvh max-w-6xl pb-24 sm:pb-8">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Happy Family Holidays</p>
            <h1 className="truncate text-xl font-bold text-slate-900">{trip.name}</h1>
            <p className="text-sm text-slate-500">
              {families.map((f) => f.name).join(" & ")} · {hc.adults} adulti, {hc.children} bambini
            </p>
          </div>
        </div>
        <nav className="mt-3 hidden gap-1 sm:flex" aria-label="Sezioni">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-current={tab === t.id ? "page" : undefined}
              className={tab === t.id ? "chip-on" : "chip-off"}
              onClick={() => setTab(t.id)}
            >
              {t.icon} {t.label}
              {t.id === "compare" && compare.length > 0 ? ` (${compare.length})` : ""}
            </button>
          ))}
        </nav>
      </header>

      <main className="space-y-4 p-4">
        {importMsg && <Notice tone={importMsg.tone}>{importMsg.text}</Notice>}
        {tab === "families" && <FamiliesTab />}
        {tab === "trip" && <TripTab />}
        {tab === "search" && <SearchTab goTo={goTo} />}
        {tab === "compare" && <CompareTab goTo={goTo} />}
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] sm:hidden"
        aria-label="Sezioni"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={tab === t.id ? "page" : undefined}
            className={`flex flex-col items-center py-2 text-xs font-medium ${tab === t.id ? "text-brand-700" : "text-slate-500"}`}
            onClick={() => setTab(t.id)}
          >
            <span className="text-xl" aria-hidden>{t.icon}</span>
            {t.label}
            {t.id === "compare" && compare.length > 0 ? ` (${compare.length})` : ""}
          </button>
        ))}
      </nav>
    </div>
  );
}
