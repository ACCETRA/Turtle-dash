import { rectsOverlap } from "../physics/collision";
import {
  drawRoundRect,
  lerp,
  randRange,
  weightedPick,
  type Rect,
  type RNG,
  type View,
} from "../utils/core";
import type { Turtle } from "../entities/Turtle";

export type PowerUpType =
  | "shield"
  | "magnet"
  | "slowmo"
  | "doubleScore"
  | "speedBoost"
  | "tiny"
  | "giant"
  | "invincibility"
  | "timeFreeze";

export interface ActivePowerUp {
  type: PowerUpType;
  time: number;
}

class PowerUp {
  active = false;
  type: PowerUpType = "shield";

  x = 0;
  y = 0;
  baseY = 0;

  prevX = 0;
  prevY = 0;

  w = 42;
  h = 42;
  anim = 0;

  reset(type: PowerUpType, x: number, y: number, rng: RNG): void {
    this.active = true;
    this.type = type;
    this.x = x;
    this.baseY = y;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.anim = rng() * 8;
  }

  update(dt: number, speed: number): void {
    this.prevX = this.x;
    this.prevY = this.y;
    this.anim += dt;
    this.x -= speed * dt;
    this.y = this.baseY + Math.sin(this.anim * 3.6) * 8;
  }

  getHitbox(): Rect {
    return {
      x: this.x - this.w / 2,
      y: this.y - this.h / 2,
      w: this.w,
      h: this.h,
    };
  }

  render(ctx: CanvasRenderingContext2D, alpha = 1): void {
    ctx.save();
    ctx.translate(lerp(this.prevX, this.x, alpha), lerp(this.prevY, this.y, alpha));

    const pulse = 1 + Math.sin(this.anim * 5) * 0.07;
    ctx.scale(pulse, pulse);

    ctx.shadowColor = "rgba(255,255,255,0.45)";
    ctx.shadowBlur = 22;

    ctx.fillStyle = "rgba(10,15,24,0.62)";
    drawRoundRect(ctx, -21, -21, 42, 42, 14);
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 2;
    drawRoundRect(ctx, -21, -21, 42, 42, 14);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 18px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.icon(), 0, 1);

    ctx.restore();
  }

  private icon(): string {
    switch (this.type) {
      case "shield":
        return "S";
      case "magnet":
        return "M";
      case "slowmo":
        return "◐";
      case "doubleScore":
        return "2x";
      case "speedBoost":
        return "»";
      case "tiny":
        return "–";
      case "giant":
        return "+";
      case "invincibility":
        return "★";
      case "timeFreeze":
        return "❄";
    }
  }
}

export class PowerUpDirector {
  powerups: PowerUp[] = [];

  private pool: PowerUp[] = [];
  private rng: RNG = Math.random;
  private nextSpawnDistance = 2600;

  reset(rng: RNG): void {
    this.pool.push(...this.powerups);
    this.powerups = [];
    this.rng = rng;
    this.nextSpawnDistance = randRange(rng, 2200, 3600);
  }

