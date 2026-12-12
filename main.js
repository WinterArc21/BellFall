import * as T from "three";
import { world, islands } from "./world";
import { hero, dragon } from "./actors";
import { ambience } from "./sound";
import { coats, ridingSchool } from "./riding";
import { evening } from "./light";
import { land, districts, roads } from "./landscape";
const $ = (s) => document.querySelector(s),
  all = (s) => document.querySelectorAll(s);
const { sin, cos, PI, hypot, min, max } = Math,
  { clamp, damp } = T.MathUtils;
const canvas = $("canvas"),
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(57, 1, 0.08, 1450);
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = clamp(57 / camera.aspect, 57, 80);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(min(devicePixelRatio, 1.6));
  renderer.setSize(innerWidth, innerHeight);
}
resize();
window.addEventListener("resize", resize);
scene.fog = new T.FogExp2(0x96b4ce, 0.00178);
const ambient = new T.HemisphereLight(0xd8e6ff, 0xd0ae94, 1.58);
scene.add(ambient);
const sun = new T.DirectionalLight(0xffdfae, 3.65);
scene.add(sun, sun.target);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -50,
  right: 50,
  top: 50,
  bottom: -50,
  near: 1,
  far: 300,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.032;
sun.shadow.bias = -0.00013;
sun.shadow.radius = 1.6;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const valley = await world(scene),
  player = hero(),
  mount = dragon(),
  rig = new T.Group();
rig.add(player, mount);
rig.rotation.order = "YXZ";
scene.add(rig);
const stable = ridingSchool(scene, rig);
const render = evening(renderer, scene, camera);
const wild = [0x622137, 0x183646, 0x783c33].map((c, i) => {
  const d = dragon(c);
  d.scale.setScalar(i === 0 ? 1.28 : 1.7);
  scene.add(d);
  return d;
});
const motes = new T.BufferGeometry(),
  points = [];
for (let i = 0; i < 330; i++)
  points.push(
    Math.random() * 30 - 15,
    Math.random() * 16 - 8,
    Math.random() * 30 - 15,
  );
motes.setAttribute("position", new T.Float32BufferAttribute(points, 3));
const dust = new T.Points(
  motes,
  new T.PointsMaterial({
    color: 0xffdf85,
    size: 0.035,
    transparent: true,
    opacity: 0.82,
    blending: T.AdditiveBlending,
    depthWrite: false,
  }),
);
scene.add(dust);
const p = new T.Vector3(0, 80, 184.25),
  keys = new Set(),
  dialog = $("dialog"),
  destinations = [
    ["Dawnwatch", 0, 80, 184.25],
    ["Willow Stables", 0, 12, 138],
    ["Sunbell Market", 0, 8, 29],
    ["Crown Citadel", 115, 68, -61],
    ["Sky Garden", -94, 111, -29],
    ["Mirror Lake", 89, 5, 93],
    ["Willow Shallows", 90, land(90, 147), 147],
    ["Crown Falls", 102, 27, 2],
    ...districts.map(([name, x, z]) => {
      const start =
        z +
        (name === "Rivermeet" || name === "Sailhaven"
          ? 0
          : name === "Amberfields" || name === "Orchard Vale"
            ? 58
            : z < -400
              ? 72
              : 32);
      return [name, x, land(x, start), start];
    }),
  ];
let yaw = 0,
  pitch = -0.115,
  distance = 4.65,
  offset = 1.85,
  intro = true,
  flying = false,
  riding = false,
  horseback = false,
  mountCoat,
  boom = 1,
  saddleView = 0,
  zoom = 1,
  pace = 0,
  gait = 1,
  summonedAt = 0,
  lift = 0,
  landing = false,
  fall = 0,
  t = 0,
  noticeUntil = 0,
  joyX = 0,
  joyY = 0,
  audio;
