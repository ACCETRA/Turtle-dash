import { describe, expect, it, vi } from "vitest";
import { EventBus } from "./EventBus";

describe("EventBus", () => {
  it("delivers payloads to subscribers", () => {
    const bus = new EventBus();
    const handler = vi.fn();

    bus.on("achievement:unlocked", handler);
    bus.emit("achievement:unlocked", { id: "x", name: "X", description: "d" });

    expect(handler).toHaveBeenCalledWith({ id: "x", name: "X", description: "d" });
  });

  it("supports void events emitted without a payload", () => {
    const bus = new EventBus();
    const handler = vi.fn();

    bus.on("turtle:jump", handler);
    bus.emit("turtle:jump");

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("stops delivering after the returned unsubscribe runs", () => {
    const bus = new EventBus();
    const handler = vi.fn();

    const off = bus.on("ui:click", handler);
    bus.emit("ui:click");
    off();
    bus.emit("ui:click");

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("off removes only the targeted handler", () => {
    const bus = new EventBus();
    const a = vi.fn();
    const b = vi.fn();

    bus.on("ui:hover", a);
    bus.on("ui:hover", b);
    bus.off("ui:hover", a);
    bus.emit("ui:hover");

    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
  });

  it("clear removes all handlers", () => {
    const bus = new EventBus();
    const handler = vi.fn();

    bus.on("settings:changed", handler);
    bus.clear();
    bus.emit("settings:changed");

    expect(handler).not.toHaveBeenCalled();
  });
});
