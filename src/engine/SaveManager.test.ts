// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SaveManager } from "./SaveManager";

const KEY = "turtle-dash-save";

beforeEach(() => {
  localStorage.clear();
});

describe("SaveManager load", () => {
  it("falls back to defaults when storage is empty", () => {
    const save = new SaveManager();

    expect(save.data.highScore).toBe(0);
    expect(save.data.settings.difficulty).toBe("normal");
    expect(save.data.settings.masterVolume).toBe(0.8);
    expect(save.data.unlockedSkins).toContain("classic");
  });

  it("merges partially persisted data over the defaults", () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ highScore: 500, settings: { difficulty: "hard" } })
    );

    const save = new SaveManager();

    expect(save.data.highScore).toBe(500);
    expect(save.data.settings.difficulty).toBe("hard");
    // Unspecified nested settings keep their defaults rather than being dropped.
    expect(save.data.settings.masterVolume).toBe(0.8);
    // Unspecified top-level fields keep their defaults too.
    expect(save.data.selectedSkin).toBe("classic");
  });

  it("recovers to defaults when the stored JSON is corrupt", () => {
    localStorage.setItem(KEY, "{not valid json");

    const save = new SaveManager();

    expect(save.data.highScore).toBe(0);
  });
});

describe("SaveManager addRun", () => {
  it("records a new best only when the score improves", () => {
    const save = new SaveManager();

    expect(save.addRun({ score: 100, distance: 50, coins: 5 })).toBe(true);
    expect(save.data.highScore).toBe(100);

    expect(save.addRun({ score: 80, distance: 90, coins: 2 })).toBe(false);
    expect(save.data.highScore).toBe(100);
  });

  it("accumulates totals across runs regardless of best", () => {
    const save = new SaveManager();

    save.addRun({ score: 100, distance: 50, coins: 5 });
    save.addRun({ score: 80, distance: 90, coins: 2 });

    expect(save.data.totalRuns).toBe(2);
    expect(save.data.totalCoins).toBe(7);
    expect(save.data.totalDistance).toBe(140);
    expect(save.data.bestDistance).toBe(90);
  });
});

describe("SaveManager persistence", () => {
  it("writes to localStorage after the debounce window", () => {
    vi.useFakeTimers();

    const save = new SaveManager();
    save.addRun({ score: 321, distance: 10, coins: 1 });
    vi.advanceTimersByTime(200);

    const raw = JSON.parse(localStorage.getItem(KEY)!);
    expect(raw.highScore).toBe(321);

    vi.useRealTimers();
  });
});
