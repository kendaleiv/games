import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advance, attack, createRace, GAP_END, inFirst, LAP_LENGTH, LAPS,
  racers, rampLane, tracks, wrap,
} from '../race.mjs';

const STEP = 1 / 120;

test('each selectable racer draws one of the two other racers on any track', () => {
  for (const racer of racers) {
    const opponents = new Set();
    for (const draw of [0, 0.99]) {
      const race = createRace(racer, tracks[1], () => draw);
      assert.equal(race.player.character, racer);
      assert.notEqual(race.rival.character, racer);
      assert.equal(race.track, tracks[1]);
      opponents.add(race.rival.character);
    }
    assert.equal(opponents.size, 2);
  }
  for (const [index, track] of tracks.entries()) {
    assert.equal(createRace(racers[0], undefined, () => (index + 0.5) / tracks.length).track, track);
  }
});

test('the kart accelerates without input and steering only changes its lane', () => {
  const race = createRace(racers[0], tracks[0], () => 0);
  const initialLane = race.player.x;
  for (let i = 0; i < 120; i++) advance(race, STEP, 0);
  assert.ok(race.player.distance > 15);
  assert.ok(race.rival.distance > 20);
  assert.equal(race.player.x, initialLane);
  for (let i = 0; i < 36; i++) advance(race, STEP, 1);
  const rightLane = race.player.x;
  assert.ok(rightLane > initialLane + 3);
  for (let i = 0; i < 48; i++) advance(race, STEP, -1);
  assert.ok(race.player.x < rightLane - 4);
});

test('lining up with a ramp clears a gap; missing the ramp over the hole slows the kart', () => {
  for (const track of tracks.filter(track => track.hazards.some(hazard => hazard.kind === 'gap'))) {
    const gap = track.hazards.find(hazard => hazard.kind === 'gap');
    for (const [lane, expected] of [[rampLane(gap), 'Ramp boost!'], [0, 'Splash! Back on track'], [-rampLane(gap), '']]) {
      const race = createRace(racers[1], track, () => 0);
      Object.assign(race.player, { distance: gap.at - 20, speed: 50, x: lane });
      let airborneOverHole = false;
      while (race.player.distance < gap.at + GAP_END + 1) {
        advance(race, STEP, 0);
        if (race.player.distance >= gap.at && race.player.distance < gap.at + GAP_END && race.player.jump > 0) airborneOverHole = true;
      }
      assert.equal(race.player.message, expected);
      assert.equal(airborneOverHole, expected === 'Ramp boost!');
      assert.equal(race.player.slow > 0, lane === 0);
    }
  }
});

test('active sun, fire, goo and lasers slow a kart in their lane but not an evasive kart', () => {
  const hits = { sun: 'Too hot!', fire: 'Fireball!', goo: 'Slimed!', laser: 'Zapped!' };
  for (const [kind, message] of Object.entries(hits)) {
    const track = tracks.find(item => item.hazards.some(hazard => hazard.kind === kind));
    const hazard = track.hazards.find(hazard => hazard.kind === kind);
    const phase = kind === 'laser' ? 1.8 : 1.4;
    const time = kind === 'sun' ? 0 : 24 - hazard.at / 43 + phase;
    const shot = attack(hazard, time);
    for (const dodge of [false, true]) {
      const race = createRace(racers[2], track, () => 0);
      race.time = time - STEP;
      const x = dodge ? (kind === 'sun' ? 11 : -hazard.side * 10) : shot.x;
      Object.assign(race.player, { distance: hazard.at, speed: 52, x });
      advance(race, STEP, 0);
      assert.equal(race.player.message, dodge ? '' : message);
      assert.equal(race.player.slow > 0, !dodge);
    }
  }
});

for (const track of tracks) {
  test(`${track.name} can be won by steering through two full laps`, () => {
    const race = createRace(racers[0], track, () => 0);
    let rampBoosts = 0;
    let wasBoosting = false;
    for (let i = 0; i < 65 / STEP && !race.done; i++) {
      const hazard = track.hazards.find(item => {
        const ahead = wrap(item.at - race.player.distance);
        return ahead < 100 || ahead > LAP_LENGTH - 24;
      });
      let lane = 0;
      if (hazard?.kind === 'gap') lane = rampLane(hazard);
      else if (hazard?.kind === 'sun') lane = 11.25;
      else if (hazard) lane = -hazard.side * 9;
      const error = lane - race.player.x;
      const steering = Math.abs(error) > .7 ? Math.sign(error) : 0;
      advance(race, STEP, steering);
      if (race.player.boost > 0 && !wasBoosting) rampBoosts++;
      wasBoosting = race.player.boost > 0;
    }
    assert.ok(race.done);
    assert.ok(inFirst(race));
    assert.equal(race.player.distance, LAP_LENGTH * LAPS);
    assert.equal(rampBoosts, track.hazards.filter(hazard => hazard.kind === 'gap').length * LAPS);
    const time = race.time;
    advance(race, STEP, 1);
    assert.equal(race.time, time);
  });
}

test('without steering the rival wins, but the player still finishes both laps', () => {
  for (const track of tracks) {
    const race = createRace(racers[2], track, () => 0);
    while (race.rival.finished === null && race.time < 65) advance(race, STEP, 0);
    assert.notEqual(race.rival.finished, null);
    assert.equal(race.done, false, track.name);
    assert.equal(inFirst(race), false);
    while (!race.done && race.time < 65) advance(race, STEP, 0);
    assert.ok(race.player.finished > race.rival.finished);
    assert.equal(inFirst(race), false);
  }
});