const ticks = Array.from({ length: 72 }, (_, i) => {
  const el = document.createElement("span");
  el.textContent =
    i % 9 ? "" : ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][i / 9];
  $("#ticks").append(el);
  return el;
});
function announce(text) {
  $("#notice").textContent = text;
  noticeUntil = t + 2.3;
}
function mode(air, ride, coat) {
  mountCoat = coat;
  horseback = coat !== undefined;
  pace = 0;
  zoom = 1;
  saddleView = horseback && hypot(p.x, p.z - 138) < 4 ? -PI / 2 : 0;
  stable.select(coat, ride);
  gait = 1;
  for (const node of all('[data-key="KeyE"] i'))
    node.textContent = horseback ? "Dismount" : "Horse";
  flying = air;
  riding = ride;
  landing = false;
  fall = 0;
  mount.visible = ride;
  for (const node of all('[data-key="KeyF"] i'))
    node.textContent = air ? "Land" : "Fly";
  for (const node of all('[data-key="KeyR"] i'))
    node.textContent = ride
      ? "Dismount"
      : node.closest("aside")
        ? "Ride"
        : "Ride dragon";
  $("#vertical").hidden = !air;
  document.body.dataset.mode = horseback
    ? "horse"
    : ride
      ? "dragon"
      : air
        ? "cloak"
        : "walk";
}
mode(false, false);
function travel([name, x, y, z]) {
  const overWater = name === "Mirror Lake" || name === "Crown Falls";
  if (horseback && overWater) {
    x = name === "Mirror Lake" ? 90 : 107;
    z = name === "Mirror Lake" ? 147 : -28;
    y = valley.floor(x, z, 8);
  }
  p.set(x, y, z);
  boom = 1;
  yaw = 0;
  rig.rotation.set(0, 0, 0);
  intro = name === "Dawnwatch" && !horseback;
  pitch = intro ? -0.115 : -0.12;
  mode(overWater && !horseback, false, mountCoat);
  if (name === "Rivermeet" || name === "Sailhaven")
    yaw = rig.rotation.y = -PI / 2;
  if (name === "Silverbough" || name === "Starfall Spires") pitch = 0.18;
  if (name === "Sailhaven") pitch = -0.075;
  if (name === "Anvil Deep") pitch = 0.14;
  if (name === "Mirefen") saddleView = 0.88;
  dialog.close();
  announce(name);
}
function panel(map) {
  if (dialog.open) return dialog.close();
  keys.clear();
  joyX = joyY = 0;
  const a = $("article");
  a.innerHTML = `<h2>${map ? "Fast travel" : "Controls"}</h2>`;
  a.classList.toggle("travel", map);
  if (map)
    for (const d of destinations) {
      const b = document.createElement("button");
      b.textContent = d[0];
      b.dataset.distance = `${Math.round(p.distanceTo(new T.Vector3(...d.slice(1))))} m`;
      b.setAttribute("aria-label", d[0]);
      b.onclick = () => travel(d);
      a.append(b);
    }
  else
    for (const [label, key] of [
      ["Forward / Back", "↑ / ↓ · W / S"],
      ["Turn / Strafe", "← → / A D"],
      ["Look / Zoom", "Drag / Scroll"],
      ["Side view / Orbit", "Hold C / C + drag"],
      ["Fly / Land", "F"],
      ["Horse / Dismount", "E"],
      ["Change gait", "G · Shift to gallop"],
      ["Dragon / Dismount", "R"],
      ["Rise / Dive", "Space / Q · Touch ↑ / ↓"],
      ["Move faster", "Shift"],
      ["Fast travel", "M"],
      ["Hide controls", "H"],
    ])
      a.insertAdjacentHTML(
        "beforeend",
        `<div>${label}<span>${key}</span></div>`,
      );
  dialog.showModal();
}
function chooseHorse() {
  if (horseback) {
    mode(false, false);
    announce("On foot");
    return;
  }
  const fromStable =
    flying || p.y < 0.5 || fall > 4 || hypot(p.x, p.z - 185) < 32;
  keys.clear();
  joyX = joyY = 0;
  const a = $("article");
  a.classList.remove("travel");
  a.innerHTML = `<h2>Choose a horse</h2><p>${fromStable ? "Start at Willow Stables and ride north to Sunbell." : "Your horse will meet you here."}</p>`;
  coats.forEach(([name, color], i) => {
    const b = document.createElement("button");
    b.innerHTML = `${name}<span>${color}</span>`;
    b.onclick = () => {
      if (fromStable) travel(destinations[1]);
      else dialog.close();
      intro = false;
      pitch = -0.13;
      rig.rotation.y = yaw;
      mode(false, false, i);
      announce(`${name} · Trot`);
    };
    a.append(b);
  });
  dialog.showModal();
}
$("#close").onclick = () => dialog.close();
$("#help").onclick = () => panel(false);
$("#map").onclick = () => panel(true);
$("#sound").onclick = () => {
  audio ??= ambience();
  const on = audio.toggle();
  $("#waves").setAttribute(
    "d",
    on ? "M15 9Q18 12 15 15M18 6Q24 12 18 18" : "M16 10L21 15M21 10L16 15",
  );
  $("#sound").ariaLabel = on ? "Mute sound" : "Enable sound";
  announce(on ? "Sound on" : "Sound off");
};
function press(code) {
  if (code === "KeyM" || code === "Slash") return panel(code === "KeyM");
  if (dialog.open) return;
  if (code === "KeyC" && (horseback || riding)) saddleView = -PI / 2;
  if (code === "KeyE") return chooseHorse();
  if (code === "KeyG" && horseback) {
    gait = (gait + 1) % 3;
    announce(["Walk", "Trot", "Gallop"][gait]);
  }
  if (code === "KeyH") $("main").hidden = !$("main").hidden;
  if (code === "KeyR") {
    intro = false;
    if (horseback) p.y += player.position.y;
    mode(true, !riding);
    if (riding) {
      summonedAt = t;
      lift = max(0, valley.floor(p.x, p.z, p.y) + 16 - p.y);
    }
    announce(riding ? "Astra · Dragon flight" : "Wind cloak");
  }
  if (code === "KeyF" || (code === "Space" && !flying)) {
    intro = false;
    mode(!flying, false);
    landing = !flying;
    if (flying) p.y += 2.5;
    announce(flying ? "Wind cloak" : "Descending");
  }
}
const keyCode = (e) =>
  e.code ||
  (/^[a-z]$/i.test(e.key)
    ? "Key" + e.key.toUpperCase()
    : e.key === " "
      ? "Space"
      : e.key === "Shift"
        ? "ShiftLeft"
        : e.key);
