import * as T from "three";

const { sin, cos, hypot, max, min, abs } = Math;
const fade = (r, a, b) => 1 - T.MathUtils.smoothstep(r, a, b);
export const edge = 900;
export const crossings = [94, 510];
export const riverX = (z) => -65 + 25 * sin(z * 0.026);
export const roads = (x, z) =>
  min(
    max(abs(x), z - 35, -480 - z),
    max(abs(abs(x) - 480), abs(z) - 1600),
    max(abs(x + 480), z - 1830, 1600 - z),
    max(min(abs(z - 510), abs(z + 480)), abs(x) - 1600),
    abs(max(abs(x), abs(z)) - 1600),
    max(abs(z - 94), x, -480 - x),
  );
export const roadHeight = (z) => 8 + 68 * T.MathUtils.smoothstep(-z, 240, 620);
export const districts = [
  ["Amberfields", -480, 350, 112],
  ["Briarwick", -480, 94, 84],
  ["Elderwood", -480, -122, 124],
  ["Frostgate", -480, -604, 105],
  ["Rivermeet", -134, 510, 85],
  ["Orchard Vale", 480, 330, 109],
  ["Rosehaven", 480, 44, 80],
  ["Highwatch", 480, -480, 108],
  ["Sailhaven", 1600, 510, 140],
  ["Silverbough", -1600, -480, 145],
  ["Anvil Deep", -480, -1600, 150],
  ["Starfall Spires", 1600, -480, 135],
  ["The Fallen Choir", 480, 1600, 120],
  ["Moonpetal Glade", -1600, 510, 118],
  ["Mirefen", -480, 1600, 130],
];
export const trailX = (z) =>
  1.35 * sin((z - 48) * 0.09) * fade(abs(z - 80), 20, 37);
export function land(x, z) {
  const outside = max(abs(x), abs(z));
  const distance = roads(x, z);
  if (outside > 600) {
    const alpine = T.MathUtils.smoothstep(-z, 420, 1200);
    const crest = 1 - fade(distance, 8, 155);
    const folds =
      11 * sin(0.017 * x + 0.008 * z) +
      9 * cos(0.023 * z) +
      4 * sin(0.045 * x - 0.032 * z) +
      1.3 * cos(0.118 * z + 0.067 * x);
    const mountains =
      76 +
      39 * sin(0.018 * x + 0.009 * z) +
      27 * cos(0.034 * z - 0.021 * x) +
      13 * sin(0.09 * x) * cos(0.082 * z);
    let h =
      roadHeight(z) +
      (1 - fade(distance, 6, 43)) * folds +
      crest * alpine * mountains;
    if (abs(abs(x) - 1600) < 280 || abs(abs(z) - 1600) < 280) {
      for (let i = 8; i < districts.length; i++) {
        const [, a, b] = districts[i];
        h = T.MathUtils.lerp(
          h,
          i === 8 ? 1.3 : roadHeight(b),
          fade(hypot(x - a, z - b), 82, 280),
        );
      }
    }
    h = max(0.8, h);
    if (abs(x + 480) < 260 && z < -1605) {
      const u = abs(x + 480),
        v = -z - 1605;
      const wall = (1 - fade(v, 1, 20)) * fade(v, 74, 206) * fade(u, 93, 260);
      const ravine = 1 - fade(u, 8, 18);
      h +=
        wall *
        ravine *
        (96 +
          32 * cos(0.042 * x) +
          0.31 * mountains +
          7 * sin(x * 0.47 + z * 0.31));
    }
    const port = hypot(x - 1720, z - 510);
    if (port < 120) h = min(h, max(-6, (port - 103) * 0.82));
    if (abs(x + 480) < 260 && abs(z - 1600) < 260) {
      const wet = fade(hypot(x + 480, z - 1600), 126, 245);
      h = T.MathUtils.lerp(h, 1.6, wet);
      const mire = wet * (1 - fade(distance, 4, 11));
      h = T.MathUtils.lerp(h, 1.4 * sin(0.18 * x) * sin(0.12 * z) - 0.44, mire);
    }
    if (outside >= 720) return h;
    return T.MathUtils.lerp(
      valleyHeight(x, z, outside, distance),
      h,
      1 - fade(outside, 600, 720),
    );
  }
  return valleyHeight(x, z, outside, distance);
}
function valleyHeight(x, z, outside, distance) {
  const lake = hypot(x - 90, z - 65),
    town = fade(hypot(x, z), 51, 75);
  const cliff = fade(
    hypot(x - 115, z + 110) + 3 * sin(x * 0.21) * sin(z * 0.13),
    61,
    74,
  );
  const hills =
    10 +
    7 * sin(x * 0.051 + z * 0.019) +
    8 * cos(z * 0.063) +
    3 * sin(z * 0.12 + x * 0.09) +
    2 * sin(x * 0.23) * cos(z * 0.17) +
    max(0, hypot(x, z) - 200) * 0.19;
  const river = abs(x - riverX(z));
  // A gently sloping gravel bar runs out from the south bank.
  const bar =
    fade(abs(x - 90 + 2 * sin(z * 0.18)), 6, 18) * fade(abs(z - 133), 20, 30);
  const gravel = max(-0.28, (z - 140) * 0.14) + 0.04 * sin(x + z * 0.7);
  const valley = T.MathUtils.lerp(
    8 * town + (1 - town) * min(hills, (lake - 74) * 0.6, (river - 12) * 0.8),
    gravel,
    bar,
  );
  const road = fade(abs(x - trailX(z)), 6, 17) * fade(abs(z - 92), 46, 63);
  const stable = fade(max(abs(x) - 19, abs(z - 132) - 16), 0, 10);
  const trail =
    8 +
    4 * T.MathUtils.smoothstep(z, 84, 116) -
    3 * sin(Math.PI * T.MathUtils.smoothstep(z, 44, 100)) ** 2;
  const original = max(
    -6,
    T.MathUtils.lerp(T.MathUtils.lerp(valley, trail, road), 12, stable),
    -6 + 74 * cliff,
    -6 + 86 * fade(hypot(x + 4, z - 207), 24, 48),
  );
  if (outside < 205 && distance > 32) return original;
  const ridge = (1 - fade(-z, 245, 625)) * (1 - fade(distance, 9, 140));
  const peaks =
    max(ridge, T.MathUtils.smoothstep(outside, 600, 870)) *
    (51 +
      25 * sin(x * 0.026 + z * 0.016) +
      21 * cos(z * 0.049 - x * 0.012) +
      10 * sin(0.13 * x) * cos(0.072 * z) +
      4 * sin(0.31 * x + 0.23 * z) +
      2 * cos(0.52 * z - 0.34 * x));
  const high =
    roadHeight(z) +
    peaks +
    9 * sin(x * 0.023) * cos(z * 0.018) +
    4 * sin(x * 0.055 + z * 0.035) +
    2 * cos(z * 0.11);
  const open = T.MathUtils.lerp(high, original, fade(outside, 205, 326));
  const corridor = max(
    fade(distance, 6, 30),
    fade(abs(abs(x) - 480), 55, 98) * fade(abs(z - 195), 223, 278),
    fade(hypot(x + 134, z - 510), 49, 77),
  );
  const level = T.MathUtils.lerp(
    open,
    T.MathUtils.lerp(
      roadHeight(z),
      trail,
      fade(abs(x), 4, 26) * fade(abs(z - 94), 10, 32),
    ),
    corridor,
  );
  const bank = min(level, max(-5, (river - 11) * 0.74));
  return T.MathUtils.lerp(
    level,
    bank,
    fade(abs(z - 110), 435, 520) * fade(river, 24, 54),
  );
}

