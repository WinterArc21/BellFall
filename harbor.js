import * as T from "three";
import { ParametricGeometry } from "three/addons/geometries/ParametricGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { land } from "./landscape.js";

const { sin, cos, PI } = Math;
const oak = 0x73452c,
  hemp = 0xc09a65,
  black = 0x322725,
  linen = 0xffe2ae;
const sides = [-1, 1];

// One wooden shell with curved strakes, a raised prow and a planked deck.
function cutter(dye, time, jib) {
  const group = new T.Group(),
    pieces = [];
  function part(g, color) {
    const rgb = new T.Color(color),
      colors = [];
    for (let i = 0; i < g.attributes.position.count; i++)
      colors.push(rgb.r, rgb.g, rgb.b);
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    pieces.push(g);
  }
  function spar(a, b, r, color = oak) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      dir = end.clone().sub(start);
    const geo = new T.CylinderGeometry(r * 0.86, r, dir.length(), 7);
    geo.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        dir.normalize(),
      ),
    );
    const mid = start.lerp(end, 0.5);
    part(geo.translate(mid.x, mid.y, mid.z), color);
  }
  function rim(u, h, p, side) {
    const z = 2 * u - 1;
    p.set(
      side *
        (0.045 + 1.64 * sin(PI * u) ** 0.78) *
        (0.09 + 0.91 * Math.sqrt(h)),
      -1 + 2.26 * h + (0.63 + 0.31 * z) * z ** 4,
      z * (5.1 + 0.67 * h),
    );
  }
  for (const side of sides) {
    for (let j = 0; j < 12; j++)
      part(
        new ParametricGeometry(
          (u, v, p) => rim(u, (j + v) / 12, p, side),
          36,
          2,
        ),
        j === 11 ? hemp : j >= 8 ? dye : j % 2 ? oak : 0x643523,
      );
    for (const z of [-4.8, -2.1, 2.1, 5.1])
      spar(
        [0, 11.75, 0],
        [side * (5.65 - Math.abs(z)) * 0.39, 1.7, z],
        0.023,
        black,
      );
  }
  spar([0, 1.1, 5.23], [0, 3, 7.6], 0.075);
  part(
    new ParametricGeometry((u, v, p) => rim(u, 0.92, p, v * 2 - 1), 36, 2),
    0xb17d4b,
  );
  for (const z of [-3, -2, 2, 3])
    part(new T.BoxGeometry(2.45, 0.11, 0.38).translate(0, 1.27, z), oak);
  spar([0, 1, 0], [0, 13, 0], 0.125);
  spar([0, 2.15, 0.32], [0, 2.64, -5.3], 0.083);
  spar([0, 11.86, 0], [0, 3, 7.6], 0.034, black);
  spar([0, 10.87, 0.3], [0, 12.21, -2.68], 0.073);
  const hull = new T.Mesh(
    mergeGeometries(pieces),
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  hull.castShadow = hull.receiveShadow = true;
  group.add(hull);
  for (const side of jib ? [1, -1] : [-1]) {
    const cloth = new ParametricGeometry(
      (u, v, p) => {
        const width = side === 1 ? 6.35 * (1 - v) : 5.35 - 2.95 * v;
        const billow =
          sin(PI * u) * (0.76 + 0.36 * sin(PI * v)) * (1 - 0.75 * v);
        p.set(
          billow + 0.056 * sin(12 * PI * u) * sin(PI * v),
          2.42 + v * 8.48 + 0.97 * u * v + 0.4 * u - 0.27 * sin(PI * u),
          side * (0.16 + u * width),
        );
      },
      36,
      24,
    );
    const colors = [],
      uv = cloth.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i);
      const c = new T.Color(
        u < 0.028 ||
          u > 0.972 ||
          v < 0.044 ||
          v > 0.953 ||
          (side < 0 && v > 0.25 && v < 0.33)
          ? dye
          : linen,
      );
      c.multiplyScalar(0.92 + 0.08 * cos(u * PI * 12));
      colors.push(c.r, c.g, c.b);
    }
    cloth.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const mat = new T.MeshStandardMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      roughness: 1,
    });
    mat.onBeforeCompile = (s) => {
      s.uniforms.wind = time;
      s.vertexShader =
        "uniform float wind;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
      transformed.x+=uv.x*(1.-uv.y)*(.23*sin(3.*wind+position.y*.95)+.09*sin(6.*wind+position.y*4.));`,
        );
    };
    const sail = new T.Mesh(cloth, mat);
    sail.castShadow = true;
    group.add(sail);
  }
  return group;
}

export function harbor(scene, { add, house, tower, block, rand }) {
  const time = { value: 0 },
    vessels = [];
  for (const [x, z, heading, scale, dye, jib] of [
    [1626, 519, 0.88, 1, 0x963a24, true],
    [1632, 499, -0.58, 0.87, 0x126069, false],
    [1657, 529, -0.93, 1.25, 0x254572, true],
    [1683, 474, 0.38, 1.36, 0xb85b31, true],
    [1667, 560, 1.1, 0.71, 0x167272, false],
    [1707, 536, 0.4, 0.83, 0x822d34, true],
  ]) {
    const boat = cutter(dye, time, jib);
    boat.position.set(x, 0, z);
    boat.scale.setScalar(scale);
    boat.rotation.y = heading;
    scene.add(boat);
    vessels.push(boat);
  }
  const wood = (x, y, z, w, h, d, color = oak, rz = 0) =>
    add("wood", x, y, z, w, h, d, color, 0, rz);
  for (const s of sides) {
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++) {
        const x = [1610, 1590, 1577, 1564, 1551][i],
          z = 510 + s * (13 + j * 14 + rand() * 2),
          y = land(x, z);
        house(x, z, y - 0.32, 8 + rand() * 3, 8 + rand() * 3, 5 + rand() * 5);
        if (!i) {
          wood(x + 5.3, y + 1.93, z, 0.36, 3.94, 4.6);
          for (let k = -2; k <= 2; k++)
            wood(x + 5.54, y + 1.93, z + k * 0.9, 0.16, 3.88, 0.079, black);
          wood(x + 5.85, y + 4.1, z, 2.8, 0.16, 5.6, oak, -0.25);
        }
      }
    const z = 510 + 5.35 * s;
    for (const x of [1592, 1603, 1611]) {
      const y = land(x, z);
      for (const a of sides)
        for (const b of sides)
          wood(x + a * 1.94, y + 1.5, z + b, 0.11, 3, 0.11);
      for (let j = -5; j <= 5; j++)
        add(
          "box",
          x + j * 0.398,
          y + 2.92,
          z,
          0.4,
          0.09,
          3.27,
          j % 2 ? linen : s < 0 ? 0x24767c : 0xb5402c,
          0,
          0,
          -s * 0.21,
        );
      wood(x, y + 0.75, z, 4, 0.94, 1.97, 0xb58053);
      for (let j = -2; j <= 2; j++)
        wood(x + j * 0.89, y + 1.32, z, 0.065, 0.26, 2.02, hemp);
      for (let j = 0; j < 26; j++) {
        const a = x + (rand() - 0.5) * 3.75,
          b = z + (rand() - 0.5) * 1.24;
        add(
          "rock",
          a,
          y + 1.31,
          b,
          0.18,
          0.15,
          0.61,
          j % 3 ? 0x759da4 : 0xd6a379,
          0.24,
        );
        add("rock", a + 0.07, y + 1.32, b + 0.31, 0.26, 0.055, 0.14, 0x435d66);
      }
    }
  }
  tower(1622, land(1622, 457), 457, 4.2, 27, 0x994337);
  for (const z of [484, 510, 536]) {
    block(1626, z, 25, 5.2, 1.14);
    for (let i = 0; i < 62; i++)
      wood(
        1614 + i * 0.4,
        0.98,
        z,
        0.391,
        0.32,
        5.2,
        i % 3 ? 0xa5714a : 0x91603c,
      );
    for (let j = 0; j <= 6; j++)
      for (const s of sides) {
        const x = 1614 + 4 * j,
          v = z + s * 2.49;
        add("tower", x, -0.59, v, 0.37, 5.1, 0.37, oak);
        for (const y of [1.32, 1.44, 1.56])
          add("tower", x, y, v, 0.423, 0.09, 0.423, hemp);
        if (j === 0 || j === 6)
          add("light", x, 2.21, v, 0.24, 0.52, 0.24, 0xffb044);
      }
    const x = z === 536 ? 1629 : 1621,
      v = z - 2.2;
    wood(x, 4.6, v, 0.43, 7.4, 0.5);
    wood(x + 1.3, 6.2, v, 6.4, 0.32, 0.34, oak, 0.51);
    wood(x + 1.91, 8, v, 4.2, 0.058, 0.063, black, -0.13);
    wood(x + 4, 5.75, v, 0.057, 3.92, 0.053, black);
    wood(x + 4, 3.45, v, 1.15, 0.94, 1.1, 0x986339);
    for (const a of sides)
      wood(x + 4 + a * 0.39, 3.46, v, 0.095, 1.04, 1.22, black);
    for (let i = 0; i < 5; i++) {
      const u = 1615 + i * 1.34;
      add("masonry", u, 1.81, z + 1.92, 1.01, 1.31, 1.01, 0xa47850);
      for (const h of [1.42, 2.22])
        add("tower", u, h, z + 1.92, 1.08, 0.09, 1.08, black);
    }
    // Slung fishing net, with a weighted bottom edge and cork floats.
    for (const a of sides) wood(1628 + a * 2, 2.58, z + 2.48, 0.14, 3, 0.14);
    for (let i = 0; i <= 22; i++) {
      const f = i / 22,
        u = 1626 + 4 * f,
        h = 3.95 - 0.64 * sin(PI * f);
      wood(u, h - 0.83, z + 2.48, 0.024, 1.7, 0.024, hemp);
      if (i % 2 === 0) add("rock", u, h, z + 2.48, 0.23, 0.15, 0.15, 0xbf5126);
      if (i < 22)
        for (let j = 0; j < 10; j++)
          wood(
            u + 0.091,
            h - j * 0.18 - 0.04 * cos(PI * f),
            z + 2.48,
            0.22,
            0.024,
            0.026,
            hemp,
            -0.46 * cos(PI * f),
          );
    }
  }
  return (t) => {
    time.value = t;
    vessels.forEach((v, i) => {
      v.position.y = 0.084 * sin(t * 1.5 + i * 5);
      v.rotation.z = 0.046 * sin(t * 1.13 + i);
      v.rotation.x = 0.026 * cos(t + i * 3);
    });
  };
}
