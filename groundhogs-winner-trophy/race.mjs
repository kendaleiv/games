export const LAP_LENGTH = 960;
export const LAPS = 2;
export const ROAD_EDGE = 14;
export const GAP_END = 20;
export const RAMP_START = -14;
export const LAUNCH = -2;
export const RAMP_HALF = 3.5;
export const SHOT_REACH = 5;

export const racers = [
  { id: 'porcupine', name: 'Spikey', species: 'Porcupine', icon: '🦔', color: '#ed794c', fur: '#a85d3d', light: '#ffce93' },
  { id: 'pig', name: 'Baby Piggy', species: 'Mud racer', icon: '🐷', color: '#ed71a4', fur: '#f7a4bd', light: '#ffe1eb' },
  { id: 'hamster', name: 'Hamster', species: 'Pocket rocket', icon: '🐹', color: '#f6c25a', fur: '#d6934e', light: '#fff0bc' },
];

const gap = (at, side) => ({ kind: 'gap', at, side });
const shooter = (kind, at, side) => ({ kind, at, side });
export const tracks = [
  {
    id: 'desert', name: 'Sunburn Speedway', icon: '☀️', region: 'The desert',
    hint: 'Dodge the spinning sun and fireballs. Hit the striped ramps to clear holes.',
    sky: ['#487aa6', '#ffc48b'], ground: ['#d9955c', '#e3a469'], road: ['#6f5452', '#785d58'],
    accent: '#ffbc57', deep: '#663d3a',
    hazards: [gap(152, -1), { kind: 'sun', at: 324 }, shooter('fire', 496, 1), gap(660, 1), shooter('fire', 808, -1)],
  },
  {
    id: 'turkeys', name: 'Turkeys', icon: '🦃', region: 'The grasslands',
    hint: 'Watch for green goo from Germs and use ramps to jump the grassland holes.',
    sky: ['#4583b6', '#bcead3'], ground: ['#5e9c59', '#70ab5c'], road: ['#527844', '#597e49'],
    accent: '#c9ed6e', deep: '#304d44',
    hazards: [shooter('goo', 136, -1), gap(280, 1), shooter('goo', 436, 1), gap(604, -1), shooter('goo', 792, -1)],
  },
  {
    id: 'neighborhood', name: 'Hello Hollow', icon: '🏡', region: 'The neighborhood',
    hint: 'Wave hello on this circular street and steer clear of the Germs’ laser beams.',
    sky: ['#6661a9', '#f4acb3'], ground: ['#83a07b', '#92ad81'], road: ['#57556b', '#615e76'],
    accent: '#f7aee8', deep: '#443a58',
    hazards: [shooter('laser', 152, 1), shooter('laser', 328, -1), shooter('laser', 516, 1), shooter('laser', 688, -1), shooter('laser', 844, 1)],
  },
];

