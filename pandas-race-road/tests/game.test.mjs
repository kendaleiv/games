import assert from "node:assert/strict";
import test from "node:test";
import { advance, createRace, finish, roadHalfWidth } from "../engine.mjs";

const dt = 1 / 120;
function run(race, steering = () => 0) {
  for (let frame = 0; frame < 3600 && !race.result; frame++) {
    advance(race, steering(race), dt);
  }
}

test("the kart accelerates automatically and can steer both ways without leaving the road", () => {
  const race = createRace("hedgehog");
  advance(race, 0, dt);
  assert.ok(race.speed > 0 && race.z > 0);
  for (let frame = 0; frame < 75; frame++) advance(race, 1, dt);
  assert.ok(race.x > 0 && race.x < roadHalfWidth);
  for (let frame = 0; frame < 150; frame++) advance(race, -1, dt);
  assert.ok(race.x < 0 && race.x > -roadHalfWidth);
});

test("hitting bamboo slows the kart and doing nothing loses the race", () => {
  const race = createRace("panda");
  for (let frame = 0; frame < 600 && !race.hits; frame++) advance(race, 0, dt);
  assert.equal(race.hits, 1);
  const previous = race.z;
  advance(race, 0, dt);
  assert.ok(race.z - previous < 24 * dt);
  run(race);
  assert.equal(race.result, "lose");
  assert.ok(race.z < finish);
});

test("steering around bamboo wins with any selectable character", () => {
  const turns = [[0, 2.7], [82, 0], [115, -2.7], [147, 2.7], [180, 0],
    [212, -2.7], [245, 2.7], [278, 0], [313, -2.7], [346, 0], [414, 2.7], [478, 0]];
  for (const character of ["panda", "skunk", "hedgehog", "groundhog"]) {
    const race = createRace(character);
    run(race, ({ x, z }) => {
      const target = turns.findLast(([at]) => z >= at)[1];
      return Math.max(-1, Math.min(1, (target - x) / (7 * dt)));
    });
    assert.equal(race.result, "win", character);
    assert.equal(race.hits, 0, character);
  }
});
