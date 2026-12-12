import * as T from "three";
import { cuts, expressions, faces } from "./portrait.js";
import { land } from "./landscape.js";

// Tileable pigment maps, generated once without consuming the layout RNG.
function textured(sample) {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const grain = Math.sin(i * 34.792) * 2736.5;
    const value = sample(
      (i % size) / size,
      Math.floor(i / size) / size,
      grain - Math.floor(grain),
    );
    data.fill(T.MathUtils.clamp(value, 0, 255), i * 4, i * 4 + 3);
    data[i * 4 + 3] = 255;
  }
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return new T.MeshLambertMaterial({ map, side: T.DoubleSide });
}

// Shared indexed surfaces for draped fabric and shaped clothing.
function surface(w, h, sample, repeat = 1) {
  const g = new T.PlaneGeometry(1, 1, w, h);
  const { position, uv } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      v = 1 - uv.getY(i);
    position.setXYZ(i, ...sample(u, v));
    uv.setXY(i, u, v * repeat);
  }
  g.computeVertexNormals();
  return g;
}

export function market(block) {
  const group = new T.Group();
  group.name = "The Clothiers’ Mile";
  const pi = Math.PI,
    tau = 2 * pi;
  let seed = 12347;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const wood = 0x884528,
    oak = 0xb96b39,
    dark = 0x512d24,
    iron = 0x342d31;
  const brass = 0xf4af44,
    cream = 0xffe3ae,
    rope = 0xb78a58;
  const dyes = [0xbf2538, 0x13867d, 0xeb8721, 0x3c62af, 0x9b3561, 0x578042];
  const solid = new T.MeshLambertMaterial({ side: T.DoubleSide });
  const { sin, cos } = Math;
  const timber = textured((u, v, grain) => {
    const knots = sin(tau * v + 2 * cos(tau * u));
    const vein = tau * 12 * u + 1.8 * knots + sin(tau * (3 * u + v));
    return 212 + 22 * sin(vein) - 48 * cos(vein * 2) ** 12 + grain * 37;
  });
  const linen = textured(
    (u, v, grain) =>
      213 +
      33 * grain +
      12 * sin(tau * 32 * v) +
      10 * sin(tau * 32 * u) -
      42 * cos(pi * u) ** 26,
  );
  const paving = textured((u, v, grain) => {
    const seam = sin(tau * (u + v)) + 0.28 * sin(tau * (4 * u - 3 * v));
    return (
      194 +
      53 * grain +
      16 * sin(tau * (2 * u - v) + seam) +
      14 * sin(12 * seam) -
      (grain < 0.05 ? 57 : 0)
    );
  });
  // Use the same continuous mineral pattern across adjacent pavers.
  paving.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `
      #include <uv_vertex>
      vMapUv = (instanceMatrix * vec4(position, 1.0)).xz * 0.66;
    `,
    );
  };
  const lit = new T.MeshBasicMaterial();
  const cube = new T.BoxGeometry();
  const round = new T.SphereGeometry(0.5, 8, 5);
  const small = new T.SphereGeometry(0.5, 5, 4);
  const gem = new T.OctahedronGeometry(0.5);
  const tube = new T.CylinderGeometry(0.5, 0.5, 1, 9, 1, false);
  const flare = new T.CylinderGeometry(0.34, 0.5, 1, 10);
  const cone = new T.ConeGeometry(0.5, 1, 8);
  const ring = new T.TorusGeometry(0.46, 0.04, 3, 12).rotateX(pi / 2);
  const quad = new T.PlaneGeometry().rotateX(-pi / 2);
  const pixels = new Uint8Array(32 * 32 * 4).fill(255);
  for (let i = 0; i < 1024; i++) {
    const r = Math.hypot((i % 32) - 15.5, (i >> 5) - 15.5) / 16;
    pixels[4 * i + 3] = 255 * Math.max(0, 1 - r) ** 1.6;
  }
  const fade = new T.DataTexture(pixels, 32, 32);
  fade.magFilter = T.LinearFilter;
  fade.needsUpdate = true;
  const shade = new T.MeshBasicMaterial({
    map: fade,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const halo = new T.SpriteMaterial({
    map: fade,
    color: 0xff9c29,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });

  // Bake fixed parts immediately; moving parts share batches and follow lightweight joints.
  const batches = new Map(),
    roots = [],
    motions = [];
  const part = new T.Object3D();
  let frame = new T.Object3D();
  function joint(parent, x, y, z, yaw = 0) {
    const node = new T.Object3D();
    node.position.set(x, y, z);
    node.rotation.y = yaw;
    parent?.add(node);
    node.updateWorldMatrix(true, false);
    return node;
  }
  function put(
    shape,
    color,
    x,
    y,
    z,
    w,
    h,
    d,
    rx = 0,
    ry = 0,
    rz = 0,
    mat = solid,
  ) {
    const moving = frame.userData.moving;
    const key = `${shape.id}/${mat.id}/${!!moving}`;
    if (!batches.has(key)) batches.set(key, { shape, mat, items: [] });
    part.position.set(x, y, z);
    part.rotation.set(rx, ry, rz, "YXZ");
    part.scale.set(w, h, d);
    part.updateMatrix();
    const matrix = part.matrix.clone();
    if (!moving) matrix.premultiply(frame.matrixWorld);
    batches.get(key).items.push({ matrix, color, node: moving && frame });
  }
  const box = (color, x, y, z, w, h, d, rx, ry, rz) => {
    const plank =
      !frame.userData.moving && [wood, oak, dark, 0x9c532d].includes(color);
    if (plank && w > h && !rx && !ry && !rz)
      put(cube, color, x, y, z, h, w, d, 0, 0, pi / 2, timber);
    else put(cube, color, x, y, z, w, h, d, rx, ry, rz, plank ? timber : solid);
  };
  const ball = (color, x, y, z, w, h, d, ...rot) =>
    put(
      Math.max(w, h, d) < 0.2 ? small : round,
      color,
      x,
      y,
      z,
      w,
      h,
      d,
      ...rot,
    );
  const shadow = (x, z, w, d) =>
    put(quad, 0x281514, x, 0.048, z, w, 1, d, 0, 0, 0, shade);
  function turned(profile, segments = 12) {
    return new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      segments,
    );
  }

  // Staggered paving with chamfered edges and two lighter gutters.
  const stone = new T.BufferGeometry();
  const patina = [],
    corners = [],
    indices = [0, 2, 4, 0, 4, 6];
  for (let i = 0; i < 8; i += 2) {
    const x = i < 4 ? -1 : 1,
      z = i === 0 || i === 6 ? -1 : 1;
    corners.push(x * 0.457, 0.5, z * 0.43, x * 0.5, -0.5, z * 0.5);
    patina.push(1.12, 1.12, 1.12, 0.62, 0.62, 0.62);
    const next = (i + 2) % 8;
    indices.push(i, i + 1, next, next, i + 1, next + 1);
  }
  stone.setIndex(indices);
  stone.setAttribute("position", new T.Float32BufferAttribute(corners, 3));
  stone.computeVertexNormals();
  stone.setAttribute("color", new T.Float32BufferAttribute(patina, 3));
  paving.vertexColors = true;
  box(0x675450, 0, -0.049, 0, 24, 0.1, 60);
  const stones = [0x96837a, 0xa19083, 0xb29986, 0x897976, 0x998980, 0xa58b79];
  for (let j = 0; j < 150; j++) {
    for (let i = 0; i < 36; i++) {
      const x = (i - 17.5 + ((j % 2) - 0.5) * 0.5) * 0.657,
        z = j * 0.4 - 29.8;
      const color =
        Math.abs(Math.abs(x) - 3.6) < 0.24 ? 0xc4aa91 : pick(stones);
      put(
        stone,
        color,
        x,
        0.012 + 0.005 * rand(),
        z,
        0.646,
        0.05,
        0.37 + 0.013 * rand(),
        0,
        0.05 * (rand() - 0.5),
        0,
        paving,
      );
    }
  }

  const roof = surface(
    4,
    8,
    (u, v) => [
      u - 0.5,
      3.65 - v - 0.28 * sin(pi * v) - 0.036 * sin(pi * u) * sin(pi * v),
      3.6 * v - 1.8,
    ],
    7,
  );
  const valance = (u, v) => [
    u - 0.5,
    2.65 - v * (0.14 + 0.19 * sin(pi * u)),
    0.024 * v * sin(3 * pi * u),
  ];
  const hem = surface(10, 2, valance);
  const piping = surface(10, 1, (u, v) => valance(u, 0.88 + 0.055 * v));
  function lantern(x, y, z) {
    box(iron, x, y + 0.32, z, 0.027, 0.36, 0.027);
    put(cone, iron, x, y + 0.21, z, 0.4, 0.18, 0.4);
    put(tube, 0xffda69, x, y, z, 0.25, 0.31, 0.25, 0, 0, 0, lit);
    for (let i = 0; i < 5; i++) {
      box(
        dark,
        x + 0.132 * Math.cos((tau * i) / 5),
        y,
        z + 0.132 * Math.sin((tau * i) / 5),
        0.02,
        0.33,
        0.02,
      );
    }
    for (const s of [-1, 1])
      put(tube, brass, x, y + s * 0.16, z, 0.31, 0.045, 0.31);
    put(gem, brass, x, y - 0.24, z, 0.12, 0.17, 0.12);
    const glow = new T.Sprite(halo);
    glow.position.set(x, y, z).applyMatrix4(frame.matrixWorld);
    glow.scale.setScalar(1.55);
    group.add(glow);
  }
  const cask = turned(
    [
      [0, -0.5],
      [0.46, -0.5],
      [0.52, 0],
      [0.46, 0.5],
      [0, 0.5],
    ],
    16,
  );
  const jar = turned(
    [
      [0.27, -0.5],
      [0.46, -0.25],
      [0.5, 0.04],
      [0.44, 0.26],
      [0.29, 0.37],
      [0.325, 0.44],
    ],
    9,
  );
  function barrel(x, z) {
    shadow(x, z, 1.65, 1.5);
    put(cask, oak, x, 0.48, z, 0.73, 0.9, 0.73, 0, 0, 0, timber);
    for (const y of [0.15, 0.31, 0.68, 0.84]) {
      const diameter = 0.796 - 0.19 * Math.abs(y - 0.48);
      put(ring, iron, x, y, z, diameter, 0.68, diameter);
    }
    put(ring, dark, x, 0.94, z, 0.71, 0.75, 0.71);
    for (let i = -2; i <= 2; i++)
      box(
        wood,
        x + i * 0.11,
        0.932,
        z,
        0.009,
        0.01,
        0.61 - 0.065 * Math.abs(i),
      );
  }
  function wares(index, x) {
    const kind = index % 6;
    box(dark, x, 1, 1.13, 0.96, 0.08, 0.78);
    for (const s of [-1, 1]) {
      box(oak, x + s * 0.46, 1.09, 1.13, 0.04, 0.21, 0.8);
      box(wood, x, 1.07, 1.13 + s * 0.38, 0.95, 0.17, 0.04);
    }
    const colors = [
      [0xe63924, 0xc41428],
      [0x98c332, 0x69a633],
      [0xff9721, 0xffc332],
    ];
    if (kind < 3) {
      for (let i = 0; i < 26; i++) {
        const top = i >= 20;
        const a = x + ((i % 5) - 2) * 0.165 + rand() * 0.03;
        const b = top ? 1.23 : 1.115,
          c = top ? 1.12 + rand() * 0.16 : 0.87 + Math.floor(i / 5) * 0.165;
        const size = 0.18 + 0.012 * sin(i * 13.9 + index);
        ball(
          pick(colors[kind]),
          a,
          b,
          c,
          size,
          kind === 1 ? 0.198 : 0.17,
          size,
          0,
          i,
        );
        if (i % 3 === 0)
          put(
            gem,
            0x437928,
            a + 0.025,
            b + 0.09,
            c,
            0.12,
            0.04,
            0.06,
            0,
            0,
            0.42,
          );
      }
    } else if (kind === 3) {
      for (let i = 0; i < 4; i++) {
        const a = x + (i - 1.5) * 0.21;
        ball(0xdf862d, a, 1.21, 1.13, 0.24, 0.26, 0.69, -0.33);
        for (const j of [-1, 0, 1])
          box(
            cream,
            a,
            1.33 + j * 0.05,
            1.09 + j * 0.14,
            0.14,
            0.02,
            0.035,
            -0.33,
            0.4,
          );
      }
    } else if (kind === 4) {
      for (let i = 0; i < 8; i++) {
        const a = x + ((i % 4) - 1.5) * 0.21,
          c = i < 4 ? 0.97 : 1.28,
          color = pick([0x205850, 0x712039, 0x294076]);
        put(flare, color, a, 1.25, c, 0.19, 0.31, 0.19);
        put(tube, color, a, 1.45, c, 0.08, 0.16, 0.08);
        put(tube, brass, a, 1.53, c, 0.1, 0.055, 0.1);
        box(cream, a, 1.24, c + 0.081, 0.096, 0.103, 0.015);
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const a = x + ((i % 3) - 1) * 0.28,
          c = i < 3 ? 0.97 : 1.28;
        ball(0x689534, a, 1.2, c, 0.34, 0.32, 0.34);
        for (const s of [-1, 1])
          ball(
            0x99be44,
            a + s * 0.09,
            1.25,
            c + 0.06,
            0.13,
            0.25,
            0.2,
            0,
            0,
            -s * 0.42,
          );
      }
    }
  }
  const vendors = [];
  for (const side of [-1, 1])
    for (let n = 0; n < 8; n++) {
      const x = side * (7.1 + rand() * 0.85),
        z = -25.2 + n * 7.15 + rand() * 0.6;
      const yaw = (-side * pi) / 2,
        dye = dyes[(n * 5 + side + 2) % 6];
      frame = joint(null, x, 0, z, yaw);
      block(x, z, 3.55, 4.7, 3.7);
      shadow(0, 0, 7.6, 6.5);
      for (const s of [-1, 1]) {
        for (const f of [-1, 1]) {
          const h = f === 1 ? 2.79 : 3.79;
          box(wood, s * 2.16, h / 2, f * 1.52, 0.14, h, 0.14);
          for (const y of [0.25, h - 0.34, h - 0.25])
            box(rope, s * 2.16, y, f * 1.52, 0.165, 0.06, 0.165);
          box(
            oak,
            s * 1.89,
            h - 0.61,
            f * 1.52,
            0.105,
            0.86,
            0.105,
            0,
            0,
            s * 0.78,
          );
        }
        box(wood, 0, 3.04 - s * 0.5, s * 1.52, 4.82, 0.145, 0.14);
        box(wood, s * 2.16, 2.9, 0, 0.13, 0.12, 3.24, 0.27);
      }
      for (let i = 0; i < 11; i++) {
        const a = (i - 5) * 0.455,
          color = i % 2 ? cream : dye;
        put(roof, color, a, 0, 0, 0.455, 1, 1, 0, 0, 0, linen);
        put(hem, color, a, 0, 1.8, 0.455, 1, 1, 0, 0, 0, linen);
        put(piping, i % 2 ? dye : cream, a, 0, 1.805, 0.455, 1, 1);
        if (!(i % 2)) put(gem, brass, a, 2.3, 1.8, 0.075, 0.115, 0.075);
      }
      box(dark, 0, 0.47, 1.13, 4.28, 0.86, 0.74);
      for (let i = -8; i <= 8; i++)
        box(
          pick([wood, oak, 0x9c532d]),
          i * 0.245,
          0.48,
          1.52,
          0.231,
          0.84,
          0.065,
        );
      for (const y of [0.16, 0.82]) {
        box(dark, 0, y, 1.56, 4.26, 0.09, 0.06);
        for (const i of [-8, -5, -3, 3, 5, 8])
          put(gem, brass, i * 0.245, y, 1.594, 0.041, 0.041, 0.019);
      }
      box(oak, 0, 0.92, 1.11, 4.44, 0.13, 1.02);
      box(dye, 0, 0.66, 1.63, 1.14, 0.59, 0.035);
      put(gem, cream, 0, 0.65, 1.65, 0.37, 0.44, 0.045);
      put(gem, brass, 0, 0.65, 1.68, 0.2, 0.27, 0.045);
      for (let k = 0; k < 4; k++) wares(k + n + (side + 1) * 2, k - 1.5);
      for (const y of [0.55, 1.34]) box(wood, 0, y, -1.23, 4.31, 0.09, 0.61);
      for (let i = 0; i < 7; i++) {
        const a = (i - 3) * 0.55,
          color = pick([0xb65837, 0x905441, 0x487977, 0xc37d4c]);
        const h = 0.52 + 0.11 * sin(i * 4 + n);
        put(jar, color, a, 1.38 + h / 2, -1.24, 0.47, h, 0.47);
        put(ring, cream, a, 1.38 + h * 0.91, -1.24, 0.32, 0.29, 0.32);
      }
      lantern(1.84, 2.02, 1.94);
      box(iron, 1.84, 2.48, 1.73, 0.048, 0.05, 0.54);
      barrel(-2.74, 1.17);
      block(x - side * 1.17, z - side * 2.74, 0.8, 0.8, 1);
      vendors.push([x, z, yaw, dye]);
    }
  frame = new T.Object3D();
  const flag = surface(4, 4, (u, v) => [
    (u - 0.5) * (1 - 0.99 * v) + 0.09 * v * v,
    -v,
    0.17 * v + 0.06 * sin(pi * v) * sin(5 * u + v),
  ]);
  for (let row = 0; row < 5; row++) {
    const z = 25 - row * 12.5;
    const sag = (x) => 4.37 + 0.014 * x * x;
    for (const s of [-1, 1]) {
      box(wood, s * 9, 2.87, z, 0.15, 5.74, 0.15);
      put(gem, brass, s * 9, 5.82, z, 0.29, 0.44, 0.29);
      block(s * 9, z, 0.2, 0.2, 5.8);
    }
    for (let i = -12; i <= 12; i++) {
      const x = i * 0.72,
        tilt = Math.atan(0.028 * x);
      box(dark, x, sag(x), z, 0.73 / Math.cos(tilt), 0.022, 0.022, 0, 0, tilt);
      if (i)
        put(
          flag,
          i % 3 ? dyes[(i + 12 + row) % 6] : cream,
          x,
          sag(x),
          z,
          0.57,
          0.62 + rand() * 0.32,
          1,
          rand() * 0.4 - 0.2,
          0,
          tilt,
          linen,
        );
      else lantern(x, sag(x) - 0.47, z);
    }
  }

  const bodice = turned([
    [0.44, -0.5],
    [0.39, -0.32],
    [0.43, -0.13],
    [0.49, 0.09],
    [0.49, 0.27],
    [0.39, 0.38],
    [0.17, 0.5],
  ]);
  function pleat(u, v) {
    const a = tau * u;
    const ripple = sin(7 * a + 0.8 * v + sin(3 * a));
    const fold = v * (0.046 * ripple + 0.012 * cos(11 * a));
    const r = 0.32 + 0.17 * v + fold;
    return [
      sin(a) * r,
      v * (0.022 * ripple - 1),
      cos(a) * (r - 0.08 * (1 - v)),
    ];
  }
  const pleats = surface(28, 4, pleat);
  const braid = surface(28, 1, (u, v) => pleat(u, 0.9 + 0.055 * v));
  const apron = surface(8, 4, (u, v) => [
    (u - 0.5) * (0.25 + v * 0.1),
    -0.88 * v,
    0.28 + 0.27 * v + 0.023 * sin(16 * u) - 0.25 * (u - 0.5) ** 2,
  ]);
  const sleeve = turned(
    [
      [0.32, -0.5],
      [0.47, -0.35],
      [0.49, 0.02],
      [0.39, 0.37],
      [0, 0.5],
    ],
    9,
  );
  const portrait = solid.clone();
  portrait.vertexColors = true;
  const strap = surface(1, 16, (u, t) => {
    const v = Math.abs(2 * t - 1);
    return [
      -0.161 + 0.352 * v + 0.042 * (u - 0.5),
      0.568 - 0.538 * v,
      Math.sign(t - 0.5) * (0.063 + 0.096 * sin(pi * v) ** 0.6),
    ];
  });
  function person(
    x,
    z,
    yaw,
    coat,
    merchant = false,
    walk = null,
    job,
    elevation = 8,
  ) {
    function pivot(parent, x, y, z) {
      frame = joint(parent, x, y, z);
      frame.userData.moving = true;
      return frame;
    }
    const skin = pick([0xffc699, 0xd69062, 0xf1a779, 0x99573e, 0xbd7555]);
    const hair = pick([
      0x302021, 0x623a2a, 0xb04f22, 0xe2ac58, 0x403030, 0xc7afa3,
    ]);
    const trim = pick([cream, brass, 0xf1bc82]);
    const hat = pick([0, 0, 0, 1, 2, 3, 4]),
      skirt = rand() < 0.4;
    const height = 0.86 + rand() * 0.25,
      build = 0.84 + rand() * 0.4,
      breadth = Math.sqrt(height) * build;
    const root = pivot(null, x, elevation + 0.036, z);
    roots.push(root);
    root.rotation.y = yaw;
    root.scale.set(breadth, height, height);
    shadow(0, 0, 1.12, 0.97);
    const hips = pivot(root, 0, 0.91, 0);
    const width = skirt ? 0.59 : 0.54,
      length = skirt ? 0.76 + rand() * 0.13 : 0.29 + rand() * 0.15;
    const hemDepth = skirt ? 0.68 : 0.56;
    const cloth = pivot(hips, 0, 0.15, 0);
    cloth.scale.set(width, length, hemDepth);
    const lining =
      !merchant && hat === 2 ? dyes[(dyes.indexOf(coat) + 3) % 6] : coat;
    put(pleats, lining, 0, 0, 0, 1, 1, 1, 0, 0, 0, linen);
    put(braid, trim, 0, 0, 0, 1.035, 1, 1.035);
    if (merchant) put(apron, cream, 0, 0, 0, 1 / width, 1, 1, 0, 0, 0, linen);
    frame = hips;
    put(
      tube,
      dark,
      0,
      0.15,
      0,
      skirt ? 0.41 : 0.37,
      0.061,
      skirt ? 0.346 : 0.31,
    );
    const buckle = skirt ? 0.171 : 0.154;
    box(brass, 0, 0.15, buckle, 0.077, 0.057, 0.02);
    box(dark, 0, 0.15, buckle + 0.012, 0.049, 0.035, 0.01);
    const body = pivot(hips, 0, 0, 0);
    body.scale.z = 0.95 + (build - 0.84) * 0.42;
    put(bodice, coat, 0, 0.325, 0, 0.42, 0.535, 0.292, 0, 0, 0, linen);
    put(tube, skin, 0, 0.594, 0.014, 0.131, 0.168, 0.124);
    put(flare, trim, 0, 0.531, 0, 0.313, 0.096, 0.245);
    for (const s of [-1, 1]) {
      ball(
        trim,
        0.068 * s,
        0.478,
        0.098,
        0.062,
        0.204,
        0.049,
        -0.3,
        0,
        -s * 0.65,
      );
    }
    put(gem, brass, 0, 0.411, 0.149, 0.048, 0.071, 0.025);
    if (!merchant) {
      put(strap, wood, 0, 0, 0, 1, 1, 1);
      ball(wood, 0.19, 0.023, 0.049, 0.159, 0.202, 0.154);
      ball(dark, 0.19, 0.064, 0.065, 0.165, 0.092, 0.156);
      ball(brass, 0.19, 0.05, 0.143, 0.028, 0.028, 0.02);
    }
    const head = pivot(body, 0, 0.718, 0.036);
    // Head size varies less than shoulder width or stature.
    head.scale.set(
      (0.94 + rand() * 0.12) / breadth,
      1 / Math.sqrt(height),
      1 / (body.scale.z * Math.sqrt(height)),
    );
    put(pick(faces), skin, 0, 0, 0, 1, 1, 1, 0, 0, 0, portrait);
    put(pick(expressions), 0xffffff, 0, 0, 0, 1, 1, 1, 0, 0, 0, portrait);
    put(pick(cuts), hair, 0, 0, 0, 1, 1, 1, 0, 0, 0, portrait);
    const mouth = !walk && !job ? pivot(head, 0, -0.062, 0.1) : null;
    if (mouth) ball(0x501f24, 0, 0, 0, 0.035, 0.014, 0.004);
    pivot(head, 0, 0, 0).scale.set(0.58, 0.59, 0.65);
    const style = pick([0, 1, 2, 3]);
    if (style === 1 || style === 2) {
      for (let i = -2; i <= 2; i++) {
        ball(
          hair,
          0.066 * i,
          style === 1 ? -0.065 : -0.154,
          -0.158 + 0.021 * i * i,
          0.134,
          (style === 1 ? 0.37 : 0.57) + 0.041 * cos(i),
          0.134,
          0.23,
          0,
          i * 0.111,
        );
      }
    }
    if (style === 3) ball(hair, 0, 0.041, -0.21, 0.24, 0.212, 0.21);
    if (skirt) {
      put(gem, brass, -0.179, -0.072, 0.01, 0.044, 0.085, 0.047);
    } else if (rand() < 0.43) {
      if (rand() < 0.72) ball(hair, 0, -0.186, 0.069, 0.233, 0.16, 0.15);
      for (const s of [-1, 1])
        ball(
          hair,
          s * 0.05,
          -0.082,
          0.142,
          0.134,
          0.052,
          0.054,
          0,
          0,
          -s * 0.23,
        );
    }
    if (hat === 1 || hat === 2) {
      const felt = hat === 1 ? 0xc58c3e : coat;
      put(tube, felt, 0, 0.171, 0, 0.564, 0.033, 0.535);
      put(flare, felt, 0, 0.248, 0, 0.389, 0.155, 0.38);
      put(tube, dark, 0, 0.209, 0, 0.382, 0.039, 0.378);
      put(gem, trim, 0.19, 0.307, 0.053, 0.079, 0.281, 0.046, 0, 0, -0.41);
    } else if (hat) {
      ball(
        hat === 3 ? coat : cream,
        0.04,
        0.203,
        -0.021,
        0.461,
        0.222,
        0.435,
        0,
        0,
        -0.18,
      );
      put(tube, trim, 0, 0.146, 0, 0.387, 0.051, 0.384);
    }
    const limbs = [];
    for (const s of [-1, 1]) {
      const leg = pivot(hips, s * 0.094, 0, 0);
      leg.rotation.order = "ZXY";
      if (!skirt) put(sleeve, iron, 0, -0.188, 0, 0.177, 0.488, 0.196);
      const knee = pivot(leg, 0, -0.41, 0);
      if (!skirt) {
        ball(iron, 0, 0, 0, 0.124, 0.144, 0.14);
        put(sleeve, dark, 0, -0.204, -0.005, 0.135, 0.449, 0.151);
        put(tube, wood, 0, -0.067, 0, 0.146, 0.049, 0.154);
      }
      const foot = pivot(knee, 0, -0.41, 0);
      if (skirt) put(tube, dark, 0, 0.1, 0, 0.12, 0.26, 0.13);
      ball(dark, 0, -0.036, 0.054, 0.126, 0.118, 0.264);
      ball(iron, 0, -0.077, 0.054, 0.132, 0.042, 0.274);
      const arm = pivot(body, s * 0.193, 0.482, 0);
      put(sleeve, coat, 0, -0.109, 0, 0.15, 0.39, 0.166, 0, 0, 0, linen);
      put(tube, trim, 0, -0.25, 0, 0.128, 0.022, 0.147);
      const elbow = pivot(arm, 0, -0.293, 0);
      put(sleeve, trim, 0, -0.099, 0, 0.116, 0.326, 0.129, 0, 0, 0, linen);
      put(tube, wood, 0, -0.227, 0, 0.098, 0.049, 0.105);
      ball(skin, 0, -0.305, 0, 0.068, 0.157, 0.09);
      ball(skin, -s * 0.022, -0.297, 0.032, 0.042, 0.08, 0.041, -0.36);
      if (s === 1 && job === "fish") {
        box(wood, 0, -0.3, 1.52, 0.043, 0.043, 3.6);
        box(cream, 0, -2.24, 3.77, 0.012, 4, 0.012, -0.24);
      }
      if (s === 1 && job === "farm")
        box(wood, 0, -0.38, 0.15, 0.052, 1.78, 0.052, 0.47);
      limbs.push({ leg, knee, foot, arm, elbow, s });
    }
    const stance = (rand() - 0.5) * 0.18,
      hand = rand() < 0.5 ? -1 : 1,
      phase = rand() * tau,
      rate = 0.8 + rand() * 0.6;
    motions.push((time) => {
      const idle = time * rate + phase;
      const cycle = walk ? (time * walk.speed * 5.6) / height + phase : 0;
      const step = sin(cycle);
      if (walk) {
        // Two nested tracks, with semicircular turns beyond the last stalls.
        const { radius, speed, offset } = walk,
          half = 52 + pi * radius;
        const distance = (offset + time * speed) % (2 * half);
        const side = distance < half ? 1 : -1,
          d = distance % half;
        const angle = Math.max(0, d - 52) / radius;
        root.position.x = x + side * radius * Math.cos(angle);
        root.position.z =
          z + side * (Math.min(52, d) - 26 + radius * Math.sin(angle));
        root.rotation.y = (side === 1 ? 0 : pi) - angle;
      }
      const shift = walk
        ? -0.46 * cos(cycle)
        : Math.tanh(2.4 * sin(0.67 * idle));
      const talk = mouth
        ? T.MathUtils.smoothstep(sin(idle + phase), 0, 0.6)
        : 0;
      const gesture = talk * (0.62 + 0.38 * sin(3.5 * idle));
      const glance = Math.tanh(3 * sin(idle * 0.79)) * sin(0.53 * idle + phase);
      if (mouth)
        mouth.scale.y =
          0.12 + talk * (0.5 + 0.46 * sin(idle * 21 + sin(8 * idle)));
      hips.position.y = 0.91 - 0.05 * step * step - 0.008 * (1 - shift * shift);
      hips.position.x = 0.051 * shift;
      body.position.y = 0.005 * sin(idle * 2);
      body.rotation.y = step * 0.11 + 0.08 * glance - hand * gesture * 0.14;
      body.rotation.z = 0.046 * shift;
      body.rotation.x =
        job === "farm" ? 0.45 + 0.38 * sin(idle * 2) : 0.035 + 0.09 * gesture;
      head.rotation.y = glance * (0.52 - 0.42 * talk) - 0.06 * step;
      head.rotation.x = 0.056 * sin(2 * idle) + 0.082 * talk * sin(6 * idle);
      head.rotation.z = 0.07 * sin(idle + 1) - 0.04 * shift;
      // Swing hems from the belt, trailing each step and settling between strides.
      cloth.rotation.y = -0.13 * step + 0.04 * sin(idle * 1.7);
      cloth.rotation.z = -0.04 * shift + 0.018 * sin(idle * 2.2);
      cloth.rotation.x = walk
        ? -0.042 + 0.035 * sin(2 * cycle - 0.6)
        : 0.022 * sin(idle);
      cloth.scale.z = hemDepth * (1 + 0.09 * step * step);
      for (const { leg, knee, foot, arm, elbow, s } of limbs) {
        // Travel linearly against the ground on contact, then arc forward.
        // Each leg has two equal links, so the knee bisects the bend.
        const swing = walk ? Math.max(0, s * cos(cycle)) : 0;
        const reach = walk ? Math.asin(step * s) / 5.6 : s * stance;
        const drop =
          hips.position.y - 0.098 - swing * (0.088 - 0.046 * step * s);
        const lateral = (walk ? 0 : s * 0.032) - hips.position.x;
        const vertical = Math.hypot(drop, lateral);
        const bend = Math.acos(Math.min(1, Math.hypot(reach, vertical) / 0.82));
        leg.rotation.z = Math.atan2(lateral, drop);
        leg.rotation.x = -Math.atan2(reach, vertical) - bend;
        knee.rotation.x = 2 * bend;
        foot.rotation.x = -leg.rotation.x - knee.rotation.x + 0.23 * swing;
        foot.rotation.z = -leg.rotation.z;
        const offer = s === hand ? gesture * (merchant ? 1 : 0.72) : 0;
        arm.rotation.x = 0.085 + s * step * 0.26 - 0.49 * offer;
        arm.rotation.z = s * (0.14 + 0.024 * sin(idle) + 0.24 * offer);
        elbow.rotation.x = -0.32 + 0.09 * sin(idle + s) - 1.04 * offer;
        elbow.rotation.y = -s * (0.16 + 0.26 * offer);
        if (job === "fish" && s === 1) {
          arm.rotation.x = 0.16;
          elbow.rotation.set(-0.44 + 0.05 * sin(idle), 0, 0);
          arm.rotation.z = 0;
        }
        if (job === "mill") {
          arm.rotation.x = -0.52;
          elbow.rotation.x = -0.89;
        }
      }
    });
  }
  for (const [x, z, yaw, dye] of vendors) {
    person(x, z + rand() - 0.5, yaw, dye, true);
    if (rand() < 0.72)
      person(x - Math.sign(x) * 2.39, z + rand() * 2 - 1, -yaw, pick(dyes));
  }
  for (const radius of [1.24, 2.38]) {
    const speed = radius === 1.24 ? 1.12 : 0.86;
    for (let i = 0; i < 14; i++) {
      const offset = ((i + rand() * 0.72) * (104 + tau * radius)) / 14;
      person(0, 0, 0, pick(dyes), false, { radius, speed, offset });
    }
  }

  for (const [x, z] of [
    [-480, 94],
    [480, 44],
    [-134, 510],
    [-480, 348],
    [480, 330],
  ]) {
    for (let i = 0; i < 8; i++)
      person(x, z, 0, pick(dyes), false, {
        radius: 2.7,
        speed: 0.78 + rand() * 0.47,
        offset: 15 * i,
      });
  }
  for (const x of [-480, 480]) {
    person(x - 15, 246, 0, 0xa06339, false, null, "mill");
    const z = x < 0 ? -586 : -458;
    for (const s of [-1, 1])
      person(
        x + 3.6 * s,
        z,
        0,
        0x445176,
        false,
        null,
        "guard",
        land(x, z) + 11.5,
      );
  }
  for (let i = 0; i < 8; i++)
    person(
      -487 - (i % 3) * 7,
      297 + i * 14,
      1.4,
      pick(dyes),
      false,
      null,
      "farm",
    );
  // Cast sideways between the pilings, clear of the nets and pier ends.
  for (const z of [484, 510, 536])
    person(1624, z + 2.05, 0, 0x417589, false, null, "fish", 1.14);
  for (const s of [-1, 1]) {
    for (const x of [1592, 1603, 1611])
      person(
        x,
        510 + s * 6.84,
        s > 0 ? pi : 0,
        pick(dyes),
        true,
        null,
        null,
        1.3,
      );
    for (let j = 0; j < 9; j++)
      person(
        1600,
        510,
        0,
        pick(dyes),
        false,
        { radius: 2.2, speed: 1.1, offset: 13 * j + (s > 0 ? 6 : 0) },
        null,
        1.3,
      );
  }
  const dynamic = [],
    color = new T.Color();
  for (const { shape, mat, items } of batches.values()) {
    const mesh = new T.InstancedMesh(shape, mat, items.length);
    mesh.receiveShadow = mat.isMeshLambertMaterial === true;
    mesh.castShadow = shape === roof || shape === bodice || shape === pleats;
    items.forEach(({ matrix, color: tint }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.setHex(tint));
    });
    if (items[0].node) {
      // NPC joints use world coordinates; cancel the market's raised origin.
      mesh.position.y = -8;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled = false;
      dynamic.push({ mesh, items });
    }
    group.add(mesh);
  }
  batches.clear();
  const transform = new T.Matrix4();
  group.userData.people = roots;
  group.userData.animate = (time, player) => {
    let active = false;
    for (const [i, root] of roots.entries()) {
      if (
        player &&
        Math.hypot(root.position.x - player.x, root.position.z - player.z) > 185
      )
        continue;
      motions[i](time);
      root.updateMatrixWorld();
      active = true;
    }
    if (!active) return;
    for (const { mesh, items } of dynamic) {
      for (let i = 0; i < items.length; i++) {
        const { node, matrix } = items[i];
        mesh.setMatrixAt(
          i,
          transform.multiplyMatrices(node.matrixWorld, matrix),
        );
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  group.userData.animate(0);
  return group;
}
