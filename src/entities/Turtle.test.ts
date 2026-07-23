import { describe, expect, it } from "vitest";
import { EventBus } from "../engine/EventBus";
import type { View } from "../utils/core";
import { Turtle } from "./Turtle";

const STEP = 1 / 60;

const makeView = (): View => ({ width: 800, height: 400, groundY: 300, dpr: 1 });

describe("Turtle physics", () => {
  it("starts grounded", () => {
    const turtle = new Turtle(new EventBus(), makeView(), "classic");
    expect(turtle.grounded).toBe(true);
  });

  it("leaves the ground on a buffered jump and lands again", () => {
    const bus = new EventBus();
    let jumped = false;
    bus.on("turtle:jump", () => {
      jumped = true;
    });

    const turtle = new Turtle(bus, makeView(), "classic");

    turtle.pressJump();
    turtle.update(STEP, 400, 300);

    expect(jumped).toBe(true);
    expect(turtle.grounded).toBe(false);

    for (let i = 0; i < 300 && !turtle.grounded; i++) {
      turtle.update(STEP, 400, 300);
    }

    expect(turtle.grounded).toBe(true);
  });

  it("allows exactly one air double jump", () => {
    const bus = new EventBus();
    let doubles = 0;
    bus.on("turtle:doubleJump", () => {
      doubles += 1;
    });

    const turtle = new Turtle(bus, makeView(), "classic");

    turtle.pressJump();
    turtle.update(STEP, 400, 300);

    turtle.pressJump();
    turtle.update(STEP, 400, 300);
    expect(doubles).toBe(1);

    // A further press while still airborne must not spawn another double jump.
    turtle.pressJump();
    turtle.update(STEP, 400, 300);
    expect(doubles).toBe(1);
  });

  it("reports death through onHit when unshielded", () => {
    const bus = new EventBus();
    let died = false;
    bus.on("turtle:death", () => {
      died = true;
    });

    const turtle = new Turtle(bus, makeView(), "classic");

    expect(turtle.onHit()).toBe(true);
    expect(died).toBe(true);
    expect(turtle.state).toBe("dead");
  });

  it("consumes a shield instead of dying", () => {
    const turtle = new Turtle(new EventBus(), makeView(), "classic");
    turtle.shield = true;

    expect(turtle.onHit()).toBe(false);
    expect(turtle.shield).toBe(false);
    expect(turtle.invuln).toBeGreaterThan(0);
  });
});