export const wrap = distance => ((distance % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const rampLane = hazard => hazard.side * 7;
export const gapEdge = hazard => -2 * hazard.side;

export function attack(hazard, time) {
  if (hazard.kind === 'sun') return { x: Math.sin(time * 1.9) * 7.6, active: true };
  const phase = (time + hazard.at / 43) % 2.4;
  if (hazard.kind === 'laser') {
    return { x: hazard.side * 6, warning: phase >= 0.95 && phase < 1.6, active: phase >= 1.6 && phase < 2.2 };
  }
  return {
    x: hazard.side * (19 - (19 + SHOT_REACH) * clamp((phase - 0.8) / 1.2, 0, 1)),
    warning: phase >= 0.25 && phase < 0.8,
    active: phase >= 0.8 && phase < 2,
  };
}

function kart(character, distance, x) {
  return { character, distance, x, speed: 0, steer: 0, jump: 0, lift: 0, boost: 0, slow: 0, finished: null, message: '', messageTime: 0 };
}

export function createRace(character, course, random = Math.random) {
  const others = racers.filter(racer => racer !== character);
  const rival = others[Math.floor(random() * others.length)];
  const track = course ?? tracks[Math.floor(random() * tracks.length)];
  return { track, time: 0, player: kart(character, 0, -3.5), rival: kart(rival, 7, 4), done: false };
}

function rivalSteering(race) {
  const { distance, x } = race.rival;
  const hazard = race.track.hazards.find(item => {
    const ahead = wrap(item.at - distance);
    return ahead < 98 || ahead > LAP_LENGTH - 24;
  });
  let goal = 4 + Math.sin(distance / 46) * 3;
  if (hazard?.kind === 'gap') goal = rampLane(hazard);
  else if (hazard?.kind === 'sun') goal = 11.4;
  else if (hazard) goal = -hazard.side * 10;
  return clamp((goal - x) * 0.65, -1, 1);
}

function drive(race, car, steering, dt, rival) {
  if (car.finished !== null) return;
  car.steer += (steering - car.steer) * Math.min(1, 12 * dt);
  car.x = clamp(car.x + car.steer * 21 * dt, -ROAD_EDGE + 0.8, ROAD_EDGE - 0.8);
  car.boost = Math.max(0, car.boost - dt);
  car.slow = Math.max(0, car.slow - dt);
  car.messageTime = Math.max(0, car.messageTime - dt);
  if (car.jump > 0 || car.lift > 0) {
    car.jump = Math.max(0, car.jump + car.lift * dt);
    car.lift = car.jump > 0 ? car.lift - 34 * dt : 0;
  }
  const top = (rival ? 51 : 52) + (car.boost > 0 ? 12 : 0);
  const target = car.slow > 0 ? 19 : Math.abs(car.x) > 12 ? top - 9 : top;
  car.speed += clamp(target - car.speed, -76 * dt, 41 * dt);
  const previous = car.distance;
  car.distance += car.speed * dt;

  for (const hazard of race.track.hazards) {
    const offset = wrap(car.distance - hazard.at + 40) - 40;
    const grounded = car.jump < 0.65;
    let hit = '';
    if (hazard.kind === 'gap') {
      if (offset >= LAUNCH && offset - (car.distance - previous) < LAUNCH &&
          Math.abs(car.x - rampLane(hazard)) <= RAMP_HALF && grounded) {
        car.lift = 18;
        car.jump = 1.9;
        car.boost = 1.5;
        car.message = 'Ramp boost!';
        car.messageTime = 1.1;
      } else if (offset >= 0 && offset < GAP_END && grounded && car.x * hazard.side > -2) {
        car.x = -hazard.side * 5;
        hit = 'Splash! Back on track';
        car.slow = 1.65;
      }
    } else if (Math.abs(offset) < (hazard.kind === 'sun' ? 7 : 5) && grounded && car.slow === 0) {
      const shot = attack(hazard, race.time);
      if (shot.active && Math.abs(car.x - shot.x) < (hazard.kind === 'laser' ? 8 : 3.3)) {
        hit = { sun: 'Too hot!', fire: 'Fireball!', goo: 'Slimed!', laser: 'Zapped!' }[hazard.kind];
        car.slow = 1.55;
      }
    }
    if (hit) {
      car.speed = 14;
      car.boost = 0;
      car.message = hit;
      car.messageTime = 1.3;
    }
  }

  const finish = LAP_LENGTH * LAPS;
  if (car.distance >= finish) {
    car.finished = race.time - dt * (car.distance - finish) / (car.distance - previous);
    car.distance = finish;
  }
}

export function advance(race, seconds, steering) {
  if (race.done) return;
  race.time += seconds;
  drive(race, race.player, clamp(steering, -1, 1), seconds, false);
  drive(race, race.rival, rivalSteering(race), seconds, true);
  race.done = race.player.finished !== null;
}

export function inFirst(race) {
  if (race.player.finished !== null) return race.rival.finished === null || race.player.finished <= race.rival.finished;
  return race.player.distance >= race.rival.distance;
}