  update(dt: number, speed: number, view: View, obstacleBounds: Rect[] = []): void {
    this.nextSpawnDistance -= speed * dt;

    if (this.nextSpawnDistance <= 0) {
      this.spawn(view, obstacleBounds);
      this.nextSpawnDistance = randRange(this.rng, 2600, 4300);
    }

    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const powerup = this.powerups[i];
      powerup.update(dt, speed);

      if (!powerup.active || powerup.x < -100) {
        powerup.active = false;
        this.pool.push(powerup);
        this.powerups.splice(i, 1);
      }
    }
  }

  reflow(deltaY: number): void {
    for (const powerup of this.powerups) {
      if (!powerup.active) continue;

      powerup.y += deltaY;
      powerup.baseY += deltaY;
      powerup.prevY += deltaY;
    }
  }

  draw(ctx: CanvasRenderingContext2D, alpha = 1): void {
    for (const powerup of this.powerups) {
      powerup.render(ctx, alpha);
    }
  }

  private spawn(view: View, obstacleBounds: Rect[]): void {
    const type = weightedPick(this.rng, {
      shield: 18,
      magnet: 18,
      slowmo: 14,
      doubleScore: 14,
      speedBoost: 10,
      tiny: 8,
      giant: 6,
      invincibility: 6,
      timeFreeze: 6,
    } as Record<PowerUpType, number>);

    const powerup = this.pool.pop() ?? new PowerUp();
    const x = view.width + 120;
    let y = view.groundY - randRange(this.rng, 84, 190);
    let clear = false;

    for (let attempt = 0; attempt < 6; attempt++) {
      const bounds = { x: x - 28, y: y - 28, w: 56, h: 56 };
      clear = !obstacleBounds.some((obstacle) => rectsOverlap(bounds, obstacle));
      if (clear) break;
      y = view.groundY - randRange(this.rng, 84, 220);
    }

    if (!clear) {
      this.pool.push(powerup);
      return;
    }

    powerup.reset(type, x, y, this.rng);
    this.powerups.push(powerup);
  }
}

export class PowerUpManager {
  active: ActivePowerUp[] = [];

  reset(turtle: Turtle): void {
    this.active = [];
    turtle.shield = false;
    turtle.targetScale = 1;
    turtle.invuln = 0;
  }

  activate(type: PowerUpType, turtle: Turtle): void {
    switch (type) {
      case "shield":
        turtle.shield = true;
        this.add(type, -1);
        break;

      case "magnet":
        this.add(type, 8);
        break;

      case "slowmo":
        this.add(type, 5);
        break;

      case "doubleScore":
        this.add(type, 8);
        break;

      case "speedBoost":
        this.add(type, 4);
        break;

      case "tiny":
        this.clearScaleEffects(turtle);
        turtle.targetScale = 0.66;
        this.add(type, 6);
        break;

      case "giant":
        this.clearScaleEffects(turtle);
        turtle.targetScale = 1.36;
        turtle.invuln = Math.max(turtle.invuln, 6);
        this.add(type, 6);
        break;

      case "invincibility":
        turtle.invuln = Math.max(turtle.invuln, 5);
        this.add(type, 5);
        break;

      case "timeFreeze":
        this.add(type, 1.7);
        break;
    }
  }

  update(dt: number, turtle: Turtle): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const effect = this.active[i];

      if (effect.type === "shield") {
        if (!turtle.shield) {
          this.active.splice(i, 1);
        }
        continue;
      }

      effect.time -= dt;

      if (effect.time <= 0) {
        this.active.splice(i, 1);
        this.removeEffect(effect.type, turtle);
      }
    }
  }

  has(type: PowerUpType): boolean {
    return this.active.some((effect) => effect.type === type && (effect.time > 0 || effect.time === -1));
  }

  consumeShield(turtle: Turtle): void {
    turtle.shield = false;
    this.active = this.active.filter((effect) => effect.type !== "shield");
  }

  private add(type: PowerUpType, time: number): void {
    const existing = this.active.find((effect) => effect.type === type);

    if (existing) {
      if (time === -1) {
        existing.time = -1;
      } else {
        existing.time = Math.max(existing.time, time);
      }
    } else {
      this.active.push({ type, time });
    }
  }

  private clearScaleEffects(turtle: Turtle): void {
    this.active = this.active.filter((effect) => effect.type !== "tiny" && effect.type !== "giant");
    turtle.targetScale = 1;
  }

  private removeEffect(type: PowerUpType, turtle: Turtle): void {
    if (type === "tiny" || type === "giant") {
      const stillHasScale = this.active.some(
        (effect) => effect.type === "tiny" || effect.type === "giant"
      );

      if (!stillHasScale) {
        turtle.targetScale = 1;
      }
    }

    if (type === "invincibility") {
      if (!this.has("giant")) turtle.invuln = 0;
    }
  }
}
