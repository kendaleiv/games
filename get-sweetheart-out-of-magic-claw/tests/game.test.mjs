import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ClawGame, RAIL } from '../claw.mjs';

const frame = 1 / 60;

function track(game, kind) {
  const target = game.prizes().find(prize => prize.kind === kind);
  const dx = target.x - game.x;
  return Math.max(-1, Math.min(1, dx / (175 * frame)));
}

function finishDrop(game, target = 'panda') {
  game.drop();
  for (let i = 0; i < 300 && ['dropping', 'raising'].includes(game.phase); i++) {
    game.step(frame, track(game, target));
  }
}

test('one lift of Sweetheart per level leads to the exit after ten lifts', () => {
  const game = new ClawGame();
  game.leave();
  game.drop();
  assert.equal(game.phase, 'ready');
  assert.equal(game.level, 1);

  let first;
  for (let level = 1; level <= 10; level++) {
    game.start();
    assert.equal(game.level, level);
    assert.equal(game.time, 100);
    const before = game.prizes();
    assert.equal(before.filter(({ kind }) => kind === 'panda').length, 1);
    assert.deepEqual(new Set(before.map(({ kind }) => kind)), new Set(['panda', 'star', 'rainbow']));
    game.step(0.5);
    const after = game.prizes();
    if (level === 1) {
      first = before;
      assert.equal(first.find(({ kind }) => kind === 'panda').x, game.x);
      assert.deepEqual(after, before);
    } else if (level === 10) {
      assert.ok(before.length > first.length);
      assert.notDeepEqual(after, before);
    }

    finishDrop(game);
    assert.equal(game.lifts, level);
    assert.equal(game.phase, level === 10 ? 'won' : 'between');
  }
  game.step(200);
  assert.equal(game.phase, 'won');
  game.leave();
  assert.equal(game.phase, 'home');
});

test('Bamboo stays the rescue target through a retry and all ten lifts', () => {
  const game = new ClawGame('bamboo');
  game.start();
  game.step(100);
  assert.equal(game.phase, 'timeout');
  assert.match(game.notice, /Bamboo/);

  for (let level = 1; level <= 10; level++) {
    game.start();
    assert.deepEqual(new Set(game.prizes().map(({ kind }) => kind)), new Set(['bamboo', 'star', 'rainbow']));
    finishDrop(game, 'bamboo');
    assert.equal(game.lifts, level);
  }

  assert.equal(game.phase, 'won');
  game.leave();
  assert.equal(game.phase, 'home');
  assert.match(game.notice, /Bamboo/);
});

test('can steer a falling ball against either wall and retry after a miss', () => {
  const game = new ClawGame();
  game.start();
  game.drop();
  game.step(1, -1);
  assert.equal(game.x, RAIL.left);
  game.step(0.25, -1);
  assert.equal(game.x, RAIL.left);
  game.step(0.55);
  assert.equal(game.prize, null);
  assert.equal(game.phase, 'raising');
  game.step(1.1);
  assert.equal(game.phase, 'aiming');
  game.step(2, 1);
  assert.equal(game.x, RAIL.right);
  finishDrop(game);
  assert.equal(game.lifts, 1);
});

for (const decoy of ['star', 'rainbow']) {
  test(`grabbing a ${decoy} speeds up the clock without lifting Sweetheart`, () => {
    const game = new ClawGame();
    game.start();
    game.drop();
    for (let i = 0; i < 300 && game.phase === 'dropping'; i++) game.step(frame, track(game, decoy));
    assert.equal(game.prize, decoy);
    const time = game.time;
    game.step(4.5);
    assert.equal(game.time, time - 8.5);
    game.step(1);
    assert.equal(game.time, time - 9.5);
    assert.equal(game.phase, 'aiming');
    assert.equal(game.lifts, 0);
    finishDrop(game);
    assert.equal(game.lifts, 1);
  });
}

test('running out of the 100 seconds requires retrying the current level', () => {
  const game = new ClawGame();
  game.start();
  finishDrop(game);
  game.start();
  for (let i = 0; i < 5999; i++) game.step(frame);
  assert.equal(game.phase, 'aiming');
  assert.equal(Math.ceil(game.time), 1);
  game.drop();
  game.step(frame);
  assert.equal(game.phase, 'timeout');
  assert.equal(game.time, 0);
  assert.equal(game.lifts, 1);
  game.start();
  assert.equal(game.phase, 'aiming');
  assert.equal(game.level, 2);
  assert.equal(game.time, 100);
  assert.equal(game.y, RAIL.top);
});
