import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ClawGame, RAIL } from '../claw.mjs';

const frame = 1 / 60;

function track(game, kind) {
  const target = game.prizes().find(prize => prize.kind === kind);
  const dx = target.x - game.x;
  return Math.max(-1, Math.min(1, dx / (175 * frame)));
}

function finishDrop(game, target = 'baby') {
  game.drop();
  for (let i = 0; i < 300 && ['dropping', 'raising'].includes(game.phase); i++) {
    game.step(frame, track(game, target));
  }
}

test('rescues exactly one mammoth per level, gets harder, and waits for the exit arrow', () => {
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
    assert.equal(before.filter(({ kind }) => kind === 'baby').length, 1);
    game.step(0.5);
    const after = game.prizes();
    if (level === 1) {
      first = before;
      assert.equal(first.find(({ kind }) => kind === 'baby').x, game.x);
      assert.deepEqual(after, before);
    } else if (level === 10) {
      assert.ok(before.length > first.length);
      assert.notDeepEqual(after, before);
    }

    finishDrop(game);
    assert.equal(game.rescued, level);
    assert.equal(game.phase, level === 10 ? 'won' : 'between');
  }
  game.step(200);
  assert.equal(game.phase, 'won');
  game.leave();
  assert.equal(game.phase, 'home');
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
  assert.equal(game.rescued, 1);
});

test('Piggy rescues ten piggies and takes them home to the farm', () => {
  const game = new ClawGame('piggy');
  for (let level = 1; level <= 10; level++) {
    game.start();
    assert.equal(game.notice, 'Line up over the piggy.');
    finishDrop(game);
    assert.equal(game.rescued, level);
  }
  assert.equal(game.phase, 'won');
  assert.match(game.notice, /All ten piggies are safe/);
  game.leave();
  assert.equal(game.phase, 'home');
  assert.equal(game.notice, 'Piggy and her piggies are together again.');
});

test('Kitty and Otter each rescue ten of their own babies', () => {
  for (const [character, baby, babies, parent] of [
    ['kitty', 'kitten', 'kittens', 'Kitty'],
    ['otter', 'otter pup', 'otter pups', 'Otter'],
  ]) {
    const game = new ClawGame(character);
    for (let level = 1; level <= 10; level++) {
      game.start();
      assert.equal(game.notice, `Line up over the ${baby}.`);
      finishDrop(game);
      assert.equal(game.rescued, level);
    }
    assert.equal(game.phase, 'won');
    assert.match(game.notice, new RegExp(`All ten ${babies} are safe`));
    game.leave();
    assert.equal(game.notice, `${parent} and her ${babies} are together again.`);
  }
});

test('a wrong toy briefly doubles the countdown without rescuing a baby', () => {
  const game = new ClawGame();
  game.start();
  game.drop();
  while (game.phase === 'dropping') game.step(frame, track(game, 'duck'));
  assert.equal(game.prize, 'duck');
  const time = game.time;
  game.step(4.5);
  assert.equal(game.time, time - 8.5);
  game.step(1);
  assert.equal(game.time, time - 9.5);
  assert.equal(game.phase, 'aiming');
  assert.equal(game.rescued, 0);
  finishDrop(game);
  assert.equal(game.rescued, 1);
});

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
  assert.equal(game.rescued, 1);
  game.start();
  assert.equal(game.phase, 'aiming');
  assert.equal(game.level, 2);
  assert.equal(game.time, 100);
  assert.equal(game.y, RAIL.top);
});
