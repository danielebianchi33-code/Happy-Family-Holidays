import { describe, expect, it, vi } from "vitest";
import { mapFlights, mapStays, nightsBetween, passengerMix, searchStays } from "@/lib/serpapi";

describe("passengerMix", () => {
  it("classifica per età secondo Google Flights", () => {
    expect(passengerMix(2, [0, 1, 5, 11, 12, 15])).toEqual({ adults: 4, children: 2, infants_on_lap: 2 });
  });
});

// Struttura di risposta ridotta, conforme alla documentazione SerpApi.
const flightsBody = {
  search_metadata: { google_flights_url: "https://www.google.com/travel/flights?x" },
  best_flights: [
    {
      flights: [
        { departure_airport: { id: "ZRH", time: "2027-07-10 07:00" }, arrival_airport: { id: "PMI", time: "2027-07-10 09:00" }, airline: "Edelweiss", flight_number: "WK 1" },
      ],
      layovers: [],
      total_duration: 120,
      price: 1234,
    },
  ],
  other_flights: [{ flights: [], price: 10 }, { flights: [{ airline: "X" }] /* senza prezzo: scartato */ }],
};

describe("mapFlights", () => {
  it("mappa gli itinerari con prezzo e scarta quelli incompleti", () => {
    const r = mapFlights(flightsBody, { familyId: "A", origin: "ZRH", currency: "CHF", fetchedAt: "t" });
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ price: 1234, stops: 0, origin: "ZRH", airlines: ["Edelweiss"], bookingUrl: flightsBody.search_metadata.google_flights_url });
  });
});

describe("mapStays", () => {
  const body = {
    properties: [
      { type: "vacation rental", name: "Villa", property_token: "t1", total_rate: { extracted_lowest: 2100 }, rate_per_night: { extracted_lowest: 300 }, essential_info: ["Ospita 8", "4 bedrooms"], prices: [{ source: "Booking.com", rate_per_night: { extracted_lowest: 310 } }] },
      { type: "hotel", name: "Hotel solo notte", property_token: "t2", rate_per_night: { extracted_lowest: 200 } },
      { type: "hotel", name: "Senza prezzo", property_token: "t3" },
    ],
  };
  it("usa il totale della fonte, altrimenti notte x notti; scarta senza prezzo", () => {
    const r = mapStays(body, { currency: "CHF", fetchedAt: "t", nights: 7 });
    expect(r.map((s) => s.totalPrice)).toEqual([2100, 1400]);
    expect(r[0]).toMatchObject({ kind: "rental", bedrooms: 4, offers: [{ source: "Booking.com", pricePerNight: 310 }] });
  });
  it("nightsBetween", () => expect(nightsBetween("2027-07-10", "2027-07-17")).toBe(7));
});

describe("searchStays", () => {
  it("invia i parametri corretti e limita le età dei bambini a 1-17", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ properties: [] }), { status: 200 }));
    await searchStays(
      { query: "Alcudia", checkIn: "2027-07-10", checkOut: "2027-07-17", adults: 4, childrenAges: [0, 8], currency: "CHF", kind: "rental", minBedrooms: 3 },
      "KEY",
      fetchMock,
    );
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.searchParams.get("engine")).toBe("google_hotels");
    expect(url.searchParams.get("children_ages")).toBe("1,8");
    expect(url.searchParams.get("vacation_rentals")).toBe("true");
    expect(url.searchParams.get("bedrooms")).toBe("3");
  });
  it("trasforma gli errori della fonte in ProviderError", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "Invalid API key." }), { status: 401 }));
    await expect(
      searchStays({ query: "x y", checkIn: "2027-07-10", checkOut: "2027-07-17", adults: 2, childrenAges: [], currency: "CHF", kind: "hotel", minBedrooms: 0 }, "BAD", fetchMock),
    ).rejects.toThrow(/Invalid API key/);
  });
});
