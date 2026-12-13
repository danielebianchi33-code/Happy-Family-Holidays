# Happy Family Holidays

PWA per due famiglie che partono insieme in vacanza: cerca e confronta la **migliore combinazione volo + alloggio** partendo da **Zurigo (ZRH)** e **Milano Malpensa (MXP)** (opzionali LIN, BGY, BSL, GVA), includendo il costo per raggiungere l'aeroporto da casa e la divisione delle spese tra le famiglie.

## Cosa fa

| Funzione | Come |
| --- | --- |
| Profilo delle due famiglie | Adulti, età dei bambini, aeroporti possibili, costo e tempo per arrivare in aeroporto, budget |
| Ricerca voli reale | Google Flights via [SerpApi](https://serpapi.com/google-flights-api): una ricerca A/R per famiglia e aeroporto, con tariffe bambini/neonati corrette |
| Ricerca alloggi reale | Google Hotels via [SerpApi](https://serpapi.com/google-hotels-api): hotel e case vacanza per tutto il gruppo, con i prezzi dei singoli portali (Booking.com, Expedia, Hotels.com, sito ufficiale, ...) |
| Portali senza API | Voyage Privé, Hotelplan (ex Migros Ferien), ALDI SUISSE TOURS, Coop, easyJet holidays, TUI, Kuoni, lastminute.ch, ebookers, Reka, Interhome, HolidayCheck, agenzie: link al sito (Booking.com con ricerca precompilata) e modulo per salvare l'offerta trovata con prezzo, link e data |
| Motore di combinazione | Volo di ciascuna famiglia (anche da aeroporti diversi) + alloggio condiviso + trasferimenti, oppure pacchetti; ordinati per totale, con quota per famiglia e avvisi (budget superato, arrivi distanti) |
| Confronto | Fino a 5 combinazioni affiancate |
| Condivisione | Link con i dati compressi nel frammento `#` (non transita da alcun server) |
| PWA | Installabile, app shell offline, dati salvati sul dispositivo |

### Regole sui dati
- **Nessun prezzo inventato**: ogni prezzo mostra fonte e data di aggiornamento; gli itinerari o alloggi senza prezzo vengono scartati.
- I prezzi sono indicativi e vanno confermati sul portale prima di prenotare. Per gli hotel va verificato che il prezzo copra camere sufficienti per entrambe le famiglie.
- Nessuna prenotazione viene effettuata dall'app.

### Perché non tutti i portali sono interrogati in automatico
Voyage Privé, Hotelplan, ALDI SUISSE TOURS, Coop, TUI ecc. **non offrono API di ricerca pubbliche** e i loro termini d'uso vietano lo scraping. L'app li integra quindi con link diretti e salvataggio manuale dell'offerta, che entra nello stesso confronto. Booking.com, Expedia e gli altri OTA sono già coperti dai prezzi di Google Hotels. Le API "self-service" di Amadeus sono state chiuse nel 2026, per questo si usa SerpApi.

## Avvio locale

```bash
npm install
cp .env.example .env.local   # inserisci SERPAPI_API_KEY
npm run dev                  # http://localhost:3000
```

Senza `SERPAPI_API_KEY` l'app funziona comunque (famiglie, portali, offerte manuali, confronto); la ricerca automatica appare disattivata con un messaggio chiaro.

### Account demo
Non servono account: i dati restano nel browser. Per provare: compila le famiglie, scegli una destinazione tra le idee (es. Maiorca), inserisci le date e premi "Cerca le migliori combinazioni".

## Variabili d'ambiente

| Variabile | Obbligatoria | Descrizione |
| --- | --- | --- |
| `SERPAPI_API_KEY` | per la ricerca automatica | Chiave SerpApi (piano gratuito con quota mensile limitata) |
| `APP_ACCESS_CODE` | consigliata in produzione | Codice richiesto dalle API di ricerca, così estranei non consumano i crediti |
| `RATE_LIMIT_PER_HOUR` | no (30) | Ricerche per IP all'ora |
| `SEARCH_CACHE_MINUTES` | no (180) | Cache dei risultati per contenere i costi |

Una ricerca completa costa `(aeroporti famiglia 1 + aeroporti famiglia 2) + 2` chiamate SerpApi (6 con ZRH+MXP e hotel+case).

## Test

```bash
npm test        # unit test: ripartizione spese, motore combinazioni, mapping SerpApi, validazione, link condivisione
npm run lint    # type check
npm run build
```

## Deployment (Vercel)
1. Importa il repository su Vercel. Il file `vercel.json` imposta il framework su Next.js anche se il progetto è stato importato quando il repository era ancora vuoto (in quel caso Vercel sceglie "Other" e il sito risponde 404).
2. Imposta `SERPAPI_API_KEY` e `APP_ACCESS_CODE` nelle Environment Variables.
3. Deploy. L'app è installabile da Safari/Chrome ("Aggiungi a schermata Home").

Documentazione tecnica e API: [docs/ARCHITETTURA.md](docs/ARCHITETTURA.md).
