export const TOTAL = 10;
export const TIME_LIMIT = 100;
export const RAIL = { left: 24, right: 336, top: 45 };
export const PRIZE_Y = 282;

const TARGET_LANES = [1, 0, 3, 1, 4, 2, 0, 5, 2, 4];
const CHARACTERS = {
  panda: { kind: 'panda', name: 'Sweetheart', label: 'Sweetheart the Panda' },
  bamboo: { kind: 'bamboo', name: 'Bamboo', label: 'Bamboo the Stalk' },
};
const DECOYS = ['star', 'rainbow'];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export class ClawGame {
  constructor(target = 'panda') {
    this.character = CHARACTERS[target];
    this.lifts = 0;
    this.resetRound('ready');
  }

  get level() {
    return Math.min(this.lifts + 1, TOTAL);
  }

  resetRound(phase) {
    this.phase = phase;
    this.x = 180;
    this.y = RAIL.top;
    this.time = TIME_LIMIT;
    this.elapsed = 0;
    this.rush = 0;
    this.prize = null;
    this.grabLane = -1;
    this.notice = `Line up over ${this.character.name}.`;
  }

  prizes() {
    const count = 3 + Math.floor(this.level / 2);
    const targetLane = TARGET_LANES[this.level - 1];
    const spacing = Math.min(94, 278 / (count - 1));
    const sway = this.level <= 2 ? 0
      : (9 + this.level * 0.6) * Math.sin(this.elapsed * (0.7 + this.level * 0.24));
    return Array.from({ length: count }, (_, lane) => ({
      x: 180 + (lane - (count - 1) / 2) * spacing + sway,
      kind: lane === targetLane ? this.character.kind
        : DECOYS[(lane - Number(lane > targetLane)) % DECOYS.length],
    }));
  }

  start() {
    if (['ready', 'between', 'timeout'].includes(this.phase)) this.resetRound('aiming');
  }

  steer(direction, seconds) {
    if (this.phase === 'aiming' || this.phase === 'dropping') {
      this.x = clamp(this.x + direction * 175 * seconds, RAIL.left, RAIL.right);
    }
  }

  drop() {
    if (this.phase !== 'aiming') return;
    this.phase = 'dropping';
    this.notice = 'You can still steer the claw ball!';
  }

  leave() {
    if (this.phase !== 'won') return;
    this.phase = 'home';
    this.notice = `${this.character.name} is free and headed home!`;
  }

  step(seconds, direction = 0) {
    if (!['aiming', 'dropping', 'raising'].includes(this.phase)) return;

    this.time -= seconds + Math.min(seconds, this.rush);
    this.rush = Math.max(0, this.rush - seconds);
    if (this.time < 1e-8) {
      this.time = 0;
      this.phase = 'timeout';
      this.notice = `Time ran out. ${this.character.name} keeps all previous lifts!`;
      return;
    }

    this.elapsed += seconds;
    this.steer(direction, seconds);
    if (this.phase === 'dropping') {
      this.y = Math.min(PRIZE_Y, this.y + (136 - this.level * 2) * seconds);
      if (this.y === PRIZE_Y) {
        const prizes = this.prizes();
        const lane = prizes.findIndex(prize => Math.abs(prize.x - this.x) <=
          (prize.kind === this.character.kind ? 29 - this.level : 19));
        this.grabLane = lane;
        this.prize = prizes[lane]?.kind ?? null;
        this.phase = 'raising';
        if (this.prize === this.character.kind) {
          this.notice = `Got ${this.character.name}! Up we go!`;
        } else if (this.prize) {
          this.rush = 4;
          this.notice = `Oops, a ${this.prize}! The clock runs twice as fast for a moment.`;
        } else {
          this.notice = 'So close! Line up and try another drop.';
        }
      }
    } else if (this.phase === 'raising') {
      this.y = Math.max(RAIL.top, this.y - 235 * seconds);
      if (this.y !== RAIL.top) return;
      if (this.prize === this.character.kind) {
        this.lifts++;
        this.phase = this.lifts === TOTAL ? 'won' : 'between';
        this.notice = this.phase === 'won'
          ? `${this.character.name} is out of the magic claw! Time to head home.`
          : `${this.character.name} is one lift closer to getting out!`;
      } else {
        this.phase = 'aiming';
      }
      this.prize = null;
    }
  }
}
