import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data nel formato AAAA-MM-GG");
const iata = z.string().regex(/^[A-Z]{3}$/, "Codice aeroporto IATA di 3 lettere");
const iataList = z.string().regex(/^[A-Z]{3}(,[A-Z]{3})*$/, "Uno o più codici IATA separati da virgola");
const currency = z.string().regex(/^[A-Z]{3}$/).default("CHF");
const ages = z.array(z.number().int().min(0).max(17)).max(10);

export const flightQuerySchema = z
  .object({
    familyId: z.string().min(1).max(64),
    origin: iata,
    destination: iataList,
    departDate: date,
    returnDate: date,
    adults: z.number().int().min(1).max(9),
    childrenAges: ages,
    currency,
    maxStops: z.number().int().min(0).max(3).default(0),
  })
  .refine((q) => q.returnDate > q.departDate, { message: "Il ritorno deve essere dopo la partenza" });

export const stayQuerySchema = z
  .object({
    query: z.string().trim().min(2).max(120),
    checkIn: date,
    checkOut: date,
    adults: z.number().int().min(1).max(20),
    childrenAges: z.array(z.number().int().min(0).max(17)).max(20),
    currency,
    kind: z.enum(["hotel", "rental"]),
    minBedrooms: z.number().int().min(0).max(10).default(0),
  })
  .refine((q) => q.checkOut > q.checkIn, { message: "Il check-out deve essere dopo il check-in" });

export type FlightQuery = z.infer<typeof flightQuerySchema>;
export type StayQuery = z.infer<typeof stayQuerySchema>;

/** Validazione dei dati ricevuti tramite link di condivisione (input non fidato). */
const money = z.number().finite().min(0).max(1_000_000);
const familySchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(60),
  adults: z.number().int().min(1).max(9),
  childrenAges: ages,
  airports: z.array(iata).min(1).max(6),
  groundCost: z.record(z.string(), money),
  groundMinutes: z.record(z.string(), z.number().min(0).max(2000)),
  budget: money,
});
const tripSchema = z.object({
  name: z.string().max(80),
  currency: z.string().regex(/^[A-Z]{3}$/),
  destinationAirport: z.string().max(40),
  stayQuery: z.string().max(120),
  departDate: z.string().max(10),
  returnDate: z.string().max(10),
  sameAirport: z.boolean(),
  maxStops: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  stayKind: z.enum(["hotel", "rental", "both"]),
  minBedrooms: z.number().int().min(0).max(10),
  splitMode: z.enum(["equal", "perPerson", "perAdult", "custom"]),
  customShares: z.record(z.string(), z.number().min(0).max(100)).optional(),
});
export const packageSchema = z.object({
  id: z.string().min(1).max(64),
  providerId: z.string().min(1).max(40),
  title: z.string().trim().min(2).max(140),
  url: z
    .string()
    .url()
    .refine((u) => u.startsWith("https://") || u.startsWith("http://"), "Solo link http(s)")
    .optional(),
  familyIds: z.array(z.string()).min(1).max(4),
  totalPrice: money.refine((n) => n > 0, "Prezzo maggiore di zero"),
  currency: z.string().regex(/^[A-Z]{3}$/),
  origin: iata.optional(),
  notes: z.string().max(400).optional(),
  addedBy: z.string().max(60).optional(),
  fetchedAt: z.string().max(40),
});
export const sharedStateSchema = z.object({
  v: z.literal(1),
  families: z.array(familySchema).min(1).max(4),
  trip: tripSchema,
  packages: z.array(packageSchema).max(100),
});
