import {
  LAP_LENGTH, ROAD_EDGE, GAP_END, RAMP_START, LAUNCH, RAMP_HALF, SHOT_REACH, attack, gapEdge, rampLane, wrap,
} from './race.mjs';

const TAU = 2 * Math.PI;
const RADIUS = LAP_LENGTH / TAU;
const SKYLINE = [
  [0, 0], [.07, .15], [.15, .07], [.23, .27], [.31, .15], [.41, .36],
  [.53, .1], [.63, .24], [.71, .14], [.83, .32], [.92, .19], [1, .26],
];

function world(z, x, y) {
  const a = z / RADIUS;
  return [(RADIUS + x) * Math.cos(a), y, (RADIUS + x) * Math.sin(a)];
}

function tint(hex, light) {
  const rgb = Number.parseInt(hex.slice(1), 16);
  return `rgb(${[16, 8, 0].map(shift => Math.min(255, Math.round(((rgb >> shift) & 255) * light))).join(',')})`;
}

export function createScene(canvas) {
  const ctx = canvas.getContext('2d');
  let w, h, ox, oy, focal, eye, rx, rz, fx, fz, pitch, level;
  const faces = [];
  const shades = new Map();

  function camera(distance, x) {
    const scale = Math.min(window.devicePixelRatio || 1, 1.75);
    w = Math.max(1, Math.round(canvas.clientWidth * scale));
    h = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ox = w * .5;
    oy = h * (w < h ? .5 : .47);
    focal = Math.min(h * .98, w * .98);
    eye = world(distance - 22, x * .58, 10.5);
    const [lx, , lz] = world(distance + 31, x * .11, 0);
    const dx = lx - eye[0];
    const dz = lz - eye[2];
    const flat = Math.hypot(dx, dz);
    fx = dx / flat;
    fz = dz / flat;
    rx = fz;
    rz = -fx;
    const angle = Math.atan2(10.5, flat);
    pitch = Math.sin(angle);
    level = Math.cos(angle);
  }

  function project([x, y, z]) {
    const dx = x - eye[0];
    const dy = y - eye[1];
    const dz = z - eye[2];
    const forward = dx * fx + dz * fz;
    const depth = forward * level - dy * pitch;
    return [dx * rx + dz * rz, dy * level + forward * pitch, depth];
  }

  function polygon(points, color, queued = true) {
    const projected = points.map(project);
    const clipped = [];
    for (let i = 0; i < projected.length; i++) {
      const a = projected[i];
      const b = projected[(i + 1) % projected.length];
      if (a[2] >= 1) clipped.push(a);
      if ((a[2] >= 1) !== (b[2] >= 1)) {
        const t = (1 - a[2]) / (b[2] - a[2]);
        clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 1]);
      }
    }
    if (clipped.length < 3) return;
    const shape = clipped.map(([x, y, d]) => [ox + x * focal / d, oy - y * focal / d]);
    if (shape.every(([x]) => x < 0) || shape.every(([x]) => x > w) ||
        shape.every(([, y]) => y < 0) || shape.every(([, y]) => y > h)) return;
    if (queued) faces.push({ shape, color, depth: projected.reduce((sum, p) => sum + p[2], 0) / points.length });
    else paint(shape, color, true);
  }

  function paint(points, color, seal = false) {
    ctx.beginPath();
    for (const [i, [x, y]] of points.entries()) {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (seal) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  }

  function strip(from, to, left, right, color) {
    polygon([world(from, left, 0), world(from, right, 0), world(to, right, 0), world(to, left, 0)], color, false);
  }

  function model(z, x, y = 0, yaw = 0) {
    const a = z / RADIUS + yaw;
    const [wx, wy, wz] = world(z, x, y);
    const c = Math.cos(a);
    const s = Math.sin(a);
    return ([side, high, ahead]) => [wx + c * side - s * ahead, wy + high, wz + s * side + c * ahead];
  }

  function face(transform, points, color, light = 1) {
    const key = `${color}:${light}`;
    if (!shades.has(key)) shades.set(key, tint(color, light));
    polygon(points.map(transform), shades.get(key));
  }

  function block(t, x, y, z, width, height, length, color) {
    const l = x - width / 2, r = x + width / 2, a = z - length / 2, b = z + length / 2, top = y + height;
    face(t, [[l, top, a], [r, top, a], [r, top, b], [l, top, b]], color, 1.12);
    face(t, [[l, y, a], [r, y, a], [r, top, a], [l, top, a]], color, .84);
    face(t, [[r, y, a], [r, y, b], [r, top, b], [r, top, a]], color, .72);
    face(t, [[l, y, b], [r, y, b], [r, top, b], [l, top, b]], color, .93);
    face(t, [[l, y, a], [l, y, b], [l, top, b], [l, top, a]], color, 1);
  }

  function gem(t, x, y, z, width, height, length, color) {
    const n = [x, y, z + length], s = [x, y, z - length];
    const e = [x + width, y, z], w = [x - width, y, z];
    const top = [x, y + height, z], bottom = [x, y - height * .7, z];
    for (const [i, [a, b]] of [[n, e], [e, s], [s, w], [w, n]].entries()) {
      face(t, [a, b, top], color, [.94, .78, 1, 1.12][i]);
      face(t, [a, b, bottom], color, [.77, .67, .82, .92][i]);
    }
  }

  function ball(t, x, y, z, width, height, length, color) {
    const rings = [-Math.PI / 2, -Math.PI / 6, Math.PI / 6, Math.PI / 2].map(phi =>
      Array.from({ length: 8 }, (_, i) => {
        const a = i * TAU / 8;
        return [x + Math.cos(a) * Math.cos(phi) * width, y + Math.sin(phi) * height, z + Math.sin(a) * Math.cos(phi) * length];
      }));
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 8; i++) {
        const next = (i + 1) % 8;
        face(t, [rings[j][i], rings[j][next], rings[j + 1][next], rings[j + 1][i]], color,
          [.69, .73, .79, .91, 1, 1, .95, .83][i] + j * .075);
      }
    }
  }

  function shadow(t, width, length) {
    polygon(Array.from({ length: 12 }, (_, i) => {
      const a = i * TAU / 12;
      return t([Math.cos(a) * width, .05, Math.sin(a) * length]);
    }), 'rgba(26, 18, 29, .3)', false);
  }

  function scenery(track, z, x, seed, time) {
    const t = model(z, x, 0, x < 0 ? .22 : -.22);
    if (track.id === 'desert') {
      if (seed % 3 === 0) {
        gem(t, 0, 1.5, 0, 4 + seed % 5, 3.4, 7, '#bb704d');
        gem(t, 3, 1.2, 4, 3, 2.4, 4, '#e2a36d');
      } else {
        block(t, 0, 0, 0, 1.5, 7, 1.3, '#579170');
        block(t, -1.1, 3, .2, 2.5, 1, .9, '#579170');
        block(t, -2, 3, .2, .9, 2.8, .9, '#69aa83');
        block(t, 1.35, 4, 0, 2.4, 1.1, 1, '#579170');
        block(t, 2.15, 4, 0, .9, 2.7, 1, '#69aa83');
      }
    } else if (track.id === 'turkeys') {
      if (seed % 3 === 0) {
        for (let i = -2; i <= 2; i++) {
          gem(t, i * .95, 3.15 - Math.abs(i) * .23, 1, .83, 1.45, .58,
            ['#b26349', '#e19c5e', '#da7248', '#e19c5e', '#b26349'][i + 2]);
        }
        ball(t, 0, 1.55, 0, 1.65, 1.35, 1.4, '#824e41');
        ball(t, 0, 3.15, -1, .65, .75, .65, '#ba6258');
        gem(t, 0, 3.05, -1.7, .58, .32, .65, '#f6c25a');
      } else {
        block(t, 0, 0, 0, 1.15, 4.5, 1.15, '#80604a');
        gem(t, 0, 5.5, 0, 4, 4, 3.8, '#39845b');
        gem(t, 1.5, 5.25, -.6, 2.8, 2.45, 2.8, '#56a563');
      }
    } else {
      const walls = ['#e1a581', '#a4cad5', '#edbcc9', '#e9ca8d'][seed % 4];
      block(t, 0, 0, 0, 11, 6.5, 8, walls);
      const roof = seed % 2 ? '#795477' : '#a45460';
      face(t, [[-6, 6.5, -4.8], [6, 6.5, -4.8], [6, 10, 0], [-6, 10, 0]], roof, 1.1);
      face(t, [[-6, 6.5, 4.8], [6, 6.5, 4.8], [6, 10, 0], [-6, 10, 0]], roof, .88);
      for (const side of [-1, 1]) {
        face(t, [[side * 6, 6.5, -4.8], [side * 6, 6.5, 4.8], [side * 6, 10, 0]], roof);
        for (const offset of [-2.2, 2.2]) {
          block(t, side * 5.52, 3, offset, .13, 1.8, 1.8, '#ffe6a6');
          block(t, offset * 1.25, 3, side * 4.02, 1.7, 1.8, .13, '#ffe6a6');
        }
      }
      block(t, 0, 0, -4.03, 1.7, 3, .16, '#5a516e');
      const p = model(z - 8, Math.sign(x) * 19, 0, Math.sign(x) * -.85);
      block(p, 0, 0, 0, 1.15, 1.25, .7, '#4d5480');
      block(p, 0, 1.15, 0, 1.35, 1.2, .8, seed % 2 ? '#ad61a3' : '#488d91');
      ball(p, 0, 2.85, 0, .62, .68, .6, '#b87755');
      const hand = 2.6 + Math.sin(time * 7 + seed) * .44;
      face(p, [[.5, 2, 0], [.7, 2.35, 0], [1.68, hand + .22, 0], [1.54, hand - .15, 0]], '#b87755');
      ball(p, 1.68, hand, 0, .23, .25, .24, '#b87755');
      return { point: p([0, 4.5, 0]), label: 'Hi!', range: 52 };
    }
  }

  function kart(car, player, time, track) {
    shadow(model(car.distance, car.x), 2.95, 3.7);
    const ramp = track.hazards.find(hazard =>
      hazard.kind === 'gap' && Math.abs(car.x - rampLane(hazard)) <= RAMP_HALF &&
      wrap(car.distance - hazard.at - RAMP_START) < LAUNCH - RAMP_START);
    const height = ramp ? 1.9 * wrap(car.distance - ramp.at - RAMP_START) / (LAUNCH - RAMP_START) : car.jump;
    const t = model(car.distance, car.x, height, -car.steer * .16);
    const { color, fur, light, id } = car.character;
    for (const side of [-1, 1]) {
      for (const z of [-1.78, 1.6]) {
        block(t, side * 2, .24, z, .95, 1.38, 1.63, '#28283a');
        block(t, side * 2.48, .58, z, .06, .63, .7, '#a6aec7');
      }
    }
    block(t, 0, .63, 0, 3.5, .85, 5, color);
    block(t, 0, 1.35, .95, 3.1, .48, 2.75, id === 'pig' ? '#a66a55' : color);
    block(t, 0, .78, -2.53, 3.27, .44, .2, '#39334b');
    block(t, 0, 2.03, -2.13, 3.9, .24, 1.05, color);
    for (const side of [-1, 1]) {
      block(t, side * 1.34, 1.17, -2.52, .72, .28, .14, '#ffbed3');
      block(t, side * 1.35, 1.39, -2.05, .26, .68, .18, '#3a344b');
    }
    ball(t, 0, 2.22, -.4, 1.15, .98, 1, fur);
    ball(t, 0, 3.17, .39, 1.05, 1.03, .94, fur);
    for (const side of [-1, 1]) {
      if (id === 'pig') {
        face(t, [[side * .55, 3.52, .1], [side * 1.33, 3.78, .05], [side * .93, 4.4, .18]], light);
      } else {
        ball(t, side * .8, 3.88, .22, .48, .54, .31, id === 'hamster' ? light : fur);
      }
      ball(t, side * .64, 3.29, 1.04, .21, .23, .14, '#252036');
    }
    ball(t, 0, 3, 1.21, id === 'pig' ? .62 : .49, .33, .37, light);
    if (id === 'porcupine') {
      for (let i = -2; i <= 2; i++) {
        const x = i * .46;
        for (let row = 0; row < 2; row++) {
          const y = 2.68 + row * .55 - Math.abs(i) * .13;
          face(t, [[x - .27, y - .27, -.98], [x + .27, y - .21, -.97],
            [x * 1.43, y + .78, -1.72 - row * .07]], (i + row) % 2 ? '#76432f' : '#d89861');
        }
      }
    } else if (id === 'pig') {
      for (const side of [-1, 1]) {
        ball(t, side * 1.3, 1.72, -.25, .43, .15, .72, '#9a614d');
        ball(t, side * .25, 3.04, 1.54, .09, .12, .1, '#a6607c');
      }
    }
    if (car.boost > 0) {
      gem(t, 0, 1.1, -3.9, .64, .65, .9 + Math.sin(time * 38) * .56, '#ffc15e');
    }
    if (!player) {
      return { point: t([0, 5.4, 0]), label: 'RIVAL' };
    }
  }

  function hazardModel(hazard, z, time, track) {
    if (hazard.kind === 'gap') {
      const a = z + RAMP_START, b = z + LAUNCH, m = rampLane(hazard);
      const left = m - RAMP_HALF, right = m + RAMP_HALF;
      const rise = 1.9;
      const plane = (start, end, x1, x2, color) => polygon([
        world(a + start * (b - a), x1, start * rise),
        world(a + start * (b - a), x2, start * rise),
        world(a + end * (b - a), x2, end * rise),
        world(a + end * (b - a), x1, end * rise),
      ], color);
      polygon([world(b, left, 0), world(b, right, 0), world(b, right, rise), world(b, left, rise)], track.deep);
      for (const x of [left, right]) polygon([world(a, x, 0), world(b, x, 0), world(b, x, rise)], track.deep);
      for (let i = 0; i < 6; i++) plane(i / 6, (i + 1) / 6, left, right, i % 2 ? track.accent : '#fff1c6');
      return null;
    }
    const shot = attack(hazard, time);
    if (hazard.kind === 'sun') {
      shadow(model(z, shot.x), 4.8, 5.2);
      const t = model(z, shot.x, 4.5);
      ball(t, 0, 0, 0, 3.2, 3.2, 2.5, '#ffb345');
      for (let i = 0; i < 10; i++) {
        const a = i * TAU / 10 + time * 2.1;
        const ray = (angle, radius) => [Math.cos(angle) * radius, Math.sin(angle) * radius, -1.4];
        face(t, [ray(a - .14, 2.7), ray(a + .14, 2.7), ray(a, 4.95)], '#ffce66');
      }
      for (const x of [-.95, .95]) ball(t, x, .35, -2.36, .34, .44, .32, '#884237');
      return null;
    }
    const color = { fire: '#ff8d47', goo: '#a8f25a', laser: '#ff65c5' }[hazard.kind];
    const t = model(z, hazard.side * 18.5);
    if (hazard.kind === 'fire') {
      block(t, 0, 0, 0, 4.5, 1.15, 4.7, '#634c55');
      block(t, 0, 1, 0, 3.4, 2.8, 3.55, '#954e50');
      block(t, -hazard.side * 2, 2, 0, 2, 1.25, 1.9, '#555064');
      gem(t, 0, 4.2, 0, .95, 1, .95, shot.warning ? '#ffe096' : color);
    } else {
      ball(t, 0, 2.28, 0, 2.25, 2.25, 2.05, hazard.kind === 'goo' ? '#72ab5f' : '#9173ae');
      for (const x of [-1.2, 1.2]) {
        gem(t, x, 4.52, .1, .56, .98, .56, color);
        ball(t, x * .72, 2.92, -1.65, .65, .78, .54, '#fff3d1');
        ball(t, x * .72, 2.93, -2.13, .28, .38, .24, '#333043');
      }
    }
    if (shot.warning || (shot.active && hazard.kind === 'laser')) {
      const beam = hazard.kind === 'laser';
      const near = hazard.side * (beam ? -2 : -SHOT_REACH);
      const far = hazard.side * (beam ? 16.25 : ROAD_EDGE);
      const a = Math.min(near, far);
      const b = Math.max(near, far);
      const width = shot.active ? .65 : .15 + Math.sin(time * 33) ** 2 * .38;
      const y = shot.active ? 1.85 : .08;
      polygon([world(z - width, a, y), world(z - width, b, y), world(z + width, b, y), world(z + width, a, y)],
        shot.active ? '#ffe5ff' : color);
      if (shot.active) {
        polygon([world(z, a, 1.2), world(z, b, 1.2), world(z, b, 2.55), world(z, a, 2.55)], color);
      }
    }
    if (shot.active && hazard.kind !== 'laser') {
      const p = model(z, shot.x, 1.9);
      ball(p, 0, 0, 0, 1.65, 1.43, 1.45, color);
      gem(p, hazard.side * 1.45, .06, 0, 1.9, .77, .8, hazard.kind === 'fire' ? '#ffce66' : '#73be64');
    }
    return hazard.kind === 'fire' ? null : { point: t([0, 6.4, 0]), label: 'GERM' };
  }

  function scenerySky(track, distance) {
    const horizon = oy - focal * pitch / level;
    const sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, horizon));
    sky.addColorStop(0, track.sky[0]);
    sky.addColorStop(1, track.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    const orbX = w * (.74 + Math.sin(distance / RADIUS) * .12);
    const orbY = h * .17;
    const r = Math.min(w, h) * .074;
    ctx.fillStyle = '#fff0b9';
    ctx.beginPath();
    ctx.arc(orbX, orbY, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = track.ground[0];
    ctx.fillRect(0, horizon, w, h - horizon);
    for (let layer = 0; layer < 2; layer++) {
      const ridge = SKYLINE.map(([x, y], i) =>
        [x * w, horizon - h * (.009 + y * (layer === 0 ? .29 : .16)) * (1 + Math.sin(distance / 98 + i) * .32)]);
      paint([...ridge, [w, horizon + 1], [0, horizon + 1]], layer === 0 ? track.ground[1] : track.ground[0]);
    }
    ctx.fillStyle = '#ffffff33';
    for (let i = 0; i < 4; i++) {
      const x = ((i * .287 + distance * .00024) % 1.2 - .09) * w;
      const y = horizon * (.24 + (i % 3) * .2);
      ctx.beginPath();
      ctx.ellipse(x, y, w * .068, h * .009, 0, 0, TAU);
      ctx.fill();
    }
  }

  function road(track, distance) {
    const first = Math.floor((distance - 36) / 4) * 4;
    for (let z = first + 264; z >= first; z -= 4) {
      const local = wrap(z);
      const shade = Math.floor(local / 16) % 2;
      strip(z, z + 4, -54, 54, track.ground[shade]);
      strip(z, z + 4, -ROAD_EDGE - .8, ROAD_EDGE + .8, track.deep);
      strip(z, z + 4, -ROAD_EDGE, ROAD_EDGE, track.road[shade]);
      const hole = track.hazards.find(item => item.kind === 'gap' && local >= item.at && local < item.at + GAP_END);
      for (const side of [-1, 1]) {
        const edge = side * ROAD_EDGE;
        strip(z, z + 4, Math.min(edge, edge - side * .69), Math.max(edge, edge - side * .69),
          Math.floor(local / 8) % 2 ? '#fff2cb' : track.accent);
      }
      if (hole) {
        strip(z, z + 4, hole.side < 0 ? -ROAD_EDGE : gapEdge(hole), hole.side < 0 ? gapEdge(hole) : ROAD_EDGE,
          local === hole.at || local === hole.at + GAP_END - 4 ? track.deep : '#282536');
      } else if (local % 16 < 8 && local !== 0) {
        strip(z, z + 4, -.19, .19, '#fff1bc99');
      }
      if (local === 0) {
        for (let i = 0; i < 14; i++) {
          const left = -ROAD_EDGE + i * 2;
          strip(z, z + 2, left, left + 2, i % 2 ? '#fff4d4' : '#2d2a3c');
          strip(z + 2, z + 4, left, left + 2, i % 2 ? '#2d2a3c' : '#fff4d4');
        }
      }
    }
  }

  function label({ point, label, range = 130 }) {
    const [x, y, d] = project(point);
    if (d < 4 || d > range) return;
    const size = Math.max(Math.min(w, h) * .017, focal * 1.1 / d);
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const width = ctx.measureText(label).width + size;
    const sx = ox + x * focal / d;
    const sy = oy - y * focal / d;
    ctx.fillStyle = '#18182de6';
    ctx.fillRect(sx - width / 2, sy - size, width, size * 1.35);
    ctx.fillStyle = '#fff4d4';
    ctx.fillText(label, sx, sy);
  }

  return function render(track, player, rival, time) {
    if (!ctx) return;
    const distance = player.distance;
    camera(distance, player.x);
    scenerySky(track, distance);
    road(track, distance);
    const labels = [];
    const begin = Math.floor((distance - 24) / 30) * 30;
    for (let z = begin; z <= distance + 240; z += 30) {
      const seed = wrap(z) / 30;
      const inner = scenery(track, z + 7, -24 - seed % 5 * 1.7, seed, time);
      const outer = scenery(track, z + 20, 25 + seed % 4 * 2.1, seed + 3, time);
      if (inner) labels.push(inner, outer);
    }
    const start = distance - 26;
    for (const hazard of track.hazards) {
      const z = start + wrap(hazard.at - start);
      if (z > distance + 220) continue;
      const marker = hazardModel(hazard, z, time, track);
      if (marker) labels.push(marker);
    }
    if (rival && rival.distance > distance - 24 && rival.distance < distance + 220) {
      labels.push(kart(rival, false, time, track));
    }
    kart(player, true, time, track);
    faces.sort((a, b) => b.depth - a.depth);
    for (const { shape, color } of faces) paint(shape, color);
    faces.length = 0;
    labels.forEach(label);
  };
}
