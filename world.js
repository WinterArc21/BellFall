import * as T from "three";
import { market } from "./market";
import { architecture } from "./architecture";
import { waterways } from "./water";
import {
  land,
  landscape,
  textures,
  structureMaterial,
  roads,
} from "./landscape";
import { provinces } from "./provinces.js";
import { frontier } from "./frontier.js";
import { wildlife } from "./wildlife.js";

const { sin, cos, hypot, max, PI, abs } = Math;
export const islands = [
  [-94, 111, -47, 27],
  [-92, 94, -232, 19],
  [191, 125, 70, 29],
  [-190, 92, 122, 38],
  [302, 152, -294, 42],
];

export async function world(scene) {
  let seed = 274;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const maps = await textures(),
    { tree, chunk, clock, stream, trunkHit, clearDepth } = landscape(
      scene,
      maps,
      rand,
    );
  const water = waterways(scene, maps.sky, land);
  const sky = new T.Mesh(
    new T.SphereGeometry(1100, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { skyMap: { value: maps.sky }, dusk: { value: 0 } },
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;uniform sampler2D skyMap;uniform float dusk;
 void main(){vec3 d=normalize(dir); float a=atan(d.x,-d.z);
 float u=abs(atan(sin(a+1.02),cos(a+1.02)))/3.141593;
 u+=.133*sin(3.141593*u)*smoothstep(.11,.5,u);
 float v=.275+.98*asin(clamp(d.y,-1.,1.));
 vec3 sky=texture2D(skyMap,vec2(u,v)).rgb;
 sky*=mix(vec3(1.),vec3(.24,.12,.48),dusk);
 gl_FragColor=vec4(mix(sky,vec3(.024,.12,.28),smoothstep(.78,.99,v)),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(sky);
  const cube = new T.BoxGeometry(),
    spire = new T.ConeGeometry(0.5, 1, 14),
    towerShape = new T.CylinderGeometry(0.5, 0.52, 1, 20);
  const shapes = {
    box: cube,
    light: cube,
    glow: new T.OctahedronGeometry(0.5),
    petal: new T.SphereGeometry(0.5, 6, 4),
    cap: new T.SphereGeometry(0.5, 10, 5, 0, PI * 2, 0, PI / 2),
    quartz: new T.LatheGeometry(
      [
        new T.Vector2(0.37, -0.5),
        new T.Vector2(0.5, 0.23),
        new T.Vector2(0, 0.5),
      ],
      6,
    ),
    stone: cube,
    wood: cube,
    roof: cube,
    plaster: cube,
    rock: new T.DodecahedronGeometry(0.5),
    tower: towerShape,
    masonry: towerShape,
    spire,
    slate: spire,
    root: new T.CylinderGeometry(0.5, 0.07, 1, 10),
  };
  const materials = {
      petal: new T.MeshLambertMaterial({ emissive: 0x30345a }),
      cap: new T.MeshLambertMaterial({
        emissive: 0x471432,
        side: T.DoubleSide,
      }),
      quartz: new T.MeshPhongMaterial({
        flatShading: true,
        shininess: 24,
        specular: 0xffffff,
      }),
    },
    matrix = new T.Object3D(),
    blocks = [];
  materials.quartz.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `outgoingLight+=diffuseColor.rgb*(.13+pow(1.-abs(dot(normal,normalize(vViewPosition))),2.)*1.7+max(0.,normal.x)*.65);
    #include <opaque_fragment>`,
    );
  };
  function add(k, x, y, z, w, h, d, c, ry = 0, rz = 0, rx = 0) {
    if (k === "box" && [0xffbd63, 0xffc05c, 0xffbe63, 0xffb158].includes(c))
      k = "light";
    matrix.position.set(x, y, z);
    matrix.scale.set(w, h, d);
    matrix.rotation.set(rx, ry, rz);
    matrix.updateMatrix();
    materials[k] ??=
      k === "light" || k === "glow"
        ? new T.MeshBasicMaterial()
        : structureMaterial(k, maps[k]);
    const batch = (chunk(x, z).props[k] ??= {
      shape: shapes[k],
      material: materials[k],
      items: [],
    });
    batch.items.push([matrix.matrix.clone(), c]);
  }
  const box = (...args) => add("box", ...args),
    stone = (...args) => add("stone", ...args);
  const block = (x, z, w, d, top, base = -20) =>
    blocks.push({ x, z, w: w / 2, d: d / 2, top, base });
  const { tower, house, stable } = architecture({
    add,
    box,
    block,
    rand,
    pick,
  });
  const bazaar = market((x, z, w, d, h) => block(x, z, w, d, h + 8));
  bazaar.position.y = 8;
  scene.add(bazaar);
  stable();
  const ivory = 0xffecd4,
    gold = 0xffc956;
  for (const [x, y, z, r] of islands) {
    add("root", x, y - r * 0.56, z, r * 2, r * 1.12, r * 2, 0xb6a4a1);
    add("tower", x, y - 1, z, r * 2, 2, r * 2, 0xc4dc95);
    for (let j = 0; j < 90; j++) {
      const a = j * 2.4,
        b = r * (0.6 + rand() * 0.36),
        h = r * (0.24 + rand() * 0.68),
        u = x + cos(a) * b,
        v = z + sin(a) * b;
      add(
        "root",
        u,
        y - h / 2 - 0.2,
        v,
        r * 0.31,
        h,
        r * 0.31,
        pick([0xab9d9a, 0x786c6d, 0xc5b5a3]),
        a,
        0.18 * cos(a),
        -0.18 * sin(a),
      );
      if (j % 3 === 0) tree(u, y, v, 4 + rand() * 7);
    }
    tower(x, y, z, r * 0.12, r * 0.88);
    for (let i = 0; i < 6; i++)
      tower(
        x + r * 0.38 * cos((i * PI) / 3),
        y,
        z + r * 0.38 * sin((i * PI) / 3),
        r * 0.057,
        r * (0.22 + rand() * 0.26),
      );
  }
  function ring(x, y, z, r) {
    for (const [w, opacity] of [
      [0.19, 1],
      [0.58, 0.38],
      [1.58, 0.12],
    ]) {
      const obj = new T.Mesh(
        new T.TorusGeometry(r, w, 6, 160),
        new T.MeshBasicMaterial({
          color: gold,
          fog: false,
          transparent: true,
          opacity,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      obj.position.set(x, y, z);
      obj.rotation.x = PI / 2 - 0.09;
      scene.add(obj);
    }
  }
  ring(115, 139, -110, 41);
  ring(-94, 122, -47, 16);
  for (let j = 0; j < 24; j++) {
    const a = (j * PI) / 12,
      x = 115 + 56 * cos(a),
      z = -110 + 56 * sin(a);
    stone(
      115 + 56 * cos(a + PI / 24),
      72,
      -110 + 56 * sin(a + PI / 24),
      3,
      12,
      15,
      ivory,
      -a - PI / 24,
    );
    tower(x, 67, z, 2.3, 12 + (j % 3 === 0 ? 7 : 0));
    if (j % 2 === 0)
      box(x + cos(a) * 2.4, 73, z + sin(a) * 2.4, 0.3, 9, 2.2, 0xb52734, -a);
    for (let k = 0; k < 6; k++) {
      const angle = a + (k * PI) / 72;
      stone(
        115 + 56 * cos(angle),
        78.6,
        -110 + 56 * sin(angle),
        3,
        1.3,
        1.2,
        ivory,
        -angle,
      );
      tree(115 + 60 * cos(angle), 67, -110 + 60 * sin(angle), 3 + rand() * 6);
    }
  }
  for (let i = 0; i < 36; i++) {
    const r = 8 + Math.sqrt(i) * 5.6,
      a = i * 2.4;
    tower(
      115 + r * cos(a),
      68,
      -110 + r * sin(a),
      3 + rand() * 3,
      10 + (47 - r) * (0.65 + rand() * 0.62),
    );
  }
  tower(115, 68, -110, 8.2, 72);
  function bridge(x, z, n, y, span) {
    const radius = span * 0.46;
    for (let j = 0; j < n; j++) {
      const u = x + j * span;
      stone(u, y / 2 - 5, z, span * 0.15, y + 8, 5, 0xcfaf93);
      stone(u + span / 2, y - 1, z, span, 2, 5, ivory);
      for (const s of [-1, 1])
        stone(u + span / 2, y + 0.35, z + s * 2.4, span, 0.76, 0.4, ivory);
      for (let k = 0; k < 12; k++) {
        const a = (PI * (k + 0.5)) / 12;
        stone(
          u + span / 2 + radius * cos(a),
          y - radius - 1 + radius * sin(a),
          z,
          1.45,
          radius * 0.29,
          5,
          k % 2 ? ivory : 0xe7c39e,
          0,
          a,
        );
      }
      block(u, z, span * 0.15, 5, y);
      block(u + span / 2, z, span, 5, y, y - 2);
      if (j % 3 === 0) tower(u, y, z - 2, 1.25, 5);
    }
  }
  bridge(-155, -89, 11, 68, 20);
  bridge(168, -89, 9, 68, 20);
  bridge(-124, 0, 6, 10, 13);
  for (let i = -4; i <= 4; i++)
    for (let j = -4; j <= 4; j++) {
      if (i === 0 || hypot(i, j) > 5) continue;
      const x = Math.sign(i) * (7 + 9 * abs(i)),
        z = j * 9;
      if (abs(i) > 1 && rand() < 0.27) tree(x, 8, z, 9);
      else house(x, z, 8, 7 + rand(), 6 + rand() * 2, 4.8 + rand() * 5);
    }
  tower(-10, 8, -47, 4, 19, 0xab492c);
  for (let i = 0; i < 90; i++) {
    const x = rand() * 360 - 180,
      z = rand() * 270 - 135,
      y = land(x, z);
    if (
      roads(x, z) > 10 &&
      y > 3 &&
      y < 24 &&
      abs(x) > 25 &&
      hypot(x, z) > 68 &&
      abs(z + 89) > 9
    )
      house(x, z, y - 2, 7, 7, 7);
  }
  for (let i = -8; i <= 7; i++)
    for (let j = 0; j < 11; j++)
      stone(
        i * 1.25,
        79.61,
        184 + j * 0.83,
        1.24,
        0.81,
        0.82,
        pick([0xe2c4a9, 0xffe8cd, 0xd9c3ac]),
      );
  for (const s of [-1, 1]) {
    const x = 2.35 + s * 4.7;
    stone(x, 84, 185, 1.22, 8, 1.36, ivory);
    for (const y of [80.2, 81, 86]) stone(x, y, 185, 1.62, 0.3, 1.73, ivory);
    block(x, 185, 1.35, 1.55, 88);
    for (let i = 0; i < 4; i++)
      tree(x + s * (6 + rand() * 3), 80, 186 + rand() * 4, 6 + rand() * 6);
  }
  for (let i = 0; i < 17; i++) {
    const a = ((i + 0.5) * PI) / 17;
    stone(
      2.35 + 4.7 * cos(a),
      87 + 4.7 * sin(a),
      185,
      1.25,
      0.96,
      1.48,
      ivory,
      0,
      a,
    );
  }
  box(-1.49, 83.6, 184.96, 0.88, 3.92, 0.05, 0x9a1c2b);
  for (const s of [-1, 1]) {
    box(-1.49 + s * 0.4, 83.6, 185, 0.024, 3.92, 0.025, gold);
    for (let i = 0; i < 3; i++)
      box(
        -1.49 + s * (0.16 - 0.025 * i),
        82.65 + i * 0.105,
        185,
        0.28,
        0.052,
        0.03,
        ivory,
        0,
        s * 0.65,
      );
  }
  box(-1.49, 82.75, 185, 0.046, 1.14, 0.04, ivory);
  add("rock", -1.49, 83.2, 185, 0.15, 0.25, 0.05, gold);
  // Exposed ledges break up the sheer cliff between the cascades.
  for (let i = 0; i < 175; i++) {
    const a = rand() * PI * 2,
      r = 64 + rand() * 5,
      x = 115 + r * cos(a),
      z = -110 + r * sin(a);
    if (z > -110 && [66, 71, 97, 136, 141, 147].some((u) => abs(u - x) < 6))
      continue;
    const h = 9 + rand() * 53,
      w = 5 + rand() * 11;
    add("root", x, h / 2, z, w, h, w, 0xbbaea2, a, 0.12 * cos(a));
    if (i % 2 === 0) tree(x, h - 0.6, z, 3 + rand() * 6, 3);
  }
  // Group rounded stones and reeds around the edge of the gravel bar.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 32; i++) {
      const z = 114 + rand() * 33,
        x = 90 + side * (3.8 + rand() * 7),
        size = 0.24 + rand() ** 3 * 2.4;
      for (let j = 1; j <= 6; j++) {
        const u = x + (rand() - 0.5) * 2.4,
          v = z + (rand() - 0.5) * 2.4,
          w = size / j;
        add(
          "rock",
          u,
          land(u, v),
          v,
          w,
          w * 0.73,
          w * 1.2,
          pick([0x79848b, 0x80746b, 0xad9c86]),
          rand() * PI,
          rand() * 0.6,
        );
      }
    }
  }
  const countryside = provinces(scene, {
    add,
    block,
    tree,
    house,
    tower,
    rand,
  });
  const magic = frontier(scene, { add, tree, block, tower, house, rand });
  const animals = wildlife(scene);
  const grid = new Map();
  const cell = (x, z) => Math.floor(x / 24) * 1000 + Math.floor(z / 24);
  for (const b of blocks) {
    for (
      let i = Math.floor((b.x - b.w - 2) / 24);
      i <= Math.floor((b.x + b.w + 2) / 24);
      i++
    )
      for (
        let j = Math.floor((b.z - b.d - 2) / 24);
        j <= Math.floor((b.z + b.d + 2) / 24);
        j++
      ) {
        const key = i * 1000 + j;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(b);
      }
  }
  function floor(x, z, y, radius = 0.26) {
    let height = max(-0.45, land(x, z));
    if (abs(x) < 10 && z >= 183.6 && z < 193) height = 80;
    for (const [u, h, v, r] of islands)
      if (hypot(x - u, z - v) < r && y > h - 3) height = h;
    for (const b of grid.get(cell(x, z)) ?? [])
      if (
        abs(x - b.x) < b.w + radius &&
        abs(z - b.z) < b.d + radius &&
        y > b.base - 1.8
      )
        height = max(height, b.top);
    return height;
  }
  return {
    floor,
    trunkHit,
    peopleClearance(p, height, dx, dy, dz) {
      let limit = 1;
      const lengthSq = dx * dx + dz * dz;
      for (const { position: feet } of bazaar.userData.people) {
        const x = feet.x - p.x,
          z = feet.z - p.z;
        const f = (x * dx + z * dz) / lengthSq;
        if (f <= 0 || f > limit + 1) continue;
        const gap = 0.58 ** 2 - (x - f * dx) ** 2 - (z - f * dz) ** 2;
        if (gap <= 0) continue;
        const near = max(0, f - Math.sqrt(gap / lengthSq));
        const h = p.y + height + dy * near - feet.y;
        if (h > -0.3 && h < 2.22) limit = Math.min(limit, near);
      }
      return limit;
    },
    update(t, camera, player) {
      clearDepth.value = Math.min(
        11,
        Math.hypot(
          camera.position.x - player.x,
          camera.position.y - player.y - 1.7,
          camera.position.z - player.z,
        ),
      );
      stream(player);
      magic(t, player);
      animals(t, player);
      sky.material.uniforms.dusk.value = player.dusk;
      sky.position.copy(camera.position);
      clock.value = t;
      water(t, camera, player);
      countryside(t, player);
      bazaar.userData.animate(t, player);
    },
  };
}
