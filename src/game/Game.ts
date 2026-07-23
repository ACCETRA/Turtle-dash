import { EventBus } from "../engine/EventBus";
import { GameLoop } from "../engine/GameLoop";
import { SaveManager } from "../engine/SaveManager";
import { AudioManager } from "../audio/AudioManager";
import { UIManager } from "../ui/UIManager";
import { ThemeManager } from "../themes/ThemeManager";
import { ParticleSystem } from "../particles/ParticleSystem";
import { Turtle } from "../entities/Turtle";
import { ObstacleDirector } from "../obstacles/ObstacleDirector";
import { CollectibleDirector } from "../collectibles/CollectibleDirector";
import { PowerUpDirector, PowerUpManager } from "../powerups/PowerUpSystem";
import { AchievementsManager } from "../achievements/AchievementsManager";
import { drawBackground } from "../rendering/BackgroundRenderer";
import { rectsOverlap } from "../physics/collision";
import { GAME } from "./constants";
import { clamp, lerp, mulberry32, type RNG, type View } from "../utils/core";

type GameState = "menu" | "playing" | "paused" | "gameover";

export class Game {
  private ctx: CanvasRenderingContext2D;
  private loop: GameLoop;

  private view: View = {
    width: 0,
    height: 0,
    groundY: 0,
    dpr: 1,
  };

  private state: GameState = "menu";

  private rng: RNG = mulberry32(Date.now());

  private time = 0;
  private speed: number = GAME.baseSpeed;
  private distance = 0;

  // Snapshots from the start of the last fixed update; render() lerps between
  // these and the current values so the world scrolls smoothly between steps.
  private prevTime = 0;
  private prevDistance = 0;

  private score = 0;
  private coins = 0;
  private multiplier = 1;

  private timeScale = 1;
  private cameraShake = 0;
  private deathTimer = 0;

  private fpsAccumulator = 0;
  private fpsFrames = 0;
  private fps = 60;

  private isTouchDevice = "ontouchstart" in window || navigator.maxTouchPoints > 0;
  private orientationBlocked = false;
  private pausedForOrientation = false;

  private themes = new ThemeManager();
  private particles = new ParticleSystem();

  private turtle: Turtle;
  private obstacles = new ObstacleDirector();
  private collectibles = new CollectibleDirector();
  private powerups = new PowerUpDirector();
  private powerupManager = new PowerUpManager();
  private achievements: AchievementsManager;

  constructor(
    private canvas: HTMLCanvasElement,
    private bus: EventBus,
    private save: SaveManager,
    private audio: AudioManager,
    private ui: UIManager
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.resize();

    this.turtle = new Turtle(this.bus, this.view, this.save.data.selectedSkin);
    this.achievements = new AchievementsManager(this.bus, this.save);

    this.loop = new GameLoop(
      (dt) => this.update(dt),
      (alpha) => this.render(alpha),
      GAME.fixedDeltaTime
    );

    this.bindEvents();
    this.bindUiCallbacks();
    this.applySettings();

    this.themes.onThemeChanged = (theme) => {
      if (this.state === "playing") {
        this.audio.startMusic(theme);
      }
    };

    window.addEventListener("resize", () => this.resize());
    window.addEventListener("orientationchange", () => this.resize());
  }

  start(): void {
    this.loop.start();
    this.toMenu();
  }

  private bindEvents(): void {
    this.bus.on("input", ({ action, type }) => {
      if (action === "pause" && type === "pressed") {
        if (this.state === "playing") this.pause();
        else if (this.state === "paused") this.resume();
        return;
      }

      if (type === "released") {
        if (action === "jump" && this.state === "playing") {
          this.turtle.releaseJump();
        }
        return;
      }

      if (this.state === "menu" && (action === "start" || action === "jump")) {
        this.startRun();
        return;
      }

      if (
        this.state === "gameover" &&
        (action === "start" || action === "jump") &&
        this.deathTimer > 0.55
      ) {
        this.startRun();
        return;
      }

      if (this.state !== "playing") return;

      if (action === "jump") this.turtle.pressJump();
      if (action === "slide") this.turtle.pressSlide();
    });

    this.bus.on("turtle:jump", () => {
      this.audio.playJump();
      this.particles.emitDust(this.turtle.x, this.view.groundY, 8, "#ffffff");
      this.achievements.report("jumps", 1);
    });

    this.bus.on("turtle:doubleJump", () => {
      this.audio.playDoubleJump();
      this.particles.emitDust(this.turtle.x, this.turtle.y + 18, 10, "#ffffff");
      this.achievements.report("doubleJumps", 1);
    });

    this.bus.on("turtle:land", () => {
      this.audio.playLand();
      this.particles.emitLanding(this.turtle.x, this.view.groundY, "#ffffff");
    });

    this.bus.on("turtle:slide", () => {
      this.audio.playSlide();
      this.particles.emitDust(this.turtle.x - 12, this.view.groundY, 6, "#ffffff");
      this.achievements.report("slides", 1);
    });

    this.bus.on("turtle:shieldBreak", () => {
      this.audio.playPower();
      this.particles.emitImpact(this.turtle.x, this.turtle.y);
    });

    this.bus.on("ui:hover", () => this.audio.playUiHover());
    this.bus.on("ui:click", () => this.audio.playUiClick());
    this.bus.on("settings:changed", () => this.applySettings());
  }

