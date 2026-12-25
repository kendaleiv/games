export const VIEW = { w: 960, h: 540 };
export const GROUND = 460;
export const WORLD_WIDTH = 4700;
export const STEP = 1 / 60;
export const ARENA_X = 3620;
export const PLAYER = { w: 76, h: 64, speed: 270, jump: 780, gravity: 1900 };

const MAX_HEARTS = 3;
const LASER = { speed: 820, range: 520, cooldown: 0.3 };

export const overlaps = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function buildLevel() {
  const platform = (x, y, w) => ({ x, y, w, h: 18 });
  const skeleton = (x, min, max) => ({ type: 'skeleton', x, y: GROUND - 70, w: 40, h: 70, min, max, dir: -1, speed: 70, hp: 1, alive: true, deadTime: 0 });
  const swordGuy = (x, min, max) => ({ type: 'sword', x, y: GROUND - 76, w: 46, h: 76, min, max, dir: -1, speed: 60, hp: 2, alive: true, deadTime: 0, swing: 'idle', swingTime: 0, cooldown: 0, flash: 0 });
  return {
    platforms: [
      platform(950, 360, 140), platform(1150, 300, 120),
      platform(2650, 340, 160), platform(3100, 350, 120),
      platform(3720, 300, 110), platform(4180, 300, 110),
    ],
    walls: [
      { color: 'green', x: 1700, w: 44, open: false, openT: 0 },
      { color: 'purple', x: 2900, w: 44, open: false, openT: 0 },
      { color: 'rainbow', x: 3560, w: 48, open: false, openT: 0 },
    ],
    switches: [
      { color: 'green', x: 1560, y: GROUND, w: 54, pressed: false },
      { color: 'purple', x: 2703, y: 340, w: 54, pressed: false },
      { color: 'rainbow', x: 3420, y: GROUND, w: 54, pressed: false },
    ],
    gem: { x: 440, y: 392, w: 30, h: 30, taken: false },
    cave: { from: 1760, to: 2380 },
    rocks: [1880, 2040, 2200].map(x => ({ x, homeY: 104, y: 104, w: 36, h: 56, vy: 0, state: 'hidden', timer: 0 })),
    enemies: [
      skeleton(760, 620, 900),
      swordGuy(2470, 2400, 2600),
      skeleton(3020, 2960, 3150),
      skeleton(3260, 3200, 3350),
    ],
    spawners: [
      { x: 1500, from: 1000, to: 1480, interval: 2.4, timer: 0.4 },
      { x: 3400, from: 2950, to: 3380, interval: 2.8, timer: 0.6 },
    ],
    barrels: [],
    lasers: [],
    flames: [],
    tree: { x: 4560 },
    babies: [4430, 4510, 4590].map((x, i) => ({ x, cageX: x, cageY: 214 + (i % 2) * 22, y: 0, vy: 0, freed: false, home: false })),
    dragon: {
      name: 'Will', x: 3950, startX: 3950, y: GROUND - 130, w: 220, h: 130,
      min: 3640, max: 4120, hp: 3, state: 'sleep', timer: 0, dir: -1, facing: -1, flameTimer: 0,
    },
  };
}

export class Game {
  constructor() {
    this.reset();
  }

  reset() {
    Object.assign(this, buildLevel());
    for (const baby of this.babies) baby.y = baby.cageY;
    this.phase = 'title';
    this.time = 0;
    this.acc = 0;
    this.hearts = MAX_HEARTS;
    this.deaths = 0;
    this.notice = '';
    this.noticeTime = 0;
    this.events = [];
    this.prevJump = false;
    this.respawnTimer = 0;
    this.winTimer = 0;
    this.checkpoint = { x: 80, y: GROUND - PLAYER.h };
    this.player = {
      x: 80, y: GROUND - PLAYER.h, w: PLAYER.w, h: PLAYER.h, vx: 0, vy: 0,
      facing: 1, onGround: true, coyote: 0, jumpBuffer: 0, cuttable: false,
      knock: 0, invuln: 0, laser: false, laserCooldown: 0, dead: false, prevBottom: GROUND,
    };
  }

