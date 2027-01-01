import { finish, racers, roadHalfWidth, tracks } from "./engine.mjs";

const rainbow = ["#fc597a", "#ff9f59", "#ffe674", "#65dca7", "#69b9ff", "#ad83fa"];
const groundhog = new Image();
groundhog.src = new URL("./groundhog.svg", import.meta.url);

export function drawScene(ctx, race, character, track) {
  const { bamboo, centerAt } = tracks[track];
  const jungle = track === "jungle";
  const road = jungle ? ["#b48358", "#ca9b6c", "#b48358"] : rainbow;
  const { width, height } = ctx.canvas;
  const horizon = height * .32;
  const focal = height * .9;
  const z = race?.z ?? 0;
  const cameraZ = z - 7;
  const cameraX = centerAt(z) + (race?.x ?? 0) * .55;
  const project = ([x, y, depth]) => {
    const scale = focal / (depth - cameraZ);
    return [width / 2 + (x - cameraX) * scale, horizon + (4.4 - y) * scale];
  };
  function polygon(vertices, color) {
    ctx.beginPath();
    vertices.forEach((v, i) => {
      const [x, y] = project(v);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  function box(x, y, depth, w, h, length, colors) {
    const l = x - w / 2, r = x + w / 2, n = depth - length / 2, f = depth + length / 2, t = y + h;
    polygon([[l,y,n],[l,y,f],[l,t,f],[l,t,n]], colors[1]);
    polygon([[r,y,n],[r,y,f],[r,t,f],[r,t,n]], colors[1]);
    polygon([[l,t,n],[r,t,n],[r,t,f],[l,t,f]], colors[2]);
    polygon([[l,y,n],[r,y,n],[r,t,n],[l,t,n]], colors[0]);
  }
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, jungle ? "#2e796a" : "#5749af");
  sky.addColorStop(.43, jungle ? "#d7ed9f" : "#f7bfe2");
  sky.addColorStop(1, jungle ? "#396c4a" : "#7474cf");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#fff2be";
  ctx.beginPath();
  ctx.arc(width * .73, horizon * .66, height * .078, 0, 2 * Math.PI);
  ctx.fill();
  for (let i = 0; i < 13; i++) {
    const x = ((i * 173 - z * .5) % (width + 180) + width + 180) % (width + 180) - 90;
    const y = horizon + Math.sin(i * 5) * height * .13;
    ctx.fillStyle = jungle ? "#396c4a70" : i % 2 ? "#f8dcf044" : "#ffffff54";
    ctx.beginPath();
    ctx.ellipse(x, y, 44 + i % 4 * 13, 9 + i % 3 * 5, 0, 0, 2 * Math.PI);
    ctx.fill();
  }

  const stripe = roadHalfWidth * 2 / road.length;
  const near = cameraZ + 3;
  const far = cameraZ + 130;
  for (let end = Math.ceil(far / 2) * 2; end > near; end -= 2) {
    const start = Math.max(near, end - 2);
    const a = centerAt(start) - roadHalfWidth;
    const b = centerAt(end) - roadHalfWidth;
    for (let i = 0; i < road.length; i++) {
      const l = i * stripe, r = l + stripe + .025;
      polygon([[a+l,0,start],[a+r,0,start],[b+r,0,end],[b+l,0,end]], road[i]);
      if (Math.round(end / 2) % 4 === 0) {
        polygon([[a+l,0,start],[a+r,0,start],[b+r,0,end],[b+l,0,end]], "#2c175921");
      }
    }
    for (const offset of [0, roadHalfWidth * 2 - .09]) {
      polygon([[a+offset,0,start],[a+offset+.09,0,start],[b+offset+.09,0,end],[b+offset,0,end]],
        jungle ? "#e5d79a" : "#fff5fd");
    }
  }

  const objects = [];
  if (jungle) {
    for (let depth = Math.ceil((near + 2) / 8) * 8; depth < far; depth += 8) {
      const side = depth % 16 === 0 ? -1 : 1;
      objects.push([depth, () => {
        const x = centerAt(depth) + side * (roadHalfWidth + 2 + Math.cos(depth) * .8);
        const crown = 3.3 + Math.sin(depth) * .8;
        box(x, 0, depth, .48, crown, .5, ["#74533a", "#533d30", "#9b7251"]);
        const [sx, sy] = project([x, crown, depth]);
        const size = focal / (depth - cameraZ);
        ctx.fillStyle = side < 0 ? "#2c7449" : "#357c42";
        ctx.beginPath();
        ctx.ellipse(sx, sy, size * 1.7, size * 1.05, 0, 0, 2 * Math.PI);
        ctx.fill();
      }]);
    }
  }
  for (const [depth, offset] of bamboo) {
    if (depth < near + 1 || depth > far) continue;
    objects.push([depth, () => {
      const x = centerAt(depth) + offset;
      for (const [dx, h] of [[-.31, 1.6], [0, 2.15], [.31, 1.8]]) {
        box(x + dx, 0, depth, .25, h, .24, ["#227947", "#155e3c", "#b8ec72"]);
        for (let y = .4; y < h; y += .48) {
          box(x + dx, y, depth, .27, .07, .27, ["#90da59", "#469a48", "#c5ee84"]);
        }
      }
      polygon([[x,1.3,depth],[x+.83,1.75,depth],[x+.58,1.26,depth]], "#4bbb62");
      polygon([[x,1.05,depth],[x-.78,1.5,depth],[x-.53,1.02,depth]], "#70ce64");
    }]);
  }
  if (finish >= near && finish < far) {
    objects.push([finish, () => {
      const x = centerAt(finish);
      for (let col = 0; col < 12; col++) {
        for (let row = 0; row < 2; row++) {
          const l = x - roadHalfWidth + col * .75;
          const n = finish + row * .7;
          polygon([[l,.02,n],[l+.75,.02,n],[l+.75,.02,n+.7],[l,.02,n+.7]],
            (col + row) % 2 ? "#291c4f" : "#fff");
        }
      }
    }]);
  }
  function kart(depth, offset, icon, color, portrait) {
    if (depth < near + 1 || depth > far) return;
    objects.push([depth, () => {
      const x = centerAt(depth) + offset;
      for (const side of [-.54, .54]) {
        box(x + side, .03, depth, .29, .42, 1.18, ["#252038", "#171427", "#4b415d"]);
      }
      box(x, .18, depth, 1.08, .39, 1.58, [color, "#47396a", color]);
      const [sx, sy] = project([x, .55, depth]);
      const size = focal / (depth - cameraZ) * .84;
      if (portrait?.complete && portrait.naturalWidth) {
        ctx.drawImage(portrait, sx - size / 2, sy - size, size, size);
        return;
      }
      ctx.font = `${size}px system-ui`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = "#fff";
      ctx.fillText(icon, sx, sy);
    }]);
  }
  const rivalZ = race?.rivalZ ?? -3;
  kart(rivalZ, 1.5 * Math.cos(rivalZ / 12), "🐰", "#f79a49");
  const racer = racers[character];
  kart(z, race?.x ?? 0, racer.icon, racer.color, character === "groundhog" ? groundhog : null);
  objects.sort(([a], [b]) => b - a);
  for (const [, draw] of objects) draw();
}
