import { clamp, rgba, type View } from "../utils/core";

type ParticleShape = "circle" | "line" | "leaf" | "spark";
type ParticleSpace = "world" | "screen";

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  rotation: number;
  rotationSpeed: number;
  shape: ParticleShape;
  space: ParticleSpace;
}

export class ParticleSystem {
  private particles: Particle[] = [];
  private maxParticles = 560;
  private ambientAccumulator = 0;

  clear(): void {
    this.particles.forEach((p) => (p.active = false));
  }

  private spawn(): Particle | null {
    const inactive = this.particles.find((p) => !p.active);
    if (inactive) return inactive;

    if (this.particles.length < this.maxParticles) {
      const p: Particle = {
        active: true,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 1,
        maxLife: 1,
        size: 4,
        color: "#ffffff",
        gravity: 0,
        rotation: 0,
        rotationSpeed: 0,
        shape: "circle",
        space: "world",
      };

      this.particles.push(p);
      return p;
    }

    return null;
  }

  emitDust(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      const p = this.spawn();
      if (!p) return;

      p.active = true;
      p.x = x + (Math.random() - 0.5) * 26;
      p.y = y + (Math.random() - 0.5) * 8;
      p.vx = (Math.random() - 0.5) * 130;
      p.vy = -Math.random() * 120 - 20;
      p.life = p.maxLife = 0.34 + Math.random() * 0.22;
      p.size = 2 + Math.random() * 4;
      p.color = color;
      p.gravity = 620;
      p.rotation = 0;
      p.rotationSpeed = 0;
      p.shape = "circle";
      p.space = "world";
    }
  }

  emitLanding(x: number, y: number, color: string): void {
    for (let i = 0; i < 16; i++) {
      const p = this.spawn();
      if (!p) return;

      const dir = Math.random() > 0.5 ? 1 : -1;

      p.active = true;
      p.x = x + (Math.random() - 0.5) * 18;
      p.y = y;
      p.vx = dir * (40 + Math.random() * 170);
      p.vy = -Math.random() * 90;
      p.life = p.maxLife = 0.38 + Math.random() * 0.2;
      p.size = 2 + Math.random() * 5;
      p.color = color;
      p.gravity = 720;
      p.shape = "circle";
      p.space = "world";
    }
  }

  emitCollect(x: number, y: number, color: string): void {
    for (let i = 0; i < 14; i++) {
      const p = this.spawn();
      if (!p) return;

      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 180;

      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.life = p.maxLife = 0.42 + Math.random() * 0.24;
      p.size = 2 + Math.random() * 3.5;
      p.color = color;
      p.gravity = 120;
      p.shape = "spark";
      p.space = "world";
    }
  }

  emitImpact(x: number, y: number): void {
    for (let i = 0; i < 24; i++) {
      const p = this.spawn();
      if (!p) return;

      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 260;

      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.life = p.maxLife = 0.45 + Math.random() * 0.3;
      p.size = 2 + Math.random() * 5;
      p.color = i % 3 === 0 ? "#ffffff" : "#ffd166";
      p.gravity = 500;
      p.shape = i % 4 === 0 ? "spark" : "circle";
      p.space = "world";
    }
  }

  emitAmbient(
    dt: number,
    view: View,
    type: string,
    color: string,
    reducedMotion: boolean
  ): void {
    const rates: Record<string, number> = {
      rain: 110,
      snow: 34,
      leaves: 9,
      fireflies: 7,
      petals: 8,
      dust: 3,
    };

    const rate = (rates[type] ?? 0) * (reducedMotion ? 0.22 : 1);
    this.ambientAccumulator += rate * dt;

    while (this.ambientAccumulator >= 1) {
      this.ambientAccumulator -= 1;

      const p = this.spawn();
      if (!p) break;

      p.active = true;
      p.color = color;
      p.space = "screen";
      p.gravity = 0;
      p.rotation = Math.random() * Math.PI;
      p.rotationSpeed = (Math.random() - 0.5) * 4;

      if (type === "rain") {
        p.x = Math.random() * view.width;
        p.y = -20;
        p.vx = -120;
        p.vy = 820 + Math.random() * 320;
        p.life = p.maxLife = 1.1;
        p.size = 10 + Math.random() * 10;
        p.shape = "line";
      } else if (type === "snow") {
        p.x = Math.random() * view.width;
        p.y = -12;
        p.vx = (Math.random() - 0.5) * 46;
        p.vy = 58 + Math.random() * 92;
        p.life = p.maxLife = 6;
        p.size = 1.5 + Math.random() * 3.5;
        p.shape = "circle";
      } else if (type === "leaves" || type === "petals") {
        p.x = view.width + 20;
        p.y = Math.random() * (view.groundY - 80);
        p.vx = -120 - Math.random() * 120;
        p.vy = 26 + Math.random() * 54;
        p.life = p.maxLife = 6;
        p.size = 4 + Math.random() * 5;
        p.shape = "leaf";
      } else if (type === "fireflies") {
        p.x = Math.random() * view.width;
        p.y = view.groundY - 40 - Math.random() * 220;
        p.vx = (Math.random() - 0.5) * 36;
        p.vy = (Math.random() - 0.5) * 24;
        p.life = p.maxLife = 2.4 + Math.random() * 1.8;
        p.size = 1.6 + Math.random() * 2.4;
        p.shape = "spark";
      } else {
        p.x = view.width + 10;
        p.y = view.groundY - 8 - Math.random() * 26;
        p.vx = -160 - Math.random() * 80;
        p.vy = (Math.random() - 0.5) * 18;
        p.life = p.maxLife = 2.4;
        p.size = 1.5 + Math.random() * 3;
        p.shape = "circle";
      }
    }
  }

  update(dt: number, worldSpeed: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }

      if (p.space === "world") {
        p.x -= worldSpeed * 0.36 * dt;
      }

      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.rotationSpeed * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      if (!p.active) continue;

      const alpha = clamp(p.life / p.maxLife, 0, 1);

      ctx.save();
      ctx.globalAlpha = alpha;

      if (p.shape === "spark") {
        ctx.globalCompositeOperation = "lighter";
      }

      if (p.shape === "line") {
        ctx.strokeStyle = rgba(p.color, alpha * 0.7);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.vx * 0.012, p.y + p.vy * 0.012);
        ctx.stroke();
      } else if (p.shape === "leaf") {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = rgba(p.color, alpha * 0.85);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else {
        ctx.fillStyle = rgba(p.color, alpha * 0.82);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }
}