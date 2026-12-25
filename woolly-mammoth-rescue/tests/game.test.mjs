import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game, GROUND, STEP, ARENA_X, PLAYER } from '../engine.mjs';

const tick = (game, input = {}, frames = 1) => {
  for (let i = 0; i < frames; i++) game.step(STEP, input);
};

function playing() {
  const game = new Game();
  game.start();
  game.drainEvents();
  return game;
}

function place(game, x, y = GROUND - PLAYER.h) {
  Object.assign(game.player, { x, y, vx: 0, vy: 0, onGround: true });
}

// A simple autopilot that only uses the same inputs a player has.
function autopilot(game) {
  const p = game.player;
  const pc = p.x + p.w / 2;
  const input = { right: true, laser: p.laser };
  const ahead = (x, range) => x - pc > 0 && x - pc < range;
  let wantJump = false;

  for (const r of game.rocks) {
    if ((r.state === 'shaking' || r.state === 'falling') && Math.abs(r.x - pc) < 130) {
      input.right = false;
      if (r.x - pc < 70) input.left = true;
    }
  }
  if (game.barrels.some(b => ahead(b.x, 110))) wantJump = true;
  if (game.enemies.some(e => e.alive && e.type === 'sword' && ahead(e.x, 220))) input.right = false;

  const purple = game.switches.find(s => s.color === 'purple');
  if (!purple.pressed && p.y + p.h === GROUND) {
    if (pc > purple.x + 100) { input.right = false; input.left = true; }
    else if (pc > purple.x - 70) wantJump = true;
  }

  const d = game.dragon;
  if (pc > ARENA_X - 40 && d.state !== 'sleep' && d.state !== 'defeated') {
    const dc = d.x + d.w / 2;
    const toward = dc > pc ? 'right' : 'left';
    const away = toward === 'right' ? 'left' : 'right';
    input.right = false;
    if (d.state === 'hurt') {
      input[pc > 4200 ? 'left' : pc < 3700 ? 'right' : away] = true;
    } else if (!p.onGround) {
      input[toward] = true;
    } else {
      const flameNear = game.flames.some(f => Math.abs(f.x - pc) < 120 && Math.sign(f.vx) === Math.sign(pc - f.x));
      const dist = Math.abs(dc - pc);
      if (flameNear || (dist < 230 && d.state !== 'fire')) {
        wantJump = true;
        input[toward] = true;
      } else if (d.state === 'fire') {
        input[away] = true;
      } else if (dist > 260) {
        input[toward] = true;
      }
    }
  }
  input.jump = p.onGround ? wantJump && !game.prevJump : p.vy < 0;
  return input;
}

test('autopilot can rescue all three babies using only player inputs', () => {
  const game = playing();
  const seen = new Set();
  let frames = 0;
  while (game.phase !== 'won' && frames < 60 * 240) {
    tick(game, autopilot(game));
    for (const event of game.drainEvents()) seen.add(event);
    frames++;
  }
  assert.equal(game.phase, 'won', `stuck at x=${game.player.x.toFixed(0)} dragon=${game.dragon.state}/${game.dragon.hp}`);
  assert.equal(game.freedCount(), 3);
  assert.equal(game.dragon.hp, 0);
  assert.ok(game.babies.every(b => b.home), 'babies run to mama');
  assert.ok(game.walls.every(w => w.open));
  for (const event of ['gem', 'laser', 'switch', 'rumble', 'roar', 'fire', 'stomp', 'free', 'win']) {
    assert.ok(seen.has(event), `saw ${event}`);
  }
});

test('switch walls cannot be jumped over until their switch is pressed', () => {
  const game = playing();
  for (const color of ['green', 'purple', 'rainbow']) {
    const wall = game.wall(color);
    place(game, wall.x - PLAYER.w - 20);
    tick(game, { right: true, jump: true }, 90);
    assert.ok(game.player.x + PLAYER.w <= wall.x, `${color} wall blocks`);
    game.switches.find(s => s.color === color).pressed = true;
    wall.open = true;
    tick(game, { right: true }, 30);
    assert.ok(game.player.x > wall.x, `${color} wall opens`);
  }
});

test('stepping on a switch opens the matching wall and sets a checkpoint', () => {
  const game = playing();
  const sw = game.switches.find(s => s.color === 'green');
  place(game, sw.x - PLAYER.w - 4);
  tick(game, { right: true }, 10);
  assert.equal(sw.pressed, true);
  assert.equal(game.wall('green').open, true);
  assert.equal(game.wall('purple').open, false);
  assert.equal(game.checkpoint.x, sw.x);
});