  private bindUiCallbacks(): void {
    this.ui.onPlay = () => {
      this.audio.init();
      this.startRun();
    };

    this.ui.onRetry = () => this.startRun();

    this.ui.onMenu = () => this.toMenu();

    this.ui.onPause = () => this.pause();

    this.ui.onResume = () => this.resume();

    this.ui.onDaily = () => {
      const now = new Date();
      const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
      this.startRun(seed);
      this.ui.showToast("Daily challenge started");
    };

    this.ui.onSkinSelected = (skinId) => {
      this.save.data.selectedSkin = skinId;
      this.save.save();
      this.turtle.setSkin(skinId);
      this.ui.showMenu();
    };
  }

  private applySettings(): void {
    const settings = this.save.data.settings;

    document.body.classList.toggle("reduced-motion", settings.reducedMotion);
    document.body.classList.toggle("high-contrast", settings.highContrast);
    document.body.dataset.colorBlind = settings.colorBlindMode;

    this.audio.setVolumes();
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const width = window.innerWidth;
    const height = window.innerHeight;
    const oldGroundY = this.view.groundY;

    this.view.dpr = dpr;
    this.view.width = width;
    this.view.height = height;

    // Keep the ground band proportional to the shorter viewport edge so the
    // play field stays reasonable across phone landscape, tablet, and desktop
    // aspect ratios rather than exploding on tall/short screens.
    const groundBand = clamp(Math.min(width, height) * 0.2, 78, 176);
    this.view.groundY = height - groundBand;
    const groundDelta = oldGroundY === 0 ? 0 : this.view.groundY - oldGroundY;

    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);

    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (groundDelta !== 0) {
      this.obstacles.reflow(groundDelta);
      this.collectibles.reflow(groundDelta);
      this.powerups.reflow(groundDelta);
    }

    if (this.turtle) {
      this.turtle.x = Math.min(240, width * 0.24);
      this.turtle.reflow(groundDelta, this.view.groundY);
    }

