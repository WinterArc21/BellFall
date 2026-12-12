import * as T from "three";

// Eye line at the origin, facing +Z. Each layer is tinted independently
// so the crowd can share one set of vertices across all complexions.
function layer(draw) {
  const points = [],
    indices = [],
    colors = [];
  const tint = new T.Color();
  function patch(w, h, sample) {
    for (let j = 0; j <= h; j++) {
      for (let i = 0; i <= w; i++) {
        const [x, y, z, color = 0xffffff, value = 1] = sample(i / w, j / h, j);
        const k = points.length / 3;
        points.push(x / 1000, y / 1000, z / 1000);
        tint
          .setHex(color)
          .multiplyScalar(value)
          .toArray(colors, k * 3);
        if (i && j) indices.push(k - w - 2, k - w - 1, k, k - w - 2, k, k - 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  draw(patch);
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

const { sin, cos, PI } = Math;
const sculpt = (jaw, nose) =>
  layer((patch) => {
    // Width, front and rear depths, height, ambient occlusion. The jaw
    // narrows forward to the chin; the brow overhangs the eye sockets.
    const profile = [
      [2, 72, -68, -112, 0.51],
      [32, 89, -19, -105, 0.78],
      [57, 92, 35, -82, 0.95],
      [68, 96, 70, -58, 0.96],
      [77, 94, 93, -24, 1.09],
      [78, 90, 102, -1, 0.72],
      [80, 98, 106, 17, 1],
      [81, 94, 104, 53, 1],
      [71, 78, 88, 89, 0.81],
      [40, 52, 58, 113, 0.75],
      [1, 1, 1, 122, 0.7],
    ];
    patch(20, profile.length - 1, (u, v, j) => {
      const [w, front, rear, y, light] = profile[j];
      const a = 2 * PI * u,
        f = cos(a);
      const z =
        rear < 0
          ? (front - rear + (front + rear) * f) / 2
          : f > 0
            ? front * (1 - 0.68 * (1 - f) ** 2 - 0.32 * (1 - f))
            : rear * f;
      const width = w * (1 + jaw * Math.max(0, 1 - j / 5));
      return [width * sin(a), y, z, j === 4 ? 0xffdfd5 : 0xffffff, light];
    });
    const bridge = [
      [16, -42, 96],
      [18, -36, 113],
      [12, -28, 121],
      [9, 5, 102],
      [12, 18, 98],
    ];
    patch(6, 4, (u, v, j) => {
      const [w, y, z] = bridge[j];
      return [
        w * (2 * u - 1),
        y,
        87 + (z - 87 + (j === 2 ? nose : 0)) * sin(PI * u),
        0xffede3,
        j ? 1 : 0.48,
      ];
    });
    for (const s of [-1, 1]) {
      patch(8, 3, (u, v) => {
        const r = sin(PI * v);
        return [
          s * (76 + 14 * r * cos(2 * PI * u)),
          29 * (2 * v - 1) - 13,
          3 - s * 17 * r * sin(2 * PI * u),
          0xffddcd,
        ];
      });
    }
  });

const expression = (arch, iris, smile) =>
  layer((patch) => {
    for (const s of [-1, 1]) {
      const eye = (u, y, z) => [s * (16 + 33 * u), y + u * 2, 94 - u * 11 + z];
      patch(8, 2, (u, v) => [
        ...eye(u, (v * 13 - 6) * sin(PI * u), 5 * sin(PI * u)),
        0xffebdb,
      ]);
      patch(8, 1, (u, v) => [
        ...eye(u, (5 + 3 * v) * sin(PI * u), 1 + 5 * sin(PI * u)),
        0x351c20,
      ]);
      for (const [r, z, color] of [
        [6, 6, iris],
        [3.9, 7, 0x19121c],
        [1.5, 8, 0xfff8e8],
      ]) {
        patch(8, 1, (u, v) => {
          const glint = r < 2 ? 2 : 0;
          return [
            ...eye(
              0.48 + (s * glint + v * r * sin(2 * PI * u)) / 33,
              glint - 1 + v * r * cos(2 * PI * u),
              z,
            ),
            color,
          ];
        });
      }
      patch(5, 1, (u, v) => [
        s * (13 + 45 * u),
        13 + arch * sin(PI * u) + v * (8 - arch * 0.4 - 4 * u),
        99 - 5 * u - 15 * u * u,
        0x402222,
      ]);
      patch(3, 1, (u, v) => [
        s * (5 + 8 * u),
        -39 + v * 3 * sin(PI * u),
        108 - 9 * u,
        0x733c34,
      ]);
    }
    patch(12, 3, (u, v, j) => {
      const x = 2 * u - 1,
        r = 1 - x * x;
      return [
        25 * x,
        -57 + smile * x * x + r * (v * 13 - 10),
        93 + r * (j === 1 ? 7 : 5),
        [0xc36c60, 0x632c2d, 0x914038, 0xb45d53][j],
      ];
    });
  });

const cut = (part, curl) =>
  layer((patch) => {
    patch(24, 6, (u, v) => {
      const a = u * 2 * PI;
      const fringe = Math.max(0, cos(a)) * part * sin(2 * a + 0.5);
      const t = (1 - v) * (1.95 - 0.88 * cos(a) + 0.11 * sin(4 * a) + fringe);
      const b = a - v * (0.64 + part),
        ridge = cos(11 * a);
      const wave = curl * sin(PI * v) * (1 + 0.45 * cos(8 * a + 12 * v));
      const r = sin(t) * (1 + 0.032 * ridge + wave);
      return [
        92 * r * sin(b),
        14 + 122 * cos(t) + 80 * wave,
        115 * r * cos(b) - 3,
        0xffffff,
        0.86 + 0.23 * ridge + 0.36 * sin(PI * v),
      ];
    });
  });

export const face = sculpt(0, 0);
export const features = expression(5, 0x52352a, 0);
export const hairline = cut(0, 0);

// Mix independently rather than creating a batch for each combination.
export const faces = [face, sculpt(0.32, 6), sculpt(-0.2, -6)];
export const expressions = [
  features,
  expression(9, 0x416454, 4),
  expression(2, 0x465569, -3),
];
export const cuts = [hairline, cut(-0.44, 0.06), cut(0.53, 0.18)];
