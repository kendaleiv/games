export const WORLD_WIDTH = 1800;
export const STAGE_START = 1460;

export class CarrotGame {
  constructor() {
    this.reset();
  }

  reset() {
    this.phase = 'bedroom';
    this.carrotX = 180;
    this.queenX = 124;
    this.holdTime = 0;
    this.time = 0;
    this.beeX = 1180;
    this.beeDirection = 1;
  }

  start() {
    this.reset();
    this.phase = 'playing';
  }

  step(dt, direction = 0) {
    if (this.phase !== 'playing') return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const speed = 190;
    this.carrotX = Math.max(55, Math.min(WORLD_WIDTH - 55, this.carrotX + direction * speed * dt));

    const followOffset = 58;
    const targetQueenX = this.carrotX - followOffset;
    const queenSpeed = Math.abs(targetQueenX - this.queenX) > 24 ? 125 : 70;
    this.queenX += Math.max(-queenSpeed * dt, Math.min(queenSpeed * dt, targetQueenX - this.queenX));
    this.queenX = Math.max(55, this.queenX);

    this.beeDirection = this.beeX > 1320 ? -1 : this.beeX < 1060 ? 1 : this.beeDirection;
    this.beeX += this.beeDirection * 72 * dt;

  }

  hold(dt) {
    if (this.phase !== 'playing' || this.carrotX < STAGE_START) return;
    this.holdTime = Math.min(2.5, this.holdTime + dt);
    if (this.holdTime >= 2.5) this.phase = 'won';
  }

  release() {
    if (this.phase === 'playing') this.holdTime = Math.max(0, this.holdTime - 0.35);
  }

  atStage() {
    return this.carrotX >= STAGE_START;
  }
}