  start() {
    if (this.phase === 'playing' || this.phase === 'rescued') return;
    this.reset();
    this.phase = 'playing';
    this.say('Find the magic gem, then rescue the 3 babies from Will the dragon!', 4);
  }

  say(text, seconds = 3) {
    this.notice = text;
    this.noticeTime = seconds;
  }

  emit(type) {
    this.events.push(type);
  }

  drainEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }

  wall(color) {
    return this.walls.find(w => w.color === color);
  }

  freedCount() {
    return this.babies.filter(b => b.freed).length;
  }

  step(dt, input = {}) {
    this.acc = Math.min(this.acc + dt, 0.25);
    while (this.acc >= STEP - 1e-9) {
      this.acc -= STEP;
      this.tick(input);
    }
  }

  tick(input) {
    if (this.phase !== 'playing' && this.phase !== 'rescued') return;
    this.time += STEP;
    if (this.noticeTime > 0) this.noticeTime -= STEP;
    const controls = this.phase === 'playing' && !this.player.dead ? input : {};

    for (const wall of this.walls) {
      if (wall.open && wall.openT < 1) wall.openT = Math.min(1, wall.openT + STEP * 1.6);
    }

    this.updatePlayer(controls);
    this.updateLasers();
    this.updateEnemies();
    this.updateBarrels();
    this.updateRocks();
    this.updateDragon();
    this.updateFlames();
    this.updateBabies();

    if (this.player.dead) {
      this.respawnTimer -= STEP;
      if (this.respawnTimer <= 0) this.respawn();
    }
    if (this.phase === 'rescued') {
      this.winTimer -= STEP;
      if (this.winTimer <= 0) {
        this.phase = 'won';
        this.emit('win');
      }
    }
  }

  updatePlayer(input) {
    const p = this.player;
    if (p.invuln > 0) p.invuln -= STEP;
    if (p.laserCooldown > 0) p.laserCooldown -= STEP;

    if (p.dead) {
      p.vx = 0;
    } else if (p.knock > 0) {
      p.knock -= STEP;
    } else {
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      p.vx = dir * PLAYER.speed;
      if (dir) p.facing = dir;
    }

    const jumpEdge = !!input.jump && !this.prevJump;
    this.prevJump = !!input.jump;
    p.jumpBuffer = jumpEdge ? 0.12 : Math.max(0, p.jumpBuffer - STEP);
    p.coyote = p.onGround ? 0.1 : p.coyote - STEP;
    if (p.jumpBuffer > 0 && p.coyote > 0 && !p.dead) {
      p.vy = -PLAYER.jump;
      p.onGround = false;
      p.coyote = 0;
      p.jumpBuffer = 0;
      p.cuttable = true;
      this.emit('jump');
    }
    if (p.cuttable && !input.jump && p.vy < -320) p.vy = -320;

    const prevX = p.x;
    p.x = Math.max(0, Math.min(WORLD_WIDTH - p.w, p.x + p.vx * STEP));
    for (const wall of this.walls) {
      if (wall.open) continue;
      if (!overlaps(p, wallRect(wall))) continue;
      p.x = prevX + p.w / 2 <= wall.x + wall.w / 2 ? wall.x - p.w : wall.x + wall.w;
    }

    p.vy = Math.min(p.vy + PLAYER.gravity * STEP, 1200);
    p.prevBottom = p.y + p.h;
    p.y += p.vy * STEP;
    p.onGround = false;
    if (p.vy >= 0) {
      for (const pl of this.platforms) {
        if (p.x + p.w > pl.x + 6 && p.x < pl.x + pl.w - 6 && p.prevBottom <= pl.y + 0.5 && p.y + p.h >= pl.y) {
          this.land(pl.y);
        }
      }
      if (p.y + p.h >= GROUND) this.land(GROUND);
    }

    if (!this.gem.taken && overlaps(p, this.gem)) {
      this.gem.taken = true;
      p.laser = true;
      this.emit('gem');
      this.say('Magic gem! You have LASER EYES! Press X to zap skeletons and barrels.', 4);
    }

    for (const sw of this.switches) {
      if (sw.pressed || p.dead) continue;
      if (p.vy >= 0 && overlaps(p, { x: sw.x, y: sw.y - 12, w: sw.w, h: 12 })) {
        sw.pressed = true;
        this.wall(sw.color).open = true;
        this.checkpoint = { x: sw.x, y: sw.y - p.h };
        this.emit('switch');
        this.say(sw.color === 'rainbow'
          ? 'The rainbow wall opened! Go to the Dragon Tree!'
          : `The ${sw.color} wall opened!`, 3);
      }
    }

    if (p.laser && input.laser && p.laserCooldown <= 0 && !p.dead) {
      p.laserCooldown = LASER.cooldown;
      this.lasers.push({ x: p.facing > 0 ? p.x + p.w - 6 : p.x + 6, y: p.y + 24, dir: p.facing, dist: 0 });
      this.emit('laser');
    }
  }

  land(y) {
    const p = this.player;
    p.y = y - p.h;
    p.vy = 0;
    p.onGround = true;
    p.cuttable = false;
  }

  bounce(speed = 620) {
    const p = this.player;
    p.vy = -speed;
    p.onGround = false;
    p.cuttable = false;
  }

  isStomp(top) {
    const p = this.player;
    return p.vy > 0 && p.prevBottom <= top + 14;
  }

  hurt(fromX) {
    const p = this.player;
    if (p.invuln > 0 || p.dead || this.phase !== 'playing') return false;
    this.hearts -= 1;
    p.invuln = 1.4;
    p.knock = 0.25;
    p.vx = (p.x + p.w / 2 < fromX ? -1 : 1) * 260;
    p.vy = -380;
    p.onGround = false;
    p.cuttable = false;
    this.emit('hurt');
    if (this.hearts <= 0) {
      p.dead = true;
      this.deaths += 1;
      this.respawnTimer = 1.3;
      this.say('Oh no! Mama Mammoth tries again...', 2);
    }
    return true;
  }

  respawn() {
    const p = this.player;
    this.hearts = MAX_HEARTS;
    Object.assign(p, { x: this.checkpoint.x, y: this.checkpoint.y, vx: 0, vy: 0, knock: 0, invuln: 1.5, dead: false, onGround: false });
    this.barrels = [];
    this.flames = [];
    this.lasers = [];
    for (const rock of this.rocks) Object.assign(rock, { y: rock.homeY, vy: 0, state: 'hidden', timer: 0 });
    for (const spawner of this.spawners) spawner.timer = 0.6;
    const d = this.dragon;
    if (d.hp > 0) Object.assign(d, { x: d.startX, state: 'sleep', timer: 0, dir: -1, facing: -1 });
  }

  updateLasers() {
    const d = this.dragon;
    this.lasers = this.lasers.filter(l => {
      const move = LASER.speed * STEP;
      l.x += l.dir * move;
      l.dist += move;
      if (l.dist > LASER.range) return false;
      const rect = { x: l.dir > 0 ? l.x - 40 : l.x, y: l.y - 5, w: 40, h: 10 };
      if (this.walls.some(w => !w.open && overlaps(rect, wallRect(w)))) return false;
      for (const e of this.enemies) {
        if (!e.alive || !overlaps(rect, e)) continue;
        e.hp -= 1;
        if (e.type === 'sword') e.flash = 0.2;
        if (e.hp <= 0) this.defeat(e);
        else this.emit('clang');
        return false;
      }
      for (const b of this.barrels) {
        if (overlaps(rect, barrelRect(b))) {
          b.broken = true;
          this.emit('smash');
          return false;
        }
      }
      if (d.state !== 'defeated' && overlaps(rect, d)) {
        this.emit('clang');
        if (d.hp === 3 && this.noticeTime <= 0) this.say('Lasers bounce off Will! Jump on his head!', 2.5);
        return false;
      }
      return true;
    });
    this.barrels = this.barrels.filter(b => !b.broken);
  }

  defeat(enemy) {
    enemy.alive = false;
    enemy.deadTime = 0;
    this.emit('bones');
  }

  updateEnemies() {
    const p = this.player;
    const pc = p.x + p.w / 2;
    for (const e of this.enemies) {
      if (!e.alive) {
        e.deadTime += STEP;
        continue;
      }
      if (e.flash > 0) e.flash -= STEP;
      const ec = e.x + e.w / 2;
      if (e.type === 'sword') {
        const near = Math.abs(pc - ec) < 160 && p.y + p.h > e.y - 20 && !p.dead;
        if (e.cooldown > 0) e.cooldown -= STEP;
        if (e.swing === 'idle' && near && e.cooldown <= 0) {
          e.dir = pc < ec ? -1 : 1;
          e.swing = 'windup';
          e.swingTime = 0.45;
        } else if (e.swing !== 'idle') {
          e.swingTime -= STEP;
          if (e.swingTime <= 0) {
            if (e.swing === 'windup') {
              e.swing = 'strike';
              e.swingTime = 0.25;
              this.emit('swoosh');
            } else {
              e.swing = 'idle';
              e.cooldown = 0.9;
            }
          }
        }
        if (e.swing === 'strike' && overlaps(p, swordRect(e))) this.hurt(ec);
      }
      if (e.type === 'skeleton' || e.swing === 'idle') {
        e.x += e.dir * e.speed * STEP;
        if (e.x < e.min) { e.x = e.min; e.dir = 1; }
        if (e.x + e.w > e.max) { e.x = e.max - e.w; e.dir = -1; }
      }
      if (!p.dead && overlaps(p, e)) {
        if (this.isStomp(e.y)) {
          this.defeat(e);
          this.bounce();
          this.emit('stomp');
        } else {
          this.hurt(ec);
        }
      }
    }
  }

  updateBarrels() {
    const p = this.player;
    const pc = p.x + p.w / 2;
    for (const s of this.spawners) {
      if (pc < s.from || pc > s.to || p.dead) continue;
      s.timer -= STEP;
      if (s.timer <= 0) {
        s.timer = s.interval;
        this.barrels.push({ x: s.x, y: GROUND - 20, r: 20, vx: -210, spin: 0, limit: s.from - 300 });
        this.emit('roll');
      }
    }
    this.barrels = this.barrels.filter(b => {
      b.x += b.vx * STEP;
      b.spin += (b.vx * STEP) / b.r;
      if (b.x < b.limit) return false;
      const rect = barrelRect(b);
      if (p.dead || !overlaps(p, rect)) return true;
      if (this.isStomp(rect.y)) {
        this.bounce(560);
        this.emit('smash');
        return false;
      }
      this.hurt(b.x);
      return true;
    });
  }

  updateRocks() {
    const p = this.player;
    const pc = p.x + p.w / 2;
    for (const r of this.rocks) {
      if (r.state === 'hidden') {
        if (!p.dead && pc > r.x - 240 && pc < r.x + 40) {
          r.state = 'shaking';
          r.timer = 0.45;
          this.emit('rumble');
        }
      } else if (r.state === 'shaking') {
        r.timer -= STEP;
        if (r.timer <= 0) r.state = 'falling';
      } else if (r.state === 'falling') {
        r.vy += 2400 * STEP;
        r.y += r.vy * STEP;
        if (overlaps(p, rockRect(r)) && this.hurt(r.x)) {
          this.say('Squashed by a hidden rock! Watch for shaking!', 2);
        }
        if (r.y + r.h >= GROUND) {
          r.y = GROUND - r.h;
          r.state = 'landed';
          r.timer = 1.2;
          this.emit('crash');
        }
      } else if (r.state === 'landed') {
        r.timer -= STEP;
        if (r.timer <= 0) r.state = 'gone';
      }
    }
  }

  updateDragon() {
    const d = this.dragon;
    const p = this.player;
    const pc = p.x + p.w / 2;
    const dc = d.x + d.w / 2;
    const speed = 90 + (3 - d.hp) * 35;
    switch (d.state) {
      case 'sleep':
        if (!p.dead && pc > ARENA_X) {
          d.state = 'walk';
          d.timer = 1.6;
          this.emit('roar');
          this.say('Will the dragon wakes up! Jump on his head 3 times! Jump over his fire!', 4);
        }
        break;
      case 'walk':
        d.x += d.dir * speed * STEP;
        d.facing = d.dir;
        if (d.x < d.min) { d.x = d.min; d.dir = 1; }
        if (d.x > d.max) { d.x = d.max; d.dir = -1; }
        d.timer -= STEP;
        if (d.timer <= 0) {
          d.state = 'windup';
          d.timer = 0.7;
          d.facing = pc < dc ? -1 : 1;
        }
        break;
      case 'windup':
        d.timer -= STEP;
        if (d.timer <= 0) {
          d.state = 'fire';
          d.timer = 1.1;
          d.flameTimer = 0;
          this.emit('fire');
        }
        break;
      case 'fire':
        d.timer -= STEP;
        d.flameTimer -= STEP;
        if (d.flameTimer <= 0) {
          d.flameTimer = 0.08;
          this.flames.push({ x: d.facing > 0 ? d.x + d.w + 10 : d.x - 10, y: GROUND - 64, vx: d.facing * 380, life: 1.3 });
        }
        if (d.timer <= 0) {
          d.state = 'walk';
          d.timer = 2.2 - (3 - d.hp) * 0.35;
        }
        break;
      case 'hurt':
        d.timer -= STEP;
        if (d.timer <= 0) {
          d.state = 'walk';
          d.timer = 1.2;
          d.dir = pc < dc ? 1 : -1;
        }
        break;
      default:
        break;
    }

    if (d.state === 'sleep' || d.state === 'defeated' || p.dead) return;
    const body = { x: d.x + 12, y: d.y, w: d.w - 24, h: d.h };
    if (!overlaps(p, body)) return;
    if (this.isStomp(d.y)) {
      if (d.state === 'hurt') {
        this.bounce(560);
        return;
      }
      d.hp -= 1;
      this.bounce(720);
      this.emit('stomp');
      if (d.hp <= 0) {
        d.state = 'defeated';
        this.flames = [];
        this.barrels = [];
        this.phase = 'rescued';
        this.winTimer = 4;
        for (const baby of this.babies) baby.freed = true;
        this.emit('free');
        this.say('You beat Will the dragon! The cages open!', 4);
      } else {
        d.state = 'hurt';
        d.timer = 1.1;
        this.say(`Bonk! Will has ${d.hp} ${d.hp === 1 ? 'heart' : 'hearts'} left!`, 2);
      }
    } else if (d.state === 'hurt') {
      p.x = pc < dc ? body.x - p.w : body.x + body.w;
    } else {
      this.hurt(dc);
    }
  }

  updateFlames() {
    const p = this.player;
    this.flames = this.flames.filter(f => {
      f.x += f.vx * STEP;
      f.life -= STEP;
      if (f.life <= 0 || f.x < ARENA_X - 80 || f.x > WORLD_WIDTH) return false;
      if (!p.dead && overlaps(p, flameRect(f))) {
        this.hurt(f.x);
        return false;
      }
      return true;
    });
  }

  updateBabies() {
    const p = this.player;
    this.babies.forEach((baby, i) => {
      if (!baby.freed) return;
      baby.vy = Math.min(baby.vy + 1500 * STEP, 900);
      baby.y = Math.min(GROUND - 34, baby.y + baby.vy * STEP);
      if (baby.y < GROUND - 34) return;
      const target = p.x - 50 - i * 46;
      const dx = target - baby.x;
      baby.x += Math.sign(dx) * Math.min(Math.abs(dx), 280 * STEP);
      baby.home = Math.abs(dx) < 4;
    });
  }
}

export const wallRect = wall => ({ x: wall.x, y: -1000, w: wall.w, h: 2000 });
export const barrelRect = b => ({ x: b.x - b.r, y: b.y - b.r, w: b.r * 2, h: b.r * 2 });
export const swordRect = e => ({ x: e.dir > 0 ? e.x + e.w : e.x - 54, y: e.y + 18, w: 54, h: 26 });
export const rockRect = r => ({ x: r.x - r.w / 2, y: r.y, w: r.w, h: r.h });
export const flameRect = f => ({ x: f.x - 14, y: f.y - 14, w: 28, h: 28 });
