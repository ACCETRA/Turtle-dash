export class GameLoop {
  private last = 0;
  private accumulator = 0;
  private running = false;
  private raf = 0;

  constructor(
    private update: (dt: number) => void,
    private render: (alpha: number) => void,
    private fixedDeltaTime = 1 / 60
  ) {}

  start(): void {
    if (this.running) return;

    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private frame = (now: number): void => {
    if (!this.running) return;

    let frameTime = (now - this.last) / 1000;
    this.last = now;

    if (frameTime > 0.25) frameTime = 0.25;

    this.accumulator += frameTime;

    while (this.accumulator >= this.fixedDeltaTime) {
      this.update(this.fixedDeltaTime);
      this.accumulator -= this.fixedDeltaTime;
    }

    this.render(this.accumulator / this.fixedDeltaTime);
    this.raf = requestAnimationFrame(this.frame);
  };
}