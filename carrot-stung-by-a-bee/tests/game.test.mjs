import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CarrotGame, STAGE_START, WORLD_WIDTH } from '../game.mjs';

const frame = 1 / 60;

test('the carrot and Queen leave bed and reach the triangle stage', () => {
  const game = new CarrotGame();
  assert.equal(game.phase, 'bedroom');
  game.start();
  for (let i = 0; i < 600 && game.carrotX < STAGE_START; i++) {
    game.step(frame, 1);
  }
  assert.ok(game.carrotX >= STAGE_START);
  assert.equal(game.atStage(), true);
  assert.equal(game.phase, 'playing');
});

test('holding at the triangle wins after 2.5 seconds', () => {
  const game = new CarrotGame();
  game.start();
  game.carrotX = STAGE_START;
  game.hold(1);
  game.hold(1);
  assert.equal(game.phase, 'playing');
  game.hold(0.5);
  assert.equal(game.phase, 'won');
});

test('holding outside the triangle has no effect', () => {
  const game = new CarrotGame();
  game.start();
  game.hold(2.5);
  assert.equal(game.phase, 'playing');
  assert.equal(game.holdTime, 0);
});

test('release reduces hold progress and movement stays inside the world', () => {
  const game = new CarrotGame();
  game.start();
  game.carrotX = STAGE_START;
  game.hold(1);
  game.release();
  assert.equal(game.holdTime, 0.65);
  for (let i = 0; i < 900; i++) game.step(frame, -1);
  assert.equal(game.carrotX, 55);
  for (let i = 0; i < 900; i++) game.step(frame, 1);
  assert.equal(game.carrotX, WORLD_WIDTH - 55);
});
