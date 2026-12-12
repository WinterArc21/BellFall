const { PI, sin, cos, hypot, atan, abs } = Math;
const sides = [-1, 1];
const oak = 0x966951,
  ash = 0xd29a63,
  iron = 0x352b31,
  gold = 0xefad49;
const limestone = 0xffe5be,
  granite = 0xc8b6ad;

export function architecture({ add, box, block, rand, pick }) {
  const timber = (...args) => add("wood", ...args);
  const stone = (...args) => add("stone", ...args);

  function house(x, z, y, w, d, h) {
    const tile = pick([0xffb18a, 0xa24832, 0xf39770, 0x52827d, 0x587394]);
    const lime = pick([0xfff4dc, 0xffdfa3, 0xe39576, 0xb4d3c9]);
    const paint = pick([0x669693, 0xba5741, 0x729380, 0x7181a6, ash]);
    const pitch = 0.72 + rand() * 0.48,
      rise = (pitch * d) / 2;
    const top = y + h,
      level = h / 2;
    block(x, z, w + 0.5, d + 0.5, top + rise);
    stone(x, y + level / 2 - 0.3, z, w, level + 0.6, d, granite);
    add("plaster", x, top - level / 2, z, w + 0.24, level, d + 0.24, lime);
    for (const a of [0.24, level, h])
      timber(x, y + a, z, w + 0.48, 0.25, d + 0.48, oak);
    for (const s of sides)
      for (const t of sides)
        timber(x + (s * w) / 2, y + level, z + (t * d) / 2, 0.38, h, 0.38, oak);

    // Facade coordinates: along the wall, above the sill, out toward the street.
    for (let i = 0; i < 4; i++) {
      const yaw = (i * PI) / 2,
        width = i % 2 ? d : w,
        depth = i % 2 ? w : d;
      const wall = (kind, u, v, out, a, b, c, color, tilt = 0) => {
        const normal = depth / 2 + out;
        add(
          kind,
          x + cos(yaw) * u + sin(yaw) * normal,
          y + v,
          z - sin(yaw) * u + cos(yaw) * normal,
          a,
          b,
          c,
          color,
          yaw,
          tilt,
        );
      };
      for (const s of sides) {
        wall(
          "wood",
          s * width * 0.16,
          level * 1.5,
          0.15,
          0.17,
          level,
          0.16,
          oak,
        );
        wall(
          "wood",
          s * width * 0.395,
          level * 1.5,
          0.14,
          0.16,
          hypot(width * 0.17, level),
          0.15,
          oak,
          -s * atan((width * 0.17) / level),
        );
        wall(
          "wood",
          s * width * 0.39,
          level - 0.27,
          0.1,
          0.22,
          0.55,
          0.27,
          oak,
        );
      }
      for (const u of [-width * 0.265, width * 0.265]) {
        const v = level * 1.5;
        wall("wood", u, v, 0.19, 1.13, 1.62, 0.16, oak);
        wall(
          "box",
          u,
          v,
          0.28,
          0.89,
          1.37,
          0.04,
          rand() < 0.68 ? 0xffbd63 : 0x383344,
        );
        wall("box", u, v, 0.32, 0.065, 1.4, 0.06, iron);
        wall("box", u, v + 0.17, 0.32, 0.91, 0.07, 0.06, iron);
        wall("wood", u, v - 0.8, 0.29, 1.37, 0.12, 0.45, ash);
        for (const s of sides)
          wall("wood", u + s * 0.75, v, 0.19, 0.36, 1.44, 0.12, paint);
        wall("box", u, level * 0.53, 0.03, 0.75, 1.14, 0.12, 0x382f38);
        wall("stone", u, level * 0.53 + 0.62, 0.08, 1, 0.18, 0.24, limestone);
      }
      if (i % 2) {
        wall("wood", 0, 1.15, 0.04, 1.64, 2.3, 0.18, oak);
        wall("wood", 0, 1.07, 0.15, 1.29, 2.14, 0.09, ash);
        for (const v of [0.42, 1.76])
          wall("box", -0.23, v, 0.21, 0.85, 0.08, 0.05, iron);
        wall("box", 0.41, 1.04, 0.24, 0.11, 0.14, 0.1, gold);
        wall("wood", 0, h + rise / 2, 0.16, 0.21, rise, 0.16, oak);
        for (const s of sides)
          wall(
            "wood",
            (s * d) / 4,
            h + rise / 2,
            0.19,
            hypot(d / 2, rise),
            0.32,
            0.23,
            oak,
            -s * atan(pitch),
          );
        wall("wood", 0, h + rise * 0.38, 0.27, 0.94, 1.01, 0.18, oak);
        wall("box", 0, h + rise * 0.38, 0.37, 0.68, 0.77, 0.05, 0xffb158);
      }
    }

    // Stepped infill hidden behind the bargeboards.
    for (let i = 0; i < 12; i++)
      add(
        "plaster",
        x,
        top + (rise * (i + 0.5)) / 12,
        z,
        w + 0.24,
        rise / 12,
        d * (1 - i / 12),
        lime,
      );
    const run = d / 2 + 0.47;
    for (const s of sides) {
      add(
        "roof",
        x,
        top + rise - (run * pitch) / 2,
        z + (s * run) / 2,
        w + 0.93,
        0.27,
        hypot(run, run * pitch),
        tile,
        0,
        0,
        s * atan(pitch),
      );
      timber(
        x,
        top - 0.47 * pitch - 0.08,
        z + s * run,
        w + 0.95,
        0.25,
        0.15,
        oak,
      );
    }
    add("roof", x, top + rise + 0.1, z, w + 1, 0.26, 0.38, tile);
    if (abs(x) > 300 && h > 7) {
      const u = x + w * 0.27,
        v = z + d * 0.27;
      add("masonry", u, y + h * 0.61, v, 3.6, h * 1.22, 3.6, granite);
      add("tower", u, y + h * 1.22, v, 4, 0.58, 4, oak);
      add("slate", u, y + h * 1.22 + 2.5, v, 4.7, 5, 4.7, tile);
      for (let j = 0; j < 6; j++)
        add(
          "light",
          u + 1.78 * cos((j * PI) / 3),
          top + 0.34,
          v + 1.78 * sin((j * PI) / 3),
          0.1,
          1,
          0.52,
          0xffb158,
          (-j * PI) / 3,
        );
    } else if (abs(x) > 300 && w > 7.5) {
      for (const s of sides) {
        const u = x + s * w * 0.24,
          v = z + d * 0.34;
        add("plaster", u, top + rise * 0.31, v, 1.68, rise * 0.88, 1.56, lime);
        add(
          "roof",
          u,
          top + rise * 0.73,
          v,
          2.16,
          0.25,
          2.14,
          tile,
          0,
          0,
          0.25,
        );
        timber(u, top + rise * 0.34, v + 0.8, 1.12, 1.13, 0.12, oak);
        box(u, top + rise * 0.34, v + 0.89, 0.8, 0.82, 0.08, 0xffbd63);
      }
    }
    const chimney = x + pick(sides) * w * 0.28;
    stone(chimney, top + rise, z + 0.78, 0.83, 3.1, 0.78, 0xd39980);
    stone(chimney, top + rise + 1.5, z + 0.78, 1, 0.25, 0.95, granite);
  }

  function tower(x, y, z, r, h, roof = 0x7191b5) {
    const top = y + h,
      tall = h > r * 6;
    const height = r * (tall ? 4.3 : 2.45) * (0.86 + rand() * 0.3);
    const drum = (kind, at, radius, thickness, color) =>
      add(kind, x, at, z, radius * 2, thickness, radius * 2, color);
    drum("masonry", y + h / 2, r, h, pick([limestone, 0xffeed6, 0xe1d0c7]));
    drum("masonry", y + r * 0.38, r * 1.09, r * 0.78, granite);
    drum("tower", y + r * 0.8, r * 1.11, r * 0.12, limestone);
    drum("tower", top - r, r * 1.045, r * 0.12, granite);
    drum("masonry", top - r * 0.08, r * 1.13, r * 0.32, limestone);
    drum("tower", top + r * 0.08, r * 1.19, r * 0.07, gold);
    // Center each opening on a flat of the twelve-sided shaft.
    for (let j = 0; j < 12; j++) {
      const a = ((j + 0.5) * PI) / 6;
      const detail = (v, distance, w, b, d, c) =>
        box(
          x + sin(a) * distance * r,
          top - v * r,
          z + cos(a) * distance * r,
          w * r,
          b * r,
          d * r,
          c,
          a,
        );
      detail(0.32, 1.02, 0.17, 0.26, 0.19, granite);
      detail(0.65, 0.96, 0.21, 0.56, 0.065, iron);
      if (j % 3) detail(0.66, 0.999, 0.12, 0.45, 0.025, 0xffbe63);
      if (j % 2 && h > r * 3.4) detail(2.1, 0.98, 0.12, 0.57, 0.07, iron);
    }
    drum("slate", top + height / 2 + 0.1 * r, r * 1.23, height, roof);
    drum("slate", top + 0.53 * r, r * 1.39, r * 0.92, roof);
    if (tall) {
      drum("tower", top + height * 0.69, r * 0.48, r * 0.15, gold);
      drum("slate", top + height * 0.87, r * 0.56, height * 0.38, roof);
    }
    const apex = top + height * (tall ? 1.06 : 1) + 0.06 * r;
    drum("spire", apex + r * 0.24, r * 0.087, r, gold);
    drum("rock", apex, r * 0.14, r * 0.29, gold);
    block(x, z, r * 2, r * 2, top + r * 2, y - 0.4);
  }

  function marketArch() {
    for (const s of sides) {
      const x = s * 5.75;
      stone(x, 11, 33, 1.92, 6, 2.3, limestone);
      for (const y of [8.35, 9, 13.56, 13.92])
        stone(x, y, 33, 2.42, y === 8.35 ? 0.7 : 0.31, 2.73, granite);
      block(x, 33, 1.98, 2.73, 14.1);
      for (const t of sides) {
        box(x, 11.75, 33 + t * 1.19, 1.08, 3.12, 0.08, 0xa12a34);
        for (const edge of sides)
          box(x + edge * 0.49, 11.75, 33 + t * 1.24, 0.045, 3.12, 0.03, gold);
        box(x, 12, 33 + t * 1.26, 0.47, 0.47, 0.04, gold, 0, PI / 4);
      }
    }
    for (let i = 0; i < 21; i++) {
      const a = ((i + 0.5) * PI) / 21,
        key = i === 10;
      stone(
        5.54 * cos(a),
        14.13 + 5.54 * sin(a),
        33,
        key ? 2.16 : 1.64,
        0.95,
        key ? 2.7 : 2.25,
        i % 2 ? limestone : 0xe7c9a1,
        0,
        a,
      );
    }
    // floor() tests the player's feet against base - 1.8.
    block(0, 33, 9.1, 2.25, 20.75, 15.8);
  }

  function stable() {
    marketArch();
    // Three open bays facing the road, with a continuous hayloft.
    const x = -11.65,
      z = 126.7;
    stone(x, 12.05, z, 7.6, 0.18, 12.4, granite);
    timber(-15.3, 14, z, 0.18, 4, 12.1, ash);
    block(-15.3, z, 0.2, 12.1, 16);
    block(x, z, 8.4, 13.1, 19.3, 15.85);
    for (const s of sides) {
      const u = x + 3.65 * s;
      timber(u, 15.94, z, 0.36, 0.36, 12.6, oak);
      add(
        "roof",
        x + 2.08 * s,
        17.6,
        z,
        5.29,
        0.27,
        13.2,
        0xe29878,
        0,
        -s * atan(3.2 / 4.16),
      );
      timber(x + 4.14 * s, 15.93, z, 0.24, 0.29, 13.2, oak);
      for (let i = 0; i <= 3; i++) {
        const v = z - 6 + i * 4;
        timber(u, 14, v, 0.32, 4, 0.32, ash);
        stone(u, 12.38, v, 0.53, 0.76, 0.53, granite);
        block(u, v, 0.5, 0.5, 16);
        for (const y of [12.8, 15.12, 15.75])
          box(u, y, v, 0.35, 0.1, 0.35, iron);
        timber(u - s * 0.56, 15.4, v, 0.19, 1.6, 0.23, oak, 0, (s * PI) / 4);
        for (const t of sides)
          if (i + t >= 0 && i + t <= 3)
            timber(
              u,
              15.37,
              v + t * 0.61,
              0.22,
              1.67,
              0.21,
              oak,
              0,
              0,
              (t * PI) / 4,
            );
        timber(
          x + s * 2.07,
          17.45,
          v,
          5.23,
          0.26,
          0.28,
          ash,
          0,
          -s * atan(3.2 / 4.16),
        );
      }
    }
    timber(x, 19.22, z, 0.38, 0.38, 13.35, oak);
    timber(x, 16.08, z, 7.44, 0.18, 12.15, ash);
    for (let i = 0; i <= 3; i++) {
      const v = z - 6 + i * 4;
      timber(x, 15.91, v, 7.76, 0.31, 0.31, oak);
      timber(x, 17.52, v, 0.26, 3.1, 0.26, oak);
      for (const s of sides)
        timber(x + s, 16.77, v, 0.18, 2.46, 0.18, oak, 0, -s * 0.94);
      for (let j = 0; j < 6; j++)
        timber(x, 12.24 + j * 0.21, v, 7.3, 0.2, 0.12, ash);
      timber(x, 13.48, v, 7.38, 0.16, 0.21, oak);
      block(x, v, 7.3, 0.18, 13.56);
      // Hanging oil lamps under the eaves.
      timber(-7.74, 15.84, v, 0.68, 0.15, 0.14, oak);
      box(-7.57, 15.52, v, 0.07, 0.71, 0.07, iron);
      box(-7.57, 15, v, 0.31, 0.47, 0.31, 0xffc05c);
      for (const y of [14.74, 15.26]) box(-7.57, y, v, 0.42, 0.1, 0.42, iron);
      if (i === 3) continue;
      for (let j = 0; j < 3; j++) {
        const bx = -13.9 + j * 1.38;
        add("plaster", bx, 16.54, v + 2, 1.32, 0.8, 2.8, 0xe3ac49);
        for (const t of sides)
          box(bx, 16.54, v + 2 + t * 0.88, 1.34, 0.83, 0.045, oak);
      }
      for (let j = 0; j < 7; j++)
        timber(-8, 12.8, v + 0.34 + j * 0.23, 0.12, 1.28, 0.22, ash);
      for (const y of [12.35, 13.28])
        timber(-7.91, y, v + 1, 0.12, 0.16, 1.72, oak);
      timber(-7.9, 12.8, v + 1, 0.13, 1.86, 0.14, oak, 0, 0, 1.02);
      block(-8, v + 1, 0.28, 1.72, 13.45);
    }

    function fence(x1, z1, x2, z2, bays) {
      const dx = x2 - x1,
        dz = z2 - z1;
      for (let i = 0; i <= bays; i++) {
        const u = x1 + (dx * i) / bays,
          v = z1 + (dz * i) / bays;
        timber(u, 12.8, v, 0.22, 1.6, 0.22, ash);
        box(u, 13.51, v, 0.24, 0.09, 0.24, iron);
      }
      const w = abs(dx) || 0.14,
        d = abs(dz) || 0.14;
      for (const y of [12.5, 13.18])
        timber(x1 + dx / 2, y, z1 + dz / 2, w, 0.18, d, ash);
      block(x1 + dx / 2, z1 + dz / 2, w, d, 13.6);
    }
    for (const u of [-15.3, -8]) fence(u, 132.98, u, 141.7, 3);
    fence(-15.03, 141.7, -8.27, 141.7, 3);
    fence(16.8, 120.2, 16.8, 142.8, 8);
    for (const v of [120.2, 142.8]) fence(6.2, v, 16.54, v, 4);
    fence(6.2, 120.46, 6.2, 128, 3);
    fence(6.2, 132, 6.2, 142.54, 4);
    fence(6.2, 124.3, 16.55, 124.3, 4);
  }

  return { house, tower, stable };
}
