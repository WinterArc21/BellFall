import * as T from "three";
import { crossings, riverX, land, roads } from "./landscape.js";

const { sin, cos, PI } = Math;
export function provinces(scene, { add, block, tree, house, tower, rand }) {
  const wood = (x, y, z, w, h, d, c = 0x975937) =>
    add("wood", x, y, z, w, h, d, c);
  const gold = 0xe7be64,
    stone = 0xc6b6a1;
  const windmills = [];
  function mill(x, z) {
    add("tower", x, 14, z, 7.7, 12, 7.7, 0xffebc6);
    add("slate", x, 22, z, 10, 6, 10, 0x903e27);
    block(x, z, 8, 8, 25);
    for (const y of [9, 14, 19])
      add("tower", x, y, z, 8.35, 0.4, 8.35, 0x775443);
    wood(x, 9.6, z + 4, 2, 3.2, 0.25);
    const sails = new T.Group();
    sails.position.set(x, 18, z + 4.5);
    scene.add(sails);
    windmills.push(sails);
    const beam = new T.Mesh(
      new T.BoxGeometry(0.24, 18, 0.26),
      new T.MeshStandardMaterial({ color: 0x713c25 }),
    );
    const linen = new T.Mesh(
      new T.BoxGeometry(1.52, 6, 0.085),
      new T.MeshStandardMaterial({ color: 0xffe7ba }),
    );
    for (let j = 0; j < 4; j++) {
      const arm = new T.Group();
      arm.rotation.z = (j * PI) / 2;
      if (j < 2) arm.add(beam.clone());
      const cloth = linen.clone();
      cloth.position.set(0.84, 5.86, 0);
      arm.add(cloth);
      for (let i = 0; i < 7; i++) {
        const rib = beam.clone();
        rib.scale.set(0.42, 0.107, 0.5);
        rib.rotation.z = PI / 2;
        rib.position.set(0.76, 2.9 + i, 0.08);
        arm.add(rib);
      }
      sails.add(arm);
    }
  }
  function fence(x, z, n, alongX = false) {
    for (let j = 0; j <= n; j++) {
      const u = x + (alongX ? j * 3 : 0),
        v = z + (alongX ? 0 : j * 3);
      wood(u, 8.6, v, 0.17, 1.4, 0.17);
      if (j < n)
        for (const y of [8.53, 9.1])
          wood(
            u + (alongX ? 1.5 : 0),
            y,
            v + (alongX ? 0 : 1.5),
            alongX ? 3 : 0.1,
            0.13,
            alongX ? 0.1 : 3,
            0xc08e5c,
          );
    }
  }
  // The bridges span both banks, including the bend beside the southern docks.
  for (const z of crossings) {
    const x = riverX(z);
    block(x, z, 52, 8, 8.07, 6.8);
    for (let j = -32; j <= 32; j++)
      wood(x + j * 0.8, 7.85, z, 0.79, 0.44, 8, 0xbb8757);
    for (const s of [-1, 1]) {
      const v = z + s * 3.85;
      wood(x, 9.22, v, 52, 0.2, 0.23);
      wood(x, 8.58, v, 52, 0.12, 0.16);
      for (let i = -6; i <= 6; i++) {
        const u = x + i * 4;
        add("stone", u, 3.4, v, 0.84, 9.3, 0.84, stone);
        wood(u, 8.75, v, 0.26, 1.56, 0.26);
        if (i % 3 === 0) add("light", u, 9.68, v, 0.32, 0.48, 0.32, 0xffb34d);
      }
    }
  }
  // Leave the centre lane and junctions open to galloping horses.
  for (const [x, z] of [
    [-480, 94],
    [480, 44],
    [-134, 510],
  ]) {
    for (const s of [-1, 1])
      for (let j = -3; j <= 3; j++) {
        const u = x + s * (11 + rand() * 3),
          v = z + 13 * j;
        if (roads(u, v) < 7) continue;
        house(u, v, 8, 6 + rand() * 4, 7 + j * 0.57, 4 + rand() * 6);
        if (x !== -134) {
          const a = x + s * 6.35,
            b = v + 4.7;
          wood(a, 8.21, b, 1.38, 0.42, 2.84);
          for (let k = 0; k < 16; k++) {
            const dz = b + 1.12 * sin(k * 2.4),
              dx = a + 0.48 * cos(k * 3.1);
            add("rock", dx, 8.55, dz, 0.58, 0.6, 0.63, 0x54753c);
            add(
              "rock",
              dx,
              8.84 + 0.1 * cos(k),
              dz,
              0.24,
              0.23,
              0.23,
              [0xe54145, 0xffd743, 0xefb2b7][k % 3],
            );
          }
        }
        tree(x + s * 17, 7.7, v + 6, 7 + rand() * 5, x === 480 ? 5 : 1);
        wood(x + s * 5.2, 9.7, v, 0.16, 3.6, 0.16);
        add("light", x + s * 5.2, 11.65, v, 0.42, 0.66, 0.42, 0xffb454);
        add("slate", x + s * 5.2, 12.14, v, 0.83, 0.42, 0.83, 0x6a3c28);
        if (x === 480)
          for (let k = 0; k < 5; k++)
            add(
              "rock",
              u - 4 * s,
              8.4,
              v - 2 + k,
              0.93,
              0.89,
              0.84,
              k % 2 ? 0xc34367 : 0xd98d9a,
            );
      }
    if (x !== -134) {
      tower(x - 26, 8, z + 15, 4, 17, x === 480 ? 0x3e6980 : 0xa84f38);
      const a = x + 6,
        b = z - 19;
      add("masonry", a, 8.46, b, 2.5, 0.94, 2.5, stone);
      add("tower", a, 8.95, b, 2, 0.03, 2, 0x304350);
      for (const s of [-1, 1]) wood(a, 9.82, b + s, 0.18, 2.74, 0.18);
      add("slate", a, 11.36, b, 3.55, 1.6, 3.55, 0x984636);
      block(a, b, 2.5, 2.5, 11.8);
    }
  }
  for (const x of [-480, 480]) {
    for (const s of [-1, 1]) {
      fence(x + s * 5, 286, 42);
      for (let j = 0; j < 4; j++)
        fence(x + (s < 0 ? -44 : 5), 286 + j * 42, 13, true);
      house(x + 16 * s, 268, 8, 10, 9, 6);
      for (let i = 0; i < 23; i++)
        tree(
          x + s * (6 + rand() * 4),
          7.8,
          156 + i * 4,
          5 + rand() * 6,
          x > 0 ? 5 : 1,
        );
    }
    mill(x - 15, 241);
    for (let j = 0; j < 9; j++)
      house(
        x + (j % 2 ? 1 : -1) * (27 + rand() * 15),
        158 + j * 10,
        8,
        8,
        7,
        6,
      );
  }
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 20; j++) {
      const x = 489 + i * 6,
        z = 290 + j * 6;
      tree(x, 7.9, z, 5.5 + rand() * 1.5, j % 4 === 0 ? 1 : 5);
      if (j < 12) tree(471 - i * 6, 7.9, z, 5 + rand() * 2, 0);
    }
  // Two mountain keeps and a line of stone beacons on the high road.
  for (const [x, z] of [
    [-480, -608],
    [480, -480],
  ]) {
    for (const s of [-1, 1]) {
      for (const dz of [-22, 22]) {
        const u = x + 10 * s,
          v = z + dz;
        tower(u, land(u, v) - 3, v, 4.3, 23, 0x495667);
      }
      const lodgeZ = x < 0 ? z : z + 11;
      house(x + s * 11, lodgeZ, land(x + s * 11, lodgeZ) - 3, 9, 9, 11);
      for (let i = 0; i < 22; i++) {
        const u = x + s * (17 + rand() * 15),
          v = z + i * 5;
        if (roads(u, v) > 8) tree(u, land(u, v) - 0.8, v, 10 + rand() * 9, 3);
      }
    }
  }
  for (let x = -430; x < 460; x += 68) {
    const z = -487;
    add("stone", x, land(x, z) + 1.7, z, 1.6, 4, 1.6, stone);
    add("light", x, land(x, z) + 4.1, z, 0.75, 1, 0.75, gold);
  }
  // Stone lintels over the mountain lanes.
  for (const [x, z] of [
    [-480, -586],
    [480, -458],
  ]) {
    const y = land(x, z) + 10;
    add("stone", x, y, z, 21, 3, 4, stone);
    block(x, z, 21, 4, y + 1.5, y - 1.5);
    for (let j = -6; j <= 6; j++)
      add("stone", x + j * 1.45, y + 2, z, 0.78, 1.2, 3.7, stone);
    for (const s of [-1, 1]) {
      add("box", x + s * 5, y - 2, z + 2.15, 1.6, 6, 0.1, 0x992035);
      add("box", x + s * 5, y - 2, z + 2.22, 0.23, 5, 0.1, gold);
    }
  }
  // Laundry and barrels mark the river trading post.
  for (const x of [-146, -123, -494, 487])
    for (const z of x === -494
      ? [73, 112]
      : x === 487
        ? [23, 62]
        : [490, 528]) {
      for (let j = 0; j < 4; j++) {
        const u = x + j * 1.15;
        add("tower", u, 8.64, z, 0.98, 1.31, 0.98, 0x9f653d);
        for (const y of [8.25, 9])
          add("tower", u, y, z, 1.04, 0.08, 1.04, 0x473e34);
      }
      wood(x, 10, z + 1, 0.16, 4, 0.16);
      wood(x + 6, 10, z + 1, 0.16, 4, 0.16);
      wood(x + 3, 12, z + 1, 6, 0.07, 0.07);
      for (let j = 0; j < 4; j++)
        add(
          "box",
          x + 0.85 + 1.42 * j,
          11.3,
          z + 1,
          1.22,
          1.5,
          0.04,
          [0xc05440, 0xffda94, 0x4a8787, 0xfdf5ca][j],
        );
    }
  // Rows of grain with independent seed heads. One batch per field.
  for (const [x, z, color] of [
    [-525, 288, 0xd6a145],
    [-525, 330, 0xecc366],
    [-525, 372, 0xc99437],
    [-474, 288, 0x91a248],
    [-474, 330, 0xe9ac41],
  ]) {
    const positions = [],
      colors = [];
    for (let row = 0; row < 68; row++)
      for (let col = 0; col < 126; col++) {
        const u = x + row * 0.56 + rand() * 0.18,
          v = z + col * 0.294 + rand() * 0.2;
        const h = 0.72 + rand() * 0.43 + 0.09 * sin(u + v);
        const tint = new T.Color(color).multiplyScalar(0.72 + rand() * 0.45);
        for (const [dx, dz] of [
          [0.23, 0],
          [0, 0.2],
        ]) {
          positions.push(
            u - dx,
            8,
            v - dz,
            u + dx,
            8,
            v + dz,
            u + 0.1,
            8 + h,
            v,
            u + 0.06,
            8 + h - 0.21,
            v - 0.04,
            u + 0.16,
            8 + h - 0.21,
            v + 0.04,
            u + 0.21,
            8 + h + 0.08,
            v,
          );
          for (const l of [0.28, 0.34, 1, 1, 1, 1.38])
            colors.push(tint.r * l, tint.g * l, tint.b * l);
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const field = new T.Mesh(
      g,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
    g.computeBoundingSphere();
    scene.add(field);
  }
  const flock = [];
  const wool = new T.SphereGeometry(1, 10, 8),
    fur = new T.MeshLambertMaterial();
  const parts = new T.InstancedMesh(wool, fur, 36 * 13);
  parts.castShadow = true;
  parts.receiveShadow = true;
  parts.frustumCulled = false;
  scene.add(parts);
  const bead = new T.Object3D();
  for (let i = 0; i < 36; i++) {
    const ox = i < 18 ? -473 : 445;
    flock.push([
      ox + (i % 6) * 4.75 + rand() * 2,
      378 + Math.floor((i % 18) / 6) * 10 + rand() * 6,
      rand() * 6.28,
    ]);
  }
  function graze(t) {
    let k = 0;
    for (const [x, z, a] of flock) {
      function oval(dx, y, dz, w, h, d, c) {
        bead.position.set(
          x + dx * cos(a) + dz * sin(a),
          8 + y,
          z - dx * sin(a) + dz * cos(a),
        );
        bead.rotation.y = a;
        bead.scale.set(w, h, d);
        bead.updateMatrix();
        parts.setMatrixAt(k, bead.matrix);
        if (t === 0) parts.setColorAt(k, new T.Color(c));
        k++;
      }
      const head =
        0.32 + 0.62 * T.MathUtils.smoothstep(sin(t * 0.79 + x), 0.22, 0.85);
      const dark = 0x49332a;
      oval(0, 0.71, 0, 0.43, 0.44, 0.76, 0xeee1c0);
      oval(0, head, 0.73, 0.21, 0.25, 0.28, dark);
      oval(0, 0.82, -0.69, 0.15, 0.2, 0.14, 0xfff3db);
      for (const side of [-1, 1]) {
        oval(0.21 * side, head + 0.13, 0.68, 0.15, 0.063, 0.09, dark);
        oval(0.16 * side, head + 0.06, 0.91, 0.03, 0.035, 0.035, 0x111010);
        oval(0.18 * side, 0.85, 0.36, 0.26, 0.29, 0.32, 0xf8ebcc);
        for (const end of [-1, 1])
          oval(0.21 * side, 0.29, 0.39 * end, 0.073, 0.31, 0.083, dark);
      }
    }
    parts.instanceMatrix.needsUpdate = true;
  }
  graze(0);
  return (t, p) => {
    for (const mill of windmills) mill.rotation.z = t * 0.47;
    parts.visible =
      Math.abs(p.z - 390) < 300 && Math.abs(Math.abs(p.x) - 460) < 300;
    if (parts.visible) graze(t);
  };
}
