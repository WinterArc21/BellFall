import * as T from "three";

const { sin, cos, PI, hypot, atan2, acos } = Math;
const tau = PI * 2;
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = T.MathUtils.smoothstep;
const lerp = T.MathUtils.lerp;
const sides = [-1, 1];
const models = new Map();
const material = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.57,
});
const shade = (color, k) => new T.Color(color).multiplyScalar(k);
const hair = 0x211b1b,
  leather = 0x462719,
  edge = 0x895431,
  brass = 0xe4ae55;
const ink = 0x100f13,
  ivory = 0xeee0c8;

// All control points and joint centers are in the same standing bind pose, in metres.
function sculpt(coat) {
  const hide = [0x994827, 0xb9babe, 0x323138][coat];
  const mane = coat === 1 ? 0x64626a : hair;
  const joints = [];
  function joint(parent, x, y, z) {
    return joints.push({ parent, center: new T.Vector3(x, y, z) }) - 1;
  }
  const body = joint(null, 0, 0, 0);
  const neck = joint(body, 0, 1.4, -0.58);
  const poll = joint(neck, 0, 2.13, -1.28);
  const loin = joint(body, 0, 1.36, 0.16);
  const tail = joint(loin, 0, 1.49, 0.94);
  const tip = joint(tail, 0, 0.96, 1.14);
  const fringe = joint(neck, 0, 1.99, -0.92);
  const positions = [],
    colors = [],
    indices = [],
    bones = [],
    weights = [];

  // Smooth the profile as well as the centerline. Zero the slope at extrema
  // to keep thin points (ears, fetlocks and hair tips) from overshooting.
  function slope(a, b) {
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  }
  function radius(rows, k, t, axis) {
    const at = (i) => rows[i][axis] ?? rows[i][3];
    const a = at(k),
      b = at(k + 1),
      d = b - a;
    const left = k ? slope(a - at(k - 1), d) : d;
    const right = k + 2 < rows.length ? slope(d, at(k + 2) - b) : d;
    return lerp(a, b, t) + t * (1 - t) * lerp(left - d, d - right, t);
  }

  // Sweep an ellipse along a spline, parallel-transporting its width axis around bends.
  // Each row is x, y, z, half width, optional half depth. Paint can vary per vertex.
  function sweep(bind, paint, rows, n = 10, steps = 2) {
    const path = new T.CatmullRomCurve3(
      rows.map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    const count = (rows.length - 1) * steps;
    const u = new T.Vector3(1, 0, 0),
      v = new T.Vector3(),
      p = new T.Vector3();
    for (let i = 0; i <= count; i++) {
      const f = i / count,
        at = path.getPoint(f),
        dir = path.getTangent(f);
      if (!i && Math.abs(dir.x) > 0.9) u.set(0, 1, 0);
      v.crossVectors(dir, u).normalize();
      u.crossVectors(v, dir);
      const k = Math.min(rows.length - 2, Math.floor(i / steps));
      const w = i / steps - k;
      const rx = radius(rows, k, w, 3);
      const ry = radius(rows, k, w, 4);
      const start = positions.length / 3;
      for (let j = 0; j < n; j++) {
        const angle = (tau * j) / n;
        p.copy(at)
          .addScaledVector(u, rx * cos(angle))
          .addScaledVector(v, ry * sin(angle));
        const c = new T.Color(
          typeof paint === "function" ? paint(p, f, angle, at) : paint,
        );
        const skin = typeof bind === "function" ? bind(p, f, angle) : bind;
        const [one, two = one, mix = 0] = Array.isArray(skin) ? skin : [skin];
        positions.push(p.x, p.y, p.z);
        colors.push(c.r, c.g, c.b);
        bones.push(one, two, 0, 0);
        weights.push(1 - mix, mix, 0, 0);
        const h = start + j,
          next = start + ((j + 1) % n);
        if (i) indices.push(h - n, next - n, h, h, next - n, next);
        if (j > 0 && j < n - 1) {
          if (!i) indices.push(start, next, h);
          if (i === count) indices.push(start, h, next);
        }
      }
    }
  }
  function oval(bind, color, x, y, z, rx, ry, rz, n = 10) {
    const rows = [];
    for (let i = 0; i <= 7; i++) {
      const angle = (i / 7 - 0.5) * 3.1;
      rows.push([x, y + ry * sin(angle), z, rx * cos(angle), rz * cos(angle)]);
    }
    sweep(bind, color, rows, n, 1);
  }
  function cord(bind, color, r, points, n = 7) {
    sweep(
      bind,
      color,
      points.map((p) => [...p, r]),
      n,
    );
  }
  function fur(p) {
    const { x, y, z } = p;
    const flank = smooth(Math.abs(x), 0.12, 0.31);
    const hollow = Math.exp(-35 * (z - 0.36) ** 2 - 26 * (y - 1.17) ** 2);
    let light = 0.51 + 0.61 * smooth(y, 0.76, 1.61) - 0.2 * flank * hollow;
    light += 0.06 * cos(z * 12 + y * 8) + 0.025 * sin(y * 112 + z * 47);
    if (coat === 1) {
      const a = y * 47 + 1.7 * cos(z * 19 + x * 8),
        b = z * 42 + sin(y * 27 + x * 11);
      const spots = smooth(sin(a + b) + cos(a - b), -0.3, 1.65);
      light *= 1 + flank * (0.47 * spots - 0.24) * smooth(y, 0.82, 1.17);
    }
    const glint = [0xcc783c, 0xe3dfd7, 0x585869][coat];
    return shade(hide, light).lerp(
      new T.Color(glint),
      0.23 * flank * Math.exp(-80 * (y - 1.38 - 0.06 * sin(6 * z)) ** 2),
    );
  }

  // Barrel, high withers, loin and rounded croup.
  sweep(
    (p) => [body, loin, smooth(p.z, 0.12, 0.71)],
    fur,
    [
      [0, 1.26, -0.88, 0.043, 0.061],
      [0, 1.246, -0.83, 0.164, 0.206],
      [0, 1.267, -0.71, 0.244, 0.341],
      [0, 1.293, -0.54, 0.288, 0.405],
      [0, 1.27, -0.37, 0.326, 0.379],
      [0, 1.23, -0.16, 0.35, 0.37],
      [0, 1.208, 0.05, 0.358, 0.362],
      [0, 1.231, 0.23, 0.337, 0.335],
      [0, 1.282, 0.4, 0.305, 0.304],
      [0, 1.316, 0.56, 0.325, 0.314],
      [0, 1.319, 0.7, 0.335, 0.309],
      [0, 1.301, 0.84, 0.28, 0.289],
      [0, 1.277, 0.949, 0.211, 0.219],
      [0, 1.256, 1.014, 0.11, 0.113],
      [0, 1.25, 1.03, 0.02, 0.028],
    ],
    coat === 1 ? 64 : 32,
    coat === 1 ? 6 : 3,
  );
  sweep(
    (p, f) => [body, neck, clamp((f - 0.04) * 2.4)],
    (p, f, a) => {
      // Narrow crest, fuller lower neck and a shallow jugular groove.
      const crest = sin(a);
      const groove = Math.exp(-50 * (crest + 0.38 - 0.23 * f) ** 2);
      p.x *= 1 - 0.24 * Math.max(0, crest) ** 2 - 0.048 * groove;
      return fur(p).multiplyScalar(1 - 0.13 * groove + 0.09 * crest);
    },
    [
      [0, 1.27, -0.46, 0.23, 0.23],
      [0, 1.4, -0.59, 0.262, 0.373],
      [0, 1.546, -0.712, 0.232, 0.357],
      [0, 1.705, -0.827, 0.193, 0.296],
      [0, 1.854, -0.925, 0.158, 0.246],
      [0, 1.987, -1.044, 0.133, 0.195],
      [0, 2.064, -1.175, 0.114, 0.149],
      [0, 2.106, -1.278, 0.09, 0.103],
      [0, 2.11, -1.34, 0.046, 0.061],
    ],
    28,
    3,
  );

  // Local face coordinates: distance down the nasal bridge and offset towards the brow.
  const face = (x, d, h) => [
    x,
    2.13 - 0.8 * d + 0.6 * h,
    -1.28 - 0.6 * d - 0.8 * h,
  ];
  sweep(
    poll,
    (p, f, a) => {
      const blaze =
        coat === 0 &&
        sin(a) < 0 &&
        Math.abs(p.x + 0.006 * sin(f * 21)) <
          0.012 + 0.022 * Math.exp(-((f - 0.32) ** 2) * 150);
      if (blaze && f > 0.18 && f < 0.85) return ivory;
      const socket = Math.exp(
        -170 * (f - 0.29) ** 2 - 14 * (sin(a) + 0.51) ** 2,
      );
      return shade(hide, 0.98 - 0.22 * sin(a) - 0.42 * socket).lerp(
        new T.Color(coat === 1 ? 0x59545a : 0x332425),
        smooth(f, 0.56, 0.88),
      );
    },
    [
      [-0.066, 0.024, 0.034],
      [0, 0.093, 0.104],
      [0.09, 0.129, 0.148],
      [0.18, 0.136, 0.157],
      [0.246, 0.12, 0.145],
      [0.327, 0.1, 0.118],
      [0.44, 0.084, 0.094],
      [0.53, 0.086, 0.088],
      [0.585, 0.105, 0.095],
      [0.638, 0.099, 0.083],
      [0.674, 0.076, 0.062],
      [0.685, 0.045, 0.033],
    ].map(([d, r, h]) => [...face(0, d, 0), r, h]),
    32,
    3,
  );
  for (const s of sides) {
    oval(
      poll,
      shade(hide, 0.82),
      ...face(s * 0.077, 0.198, -0.077),
      0.069,
      0.136,
      0.116,
      16,
    );
    // Supraorbital ridge, dark eyelid and horizontal pupil.
    sweep(poll, shade(hide, 1.1), [
      [...face(s * 0.114, 0.144, 0.043), 0.009],
      [...face(s * 0.128, 0.168, 0.082), 0.019, 0.015],
      [...face(s * 0.104, 0.205, 0.11), 0.012],
      [...face(s * 0.087, 0.291, 0.081), 0.003],
    ]);
    oval(poll, 0x312427, ...face(s * 0.119, 0.195, 0.077), 0.022, 0.027, 0.04);
    oval(poll, 0x58331d, ...face(s * 0.131, 0.195, 0.079), 0.015, 0.019, 0.029);
    oval(poll, ink, ...face(s * 0.144, 0.195, 0.079), 0.005, 0.01, 0.021);
    oval(
      poll,
      0xfff4de,
      ...face(s * 0.149, 0.186, 0.082),
      0.003,
      0.005,
      0.005,
      6,
    );
    sweep(poll, 0x554447, [
      [...face(s * 0.067, 0.535, 0.043), 0.009],
      [...face(s * 0.079, 0.575, 0.055), 0.031, 0.036],
      [...face(s * 0.076, 0.604, 0.057), 0.033, 0.039],
      [...face(s * 0.068, 0.632, 0.039), 0.013],
    ]);
    oval(poll, ink, ...face(s * 0.092, 0.591, 0.069), 0.023, 0.028, 0.022);
    cord(
      poll,
      ink,
      0.005,
      [
        [0.09, 0.53, -0.028],
        [0.099, 0.61, -0.022],
        [0.077, 0.662, -0.018],
        [0, 0.687, -0.014],
      ].map(([x, d, h]) => face(s * x, d, h)),
    );
    sweep(
      poll,
      (p, f, a) => {
        const inside = smooth(sin(a), 0.45, 1) * sin(PI * f);
        p.z += 0.043 * inside;
        return shade(hide, 1 - 0.77 * f).lerp(new T.Color(0x442b2c), inside);
      },
      [
        [s * 0.066, 2.146, -1.288, 0.031],
        [s * 0.078, 2.213, -1.307, 0.045, 0.038],
        [s * 0.094, 2.282, -1.336, 0.034, 0.027],
        [s * 0.11, 2.347, -1.357, 0.003],
      ],
      12,
      3,
    );
    // Cheekpiece, bit ring, browband and slack reins.
    cord(poll, leather, 0.012, [
      [s * 0.069, 2.213, -1.26],
      face(s * 0.143, 0.136, -0.02),
      face(s * 0.148, 0.24, 0),
      face(s * 0.109, 0.363, 0.012),
      face(s * 0.098, 0.53, -0.022),
    ]);
    oval(poll, brass, ...face(s * 0.151, 0.136, -0.02), 0.009, 0.016, 0.016);
    cord(
      poll,
      brass,
      0.004,
      [
        [0.207, -0.021],
        [0.205, 0.011],
        [0.245, 0.016],
        [0.247, -0.016],
        [0.207, -0.021],
      ].map(([d, h]) => face(s * 0.155, d, h)),
    );
    cord(poll, leather, 0.009, [
      face(s * 0.141, 0.13, -0.022),
      face(s * 0.153, 0.195, -0.091),
      face(s * 0.133, 0.253, -0.159),
      face(0, 0.293, -0.185),
    ]);
    const bit = face(s * 0.107, 0.53, -0.025);
    cord(
      poll,
      brass,
      0.005,
      Array.from({ length: 13 }, (_, i) => [
        bit[0],
        bit[1] + 0.032 * cos((i * PI) / 6),
        bit[2] + 0.032 * sin((i * PI) / 6),
      ]),
    );
    cord((p, f) => [poll, body, f], leather, 0.008, [
      bit,
      [s * 0.19, 1.58, -1.3],
      [s * 0.252, 1.63, -0.94],
      [s * 0.24, 1.81, -0.57],
      [s * 0.119, 1.99, -0.24],
    ]);
    cord(body, leather, 0.008, [
      [s * 0.119, 1.99, -0.24],
      [s * 0.102, 1.86, -0.183],
      [0, 1.718, -0.203],
    ]);
  }
  for (const [d, w, h] of [
    [0.109, 0.14, 0.158],
    [0.458, 0.092, 0.099],
  ]) {
    const loop = Array.from({ length: 21 }, (_, i) =>
      face(w * cos((i * PI) / 10), d, h * sin((i * PI) / 10)),
    );
    cord(poll, leather, 0.014, loop);
    cord(
      poll,
      brass,
      0.004,
      loop.slice(0, 11).map(([x, y, z]) => [x, y + 0.009, z - 0.009]),
      5,
    );
  }

  // Overlapping tapered locks follow the crest and sweep over the left shoulder.
  for (let i = 0; i < 56; i++) {
    const q = i / 55,
      wave = sin(i * 0.66),
      y = 2.207 - 0.546 * q ** 1.72 + 0.012 * wave,
      z = -1.295 + 0.868 * q;
    const l = 0.202 + 0.073 * sin(q * PI) + 0.046 * wave + 0.033 * cos(2.4 * i),
      x = (0.114 + 0.174 * q + 0.013 * wave) * (i % 6 ? -1 : 1),
      drift = 0.13 + 0.038 * cos(i * 0.63) - 0.077 * q;
    sweep(
      (p, f) => [neck, fringe, f * (0.75 + 0.19 * wave)],
      (p, f, a) => shade(mane, 0.75 + 0.61 * f + 0.28 * cos(i * 4 + a)),
      [
        [0, y - 0.072, z, 0.035],
        [x * 0.14, y, z, 0.033],
        [x * 0.69, y - 0.031, z + drift * 0.32, 0.027],
        [x, y - l * 0.5, z + drift * 0.67, 0.019],
        [x * 1.08, y - l * 0.82, z + drift * 0.76, 0.011],
        [x * 1.14, y - l, z + drift, 0.001],
      ],
      6,
    );
  }
  for (let i = -4; i <= 4; i++) {
    sweep(
      poll,
      shade(mane, 1 + 0.35 * sin(i * 4)),
      [
        [i * 0.009, 2.197, -1.304, 0.025],
        [i * 0.013, 2.202, -1.397, 0.021],
        [...face(i * 0.014 + 0.023, 0.182 + 0.034 * cos(i), 0.17), 0.001],
      ],
      6,
    );
  }
  for (let i = 0; i < 36; i++) {
    const r = 0.084 * Math.sqrt((i + 1) / 36),
      x = r * sin(i * 2.4),
      z = r * cos(i * 2.4),
      curl = 0.029 * cos(i * 3.7);
    sweep(
      (p, f) => [tail, tip, smooth(f, 0.23, 0.86 + curl * 4)],
      (p, f, a) => shade(mane, 0.63 + f * 0.69 + 0.25 * sin(i + 2 * a)),
      [
        [x * 0.45, 1.486, 0.913, 0.053],
        [x * 0.72, 1.457, 1.045 + z * 0.6, 0.042],
        [x, 1.264, 1.133 + z, 0.036],
        [x + curl * 0.4, 0.985, 1.16 + z, 0.035],
        [x * 1.22 - curl, 0.72, 1.167 + z * 1.23, 0.03],
        [x * 1.28, 0.53 + curl, 1.218 + z * 1.36, 0.021],
        [x * 1.44 + curl, 0.33 + 0.092 * sin(i) + r, 1.269 + z * 1.64, 0.001],
      ],
      7,
      3,
    );
  }

  // Curved wool pad, piping, girth and raised leather cantle.
  for (let i = -12; i <= 12; i++) {
    const a = i * 0.102;
    const x = 0.365 * sin(a),
      y = 1.225 + 0.372 * cos(a);
    const length = 0.33 - 0.045 * a ** 4;
    sweep(
      body,
      Math.abs(i) === 12 ? brass : 0x5c2122,
      [
        [x, y + 0.069, -length, 0.026],
        [x, y, 0, 0.026],
        [x, y + 0.002, length, 0.026],
      ],
      8,
    );
  }
  for (const s of sides) {
    cord(
      body,
      brass,
      0.009,
      Array.from({ length: 25 }, (_, i) => {
        const a = (i - 12) * 0.102;
        return [
          0.365 * sin(a),
          1.225 + 0.372 * cos(a) + (s < 0 ? 0.069 : 0.002),
          s * (0.352 - 0.045 * a ** 4),
        ];
      }),
    );
    oval(body, leather, s * 0.316, 1.407, -0.019, 0.066, 0.202, 0.197, 16);
    cord(body, edge, 0.018, [
      [s * 0.22, 1.576, -0.07],
      [s * 0.383, 1.41, -0.105],
      [s * 0.384, 1.12, -0.135],
      [s * 0.361, 1.013, -0.146],
    ]);
    cord(body, brass, 0.011, [
      [s * 0.361, 1.013, -0.146],
      [s * 0.422, 0.898, -0.146],
      [s * 0.29, 0.898, -0.146],
      [s * 0.361, 1.013, -0.146],
    ]);
    for (let j = -2; j <= 2; j++)
      oval(body, brass, s * 0.382, 1.418, j * 0.053, 0.009, 0.012, 0.012, 6);
  }
  for (const z of [-0.234, -0.201, -0.168])
    cord(
      body,
      leather,
      0.024,
      Array.from({ length: 17 }, (_, i) => [
        0.348 * cos((i * PI) / 16),
        1.236 - 0.382 * sin((i * PI) / 16),
        z,
      ]),
    );
  sweep(
    body,
    (p, f, a) => (Math.abs(sin(a)) < 0.22 ? edge : leather),
    [
      [0, 1.656, -0.251, 0.16, 0.058],
      [0, 1.661, -0.202, 0.223, 0.081],
      [0, 1.604, -0.101, 0.203, 0.057],
      [0, 1.597, 0, 0.206, 0.05],
      [0, 1.611, 0.14, 0.247, 0.062],
      [0, 1.665, 0.226, 0.239, 0.077],
      [0, 1.687, 0.268, 0.193, 0.05],
    ],
    20,
    3,
  );

  const legs = [];
  for (const s of sides)
    for (const front of [true, false]) {
      const x = s * 0.184,
        z = front ? -0.626 : 0.727;
      const upperZ = front ? -0.548 : 0.452,
        kneeZ = front ? -0.657 : 0.81;
      const upper = joint(body, x, 1.025, upperZ);
      const lower = joint(upper, x, 0.594, kneeZ);
      const foot = joint(lower, x, 0.19, z);
      legs.push({
        s,
        front,
        z,
        upperZ,
        upper,
        lower,
        foot,
        a: hypot(0.431, kneeZ - upperZ),
        b: hypot(0.404, z - kneeZ),
        restA: atan2(upperZ - kneeZ, 0.431),
        restB: atan2(kneeZ - z, 0.404),
      });
      const sock = coat === 0 && s > 0 !== front;
      function legSkin(p) {
        if (p.y > 1.025)
          return [upper, front ? body : loin, smooth(p.y, 1.025, 1.43)];
        if (p.y > 0.38) return [upper, lower, clamp((0.655 - p.y) * 8.3)];
        return [lower, foot, clamp((0.24 - p.y) * 10)];
      }
      const muscle = front
        ? [
            [1.571, -0.479, 0.034, 0.06],
            [1.436, -0.537, 0.101, 0.174],
            [1.283, -0.614, 0.132, 0.202],
            [1.161, -0.626, 0.136, 0.18],
            [1.057, -0.567, 0.109, 0.146],
            [0.986, upperZ, 0.091, 0.129],
            [0.883, -0.592, 0.079, 0.099],
            [0.76, -0.634, 0.057, 0.066],
          ]
        : [
            [1.563, 0.639, 0.056, 0.098],
            [1.428, 0.686, 0.139, 0.224],
            [1.272, 0.698, 0.174, 0.297],
            [1.144, 0.667, 0.164, 0.323],
            [1.026, 0.609, 0.129, 0.258],
            [0.946, 0.607, 0.114, 0.179],
            [0.848, 0.664, 0.089, 0.127],
            [0.735, 0.748, 0.062, 0.084],
          ];
      sweep(
        legSkin,
        (p, f, a) => {
          // Separate the trailing tendon from the cannon; mark the muscle
          // division running diagonally from hip to stifle.
          const tendon =
            Math.exp(-52 * (sin(a) - 0.45) ** 2) *
            smooth(p.y, 0.23, 0.3) *
            (1 - smooth(p.y, 0.49, 0.58));
          const crease = front
            ? 0
            : Math.exp(
                -155 * (p.z - 0.66 * p.y + 0.05) ** 2 - 19 * (p.y - 1.17) ** 2,
              );
          p.x -= (p.x - x) * (0.14 * tendon + 0.058 * crease);
          if (sock && p.y < 0.265 + 0.025 * sin(p.x * 87)) return ivory;
          return fur(p)
            .lerp(
              new T.Color(coat === 1 ? 0x615b58 : 0x261d1b),
              1 - smooth(p.y, 0.4, 0.96),
            )
            .multiplyScalar(1 - 0.24 * tendon - 0.17 * crease);
        },
        [
          ...muscle,
          [0.663, kneeZ, 0.053, front ? 0.059 : 0.078],
          [0.615, kneeZ, 0.058, front ? 0.071 : 0.092],
          [0.54, kneeZ, 0.05, 0.061],
          [0.46, kneeZ * 0.7 + z * 0.3, 0.038, 0.048],
          [0.289, z, 0.037, 0.044],
          [0.229, z, 0.046, 0.055],
          [0.19, z, 0.055, 0.061],
          [0.146, z - 0.022, 0.045, 0.052],
          [0.086, z - 0.054, 0.062, 0.065],
        ].map(([y, d, w, r]) => [x, y, d, w, r]),
        coat === 1 ? 32 : 20,
        coat === 1 ? 4 : 3,
      );
      sweep(
        foot,
        (p, f, a, at) => {
          // Keep the shoe horizontal rather than tilting with the hoof wall.
          if (at.y < 0.02) p.y = at.y;
          if (at.y < 0.01) return 0x201e1c;
          return shade(
            sock ? 0x947c62 : 0x413736,
            1.23 - 0.7 * f + 0.11 * cos(7 * a),
          );
        },
        [
          [x, 0.115, z - 0.046, 0.052, 0.053],
          [x, 0.103, z - 0.05, 0.064, 0.067],
          [x, 0.089, z - 0.056, 0.065, 0.072],
          [x, 0.013, z - 0.077, 0.079, 0.094],
          [x, 0.009, z - 0.077, 0.08, 0.095],
          [x, 0, z - 0.077, 0.077, 0.091],
        ],
        16,
        1,
      );
    }
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(bones, 4));
  geometry.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  geometry.computeVertexNormals();
  return { geometry, joints, body, neck, poll, loin, tail, tip, fringe, legs };
}

