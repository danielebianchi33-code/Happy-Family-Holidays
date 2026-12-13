import { describe, expect, it } from "vitest";
import { headcount, splitAmount, splitWeights } from "@/lib/split";
import { famA, famB } from "./fixtures";

describe("splitWeights", () => {
  it("50/50", () => expect(splitWeights([famA, famB], "equal")).toEqual({ A: 0.5, B: 0.5 }));
  it("per persone", () => {
    const w = splitWeights([{ ...famA, childrenAges: [4] }, famB], "perPerson");
    expect(w.A).toBeCloseTo(3 / 7);
    expect(w.B).toBeCloseTo(4 / 7);
  });
  it("per adulti", () => expect(splitWeights([{ ...famA, adults: 1 }, famB], "perAdult").A).toBeCloseTo(1 / 3));
  it("personalizzate normalizzate", () =>
    expect(splitWeights([famA, famB], "custom", { A: 60, B: 40 })).toEqual({ A: 0.6, B: 0.4 }));
  it("personalizzate a zero ripiegano sul 50/50", () =>
    expect(splitWeights([famA, famB], "custom", { A: 0, B: 0 })).toEqual({ A: 0.5, B: 0.5 }));
});

describe("splitAmount", () => {
  it("non perde centesimi", () => {
    const r = splitAmount(100, { A: 1 / 3, B: 1 / 3, C: 1 / 3 });
    expect(r.A + r.B + r.C).toBeCloseTo(100, 10);
  });
});

it("headcount", () => expect(headcount([famA, famB])).toEqual({ adults: 4, children: 4, total: 8 }));
