import { describe, expect, it } from "vitest";
import { flightQuerySchema, packageSchema } from "@/lib/schemas";
import { decodeShare, encodeShare } from "@/lib/store";
import { famA, famB, trip } from "./fixtures";

describe("validazione input", () => {
  it("rifiuta IATA non valido e date invertite", () => {
    const base = { familyId: "A", origin: "ZRH", destination: "PMI", departDate: "2027-07-10", returnDate: "2027-07-17", adults: 2, childrenAges: [4] };
    expect(flightQuerySchema.safeParse(base).success).toBe(true);
    expect(flightQuerySchema.safeParse({ ...base, origin: "zurich" }).success).toBe(false);
    expect(flightQuerySchema.safeParse({ ...base, returnDate: "2027-07-01" }).success).toBe(false);
  });
  it("rifiuta link non http(s) nelle offerte", () => {
    const p = { id: "1", providerId: "tui", title: "Hotel", familyIds: ["A"], totalPrice: 100, currency: "CHF", fetchedAt: "2026-12-13" };
    expect(packageSchema.safeParse(p).success).toBe(true);
    expect(packageSchema.safeParse({ ...p, url: "javascript:alert(1)" }).success).toBe(false);
  });
});

describe("link di condivisione", () => {
  it("andata e ritorno", () => {
    const s = { v: 1 as const, families: [famA, famB], trip, packages: [] };
    expect(decodeShare(encodeShare(s))).toEqual(s);
  });
  it("rifiuta dati manomessi", () => {
    expect(decodeShare("garbage")).toBeUndefined();
  });
});
