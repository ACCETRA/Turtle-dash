import { EventBus } from "../engine/EventBus";
import { SaveManager } from "../engine/SaveManager";
import { TURTLE_SKINS } from "../entities/Turtle";
import type { ActivePowerUp } from "../powerups/PowerUpSystem";

export interface GameOverStats {
  score: number;
  best: number;
  distance: number;
  coins: number;
  newBest: boolean;
}

export class UIManager {
  onPlay?: () => void;
  onRetry?: () => void;
  onMenu?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onDaily?: () => void;
  onSkinSelected?: (skinId: string) => void;

  private hud = document.getElementById("hud")!;
  private menu = document.getElementById("menu")!;
  private gameover = document.getElementById("gameover")!;
  private pause = document.getElementById("pause")!;
  private settings = document.getElementById("settings")!;
  private touchControls = document.getElementById("touch-controls")!;
  private rotateHint = document.getElementById("rotate-hint")!;
  private toasts = document.getElementById("toasts")!;

  private scoreEl = document.getElementById("score")!;
  private bestEl = document.getElementById("best")!;
  private coinsEl = document.getElementById("coins")!;
  private multiplierEl = document.getElementById("multiplier")!;
  private powerupsEl = document.getElementById("powerups")!;
  private fpsEl = document.getElementById("fps")!;
  private menuBestEl = document.getElementById("menu-best")!;
  private skinListEl = document.getElementById("skin-list")!;

  private finalScoreEl = document.getElementById("final-score")!;
  private finalBestEl = document.getElementById("final-best")!;
  private finalDistanceEl = document.getElementById("final-distance")!;
  private finalCoinsEl = document.getElementById("final-coins")!;
  private newBestEl = document.getElementById("new-best")!;

  private debug = location.hash.includes("debug");

  private lastScore = -1;
  private lastBest = -1;
  private lastCoins = -1;
  private lastMultiplier = -1;
  private lastPowerupSignature = "";

  private isTouchDevice = "ontouchstart" in window || navigator.maxTouchPoints > 0;

  constructor(
    private bus: EventBus,
    private save: SaveManager
  ) {
    this.bindButtons();
    this.bindSettings();
    this.bindAchievementToasts();
    this.bindUiSounds();
  }

  private bindButtons(): void {
    document.getElementById("play-button")!.addEventListener("click", () => this.onPlay?.());
    document.getElementById("retry-button")!.addEventListener("click", () => this.onRetry?.());
    document.getElementById("gameover-menu-button")!.addEventListener("click", () => this.onMenu?.());
    document.getElementById("pause-button")!.addEventListener("click", () => this.onPause?.());
    document.getElementById("resume-button")!.addEventListener("click", () => this.onResume?.());
    document.getElementById("pause-menu-button")!.addEventListener("click", () => this.onMenu?.());
    document.getElementById("settings-button")!.addEventListener("click", () => this.showSettings());
    document.getElementById("settings-close")!.addEventListener("click", () => this.hideSettings());
    document.getElementById("daily-button")!.addEventListener("click", () => this.onDaily?.());
  }

  private bindSettings(): void {
    const s = this.save.data.settings;

    const reducedMotion = document.getElementById("reduced-motion") as HTMLInputElement;
    const highContrast = document.getElementById("high-contrast") as HTMLInputElement;
    const colorBlind = document.getElementById("color-blind") as HTMLSelectElement;
    const difficulty = document.getElementById("difficulty") as HTMLSelectElement;
    const masterVolume = document.getElementById("master-volume") as HTMLInputElement;
    const sfxVolume = document.getElementById("sfx-volume") as HTMLInputElement;
    const musicVolume = document.getElementById("music-volume") as HTMLInputElement;

    reducedMotion.checked = s.reducedMotion;
    highContrast.checked = s.highContrast;
    colorBlind.value = s.colorBlindMode;
    difficulty.value = s.difficulty;
    masterVolume.value = String(s.masterVolume);
    sfxVolume.value = String(s.sfxVolume);
    musicVolume.value = String(s.musicVolume);

    reducedMotion.addEventListener("change", () => {
      this.save.updateSettings({ reducedMotion: reducedMotion.checked });
      this.bus.emit("settings:changed");
    });

    highContrast.addEventListener("change", () => {
      this.save.updateSettings({ highContrast: highContrast.checked });
      this.bus.emit("settings:changed");
    });

    colorBlind.addEventListener("change", () => {
      this.save.updateSettings({ colorBlindMode: colorBlind.value as any });
      this.bus.emit("settings:changed");
    });

    difficulty.addEventListener("change", () => {
      this.save.updateSettings({ difficulty: difficulty.value as any });
      this.bus.emit("settings:changed");
    });

    masterVolume.addEventListener("input", () => {
      this.save.updateSettings({ masterVolume: Number(masterVolume.value) });
      this.bus.emit("settings:changed");
    });

    sfxVolume.addEventListener("input", () => {
      this.save.updateSettings({ sfxVolume: Number(sfxVolume.value) });
      this.bus.emit("settings:changed");
    });

    musicVolume.addEventListener("input", () => {
      this.save.updateSettings({ musicVolume: Number(musicVolume.value) });
      this.bus.emit("settings:changed");
    });
  }

