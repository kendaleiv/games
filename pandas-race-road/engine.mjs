export const racers = {
  panda: { name: "Panda", icon: "🐼", color: "#783bdf" },
  skunk: { name: "Skunk", icon: "🦨", color: "#d43d78" },
  hedgehog: { name: "Hedgehog", icon: "🦔", color: "#cc671e" },
  groundhog: { name: "Groundhog", icon: "", color: "#207f8b" }
};

export const roadHalfWidth = 4.5;
export const finish = 520;
export const bamboo = [
  [42, 0], [72, -2.7], [72, 0], [105, 2.7], [137, 0], [137, 2.7],
  [169, -2.7], [202, -2.7], [202, 2.7], [235, 0], [268, -2.7], [268, 0],
  [302, 2.7], [335, 0], [335, 2.7], [369, -2.7], [402, -2.7], [402, 2.7],
  [436, 0], [467, -2.7], [467, 0], [493, 2.7]
];

export const centerAt = z => 3 * Math.sin(z / 28) + 1.5 * Math.sin(z / 13);
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createRace(character) {
  if (!Object.hasOwn(racers, character)) throw new Error("Choose a valid racer");
  return { character, x: 0, z: 0, rivalZ: -3, speed: 0, hits: 0, slowdown: 0, hitRows: new Set(), result: null };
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
  for (const [z, x] of bamboo) {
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
