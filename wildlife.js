import * as T from "three";
import { land, districts } from "./landscape.js";

const { sin, cos, hypot } = Math;
export function wildlife(scene) {
  const flock = new T.InstancedMesh(
    new T.SphereGeometry(1, 9, 6),
    new T.MeshLambertMaterial(),
    2400,
  );
  flock.castShadow = true;
  flock.frustumCulled = false;
  scene.add(flock);
  const pose = new T.Object3D(),
    part = new T.Object3D(),
    rgb = new T.Color();
  let n;
  function at(x, y, z, yaw, pitch = 0) {
    pose.position.set(x, y, z);
    pose.rotation.set(pitch, yaw, 0, "YXZ");
    pose.updateMatrix();
  }
  function oval(x, y, z, w, h, d, c, roll = 0, pitch = 0) {
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    part.rotation.set(pitch, 0, roll);
    part.updateMatrix();
    flock.setMatrixAt(n, part.matrix.premultiply(pose.matrix));
    flock.setColorAt(n++, rgb.setHex(c));
  }
  const sites = [...districts, ["Stables", 0, 105]];
  return (t, p) => {
    n = 0;
    for (const [name, x, z] of sites) {
      if (hypot(x - p.x, z - p.z) > 245) continue;
      for (let i = 0; i < 11; i++) {
        const a = t * 0.29 + i * 0.34,
          r = 27 + i * 1.9;
        at(
          x + sin(a) * r,
          land(x, z) + 18 + i + sin(a * 2),
          z + cos(a) * r,
          a + Math.PI / 2,
        );
        oval(0, 0, 0, 0.12, 0.105, 0.41, 0xfef1d4);
        for (const s of [-1, 1]) {
          const beat = 0.55 * sin(8 * t + i);
          oval(
            s * 0.42,
            0.42 * sin(beat),
            0,
            0.52,
            0.055,
            0.18,
            0xe6e1d8,
            s * beat,
          );
          oval(
            s * 0.935,
            0.82 * sin(beat) - 0.085,
            -0.095,
            0.35,
            0.038,
            0.12,
            0x3b3530,
            s * (beat - 0.41),
          );
        }
      }
      if (name === "Sailhaven" || name === "Stables") {
        for (let i = 0; i < 18; i++) {
          const f = (t + i * 0.349) % 5;
          if (f > 1) continue;
          at(
            (x ? 1640 : 88) + 3 * i,
            (f - f * f) * 7 - 0.3,
            (x ? 504 : 114) + f * 4 - i,
            0.12,
            Math.atan(3.5 * (f - 0.5)),
          );
          oval(0, 0, 0, 0.092, 0.14, 0.4, 0x568a93);
          oval(0, 0, -0.38, 0.045, 0.16, 0.084, 0xd98852);
        }
      }
      if (
        ![
          "Elderwood",
          "Moonpetal Glade",
          "Amberfields",
          "Silverbough",
          "Orchard Vale",
          "Stables",
        ].includes(name)
      )
        continue;
      for (let i = 0; i < 7; i++) {
        const hare = i > 2,
          a = t * 0.45 + i * 2,
          u =
            x +
            (i % 2 ? 1 : -1) * ((name === "Stables" ? 9 : 5) + i * 0.52) +
            sin(a),
          v = z + i * 8 - 9 + 3 * cos(a),
          ground = land(u, v);
        if (ground < 0.3) continue;
        const jump = hare ? Math.max(0, sin(9 * t + i)) * 0.21 : 0;
        at(u, ground + jump, v, Math.atan2(cos(a), -3 * sin(a)));
        const brown = hare ? 0x967052 : 0xab6031;
        const s = hare ? 0.34 : 1;
        pose.scale.setScalar(s);
        pose.updateMatrix();
        oval(0, 0.83, 0, 0.23, 0.32, 0.61, brown);
        oval(0, 0.91, -0.57, 0.095, 0.13, 0.13, 0xffedcc);
        if (!hare) oval(0, 1.2, 0.44, 0.146, 0.46, 0.18, brown, 0, 0.45);
        const head = hare ? 1.13 : 1.56;
        oval(0, head, 0.61, 0.15, 0.17, 0.26, brown);
        oval(0, head - 0.05, 0.82, 0.092, 0.083, 0.105, 0x392a23);
        for (const side of [-1, 1]) {
          oval(side * 0.119, head + 0.02, 0.72, 0.032, 0.036, 0.039, 0x170f0c);
          oval(
            side * 0.13,
            head + 0.16,
            0.55,
            0.065,
            hare ? 0.29 : 0.14,
            0.066,
            brown,
            -side * 0.61,
          );
          if (i === 0)
            for (let j = 0; j < 3; j++)
              oval(
                side * (0.105 + j * 0.091),
                1.93,
                0.56 + j * 0.09,
                0.021,
                0.27,
                0.026,
                0x654732,
                -side * (0.2 + j * 0.18),
                j * 0.24,
              );
          for (const end of [-1, 1])
            oval(
              side * 0.134,
              0.37,
              end * 0.34,
              0.053,
              0.39,
              0.064,
              brown,
              0,
              side * end * 0.25 * sin(t * 5 + i),
            );
        }
        pose.scale.setScalar(1);
      }
    }
    flock.count = n;
    flock.instanceMatrix.needsUpdate = true;
    if (flock.instanceColor) flock.instanceColor.needsUpdate = true;
  };
}
