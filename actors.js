import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { face, features, hairline } from "./portrait.js";

const { sin, cos, PI } = Math;
const sides = [-1, 1];
const vec = (...p) => new T.Vector3(...p);
const shade = (color, amount) => new T.Color(color).multiplyScalar(amount);
const matte = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.78,
  side: T.DoubleSide,
});
const glow = new T.MeshBasicMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  toneMapped: false,
});

// Each independently moving part batches its surfaces by material, not by color.
function part(parent, x = 0, y = 0, z = 0) {
  const group = new T.Group();
  parent.add(group);
  group.position.set(x, y, z);
  const pieces = [];
  function add(g, color) {
    // Preserve shared vertices so billowing cloth retains smooth normals.
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    const rgb = new Float32Array(3 * n);
    if (typeof color === "function") {
      const uv = g.attributes.uv;
      for (let i = 0; i < n; i++)
        color(uv.getX(i), uv.getY(i)).toArray(rgb, 3 * i);
    } else {
      const tint = new T.Color(color);
      for (let i = 0; i < n; i++) tint.toArray(rgb, 3 * i);
    }
    g.deleteAttribute("uv");
    g.setAttribute("color", new T.BufferAttribute(rgb, 3));
    pieces.push(g);
  }
  function finish(material = matte) {
    const mesh = new T.Mesh(mergeGeometries(pieces), material);
    pieces.length = 0;
    group.add(mesh);
    mesh.castShadow = material === matte;
    mesh.receiveShadow = material === matte;
    return mesh.geometry;
  }
  function oval(color, pos, radii, tilt = [0, 0, 0], segments = 12) {
    add(
      new T.SphereGeometry(1, segments, 8)
        .scale(...radii)
        .applyMatrix4(
          new T.Matrix4().makeRotationFromEuler(new T.Euler(...tilt)),
        )
        .translate(...pos),
      color,
    );
  }
  function grid(color, w, h, sample) {
    const points = [],
      uv = [],
      indices = [];
    for (let j = 0; j <= h; j++)
      for (let i = 0; i <= w; i++) {
        const k = points.length / 3;
        points.push(...sample(i / w, j / h));
        uv.push(i / w, j / h);
        if (j && i) indices.push(k - w - 2, k - w - 1, k, k - w - 2, k, k - 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    add(g, color);
  }
  // Sweep an elliptical cross section along [x,y,z,radius,optional depth] stations.
  function sweep(color, path, n = 8) {
    const centers = path.map((p) => vec(...p));
    let axis = vec(1, 0, 0);
    const rings = centers.map((p, i) => {
      const forward = (centers[i + 1] || p)
        .clone()
        .sub(centers[i - 1] || p)
        .normalize();
      if (Math.abs(axis.dot(forward)) > 0.98) axis = vec(0, 1, 0);
      const b = forward.clone().cross(axis).normalize();
      axis = b.clone().cross(forward);
      const a = axis.clone();
      const [, , , r, d = r] = path[i];
      return (t) =>
        p
          .clone()
          .addScaledVector(a, r * cos(t))
          .addScaledVector(b, d * sin(t))
          .toArray();
    });
    grid(color, n, rings.length - 1, (u, v) =>
      rings[Math.round(v * (rings.length - 1))](2 * PI * u),
    );
  }
  return { group, oval, sweep, grid, finish, pieces };
}

// Runtime deformation always samples the rest pose, including all surface trim.
function deform(geometry, warp) {
  const p = geometry.attributes.position;
  const rest = p.array.slice();
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius *= 1.7;
  return (...params) => {
    for (let i = 0; i < p.count; i++) {
      const j = i * 3;
      warp(p, i, rest[j], rest[j + 1], rest[j + 2], ...params);
    }
    p.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}

const gold = 0xe4ad57,
  brass = 0x996034,
  leather = 0x39232a,
  ink = 0x101323;

function cloak(parent) {
  const cloth = part(parent);
  // u runs from the windward edge to the opposite edge, v from hood to hem.
  function fold(u, v, offset = 0) {
    const a = 2 * u - 1;
    const wave = sin(19 * u + 1.7 * v) + 0.42 * sin(31 * u - v);
    return [
      a * (0.201 + 0.408 * v) - 0.265 * v ** 2,
      1.47 - v * (1.135 + 0.086 * cos(12 * u) + 0.035 * wave - 0.09 * a),
      0.166 +
        0.42 * v ** 1.8 +
        (0.014 + 0.071 * v) * wave -
        0.13 * a * a +
        offset,
    ];
  }
  cloth.grid(
    (u, v) => {
      const light = 0.91 + 0.25 * sin(19 * u + 1.7 * v) + 0.07 * cos(151 * u);
      return shade(0x18223e, light).lerp(shade(0x294d74, light), v);
    },
    64,
    20,
    fold,
  );
  for (const [edge, width] of [
    [0.987, 0.013],
    [0.96, 0.005],
  ]) {
    cloth.grid(gold, 64, 1, (u, v) => fold(u, edge + v * width, 0.005));
  }
  function stitch(points, width, color = gold) {
    cloth.sweep(
      color,
      points.map(([u, v]) => [...fold(u, v, 0.012), width]),
      5,
    );
  }
  for (const s of sides) {
    cloth.grid(brass, 1, 20, (u, v) =>
      fold(s < 0 ? u * 0.012 : 1 - u * 0.012, v, 0.005),
    );
    const line = (path, w) =>
      stitch(
        path.map(([u, v]) => [0.5 + s * u, v]),
        w,
      );
    // A winged lozenge, with the same motif repeated in the embroidered corners.
    line(
      [
        [0, 0.253],
        [0.072, 0.361],
        [0, 0.526],
      ],
      0.009,
    );
    for (let i = 0; i < 3; i++) {
      const v = 0.35 + 0.043 * i;
      line(
        [
          [0.073 - i * 0.013, v],
          [0.155, v - 0.02],
          [0.29 - i * 0.043, v - 0.093],
          [0.188 - i * 0.029, v - 0.009],
          [0.09, v + 0.012],
        ],
        0.008,
      );
    }
    line(
      [
        [0.36, 0.96],
        [0.434, 0.928],
        [0.476, 0.84],
        [0.451, 0.939],
        [0.49, 0.96],
      ],
      0.006,
    );
  }
  stitch(
    [
      [0.5, 0.326],
      [0.5, 0.38],
      [0.5, 0.439],
    ],
    0.017,
    0x7ff4f5,
  );
  for (let i = 1; i <= 11; i++) {
    const u = i / 12;
    stitch(
      [
        [u - 0.015, 0.96],
        [u, 0.934],
        [u + 0.015, 0.96],
      ],
      0.005,
    );
  }
  return deform(cloth.finish(), (p, i, x, y, z, time, speed, ride) => {
    const v = Math.max(0, (1.44 - y) / 1.2);
    const gust = sin(time * 3.6 - 6 * v + x * 5);
    p.setXYZ(
      i,
      x + v * (0.082 * gust - 0.09 * speed),
      y + v * v * (0.05 * gust + 0.22 * speed + 0.46 * ride),
      z + v * (0.059 * gust + 0.52 * speed + 0.16 * ride),
    );
  });
}

function flex(rest, pivot, bend) {
  const bent = rest.clone();
  const p = bent.attributes.position,
    point = vec();
  const rotation = new T.Quaternion().setFromEuler(bend),
    q = new T.Quaternion();
  for (let i = 0; i < p.count; i++) {
    point.fromBufferAttribute(p, i).sub(pivot);
    q.identity().slerp(
      rotation,
      T.MathUtils.smoothstep(-point.y, -0.04, 0.045),
    );
    point.applyQuaternion(q).add(pivot);
    p.setXYZ(i, point.x, point.y, point.z);
  }
  bent.computeVertexNormals();
  return bent;
}

// Keep the fitted saddle pose separate from the running bend.
function ridingPose(limb, pivot, bend, angle) {
  const rest = limb.finish();
  const mesh = limb.group.children[0];
  const bent = flex(rest, pivot, bend);
  const running = flex(rest, pivot, new T.Euler(angle, 0, 0));
  rest.morphAttributes.position = [running.attributes.position];
  rest.morphAttributes.normal = [running.attributes.normal];
  mesh.updateMorphTargets();
  return (mounted, amount = 0) => {
    mesh.geometry = mounted ? bent : rest;
    mesh.morphTargetInfluences[0] = amount;
  };
}

export function hero() {
  const root = new T.Group();
  const body = part(root);
  const { oval, sweep } = body;
  const skin = 0xf1b184,
    navy = 0x243452;
  sweep(
    navy,
    [
      [0, 0.731, 0, 0.213, 0.146],
      [0, 0.81, 0, 0.192, 0.138],
      [0, 0.96, 0, 0.14, 0.103],
      [0, 1.06, 0, 0.159, 0.12],
      [0, 1.09, 0, 0.151, 0.112],
      [0, 1.26, -0.01, 0.192, 0.135],
      [0, 1.37, 0, 0.206, 0.114],
      [0, 1.425, 0, 0.18, 0.094],
      [0, 1.44, 0, 0],
    ],
    16,
  );
  sweep(
    leather,
    [
      [0, 0.956, 0, 0.161, 0.123],
      [0, 1.033, 0, 0.157, 0.12],
    ],
    16,
  );
  oval(gold, [0, 0.995, -0.12], [0.048, 0.035, 0.012]);
  oval(skin, [0, 1.49, -0.009], [0.068, 0.125, 0.068]);
  for (const s of sides) {
    sweep(gold, [
      [s * 0.17, 1.404, -0.047, 0.008],
      [s * 0.092, 1.31, -0.123, 0.009],
      [0, 1.202, -0.143, 0.006],
      [0, 1.033, -0.125, 0.004],
    ]);
  }
  oval(0x4ec5cd, [0, 1.245, -0.151], [0.018, 0.03, 0.009]);
  const head = part(body.group, 0, 1.63, -0.034);
  for (const [surface, color] of [
    [face, skin],
    [features, 0xffffff],
    [hairline, ink],
  ]) {
    const g = surface.clone().rotateY(PI);
    const rgb = g.attributes.color;
    const tint = new T.Color(color);
    for (let i = 0; i < rgb.count; i++) {
      rgb.setXYZ(
        i,
        rgb.getX(i) * tint.r,
        rgb.getY(i) * tint.g,
        rgb.getZ(i) * tint.b,
      );
    }
    head.pieces.push(g);
  }
  // Overlapping locks sweep out from an off-center part, then curl free at the nape.
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 12,
      wave = sin(i * 7.8);
    const length = 2.04 + 0.9 * cos(a) + 0.125 * wave;
    const tint = [0x312132, 0x433040, 0x231f32, 0x50313a][i % 4];
    head.grid(
      (u, v) =>
        shade(
          tint,
          (0.51 + 0.59 * sin(PI * u) + 0.12 * cos(19 * u)) *
            (0.78 + 0.68 * Math.exp(-48 * (v - 0.41 - 0.04 * wave) ** 2)),
        ),
      8,
      16,
      (u, v) => {
        const b =
          a +
          (u - 0.5) * 0.51 * (1 - v ** 5) +
          0.43 * (1 - v) ** 2 +
          0.12 * wave * sin(v * PI);
        const theta = length * v;
        const r =
          (0.095 + 0.013 * sin(PI * u) + 0.004 * wave) *
            sin(Math.min(1.94, theta)) +
          0.01 * v ** 5;
        return [
          r * sin(b) - 0.021 * (1 - v) ** 2,
          0.016 +
            (0.127 + 0.005 * wave) * cos(theta) -
            (0.089 * v ** 3 * (1 + cos(a))) / 2,
          1.22 * r * cos(b) + 0.036 * v ** 4 * (1 + cos(a)),
        ];
      },
    );
  }
  head.finish();
  oval(navy, [0, 1.405, 0.092], [0.247, 0.127, 0.145], [0.18, 0, 0]);
  sweep(
    ink,
    [
      [0, 1.28, 0.211, 0],
      [0, 1.37, 0.15, 0.203, 0.102],
      [0, 1.497, 0.061, 0.198, 0.145],
    ],
    16,
  );
  sweep(
    gold,
    [
      [0, 1.49, 0.061, 0.2, 0.146],
      [0, 1.502, 0.061, 0.2, 0.146],
    ],
    16,
  );
  const limbs = sides.map((s) => {
    sweep(gold, [
      [0, 1.273, 0.22, 0.007],
      [s * 0.119, 1.322, 0.232, 0.009],
      [s * 0.216, 1.412, 0.111, 0.011],
    ]);
    const arm = part(body.group, s * 0.197, 1.368, 0);
    arm.sweep(ink, [
      [0, 0, 0, 0.071],
      [0, -0.244, 0, 0.056],
      [0, -0.285, 0, 0.051],
      [0, -0.342, -0.008, 0.055],
      [0, -0.547, -0.044, 0.036],
    ]);
    arm.oval(leather, [0, -0.587, -0.048], [0.036, 0.082, 0.046]);
    arm.oval(leather, [-s * 0.022, -0.579, -0.082], [0.017, 0.042, 0.017]);
    arm.sweep(navy, [
      [0, 0.077, 0, 0],
      [0, 0.026, 0, 0.079],
      [0, -0.056, 0, 0.086],
      [0, -0.151, 0, 0.073],
      [0, -0.205, 0, 0.079],
    ]);
    for (const y of [-0.2, -0.174, -0.327, -0.493]) {
      const r = y > -0.3 ? 0.08 : y < -0.4 ? 0.045 : 0.059;
      arm.sweep(gold, [
        [0, y, y < -0.4 ? -0.04 : 0, r],
        [0, y + 0.012, y < -0.4 ? -0.04 : 0, r],
      ]);
    }
    arm.oval(gold, [s * 0.078, 0, 0], [0.012, 0.046, 0.038]);
    const bendArm = ridingPose(
      arm,
      vec(0, -0.285, 0),
      new T.Euler(1.05, s * 0.41, -s * 0.13),
      0.95,
    );
    const leg = part(body.group, s * 0.09, 0.864, 0);
    leg.sweep(ink, [
      [0, 0.035, 0, 0.098],
      [0, -0.29, -0.019, 0.073],
      [0, -0.36, -0.024, 0.067],
      [0, -0.416, -0.02, 0.065],
      [0, -0.58, 0, 0.065],
    ]);
    leg.sweep(leather, [
      [0, -0.428, -0.019, 0.087],
      [0, -0.526, 0, 0.079],
      [0, -0.741, 0, 0.054],
      [0, -0.824, 0, 0.069],
    ]);
    for (const y of [-0.447, -0.718]) {
      const r = y > -0.5 ? 0.091 : 0.064;
      leg.sweep(brass, [
        [0, y, -0.009, r],
        [0, y + 0.023, -0.009, r],
      ]);
    }
    leg.oval(leather, [0, -0.8, -0.048], [0.071, 0.062, 0.144]);
    leg.oval(ink, [0, -0.837, -0.048], [0.074, 0.027, 0.149]);
    const bendLeg = ridingPose(
      leg,
      vec(0, -0.36, -0.024),
      new T.Euler(-1, 0, -s * 0.74, "ZYX"),
      -1.08,
    );
    return { s, arm: arm.group, leg: leg.group, bendArm, bendLeg };
  });
  body.finish();
  const billow = cloak(body.group);
  root.userData.animate = (t, moving, flying, riding, horseSpeed, rise = 0) => {
    const horseback = horseSpeed !== undefined && riding && !flying;
    const speed = horseback
      ? Math.min(1, Math.abs(horseSpeed))
      : moving || flying
        ? 1
        : 0;
    const glide = flying && !riding;
    const stride = glide ? 0.24 * sin(2.6 * t) : speed * sin(10 * t);
    const running = moving && !riding && !glide;
    const hipShift = running ? 0.007 - 0.03 * stride ** 2 : 0;
    body.group.position.set(0, riding ? -0.69 : hipShift, 0);
    head.group.rotation.set(
      (glide ? 0.31 : 0) + 0.028 * sin(2.4 * t),
      0.12 * sin(t * 0.8) ** 3,
      0.022 * sin(1.4 * t),
    );
    body.group.rotation.x = riding
      ? -0.16
      : glide
        ? -0.42 + 0.08 * sin(t * 3)
        : -0.075 * speed;
    if (horseback) {
      const lean = 0.07 + 0.17 * speed + 0.021 * sin(4 * t) + 0.115 * rise;
      body.group.rotation.x = -lean;
      body.group.position.set(
        0,
        -0.77 * cos(lean) + 0.086 * rise,
        0.864 * sin(lean) - 0.068 * rise,
      );
    }
    for (const { s, arm, leg, bendArm, bendLeg } of limbs) {
      const recovery = running ? Math.max(0, s * cos(10 * t)) : 0;
      bendArm(
        horseback,
        riding || glide ? 0 : running ? 0.76 - 0.16 * s * stride : 0.12,
      );
      bendLeg(horseback, recovery);
      if (horseback) {
        leg.rotation.set(0.91 - body.group.rotation.x, 0, s * 0.84);
        arm.rotation.set(0.39 + 0.04 * sin(4 * t) + 0.13 * rise, 0, s * 0.13);
        continue;
      }
      leg.rotation.set(
        riding
          ? 0.45
          : s * 0.53 * stride + 0.45 * recovery - (glide ? 0.25 : 0),
        0,
        s * (riding ? 1.04 : 0.05),
      );
      arm.rotation.set(
        riding
          ? 1.06
          : glide
            ? -0.44 + 0.18 * sin(t * 3)
            : -0.46 * s * stride + 0.04 * sin(t * 2) - 0.19 * speed,
        0,
        s * (glide ? 0.85 + 0.24 * sin(t * 2.6) : 0.165),
      );
    }
    billow(t, speed, riding ? 1 : 0);
  };
  root.userData.animate(0, false, false, false);
  return root;
}

const light = 0x88fffb,
  horn = 0xffdc99;

import { ParametricGeometry } from "three/addons/geometries/ParametricGeometry.js";

// Bake the traveling waves as two quadrature poses. Both wings instance the
// same buffers, and the shadow pass uses the same deformation as the skin.
function wavePoses(mesh, bend) {
  const g = mesh.geometry;
  const poses = [0, PI / 2].map((phase) => {
    const pose = g.clone();
    const p = pose.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setXYZ(i, ...bend(p.getX(i), p.getY(i), p.getZ(i), phase));
    pose.computeVertexNormals();
    return pose;
  });
  for (const name of ["position", "normal"]) {
    g.morphAttributes[name] = poses.map((pose) => {
      const a = pose.attributes[name],
        rest = g.attributes[name];
      for (let i = 0; i < a.array.length; i++) a.array[i] -= rest.array[i];
      return a;
    });
  }
  g.morphTargetsRelative = true;
  mesh.updateMorphTargets();
}

// One web spans the space between each pair of digits. Fine capillaries
// fork off the radial veins, disappearing into flecked, thin keratin.
function wingHide() {
  const n = 512,
    pixels = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) {
    const v = j / n;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const grain = sin(i * 42.17 + j * 71.3) * 43758.54;
      const w =
        u + 0.009 * sin(v * 42 + u * 12) + 0.003 * sin(v * 118 + u * 61);
      const vein = Math.abs(sin(PI * (w * 4 + 0.15 * sin(v * 9))));
      const branch = Math.abs(
        sin(PI * (v * 13 - vein * 1.3 + 0.2 * sin(w * 27))),
      );
      const fleck =
        0.12 * (grain - Math.floor(grain)) + 0.055 * sin(w * 75 + 7 * v);
      const density =
        Math.exp(-vein * 18) + 0.53 * Math.exp(-branch * 11 - vein * 1.6);
      const tone = 208 + 120 * fleck - 100 * density;
      pixels.set(
        [tone, tone, tone, Math.min(255, 208 + 70 * density + 115 * fleck)],
        (j * n + i) * 4,
      );
    }
  }
  const texture = new T.DataTexture(pixels, n, n);
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

let membraneMaterial;
function wings(parent, color) {
  const right = part(parent, 0.35, -0.56, 0);
  const panels = [];
  const wrist = vec(2.8, 1.05, -1.84);
  const fingers = [
    [6.85, -0.34, 0.32],
    [5.91, -0.49, 1.91],
    [4.52, -0.42, 2.68],
    [2.96, -0.29, 2.79],
    [1.43, -0.18, 2.47],
    [0, -0.15, 1.46],
    [0, 0, -0.69],
  ].map((p) => vec(...p));
  function rib(index, t) {
    const p = wrist.clone().lerp(fingers[index], t);
    const bow = sin(PI * t);
    p.y += 0.31 * bow;
    if (!index) p.z -= 0.72 * bow;
    if (index === 6) {
      p.z += 0.48 * bow;
      p.y -= 0.42 * bow;
    }
    return p;
  }
  for (let k = 0; k < fingers.length; k++) {
    const thickness = k === 6 ? 0.31 : k === 0 ? 0.158 : 0.089;
    const bone = Array.from({ length: 10 }, (_, i) => [
      ...rib(k, i / 9).toArray(),
      thickness * (k === 6 ? 0.54 + 0.46 * (i / 9) ** 2 : 1 - (0.86 * i) / 9),
    ]);
    right.sweep(shade(color, 0.67), bone);
    if (k < 5) {
      const tip = fingers[k];
      const end = tip.clone().sub(rib(k, 0.94)).normalize();
      right.sweep(
        0x997754,
        [
          [...rib(k, 0.965).toArray(), 0.033],
          [...tip.toArray(), 0.026],
          [...tip.clone().addScaledVector(end, 0.17).toArray(), 0.002],
        ],
        6,
      );
    }
    if (!k) continue;
    const colors = [];
    const panel = new ParametricGeometry(
      (u, v, target) => {
        const span = sin(PI * u);
        const t =
          (0.025 + 0.975 * v) *
          (1 - (k === 6 ? 0 : 0.088 + 0.008 * sin(u * 33 + k)) * span);
        const p = rib(k - 1, t).lerp(rib(k, t), u);
        p.y +=
          span * (0.125 * sin(t * PI) + 0.033 * t * sin(26 * u + 4 * t + k));
        target.copy(p);
      },
      18,
      14,
    );
    const uv = panel.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i);
      const thin = sin(u * PI) ** 0.5 * v ** 0.6 * (1 - v ** 20);
      const tint = shade(color, 0.49 + 1.14 * thin);
      tint.lerp(new T.Color(0xb67d65), thin * v * 0.69);
      colors.push(tint.r, tint.g, tint.b, 1.23 - thin * 0.31);
      if (k % 2) uv.setX(i, 1 - u);
    }
    panel.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
    panels.push(panel);
  }
  right.oval(color, wrist.toArray(), [0.246, 0.192, 0.24]);
  right.sweep(horn, [
    [2.79, 1.12, -1.83, 0.126],
    [2.91, 1.48, -2.14, 0.069],
    [3.21, 1.57, -2.42, 0.0003],
  ]);
  right.finish();
  membraneMaterial ??= new T.MeshStandardMaterial({
    map: wingHide(),
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    forceSinglePass: true,
    roughness: 0.68,
  });
  const web = new T.Mesh(mergeGeometries(panels), membraneMaterial);
  web.castShadow = web.receiveShadow = true;
  right.group.add(web);
  for (const mesh of right.group.children) {
    wavePoses(mesh, (x, y, z, phase) => {
      const reach = Math.max(0, x - 2.45);
      const drag = Math.max(0, z + 0.6) * Math.min(1, Math.max(0, x));
      return [
        x,
        y -
          reach * reach * 0.084 * cos(phase) -
          drag * 0.16 * cos(phase - 0.55),
        z + reach * 0.14 * sin(phase),
      ];
    });
  }
  const left = right.group.clone();
  left.scale.x = -1;
  left.position.x = -0.35;
  parent.add(left);
  let last = 0,
    beat = 0,
    glide = 0;
  return (t, moving, flying) => {
    glide = T.MathUtils.damp(glide, moving ? 1 : 0, 4, Math.max(0, t - last));
    beat += (t - last) * (moving ? 4.35 : 3.7);
    last = t;
    const power = flying ? 1 - glide * 0.3 * (1 - sin(t * 1.17)) : 0.08;
    const phase = beat - 0.17 * cos(beat);
    const angle = 0.075 + power * 0.53 * sin(phase);
    right.group.rotation.z = angle;
    left.rotation.z = -angle;
    right.group.rotation.x = left.rotation.x = power * 0.095 * cos(phase);
    for (const wing of [right.group, left]) {
      for (const mesh of wing.children) {
        mesh.morphTargetInfluences[0] = power * cos(phase);
        mesh.morphTargetInfluences[1] = power * sin(phase);
      }
    }
  };
}

