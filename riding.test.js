import assert from "node:assert/strict";
import test from "node:test";
import { horse } from "./horse.js";
import { market } from "./market.js";
import { land, landscape } from "./landscape.js";
import { frontier } from "./frontier.js";
import { architecture } from "./architecture.js";
import { provinces } from "./provinces.js";
import { Scene, PerspectiveCamera, Texture } from "three";

test("the Kingsroad, mountain loop and river bridges are clear at full gallop", () => {
  const solids = [];
  const tools = {
    add: () => {},
    tree: () => {},
    block: (...b) => solids.push(b),
    box: () => {},
    rand: () => 0.5,
    pick: (a) => a[0],
  };
  provinces(new Scene(), { ...tools, ...architecture(tools) });
  let seed = 274;
  tools.rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  frontier(new Scene(), { ...tools, ...architecture(tools) });
  for (const [x, z, dx, dz, n] of [
    [0, 94, -1, 0, 480],
    [0, 29, 0, -1, 509],
    ...[-1600, -480, 480, 1600].map((x) => [x, 1600, 0, -1, 3200]),
    ...[-1600, -480, 510, 1600].map((z) => [-1600, z, 1, 0, 3200]),
  ]) {
    for (const lane of [-2, 0, 2]) {
      let prev;
      for (let i = 0; i <= n; i++) {
        const u = x + i * dx + lane * dz,
          v = z + i * dz + lane * dx;
        let y = land(u, v);
        for (const [a, b, w, d, top, base = -20] of solids)
          if (
            Math.abs(u - a) < w / 2 + 1.38 &&
            Math.abs(v - b) < d / 2 + 1.38 &&
            base < (prev ?? y) + 1.8
          )
            y = Math.max(y, top);
        assert.ok(
          y > 0 && (prev === undefined || Math.abs(prev - y) < 0.4),
          `blocked at ${u},${v}: ${prev} to ${y}`,
        );
        prev = y;
      }
    }
  }
});

test("Sailhaven keeps the pier ends clear of people", () => {
  const { people, animate } = market(() => {}).userData;
  for (let t = 0; t < 60; t += 0.5) {
    animate(t);
    for (const {
      position: { x, z },
    } of people)
      if (x > 1630)
        for (const pier of [484, 510, 536]) assert.ok(Math.abs(z - pier) > 3);
  }
});

test("Elderwood trunks and crowns keep their shape and transforms during a ride and reload", () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera();
  let seed = 274;
  const woods = landscape(
    scene,
    { trees: new Texture(), meadow: new Texture(), bark: new Texture() },
    () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  );
  const baseline = new Map();
  woods.tree(1200, 8, 1200, 12, 1);
  const origin = { x: 1198, y: 8, z: 1200 };
  assert.ok(woods.trunkHit(origin, 1199, 1200, 1.12));
  assert.ok(!woods.trunkHit(origin, 1198, 1201, 1.12));
  assert.ok(!woods.trunkHit({ ...origin, y: 20 }, 1199, 1200, 1.12));
  const visit = (z) => {
    camera.position.set(-480 + Math.sin(z / 7) * 3, 13, z);
    camera.lookAt(-480, 10, z - 8);
    camera.updateMatrixWorld();
    woods.stream(camera.position);
    scene.updateMatrixWorld();
    let count = 0;
    scene.traverse((mesh) => {
      if (!mesh.name.startsWith("crown") && mesh.name !== "trunks") return;
      const m = mesh.instanceMatrix.array;
      if (m[12] < -640 || m[12] >= -320 || m[14] < -320 || m[14] >= 0) return;
      count += mesh.count;
      const shader = {
        uniforms: {},
        fragmentShader: "#include <clipping_planes_fragment>",
        vertexShader: "#include <begin_vertex>",
      };
      mesh.material.onBeforeCompile(shader);
      assert.equal(shader.vertexShader, "#include <begin_vertex>");
      assert.match(shader.fragmentShader, /clearDepth/);
      const state = [
        mesh.matrixWorld.elements,
        mesh.geometry.attributes.position.array,
        m,
      ];
      if (!baseline.has(mesh.name))
        baseline.set(mesh.name, structuredClone(state));
      assert.deepEqual(state, baseline.get(mesh.name));
    });
    assert.ok(count > 4800);
    return count;
  };
  const first = visit(-10);
  for (let frame = 1; frame <= 930; frame++)
    assert.equal(visit(-10 - (frame * 16) / 60), first);
  woods.stream({ x: 1600, z: 510 });
  assert.equal(visit(-122), first);
});

test("the gallop has four separate contacts and airborne suspension", () => {
  const h = horse(),
    feet = h.children[0].skeleton.bones.filter(
      (b) =>
        b.children.length === 0 &&
        b.parent.position.y < 0 &&
        b.position.y === 0.19 - 0.594,
    );
  assert.equal(feet.length, 4);
  let previous = [],
    air = 0;
  const contacts = [];
  for (let i = 0; i <= 240; i++) {
    h.userData.animate(i / (240 * 2.32), 16);
    h.updateMatrixWorld();
    const heights = feet.map((b) => b.matrixWorld.elements[13]);
    assert.ok(heights.every((y) => y > 0.189));
    if (Math.min(...heights) > 0.23) air++;
    heights.forEach((y, j) => {
      if (y <= 0.19001 && previous[j] > 0.19001) contacts.push(j);
    });
    previous = heights;
  }
  assert.deepEqual(contacts, [3, 1, 2, 0]);
  assert.ok(air > 12);
});

test("the stable and market gate leave a continuous ride to Sunbell", () => {
  const solids = [];
  const ignore = () => {};
  architecture({
    add: ignore,
    box: ignore,
    block: (...b) => solids.push(b),
    rand: () => 0.5,
    pick: (a) => a[0],
  }).stable();
  assert.equal(land(0, 138), 12);
  assert.equal(land(0, 29), 8);
  for (const x of [-0.8, 0, 0.8]) {
    for (let z = 138; z >= 29; z -= 0.25) {
      const ground = land(x, z);
      assert.ok(
        ground > 0.5 && Math.abs(ground - land(x, z - 0.9)) < 0.4,
        `unsafe ground at ${x}, ${z}`,
      );
      for (const [u, v, w, d, top, base = -20] of solids) {
        if (Math.abs(x - u) < w / 2 && Math.abs(z - v) < d / 2)
          assert.ok(
            top <= ground || base > ground + 3,
            `blocked at ${x}, ${z}`,
          );
      }
    }
  }
});

test("Willow Shallows has a dry mount point and a submerged riding path", () => {
  assert.ok(land(90, 147) > 0.5);
  for (let z = 147; z >= 113; z -= 0.25) {
    const y = land(90, z);
    assert.ok(y > -0.45 && Math.abs(y - land(90, z + 1)) < 0.3);
    if (z < 139) assert.ok(y < 0);
  }
  assert.ok(land(90, 95) < -0.45);
});

test("all three horses keep the saddle at rider height through gait changes", () => {
  for (const coat of [0, 1, 2]) {
    const mount = horse(coat);
    let t = 0;
    for (const speed of [0, -1.6, 2, 5, 12, 16, 0]) {
      const seats = [];
      for (let frame = 0; frame < 60; frame++) {
        const y = mount.userData.animate(t, speed, false);
        assert.ok(y > 1.55 && y < 1.75);
        seats.push(y);
        t += 1 / 60;
      }
      const travel = Math.max(...seats) - Math.min(...seats);
      assert.ok(speed === 0 ? travel < 0.012 : travel > 0.02);
    }
  }
});
