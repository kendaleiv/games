export const racers = {
  panda: { name: "Panda", icon: "🐼", color: "#783bdf" },
  skunk: { name: "Skunk", icon: "🦨", color: "#d43d78" },
  hedgehog: { name: "Hedgehog", icon: "🦔", color: "#cc671e" },
  groundhog: { name: "Groundhog", icon: "", color: "#207f8b" }
};

export const roadHalfWidth = 4.5;
export const finish = 520;
export const tracks = {
  rainbow: {
    name: "Rainbow Race",
    centerAt: z => 3 * Math.sin(z / 28) + 1.5 * Math.sin(z / 13),
    bamboo: [
      [42, 0], [72, -2.7], [72, 0], [105, 2.7], [137, 0], [137, 2.7],
      [169, -2.7], [202, -2.7], [202, 2.7], [235, 0], [268, -2.7], [268, 0],
      [302, 2.7], [335, 0], [335, 2.7], [369, -2.7], [402, -2.7], [402, 2.7],
      [436, 0], [467, -2.7], [467, 0], [493, 2.7]
    ]
  },
  jungle: {
    name: "Jungle Race",
    centerAt: z => -4 * Math.sin(z / 31) + 1.2 * Math.sin(z / 12),
    bamboo: [
      [38, 0], [64, 0], [64, 2.7], [97, -2.7], [126, -2.7], [126, 0],
      [157, 2.7], [188, -2.7], [188, 2.7], [217, 0], [217, 2.7], [249, -2.7],
      [280, 0], [312, -2.7], [312, 0], [344, 2.7], [374, 0], [374, 2.7],
      [404, -2.7], [404, 2.7], [434, 0], [464, 0], [464, 2.7], [493, -2.7]
    ]
  }
};

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createRace(character, track) {
  if (!Object.hasOwn(racers, character)) throw new Error("Choose a valid racer");
  if (!Object.hasOwn(tracks, track)) throw new Error("Choose a valid track");
  return { character, track, x: 0, z: 0, rivalZ: -3, speed: 0, hits: 0, slowdown: 0, hitRows: new Set(), result: null };
}

export function advance(race, steering, dt) {
  if (race.result) return;
  const maxSpeed = race.slowdown > 0 ? 8 : 24;
  race.slowdown = Math.max(0, race.slowdown - dt);
  race.speed = Math.min(maxSpeed, race.speed + 14 * dt);
  const previousX = race.x;
  const previousZ = race.z;
  race.x = clamp(race.x + steering * 7 * dt, -roadHalfWidth + .55, roadHalfWidth - .55);
  race.z += race.speed * dt;
  race.rivalZ += 21 * dt;
  for (const [z, x] of tracks[race.track].bamboo) {
    if (previousZ >= z || race.z < z || race.hitRows.has(z)) continue;
    const crossingX = previousX + (race.x - previousX) * (z - previousZ) / (race.z - previousZ);
    if (Math.abs(crossingX - x) < 1.3) {
      race.hitRows.add(z);
      race.hits++;
      race.speed = 8;
      race.slowdown = 1.25;
    }
  }
  if (race.z >= finish || race.rivalZ >= finish) {
    race.result = race.z >= finish ? "win" : "lose";
  }
}
