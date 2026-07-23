import { rgba, wrap, type View } from "../utils/core";
import type { ThemePalette } from "../themes/ThemeManager";

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  view: View,
  palette: ThemePalette,
  distance: number,
  time: number,
  reducedMotion: boolean
): void {
  const { width, height, groundY } = view;

  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, palette.skyTop);
  sky.addColorStop(1, palette.skyBottom);

  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = palette.celestial;
  ctx.beginPath();
  ctx.arc(width * 0.78, height * 0.22, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (!reducedMotion) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = "#ffffff";

    for (let i = 0; i < 5; i++) {
      const x = wrap(i * 360 - distance * 0.03, width + 420) - 210;
      const y = 64 + i * 42 + Math.sin(time * 0.4 + i) * 8;
      drawCloud(ctx, x, y, 54 + i * 8);
    }

    ctx.restore();
  }

  drawHill(ctx, width, groundY, palette.hillsFar, distance * 0.08, 72, 0.006, 1.15);
  drawHill(ctx, width, groundY, palette.hillsMid, distance * 0.16, 46, 0.011, 0.82);

  const groundGradient = ctx.createLinearGradient(0, groundY, 0, height);
  groundGradient.addColorStop(0, palette.ground);
  groundGradient.addColorStop(1, palette.groundDark);

  ctx.fillStyle = groundGradient;
  ctx.fillRect(0, groundY, width, height - groundY);

  ctx.fillStyle = rgba(palette.groundDark, 0.32);
  ctx.fillRect(0, groundY, width, 6);

  if (!reducedMotion) {
    ctx.save();
    ctx.fillStyle = rgba("#ffffff", 0.1);
    const offset = wrap(distance * 0.8, 96);

    for (let x = -offset; x < width; x += 96) {
      ctx.beginPath();
      ctx.ellipse(x, groundY + 18, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, size, size * 0.42, 0, 0, Math.PI * 2);
  ctx.ellipse(x + size * 0.55, y + 8, size * 0.62, size * 0.3, 0, 0, Math.PI * 2);
  ctx.ellipse(x - size * 0.55, y + 10, size * 0.52, size * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHill(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundY: number,
  color: string,
  offset: number,
  amplitude: number,
  frequency: number,
  heightScale: number
): void {
  const base = groundY - amplitude * heightScale;

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, groundY);

  for (let x = 0; x <= width; x += 28) {
    const y = base + Math.sin((x + offset) * frequency) * amplitude;
    ctx.lineTo(x, y);
  }

  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();
}
