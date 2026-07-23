import { EventBus } from "./EventBus";

export type InputAction = "jump" | "slide" | "pause" | "start";
export type InputType = "pressed" | "released";

export interface InputEvent {
  action: InputAction;
  type: InputType;
}

const KEY_MAP: Record<string, InputAction> = {
  Space: "jump",
  ArrowUp: "jump",
  KeyW: "jump",
  ArrowDown: "slide",
  KeyS: "slide",
  KeyP: "pause",
  Escape: "pause",
  Enter: "start",
};

export class Input {
  private pressed = new Set<InputAction>();

  constructor(
    private bus: EventBus,
    canvas: HTMLCanvasElement
  ) {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.releaseAll);
    document.addEventListener("visibilitychange", this.onVisibilityChange);

    canvas.addEventListener("pointerdown", this.onCanvasPointerDown);
    window.addEventListener("pointerup", this.onGlobalPointerUp);

    document.querySelectorAll<HTMLElement>("[data-action]").forEach((el) => {
      const action = el.dataset.action as InputAction;

      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.press(action);
      });

      el.addEventListener("pointerup", () => this.release(action));
      el.addEventListener("pointerleave", () => this.release(action));
      el.addEventListener("pointercancel", () => this.release(action));
    });

    document.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const action = KEY_MAP[e.code];
    if (!action || e.repeat) return;

    e.preventDefault();
    this.press(action);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const action = KEY_MAP[e.code];
    if (!action) return;

    e.preventDefault();
    this.release(action);
  };

  private onCanvasPointerDown = (): void => {
    this.press("jump");
  };

  private onGlobalPointerUp = (): void => {
    this.release("jump");
    this.release("slide");
  };

  private onVisibilityChange = (): void => {
    if (document.visibilityState === "hidden") this.releaseAll();
  };

  private releaseAll = (): void => {
    for (const action of [...this.pressed]) {
      this.release(action);
    }
  };

  private press(action: InputAction): void {
    if (this.pressed.has(action)) return;

    this.pressed.add(action);
    this.bus.emit("input", { action, type: "pressed" });
  }

  private release(action: InputAction): void {
    if (!this.pressed.has(action)) return;

    this.pressed.delete(action);
    this.bus.emit("input", { action, type: "released" });
  }
}
