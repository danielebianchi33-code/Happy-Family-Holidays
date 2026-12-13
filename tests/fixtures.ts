import type { Family, FlightOption, StayOption, Trip } from "@/lib/types";

// Dati di test (non sono prezzi reali: servono solo a verificare i calcoli).
export const famA: Family = {
  id: "A", name: "Rossi", adults: 2, childrenAges: [4, 8], airports: ["ZRH", "MXP"],
  groundCost: { ZRH: 40, MXP: 120 }, groundMinutes: { ZRH: 30, MXP: 150 }, budget: 0,
};
export const famB: Family = {
  id: "B", name: "Bianchi", adults: 2, childrenAges: [1, 6], airports: ["ZRH", "MXP"],
  groundCost: { ZRH: 150, MXP: 20 }, groundMinutes: { ZRH: 180, MXP: 25 }, budget: 0,
};
export const trip: Trip = {
  name: "Test", currency: "CHF", destinationAirport: "PMI", stayQuery: "Alcudia",
  departDate: "2027-07-10", returnDate: "2027-07-17", sameAirport: false, maxStops: 2,
  stayKind: "both", minBedrooms: 3, splitMode: "equal",
};
export const flight = (familyId: string, origin: string, price: number, arrival = "2027-07-10 10:00"): FlightOption => ({
  id: `${familyId}-${origin}-${price}`, familyId, origin, price, currency: "CHF", stops: 0, totalMinutes: 100,
  outbound: [{ from: origin, to: "PMI", departure: "2027-07-10 08:00", arrival, airline: "X", flightNumber: "X1" }],
  airlines: ["X"], source: "test", fetchedAt: "2026-12-13T00:00:00Z",
});
export const stay = (id: string, totalPrice: number): StayOption => ({
  id, name: id, kind: "rental", totalPrice, currency: "CHF", amenities: [], offers: [], source: "test",
  fetchedAt: "2026-12-13T00:00:00Z",
});
