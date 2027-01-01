export const TRACKS = {
  rainbow: { name: "Rainbow Race", bamboo: [430, 830, 1240, 1640, 2050, 2460, 2820] },
  jungle: { name: "Jungle Race", bamboo: [470, 880, 1280, 1690, 2100, 2500, 2850] }
};
export const CHARACTERS = { panda: "🐼", pig: "🐷", skunk: "🦨" };
export const FINISH = 3100;

export function createRace(track, character) {
  if (!Object.hasOwn(TRACKS, track) || !Object.hasOwn(CHARACTERS, character)) {
    throw new Error("Choose a valid track and character");
  }
  return { track, character, x: 80, rivalX: 80, height: 0, velocity: 0, slowdown: 0, hits: [], result: null };
}

export function jump(race) {
  if (!race.result && race.height === 0 && race.velocity === 0) race.velocity = 12;
}

export function update(race) {
  if (race.result) return;
  race.x += race.slowdown > 0 ? 1.2 : 4;
  race.rivalX += 3.35;
  if (race.slowdown > 0) race.slowdown--;
  if (race.velocity !== 0 || race.height > 0) {
    race.height += race.velocity;
    race.velocity -= 0.55;
    if (race.height <= 0) {
      race.height = 0;
      race.velocity = 0;
    }
  }
  for (const bamboo of TRACKS[race.track].bamboo) {
    if (!race.hits.includes(bamboo) && Math.abs(race.x - bamboo) < 22 && race.height < 55) {
      race.hits.push(bamboo);
      race.slowdown = 100;
    }
  }
  if (race.x >= FINISH || race.rivalX >= FINISH) {
    race.result = race.x >= FINISH ? "win" : "lose";
  }
}