  private bindAchievementToasts(): void {
    this.bus.on("achievement:unlocked", (achievement) => {
      this.showToast(`Achievement unlocked: ${achievement.name}`);
    });
  }

  private bindUiSounds(): void {
    const bind = (el: Element) => {
      el.addEventListener("pointerenter", () => this.bus.emit("ui:hover"));
      el.addEventListener("click", () => this.bus.emit("ui:click"));
    };

    document.querySelectorAll(".btn, .touch-btn").forEach(bind);
  }

  showMenu(): void {
    this.menu.classList.remove("hidden");
    this.gameover.classList.add("hidden");
    this.pause.classList.add("hidden");
    this.settings.classList.add("hidden");
    this.hud.classList.add("hidden");
    this.touchControls.classList.add("hidden");

    this.menuBestEl.textContent = String(this.save.data.highScore);
    this.renderSkins(this.save.data.selectedSkin);
  }

  showHUD(): void {
    this.hud.classList.remove("hidden");
    this.menu.classList.add("hidden");
    this.gameover.classList.add("hidden");
    this.pause.classList.add("hidden");
    this.settings.classList.add("hidden");
  }

  showGameOver(stats: GameOverStats): void {
    this.gameover.classList.remove("hidden");
    this.touchControls.classList.add("hidden");

    this.finalScoreEl.textContent = String(stats.score);
    this.finalBestEl.textContent = String(stats.best);
    this.finalDistanceEl.textContent = `${stats.distance}m`;
    this.finalCoinsEl.textContent = String(stats.coins);
    this.newBestEl.classList.toggle("hidden", !stats.newBest);
  }

  showPause(): void {
    this.pause.classList.remove("hidden");
  }

  hidePause(): void {
    this.pause.classList.add("hidden");
  }

  showSettings(): void {
    this.settings.classList.remove("hidden");
  }

  hideSettings(): void {
    this.settings.classList.add("hidden");
  }

  setTouchVisible(visible: boolean): void {
    this.touchControls.classList.toggle("hidden", !(visible && this.isTouchDevice));
  }

  setRotateHint(show: boolean): void {
    this.rotateHint.classList.toggle("hidden", !show);
  }

  updateHUD(
    score: number,
    best: number,
    coins: number,
    multiplier: number,
    powerups: ActivePowerUp[]
  ): void {
    if (score !== this.lastScore) {
      this.scoreEl.textContent = String(score);
      this.lastScore = score;
    }

    if (best !== this.lastBest) {
      this.bestEl.textContent = String(best);
      this.lastBest = best;
    }

    if (coins !== this.lastCoins) {
      this.coinsEl.textContent = String(coins);
      this.lastCoins = coins;
    }

    if (multiplier !== this.lastMultiplier) {
      this.multiplierEl.textContent = `x${multiplier.toFixed(1)}`;
      this.lastMultiplier = multiplier;
    }

    this.updatePowerups(powerups);
  }

  setFps(fps: number): void {
    if (!this.debug) return;

    this.fpsEl.classList.remove("hidden");
    this.fpsEl.textContent = `${Math.round(fps)} FPS`;
  }

  showToast(message: string): void {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;

    this.toasts.appendChild(toast);

    window.setTimeout(() => {
      toast.remove();
    }, 3200);
  }

  private updatePowerups(powerups: ActivePowerUp[]): void {
    const signature = powerups
      .map((p) => `${p.type}:${p.time < 0 ? "inf" : Math.ceil(p.time)}`)
      .join("|");

    if (signature === this.lastPowerupSignature) return;

    this.lastPowerupSignature = signature;
    this.powerupsEl.innerHTML = "";

    for (const effect of powerups) {
      const chip = document.createElement("div");
      chip.className = "powerup-chip";

      const label = this.powerupLabel(effect.type);
      const time = effect.time < 0 ? "" : ` ${Math.ceil(effect.time)}s`;

      chip.textContent = `${label}${time}`;
      this.powerupsEl.appendChild(chip);
    }
  }

  private powerupLabel(type: string): string {
    switch (type) {
      case "shield":
        return "Shield";
      case "magnet":
        return "Magnet";
      case "slowmo":
        return "Slow-Mo";
      case "doubleScore":
        return "2x Score";
      case "speedBoost":
        return "Boost";
      case "tiny":
        return "Tiny";
      case "giant":
        return "Giant";
      case "invincibility":
        return "Invincible";
      case "timeFreeze":
        return "Freeze";
      default:
        return type;
    }
  }

  private renderSkins(selectedSkin: string): void {
    this.skinListEl.innerHTML = "";

    for (const skin of TURTLE_SKINS) {
      const button = document.createElement("button");
      button.className = "skin-btn";
      button.title = skin.name;
      button.style.background = `linear-gradient(135deg, ${skin.shell}, ${skin.skin})`;

      if (skin.id === selectedSkin) {
        button.classList.add("selected");
      }

      button.addEventListener("pointerenter", () => this.bus.emit("ui:hover"));
      button.addEventListener("click", () => {
        this.bus.emit("ui:click");
        this.onSkinSelected?.(skin.id);
      });

      this.skinListEl.appendChild(button);
    }
  }
}