import { describe, expect, it } from "vitest";
import { clamp, lerp, mixHex, mulberry32, weightedPick, wrap } from "./core";

describe("clamp", () => {
  it("passes values inside the range through", () => {
    expect(clamp(5, 0, 10)).toBe(5);
  });

  it("clamps below and above the bounds", () => {
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(clamp(42, 0, 10)).toBe(10);
  });
});

describe("lerp", () => {
  it("interpolates between endpoints", () => {
    expect(lerp(0, 10, 0)).toBe(0);
    expect(lerp(0, 10, 1)).toBe(10);
    expect(lerp(0, 10, 0.5)).toBe(5);
  });
});

describe("wrap", () => {
  it("wraps negative and overflowing values into [0, max)", () => {
    expect(wrap(-1, 10)).toBe(9);
    expect(wrap(11, 10)).toBe(1);
    expect(wrap(10, 10)).toBe(0);
  });
});

describe("mixHex", () => {
  it("returns the endpoints at t = 0 and t = 1", () => {
    expect(mixHex("#123456", "#abcdef", 0)).toBe("#123456");
    expect(mixHex("#123456", "#abcdef", 1)).toBe("#abcdef");
  });

  it("blends toward the midpoint", () => {
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
  });
});

describe("mulberry32", () => {
  it("is deterministic for a given seed", () => {
    const a = mulberry32(1234);
    const b = mulberry32(1234);
    const seqA = Array.from({ length: 5 }, () => a());
    const seqB = Array.from({ length: 5 }, () => b());
    expect(seqA).toEqual(seqB);
  });

  it("diverges for different seeds", () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });

  it("stays within [0, 1)", () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("weightedPick", () => {
  it("never returns a zero-weight key and favors heavier weights", () => {
    const rng = mulberry32(99);
    const counts: Record<string, number> = { a: 0, b: 0, c: 0 };

    for (let i = 0; i < 4000; i++) {
      counts[weightedPick(rng, { a: 0, b: 1, c: 3 })] += 1;
    }

    expect(counts.a).toBe(0);
    expect(counts.c).toBeGreaterThan(counts.b);
  });
});
