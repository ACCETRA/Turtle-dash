import { describe, expect, it } from "vitest";
import { EventBus } from "../engine/EventBus";
import { Turtle } from "../entities/Turtle";
import type { View } from "../utils/core";
import { PowerUpManager } from "./PowerUpSystem";

const view: View = { width: 800, height: 400, groundY: 300, dpr: 1 };

describe("PowerUpManager", () => {
  it("restores normal turtle scale when a scale effect expires", () => {
    const turtle = new Turtle(new EventBus(), view, "classic");
    const manager = new PowerUpManager();

    manager.activate("tiny", turtle);
    expect(turtle.targetScale).toBe(0.66);

    manager.update(6.1, turtle);

    expect(manager.has("tiny")).toBe(false);
    expect(turtle.targetScale).toBe(1);
  });
});
