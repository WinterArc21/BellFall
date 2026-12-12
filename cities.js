import * as T from "three";
import { ParametricGeometry } from "three/addons/geometries/ParametricGeometry.js";
import { land } from "./landscape.js";

const { sin, cos, PI, abs, hypot, atan2 } = Math;
const turn = 2 * PI,
  sides = [-1, 1];
const silver = 0xe1eee6,
  bark = 0xe7d7bd,
  gold = 0xf0bc61,
  honey = 0xffe6a2;
const ink = 0x303461,
  blue = 0x504790,
  rune = 0x83f6ff;

export function cities(scene, { add, tree, block, rand }) {
  const z0 = -480,
    floor = land(-1600, z0);
  // Only the curved silhouettes need new geometry. Batch these per city so
  // their bounding spheres cull independently of the world's prop chunks.
  const grove = new T.Group(),
    college = new T.Group(),
    stones = new T.Group();
  scene.add(grove, college);
  college.add(stones);
  const batches = new Map(),
    matrix = new T.Object3D();
  const satin = new T.MeshLambertMaterial({ side: T.DoubleSide });
  const lit = new T.MeshBasicMaterial();
  function stamp(shape, x, y, z, w, h, d, c, a = 0, tilt = 0) {
    matrix.position.set(x, y, z);
    matrix.rotation.set(0, -a, tilt);
    matrix.scale.set(w, h, d);
    matrix.updateMatrix();
    if (!batches.has(shape)) batches.set(shape, []);
    batches.get(shape).push([matrix.matrix.clone(), c]);
  }
  function flush(group, luminous) {
    for (const [shape, items] of batches) {
      const mesh = new T.InstancedMesh(
        shape,
        shape === luminous ? lit : satin,
        items.length,
      );
      items.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, new T.Color(c));
      });
      group.add(mesh);
    }
    batches.clear();
  }
  const hoop = new T.TorusGeometry(1, 0.021, 5, 40).rotateX(PI / 2);
  function ring(x, y, z, r, color) {
    stamp(hoop, x, y, z, r, r, r, color);
  }
  function bed(x, z, r, flowers) {
    add("rock", x, floor + 0.12, z, r * 2, 1.3, r * 2, 0x557a43, x);
    for (let j = 0; j < 10; j++) {
      const a = j * 2.4,
        u = x + cos(a) * r * 0.64,
        v = z + sin(a) * r * 0.64;
      const h = 0.43 + rand() * 0.55;
      add(
        "rock",
        u,
        floor + 0.35,
        v,
        0.83,
        h,
        0.8,
        j % 2 ? 0x699941 : 0x94ac4f,
        a,
      );
      add(
        "rock",
        u,
        floor + 0.35 + h * 0.46,
        v,
        0.4,
        0.43,
        0.38,
        flowers[j % flowers.length],
        a,
      );
    }
  }

  // Silverbough. Fluted living columns open into roots below and boughs above.
  const trunk = new ParametricGeometry(
    (u, t, p) => {
      const a = u * turn,
        r =
          (1 - t * 0.75 + 0.5 * (1 - t) ** 12) *
          (1 + 0.08 * cos(9 * a + t * 12));
      p.set(r * cos(a) + 0.35 * sin(7 * t), t, r * sin(a));
    },
    36,
    20,
  );
  const bough = new ParametricGeometry(
    (u, t, p) => {
      const a = u * turn,
        r = 1 - 0.82 * t;
      p.set(t * t + 0.09 * r * cos(a), t - 0.06 * t * r * cos(a), r * sin(a));
    },
    8,
    9,
  );
  const root = new ParametricGeometry(
    (u, t, p) => {
      const a = u * turn,
        r = 0.25 + 0.75 * t;
      p.set(
        (1 - t) ** 3 + 0.14 * r * cos(a),
        t + 0.16 * (1 - t) * cos(a),
        r * sin(a),
      );
    },
    8,
    9,
  );
  // Creased leaves curl upward at the tips. The second whorl covers the seams.
  const leaf = new ParametricGeometry(
    (u, t, p) => {
      const v = 2 * u - 1;
      p.set(
        t,
        (1 - t) ** 2 + 0.12 * t ** 8 - abs(v) * 0.14 * sin(PI * t),
        v * sin(PI * t),
      );
    },
    4,
    10,
  );
  const halos = [];
  function lamp(x, y, z, s = 1) {
    add("glow", x, y, z, 0.65 * s, 1.45 * s, 0.65 * s, honey);
    add("spire", x, y + s * 0.69, z, 0.69 * s, 0.54 * s, 0.69 * s, gold);
    halos.push(x, y, z);
  }
  function pavilion(x, y, z, r, h) {
    add("tower", x, y + h / 2, z, 1.56 * r, h, 1.56 * r, 0x3e625a);
    ring(x, y + 0.3, z, r, gold);
    for (let j = 0; j < 12; j++) {
      const a = (j * turn) / 12,
        u = x + r * cos(a),
        v = z + r * sin(a);
      add("box", u, y + h / 2, v, 0.24, h, 0.25, silver, -a);
      add(
        "light",
        x + r * 0.78 * cos(a),
        y + h * 0.53,
        z + r * 0.78 * sin(a),
        0.14,
        h * 0.62,
        0.65,
        honey,
        -a,
      );
      stamp(
        leaf,
        x,
        y + h,
        z,
        r * 1.78,
        r * 1.86,
        r * 0.7,
        j % 2 ? 0x248e73 : 0x12685f,
        a,
      );
      stamp(
        leaf,
        x,
        y + h + r * 0.65,
        z,
        r * 1.22,
        r * 1.73,
        r * 0.6,
        0x52b985,
        a + PI / 12,
      );
    }
    ring(x, y + h, z, r * 1.24, gold);
    add("spire", x, y + h + r * 2.25, z, 0.9, r * 1.52, 0.9, gold);
    lamp(x, y + h + r * 3, z, 0.85);
  }
  const blooms = [0xff9cbf, 0xf9e4bf, 0xad83e3];
  function haven(x, z, y, h, side) {
    stamp(trunk, x, floor - 1, z, 3.8, h, 3.8, bark);
    block(x, z, 8, 8, floor + h * 0.7);
    for (let j = 0; j < 10; j++) {
      const a = (j * turn) / 10,
        dx = cos(a),
        dz = sin(a),
        r = 11 + rand() * 6;
      stamp(
        root,
        x,
        floor - 0.5,
        z,
        9 + rand() * 3,
        8 + rand() * 4,
        1.6,
        j % 2 ? silver : bark,
        a,
      );
      stamp(bough, x, floor + 3, z, 10.2, y - floor - 3, 1.06, bark, a);
      const top = floor + h * (0.73 + 0.25 * rand());
      stamp(bough, x, top - 25, z, r, 25, 1.8, silver, a);
      for (let k = 0; k < 5; k++) {
        const u = x + r * dx + rand() * 10 - 5,
          v = z + r * dz + rand() * 10 - 5;
        add(
          "rock",
          u,
          top + rand() * 5,
          v,
          13 + rand() * 6,
          7 + rand() * 5,
          14,
          [0x397959, 0x63a460, 0x94be62, 0x4a9567, 0xc1d778][k],
          a,
        );
      }
      bed(x + dx * 7, z + dz * 7, 1.85, blooms);
    }
    add("tower", x, y - 0.58, z, 22, 1.16, 22, 0x7a5645);
    block(x, z, 19, 19, y, y - 1.16);
    for (const dy of [-1, -0.26, 0.58, 1.46])
      ring(x, y + dy, z, 11.14, dy === -1 ? gold : silver);
    for (let j = 0; j < 48; j++) {
      const a = (j * turn) / 48,
        u = x + 11.16 * cos(a),
        v = z + 11.16 * sin(a);
      for (const s of sides)
        add(
          "box",
          u,
          y + 0.75,
          v,
          0.11,
          1.96,
          0.12,
          silver,
          -a + PI / 2,
          s * 0.72,
        );
      if (j % 3 === 0) {
        add("spire", u, y + 1.6, v, 0.39, 1, 0.39, gold);
        lamp(u, y - 2, v);
      } else {
        const length = 2 + Math.floor(rand() * 7);
        for (let k = 0; k < length; k++)
          add(
            "rock",
            u + 0.22 * sin(k),
            y - 0.6 - k * 0.46,
            v,
            0.94 - k * 0.06,
            0.83,
            0.77,
            k === length - 1 ? blooms[j % 3] : k % 2 ? 0x618a39 : 0x87a94c,
            a,
          );
      }
    }
    pavilion(x - side * 5.4, y, z + 4, 2.75, 5.2);
    pavilion(x + side * 6, y, z - 2, 2.3, 7);
    if (h > 65) {
      add("tower", x, y + 14, z, 16, 0.86, 16, 0x815641);
      ring(x, y + 14.5, z, 8, gold);
      pavilion(x, y + 14.4, z, 5.2, 6);
    }
  }
  function crossing(x, z, y, alongZ, span) {
    const yaw = alongZ ? -PI / 2 : 0;
    function beam(k, u, h, v, w, b, d, c, a = 0) {
      add(
        k,
        x + (alongZ ? -v : u),
        y + h,
        z + (alongZ ? u : v),
        w,
        b,
        d,
        c,
        yaw,
        a,
      );
    }
    const n = 18,
      step = span / n;
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) * step - span / 2,
        t = (u * 2) / span;
      const height = 2.4 * (1 - t * t),
        slope = atan2(-9.6 * t, span);
      const len = step / cos(slope) + 0.04;
      beam("wood", u, height - 0.26, 0, len, 0.53, 4, 0xac7251, slope);
      block(
        x + (alongZ ? 0 : u),
        z + (alongZ ? u : 0),
        alongZ ? 4 : step,
        alongZ ? step : 4,
        y + height,
        y + height - 0.6,
      );
      for (const s of sides) {
        const v = s * 1.89;
        beam("box", u, height + 1.57, v, len, 0.18, 0.19, silver, slope);
        beam("box", u, height - 0.38, v, len, 0.23, 0.25, gold, slope);
        const arch = height - 1 - 2.6 * t * t;
        beam(
          "box",
          u,
          arch,
          v,
          step * hypot(1, (20 * t) / span) + 0.13,
          0.37,
          0.31,
          silver,
          atan2(-20 * t, span),
        );
        beam(
          "box",
          u,
          (arch + height + 1.6) / 2,
          v,
          0.115,
          height + 1.6 - arch,
          0.115,
          gold,
        );
        for (const d of sides)
          beam(
            "box",
            u,
            height + 0.8,
            v,
            hypot(step, 1.45),
            0.1,
            0.1,
            silver,
            atan2(d * 1.45, step) + slope,
          );
        if (j % 3 === 1)
          lamp(
            x + (alongZ ? -v : u),
            y + arch - 0.89,
            z + (alongZ ? u : v),
            0.76,
          );
      }
    }
  }
  const deck = floor + 12;
  for (const dz of [-52, -18, 18, 52]) {
    for (const s of sides) {
      const x = -1600 + s * 19;
      haven(x, z0 + dz, deck, 54 + rand() * 23, s);
      if (dz !== 52)
        crossing(
          x,
          z0 + dz + (dz === -18 ? 18 : 17),
          deck,
          true,
          dz === -18 ? 16 : 14,
        );
      for (let j = 0; j < 4; j++) {
        const u = x + s * (21 + rand() * 20),
          v = z0 + dz + 7 * (j - 1.5);
        tree(u, land(u, v) - 1, v, 32 + rand() * 24, j % 2 ? 1 : 4);
      }
    }
    if (dz !== 18) crossing(-1600, z0 + dz, deck, false, 18);
  }
  for (const s of sides)
    for (let j = -9; j <= 9; j++) {
      if (abs(j) < 2) continue;
      const x = -1600 + s * (6.4 + 0.7 * sin(j)),
        z = z0 + 7.2 * j;
      bed(x, z, 1.65, blooms);
      if (j % 2) {
        add("spire", x, floor + 1.15, z, 0.69, 2.6, 0.69, silver);
        lamp(x, floor + 2.65, z, 0.82);
      }
    }
  flush(grove);
  const lights = new T.BufferGeometry();
  lights.setAttribute("position", new T.Float32BufferAttribute(halos, 3));
  const aura = new T.PointsMaterial({
    size: 4.6,
    color: 0xffc16c,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  aura.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_particle_fragment>",
      "diffuseColor.a *= pow(max(0.,1.-2.*length(gl_PointCoord-.5)), 2.);",
    );
  };
  grove.add(new T.Points(lights, aura));

  // Starfall. The offset of the axis, flutes and ribs share a single profile,
  // keeping the terraces horizontal even on the most strongly leaning spires.
  function profile(a, t, p) {
    const r = 1 - 0.42 * sin(2.5 * t) + 0.08 * cos(6 * a);
    p.set(1.55 * t * t + r * cos(a + 2.5 * t), t, r * sin(a + 2.5 * t));
    return p;
  }
  const spiral = new ParametricGeometry(
    (u, t, p) => profile(turn * u, t, p),
    48,
    24,
  );
  const ribs = [];
  for (let i = 0; i < 6; i++) {
    const points = [];
    for (let j = 0; j <= 20; j++)
      points.push(profile((i * turn) / 6, j / 20, new T.Vector3()));
    ribs.push(
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 24, 0.031, 5, false),
    );
  }
  const dome = new T.SphereGeometry(1, 24, 12, 0, turn, 0, PI / 2);
  const meridian = new T.TorusGeometry(1, 0.025, 5, 18, PI);
  function observatory(x, y, z, r) {
    stamp(dome, x, y, z, r, r, r, blue);
    for (let k = 0; k < 8; k++)
      stamp(meridian, x, y, z, r, r, r, gold, (k * PI) / 8);
    ring(x, y + 0.07, z, r, gold);
    add("spire", x, y + 1.12 * r, z, r * 0.38, r * 0.8, r * 0.38, gold);
    add("glow", x, y + r * 1.55, z, 1.7, 3, 1.7, rune);
  }
  function spire(dx, dz, r, h, a, round) {
    const x = 1600 + dx,
      z = z0 + dz;
    stamp(spiral, x, floor, z, r, h, r, round ? 0x7574a8 : 0x555888, a);
    for (const rib of ribs) stamp(rib, x, floor, z, r, h, r, gold, a);
    block(x, z, 1.9 * r, 1.9 * r, floor + h);
    for (const t of [0, 0.45, 1]) {
      const u = x + 1.55 * t * t * r * cos(a),
        v = z + 1.55 * t * t * r * sin(a),
        y = floor + t * h;
      const b = r * (t === 0 ? 1.28 : 1.02);
      add("tower", u, y, v, b * 2, 1.4, b * 2, ink);
      ring(u, y + 0.66, v, b * 1.01, gold);
      if (t > 0) {
        ring(u, y + 1.96, v, b, silver);
        for (let j = 0; j < 18; j++) {
          const q = (j * turn) / 18;
          add(
            "box",
            u + b * cos(q),
            y + 1.3,
            v + b * sin(q),
            0.12,
            1.36,
            0.12,
            gold,
            -q,
          );
        }
      }
      if (t < 1) {
        for (let j = 0; j < 6; j++) {
          const q = ((j + 0.5) * turn) / 6 + 2.5 * t + a,
            radius = b * (t === 0 ? 0.73 : 0.58);
          const cx = u + radius * cos(q),
            cz = v + radius * sin(q);
          add("box", cx, y + 3.6, cz, 1.6, 6, 2.25, ink, -q);
          add("glow", cx + 0.84 * cos(q), y + 3.6, cz, 0.37, 5, 1.27, rune, -q);
        }
      } else if (round) observatory(u, y + 0.69, v, b);
      else {
        add("slate", u, y + b * 1.48, v, b * 2.3, b * 3, b * 2.3, 0x6648a2);
        for (let j = 1; j <= 3; j++)
          ring(u, y + b * j * 0.7, v, b * (1.19 - j * 0.27), gold);
        add("spire", u, y + b * 3, v, 1.2, b, 1.2, gold);
        add("glow", u, y + b * 3.56, v, 1.2, 2.7, 1.2, rune);
      }
    }
  }
  for (const spec of [
    [-20, 39, 5, 18, 2.7, true],
    [22, 41, 5, 22, 0.45, true],
    [-45, 22, 6, 39, 3, false],
    [47, 17, 7, 32, 1.5, true],
    [-48, -14, 7, 46, 4.6, true],
    [49, -18, 5, 49, 0, false],
    [-29, -34, 8, 64, 2.6, false],
    [27, -32, 7, 52, 0.4, true],
    [12, -60, 5, 70, 3.5, false],
    [-13, -59, 4, 43, 3.4, true],
    [45, -52, 4, 34, 1, false],
    [-51, -46, 4, 28, 2, false],
  ])
    spire(...spec);

  const iris = [0x9186fa, 0xdeb8ff, 0xffeffe];
  // Radial mosaic, four smaller courts, and a tiled promenade between beds.
  add("tower", 1600, floor - 0.14, z0, 43, 0.36, 43, 0x8388af);
  for (let j = 0; j < 96; j++) {
    const a = (j * turn) / 96,
      dx = cos(a),
      dz = sin(a);
    add(
      "stone",
      1600 + 30 * dx,
      floor - 0.06,
      z0 + 30 * dz,
      5.6,
      0.22,
      1.95,
      0xc0bed1,
      -a,
    );
    for (const r of [12, 20, 27.2, 32.8])
      add(
        "box",
        1600 + r * dx,
        floor + 0.08,
        z0 + r * dz,
        0.29,
        0.06,
        r * 0.067,
        gold,
        -a,
      );
    if (j % 6 === 0) {
      add(
        "box",
        1600 + 11 * dx,
        floor + 0.099,
        z0 + 11 * dz,
        j % 12 ? 9 : 16,
        0.023,
        0.53,
        silver,
        -a,
      );
      add(
        "light",
        1600 + 17 * dx,
        floor + 0.101,
        z0 + 17 * dz,
        3,
        0.025,
        0.26,
        rune,
        -a,
      );
    }
    if (abs(dx) < 0.25 || abs(dz) < 0.25) continue;
    if (j % 2 === 0) bed(1600 + 24 * dx, z0 + 24 * dz, 1.83, iris);
    if (j % 48 === 5 || j % 48 === 43) {
      const x = 1600 + 35 * dx,
        z = z0 + 35 * dz;
      add("tower", x, floor - 0.14, z, 15, 0.36, 15, 0x858bb3);
      tree(x, floor - 0.25, z, 12, 2);
      for (let k = 0; k < 8; k++)
        bed(x + 4 * cos((k * PI) / 4), z + 4 * sin((k * PI) / 4), 1.4, iris);
    }
  }
  for (const s of sides)
    for (let j = 0; j < 7; j++) {
      const x = 1600 + s * 6.8,
        z = z0 + 29 + 5 * j;
      bed(x, z, 2, iris);
      if (j % 2 === 0) {
        add("tower", x, floor + 1, z, 1.12, 2, 1.12, ink);
        ring(x, floor + 2, z, 0.58, gold);
        add("glow", x, floor + 2.95, z, 0.75, 2.1, 0.75, rune);
      }
    }
  flush(college);

  // A single moving parent keeps the inlaid glyphs registered to their stones.
  const shard = new T.OctahedronGeometry(1),
    stroke = new T.BoxGeometry();
  for (let j = 0; j < 12; j++) {
    const a = ((j + 0.5) * turn) / 12,
      x = 1600 + 24 * cos(a),
      z = z0 + 24 * sin(a),
      y = floor + 5.4 + (j % 3) * 1.4;
    stamp(shard, x, y, z, 1.47, 4.25, 1.47, ink, a);
    ring(x, y, z, 1.59, gold);
    stamp(shard, x, y + 4.97, z, 0.36, 0.71, 0.36, rune, a);
    for (let k = 0; k < 4; k++) {
      const q = a + ((k + 0.5) * PI) / 2;
      for (const s of sides) {
        const u = x + 0.87 * cos(q) - s * 0.26 * sin(q),
          v = z + 0.87 * sin(q) + s * 0.26 * cos(q);
        stamp(
          stroke,
          u,
          y + 0.83,
          v,
          0.13,
          1.26,
          0.12,
          rune,
          q + PI / 2,
          s * 0.43,
        );
        stamp(
          stroke,
          u,
          y - 0.83,
          v,
          0.13,
          1.26,
          0.12,
          rune,
          q + PI / 2,
          -s * 0.43,
        );
      }
    }
  }
  flush(stones, stroke);
  return (t, p) => {
    grove.visible = hypot(p.x + 1600, p.z - z0) < 650;
    college.visible = hypot(p.x - 1600, p.z - z0) < 650;
    if (grove.visible) aura.opacity = 0.67 + 0.14 * sin(t * 1.7);
    if (college.visible) stones.position.y = 0.61 * sin(t * 0.88);
  };
}
