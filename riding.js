import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { horse } from "./horse";
import { hero } from "./actors";
import { land, trailX } from "./landscape.js";

export const coats = [
  ["Rowan", "Bay"],
  ["Pearl", "Dapple grey"],
  ["Onyx", "Black"],
];

function cart() {
  const group = new T.Group(),
    parts = [];
  function piece(g, x, y, z, color, rotation = 0) {
    const geo = g.toNonIndexed();
    geo.rotateX(rotation);
    geo.translate(x, y, z);
    const rgb = new T.Color(color),
      colors = [];
    for (let i = 0; i < geo.attributes.position.count; i++)
      colors.push(rgb.r, rgb.g, rgb.b);
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    parts.push(geo);
  }
  const plank = (x, y, z, w, h, d, c) =>
    piece(new T.BoxGeometry(w, h, d), x, y, z, c);
  const wood = 0x855132;
  plank(0, 0.72, 2.94, 1.46, 0.16, 2.24, wood);
  for (const s of [-1, 1]) {
    plank(s * 0.51, 0.85, 1.25, 0.08, 0.09, 2.86, wood);
    for (let i = 0; i < 4; i++) {
      plank(
        s * 0.7,
        0.87 + i * 0.16,
        2.94,
        0.08,
        0.14,
        2.24,
        wood + i * 0x090400,
      );
      plank(0, 0.87 + i * 0.16, 2.94 + s * 1.09, 1.41, 0.14, 0.08, wood);
    }
    for (const z of [2, 3.9])
      plank(s * 0.755, 1.08, z, 0.08, 0.78, 0.1, 0x3c2920);
    for (let i = 0; i < 4; i++)
      piece(
        new T.SphereGeometry(0.39, 12, 8),
        s * 0.32,
        1.29,
        2.14 + i * 0.54,
        i % 2 ? 0xb98035 : 0xc8a369,
      );
  }
  const mat = new T.MeshStandardMaterial({ vertexColors: true });
  function batch() {
    const m = new T.Mesh(mergeGeometries(parts), mat);
    m.castShadow = true;
    group.add(m);
    parts.length = 0;
    return m;
  }
  batch();
  piece(new T.TorusGeometry(0.55, 0.06, 6, 28), 0, 0, 0, 0x30262a);
  for (let j = 0; j < 6; j++) {
    const g = new T.BoxGeometry(1.08, 0.052, 0.07);
    g.rotateZ((j * Math.PI) / 6);
    piece(g, 0, 0, 0, wood);
  }
  const wheel = batch(),
    wheels = [wheel, wheel.clone(), wheel.clone(), wheel.clone()];
  wheels.forEach((w, i) => {
    w.position.set(i % 2 ? 0.86 : -0.86, 0.6, i < 2 ? 2.26 : 3.65);
    w.rotation.y = Math.PI / 2;
    group.add(w);
  });
  group.userData.roll = (t) => wheels.forEach((w) => (w.rotation.z = -t * 4));
  return group;
}

function hoofDust(scene) {
  const pixels = new Uint8Array(32 * 32 * 4);
  for (let i = 0; i < 1024; i++) {
    const r = Math.hypot((i % 32) - 15.5, Math.floor(i / 32) - 15.5) / 16;
    pixels.set([255, 255, 255, 255 * Math.max(0, 1 - r) ** 2], i * 4);
  }
  const map = new T.DataTexture(pixels, 32, 32);
  map.needsUpdate = true;
  map.magFilter = T.LinearFilter;
  const puffs = Array.from({ length: 12 }, () => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({ map, color: 0xffd4a0, depthWrite: false }),
    );
    sprite.visible = false;
    scene.add(sprite);
    return sprite;
  });
  let index = 0;
  function emit(t, rig, x, z) {
    if (
      rig.position.y > 0.15 &&
      Math.hypot(rig.position.x, rig.position.z) > 45
    ) {
      const puff = puffs[index++ % puffs.length];
      puff.visible = true;
      puff.userData.born = t;
      puff.position
        .set(x, 0.11, z)
        .applyQuaternion(rig.quaternion)
        .add(rig.position);
      puff.userData.base = puff.position.y;
    }
  }
  function update(t) {
    for (const puff of puffs)
      if (puff.visible) {
        const age = (t - puff.userData.born) / 0.21;
        puff.visible = age < 1;
        puff.material.opacity = 0.23 * (1 - age);
        puff.scale.setScalar(0.17 + age * 0.32);
        puff.position.y = puff.userData.base + age * 0.08;
      }
  }
  return { emit, update };
}