export async function textures() {
  const loader = new T.TextureLoader();
  const files = [
    "sky",
    "trees",
    "ground-0",
    "ground-1",
    "ground-2",
    "ground-3",
    "walls-0",
    "walls-1",
    "walls-2",
    "walls-3",
    "meadow",
    "bark",
  ];
  const maps = await Promise.all(
    files.map(async (name) => {
      const map = await loader.loadAsync(`/${name}.webp`);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      if (name !== "trees" && name !== "meadow")
        map.wrapS = map.wrapT = T.RepeatWrapping;
      if (name === "sky") map.wrapT = T.ClampToEdgeWrapping;
      return map;
    }),
  );
  const [
    sky,
    trees,
    grass,
    dirt,
    rock,
    cobbles,
    stone,
    wood,
    roof,
    plaster,
    meadow,
    bark,
  ] = maps;
  return {
    sky,
    trees,
    grass,
    dirt,
    rock,
    cobbles,
    stone,
    wood,
    roof,
    plaster,
    meadow,
    bark,
    masonry: stone,
    slate: roof,
    root: rock,
    tower: stone,
  };
}

export function structureMaterial(k, map) {
  if (!map) return new T.MeshLambertMaterial({ flatShading: true });
  const mat = new T.MeshStandardMaterial({
    map,
    roughness: 0.82,
    bumpMap: map,
    bumpScale: k === "stone" ? 0.21 : 0.065,
  });
  const scale = {
    wood: 2,
    stone: 3,
    roof: 3,
    plaster: 4,
    slate: 6,
    masonry: 5,
    root: 10,
    tower: 6,
    rock: 2,
  }[k];
  const round = ["masonry", "slate", "root", "tower"].includes(k);
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
   vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   vec2 span=abs(normal.y)>.95?size.xz:${round ? "vec2(size.x*3.14159,size.y)" : "vec2(abs(normal.x)>.5?size.z:size.x,size.y)"};
   vMapUv=uv*max(vec2(.05),span/${scale}.0);vBumpMapUv=vMapUv;`,
    );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <map_fragment>",
      `vec3 texel=texture2D(map,vMapUv).rgb;
   diffuseColor.rgb*=mix(texel,vec3(dot(texel,vec3(.33))),.62)*${k === "roof" || k === "wood" || k === "slate" ? "2.45" : "1.65"};`,
    );
  };
  mat.customProgramCacheKey = () => k;
  return mat;
}

function terrainTile(a, b, material) {
  const terrain = new T.PlaneGeometry(160, 160, 80, 80)
      .rotateX(-Math.PI / 2)
      .translate(a * 160 + 80, 0, b * 160 + 80),
    pos = terrain.attributes.position,
    weights = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = land(x, z);
    pos.setY(i, y);
    const noise = (sin(x * 73.21 + z * 17.07) + 1) * 0.5;
    const road = abs(x - trailX(z));
    const path = fade(road + noise * 0.6, 2.6, 4.7) * fade(abs(z - 91), 53, 65);
    weights.push(
      max(
        path,
        fade(y, 0.5, 1.7),
        fade(roads(x, z) + 0.35 * sin(x + z), 2.85, 4.8),
      ),
      fade(hypot(x, z), 40, 48),
      0.87 + 0.16 * sin(x * 0.32 + z * 0.21) + noise * 0.24,
    );
  }
  terrain.setAttribute("color", new T.Float32BufferAttribute(weights, 3));
  terrain.computeVertexNormals();
  for (let i = 0; i < pos.count; i++) {
    if (i % 81 !== 0 && i % 81 !== 80 && i >= 81 && i < 6480) continue;
    const x = pos.getX(i),
      z = pos.getZ(i);
    const n = new T.Vector3(
      land(x - 2, z) - land(x + 2, z),
      4,
      land(x, z - 2) - land(x, z + 2),
    ).normalize();
    terrain.attributes.normal.setXYZ(i, n.x, n.y, n.z);
  }
  const ground = new T.Mesh(terrain, material);
  ground.receiveShadow = true;
  return ground;
}

// Ground cover is local to a terrain tile. Its seed depends only on the tile.
function understory() {
  const vertices = [],
    colors = [];
  function triangle(a, b, c, tint) {
    vertices.push(...a, ...b, ...c);
    const color = new T.Color(tint);
    for (const k of [0.55, 0.88, 1.18])
      colors.push(color.r * k, color.g * k, color.b * k);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const point = (t, w) => [
      cos(a) * t - sin(a) * w,
      0.03 + 0.58 * sin(t * 2.42),
      sin(a) * t + cos(a) * w,
    ];
    triangle(point(0, -0.024), point(0, 0.024), point(1, 0), 0x7b9a44);
    for (let j = 1; j <= 6; j++)
      for (const side of [-1, 1]) {
        const t = j * 0.124;
        triangle(
          point(t, 0),
          point(t + 0.096, 0),
          point(t + 0.23, side * (0.18 - 0.11 * t)),
          i % 2 ? 0x8faa49 : 0x579347,
        );
      }
  }
  const fern = new T.BufferGeometry();
  fern.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  fern.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  fern.computeVertexNormals();
  const shapes = [
    fern,
    new T.DodecahedronGeometry(0.5),
    new T.CylinderGeometry(0.22, 0.28, 1, 8),
    new T.IcosahedronGeometry(0.5),
  ];
  const foliage = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
    }),
    solid = new T.MeshLambertMaterial();
  const temp = new T.Object3D();
  return ({ x, z, mesh, key }) => {
    let seed = key + 100000;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const batches = shapes.map(() => []);
    function put(i, u, y, v, w, h, d, tint, angle, tilt = 0) {
      temp.position.set(u, y, v);
      temp.scale.set(w, h, d);
      temp.rotation.set(0, angle, tilt);
      temp.updateMatrix();
      batches[i].push([temp.matrix.clone(), new T.Color(tint)]);
    }
    for (let i = 0; i < 510; i++) {
      const u = x + next() * 160 - 80,
        v = z + next() * 160 - 80;
      if (
        roads(u, v) < 5 ||
        hypot(u, v) < 65 ||
        (abs(u) < 10 && v > 0) ||
        hypot(u - 1600, v - 510) < 74 ||
        (abs(abs(u) - 480) < 52 && v > 35 && v < 440)
      )
        continue;
      const y = land(u, v);
      if (y < 0.4 || y > 54 || abs(land(u + 1, v) - y) > 0.7) continue;
      const a = next() * 6.28,
        w = 0.33 + next() * 0.86;
      if (i % 23 === 0) {
        const tilt = Math.atan(
          (land(u + cos(a), v - sin(a)) - land(u - cos(a), v + sin(a))) / 2,
        );
        put(2, u, y + 0.15, v, w, 3.1 * w, w, 0x604332, a, tilt - 1.57);
      } else if (i % 4 === 0)
        put(1, u, y, v, w * 1.3, w * 0.74, w, 0x8e8774, a, 0.22);
      else if (i % 3 === 0) {
        const tint = [0xffda67, 0xffeed6, 0xa188ef, 0xe987a3][i % 4];
        for (let j = 0; j < 7; j++) {
          const dx = u + next() - 0.5,
            dz = v + next() - 0.5,
            h = 0.21 + next() * 0.36,
            b = land(dx, dz);
          put(2, dx, b + h / 2, dz, 0.046, h, 0.046, 0x637e32, 0);
          put(3, dx, b + h, dz, 0.13, 0.09, 0.13, tint, a);
        }
      } else put(0, u, y - 0.04, v, w, w, w, 0xffffff, a);
    }
    batches.forEach((items, i) => {
      if (!items.length) return;
      const m = new T.InstancedMesh(
        shapes[i],
        i ? solid : foliage,
        items.length,
      );
      items.forEach(([matrix, color], j) => {
        m.setMatrixAt(j, matrix);
        m.setColorAt(j, color);
      });
      m.receiveShadow = true;
      mesh.add(m);
    });
  };
}

export function landscape(scene, maps, rand) {
  const plant = understory();
  const trunksByCell = new Map(),
    clearDepth = { value: 0 };
  const cell = (x, z) => Math.floor(x / 12) * 1000 + Math.floor(z / 12);
  // Sweep the rider's footprint; an overlapping spawn can always move out.
  function trunkHit(p, x, z, radius) {
    const nearby = trunksByCell.get(cell(p.x, p.z));
    if (!nearby) return;
    const dx = x - p.x,
      dz = z - p.z,
      length = dx * dx + dz * dz;
    if (!length) return;
    for (const tree of nearby) {
      if (p.y + 2 < tree.y || p.y > tree.y + 0.46 * tree.h) continue;
      const u = tree.x - p.x,
        v = tree.z - p.z;
      const f = Math.min(1, (u * dx + v * dz) / length);
      if (
        f > 0 &&
        (u - f * dx) ** 2 + (v - f * dz) ** 2 < (radius + tree.radius) ** 2
      )
        return tree;
    }
  }
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.91,
  });
  material.onBeforeCompile = (s) => {
    for (const key of ["grass", "dirt", "rock", "cobbles"])
      s.uniforms[key] = { value: maps[key] };
    s.vertexShader =
      "varying vec3 ground; varying vec3 slope;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nground=position;slope=normal;",
      );
    s.fragmentShader =
      "uniform sampler2D grass,dirt,rock,cobbles; varying vec3 ground; varying vec3 slope;\n" +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
   vec2 p=ground.xz;
   vec3 field=texture2D(grass,p*.23).rgb;
   float brush=sin(p.x*.089+sin(p.y*.12))+cos(p.y*.15+p.x*.06)+field.g*1.8;
   field*=mix(vec3(.58,.68,.52),vec3(1.43,1.13,.84),smoothstep(-1.,2.3,brush));
   float trail=abs(sin(p.x*.036+sin(p.y*.044)*.62+sin(p.y*.018)));
   float footpath=(1.-smoothstep(.016,.067,trail+.01*brush))*smoothstep(70.,160.,length(p));
   float track=max(.74*footpath,smoothstep(.2,.78,vColor.r+.35*(field.g-.3)));
   vec3 sand=texture2D(dirt,p*.28).rgb;
   vec3 c=mix(field*vec3(.78,.91,1.15),sand*1.35,track);
   c=mix(c,texture2D(cobbles,p*.39).rgb,vColor.g);
   float quay=(1.-smoothstep(48.,68.,abs(p.y-510.)))*(1.-smoothstep(28.,48.,abs(p.x-1585.)));
   c=mix(c,texture2D(cobbles,p*.29).rgb,quay);
   float cities=1.-smoothstep(78.,145.,length(vec2(abs(p.x)-1600.,p.y+480.)));
   float swamp=1.-smoothstep(110.,195.,distance(p,vec2(-480.,1600.)));
   c=mix(c, mix(field*vec3(.82,1.32,.72),sand*vec3(.46,.39,.24),max(track,1.-smoothstep(.3,1.18,ground.y))),swamp);
   c=mix(c,mix(field*vec3(.83,1.58,1.12),texture2D(cobbles,p*.24).rgb*1.55,track),cities);
   vec3 crag=mix(texture2D(rock,ground.xy*.08).rgb,texture2D(rock,ground.zy*.08).rgb,abs(slope.x));
   diffuseColor.rgb=mix(c,crag,1.-smoothstep(.51,.83,slope.y))*vColor.b;
   float snow=smoothstep(44.,81.,ground.y+field.g*17.-track*25.)*smoothstep(282.,439.,-p.y)*smoothstep(.38,.86,slope.y);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.76,.91)*(.82+field.g*.52),snow*(1.-cities));
   vec2 glade=p-vec2(-1600.,510.);
   if(length(glade)<100.){
     float a=floor(atan(glade.y,glade.x)*2.387324+.5)*.418879;
     vec2 source=23.*vec2(cos(a),sin(a));
     float halo=step(5.,min(abs(source.x),abs(source.y)))*(1.-smoothstep(.3,5.8,distance(glade,source)));
     diffuseColor.rgb+= (vec3(.05,.16,.22)+vec3(.35,1.8,2.5)*halo)*(.36+field.g*1.8)*(1.-smoothstep(65.,100.,length(glade)));
   }
   diffuseColor.rgb*=.59+.41*smoothstep(.03,.52,ground.y+.14*field.r);`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
         roughnessFactor=mix(.29,roughnessFactor,smoothstep(.04,.49,ground.y+.14*field.r));`,
        );
  };
  const loaded = new Map(),
    chunks = new Map();
  function chunk(x, z) {
    const a = Math.floor(x / 320),
      b = Math.floor(z / 320),
      key = a * 1000 + b;
    if (!chunks.has(key))
      chunks.set(key, {
        x: a * 320 + 160,
        z: b * 320 + 160,
        forest: [],
        props: {},
      });
    return chunks.get(key);
  }
  let pending = [],
    lastX = Infinity,
    lastZ = Infinity;
  function stream({ x, z, dusk = 0 }) {
    mat.color.setRGB(1 - 0.87 * dusk, 1 - 0.93 * dusk, 1 - 0.54 * dusk);
    const moved = hypot(x - lastX, z - lastZ);
    if (moved > 48) {
      lastX = x;
      lastZ = z;
      for (const tile of chunks.values()) {
        const d = hypot(tile.x - x, tile.z - z);
        if (d < 960 && !tile.group) {
          tile.group = new T.Group();
          fill(tile);
          scene.add(tile.group);
        } else if (d > 1080 && tile.group) {
          scene.remove(tile.group);
          for (const obj of tile.group.children) obj.dispose();
          tile.group = null;
        }
      }
      pending = [];
      for (const [key, tile] of loaded)
        if (hypot(tile.x - x, tile.z - z) > 1010) {
          scene.remove(tile.mesh);
          tile.mesh.geometry.dispose();
          for (const m of tile.mesh.children) m.dispose();
          loaded.delete(key);
        } else if (!tile.planted && hypot(tile.x - x, tile.z - z) < 275) {
          plant(tile);
          tile.planted = true;
        }
      for (let a = Math.floor(x / 160) - 6; a <= Math.floor(x / 160) + 6; a++)
        for (
          let b = Math.floor(z / 160) - 6;
          b <= Math.floor(z / 160) + 6;
          b++
        ) {
          const key = a * 1000 + b,
            u = a * 160 + 80,
            v = b * 160 + 80,
            r = hypot(u - x, v - z);
          if (r < 955 && !loaded.has(key))
            pending.push({ key, a, b, x: u, z: v, r });
        }
      pending.sort((a, b) => b.r - a.r);
    }
    while (pending.length) {
      const tile = pending.pop();
      tile.mesh = terrainTile(tile.a, tile.b, material);
      if (tile.r < 275) {
        plant(tile);
        tile.planted = true;
      }
      scene.add(tile.mesh);
      loaded.set(tile.key, tile);
      if (moved < 300 || !pending.length || pending.at(-1).r > 520) break;
    }
  }
  const meadow = [],
    clock = { value: 0 };
  function tree(
    x,
    y,
    z,
    h,
    kind = rand() < 0.62
      ? rand() < 0.5
        ? 0
        : 3
      : rand() < 0.14
        ? 2
        : rand() < 0.52
          ? 1
          : 4,
  ) {
    if (z > 42 && z < 121 && abs(x) < 12) {
      x = Math.sign(x) * (12 + abs(x) * 0.34);
      y = land(x, z) - 0.35;
      if (y < 0.4) return;
    }
    const radius =
      h *
      ([1, 4, 5].includes(kind) ? 0.043 : 0.022) *
      (1 + 0.21 * sin(x * 4 + z));
    // Leave room to ride between mature trees, including across tile seams.
    if (abs(x + 480) < 160 && z < -8 && z > -320) {
      if (hypot(x + 515, z + 124) < 14 || hypot(x + 423, z + 183) < 19 || y < 0)
        return;
      if (sin(x * 3 + z * 7) > 0.84) h = 3.3 + sin(z);
      for (const other of trunksByCell.get(cell(x, z)) ?? [])
        if (hypot(x - other.x, z - other.z) < radius + other.radius + 3.1)
          return;
    }
    const trunk = {
      x,
      y,
      z,
      h,
      kind,
      radius: min(radius, h * 0.051),
      shade: 0.85 + 0.18 * sin(x * 7 + z * 9),
    };
    chunk(x, z).forest.push(trunk);
    const reach = radius + 4.6;
    for (
      let i = Math.floor((x - reach) / 12);
      i <= Math.floor((x + reach) / 12);
      i++
    )
      for (
        let j = Math.floor((z - reach) / 12);
        j <= Math.floor((z + reach) / 12);
        j++
      ) {
        const id = i * 1000 + j;
        if (!trunksByCell.has(id)) trunksByCell.set(id, []);
        trunksByCell.get(id).push(trunk);
      }
  }
  for (let i = 0; i < 9400; i++) {
    const x = rand() * 790 - 395,
      z = rand() * 790 - 395,
      y = land(x, z);
    if (
      y > 1 &&
      roads(x, z) > 7 &&
      hypot(x, z) > 54 &&
      hypot(x - 115, z + 110) > 74 &&
      hypot(x, z - 185) > 20 &&
      abs(x) > 7 &&
      abs(z + 89) > 4 &&
      !(abs(x - 90) < 5 && z > 139 && z < 158) &&
      sin(x * 0.12) + cos(z * 0.15) > -0.66 &&
      !(abs(x) < 24 && z > 110 && z < 155) &&
      abs(land(x + 1, z) - y) < 1.3
    )
      tree(x, y - 0.35, z, 5 + rand() * 12);
  }
  for (let i = 0; i < 21; i++) {
    const z = 45 + i * 3.5,
      x = (i % 2 ? -1 : 1) * (6 + rand() * 3) + trailX(z);
    if ((x > 0 && z < 91) || roads(x, z) < 5) continue;
    tree(x, land(x, z) - 0.25, z, 7 + rand() * 7, [4, 2, 1, 3, 5][i % 5]);
  }
  for (const x of [-1, 1])
    for (const z of [118, 145])
      tree(x * 6.5, 12, z, 9, x > 0 && z === 145 ? 5 : 1);
  for (let i = 0; i < 20600; i++) {
    const x = rand() * 1580 - 790,
      z = rand() * 1580 - 790;
    if (
      max(abs(x), abs(z)) < 380 ||
      roads(x, z) < 10 ||
      (abs(abs(x) - 480) < 65 && z > -30 && z < 445) ||
      hypot(x + 134, z - 510) < 65
    )
      continue;
    if (sin(x * 0.029) + cos(z * 0.051) < -0.12) continue;
    const y = land(x, z);
    if (y > 1 && y < 112 && abs(y - land(x + 1, z)) < 1.1)
      tree(x, y - 0.6, z, 8 + rand() * 16, z < -220 ? 3 : pickTree(rand()));
  }
  function pickTree(r) {
    return r < 0.55 ? 3 : r < 0.85 ? 0 : 1;
  }
  for (let i = 0; i < 1260; i++) {
    const z = -258 + rand() * 246,
      x = -480 + (i % 2 ? 1 : -1) * (10 + rand() * 135),
      y = land(x, z);
    tree(x, y - 0.52, z, 14 + rand() * 19, i % 7 ? 3 : 0);
    const opposite = -960 - x,
      north = z - 44;
    tree(opposite, land(opposite, north) - 0.52, north, 19 + 6 * sin(x), 3);
    meadow.push([x, y, z, 0.7 + rand()]);
  }
  for (const x of [-480, 480])
    for (let i = 0; i < 2200; i++) {
      const u = x + (i % 2 ? 1 : -1) * (3.6 + rand() * 6.4),
        z = rand() * 729 - 279;
      if (roads(u, z) < 3.5) continue;
      if (sin(z * 0.23 + u * 0.16) > -0.4)
        meadow.push([u, land(u, z), z, 0.12 + rand() ** 2 * 0.39]);
    }
  // Crossed tufts follow the ground on both sides of the riding trail.
  for (let i = 0; i < 5100; i++) {
    const z = i < 2700 ? 43 + rand() * 114 : rand() * 420 - 210,
      x =
        i < 2700
          ? trailX(z) + (rand() < 0.5 ? -1 : 1) * (3.1 + rand() * 16)
          : rand() * 420 - 210;
    const y = land(x, z);
    if (
      y < 0.7 ||
      hypot(x, z) < 43 ||
      abs(land(x + 1, z) - y) > 0.9 ||
      y > 60 ||
      (x < -6 && z > 118 && z < 144 && x > -18)
    )
      continue;
    if (z > 42 && z < 155 && abs(x - trailX(z)) < 3.3) continue;
    meadow.push([x, y, z, 0.17 + rand() ** 2 * 0.52]);
  }
  for (let j = 0; j < 64; j++)
    meadow.push([
      j % 2 ? 3.9 + rand() * 2 : -1.2 - rand() * 0.9,
      80,
      183.94 + rand() * 1.47,
      0.32 + rand() * 0.45,
    ]);
  // Use individual curved blades where the water reveals the roots.
  const reeds = [],
    colors = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 340; i++) {
      const x = 90 + side * (3.5 + rand() * 9),
        z = 112 + rand() * 39,
        y = land(x, z);
      if (y < -0.44 || sin(z * 0.7 + x) < -0.25) continue;
      if (y > 0.22) meadow.push([x, y, z, 0.62 + rand() * 0.82]);
      else
        for (let j = 0; j < 24; j++) {
          const a = rand() * 6.28,
            dx = cos(a),
            dz = sin(a),
            length = 0.55 + rand() * 0.67,
            bend = 0.08 + rand() * 0.48,
            tint = 0.55 + rand() * 0.7;
          for (const [v, w] of [
            [0, -1],
            [0, 1],
            [0.6, 1],
            [0.6, 1],
            [0.6, -1],
            [0, -1],
            [0.6, -1],
            [0.6, 1],
            [1, 0],
          ]) {
            const r = 0.09 + bend * v * v,
              width = w * 0.024;
            reeds.push(
              x + r * dx + width * dz,
              y - 0.1 + v * length,
              z + r * dz - width * dx,
            );
            colors.push(
              tint * (0.03 + v * v * 0.48),
              tint * (0.045 + v * 0.35),
              0.015 + v * 0.04,
            );
          }
        }
    }
  }
  const rushes = new T.BufferGeometry();
  rushes.setAttribute("position", new T.Float32BufferAttribute(reeds, 3));
  rushes.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  rushes.computeVertexNormals();
  scene.add(
    new T.Mesh(
      rushes,
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
  );
  const temp = new T.Object3D();
  const blades = new T.PlaneGeometry(2.6, 1, 3, 2).translate(0, 0.36, 0);
  const grassMat = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    map: maps.meadow,
    alphaTest: 0.38,
    alphaToCoverage: true,
  });
  grassMat.onBeforeCompile = (s) => {
    s.uniforms.time = clock;
    s.vertexShader =
      "uniform float time;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
  transformed.x+=position.y*position.y*.18*sin(time*2.+instanceMatrix[3].x*.8+instanceMatrix[3].z);vColor.rgb*=.38+position.y*.78;`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <alphatest_fragment>",
      `diffuseColor.a*=smoothstep(.0,.24,min(vMapUv.x,1.-vMapUv.x))*smoothstep(0.,.19,vMapUv.y);
  #include <alphatest_fragment>`,
    );
  };
  const grassMesh = new T.InstancedMesh(blades, grassMat, meadow.length * 2);
  meadow.forEach(([x, y, z, h], i) => {
    for (let j = 0; j < 2; j++) {
      temp.position.set(x, y, z);
      temp.rotation.set(0, i * 2.4 + j * 1.57, 0);
      temp.scale.set(h, h, h);
      temp.updateMatrix();
      grassMesh.setMatrixAt(2 * i + j, temp.matrix);
      grassMesh.setColorAt(
        2 * i + j,
        new T.Color().setScalar(0.56 + 0.54 * rand()),
      );
    }
  });
  scene.add(grassMesh);
  const bark = new T.CylinderGeometry(0.32, 1, 1, 10, 5, true),
    barkMat = new T.MeshLambertMaterial({ map: maps.bark, vertexColors: true });
  const { position, uv } = bark.attributes,
    tint = [];
  // Concentrate the rings at the foot so ridges widen into buttress roots.
  for (let i = 0; i < position.count; i++) {
    const j = Math.floor(i / 11),
      a = uv.getX(i) * Math.PI * 2;
    const t = [1, 0.63, 0.36, 0.24, 0.16, 0][j];
    const r =
      [0.33, 0.61, 0.79, 0.92, 1.27, 1.59][j] *
      (1 + (0.05 + 0.36 * fade(t, 0.15, 0.26)) * cos(5 * a));
    position.setXYZ(
      i,
      sin(a) * r + 0.43 * t * t,
      t - 0.5,
      cos(a) * r + 0.16 * sin(7 * t),
    );
    uv.setXY(i, uv.getX(i) * 2, t * 6);
    const moss = fade(t + 0.036 * sin(3 * a), 0.16, 0.27);
    tint.push(1 - 0.53 * moss, 1 + 0.27 * moss, 1 - 0.72 * moss);
  }
  bark.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  bark.computeVertexNormals();
  const limb = new T.CylinderGeometry(0.09, 0.5, 1, 5, 1, true);
  const white = new Float32Array(limb.attributes.position.count * 3).fill(1);
  limb.setAttribute("color", new T.BufferAttribute(white, 3));
  const species = [0xe5e3d9, 0x96755e, 0xc18567, 0x827569, 0xb49577];
  const crowns = [];
  function fill({ group, forest, props, x: cx, z: cz }) {
    for (const { shape, material, items } of Object.values(props)) {
      const mesh = new T.InstancedMesh(shape, material, items.length);
      items.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new T.Color(color));
      });
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    if (!forest.length) return;
    // Keep a single rooted trunk below each crown, even when seen edge-on.
    const trunks = new T.InstancedMesh(bark, barkMat, forest.length);
    const branches =
      hypot(cx + 480, cz + 150) < 330
        ? new T.InstancedMesh(limb, barkMat, forest.length * 6)
        : null;
    forest.forEach(({ x, y, z, h, radius }, i) => {
      temp.position.set(x, y + h * 0.19, z);
      temp.rotation.set(0, i, 0);
      temp.scale.set(radius, h * 0.54, radius);
      temp.updateMatrix();
      trunks.setMatrixAt(i, temp.matrix);
      const color = new T.Color(species[i % species.length]);
      trunks.setColorAt(i, color);
      if (!branches) return;
      for (let j = 0; j < 6; j++) {
        const root = j < 3,
          a = i + j * 2.4;
        const reach = root ? radius * 3.2 : h * (0.04 + 0.036 * (j - 3));
        const angle = root ? 2.17 : 1.02 + 0.31 * sin(i + j);
        const base = root
          ? min(1.45, h * 0.19)
          : min(h * 0.36, 3.5 + 0.95 * (j - 3) + 0.86 * sin(i));
        const width = radius * (root ? 0.91 : 0.46);
        temp.position.set(x, y + base, z);
        temp.rotation.set(0, a, -angle, "YXZ");
        temp.translateY(reach / 2);
        temp.scale.set(width, reach, width);
        temp.updateMatrix();
        branches.setMatrixAt(i * 6 + j, temp.matrix);
        branches.setColorAt(i * 6 + j, root ? new T.Color(0x82904f) : color);
      }
    });
    if (branches) {
      branches.receiveShadow = true;
      group.add(branches);
    }
    trunks.castShadow = trunks.receiveShadow = true;
    trunks.name = "trunks";
    group.add(trunks);
    crowns.forEach((geo, k) => {
      const items = forest.filter((f) => f.kind === k);
      if (!items.length) return;
      const mesh = new T.InstancedMesh(geo, mat, items.length * 3);
      mesh.name = "crown" + k;
      items.forEach(({ x, y, z, h, shade }, i) => {
        for (let j = 0; j < 3; j++) {
          temp.rotation.set(0, i * 2.4 + (j * Math.PI * 2) / 3, 0);
          const clearance = min(h * 0.34, 5.6);
          temp.scale.set(h * 0.76, h - clearance, h);
          temp.position.set(x, y + (h + clearance) / 2, z);
          temp.updateMatrix();
          mesh.setMatrixAt(i * 3 + j, temp.matrix);
          mesh.setColorAt(i * 3 + j, new T.Color().setScalar(shade));
        }
      });
      mesh.castShadow = true;
      group.add(mesh);
    });
  }
  const mat = new T.MeshBasicMaterial({
    map: maps.trees,
    alphaTest: 0.31,
    side: T.DoubleSide,
    alphaToCoverage: true,
  });
  // Dither only foreground fragments. The trunk and crown vertices never move.
  for (const m of [mat, barkMat])
    m.onBeforeCompile = (shader) => {
      shader.uniforms.clearDepth = clearDepth;
      shader.fragmentShader =
        "uniform float clearDepth;\n" +
        shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
      float viewDepth=1./gl_FragCoord.w;
      if(viewDepth<clearDepth+.7){
        float coverage=smoothstep(clearDepth-.45,clearDepth+.7,viewDepth);
        if(coverage<=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
      }`,
        );
    };
  for (let k = 0; k < 6; k++) {
    const geo = new T.PlaneGeometry(1, 1, 4, 1),
      uv = geo.attributes.uv;
    for (let j = 0; j < uv.count; j++) {
      const span = geo.attributes.position.getX(j);
      geo.attributes.position.setZ(j, 0.65 * span * span);
      uv.setXY(
        j,
        ((k % 3) + 0.012 + uv.getX(j) * 0.976) / 3,
        ((k < 3 ? 1 : 0) + 0.009 + uv.getY(j) * 0.982) / 2,
      );
    }
    crowns.push(geo);
  }
  return { tree, chunk, clock, stream, trunkHit, clearDepth };
}
