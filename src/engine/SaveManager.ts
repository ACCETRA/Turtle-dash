export type Difficulty = "easy" | "normal" | "hard";
export type ColorBlindMode = "off" | "protanopia" | "deuteranopia" | "tritanopia";

export interface Settings {
  reducedMotion: boolean;
  highContrast: boolean;
  colorBlindMode: ColorBlindMode;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  difficulty: Difficulty;
}

export interface SaveData {
  version: number;
  highScore: number;
  bestDistance: number;
  totalRuns: number;
  totalDistance: number;
  totalCoins: number;
  settings: Settings;
  achievements: Record<string, number>;
  unlockedSkins: string[];
  selectedSkin: string;
}

const STORAGE_KEY = "turtle-dash-save";

const DEFAULT_SAVE: SaveData = {
  version: 1,
  highScore: 0,
  bestDistance: 0,
  totalRuns: 0,
  totalDistance: 0,
  totalCoins: 0,
  settings: {
    reducedMotion: false,
    highContrast: false,
    colorBlindMode: "off",
    masterVolume: 0.8,
    sfxVolume: 0.9,
    musicVolume: 0.55,
    difficulty: "normal",
  },
  achievements: {},
  unlockedSkins: ["classic", "ocean", "sunset", "mint", "midnight"],
  selectedSkin: "classic",
};

export class SaveManager {
  data: SaveData;
  private saveTimeout?: number;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_SAVE);

      const parsed = JSON.parse(raw) as Partial<SaveData>;

      return {
        ...structuredClone(DEFAULT_SAVE),
        ...parsed,
        settings: {
          ...DEFAULT_SAVE.settings,
          ...(parsed.settings ?? {}),
        },
        achievements: {
          ...(parsed.achievements ?? {}),
        },
      };
    } catch {
      return structuredClone(DEFAULT_SAVE);
    }
  }

  save(): void {
    window.clearTimeout(this.saveTimeout);

    this.saveTimeout = window.setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    }, 150);
  }

  updateSettings(patch: Partial<Settings>): void {
    this.data.settings = {
      ...this.data.settings,
      ...patch,
    };

    this.save();
  }

  addRun(run: { score: number; distance: number; coins: number }): boolean {
    const newBest = run.score > this.data.highScore;

    if (newBest) this.data.highScore = run.score;
    if (run.distance > this.data.bestDistance) this.data.bestDistance = run.distance;

    this.data.totalRuns += 1;
    this.data.totalDistance += run.distance;
    this.data.totalCoins += run.coins;

    this.save();
    return newBest;
  }
}