export function ridingSchool(scene, rig) {
  const dust = hoofDust(scene);
  const horses = coats.map((_, i) => {
    const h = horse(i);
    scene.add(h);
    return h;
  });
  const pens = [
    [8, 130, 1.12],
    [11, 134, -0.91],
    [9, 138, 1.6],
  ];
  const travelers = [horse(2), horse(0), horse(1)],
    riders = [hero(), hero()],
    wagon = cart();
  for (const [x, z] of [
    [-486, 115],
    [486, 57],
    [1594, 528],
  ]) {
    const parked = wagon.clone();
    parked.position.set(x, land(x, z), z);
    scene.add(parked);
  }
  travelers.forEach((h, i) => {
    h.add(riders[i] ?? wagon);
    scene.add(h);
  });
  let active = null,
    waiting = null;
  function select(index, takingFlight) {
    waiting = takingFlight ? active : null;
    if (active) scene.attach(active);
    active = horses[index] ?? null;
    if (active) {
      rig.add(active);
      active.position.set(0, 0, 0);
      active.rotation.set(0, 0, 0);
    }
  }
  function update(t, speed, camera) {
    horses.forEach((h, i) => {
      if (h === active) return;
      if (h === waiting) {
        h.userData.animate(t, 0, false);
        return;
      }
      const [x, z, a] = pens[i];
      h.position.set(x, 12, z);
      h.rotation.set(0, a, 0);
      h.visible = h.position.distanceTo(camera.position) < 190;
      if (h.visible) h.userData.animate(t, 0, Math.sin(t * 0.6 + i * 2) > 0.05);
    });
    // Keep the middle of the road clear for the player. The wagon heads south on the east verge.
    travelers.forEach((h, i) => {
      const a = t * (i === 2 ? 0.051 : 0.093) + i * 2.25,
        z = 80 + 40 * Math.cos(a),
        x = trailX(z) + 2.35 * Math.tanh(5 * Math.sin(a));
      h.position.set(x, land(x, z), z);
      h.visible = h.position.distanceTo(camera.position) < 225;
      if (!h.visible) return;
      const next = z - 40 * Math.sin(a) * 0.01,
        dx = trailX(next) + 2.35 * Math.tanh(5 * Math.sin(a + 0.01)) - x;
      h.rotation.order = "YXZ";
      h.rotation.y = Math.atan2(-dx, z - next);
      h.rotation.x = Math.atan2(
        land(x + dx, next) - h.position.y,
        Math.hypot(dx, z - next),
      );
      const v = Math.max(0.8, Math.abs(Math.sin(a)) * (i === 2 ? 2 : 3.8)),
        seat = h.userData.animate(t + i, v, false);
      if (i === 2) wagon.userData.roll(t);
      else {
        riders[i].position.y = seat;
        riders[i].userData.animate(t, true, false, true, v / 12);
      }
    });
    if (active) active.visible = true;
    const seat = active?.userData.animate(t, speed, false, (x, z) =>
      dust.emit(t, rig, x, z),
    );
    dust.update(t);
    return seat ?? 0;
  }
  return {
    select,
    update,
    get recovery() {
      return active?.userData.recovery ?? 0;
    },
  };
}