window.addEventListener(
  "keydown",
  (e) => {
    const code = keyCode(e);
    if (code === "Space" || code.startsWith("Arrow")) e.preventDefault();
    if (!e.repeat) {
      press(code);
      if (!dialog.open) keys.add(code);
    }
  },
  true,
);
window.addEventListener(
  "keyup",
  (e) => {
    const code = keyCode(e);
    keys.delete(code);
    if (code === "KeyC" && !movingMount) saddleView = 0;
  },
  true,
);
window.onblur = () => {
  keys.clear();
  joyX = joyY = 0;
};
for (const b of all("[data-key]")) b.onclick = () => press(b.dataset.key);
for (const b of all("[data-hold]")) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    keys.add(b.dataset.hold);
    if (!flying && b.dataset.hold === "Space") press("Space");
  };
  b.onlostpointercapture = () => keys.delete(b.dataset.hold);
}
const stick = $("#stick");
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId);
  stick.onpointermove(e);
};
stick.onpointermove = (e) => {
  if (!stick.hasPointerCapture(e.pointerId)) return;
  const rect = stick.getBoundingClientRect(),
    x = e.clientX - rect.left - 58,
    y = e.clientY - rect.top - 58,
    r = max(38, hypot(x, y));
  joyX = x / r;
  joyY = -y / r;
  stick.firstChild.style.transform = `translate(${joyX * 38}px,${-joyY * 38}px)`;
};
stick.onlostpointercapture = () => {
  joyX = joyY = 0;
  stick.firstChild.style.transform = "";
};
let lastX, lastY;
canvas.onwheel = (e) => {
  e.preventDefault();
  zoom = clamp(zoom * Math.exp(e.deltaY * 0.001), 0.48, 1.65);
};
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  lastX = e.clientX;
  lastY = e.clientY;
};
canvas.onpointermove = (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) return;
  const turn = (lastX - e.clientX) * 0.005;
  if ((horseback || riding) && (!movingMount || keys.has("KeyC")))
    saddleView =
      T.MathUtils.euclideanModulo(saddleView + turn + PI, 2 * PI) - PI;
  else yaw += turn;
  pitch = clamp(pitch - (e.clientY - lastY) * 0.004, -1.28, 1.12);
  lastX = e.clientX;
  lastY = e.clientY;
  intro = false;
};
const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
let movingMount = false;
function step(dt) {
  const turn = axis("ArrowLeft", "ArrowRight");
  yaw += turn * dt * 1.8;
  const x = axis("KeyD", "KeyA") + joyX,
    z =
      Number(keys.has("KeyW") || keys.has("ArrowUp")) -
      Number(keys.has("KeyS") || keys.has("ArrowDown")) +
      joyY,
    up = axis("Space", "KeyQ"),
    boost = keys.has("ShiftLeft") || keys.has("ShiftRight"),
    moving = hypot(x, z) > 0.05,
    backing = horseback && z < -0.05;
  const target = backing ? 1.6 : boost ? 16 : [2, 5, 16][gait];
  pace =
    horseback && moving
      ? backing
        ? target
        : pace + clamp(target - pace, -dt * 21, dt * 15)
      : 0;
  const speed = horseback
      ? pace
      : (riding ? 39 : flying ? 22 : 5.6) * (boost ? 2 : 1),
    delta = (dt * speed) / max(1, hypot(x, z));
  if (moving || turn) intro = false;
  const approach = T.MathUtils.smoothstep(t - summonedAt, 0, 1.05);
  if (riding && t - summonedAt < 1.05 + dt) {
    const previous = T.MathUtils.smoothstep(t - summonedAt - dt, 0, 1.05);
    p.y += lift * (approach - previous);
    pitch = damp(pitch, min(pitch, -0.24), 5, dt);
  }
  if (flying) p.y += dt * speed * (up ? up * 0.76 : z * sin(pitch));
  else {
    fall = min(38, fall + dt * 30);
    p.y -= fall * dt;
  }
  const forward = z * (flying && !up ? cos(pitch) : 1);
  let nx = clamp(
      p.x + (x * cos(yaw) - forward * sin(yaw)) * delta,
      -2048,
      2048,
    ),
    nz = clamp(p.z + (-forward * cos(yaw) - x * sin(yaw)) * delta, -2048, 2048);
  const limit = p.y + (flying ? 1 : 0.55);
  const oldX = p.x,
    oldZ = p.z;
  const hit = (u, v) =>
    !flying && valley.trunkHit(p, u, v, horseback ? 1.12 : 0.32);
  const trunk = hit(nx, nz);
  if (trunk) {
    const a = oldX - trunk.x,
      b = oldZ - trunk.z;
    const side = a * (nz - oldZ) - b * (nx - oldX) < 0 ? -1 : 1;
    const scale = (side * hypot(nx - oldX, nz - oldZ)) / hypot(a, b);
    nx = oldX - b * scale;
    nz = oldZ + a * scale;
  }
  const canEnter = (u, v) => {
    if (max(Math.abs(u), Math.abs(v)) > 2048 || hit(u, v)) return false;
    const h = valley.floor(u, v, p.y, horseback ? 1.38 : 0.26);
    return (
      h <= limit &&
      (!horseback || (h > p.y - 0.84 && (h > 0 || land(u, v) >= -0.45)))
    );
  };
  // Keep the leading hooves on the deck. A drop is not a wall to steer along.
  const stride = hypot(nx - oldX, nz - oldZ);
  if (
    horseback &&
    stride &&
    p.y > land(oldX, oldZ) + 0.25 &&
    valley.floor(
      nx + (1.26 * (nx - oldX)) / stride,
      nz + (1.26 * (nz - oldZ)) / stride,
      p.y,
      0,
    ) <
      p.y - 0.84
  ) {
    pace = 0;
  } else if (canEnter(nx, nz)) p.set(nx, p.y, nz);
  else if (horseback && moving) {
    // Keep forward momentum along the wall, including a direct approach.
    const sx = Math.sign(nx - oldX) || 1,
      sz = Math.sign(nz - oldZ) || -1;
    const along = [
      [sx, 0],
      [0, sz],
    ];
    if (Math.abs(nz - oldZ) > Math.abs(nx - oldX)) along.reverse();
    along.push(along[1].map((n) => -n));
    for (const [a, b] of along) {
      const u = oldX + a * delta,
        v = oldZ + b * delta;
      if (!canEnter(u, v)) continue;
      p.set(u, p.y, v);
      if (!backing && !x) {
        const steer = Math.atan2(-a, -b) - yaw;
        if (!keys.has("KeyC")) saddleView -= Math.atan2(sin(steer), cos(steer));
        yaw += steer;
      }
      break;
    }
  } else {
    if (canEnter(nx, p.z)) p.x = nx;
    if (canEnter(p.x, nz)) p.z = nz;
  }
  const horseSpeed =
    horseback && dt > 0 ? min(16, hypot(p.x - oldX, p.z - oldZ) / dt) : 0;
  if (horseback) {
    const label =
      backing && horseSpeed > 0.1
        ? "Back"
        : horseSpeed > 7.6
          ? "Gallop"
          : horseSpeed > 3.4
            ? "Trot"
            : horseSpeed > 0.1
              ? "Walk"
              : ["Walk", "Trot", "Gallop"][gait];
    for (const el of all('[data-key="KeyG"] i'))
      if (el.textContent !== label) el.textContent = label;
  }
  const floor = valley.floor(p.x, p.z, p.y);
  if (!flying && !landing && fall > 10 && p.y > floor + 8 && moving) {
    mode(true, false);
    announce("Wind cloak");
  }
  const clearance = riding ? 3 * approach : 0;
  if (horseback || p.y <= floor + clearance) {
    p.y = floor + clearance;
    fall = 0;
    landing = false;
    if (flying && !riding && (up < 0 || moving)) mode(false, false);
  }
  p.y = min(265, p.y);
  const heading =
    horseback && !moving && !turn
      ? rig.rotation.y
      : yaw + (moving && !flying ? Math.atan2(-x, backing ? -z : z) : 0);
  rig.rotation.y +=
    Math.atan2(sin(heading - rig.rotation.y), cos(heading - rig.rotation.y)) *
    (1 - Math.exp(-dt * 11));
  const bank = flying ? (turn - x) * 0.24 : turn * horseSpeed * 0.012;
  rig.rotation.z = damp(rig.rotation.z, bank, 6, dt);
  let incline = 0;
  if (horseback) {
    const dx = sin(rig.rotation.y) * 0.65,
      dz = cos(rig.rotation.y) * 0.65;
    const slope =
      valley.floor(p.x - dx, p.z - dz, p.y) -
      valley.floor(p.x + dx, p.z + dz, p.y);
    if (Math.abs(slope) < 0.8) incline = Math.atan(slope / 1.3);
  }
  rig.rotation.x = damp(
    rig.rotation.x,
    flying ? (up ? up * 0.27 : forward * pitch * 0.48) : incline,
    6,
    dt,
  );
  rig.position.copy(p);
  if (flying) rig.position.y += 0.18 * sin(t * 3);
  mount.position.set(0, -7 * (1 - approach), -12 * (1 - approach));
  player.position.y = stable.update(
    t,
    backing ? -horseSpeed : horseSpeed,
    camera,
  );
  player.userData.animate(
    t,
    moving,
    flying,
    horseback || (riding && approach > 0.96),
    horseback ? horseSpeed / 16 : undefined,
    stable.recovery,
  );
  mount.userData.animate(t, moving, true, true);
  const rideDistance = max(15, 9.5 / camera.aspect);
  distance = damp(
    distance,
    zoom *
      (horseback
        ? 5.7 + horseSpeed * 0.052
        : riding
          ? rideDistance
          : flying
            ? 6.6
            : 4.65),
    5,
    dt,
  );
  offset = damp(offset, intro ? min(1.85, camera.aspect * 1.11) : 0, 5, dt);
  const height = horseback ? 1.94 : intro ? 1.86 : riding ? 1.7 : 1.32;
  movingMount = Boolean(moving || turn);
  if (movingMount && !keys.has("KeyC"))
    saddleView = damp(saddleView, 0, 3.8, dt);
  const view = yaw + saddleView;
  const dx = sin(view) * cos(pitch) * distance + cos(view) * offset,
    dz = cos(view) * cos(pitch) * distance - sin(view) * offset;
  let fraction = valley.peopleClearance(
    p,
    height,
    dx,
    -sin(pitch) * distance,
    dz,
  );
  const samples = Math.ceil(distance / 0.17);
  for (let i = 1; i <= samples * fraction; i++) {
    const f = i / samples,
      y = p.y + height - sin(pitch) * distance * f;
    if (max(0, valley.floor(p.x + dx * f, p.z + dz * f, y, 0.52)) > y - 0.24) {
      fraction = max(0, (i - 1) / samples);
      break;
    }
  }
  boom = min(fraction, damp(boom, 1, 4, dt));
  fraction = boom;
  const liftView = horseback
    ? 4.1 * (1 - T.MathUtils.smoothstep(distance * fraction, 0, 4.6))
    : 0;
  camera.position.set(
    p.x + dx * fraction,
    p.y + height - sin(pitch) * distance * fraction + liftView,
    p.z + dz * fraction,
  );
  camera.rotation.set(
    liftView
      ? Math.atan2(
          sin(pitch) * distance * fraction - liftView,
          cos(pitch) * distance * fraction,
        )
      : pitch,
    view,
    0,
    "YXZ",
  );
  sun.position.set(p.x - 62, p.y + 65, p.z - 92);
  sun.target.position.copy(p);
  dust.visible = p.dusk > 0.5;
  dust.position.copy(p);
  dust.rotation.y = t * 0.08;
  const town = hypot(p.x, p.z) < 48 && p.y < 26;
  const district = districts.find(([, x, z, r]) => hypot(p.x - x, p.z - z) < r);
  const place = district
    ? district[0]
    : p.z < -355
      ? "Frostspire Range"
      : roads(p.x, p.z) < 12 && Math.abs(p.x) > 20
        ? "Kingsroad"
        : hypot(p.x - 90, p.z - 131) < 25 && p.y < 12
          ? "Willow Shallows"
          : Math.abs(p.x - 104) < 57 && p.z < 8 && p.z > -61 && p.y < 67
            ? "Crown Falls"
            : Math.abs(p.x) < 23 && p.z > 115 && p.z < 150 && p.y < 30
              ? "Willow Stables"
              : Math.abs(p.x) < 12 && p.z >= 48 && p.z <= 115 && p.y < 28
                ? "Lakeside Trail"
                : town
                  ? "Sunbell Market"
                  : hypot(p.x - 115, p.z + 110) < 74
                    ? "Crown Citadel"
                    : islands.some(
                          ([x, y, z, r]) =>
                            hypot(x - p.x, z - p.z) < r + 6 && p.y > y - 20,
                        )
                      ? "Sky Garden"
                      : hypot(p.x, p.z - 185) < 30
                        ? "Dawnwatch"
                        : hypot(p.x - 90, p.z - 65) < 74
                          ? "Mirror Lake"
                          : "Skyborne Vale";
  if ($("#place").textContent !== place) $("#place").textContent = place;
  audio?.update(t, town, flying, horseSpeed, p);
  $("#notice").style.opacity = t < noticeUntil ? 1 : 0;
  ticks.forEach((el, i) => {
    el.style.left = `${50 + T.MathUtils.euclideanModulo(i * 5 + (view * 180) / PI + 180, 360) - 180}%`;
  });
}
const params = new URLSearchParams(location.search);
const start = destinations.find(
  ([name]) => name.toLowerCase() === params.get("at")?.toLowerCase(),
);
if (start) {
  if (params.get("mount") === "1") mode(false, false, 0);
  travel(start);
}
let last = performance.now();
function frame(now) {
  const dt = min(0.075, (now - last) / 1000);
  last = now;
  if (!dialog.open) {
    t += dt;
    step(dt);
  }
  wild.forEach((d, i) => {
    const a = t * (0.14 + i * 0.026) + i * 2 - 0.32,
      r = [78, 54, 77][i];
    d.position.set(
      [0, 100, -125][i] + r * sin(a),
      [85, 117, 76][i] + 7 * sin(a * 2),
      [55, -82, -24][i] + r * cos(a),
    );
    d.rotation.set(0.15 * cos(a * 2), a - PI / 2, -0.24, "YXZ");
    d.userData.animate(t + i, true, true, false);
  });
  p.dusk = 1 - T.MathUtils.smoothstep(hypot(p.x + 1600, p.z - 510), 85, 240);
  const mist =
    1 - T.MathUtils.smoothstep(hypot(p.x + 480, p.z - 1600), 105, 275);
  sun.intensity = 3.65 - 3.48 * p.dusk - 1.8 * mist;
  ambient.intensity = 1.58 - 0.71 * p.dusk;
  scene.fog.density = 0.00198 + 0.017 * p.dusk + 0.012 * mist;
  scene.fog.color
    .set(0x96b4ce)
    .lerp(new T.Color(0x392c64), p.dusk)
    .lerp(new T.Color(0x749991), mist);
  valley.update(t, camera, p);
  render();
  $("#loading")?.remove();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
