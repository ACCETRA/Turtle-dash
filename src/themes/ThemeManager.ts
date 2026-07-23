import { mixHex } from "../utils/core";

export interface ThemePalette {
  skyTop: string;
  skyBottom: string;
  celestial: string;
  hillsFar: string;
  hillsMid: string;
  ground: string;
  groundDark: string;
  obstacle: string;
  obstacleDark: string;
  accent: string;
  particle: string;
}

export interface ThemeMusic {
  root: number;
  scale: number[];
  tempo: number;
  brightness: number;
}

export interface Theme {
  id: string;
  name: string;
  palette: ThemePalette;
  particle: "leaves" | "rain" | "snow" | "fireflies" | "petals" | "dust";
  music: ThemeMusic;
  obstacleWeights: Record<string, number>;
}

export const THEMES: Theme[] = [
  {
    id: "meadow",
    name: "Sunny Meadow",
    palette: {
      skyTop: "#aee7ff",
      skyBottom: "#eafff3",
      celestial: "#fff6b8",
      hillsFar: "#b7e3a8",
      hillsMid: "#8fd394",
      ground: "#79c56f",
      groundDark: "#5aa451",
      obstacle: "#7b8a70",
      obstacleDark: "#5d6b55",
      accent: "#ffd166",
      particle: "#d9ffe0",
    },
    particle: "petals",
    music: { root: 220, scale: [0, 2, 4, 7, 9, 12], tempo: 82, brightness: 1100 },
    obstacleWeights: { rock: 24, bush: 26, log: 20, crab: 10, coconut: 8, bird: 12 },
  },
  {
    id: "beach",
    name: "Golden Beach",
    palette: {
      skyTop: "#8fd7ff",
      skyBottom: "#fff3d1",
      celestial: "#fff2b0",
      hillsFar: "#7fd0d8",
      hillsMid: "#ffe08a",
      ground: "#f6d78a",
      groundDark: "#e0b95f",
      obstacle: "#b08954",
      obstacleDark: "#8a6636",
      accent: "#ff9f68",
      particle: "#fff3c9",
    },
    particle: "dust",
    music: { root: 247, scale: [0, 2, 4, 7, 9, 12, 14], tempo: 90, brightness: 1300 },
    obstacleWeights: { rock: 18, bush: 8, log: 12, crab: 22, coconut: 26, bird: 14 },
  },
  {
    id: "forest",
    name: "Whispering Forest",
    palette: {
      skyTop: "#9fe7d2",
      skyBottom: "#e8ffd9",
      celestial: "#f7ffe0",
      hillsFar: "#5da57c",
      hillsMid: "#3f8f63",
      ground: "#578f4e",
      groundDark: "#3d7039",
      obstacle: "#6d5b3e",
      obstacleDark: "#4c3f2b",
      accent: "#b6ff8a",
      particle: "#d1ffb3",
    },
    particle: "leaves",
    music: { root: 196, scale: [0, 3, 5, 7, 10, 12], tempo: 72, brightness: 850 },
    obstacleWeights: { rock: 18, bush: 24, log: 28, crab: 8, coconut: 4, bird: 18 },
  },
  {
    id: "night",
    name: "Starlit Night",
    palette: {
      skyTop: "#17203f",
      skyBottom: "#31456a",
      celestial: "#f4f7ff",
      hillsFar: "#22304f",
      hillsMid: "#1a253d",
      ground: "#243044",
      groundDark: "#131a29",
      obstacle: "#4a5878",
      obstacleDark: "#2c3550",
      accent: "#8be9fd",
      particle: "#b7c6ff",
    },
    particle: "fireflies",
    music: { root: 174, scale: [0, 3, 5, 7, 10, 12, 15], tempo: 62, brightness: 600 },
    obstacleWeights: { rock: 22, bush: 16, log: 22, crab: 12, coconut: 8, bird: 20 },
  },
  {
    id: "snow",
    name: "Frostpeak Snow",
    palette: {
      skyTop: "#cfe9ff",
      skyBottom: "#f7fbff",
      celestial: "#ffffff",
      hillsFar: "#b9d7ef",
      hillsMid: "#dceefb",
      ground: "#f2f8ff",
      groundDark: "#cfe0ee",
      obstacle: "#8fa8bf",
      obstacleDark: "#647f99",
      accent: "#9bd7ff",
      particle: "#ffffff",
    },
    particle: "snow",
    music: { root: 233, scale: [0, 2, 4, 5, 7, 9, 11], tempo: 68, brightness: 1000 },
    obstacleWeights: { rock: 26, bush: 12, log: 24, crab: 6, coconut: 10, bird: 22 },
  },
  {
    id: "sunset",
    name: "Ember Sunset",
    palette: {
      skyTop: "#ff9a8b",
      skyBottom: "#ffd8a8",
      celestial: "#fff0b8",
      hillsFar: "#c76b8e",
      hillsMid: "#9c4f78",
      ground: "#7c4a63",
      groundDark: "#5d3249",
      obstacle: "#6d4a4a",
      obstacleDark: "#4a2f33",
      accent: "#ffd166",
      particle: "#ffd9a0",
    },
    particle: "petals",
    music: { root: 208, scale: [0, 2, 3, 7, 9, 12], tempo: 76, brightness: 950 },
    obstacleWeights: { rock: 22, bush: 18, log: 20, crab: 12, coconut: 12, bird: 16 },
  },
];

export class ThemeManager {
  private index = 0;
  private nextIndex = 1;
  private transition = 1;
  private timer = 0;

  private duration = 5.5;
  private interval = 38;

  onThemeChanged?: (theme: Theme) => void;

  get current(): Theme {
    return THEMES[this.index];
  }

  get next(): Theme {
    return THEMES[this.nextIndex];
  }

  get activeTheme(): Theme {
    return this.transition >= 1 || this.transition < 0.5 ? this.current : this.next;
  }

  reset(index = 0): void {
    this.index = ((index % THEMES.length) + THEMES.length) % THEMES.length;
    this.nextIndex = (this.index + 1) % THEMES.length;
    this.transition = 1;
    this.timer = 0;
  }

  update(dt: number): void {
    if (this.transition < 1) {
      const previousTransition = this.transition;
      this.transition = Math.min(1, this.transition + dt / this.duration);

      if (previousTransition < 0.5 && this.transition >= 0.5) {
        this.onThemeChanged?.(this.next);
      }

      if (this.transition >= 1) {
        this.index = this.nextIndex;
      }
    } else {
      this.timer += dt;

      if (this.timer >= this.interval) {
        this.timer = 0;
        this.nextIndex = (this.index + 1) % THEMES.length;
        this.transition = 0;
      }
    }
  }

  getPalette(): ThemePalette {
    if (this.transition >= 1) return this.current.palette;

    const a = this.current.palette;
    const b = this.next.palette;
    const t = this.transition;

    return {
      skyTop: mixHex(a.skyTop, b.skyTop, t),
      skyBottom: mixHex(a.skyBottom, b.skyBottom, t),
      celestial: mixHex(a.celestial, b.celestial, t),
      hillsFar: mixHex(a.hillsFar, b.hillsFar, t),
      hillsMid: mixHex(a.hillsMid, b.hillsMid, t),
      ground: mixHex(a.ground, b.ground, t),
      groundDark: mixHex(a.groundDark, b.groundDark, t),
      obstacle: mixHex(a.obstacle, b.obstacle, t),
      obstacleDark: mixHex(a.obstacleDark, b.obstacleDark, t),
      accent: mixHex(a.accent, b.accent, t),
      particle: mixHex(a.particle, b.particle, t),
    };
  }
}
