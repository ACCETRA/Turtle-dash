import { describe, expect, it } from "vitest";
import type { Rect } from "../utils/core";
import { rectsOverlap } from "./collision";

const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

describe("rectsOverlap", () => {
  it("detects overlapping rectangles", () => {
    expect(rectsOverlap(rect(0, 0, 10, 10), rect(5, 5, 10, 10))).toBe(true);
  });

  it("returns false for horizontally separated rectangles", () => {
    expect(rectsOverlap(rect(0, 0, 10, 10), rect(20, 0, 10, 10))).toBe(false);
  });

  it("returns false for vertically separated rectangles", () => {
    expect(rectsOverlap(rect(0, 0, 10, 10), rect(0, 20, 10, 10))).toBe(false);
  });

  it("treats edge-touching rectangles as non-overlapping", () => {
    expect(rectsOverlap(rect(0, 0, 10, 10), rect(10, 0, 10, 10))).toBe(false);
  });
});
