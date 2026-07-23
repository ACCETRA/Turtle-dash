import { rectsOverlap } from "../physics/collision";
import {
  lerp,
  randInt,
  randRange,
  weightedPick,
  type Rect,
  type RNG,
  type View,
} from "../utils/core";

export type CollectibleType = "shell" | "coin" | "star" | "crystal" | "egg";

const COLLECTIBLE_VALUES: Record<CollectibleType, number> = {
  shell: 1,
  coin: 2,
  star: 5,
  crystal: 12,
  egg: 25,
};

const COLLECTIBLE_COLORS: Record<CollectibleType, string> = {
  shell: "#ffd7e8",
  coin: "#ffd166",
  star: "#fff3a0",
  crystal: "#9be9ff",
  egg: "#f8f0ff",
};

class Collectible {
  active = false;
  type: CollectibleType = "shell";

  x = 0;
  y = 0;
  baseY = 0;

  prevX = 0;
  prevY = 0;

  w = 26;
  h = 26;

  value = 1;
  color = "#ffd166";
  anim = 0;

  reset(type: CollectibleType, x: number, y: number, rng: RNG): void {
    this.active = true;
    this.type = type;
    this.x = x;
    this.baseY = y;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.value = COLLECTIBLE_VALUES[type];
    this.color = COLLECTIBLE_COLORS[type];
    this.anim = rng() * 8;
  }

  update(
    dt: number,
    speed: number,
    target: { x: number; y: number },
    magnetActive: boolean,
    magnetRadius: number
  ): void {
    this.prevX = this.x;
    this.prevY = this.y;
    this.anim += dt;

    if (magnetActive) {
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist < magnetRadius) {
        this.x += dx * 8 * dt;
        this.y += dy * 8 * dt;
        return;
      }
    }

    this.x -= speed * dt;
    this.y = this.baseY + Math.sin(this.anim * 4) * 6;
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

    const pulse = 1 + Math.sin(this.anim * 6) * 0.06;
    ctx.scale(pulse, pulse);

    ctx.shadowColor = this.color;
    ctx.shadowBlur = 16;

    switch (this.type) {
      case "shell":
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(0, 0, 11, Math.PI, 0);
        ctx.lineTo(11, 4);
        ctx.lineTo(-11, 4);
        ctx.closePath();
        ctx.fill();
        break;

      case "coin":
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.42)";
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        break;

      case "star":
        this.drawStar(ctx, this.color);
        break;

      case "crystal":
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(10, 0);
        ctx.lineTo(0, 13);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        ctx.fill();
        break;

      case "egg":
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, 9, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.34)";
        ctx.beginPath();
        ctx.arc(-3, -4, 2.4, 0, Math.PI * 2);
        ctx.arc(3, 2, 1.8, 0, Math.PI * 2);
        ctx.fill();
        break;
    }

    ctx.restore();
  }

  private drawStar(ctx: CanvasRenderingContext2D, color: string): void {
    ctx.fillStyle = color;
    ctx.beginPath();

    for (let i = 0; i < 5; i++) {
      const outer = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const inner = outer + Math.PI / 5;

      ctx.lineTo(Math.cos(outer) * 12, Math.sin(outer) * 12);
      ctx.lineTo(Math.cos(inner) * 5.5, Math.sin(inner) * 5.5);
    }

    ctx.closePath();
    ctx.fill();
  }
}

export class CollectibleDirector {
  collectibles: Collectible[] = [];

  private pool: Collectible[] = [];
  private rng: RNG = Math.random;
  private nextSpawnDistance = 700;

  reset(rng: RNG): void {
    this.pool.push(...this.collectibles);
    this.collectibles = [];
    this.rng = rng;
    this.nextSpawnDistance = randRange(rng, 500, 900);
  }

  update(
    dt: number,
    speed: number,
    view: View,
    target: { x: number; y: number },
    magnetActive: boolean,
    magnetRadius: number,
    obstacleBounds: Rect[] = []
  ): void {
    this.nextSpawnDistance -= speed * dt;

    if (this.nextSpawnDistance <= 0) {
      this.spawnPattern(view, obstacleBounds);
      this.nextSpawnDistance = randRange(this.rng, 900, 1900);
    }

    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const item = this.collectibles[i];
      item.update(dt, speed, target, magnetActive, magnetRadius);

      if (!item.active || item.x < -80) {
        item.active = false;
        this.pool.push(item);
        this.collectibles.splice(i, 1);
      }
    }
  }

  reflow(deltaY: number): void {
    for (const item of this.collectibles) {
      if (!item.active) continue;

      item.y += deltaY;
      item.baseY += deltaY;
      item.prevY += deltaY;
    }
  }

  draw(ctx: CanvasRenderingContext2D, alpha = 1): void {
    for (const item of this.collectibles) {
      item.render(ctx, alpha);
    }
  }

  private spawnPattern(view: View, obstacleBounds: Rect[]): void {
    const type = weightedPick(this.rng, {
      shell: 44,
      coin: 34,
      star: 10,
      crystal: 8,
      egg: 4,
    } as Record<CollectibleType, number>);

    const count = randInt(this.rng, 4, 7);
    const startX = view.width + 120;
    const baseY = view.groundY - randRange(this.rng, 58, 190);
    const arc = this.rng() < 0.65;

    for (let i = 0; i < count; i++) {
      const item = this.pool.pop() ?? new Collectible();
      const x = startX + i * 58;
      const arcOffset = arc ? Math.sin((i / (count - 1)) * Math.PI) * 74 : 0;
      const y = Math.max(80, baseY - arcOffset);
      const bounds = { x: x - 19, y: y - 19, w: 38, h: 38 };

      if (obstacleBounds.some((obstacle) => rectsOverlap(bounds, obstacle))) {
        this.pool.push(item);
        continue;
      }

      item.reset(type, x, y, this.rng);
      this.collectibles.push(item);
    }
  }
}
