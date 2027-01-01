import test from "node:test";
import assert from "node:assert/strict";
import { CHARACTERS, FINISH, TRACKS, createRace, jump, update } from "../engine.mjs";

test("both tracks and every character can be selected", () => {
  for (const track of Object.keys(TRACKS)) {
    assert.ok(TRACKS[track].bamboo.length > 0);
    for (const character of Object.keys(CHARACTERS)) {
      const race = createRace(track, character);
      assert.equal(race.track, track);
      assert.equal(race.character, character);
    }
  }
  assert.throws(() => createRace("unknown", "panda"));
  assert.throws(() => createRace("jungle", "unknown"));
});

test("jumping clears bamboo and wins on either track", () => {
  for (const track of Object.keys(TRACKS)) {
    const race = createRace(track, "pig");
    for (let i = 0; i < 1500 && !race.result; i++) {
      if (TRACKS[track].bamboo.some(x => x - race.x > 45 && x - race.x < 65)) jump(race);
      update(race);
    }
    assert.equal(race.result, "win", track);
    assert.deepEqual(race.hits, [], track);
    assert.ok(race.x >= FINISH);
  }
});

test("bamboo slows the racer, can cause a loss, and a new race resets progress", () => {
  for (const track of Object.keys(TRACKS)) {
    const race = createRace(track, "skunk");
    while (!race.hits.length) update(race);
    const x = race.x;
    update(race);
    assert.ok(race.x - x < 4);
    for (let i = 0; i < 1500 && !race.result; i++) update(race);
    assert.equal(race.result, "lose");
    const stopped = race.x;
    jump(race);
    update(race);
    assert.equal(race.x, stopped);
    const replay = createRace(track, "skunk");
    assert.equal(replay.result, null);
    assert.deepEqual(replay.hits, []);
    assert.equal(replay.x, 80);
  }
});
