export const GAME = {
  fixedDeltaTime: 1 / 60,

  baseSpeed: 375,
  maxSpeed: 1060,
  acceleration: 8.75,

  gravity: 2750,
  jumpVelocity: -965,
  doubleJumpVelocity: -800,
  maxFallSpeed: 2050,

  coyoteTime: 0.09,
  jumpBufferTime: 0.12,
  jumpCutMultiplier: 0.45,

  slideDuration: 0.62,
  slideCooldown: 0.34,

  turtleWidth: 58,
  turtleHeight: 48,
  slideHeight: 30,

  hitInvulnerability: 1.4,
  magnetRadius: 260,

  scorePerPixel: 0.025,
  distanceToMeter: 0.1,
} as const;