export function horse(coat = 0) {
  if (!models.has(coat)) models.set(coat, sculpt(coat));
  const { geometry, joints, body, neck, poll, loin, tail, tip, fringe, legs } =
    models.get(coat);
  const root = new T.Group(),
    mesh = new T.SkinnedMesh(geometry, material);
  const rig = joints.map(() => new T.Bone());
  joints.forEach(({ parent, center }, i) => {
    rig[i].position.copy(center);
    if (parent !== null) rig[i].position.sub(joints[parent].center);
    (rig[parent] ?? mesh).add(rig[i]);
  });
  mesh.bind(new T.Skeleton(rig));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2.5);
  root.add(mesh);

  let last,
    phase = 0,
    graze = 0;
  root.userData.animate = (t, speed = 0, grazing = false, onPushOff) => {
    // Run the walk cycle in reverse when backing, without changing facing.
    const v = speed < 0 ? Math.min(2.6, -speed) : speed,
      trot = smooth(v, 2.6, 4.1),
      gallop = smooth(v, 6.4, 8.7);
    const gait = (walk, jog, run) => lerp(lerp(walk, jog, trot), run, gallop);
    const motion = clamp(v / 1.3),
      target = grazing && v < 0.1 ? 1 : 0;
    const dt = last === undefined ? 0 : Math.max(0, t - last);
    const rate = gait(0.56 + v * 0.225, 1.07 + v * 0.09, 1.52 + v * 0.05);
    phase += (last === undefined ? t : dt) * rate * Math.sign(speed);
    phase -= Math.floor(phase);
    graze +=
      (target - graze) * (last === undefined ? 1 : 1 - Math.exp(-dt * 4));
    last = t;
    const beat = tau * phase;
    const duty = gait(0.595, 0.387, 0.225 - 0.04 * smooth(v, 10, 16));
    const reach = Math.min(1.35, (v * duty) / rate);
    // Sink under load, then lift through suspension. Pitch about the saddle
    // so the rider's attachment point only travels vertically.
    const load = beat - PI * duty;
    const nod = gait(-cos(load * 2), -cos(load * 2), -cos(load + 0.83));
    const bounce =
      gait(0.017, 0.043, 0.066) * motion * nod +
      (1 - motion) * 0.005 * sin(t * 2.2);
    const rock =
      motion *
      gait(
        -0.016 * cos(2 * load),
        0.012 * sin(2 * load),
        -0.066 * cos(load + 0.46),
      );
    const seat = 1.647 + bounce;
    root.userData.recovery = gallop * (0.5 + 0.5 * sin(beat - 0.61));
    rig[loin].rotation.x = 0.083 * gallop * sin(load - 0.28);
    const c = cos(rock),
      h = sin(rock);
    rig[body].rotation.x = rock;
    rig[body].position.set(0, seat - 1.647 * c, -1.647 * h);
    rig[neck].rotation.x =
      -graze * (1.597 + 0.008 * sin(3 * t)) -
      motion * gait(0.07, 0.115, 0.36) +
      gait(0.061, 0.028, 0.125) * motion * nod +
      (1 - motion) * (1 - graze) * 0.029 * sin(t * 1.65);
    rig[poll].rotation.x =
      graze * (1.245 + 0.02 * cos(5 * t)) +
      motion * gait(0.116, 0.16, 0.385) -
      0.037 * motion * nod -
      rock * 0.67;
    rig[tail].rotation.set(
      -motion * (0.052 * v + 0.076 * nod) - 0.042 * sin(t * 2.7),
      0,
      0.13 * sin(t * 2.15) + 0.069 * motion * sin(beat),
    );
    rig[tip].rotation.set(
      0.082 * sin(t * 3.1) + motion * 0.17 * sin(beat - 0.8),
      0,
      0.24 * sin(t * 2.15 - 1.1),
    );
    rig[fringe].rotation.set(
      motion * (0.083 * sin(beat - 0.7) - 0.024 * v) + 0.023 * cos(t * 2.1),
      0.036 * motion * cos(beat),
      0.048 * motion * sin(beat - 0.3),
    );

    // Constant-speed stance, then a lifted return arc. Solve each knee/hock
    // in the sagittal plane, letting the shoulder or stifle take up overreach.
    for (const {
      s,
      front,
      z,
      upperZ,
      upper,
      lower,
      foot,
      a,
      b,
      restA,
      restB,
    } of legs) {
      const offset =
        (front ? 0 : gait(0.25, 0.5, 0.39)) +
        (s > 0 ? lerp(0.5, 0.165, gallop) : 0);
      const cycle = (phase + offset) % 1;
      const swing = clamp((cycle - duty) / (1 - duty));
      const lift = sin(PI * swing) ** 2 * motion;
      // Match horizontal velocity at both ends of swing. Fold early, then
      // open the pastern and reach forward before the hoof lands flat.
      const edgeTime = swing * (1 - swing);
      const roll = edgeTime * (1 - 2 * swing) * Math.exp(-10 * edgeTime);
      const stride =
        (s < 0 ? -0.055 : 0.055) * gallop +
        reach *
          (cycle < duty
            ? cycle / duty - 0.5
            : 0.5 - smooth(swing, 0, 1) + (roll * (1 - duty)) / duty);
      if (!front && speed > 3 && cycle >= duty && cycle - duty < dt * rate)
        onPushOff?.(s * 0.184, z + stride);
      const fold = 1 - smooth(swing, 0.35, 0.82);
      const pitch = lift * lerp(0.21, -gait(0.53, 0.98, 1.39), fold);
      const rise = lift * gait(0.116, 0.228, 0.418) * (front ? 1 : 0.87);
      // Transform the ground-relative target back into the pitching body.
      const y = 1.647 + c * (0.19 + rise - seat) + h * (z + stride);
      const depth = c * (z + stride) - h * (0.19 + rise - seat);
      const shift = (depth - z) * (front ? 0.39 : 0.49);
      const dz = upperZ + shift - depth;
      const limit = Math.sqrt((a + b) ** 2 - dz ** 2 - 0.002);
      const extension = 1.025 - y;
      const dy =
        Math.min(extension, limit) -
        0.009 * clamp(1 - Math.abs(extension - limit) / 0.036) ** 2;
      rig[upper].position.set(s * 0.184, y + dy, upperZ + shift);
      const dist = hypot(dy, dz),
        bend = front ? 1 : -1;
      const angle =
        atan2(dz, dy) +
        bend * acos((dist * dist + a * a - b * b) / (2 * dist * a));
      const shin =
        atan2(dz, dy) -
        bend * acos((dist * dist + b * b - a * a) / (2 * dist * b));
      rig[upper].rotation.x = angle - restA;
      rig[lower].rotation.x = shin - restB - rig[upper].rotation.x;
      rig[foot].rotation.x = pitch - rock - shin + restB;
    }
    return seat;
  };
  root.userData.animate(0);
  last = undefined;
  return root;
}