test('the gem gives laser eyes that zap skeletons, sword guys, and barrels', () => {
  const game = playing();
  tick(game, { laser: true }, 5);
  assert.equal(game.lasers.length, 0, 'no lasers before the gem');
  place(game, game.gem.x - PLAYER.w);
  tick(game, { right: true }, 5);
  assert.equal(game.player.laser, true);

  const skeleton = game.enemies[0];
  place(game, skeleton.x - 250);
  skeleton.speed = 0;
  tick(game, { laser: true }, 30);
  assert.equal(skeleton.alive, false);

  const sword = game.enemies.find(e => e.type === 'sword');
  place(game, sword.x - 300);
  sword.speed = 0;
  tick(game, { laser: true }, 50);
  assert.equal(sword.alive, false, 'sword guy needs two zaps');

  game.barrels.push({ x: game.player.x + 300, y: GROUND - 20, r: 20, vx: -210, spin: 0, limit: 0 });
  tick(game, { laser: true }, 30);
  assert.equal(game.barrels.length, 0);
});

test('three hearts, then Mama respawns at the last checkpoint', () => {
  const game = playing();
  assert.equal(game.hearts, 3);
  game.hurt(0);
  assert.equal(game.hearts, 2);
  game.hurt(0);
  assert.equal(game.hearts, 2, 'brief invulnerability after a hit');
  game.player.invuln = 0;
  game.hurt(0);
  game.player.invuln = 0;
  game.hurt(0);
  assert.equal(game.player.dead, true);
  tick(game, {}, 90);
  assert.equal(game.player.dead, false);
  assert.equal(game.hearts, 3);
  assert.equal(game.player.x, 80);
});

test('hidden rocks stay invisible until Mama is near, then fall and squash her', () => {
  const game = playing();
  game.wall('green').open = true;
  const rock = game.rocks[0];
  place(game, rock.x - 500);
  tick(game, {}, 10);
  assert.equal(rock.state, 'hidden');
  place(game, rock.x - PLAYER.w / 2 - 200);
  tick(game, {}, 1);
  assert.equal(rock.state, 'shaking');
  place(game, rock.x - PLAYER.w / 2);
  game.player.x = rock.x - PLAYER.w / 2;
  for (let i = 0; i < 90 && rock.state !== 'landed'; i++) {
    game.player.x = rock.x - PLAYER.w / 2;
    tick(game);
  }
  assert.equal(game.hearts, 2);
  assert.equal(rock.y + rock.h, GROUND);
});

test('rolling barrels hurt unless you jump on or over them', () => {
  const game = playing();
  place(game, 1100);
  game.barrels.push({ x: 1300, y: GROUND - 20, r: 20, vx: -210, spin: 0, limit: 0 });
  tick(game, {}, 60);
  assert.equal(game.hearts, 2);
});

test('Will breathes fire, ignores lasers, and needs three stomps to free the babies', () => {
  const game = playing();
  for (const w of game.walls) w.open = true;
  game.player.laser = true;
  place(game, ARENA_X + 10);
  tick(game);
  const d = game.dragon;
  assert.equal(d.state, 'walk');

  tick(game, { laser: true }, 40);
  assert.equal(d.hp, 3, 'lasers do not hurt Will');

  while (d.state !== 'fire') tick(game);
  tick(game, {}, 20);
  assert.ok(game.flames.length > 0);
  game.flames = [];
  d.state = 'walk';
  d.timer = 99;

  for (let hit = 1; hit <= 3; hit++) {
    assert.equal(game.freedCount(), 0);
    d.min = d.max = d.x;
    Object.assign(game.player, { x: d.x + d.w / 2 - PLAYER.w / 2, y: d.y - PLAYER.h - 40, vy: 200, invuln: 5, onGround: false });
    for (let i = 0; i < 30 && d.hp === 4 - hit; i++) tick(game);
    assert.equal(d.hp, 3 - hit);
    if (hit < 3) {
      while (d.state === 'hurt') tick(game);
      d.timer = 99;
    }
  }
  assert.equal(game.phase, 'rescued');
  assert.equal(game.freedCount(), 3);
  tick(game, {}, 60 * 5);
  assert.equal(game.phase, 'won');
});

test('touching Will from the side hurts', () => {
  const game = playing();
  for (const w of game.walls) w.open = true;
  place(game, ARENA_X + 10);
  tick(game);
  const d = game.dragon;
  d.timer = 99;
  place(game, d.x - PLAYER.w + 20);
  tick(game);
  assert.equal(game.hearts, 2);
});
