// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { EventBus } from "./EventBus";
import { Input, type InputEvent } from "./Input";

describe("Input", () => {
  it("releases held actions on blur or when the document becomes hidden", () => {
    const canvas = document.createElement("canvas");
    document.body.appendChild(canvas);

    const bus = new EventBus();
    const events: InputEvent[] = [];
    bus.on("input", (event) => events.push(event));
    new Input(bus, canvas);

    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
    window.dispatchEvent(new Event("blur"));
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "hidden",
    });
    document.dispatchEvent(new Event("visibilitychange"));

    expect(events).toEqual([
      { action: "jump", type: "pressed" },
      { action: "jump", type: "released" },
      { action: "jump", type: "pressed" },
      { action: "jump", type: "released" },
    ]);
  });
});
