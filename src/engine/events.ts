import type { InputEvent } from "./Input";

/** Payload emitted when an achievement crosses its target. */
export interface AchievementUnlockedPayload {
  id: string;
  name: string;
  description: string;
}

/**
 * The single source of truth for every app-level event and its payload type.
 *
 * A `void` payload means the event carries no data: `emit("turtle:jump")` with
 * no second argument. Any other type makes the payload required and type-checked
 * at both the `emit` and `on` call sites.
 */
export interface AppEvents {
  input: InputEvent;

  "turtle:jump": void;
  "turtle:doubleJump": void;
  "turtle:land": void;
  "turtle:slide": void;
  "turtle:shieldBreak": void;
  "turtle:death": void;

  "ui:hover": void;
  "ui:click": void;
  "settings:changed": void;

  "achievement:unlocked": AchievementUnlockedPayload;
}
