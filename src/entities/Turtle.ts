import { EventBus } from "../engine/EventBus";
import { GAME } from "../game/constants";
import { clamp, drawRoundRect, lerp, type View } from "../utils/core";

export type TurtleState =
  | "idle"
  | "run"
  | "jump"
  | "doubleJump"
  | "slide"
  | "hit"
  | "dead"
  | "sleep";

export interface TurtleSkin {
  id: string;
  name: string;
  shell: string;
  shellDark: string;
  skin: string;
  skinDark: string;
  belly: string;
}

export const TURTLE_SKINS: TurtleSkin[] = [
  {
    id: "classic",
    name: "Classic",
    shell: "#3fae6a",
    shellDark: "#2c8a52",
    skin: "#8ee08a",
    skinDark: "#68c46d",
    belly: "#f7f7d8",
  },
  {
    id: "ocean",
    name: "Ocean",
    shell: "#2f8fca",
    shellDark: "#1f6fa5",
    skin: "#8fe8ff",
    skinDark: "#5ecfe9",
    belly: "#eaffff",
  },
  {
    id: "sunset",
    name: "Sunset",
    shell: "#ff8f5e",
    shellDark: "#e0663a",
    skin: "#ffd08a",
    skinDark: "#f0a860",
    belly: "#fff3dd",
  },
  {
    id: "mint",
    name: "Mint",
    shell: "#59d6b4",
    shellDark: "#38b394",
    skin: "#c9ffe9",
    skinDark: "#8fe8c9",
    belly: "#f8fff9",
  },
  {
    id: "midnight",
    name: "Midnight",
    shell: "#5b6ee1",
    shellDark: "#4153c0",
    skin: "#a3b2ff",
    skinDark: "#7d8ff0",
    belly: "#eef1ff",
  },
];

export class Turtle {
  x = 210;
  y = 0;
  vy = 0;

  // Position at the start of the last fixed update, used to interpolate the
  // render between simulation steps so motion stays smooth above 60 Hz.
  private prevX = this.x;
  private prevY = this.y;

  state: TurtleState = "idle";

  grounded = true;
  shield = false;
  invuln = 0;

  targetScale = 1;
  scale = 1;

  private width = GAME.turtleWidth;
  private height = GAME.turtleHeight;
  private slideHeight = GAME.slideHeight;

  private animTime = 0;
  private runCycle = 0;
  private idleTime = 0;

  private blinkTimer = 2.4;
  private blinkAmount = 0;

  private squash = 1;
  private stretch = 1;
  private rotation = 0;

  private coyote = 0;
  private jumpBuffer = 0;
  private jumpHeld = false;
  private doubleJumpAvailable = true;

  private slideTimer = 0;
  private slideCooldown = 0;
  private hitFlash = 0;

  private skin: TurtleSkin;

  constructor(
    private bus: EventBus,
    private view: View,
    skinId: string
  ) {
    this.skin = TURTLE_SKINS.find((s) => s.id === skinId) ?? TURTLE_SKINS[0];
    this.reset();
  }

  setSkin(skinId: string): void {
    this.skin = TURTLE_SKINS.find((s) => s.id === skinId) ?? this.skin;
  }

  reset(): void {
    this.x = Math.min(240, this.view.width * 0.24);
    this.y = this.view.groundY - this.height / 2;
    this.vy = 0;
    this.state = "idle";
    this.grounded = true;
    this.shield = false;
    this.invuln = 0;
    this.targetScale = 1;
    this.scale = 1;
    this.animTime = 0;
    this.runCycle = 0;
    this.idleTime = 0;
    this.blinkTimer = 2.4;
    this.blinkAmount = 0;
    this.squash = 1;
    this.stretch = 1;
    this.rotation = 0;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumpHeld = false;
    this.doubleJumpAvailable = true;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.hitFlash = 0;

    this.prevX = this.x;
    this.prevY = this.y;
  }

  snapToGround(groundY: number): void {
    if (this.grounded || this.state === "idle" || this.state === "sleep") {
      this.y = groundY - (this.currentHeight * this.scale) / 2;
      this.prevY = this.y;
    }
  }

  reflow(deltaY: number, groundY: number): void {
    if (this.grounded || this.state === "idle" || this.state === "sleep") {
      this.snapToGround(groundY);
      return;
    }

    this.y += deltaY;
    this.prevY += deltaY;
  }

  private get currentHeight(): number {
    return this.isSliding ? this.slideHeight : this.height;
  }

  private get isSliding(): boolean {
    return this.slideTimer > 0 && this.grounded;
  }

  pressJump(): void {
    this.wake();
    this.jumpHeld = true;
    this.jumpBuffer = GAME.jumpBufferTime;
  }

