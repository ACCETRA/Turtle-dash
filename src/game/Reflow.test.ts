import { describe, expect, it } from "vitest";
import { CollectibleDirector } from "../collectibles/CollectibleDirector";
import { ObstacleDirector } from "../obstacles/ObstacleDirector";
import { PowerUpDirector } from "../powerups/PowerUpSystem";
import type { View } from "../utils/core";

const view: View = { width: 800, height: 400, groundY: 300, dpr: 1 };
const rng = () => 0;

describe("world reflow", () => {
  it("moves obstacle y, baseY, and interpolation state together", () => {
    const director = new ObstacleDirector();
    director.reset(rng);
    director.update(1, 1000, view, 0, { rock: 1 });

    const obstacle = director.obstacles[0];
    const before = { y: obstacle.y, baseY: obstacle.baseY };
    director.reflow(60);

    expect(obstacle.y).toBe(before.y + 60);
    expect(obstacle.baseY).toBe(before.baseY + 60);
  });

  it("moves live collectibles and power-ups with the ground", () => {
    const collectibles = new CollectibleDirector();
    collectibles.reset(rng);
    collectibles.update(1, 1000, view, { x: 0, y: 0 }, false, 0);

    const powerups = new PowerUpDirector();
    powerups.reset(rng);
    powerups.update(1, 2199, view);
    powerups.update(0.001, 1001, view);

    const collectible = collectibles.collectibles[0];
    const powerup = powerups.powerups[0];
    const collectiblePosition = { y: collectible.y, baseY: collectible.baseY };
    const powerupPosition = { y: powerup.y, baseY: powerup.baseY };

    collectibles.reflow(-45);
    powerups.reflow(-45);

    expect(collectible.y).toBe(collectiblePosition.y - 45);
    expect(collectible.baseY).toBe(collectiblePosition.baseY - 45);
    expect(powerup.y).toBe(powerupPosition.y - 45);
    expect(powerup.baseY).toBe(powerupPosition.baseY - 45);
  });

  it("does not spawn collectibles or power-ups inside obstacle bounds", () => {
    const blocked = [{ x: 0, y: 0, w: 2000, h: 1000 }];

    const collectibles = new CollectibleDirector();
    collectibles.reset(rng);
    collectibles.update(1, 500, view, { x: 0, y: 0 }, false, 0, blocked);

    const powerups = new PowerUpDirector();
    powerups.reset(rng);
    powerups.update(1, 2199, view, blocked);
    powerups.update(0.001, 1001, view, blocked);

    expect(collectibles.collectibles).toHaveLength(0);
    expect(powerups.powerups).toHaveLength(0);
  });
});
