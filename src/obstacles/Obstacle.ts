import { drawRoundRect, lerp, rgba, type RNG } from "../utils/core";
import type { ThemePalette } from "../themes/ThemeManager";

export type ObstacleType = "rock" | "log" | "bush" | "crab" | "coconut" | "bird";

export class Obstacle {
  active = false;
  type: ObstacleType = "rock";

  x = 0;
  y = 0;
  baseY = 0;
  w = 0;
  h = 0;
  vx = 0;

  private prevX = 0;
  private prevY = 0;

  anim = 0;
  rotation = 0;
  variant = 0;

  reset(type: ObstacleType, x: number, groundY: number, rng: RNG, variant = 0): void {
    this.active = true;
    this.type = type;
    this.x = x;
    this.vx = 0;
    this.anim = rng() * 10;
    this.rotation = 0;
    this.variant = variant;
    this.baseY = 0;

    switch (type) {
      case "rock":
        this.w = 48;
        this.h = 44;
        this.y = groundY - this.h / 2;
        break;

      case "log":
        this.w = 116;
        this.h = 42;
        this.y = groundY - this.h / 2;
        break;

      case "bush":
        this.w = 68;
        this.h = 48;
        this.y = groundY - this.h / 2;
        break;

      case "crab":
        this.w = 58;
        this.h = 40;
        this.vx = 34;
        this.y = groundY - this.h / 2;
        break;

      case "coconut":
        this.w = 44;
        this.h = 44;
        this.vx = 158;
        this.y = groundY - this.h / 2;
        break;

      case "bird":
        this.w = 54;
        this.h = 30;
        this.baseY = variant === 0 ? groundY - 58 : groundY - 118;
        this.y = this.baseY;
        break;
    }

    this.baseY = this.baseY || this.y;

    this.prevX = this.x;
    this.prevY = this.y;
  }

  update(dt: number, speed: number): void {
    this.prevX = this.x;
    this.prevY = this.y;

    this.anim += dt;
    this.x -= (speed + this.vx) * dt;

    if (this.type === "bird") {
      this.y = this.baseY + Math.sin(this.anim * 6) * 6;
    }

    if (this.type === "coconut") {
      this.rotation += dt * 11;
    }
  }

  reflow(deltaY: number): void {
    this.y += deltaY;
    this.baseY += deltaY;
    this.prevY += deltaY;
  }

  getHitbox(): Rect {
    const insetX = this.type === "bush" ? 10 : 6;
    const insetY = this.type === "bird" ? 7 : 5;

    return {
      x: this.x - this.w / 2 + insetX,
      y: this.y - this.h / 2 + insetY,
      w: this.w - insetX * 2,
      h: this.h - insetY * 2,
    };
  }

  render(ctx: CanvasRenderingContext2D, palette: ThemePalette, time: number, alpha = 1): void {
    ctx.save();
    ctx.translate(lerp(this.prevX, this.x, alpha), lerp(this.prevY, this.y, alpha));

    switch (this.type) {
      case "rock":
        this.renderRock(ctx, palette);
        break;
      case "log":
        this.renderLog(ctx, palette);
        break;
      case "bush":
        this.renderBush(ctx, palette);
        break;
      case "crab":
        this.renderCrab(ctx, time);
        break;
      case "coconut":
        this.renderCoconut(ctx);
        break;
      case "bird":
        this.renderBird(ctx, time);
        break;
    }

    ctx.restore();
  }

  private renderRock(ctx: CanvasRenderingContext2D, palette: ThemePalette): void {
    ctx.fillStyle = palette.obstacle;
    ctx.beginPath();
    ctx.ellipse(0, 0, this.w / 2, this.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgba("#ffffff", 0.18);
    ctx.beginPath();
    ctx.ellipse(-8, -8, 10, 6, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgba("#000000", 0.12);
    ctx.beginPath();
    ctx.ellipse(8, 10, 14, 7, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderLog(ctx: CanvasRenderingContext2D, palette: ThemePalette): void {
    ctx.fillStyle = palette.obstacleDark;
    drawRoundRect(ctx, -this.w / 2, -this.h / 2, this.w, this.h, 20);
    ctx.fill();

    ctx.fillStyle = palette.obstacle;
    drawRoundRect(ctx, -this.w / 2 + 6, -this.h / 2 + 5, this.w - 12, this.h - 12, 16);
    ctx.fill();

    ctx.strokeStyle = rgba("#000000", 0.16);
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.arc(-this.w / 2 + 18, 0, 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(this.w / 2 - 18, 0, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  private renderBush(ctx: CanvasRenderingContext2D, palette: ThemePalette): void {
    ctx.fillStyle = palette.obstacle;
    ctx.beginPath();
    ctx.arc(-16, 4, 18, 0, Math.PI * 2);
    ctx.arc(0, -6, 22, 0, Math.PI * 2);
    ctx.arc(18, 5, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgba("#ffffff", 0.12);
    ctx.beginPath();
    ctx.arc(-4, -12, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderCrab(ctx: CanvasRenderingContext2D, time: number): void {
    const wiggle = Math.sin(time * 10) * 4;

    ctx.strokeStyle = "#d85555";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";

    for (let i = -1; i <= 1; i += 2) {
      ctx.beginPath();
      ctx.moveTo(i * 16, 8);
      ctx.lineTo(i * 26, 16 + wiggle * i);
      ctx.stroke();
    }

    ctx.fillStyle = "#ef6464";
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#d85555";
    ctx.beginPath();
    ctx.arc(-24, -6 + wiggle, 7, 0, Math.PI * 2);
    ctx.arc(24, -6 - wiggle, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-7, -10, 5, 0, Math.PI * 2);
    ctx.arc(7, -10, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#243044";
    ctx.beginPath();
    ctx.arc(-6, -10, 2.2, 0, Math.PI * 2);
    ctx.arc(8, -10, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderCoconut(ctx: CanvasRenderingContext2D): void {
    ctx.rotate(this.rotation);

    ctx.fillStyle = "#8a5a34";
    ctx.beginPath();
    ctx.arc(0, 0, this.w / 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgba("#000000", 0.18);
    ctx.beginPath();
    ctx.arc(-7, -4, 3, 0, Math.PI * 2);
    ctx.arc(6, -6, 3, 0, Math.PI * 2);
    ctx.arc(0, 7, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rgba("#ffffff", 0.16);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, this.w / 2 - 5, -0.8, 0.8);
    ctx.stroke();
  }

  private renderBird(ctx: CanvasRenderingContext2D, time: number): void {
    const flap = Math.sin(time * 14) * 12;

    ctx.fillStyle = "#5b6ee1";
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#8be9fd";
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.lineTo(-18, -14 - flap);
    ctx.lineTo(4, -4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(18, -2);
    ctx.lineTo(30, 2);
    ctx.lineTo(18, 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#101828";
    ctx.beginPath();
    ctx.arc(10, -3, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

type Rect = { x: number; y: number; w: number; h: number };