  releaseJump(): void {
    this.jumpHeld = false;

    if (this.vy < -80) {
      this.vy *= GAME.jumpCutMultiplier;
    }
  }

  pressSlide(): void {
    this.wake();

    if (this.grounded && this.slideCooldown <= 0) {
      this.slideTimer = GAME.slideDuration;
      this.slideCooldown = GAME.slideDuration + GAME.slideCooldown;
      this.bus.emit("turtle:slide");
    } else if (!this.grounded) {
      this.vy = Math.max(this.vy, 780);
    }
  }

  private wake(): void {
    this.idleTime = 0;
    if (this.state === "sleep") this.state = "idle";
  }

  private doJump(isDouble: boolean): void {
    this.vy = isDouble ? GAME.doubleJumpVelocity : GAME.jumpVelocity;
    this.grounded = false;
    this.coyote = 0;
    this.jumpBuffer = 0;

    if (isDouble) {
      this.doubleJumpAvailable = false;
      this.state = "doubleJump";
      this.bus.emit("turtle:doubleJump");
    } else {
      this.state = "jump";
      this.bus.emit("turtle:jump");
    }

    this.squash = 0.78;
    this.stretch = 1.26;
  }

  update(dt: number, speed: number, groundY: number): void {
    this.prevX = this.x;
    this.prevY = this.y;

    this.animTime += dt;
    this.runCycle += dt * (4 + speed * 0.02);

    if (this.state === "dead") {
      this.vy += GAME.gravity * 0.42 * dt;
      this.y += this.vy * dt;
      this.rotation += dt * 6;
      return;
    }

    if (this.invuln > 0) this.invuln -= dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.slideCooldown > 0) this.slideCooldown -= dt;

    if (this.slideTimer > 0) {
      this.slideTimer -= dt;
    }