    this.updateOrientation();
  }

  /**
   * Endless runners need width to read incoming obstacles. On touch devices in
   * portrait we prompt the player to rotate and pause active play; the hint
   * clears automatically once the viewport returns to landscape.
   */
  private updateOrientation(): void {
    const isPortrait = this.view.height > this.view.width;
    const blocked = this.isTouchDevice && isPortrait;

    if (blocked === this.orientationBlocked) return;

    this.orientationBlocked = blocked;
    this.ui.setRotateHint(blocked);

    if (blocked && this.state === "playing") {
      this.pausedForOrientation = true;
      this.pause();
    } else if (!blocked && this.pausedForOrientation) {
      this.pausedForOrientation = false;
      this.resume();
    }
  }

  private toMenu(): void {
    this.state = "menu";
    this.speed = 0;
    this.cameraShake = 0;
    this.timeScale = 1;
    this.pausedForOrientation = false;

    this.audio.stopMusic();
    this.turtle.reset();
    this.obstacles.reset(this.rng);
    this.collectibles.reset(this.rng);
    this.powerups.reset(this.rng);
    this.powerupManager.reset(this.turtle);
    this.particles.clear();
    this.themes.reset();

    this.ui.showMenu();
    this.ui.setTouchVisible(false);
  }

  private startRun(seed?: number): void {
    this.audio.init();
    this.rng = mulberry32(seed ?? ((Date.now() ^ (this.save.data.totalRuns + 1) * 0x9e3779b9) >>> 0));

    this.state = "playing";
    this.pausedForOrientation = false;

    this.time = 0;
    this.distance = 0;
    this.prevTime = 0;
    this.prevDistance = 0;
    this.score = 0;
    this.coins = 0;
    this.multiplier = 1;
    this.timeScale = 1;
    this.cameraShake = 0;
    this.deathTimer = 0;

    const difficultySettings = this.save.data.settings.difficulty;
    const speedModifier = difficultySettings === "easy" ? 0.9 : difficultySettings === "hard" ? 1.08 : 1;

    this.speed = GAME.baseSpeed * speedModifier;

    this.turtle.reset();
    this.obstacles.reset(this.rng);
    this.collectibles.reset(this.rng);
    this.powerups.reset(this.rng);
    this.powerupManager.reset(this.turtle);
    this.particles.clear();
    this.themes.reset();

    this.ui.showHUD();
    this.ui.setTouchVisible(true);
    this.audio.startMusic(this.themes.activeTheme);

    if (this.orientationBlocked) {
      this.pausedForOrientation = true;
      this.pause();
    }
  }

  private pause(): void {
    if (this.state !== "playing") return;

    this.state = "paused";
    this.ui.showPause();
    this.ui.setTouchVisible(false);
  }

  private resume(): void {
    if (this.state !== "paused" || this.orientationBlocked) return;

    this.state = "playing";
    this.ui.hidePause();
    this.ui.setTouchVisible(true);
  }

  private update(dt: number): void {
    this.fpsAccumulator += dt;
    this.fpsFrames += 1;

    if (this.fpsAccumulator >= 0.5) {
      this.fps = this.fpsFrames / this.fpsAccumulator;
      this.fpsAccumulator = 0;
      this.fpsFrames = 0;
      this.ui.setFps(this.fps);
    }

    this.prevTime = this.time;
    this.prevDistance = this.distance;

    if (this.state === "paused") return;

    this.time += dt;
    if (this.state === "playing") this.themes.update(dt);

    if (this.cameraShake > 0 && !this.save.data.settings.reducedMotion) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.35);
    } else {
      this.cameraShake = 0;
    }

    const palette = this.themes.getPalette();
    const reducedMotion = this.save.data.settings.reducedMotion;

    if (this.state === "playing") {
      this.updatePlaying(dt, palette.particle, reducedMotion);
    } else if (this.state === "menu") {
      this.turtle.update(dt, 0, this.view.groundY);
      this.particles.update(dt, 0);
      this.particles.emitAmbient(dt, this.view, this.themes.activeTheme.particle, palette.particle, reducedMotion);
    } else if (this.state === "gameover") {
      this.deathTimer += dt;
      this.timeScale = lerp(this.timeScale, 1, dt * 2);

      this.turtle.update(dt * this.timeScale, 0, this.view.groundY);
      this.particles.update(dt, 0);
      this.particles.emitAmbient(dt, this.view, this.themes.activeTheme.particle, palette.particle, reducedMotion);
    }
  }

  private updatePlaying(dt: number, particleColor: string, reducedMotion: boolean): void {
    const settings = this.save.data.settings;

    let difficulty = clamp(this.distance / 12000, 0, 1);

    if (settings.difficulty === "easy") difficulty = clamp(difficulty - 0.18, 0, 1);
    if (settings.difficulty === "hard") difficulty = clamp(difficulty + 0.18, 0, 1);

    this.powerupManager.update(dt, this.turtle);

    const targetTimeScale = this.powerupManager.has("timeFreeze")
      ? 0.06
      : this.powerupManager.has("slowmo")
        ? 0.55
        : 1;

    this.timeScale = lerp(this.timeScale, targetTimeScale, dt * 10);

    const sdt = dt * this.timeScale;
    const speedMultiplier = this.powerupManager.has("speedBoost") ? 1.22 : 1;

    this.speed = Math.min(
      GAME.maxSpeed,
      this.speed + GAME.acceleration * sdt * (1 + difficulty * 1.5)
    );

    const effectiveSpeed = this.speed * speedMultiplier;

    this.distance += effectiveSpeed * sdt;

    const baseMultiplier = 1 + Math.min(4, Math.floor(this.distance / 1800) * 0.1);
    this.multiplier = baseMultiplier * (this.powerupManager.has("doubleScore") ? 2 : 1);

    this.score += effectiveSpeed * sdt * GAME.scorePerPixel * this.multiplier;

    this.turtle.update(sdt, effectiveSpeed, this.view.groundY);

    this.obstacles.update(
      sdt,
      effectiveSpeed,
      this.view,
      difficulty,
      this.themes.activeTheme.obstacleWeights
    );
    const obstacleBounds = this.obstacles.obstacles
      .filter((obstacle) => obstacle.active)
      .map((obstacle) => obstacle.getHitbox());

    this.collectibles.update(
      sdt,
      effectiveSpeed,
      this.view,
      this.turtle,
      this.powerupManager.has("magnet"),
      GAME.magnetRadius,
      obstacleBounds
    );

    this.powerups.update(sdt, effectiveSpeed, this.view, obstacleBounds);

    this.handleCollisions();

    if (this.state !== "playing") return;

    this.particles.update(sdt, effectiveSpeed);
    this.particles.emitAmbient(
      dt,
      this.view,
      this.themes.activeTheme.particle,
      particleColor,
      reducedMotion
    );

    this.ui.updateHUD(
      Math.floor(this.score),
      Math.max(this.save.data.highScore, Math.floor(this.score)),
      this.coins,
      this.multiplier,
      this.powerupManager.active
    );
  }

  private handleCollisions(): void {
    const turtleBox = this.turtle.getHitbox();
    const isGiant = this.turtle.scale > 1.2;

    for (const obstacle of this.obstacles.obstacles) {
      if (!obstacle.active) continue;

      if (!rectsOverlap(turtleBox, obstacle.getHitbox())) continue;

      if (this.turtle.invuln > 0 || isGiant) {
        obstacle.active = false;
        this.particles.emitImpact(obstacle.x, obstacle.y);
        this.audio.playHit();
        continue;
      }

      const dead = this.turtle.onHit();

      if (!dead) {
        this.powerupManager.consumeShield(this.turtle);
        obstacle.active = false;
        this.cameraShake = 0.55;
        this.particles.emitImpact(obstacle.x, obstacle.y);
      } else {
        this.triggerGameOver();
        return;
      }
    }

    for (const collectible of this.collectibles.collectibles) {
      if (!collectible.active) continue;

      if (rectsOverlap(turtleBox, collectible.getHitbox())) {
        collectible.active = false;
        this.coins += collectible.value;

        this.audio.playCollect();
        this.particles.emitCollect(collectible.x, collectible.y, collectible.color);
        this.achievements.report("coins", collectible.value);
      }
    }

    for (const powerup of this.powerups.powerups) {
      if (!powerup.active) continue;

      if (rectsOverlap(turtleBox, powerup.getHitbox())) {
        powerup.active = false;
        this.powerupManager.activate(powerup.type, this.turtle);

        this.audio.playPower();
        this.particles.emitCollect(powerup.x, powerup.y, "#ffffff");
        this.achievements.report("powerups", 1);
      }
    }
  }

  private triggerGameOver(): void {
    this.state = "gameover";
    this.deathTimer = 0;
    this.cameraShake = this.save.data.settings.reducedMotion ? 0 : 1;
    this.timeScale = 0.34;

    this.audio.playHit();
    this.audio.stopMusic();

    this.particles.emitImpact(this.turtle.x, this.turtle.y);

    const finalScore = Math.floor(this.score);
    const distanceMeters = Math.floor(this.distance * GAME.distanceToMeter);

    const newBest = this.save.addRun({
      score: finalScore,
      distance: distanceMeters,
      coins: this.coins,
    });

    this.achievements.report("runs", 1);
    this.achievements.report("distance", distanceMeters);

    this.ui.showGameOver({
      score: finalScore,
      best: this.save.data.highScore,
      distance: distanceMeters,
      coins: this.coins,
      newBest,
    });

    this.ui.setTouchVisible(false);
  }

  private render(alpha: number): void {
    const ctx = this.ctx;
    const palette = this.themes.getPalette();
    const reducedMotion = this.save.data.settings.reducedMotion;

    const renderTime = lerp(this.prevTime, this.time, alpha);
    const renderDistance = lerp(this.prevDistance, this.distance, alpha);

    ctx.clearRect(0, 0, this.view.width, this.view.height);

    ctx.save();

    if (this.cameraShake > 0) {
      const strength = this.cameraShake * 11;
      ctx.translate(
        Math.sin(renderTime * 72) * strength,
        Math.cos(renderTime * 86) * strength
      );
    }

    drawBackground(ctx, this.view, palette, renderDistance, renderTime, reducedMotion);

    this.collectibles.draw(ctx, alpha);
    this.powerups.draw(ctx, alpha);
    this.obstacles.draw(ctx, palette, renderTime, alpha);
    this.turtle.render(ctx, renderTime, reducedMotion, alpha);
    this.particles.draw(ctx);

    ctx.restore();
  }
}