// Transverse rings ordered nose-to-tail. Put the UV seam underneath and
// decrease V by distance along the spine so the scale tips point aft.
function hide(path, repeats, segments) {
  const spine = new T.CatmullRomCurve3(
    path.map((p) => vec(...p)),
    false,
    "catmullrom",
  );
  const radii = new T.CatmullRomCurve3(
    path.map(([, , , w, h = w]) => vec(w, h, 0)),
    false,
    "catmullrom",
  );
  const geometry = new ParametricGeometry(
    (u, v, target) => {
      const radius = radii.getPoint(v);
      spine.getPoint(v, target);
      target.x += sin(2 * PI * u) * radius.x;
      target.y -= cos(2 * PI * u) * radius.y;
    },
    segments,
    2 * (path.length - 1),
  );
  const uv = geometry.attributes.uv;
  const lengths = spine.getLengths(2 * (path.length - 1));
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(
      i,
      uv.getX(i) * repeats,
      -lengths[Math.floor(i / (segments + 1))] * 0.79,
    );
  }
  return geometry;
}

let scaleMap;
export function dragon(color = 0x194563) {
  const root = new T.Group();
  const body = part(root);
  const { sweep, oval } = body;
  const ridge = shade(color, 1.24).lerp(new T.Color(0x857151), 0.28),
    dark = shade(color, 0.48);
  const throat = new T.Color(color).lerp(new T.Color(0x978469), 0.56);
  if (!scaleMap) {
    scaleMap = new T.TextureLoader().load("/scales.webp");
    scaleMap.colorSpace = T.SRGBColorSpace;
    scaleMap.wrapS = scaleMap.wrapT = T.RepeatWrapping;
    scaleMap.anisotropy = 4;
  }
  const skin = new T.MeshStandardMaterial({
    color: shade(color, 12).addScalar(0.42),
    map: scaleMap,
    bumpMap: scaleMap,
    bumpScale: 0.022,
    roughness: 0.56,
  });
  const torso = [
    [0, 0.33, -4.015, 0.002, 0.002],
    [0, 0.355, -3.952, 0.226, 0.119],
    [0, 0.367, -3.79, 0.308, 0.16],
    [0, 0.376, -3.52, 0.274, 0.166],
    [0, 0.409, -3.24, 0.377, 0.273],
    [0, 0.41, -2.958, 0.475, 0.391],
    [0, 0.388, -2.72, 0.419, 0.355],
    [0, 0.252, -2.41, 0.354, 0.413],
    [0, -0.022, -2.12, 0.409, 0.539],
    [0, -0.372, -1.78, 0.478, 0.614],
    [0, -0.632, -1.42, 0.62, 0.655],
    [0, -0.81, -0.94, 0.793, 0.764],
    [0, -0.804, -0.55, 0.737, 0.696],
    [0, -0.79, 0, 0.677, 0.661],
    [0, -0.795, 0.52, 0.603, 0.581],
    [0, -0.802, 0.988, 0.633, 0.579],
    [0, -0.859, 1.31, 0.512, 0.494],
    [0, -0.91, 1.52, 0.364, 0.365],
  ];
  const surfaces = [hide(torso, 2, 28)];
  // Overlapping gular plates protect the flexible underside of the neck.
  const keel = new T.CatmullRomCurve3(
    torso.slice(6, 12).map(([x, y, z, w, h]) => vec(x, y - h + 0.035, z)),
  );
  for (let i = 0; i < 10; i++) {
    const v = i / 9;
    const tangent = keel.getTangentAt(v);
    oval(
      shade(throat, 0.94 - 0.36 * v),
      keel.getPointAt(v).toArray(),
      [0.222 + 0.151 * v, 0.125, 0.236],
      [Math.atan2(-tangent.y, tangent.z), 0, 0],
    );
  }
  oval(throat, [0, 0.14, -3.366], [0.294, 0.136, 0.534]);
  oval(dark, [0, 0.219, -3.436], [0.312, 0.082, 0.516]);
  for (const s of sides) {
    oval(ink, [s * 0.176, 0.495, -3.786], [0.058, 0.029, 0.085]);
    const gaze = [0.24, s * 0.43, 0];
    oval(ink, [s * 0.347, 0.49, -3.23], [0.064, 0.093, 0.147], gaze);
    oval(0xe6a838, [s * 0.38, 0.49, -3.244], [0.049, 0.067, 0.089], gaze);
    oval(0x140e0b, [s * 0.421, 0.49, -3.262], [0.015, 0.059, 0.014], gaze);
    oval(0xffefcf, [s * 0.417, 0.519, -3.276], [0.009, 0.011, 0.009]);
    oval(
      ridge,
      [s * 0.31, 0.603, -3.191],
      [0.126, 0.085, 0.295],
      [-0.23, s * 0.46, 0],
    );
    sweep(
      (u, v) =>
        shade(0xd1b080, (0.17 + v * 0.81) * (1 + 0.15 * cos(18 * PI * v))),
      [
        [s * 0.244, 0.649, -2.87, 0.164],
        [s * 0.331, 0.811, -2.74, 0.158],
        [s * 0.412, 0.911, -2.57, 0.127],
        [s * 0.507, 0.977, -2.32, 0.091],
        [s * 0.547, 1.019, -2.132, 0.076],
        [s * 0.624, 1.137, -1.842, 0.042],
        [s * 0.676, 1.304, -1.666, 0.0003],
      ],
      9,
    );
    for (let i = 0; i < 3; i++) {
      sweep(ridge, [
        [s * 0.305, 0.42 - i * 0.102, -2.935, 0.148],
        [s * 0.533, 0.548 - i * 0.136, -2.63, 0.104],
        [s * (0.896 - 0.072 * i), 0.824 - i * 0.217, -2.19, 0.0003],
      ]);
      sweep(horn, [
        [s * 0.276, 0.27, -3.39 - i * 0.139, 0.042],
        [s * 0.282, 0.123, -3.421 - i * 0.139, 0.0003],
      ]);
    }
    for (const fore of [true, false]) {
      const z = fore ? -0.956 : 0.975;
      const bulk = fore ? 0.35 : 0.389;
      surfaces.push(
        hide(
          [
            [s * 0.425, -0.744, z - 0.54, 0.025],
            [s * 0.555, -0.871, z - 0.32, bulk * 0.87, 0.391],
            [s * 0.643, -0.923, z, bulk, 0.519],
            [s * 0.681, -1.083, z + 0.295, bulk * 0.72, 0.364],
            [s * 0.659, -1.201, z + 0.46, 0.015],
          ],
          2,
          16,
        ),
      );
      sweep(dark, [
        [s * 0.512, -0.84, z, 0.243],
        [s * 0.738, -1.337, z + 0.263, 0.201],
        [s * 0.712, -1.542, z + 0.17, 0.156],
        [s * 0.651, -1.748, z, 0.113],
      ]);
      oval(color, [s * 0.646, -1.754, z - 0.077], [0.182, 0.13, 0.269]);
      for (let j = -1; j <= 1; j++) {
        sweep(
          horn,
          [
            [s * 0.65 + j * 0.097, -1.752, z - 0.195, 0.068],
            [s * 0.65 + j * 0.134, -1.782, z - 0.348, 0.05],
            [s * 0.65 + j * 0.145, -1.872, z - 0.433, 0.0003],
          ],
          6,
        );
      }
    }
  }
  for (const [y, z, r] of [
    [0.71, -2.84, 0.42],
    [0.62, -2.51, 0.47],
    [0.527, -2.222, 0.425],
    [0.261, -1.956, 0.335],
    [0.024, -1.65, 0.252],
    [-0.123, -1.36, 0.198],
  ]) {
    sweep(ridge, [
      [0, y - 0.13, z, 0.156],
      [0, y + r * 0.39, z + 0.09, 0.084],
      [0, y + r, z + 0.32, 0.0003],
    ]);
  }
  // The saddle top remains at local y=0 even as the wings beat.
  for (const z of [-0.313, 0.313]) {
    oval(leather, [0, -0.767, z], [0.717, 0.698, 0.089]);
    oval(gold, [0, -0.758, z], [0.723, 0.702, 0.027]);
  }
  oval(leather, [0, -0.13, 0], [0.484, 0.13, 0.548]);
  for (const s of sides)
    oval(brass, [0, -0.062, s * 0.418], [0.34, 0.15, 0.114]);
  body.finish();
  const hideMesh = new T.Mesh(mergeGeometries(surfaces), skin);
  hideMesh.castShadow = hideMesh.receiveShadow = true;
  root.add(hideMesh);

  const tail = part(root, 0, -0.808, 1.066);
  const spine = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16,
      z = t * 5.25,
      y = -0.49 * sin(PI * t),
      r = 0.464 * (1 - t) ** 1.5 + 0.031;
    spine.push([0, y, z, r]);
    if (i < 15)
      tail.sweep(
        ridge,
        [
          [0, y + 0.68 * r, z, 0.29 * r],
          [0, y + 1.29 * r, z + 0.133, 0.19 * r],
          [0, y + r * 1.75 + 0.08, z + 0.31, 0.0003],
        ],
        6,
      );
  }
  const tailSkin = new T.Mesh(hide(spine, 1, 16), skin);
  tailSkin.castShadow = tailSkin.receiveShadow = true;
  tail.group.add(tailSkin);
  for (const s of sides) {
    tail.sweep(ridge, [
      [0, -0.18, 4.643, 0.082],
      [s * 0.175, 0, 5.102, 0.192, 0.066],
      [s * 0.457, 0.093, 5.583, 0.0003],
    ]);
  }
  tail.sweep(horn, [
    [0, -0.092, 4.937, 0.094],
    [0, 0.022, 5.24, 0.104],
    [0, 0.185, 5.907, 0.0003],
  ]);
  tail.finish();
  for (const mesh of tail.group.children) {
    wavePoses(mesh, (x, y, z, phase) => {
      const a = Math.max(0, z - 0.35) ** 1.48;
      return [
        x + a * 0.102 * sin(phase - 0.71 * z),
        y + a * 0.047 * cos(phase - 0.85 * z),
        z,
      ];
    });
  }
  const flap = wings(root, color);
  root.userData.animate = (t, moving, flying, riding) => {
    flap(t, moving, flying);
    const phase = 1.94 * t + 0.28 * sin(t * 1.32);
    for (const mesh of tail.group.children) {
      mesh.morphTargetInfluences[0] = cos(phase) * (flying ? 1 : 0.46);
      mesh.morphTargetInfluences[1] = sin(phase) * (flying ? 1 : 0.46);
    }
  };
  root.userData.animate(0, false, false, false);
  return root;
}
