import { describe, expect, it, vi } from "vitest";
import { THEMES, ThemeManager } from "./ThemeManager";

describe("ThemeManager", () => {
  it("starts with visual and gameplay theme state aligned", () => {
    const themes = new ThemeManager();

    expect(themes.current).toBe(THEMES[0]);
    expect(themes.activeTheme).toBe(THEMES[0]);
    expect(themes.getPalette()).toEqual(THEMES[0].palette);
  });

  it("switches gameplay theme at the midpoint of the visual transition", () => {
    const themes = new ThemeManager();
    const changed = vi.fn();
    themes.onThemeChanged = changed;

    themes.update(38);
    expect(themes.activeTheme).toBe(THEMES[0]);
    expect(changed).not.toHaveBeenCalled();

    themes.update(2.75);
    expect(themes.activeTheme).toBe(THEMES[1]);
    expect(changed).toHaveBeenCalledOnce();
    expect(changed).toHaveBeenCalledWith(THEMES[1]);
  });

  it("resets a later run to the requested theme", () => {
    const themes = new ThemeManager();
    themes.update(38);
    themes.update(5.5);

    themes.reset();

    expect(themes.current).toBe(THEMES[0]);
    expect(themes.activeTheme).toBe(THEMES[0]);
    expect(themes.getPalette()).toEqual(THEMES[0].palette);
  });
});
