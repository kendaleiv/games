export const TOTAL = 10;
export const TIME_LIMIT = 100;
export const RAIL = { left: 24, right: 336, top: 45 };
export const PRIZE_Y = 282;

const BABY_LANES = [1, 0, 3, 1, 4, 2, 0, 5, 2, 4];
const TOYS = ['duck', 'ball', 'star'];
const CHARACTERS = {
  mammoth: {
    name: 'Mama Mammoth', title: 'Get the Wooley Mammoth Out of Magic Claw',
    intro: 'Ten fuzzy babies are stuck in a magic claw machine. Help Mama Mammoth get them out of the store!',
    target: 'baby mammoth', baby: 'baby', babies: 'babies', parent: 'Mom',
  },
  piggy: {
    name: 'Piggy', title: 'Get the Piggies Out of Magic Claw',
    intro: 'Ten little piggies are stuck in a magic claw machine. Help Piggy get them out of the store!',
    target: 'piggy', baby: 'piggy', babies: 'piggies', parent: 'Piggy',
  },
  kitty: {
    name: 'Kitty', title: 'Get the Kittens Out of Magic Claw',
    intro: 'Ten curious kittens are stuck in a magic claw machine. Help Kitty bring them home!',
    target: 'kitten', baby: 'kitten', babies: 'kittens', parent: 'Kitty',
  },
  otter: {
    name: 'Otter', title: 'Get the Otter Pups Out of Magic Claw',
    intro: 'Ten playful otter pups are stuck in a magic claw machine. Help Otter bring them home!',
    target: 'otter pup', baby: 'otter pup', babies: 'otter pups', parent: 'Otter',
  },
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export class ClawGame {
  constructor(character = 'mammoth') {
    this.character = CHARACTERS[character];
    this.rescued = 0;
    this.resetRound('ready');
  }

  get level() {
    return Math.min(this.rescued + 1, TOTAL);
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
    this.notice = `Line up over the ${this.character.target}.`;
  }

  prizes() {
    const count = 3 + Math.floor(this.level / 2);
    const spacing = Math.min(94, 278 / (count - 1));
    const sway = this.level <= 2 ? 0
      : (9 + this.level * 0.6) * Math.sin(this.elapsed * (0.7 + this.level * 0.24));
    return Array.from({ length: count }, (_, lane) => ({
      x: 180 + (lane - (count - 1) / 2) * spacing + sway,
      kind: lane === BABY_LANES[this.level - 1] ? 'baby' : TOYS[lane % TOYS.length],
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
    this.notice = `${this.character.name} and her ${this.character.babies} are together again.`;
  }

  step(seconds, direction = 0) {
    if (!['aiming', 'dropping', 'raising'].includes(this.phase)) return;

    this.time -= seconds + Math.min(seconds, this.rush);
    this.rush = Math.max(0, this.rush - seconds);
    if (this.time < 1e-8) {
      this.time = 0;
      this.phase = 'timeout';
      this.notice = `Time ran out. Your rescued ${this.character.babies} are still safe!`;
      return;
    }

    this.elapsed += seconds;
    this.steer(direction, seconds);
    if (this.phase === 'dropping') {
      this.y = Math.min(PRIZE_Y, this.y + (136 - this.level * 2) * seconds);
      if (this.y === PRIZE_Y) {
        const prizes = this.prizes();
        const lane = prizes.findIndex(prize => Math.abs(prize.x - this.x) <=
          (prize.kind === 'baby' ? 29 - this.level : 19));
        this.grabLane = lane;
        this.prize = prizes[lane]?.kind ?? null;
        this.phase = 'raising';
        if (this.prize === 'baby') {
          const { baby, parent } = this.character;
          this.notice = `Got a ${baby}! Lift it out to reunite it with ${parent}.`;
        } else if (this.prize) {
          this.rush = 4;
          this.notice = 'Oops, a toy! The clock runs twice as fast for a moment.';
        } else {
          this.notice = 'So close! Line up and try another drop.';
        }
      }
    } else if (this.phase === 'raising') {
      this.y = Math.max(RAIL.top, this.y - 235 * seconds);
      if (this.y !== RAIL.top) return;
      if (this.prize === 'baby') {
        this.rescued++;
        this.phase = this.rescued === TOTAL ? 'won' : 'between';
        this.notice = this.phase === 'won'
          ? `All ten ${this.character.babies} are safe! Press the black arrow to leave the store.`
          : `One more ${this.character.baby} back with ${this.character.parent}!`;
      } else {
        this.phase = 'aiming';
      }
      this.prize = null;
    }
  }
}
