import { Obstacle, type ObstacleType } from "./Obstacle";
import { clamp, lerp, randRange, weightedPick, type RNG, type View } from "../utils/core";
import type { ThemePalette } from "../themes/ThemeManager";

export class ObstacleDirector {
  obstacles: Obstacle[] = [];

  private pool: Obstacle[] = [];
  private rng: RNG = Math.random;
  private nextSpawnDistance = 900;
  private lastBirdAt = -9999;
  private distance = 0;

  reset(rng: RNG): void {
    this.pool.push(...this.obstacles);
    this.obstacles = [];
    this.rng = rng;
    this.nextSpawnDistance = 920;
    this.lastBirdAt = -9999;
    this.distance = 0;
  }

  reflow(deltaY: number): void {
    for (const obstacle of this.obstacles) {
      if (obstacle.active) obstacle.reflow(deltaY);
    }
  }

  update(
    dt: number,
    speed: number,
    view: View,
    difficulty: number,
    weights: Record<string, number>
  ): void {
    this.distance += speed * dt;
    this.nextSpawnDistance -= speed * dt;

    if (this.nextSpawnDistance <= 0) {
      const extraGap = this.spawnPattern(view, difficulty, weights);
      this.nextSpawnDistance = this.computeGap(speed, difficulty) + extraGap;
    }

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obstacle = this.obstacles[i];
      obstacle.update(dt, speed);

      if (obstacle.x < -260 || !obstacle.active) {
        obstacle.active = false;
        this.pool.push(obstacle);
        this.obstacles.splice(i, 1);
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, palette: ThemePalette, time: number, alpha = 1): void {
    for (const obstacle of this.obstacles) {
      obstacle.render(ctx, palette, time, alpha);
    }
  }

  /** Spawns the next obstacle(s) and returns extra spacing to add to the base gap. */
  private spawnPattern(view: View, difficulty: number, weights: Record<string, number>): number {
    let extraGap = 0;
    let type = weightedPick(this.rng, weights as Record<ObstacleType, number>);

    if (type === "bird" && difficulty < 0.12) type = "rock";
    if (type === "coconut" && difficulty < 0.2) type = "rock";
    if (type === "crab" && difficulty < 0.15) type = "bush";

    if (type === "bird" && this.distance - this.lastBirdAt < 1400) {
      type = "rock";
    }

    const x = view.width + 140;
    const variant = type === "bird" ? (this.rng() < 0.64 ? 0 : 1) : 0;

    this.spawn(type, x, view.groundY, variant);

    if (type === "bird") {
      this.lastBirdAt = this.distance;
      extraGap += 220;
    }

    if (difficulty > 0.58 && (type === "rock" || type === "bush") && this.rng() < 0.24) {
      const secondX = x + randRange(this.rng, 360, 480);
      const secondType: ObstacleType = this.rng() < 0.5 ? "rock" : "bush";
      this.spawn(secondType, secondX, view.groundY, 0);
      extraGap += 260;
    }

    return extraGap;
  }

  private spawn(type: ObstacleType, x: number, groundY: number, variant: number): void {
    const obstacle = this.pool.pop() ?? new Obstacle();
    obstacle.reset(type, x, groundY, this.rng, variant);
    this.obstacles.push(obstacle);
  }

  private computeGap(speed: number, difficulty: number): number {
    const reaction = lerp(0.96, 0.58, clamp(difficulty, 0, 1));
    const gap = speed * reaction + randRange(this.rng, 150, 430);
    return clamp(gap, 470, 1500);
  }
}