    this.scale = lerp(this.scale, this.targetScale, dt * 8);

    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkAmount = 1;
      this.blinkTimer = 1.7 + Math.random() * 3.4;
    }

    if (this.blinkAmount > 0) {
      this.blinkAmount = Math.max(0, this.blinkAmount - dt * 8);
    }

    if (this.jumpBuffer > 0) this.jumpBuffer -= dt;
    if (this.coyote > 0) this.coyote -= dt;

    if (this.jumpBuffer > 0) {
      if (this.grounded || this.coyote > 0) {
        this.doJump(false);
      } else if (this.doubleJumpAvailable) {
        this.doJump(true);
      }
    }

    const holdingJump = this.jumpHeld && this.vy < 0;
    this.vy += GAME.gravity * (holdingJump ? 0.82 : 1) * dt;
    this.vy = Math.min(this.vy, GAME.maxFallSpeed);

    this.y += this.vy * dt;

    const halfHeight = (this.currentHeight * this.scale) / 2;

    if (this.y + halfHeight >= groundY) {
      if (!this.grounded) {
        this.bus.emit("turtle:land");
        this.squash = 0.72;
        this.stretch = 1.28;
      }

      this.grounded = true;
      this.vy = 0;
      this.y = groundY - halfHeight;
      this.doubleJumpAvailable = true;
      this.coyote = GAME.coyoteTime;
    } else {
      if (this.grounded) {
        this.grounded = false;
        this.coyote = GAME.coyoteTime;
      }
    }

    if (this.state !== "hit") {
      if (!this.grounded) {
        this.state = this.doubleJumpAvailable ? "jump" : "doubleJump";
      } else if (this.isSliding) {
        this.state = "slide";
      } else if (speed > 5) {
        this.state = "run";
      } else {
        this.idleTime += dt;
        this.state = this.idleTime > 4.5 ? "sleep" : "idle";
      }
    }

    if (speed > 5 || !this.grounded) {
      this.idleTime = 0;
    }

    this.squash = lerp(this.squash, 1, dt * 10);
    this.stretch = lerp(this.stretch, 1, dt * 10);

    this.rotation = this.grounded ? 0 : clamp(this.vy / 2600, -0.22, 0.34);
  }

  onHit(): boolean {
    if (this.state === "dead") return true;

    if (this.invuln > 0) {
      return false;
    }

    if (this.shield) {
      this.shield = false;
      this.invuln = GAME.hitInvulnerability;
      this.hitFlash = 0.5;
      this.bus.emit("turtle:shieldBreak");
      return false;
    }

    this.state = "dead";
    this.vy = -560;
    this.grounded = false;
    this.rotation = 0;
    this.bus.emit("turtle:death");

    return true;
  }

  getHitbox(): Rect {
    const w = (this.width * (this.isSliding ? 1.06 : 1) - 10) * this.scale;
    const h = (this.currentHeight - 8) * this.scale;

    return {
      x: this.x - w / 2,
      y: this.y - h / 2,
      w,
      h,
    };
  }

  render(ctx: CanvasRenderingContext2D, time: number, reducedMotion: boolean, alpha = 1): void {
    const groundY = this.view.groundY;
    const rx = lerp(this.prevX, this.x, alpha);
    const ry = lerp(this.prevY, this.y, alpha);
    const bottom = ry + (this.currentHeight * this.scale) / 2;
    const airAmount = clamp((groundY - bottom) / 170, 0, 1);
    const shadowScale = 1 - airAmount * 0.34;

    ctx.save();
    ctx.globalAlpha = 0.18 * shadowScale;
    ctx.fillStyle = "#000000";
    ctx.beginPath();
    ctx.ellipse(rx, groundY + 8, 34 * shadowScale * this.scale, 9 * shadowScale * this.scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();

    if (this.invuln > 0 && Math.floor(time * 18) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    ctx.translate(rx, ry + this.currentHeight * 0.04);
    ctx.scale(this.scale * this.squash, this.scale * this.stretch);
    ctx.rotate(this.rotation);

    const skin = this.skin;
    const legPhase = this.runCycle;
    const airborne = !this.grounded;
    const legLift = airborne ? -7 : 0;

    this.drawLeg(ctx, -17, 14, Math.sin(legPhase) * 8 + legLift, skin.skinDark);
    this.drawLeg(ctx, 10, 14, Math.sin(legPhase + Math.PI) * 8 + legLift, skin.skinDark);

    ctx.fillStyle = skin.skinDark;
    ctx.beginPath();
    ctx.ellipse(-28, 2, 7, 4, -0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = skin.shell;
    ctx.beginPath();
    ctx.ellipse(-2, -2, 27, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = skin.shellDark;
    ctx.beginPath();
    ctx.ellipse(-2, -8, 18, 11, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgba(skin.shellDark, 0.42);
    ctx.beginPath();
    ctx.arc(-12, 0, 4.6, 0, Math.PI * 2);
    ctx.arc(2, 3, 5.2, 0, Math.PI * 2);
    ctx.arc(13, -2, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = skin.belly;
    ctx.beginPath();
    ctx.ellipse(2, 12, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    this.drawLeg(ctx, -8, 17, Math.sin(legPhase + Math.PI) * 9 + legLift, skin.skin);
    this.drawLeg(ctx, 17, 17, Math.sin(legPhase) * 9 + legLift, skin.skin);

    let headX = 25;
    let headY = -9 + (reducedMotion ? 0 : Math.sin(legPhase * 2) * 2);

    if (this.state === "slide") {
      headX = 31;
      headY = 5;
    }

    if (this.state === "jump" || this.state === "doubleJump") {
      headY = -15;
    }

    if (this.state === "sleep") {
      headY = 3;
    }

    ctx.fillStyle = skin.skin;
    ctx.beginPath();
    ctx.ellipse(headX, headY, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    const eyeOpen = this.state === "sleep" ? 0.12 : 1 - clamp(this.blinkAmount, 0, 1);

    if (this.state === "dead") {
      ctx.strokeStyle = "#203024";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(headX + 1, headY - 5);
      ctx.lineTo(headX + 7, headY + 1);
      ctx.moveTo(headX + 7, headY - 5);
      ctx.lineTo(headX + 1, headY + 1);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(headX + 4, headY - 2, 4.4, 4.4 * eyeOpen, 0, 0, Math.PI * 2);
      ctx.fill();

      if (eyeOpen > 0.25) {
        ctx.fillStyle = "#1d2b22";
        ctx.beginPath();
        ctx.arc(headX + 5.4, headY - 2, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = rgba("#ffffff", 0.34);
    ctx.beginPath();
    ctx.arc(headX + 2.6, headY - 4.4, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Drawn outside the squash/stretch/rotate transform so the shield always
    // reads as a clean circle instead of warping with the turtle's animation.
    if (this.shield) {
      const shieldPulse = reducedMotion ? 1 : 1 + Math.sin(time * 6) * 0.06;

      ctx.save();
      ctx.translate(rx, ry + this.currentHeight * 0.04);
      ctx.scale(this.scale, this.scale);
      ctx.strokeStyle = rgba("#8be9fd", 0.85);
      ctx.lineWidth = 3;
      ctx.shadowColor = rgba("#8be9fd", 0.55);
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(0, 0, 40 * shieldPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawLeg(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    swing: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(swing * 0.03);
    ctx.fillStyle = color;
    drawRoundRect(ctx, -4, -4 + swing * 0.18, 10, 16, 5);
    ctx.fill();
    ctx.restore();
  }
}

function rgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const int = parseInt(clean, 16);
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

type Rect = { x: number; y: number; w: number; h: number };
