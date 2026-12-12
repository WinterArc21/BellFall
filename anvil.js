import * as T from "three";
import { land } from "./landscape.js";

const { sin, cos, PI } = Math;
const slate = 0x697381,
  granite = 0xe0e3de,
  snow = 0xe2efff,
  bronze = 0xe7ae59,
  shadow = 0x303846;
export function anvil(scene, { add, rand, tree, block }) {
  const stone = (...args) => add("stone", ...args),
    sides = [-1, 1];
  // The pass continues beneath a vaulted roof through the cleft.
  for (let i = 0; i < 12; i++) {
    const z = -1616 - i * 6;
    stone(-480, 111, z, 26, 11, 6.1, slate);
    block(-480, z, 26, 6, 116.5, 105.5);
    for (const s of sides) {
      stone(-480 + s * 11, 90, z, 6, 30, 6.2, slate);
      block(-480 + s * 11, z, 6, 6, 105);
      if (i % 2 === 0)
        add("light", -480 + s * 7.89, 80, z, 0.34, 2, 0.53, 0xff9b3c);
    }
    for (let j = 0; j < 3; j++) {
      const x = -480 + rand() * 6 - 3,
        w = 40 - j * 4 + rand() * 5,
        d = 16 + rand() * 6,
        y = 120 + j * 10 + rand() * 2;
      add("masonry", x, y, z - 5, w, 13, d, slate);
      add("tower", x, y + 6.7, z - 5, w + 0.6, 1, d + 0.7, snow);
    }
  }
  for (const s of sides) {
    // Overlapping shelves retreat up the ravine. Keep the same random
    // draw count as the old scree so later frontier districts don't move.
    for (let i = 0; i < 23; i++) {
      let base = 72;
      for (let j = 0; j < 10; j++) {
        const x = -480 + s * (26 + i * 6 + rand() * 4),
          h = 8 + rand() * 9,
          w = 27 + rand() * 10,
          d = 27 + rand() * 9,
          z = (i < 4 ? -1613 : -1606) - d / 2 - j * 0.85 - rand() * 4;
        if ((i % 3 === 0 && j < 8) || j < 2) {
          const tint = [0x838a96, 0x939ca5, 0x747e90][(i + j) % 3];
          add("masonry", x, base + h / 2 - 1, z, w, h + 2, d, tint);
          if ((i + j) % 3 !== 1)
            add("tower", x, base + h, z, w + 0.8, 1.4, d + 1, snow);
        }
        base += h;
      }
    }
    for (let j = 0; j < 88; j++) {
      const x = -480 + s * (35 + rand() * 49),
        z = -1592 + rand() * 81;
      const h = land(x, z);
      if (j % 4 === 1) tree(x, h - 0.7, z, 10 + rand() * 17, 3);
      else add("rock", x, h, z, 4 + rand() * 6, 1 + rand() * 2, 6, snow, j);
    }
    // Recessed pylons behind the pale figures. The crossroad is at -1600.
    const u = -480 + s * 26;
    stone(u, 101, -1616, 28, 52, 11, shadow);
    block(u, -1616, 28, 11, 127);
    for (let j = 0; j < 13; j++)
      stone(u + s * 11, 78 + 4 * j, -1610, 5, 3.88, 6, slate);
    for (const y of [78, 82, 123, 126]) {
      stone(u, y, -1610, 21, 2, 12, granite);
      stone(u, y + 1, -1610, 21.4, 0.54, 12.3, bronze);
    }
    add("box", u, 127.6, -1610, 22, 0.85, 12.7, snow);
    stone(u, 79, -1609, 19, 7, 10, slate);
    block(u, -1609, 21, 10.5, 127);

    // Fluted robes, girdle and clasped gauntlets below tiered pauldrons.
    add("masonry", u, 96, -1609, 12, 23, 8, granite);
    for (let j = -4; j <= 4; j++)
      stone(u + j * 1.35, 90, -1605.6, 1, 11, 2, 0xb1becd, 0, j * 0.038);
    add("masonry", u, 96, -1609, 13, 2, 9.3, bronze);
    stone(u, 96, -1604.3, 2.5, 2.5, 1, granite, 0, PI / 4);
    for (const a of sides) {
      stone(u + a * 3.3, 84.4, -1607.4, 5.2, 3, 7, granite);
      add("masonry", u + a * 6, 103, -1609, 5.5, 10, 6, granite);
      for (let j = 0; j < 3; j++)
        add("masonry", u + a * 6, 105 + j * 1.6, -1609, 8 - j, 2, 8 - j,
          j === 0 ? bronze : granite, 0, -a * 0.26);
      add("rock", u + a * 6, 109, -1609, 6, 2, 6, snow);
      stone(u + a * 4.7, 100, -1606, 7, 3.6, 4, granite, 0, -a * 0.3);
      stone(u + a * 3.3, 100.5, -1605.8, 1, 4, 4.3, bronze, 0, -a * 0.3);
      for (let j = 0; j < 4; j++)
        stone(u + a * 1.4, 99.9 + j * 0.8, -1604.8, 2.55, 0.72, 2.5, granite);
    }

    // Deep eye sockets, ridged brow, sweeping moustache and braided beard.
    add("masonry", u, 112, -1609, 9, 10, 7, granite);
    for (let j = -4; j <= 4; j++) {
      const h = 9 - Math.abs(j) * 1.15;
      add("root", u + j * 0.84, 111 - h / 2, -1605.2, 1.9, h, 2.4,
        j % 2 ? 0xabbccc : granite, 0, -j * 0.065);
    }
    for (const a of sides) {
      stone(u + a * 3.9, 111, -1606.4, 1.3, 7, 2.3, slate);
      stone(u + a * 1.9, 113.4, -1605.6, 2.8, 1.3, 1.5, shadow);
      add("light", u + a * 1.75, 113.4, -1604.8, 1.28, 0.24, 0.2, 0xffb957);
      stone(u + a * 1.9, 114.3, -1605.2, 3.6, 1.2, 2.2, granite, 0, a * 0.25);
      stone(u + a * 1.7, 109.8, -1604.4, 4, 1.3, 1.55, granite, 0, -a * 0.49);
    }
    stone(u, 112.4, -1604.7, 1.6, 3.8, 2.4, granite);
    add("rock", u, 116.7, -1609, 11, 8, 9, slate);
    add("masonry", u, 116, -1609, 10.6, 1.6, 9, bronze);
    stone(u, 117.5, -1604.5, 2.6, 2.6, 1, bronze, 0, PI / 4);
    add("rock", u, 119.5, -1609, 8, 2.6, 7, snow);
  }

  // Concentric carved archivolts over the narrower passage.
  for (let k = 0; k < 4; k++) {
    const r = 11 + k * 2, z = -1611 + k * 0.7;
    for (const s of sides) {
      const x = -480 + s * r;
      add("masonry", x, 89.5, z + 2, 2.3, 27, 4, k === 1 ? bronze : granite);
      for (const y of [77, 80, 101, 103])
        stone(x, y, z + 2, 2.8, 1.2, 5, granite);
      block(x, z, 2, 9, 103);
    }
    for (let j = 0; j < 31; j++) {
      const a = ((j + 0.5) * PI) / 31;
      stone(-480 + r * cos(a), 103 + r * sin(a), z, 2.08, r * 0.101, 8,
        k === 1 ? bronze : j % 2 ? granite : 0xbac2ca, 0, a);
    }
  }
  stone(-480, 123, -1613, 34, 10, 9, slate);
  block(-480, -1613, 34, 9, 128, 118);
  stone(-480, 128, -1611, 36, 1.6, 11, granite);
  add("box", -480, 129, -1611, 36.4, 0.8, 11.6, snow);
  stone(-480, 119, -1608, 5, 5, 8.5, bronze, 0, PI / 4);
  stone(-480, 119, -1603.7, 3.6, 3.6, 0.4, shadow, 0, PI / 4);
  add("glow", -480, 119, -1603.4, 2, 4, 1, 0xffbb51);
  const smoke = [],
    flames = [],
    time = { value: 0 };
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { time },
    vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st; uniform float time;
    float hash(vec2 p){return fract(sin(dot(p,vec2(15.7,93.1)))*17251.35);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){vec2 p=st*vec2(6.,4.)-vec2(time*.75,time*5.);float n=noise(p)+.44*noise(2.53*p)+.19*noise(5.*p);
      float y=st.y,x=abs(st.x-.5+.16*y*sin(7.*y-time*4.));float f=1.-y*1.82-x*2.55+(n-.63)*(.62+y);
      vec3 c=mix(vec3(1.,.085,.003),vec3(1.,.87,.29),smoothstep(.17,.96,f));
      gl_FragColor=vec4(c,smoothstep(.0,.22,f)*smoothstep(0.,.045,y)*(1.-smoothstep(.78,1.,y)));
      #include <colorspace_fragment>
    }`,
  });
  for (const side of sides)
    for (let j = 0; j < 4; j++) {
      const x = -480 + side * (7 + j * 0.87),
        z = -1591 + j * 17;
      add("masonry", x, 77, z, 1.51, 2.48, 1.51, slate);
      block(x, z, 2, 2, 79);
      for (const y of [76.25, 77.76, 78.24])
        add("tower", x, y, z, 1.97, 0.27, 1.97, bronze);
      add("root", x, 78.61, z, 2.48, 1.13, 2.48, 0x292331);
      for (let i = 0; i < 3; i++) {
        const flame = new T.Mesh(new T.PlaneGeometry(3.25, 4.35), material);
        flame.position.set(x, 81.1, z);
        flame.rotation.y = (i * PI) / 3;
        scene.add(flame);
        flames.push(flame);
      }
      for (let i = 0; i < 18; i++) smoke.push([x, z, i / 18]);
    }
  const soot = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshBasicMaterial({
      color: 0x473d3f,
      transparent: true,
      opacity: 0.085,
      depthWrite: false,
    }),
    smoke.length,
  );
  const pose = new T.Object3D();
  scene.add(soot);
  soot.frustumCulled = false;
  return (t, p) => {
    time.value = t;
    soot.visible = Math.hypot(p.x + 480, p.z + 1600) < 350;
    for (const flame of flames) flame.visible = soot.visible;
    if (!soot.visible) return;
    smoke.forEach(([x, z, offset], i) => {
      const a = (t * 0.29 + offset) % 1;
      pose.position.set(
        x + 3 * a * a + 0.36 * sin(i + t),
        80 + 10 * a,
        z + cos(i) * a,
      );
      pose.scale.setScalar(0.97 * sin(PI * a));
      pose.updateMatrix();
      soot.setMatrixAt(i, pose.matrix);
    });
    soot.instanceMatrix.needsUpdate = true;
  };
}
