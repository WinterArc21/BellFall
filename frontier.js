import * as T from "three";
import { land, roads, districts } from "./landscape.js";
import { harbor } from "./harbor.js";
import { anvil } from "./anvil.js";
import { cities } from "./cities.js";

const { sin, cos, abs, hypot, PI } = Math;
const sides = [-1, 1];

export function frontier(scene, { add, tree, block, tower, house, rand }) {
  const gold = 0xffc467,
    ivory = 0xffedc4,
    iron = 0x424856,
    oak = 0x805038;
  const stone = (...a) => add("stone", ...a),
    wood = (...a) => add("wood", ...a);
  function arch(x, y, z, r, h, color, broken = false) {
    for (const s of sides) {
      const u = x + s * r;
      stone(u, y + h / 2, z, 2, h, 2, color);
      block(u, z, 2, 2, y + h);
      for (const dy of [0.4, 1, h - 0.4])
        stone(u, y + dy, z, 2.7, 0.55, 2.7, ivory);
    }
    for (let i = 0; i < 19; i++) {
      if (broken && i > 4 && i < 12) continue;
      const a = ((i + 0.5) * PI) / 19;
      stone(
        x + r * cos(a),
        y + h + r * sin(a),
        z,
        2,
        r * 0.18,
        2,
        i === 9 ? gold : color,
        0,
        a,
      );
    }
  }
  // Break up the long stretches with groves, scree and wayside markers.
  const sites = districts.slice(8);
  for (let i = 0; i < 152000; i++) {
    const x = rand() * 5100 - 2550,
      z = rand() * 5100 - 2550;
    if (Math.max(abs(x), abs(z)) < 780 || roads(x, z) < 6) continue;
    if (sin(x * 0.036) + cos(z * 0.053) + sin((x + z) * 0.013) < -0.22)
      continue;
    if (sites.some(([, a, b]) => hypot(x - a, z - b) < 82)) continue;
    const y = land(x, z);
    if (y < 0.45) continue;
    if (y > 99 || i % 9 === 0) {
      const w = 1 + rand() ** 3 * (y > 99 ? 22 : 6);
      add(
        "rock",
        x,
        y,
        z,
        w,
        w * (0.8 + rand()),
        w,
        y > 115 ? 0xc4cbd3 : 0x878377,
        x,
        0.3,
      );
    } else
      tree(
        x,
        y - 0.55,
        z,
        7 + rand() * 16,
        z < -330 ? 3 : i % 4 === 0 ? 2 : i % 3 ? 1 : 0,
      );
  }
  for (const s of sides)
    for (const axis of [480, 1600])
      for (let i = -15; i <= 15; i++) {
        const x = s * axis + 5,
          z = i * 100 + 35;
        if (abs(z) < 760 || roads(x, z) < 4.9) continue;
        const y = land(x, z);
        stone(x, y + 1, z, 0.65, 2, 0.65, iron);
        add("light", x, y + 2.22, z, 0.43, 0.55, 0.43, gold);
        add("slate", x, y + 2.73, z, 1, 0.56, 1, oak);
      }

  const sail = harbor(scene, { add, house, tower, block, rand });
  const burn = anvil(scene, { add, tree, block, rand });
  const updateCities = cities(scene, { add, tree, block, rand });
  for (let i = 0; i < 7; i++) {
    const z = 1630 - i * 12;
    if (z === 1606 || z === 1594) continue;
    arch(480, 8, z, 8, 9, 0xb7a78d, i % 3 !== 0);
    for (const s of sides) {
      const u = 480 + s * 8;
      for (let j = 0; j < 9; j++) {
        add("masonry", u, 8.5 + j, z, 2.52, 0.97, 2.52, 0xc6b59b);
        if (j % 3 === 0)
          add("rock", u + s, 8.95 + j, z + 0.78, 1.2, 0.55, 1.12, 0x728533, j);
      }
      tree(480 + s * (17 + rand() * 8), 7.4, z + 3, 14 + rand() * 10, 2);
      for (let j = 0; j < 11; j++) {
        const x = u + s * 5,
          v = z + j * 0.78;
        stone(x, 8.3, v, 1.7, 1 + rand() * 3, 0.8, 0x928675, 0, 0.08);
      }
    }
    for (let j = 0; j < 19; j++) {
      const x = 480 + (j % 2 ? -1 : 1) * (10 + rand() * 14);
      add(
        "stone",
        x,
        8.26,
        z + rand() * 8,
        1 + rand() * 2,
        1,
        1.4,
        0xada487,
        x,
        0.52,
      );
    }
  }
  for (let j = 0; j < 15; j++) {
    const a = (j * PI * 2) / 15,
      x = -1600 + cos(a) * 23,
      z = 510 + sin(a) * 23;
    if (roads(x, z) < 5) continue;
    for (let k = -1; k <= 1; k++) {
      const h = (2.7 + sin(j * 8)) * (1 - 0.41 * abs(k));
      add("rock", x + k, 8.1, z, 1.8, 0.85, 1.6, 0x396556, k);
      add(
        "quartz",
        x + k * 0.63,
        8.2 + h * 0.5,
        z,
        0.86,
        h,
        0.81,
        k % 2 ? 0xc692ff : 0x7dfaff,
        j,
        -k * 0.24,
      );
    }
  }
  for (let i = 0; i < 2600; i++) {
    const x = -1600 + (rand() - 0.5) * (i < 1100 ? 150 : 52),
      z = 510 + (rand() - 0.5) * (i < 1100 ? 150 : 78);
    if (roads(x, z) < 2.6 + 0.71 * sin(z)) continue;
    if (i < 1100 && i % 8 === 0 && roads(x, z) > 7)
      tree(x, land(x, z) - 0.5, z, 16 + rand() * 20, i % 3 ? 4 : 5);
    const h = 0.32 + rand() ** 3 * 1.24,
      y = land(x, z);
    for (let j = 0; j < 4; j++) {
      const a = j * 1.57 + x;
      add(
        "spire",
        x + 0.23 * cos(a),
        y + 0.22,
        z + 0.23 * sin(a),
        0.12,
        0.48 + rand() * 0.62,
        0.15,
        j % 2 ? 0x62bf84 : 0x298477,
        -a,
        -0.43,
      );
    }
    if (i % 4 === 0) {
      for (let j = 0; j < 3; j++) {
        const u = x + 0.33 * j,
          v = z + sin(j) * 0.43,
          r = h * (1 - j * 0.27);
        add(
          "masonry",
          u,
          y + r * 0.39,
          v,
          0.19 * r,
          r * 0.81,
          0.21 * r,
          0xeccba6,
        );
        add("cap", u, y + r * 0.78, v, r, r * 0.68, r, j ? 0xff89ac : 0xa087ff);
        for (let k = 0; k < 6; k++)
          add(
            "glow",
            u + r * 0.34 * cos(k),
            y + r * 1.02,
            v + r * 0.34 * sin(k),
            0.09 * r,
            0.08 * r,
            0.09 * r,
            0xffedd1,
          );
      }
      continue;
    }
    wood(x, y + h / 2, z, 0.055, h, 0.055, 0x50816e);
    for (let j = 0; j < 5; j++) {
      const a = j * PI * 0.4;
      add(
        "petal",
        x + 0.18 * cos(a),
        y + h,
        z + 0.18 * sin(a),
        0.13,
        0.56,
        0.28,
        i % 3 ? 0x53e3dc : 0xf895ff,
        -a,
        -0.95,
      );
    }
    add("glow", x, y + h + 0.13, z, 0.16, 0.21, 0.16, 0xffed94);
  }
  for (let i = 0; i < 800; i++) {
    const x = -480 + rand() * 280 - 140,
      z = 1600 + rand() * 280 - 140;
    if (roads(x, z) < 13) continue;
    const y = land(x, z);
    if (i % 5 === 0) {
      tree(x, y - 0.6, z, 10 + rand() * 17, 0);
      for (let j = 0; j < 5; j++)
        add(
          "spire",
          x + cos(j * 1.26),
          y + 1,
          z + sin(j * 1.26),
          1,
          4,
          1,
          oak,
          -j * 1.26,
          0.6,
        );
    } else
      for (let j = 0; j < 7; j++)
        add(
          "spire",
          x + rand(),
          y + 0.8,
          z + rand(),
          0.18,
          2 + rand(),
          0.15,
          0x8c9143,
          0,
          rand() - 0.5,
        );
  }
  for (let i = 0; i < 115; i++) {
    const x = -480 + (i % 2 ? 1 : -1) * (8 + rand() * 52),
      z = 1540 + rand() * 115;
    if (roads(x, z) < 7 || (abs(x + 494) < 15 && abs(z - 1624) < 5)) continue;
    const y = land(x, z),
      h = 4 + rand() * 8;
    if (i % 4 === 0) {
      add("spire", x, y + h * 0.46, z, 1.25, h, 1.21, 0x564634, i, 0.096);
      for (let j = 0; j < 5; j++) {
        const a = i + j * 2.4,
          r = h * 0.16,
          b = y + h * (0.34 + j * 0.099);
        add(
          "spire",
          x + r * cos(a),
          b,
          z + r * sin(a),
          0.43,
          2.5 * r,
          0.46,
          0x473d2c,
          -a,
          -1.03,
        );
        for (let k = 0; k < 9; k++) {
          const f = rand(),
            l = 0.61 + rand() * 2.4;
          add(
            "root",
            x + 2 * r * f * cos(a),
            b + (f - 0.5) * r - l / 2,
            z + 2 * r * f * sin(a),
            0.23,
            l,
            0.17,
            k % 2 ? 0x768443 : 0x516237,
            a,
            0.07,
          );
        }
      }
    } else
      for (let j = 0; j < 22; j++) {
        const u = x + rand() * 1.4,
          v = z + rand(),
          b = land(u, v),
          l = 0.6 + rand() * 1.34;
        add(
          "spire",
          u,
          b + l / 2,
          v,
          0.084,
          l,
          0.08,
          0x98913b,
          j,
          0.28 * rand(),
        );
        if (j % 4 === 0)
          add("wood", u, b + l * 0.87, v, 0.075, 0.38, 0.075, 0x724423);
      }
  }
  for (let j = 0; j < 820; j++) {
    const x = -480 + (j % 2 ? 1 : -1) * (9 + rand() * 41),
      z = 1540 + rand() * 112;
    if (land(x, z) > -0.06) continue;
    add("tower", x, 0.06, z, 0.49, 0.035, 0.43, 0x598447, j);
    if (j % 6 === 0) add("rock", x, 0.16, z, 0.24, 0.21, 0.24, 0xe99ea0);
  }
  for (const z of [1574, 1624]) {
    for (const s of sides)
      for (const a of sides)
        wood(-502 + 4 * s, 0.2, z + 3 * a, 0.64, 4, 0.64, oak);
    wood(-502, 1.5, z, 11, 0.5, 9, oak);
    house(-502, z, 1.7, 9, 7, 5);
    wood(-491, 1.5, z, 14, 0.3, 2, oak);
    block(-491, z, 14, 2, 1.65);
    for (let j = 0; j < 35; j++)
      wood(-497.8 + j * 0.4, 1.62, z, 0.37, 0.12, 2.16, j % 2 ? oak : 0x966845);
    for (const s of sides)
      for (let j = 0; j < 5; j++) {
        const x = -497 + j * 3;
        wood(x, 1.17, z + s * 1.13, 0.22, 3.3, 0.22, oak);
        if (j % 2 === 0)
          add("light", x, 2.97, z + s * 1.13, 0.23, 0.36, 0.23, 0xffbb55);
      }
  }
  const fog = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;void main(){float fade=1.-smoothstep(.05,.5,length(v-.5));gl_FragColor=vec4(.48,.56,.38,.14*fade*fade);
    #include <colorspace_fragment>
    }`,
    }),
    180,
  );
  const wisp = new T.Object3D();
  for (let i = 0; i < fog.count; i++) {
    wisp.position.set(
      -480 + (rand() - 0.5) * 160,
      0.44 + rand(),
      1600 + (rand() - 0.5) * 150,
    );
    wisp.rotation.y = i;
    wisp.scale.set(18 + rand() * 36, 2 + rand() * 4, 1);
    wisp.updateMatrix();
    fog.setMatrixAt(i, wisp.matrix);
  }
  scene.add(fog);
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new T.Mesh(
      new T.TorusGeometry(13 + i * 4, 0.18, 8, 100),
      new T.MeshBasicMaterial({ color: gold }),
    );
    ring.position.set(1600, land(1600, -480) + 33, -480);
    scene.add(ring);
    rings.push(ring);
  }
  const stars = new T.BufferGeometry(),
    points = [];
  for (let i = 0; i < 1200; i++)
    points.push((rand() - 0.5) * 92, rand() ** 2 * 14, (rand() - 0.5) * 92);
  stars.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  const fireflies = new T.Points(
    stars,
    new T.PointsMaterial({
      color: 0xb4ffff,
      size: 0.094,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  scene.add(fireflies);
  return (t, p) => {
    sail(t);
    burn(t, p);
    updateCities(t, p);
    fog.position.x = sin(0.18 * t) * 3;
    rings.forEach((r, i) => r.rotation.set(t * 0.25 + i, t * 0.11 + i, 0));
    fireflies.position.set(-1600 + sin(t * 0.44), 8.34 + 0.26 * sin(t), 510);
    fireflies.rotation.y = t * 0.025;
  };
}
