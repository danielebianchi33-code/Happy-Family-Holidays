# Architettura

## Stack
- **Next.js 16 (App Router) + React 19 + TypeScript**, UI con **Tailwind CSS 4**, mobile-first.
- **PWA**: `public/manifest.webmanifest`, service worker `public/sw.js` (app shell offline; le API non sono mai servite da cache, così un prezzo vecchio non viene mostrato come attuale).
- **Stato** con Zustand persistito in `localStorage`: nessun dato delle famiglie (età dei bambini incluse) viene salvato su server. Minimizzazione dei dati: non si raccolgono nomi delle persone, solo il nome della famiglia e le età.
- **API server** (`src/app/api/*`): proxy verso SerpApi che tiene segreta la chiave, valida l'input con Zod, applica rate limit, cache e codice di accesso.

```
Browser (PWA)                      Server Next.js                 Fonti
┌───────────────────────┐  POST   ┌──────────────────────┐  HTTPS ┌──────────────────────┐
│ Famiglie / Viaggio    │────────▶│ /api/flights         │───────▶│ Google Flights       │
│ runSearch() parallela │         │ /api/stays           │───────▶│ Google Hotels        │
│ buildCombos()         │◀────────│ guard: Zod, limiti,  │        │ (via SerpApi)        │
│ Confronto, link share │         │ cache, access code   │        └──────────────────────┘
└──────────┬────────────┘         └──────────────────────┘
           │ link "Apri" + offerta salvata a mano
           ▼
  Voyage Privé, Hotelplan, ALDI SUISSE TOURS, Coop, TUI, Booking.com, ...
```

## Moduli
| File | Ruolo |
| --- | --- |
| `src/lib/types.ts` | Modello dati: `Family`, `Trip`, `FlightOption`, `StayOption`, `PackageOffer`, `Combo` |
| `src/lib/combine.ts` | Motore di combinazione (puro, testato) |
| `src/lib/split.ts` | Ripartizione: 50/50, per persone, per adulti, quote personalizzate |
| `src/lib/serpapi.ts` | Client e mapping delle risposte SerpApi |
| `src/lib/providers.ts` | Catalogo portali e deep link |
| `src/lib/schemas.ts` | Validazione input API e dati del link condiviso |
| `src/lib/search.ts` | Orchestrazione lato client delle ricerche in parallelo |
| `src/lib/store.ts` | Stato persistente, codifica/decodifica del link di condivisione |
| `src/lib/server/guard.ts` | Accesso, rate limit, cache, log JSON senza dati personali |

## Logica di combinazione
1. Per ogni (famiglia, aeroporto) si tiene il volo A/R più economico; costo = prezzo volo + trasferimento da casa.
2. Assegnazioni candidate: "tutti dallo stesso aeroporto" per ogni aeroporto comune e, se ammesso, "ogni famiglia dal suo aeroporto migliore".
3. Ogni assegnazione × ogni alloggio = una combinazione. Volo e trasferimento sono a carico della singola famiglia; l'alloggio si divide secondo la modalità scelta.
4. Pacchetti: quelli che coprono tutte le famiglie sono combinazioni a sé; quelli per singola famiglia vengono abbinati se hanno stesso portale e stesso titolo.
5. Ordinamento per totale; avvisi per budget superato e arrivi a più di 3 ore di distanza.

## API

### `GET /api/status`
`{ "liveSearch": boolean, "accessCodeRequired": boolean }`

### `POST /api/flights`
Header facoltativo `x-access-code`.
```json
{ "familyId": "uuid", "origin": "ZRH", "destination": "PMI", "departDate": "2027-07-10",
  "returnDate": "2027-07-17", "adults": 2, "childrenAges": [4, 8], "currency": "CHF", "maxStops": 2 }
```
Risposta `{ "flights": FlightOption[], "cached": boolean }`. `price` è il prezzo A/R della famiglia restituito da Google Flights.

### `POST /api/stays`
```json
{ "query": "Alcúdia, Maiorca", "checkIn": "2027-07-10", "checkOut": "2027-07-17", "adults": 4,
  "childrenAges": [4, 8, 1, 6], "currency": "CHF", "kind": "rental", "minBedrooms": 3 }
```
Risposta `{ "stays": StayOption[], "cached": boolean }`.

Errori: `400` input non valido, `401` codice di accesso errato o chiave SerpApi non valida, `429` limite superato, `502` errore della fonte, `503` ricerca non configurata (`code: "NO_API_KEY"`).

## Sicurezza e privacy
- Chiave API solo lato server; header di sicurezza (`X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`).
- Input validati con Zod (anche i dati importati da link condiviso, trattati come non fidati); link alle offerte limitati a http(s).
- I dati restano sul dispositivo; il link di condivisione usa il frammento `#`, mai inviato al server. "Cancella dati" elimina tutto.
- Nessun uso dei dati dei bambini oltre al calcolo di tariffe e capienza.

## Limiti noti e roadmap
- Cache e rate limit sono in memoria per istanza: con più istanze usare Redis/Upstash.
- La sincronizzazione tra dispositivi avviene via link; prossimo passo: spazio condiviso con Supabase (Auth + Postgres + Realtime) come da architettura di progetto.
- Possibili fonti aggiuntive con contratto: Booking.com Demand API, Expedia Rapid, Duffel (voli NDC), feed affiliati Awin di Voyage Privé/Hotelplan.
- Ricerca su date flessibili (±3 giorni) e più destinazioni in parallelo; avvisi di calo prezzo.
