import * as T from "three";
import { Water } from "three/addons/objects/Water.js";
import { edge } from "./landscape.js";

// Tileable wave slopes (RG), aerated patches (B) and turbulence (A). Integer wave vectors
// keep both the heights and derivatives continuous across the tile boundary.
function waveMap() {
  const size = 256;
  const pixels = new Uint8ClampedArray(size * size * 4);
  // Bake six scales of seamless noise once instead of evaluating them per
  // pixel in every curtain, spray cloud, and reflection.
  const turbulence = new Float32Array(size * size);
  const { lerp, smoothstep } = T.MathUtils;
  let seed = 392;
  for (let n = 8; n <= size; n *= 2) {
    const grid = Float32Array.from({ length: n * n }, () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647 - 0.5;
    });
    for (let i = 0; i < turbulence.length; i++) {
      const x = ((i % size) * n) / size,
        y = (Math.floor(i / size) * n) / size;
      const u = Math.floor(x),
        v = Math.floor(y);
      const fx = smoothstep(x - u, 0, 1),
        fy = smoothstep(y - v, 0, 1);
      const a = v * n,
        b = ((v + 1) % n) * n,
        right = (u + 1) % n;
      turbulence[i] +=
        lerp(
          lerp(grid[a + u], grid[a + right], fx),
          lerp(grid[b + u], grid[b + right], fx),
          fy,
        ) *
        0.71 ** Math.log2(n / 8);
    }
  }
  const waves = Array.from({ length: 32 }, (_, i) => {
    const k = 4 + ((i * 17) % 39);
    return [
      Math.round(k * Math.sin(i * 2.4)),
      Math.round(k * Math.cos(i * 2.4)),
      k,
    ];
  });
  for (let y = 0, p = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let dx = 0,
        dy = 0,
        foam = 0;
      for (const [a, b, k] of waves) {
        const s = Math.sin(((a * x + b * y) * Math.PI * 2) / size + k * 9.3);
        dx += (s * a) / k;
        dy += (s * b) / k;
        foam += s;
      }
      pixels[p++] = 128 + dx * 16;
      pixels[p++] = 128 + dy * 16;
      pixels[p++] = 128 + foam * 13;
      pixels[p] = 128 + turbulence[p >> 2] * 156;
      p++;
    }
  }
  const map = new T.DataTexture(new Uint8Array(pixels.buffer), size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

// Match the ground's two-unit grid and triangle diagonals exactly so that
// interpolated depth reaches zero at the visible bank, even on steep slopes.
function wetCells(land) {
  const positions = [],
    depths = [],
    indices = [];
  for (const [cx, cz, r] of [
    [0, 0, edge],
    [1720, 510, 124],
    [-480, 1600, 260],
  ]) {
    let row = new Float32Array(r + 1);
    for (let z = cz - r; z <= cz + r; z += 2) {
      const next = new Float32Array(r + 1);
      for (let i = 0; i <= r; i++) {
        const x = 2 * i - r + cx;
        next[i] = -land(x, z);
        if (!i || z === cz - r) continue;
        const a = row[i - 1],
          b = next[i - 1],
          c = next[i],
          d = row[i];
        if (Math.max(a, b, c, d) <= 0) continue;
        const n = depths.length;
        positions.push(x - 2, 2 - z, 0, x - 2, -z, 0, x, -z, 0, x, 2 - z, 0);
        depths.push(a, b, c, d);
        indices.push(n, n + 1, n + 3, n + 1, n + 2, n + 3);
      }
      row = next;
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("bedDepth", new T.Float32BufferAttribute(depths, 1));
  geometry.setIndex(indices);
  return geometry;
}

const lakeVertex = `
  attribute float bedDepth;
  uniform mat4 textureMatrix;
  varying vec4 mirror;
  varying vec3 p;
  varying float depth;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.);
    mirror = textureMatrix * world;
    p = world.xyz;
    depth = bedDepth;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const lakeFragment = `
  uniform sampler2D mirrorSampler, skyMap, waves;
  uniform float time, reflected;
  uniform vec2 impact;
  uniform vec4 wake[10];
  uniform vec2 wakeCenter;
  varying vec4 mirror;
  varying vec3 p;
  varying float depth;
  void main() {
    vec3 eye = cameraPosition - p;
    float dist = max(length(eye), .001);
    eye /= dist;
    vec4 a = texture2D(waves, p.xz/56. + time*vec2(.009,-.022));
    vec4 b = texture2D(waves, p.zx/vec2(12.,29.) + time*vec2(-.045,.016));
    vec4 c = texture2D(waves, p.xz/vec2(6.,3.) + time*vec2(.027,-.058));
    vec4 grain = texture2D(waves, p.xz/1.65 + time*vec2(.12,-.07));
    vec2 slope = (a.rg-.5)*.135 + (b.gr-.5)*.16 + ((c.rg-.5)*.1+(grain.gr-.5)*.07)*(.35+a.a);
    vec2 delta = p.xz-impact;
    delta.x -= clamp(delta.x,-2.8,2.8);
    float radius = length(delta);
    float splash = 1.-smoothstep(1.,12.,radius+3.*(a.a-.5));
    float surge = sin(radius*4.-time*8.+a.a*4.);
    slope += splash*(delta/max(.1,radius)*.21*surge+(c.rg-.5)*.43);
    float churn = 0.;
    if(distance(p.xz,wakeCenter)<22.) {
      for(int i=0;i<10;i++) {
        vec2 d = p.xz-wake[i].xy;
        float age = time-wake[i].z;
        float power = wake[i].w*(1.-smoothstep(.05,1.35,age));
        float len = length(d);
        float phase = len-.16-age*2.35+.08*(b.b-.5);
        float ring = power*(1.-smoothstep(.035,.32,abs(phase)));
        slope += d/max(.05,len)*ring*.21*sin(phase*15.);
        churn = max(churn,ring*.68+power*(1.-smoothstep(.08,.62,len)));
      }
    }
    vec3 normal = normalize(vec3(slope.x,1.,slope.y));
    vec3 r = reflect(-eye,normal);
    float az = atan(r.x,-r.z);
    float skyX=abs(atan(sin(az+1.02),cos(az+1.02)))/3.141593;
    vec2 skyUV = vec2(skyX+.133*sin(3.141593*skyX)*smoothstep(.11,.5,skyX),.275+.98*asin(clamp(r.y,0.,1.)));
    vec3 sky = mix(texture2D(skyMap,skyUV).rgb,vec3(.036,.17,.53),smoothstep(.78,.965,skyUV.y));
    vec2 screenSlope = (viewMatrix*vec4(slope.x,0.,slope.y,0.)).xy;
    vec2 uv = mirror.xy/max(mirror.w,.001) + vec2(screenSlope.x*.48,normal.y*dot(slope,eye.xz)+screenSlope.y)*(.19+.15/(1.+dist));
    vec2 edge = min(uv,1.-uv);
    float valid = reflected*smoothstep(0.,.04,min(edge.x,edge.y))*step(.001,mirror.w);
    vec3 reflection = mix(sky,texture2D(mirrorSampler,uv).rgb,valid);
    float fresnel = .075+.89*pow(1.-clamp(dot(eye,normal),0.,1.),4.);
    float transmission = exp(-max(0.,depth)*.73/max(.68,eye.y));
    float caustic = pow(1.-abs(b.b-c.b),12.)*(1.-smoothstep(1.,4.,depth));
    vec3 body = mix(vec3(.052,.36,.29),vec3(.005,.085,.127),smoothstep(.15,5.8,depth+.9*(a.a-.5)));
    body *= .74+.5*a.a+.48*caustic;
    float opacity = 1.-transmission*.87;
    vec3 color = mix(body*opacity,reflection,fresnel);
    opacity = mix(opacity,1.,fresnel);
    float shine = max(0.,dot(r,normalize(vec3(-62.,65.,-92.))));
    color += vec3(1.,.81,.55)*(3.*pow(shine,650.)+.21*pow(shine,38.));
    float bank = depth/max(.6,length(vec2(dFdx(depth),dFdy(depth)))/max(.001,fwidth(p.x)+fwidth(p.z)));
    float wash = .14+.09*sin(time*1.9+a.b*5.)+.22*(b.b-.5);
    float foam = (1.-smoothstep(wash-.11,wash+.18,bank))*smoothstep(.31,.68,c.b*.6+b.b*.4);
    float froth = c.a*.45+b.a*.25+grain.b*.3;
    foam = max(foam,splash*smoothstep(.37,.71,froth+splash*.17+surge*.07));
    foam = max(foam,min(1.,churn)*smoothstep(.27,.68,froth));
    color = mix(color,vec3(.55,.72,.77),foam*.93);
    opacity = mix(opacity,1.,foam*.93);
    float bog = 1.-smoothstep(115.,245.,length(p.xz-vec2(-480.,1600.)));
    vec3 silt = mix(vec3(.028,.033,.009),vec3(.14,.125,.038),a.a*.74+.26*grain.b);
    color = mix(color,mix(silt,reflection*vec3(.64,.58,.31),fresnel*.46),bog);
    opacity = mix(opacity,1.,bog);
    color = mix(color,vec3(.45,.585,.83),1.-exp(-.00000462*dist*dist));
    gl_FragColor = vec4(color/opacity,opacity);
    #include <colorspace_fragment>
  }`;

export function waterways(scene, skyMap, land) {
  const shared = { waves: { value: waveMap() }, time: { value: 0 } };
  const lake = new Water(wetCells(land), {
    textureWidth: 640,
    textureHeight: 400,
    side: T.DoubleSide,
  });
  lake.rotation.x = -Math.PI / 2;
  lake.renderOrder = -1;
  const material = lake.material;
  material.transparent = true;
  material.forceSinglePass = true;
  material.lights = false;
  material.vertexShader = lakeVertex;
  material.fragmentShader = lakeFragment;
  const reflected = { value: 0 };
  const impact = new T.Vector2();
  const track = playerWake(scene, land, shared);
  Object.assign(material.uniforms, shared, {
    reflected,
    skyMap: { value: skyMap },
    impact: { value: impact },
  });
  scene.add(lake);
  cascades(scene, land, shared, impact);

  // Keep the last world-to-mirror matrix between captures. Reprojecting in
  // world space avoids sliding reflections when the camera pans quickly.
  const capture = lake.onBeforeRender;
  let last = -Infinity;
  lake.onBeforeRender = function (renderer, scene, camera) {
    const t = shared.time.value;
    if (camera.position.y <= 0.035 || (t >= last && t - last < 1 / 24)) return;
    capture.call(this, renderer, scene, camera);
    last = t;
  };
  return function update(tSeconds, camera, playerPosition) {
    shared.time.value = tSeconds;
    track(tSeconds, playerPosition);
    reflected.value = T.MathUtils.smoothstep(camera.position.y, 0.035, 0.24);
  };
}

// World-space contacts linger behind a moving rider. The lake and the spray
// read the same circular buffer; neither needs a particle simulation or FBO.
function playerWake(scene, land, shared) {
  const wake = Array.from({ length: 10 }, () => new T.Vector4(0, 0, 0, 0));
  const center = new T.Vector2(1000, 1000);
  shared.wake = { value: wake };
  shared.wakeCenter = { value: center };
  const drops = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry();
  drops.index = quad.index;
  drops.setAttribute("position", quad.attributes.position);
  drops.instanceCount = wake.length * 24;
  const spray = new T.Mesh(
    drops,
    new T.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float time;
      uniform vec4 wake[10];
      varying vec2 local;
      varying float alpha;
      void main() {
        vec4 hit = wake[gl_InstanceID / 24];
        float id = float(gl_InstanceID);
        float rnd = fract(id*.75488);
        float age = (time-hit.z)/(.24+.31*rnd);
        float angle = id*2.39996;
        vec2 xz = hit.xy+vec2(cos(angle),sin(angle))*(.12+age*(.45+fract(id*.328))*hit.w);
        float height = .02+age*(1.-age)*(.65+2.35*rnd)*hit.w;
        vec4 view = viewMatrix*vec4(xz.x,height,xz.y,1.);
        view.xy += position.xy*vec2(.042,.093)*(.6+rnd)*hit.w;
        local = position.xy*2.;
        alpha = hit.w*(1.-smoothstep(.4,1.,age));
        gl_Position = alpha>0. ? projectionMatrix*view : vec4(2.,2.,2.,1.);
      }`,
      fragmentShader: `
      varying vec2 local;
      varying float alpha;
      void main() {
        gl_FragColor = vec4(.7,.84,.88,alpha*(1.-smoothstep(.1,1.,dot(local,local))));
        #include <colorspace_fragment>
      }`,
    }),
  );
  spray.frustumCulled = false;
  spray.renderOrder = 2;
  scene.add(spray);

  let next = 0,
    last = -Infinity;
  return (time, feet) => {
    const elapsed = time - last;
    if (feet && feet.y >= -1.1 && feet.y <= 0.24 && land(feet.x, feet.z) < 0) {
      const distance = Math.hypot(feet.x - center.x, feet.z - center.y);
      if (elapsed < 0 || distance > 18) {
        for (const hit of wake) hit.w = 0;
      }
      if (
        elapsed < 0 ||
        (elapsed >= 0.085 && (distance > 0.28 || elapsed > 1))
      ) {
        const speed = distance / Math.max(elapsed, 0.01);
        const power =
          distance > 18
            ? 0.7
            : 0.15 + 0.85 * T.MathUtils.smoothstep(speed, 0, 10);
        center.set(feet.x, feet.z);
        wake[next].set(feet.x, feet.z, time, power);
        next = (next + 1) % wake.length;
        last = time;
      }
    }
    spray.visible = time - last < 0.56;
    if (time - last > 1.35) center.set(1000, 1000);
  };
}

function cascades(scene, land, shared, impact) {
  const positions = [],
    uv = [],
    indices = [],
    origins = [],
    seeds = [];
  const streams = [
    // center x, width, forward throw at lake level
    [66, 4.5, 25],
    [71, 6, 21],
    [97, 10, 15],
    [136, 6.5, 19],
    [141, 4, 23],
    [147, 6, 21],
  ];
  for (const [center, width, reach] of streams) {
    for (let i = 0; i <= 32; i++) {
      const u = i / 32;
      const x = center + width * (u - 0.5);
      let lip = -110;
      while (lip < -30 && land(x, lip) > 67.98) lip += 0.2;
      const speed = reach + 1.12 * Math.sin(x * 1.6) + 0.46 * Math.cos(x * 4);
      const height = (t) => 68.32 - 68.32 * t * t;
      const z = (t) => lip + speed * t;
      // Sample in flight-time rather than world height. This gives both the
      // curved lip and the downstream acceleration of the entrained bubbles.
      let end = 1;
      while (end > 0 && height(end) < land(x, z(end))) end -= 0.002;
      if (center === 97 && i === 16) impact.set(x, z(end));
      for (let j = -1; j <= 72; j++) {
        const t = (j * (end + 0.018)) / 72;
        const n = positions.length / 3;
        positions.push(
          x,
          height(Math.max(0, t)),
          j < 0
            ? Math.min(lip - 1, -110 + Math.sqrt(55 ** 2 - (x - 115) ** 2))
            : z(t),
        );
        uv.push(u, j < 0 ? -0.2 : t);
        if (i && j >= 0) indices.push(n - 75, n - 74, n, n - 75, n, n - 1);
      }
      for (let j = 0; j < 10; j++) {
        origins.push(x, height(end), z(end));
        seeds.push(
          j === 0 ? 1 : 0,
          (x * 1.618 + j * 0.382) % 1,
          (x * 3.79 + j * 0.71) % 1,
        );
      }
    }
  }
  // A dense core and a detached veil share the same ballistic trajectories.
  const sheets = new T.InstancedBufferGeometry();
  sheets.instanceCount = 2;
  sheets.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  sheets.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  sheets.setIndex(indices);
  const ribbon = new T.ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      uniform float time;
      uniform sampler2D waves;
      varying vec4 flow;
      varying float haze;
      void main() {
        vec3 p = position;
        float veil = float(gl_InstanceID);
        float fall = max(uv.y,0.);
        float down = uv.y-time*(.268-.036*veil);
        vec4 field = texture2D(waves,vec2(p.x*.052+veil*.63,down*1.23));
        float spread = fall*fall*(1.7+veil*2.4);
        p.z += fall*(veil*1.65+(field.a-.5)*(2.1+veil));
        p.x += spread*(uv.x-.5)+fall*(field.r-.5)*1.35;
        flow = vec4(uv,position.x,veil);
        haze = 1.-exp(-.0000032*dot(cameraPosition-p,cameraPosition-p));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D waves;
      uniform float time;
      varying vec4 flow;
      varying float haze;
      void main() {
        float veil = flow.w;
        float fall = max(flow.y,0.);
        float down = flow.y-time*(.268-.036*veil);
        float x = flow.z+veil*12.;
        // The lip constrains the main channels. Faster threads shear through
        // slower, expanding billows; all coordinates follow flight time.
        float channel = texture2D(waves,vec2(x*.092,flow.y*.14-time*.011)).a;
        float billow = texture2D(waves,vec2(x*.043,down*2.38)).a;
        x += (billow-.5)*(.22+fall*.93);
        vec4 thread = texture2D(waves,vec2(x*.18,down*1.42));
        vec4 froth = texture2D(waves,vec2(x*.12,(down+time*.019)*5.2)+thread.rg*.019);
        float fine = texture2D(waves,vec2(x*.46,down*8.)+.025*froth.rg).a;
        float edge = min(flow.x,1.-flow.x)+(.14+.24*fall)*(billow-.5)+.14*(thread.a-.5);
        float mass = .27*channel+.24*billow+.24*thread.a+.16*froth.a+.09*fine;
        float breakup = smoothstep(.14+.22*veil+.085*fall,.39+.22*veil+.11*fall,mass);
        float alpha = smoothstep(.0,.115,edge)*breakup*mix(.96,.58*smoothstep(.1,.48,fall),veil);
        float air = smoothstep(.34,.78,mass+fall*.12+veil*.08);
        float light = .77+.33*(thread.r-.5)+.55*(froth.a-.5)+.38*(fine-.5);
        vec3 shadow = mix(vec3(.025,.10,.13),vec3(.12,.225,.285),fall);
        vec3 color = mix(shadow,vec3(.59,.69,.74),air)*light;
        float rim = (1.-smoothstep(.0,.25,flow.x))*smoothstep(.24,.65,thread.a);
        color += vec3(.27,.146,.064)*rim;
        color = mix(color,vec3(.305,.456,.617),haze);
        gl_FragColor = vec4(color,alpha);
        #include <colorspace_fragment>
      }`,
  });
  scene.add(new T.Mesh(sheets, ribbon));

  // Mist and droplets share a single billboard draw, including in the mirror.
  const particles = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry();
  particles.index = quad.index;
  particles.setAttribute("position", quad.attributes.position);
  particles.setAttribute(
    "origin",
    new T.InstancedBufferAttribute(new Float32Array(origins), 3),
  );
  particles.setAttribute(
    "seed",
    new T.InstancedBufferAttribute(new Float32Array(seeds), 3),
  );
  particles.instanceCount = origins.length / 3;
  particles.boundingSphere = new T.Sphere().setFromPoints(
    streams.map(([x]) => new T.Vector3(x, 6, -42)),
  );
  particles.boundingSphere.radius += 25;
  const spray = new T.ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 origin, seed;
      uniform float time;
      varying vec2 local, drift;
      varying float opacity, mist;
      void main() {
        mist = seed.x;
        float age = fract(time*mix(.84,.22,mist)*(.77+.53*seed.z)+seed.y);
        vec3 p = origin;
        float angle = seed.z*6.283185;
        p.x += age*(cos(angle)*5.+mist*4.);
        p.z += age*(2.+sin(angle)*3.8+mist*2.);
        p.y += age*mix((1.-age)*(4.+12.*seed.y),4.+seed.y*11.,mist);
        float size = mix(.05+.12*seed.z,4.+age*10.,mist);
        vec4 view = modelViewMatrix*vec4(p,1.);
        view.xy += position.xy*size*vec2(1.,mix(1.8,.84,mist));
        local = position.xy*2.;
        drift = seed.yz+vec2(.07,-.11)*age;
        opacity = sin(3.14159*age)*mix(.88,.115,mist)*smoothstep(.2,1.+mist*4.,-view.z);
        gl_Position = projectionMatrix*view;
      }`,
    fragmentShader: `
      uniform sampler2D waves;
      varying vec2 local, drift;
      varying float opacity, mist;
      void main() {
        float radial = max(0.,1.-dot(local,local));
        float cloud = texture2D(waves,drift+local*.21).a;
        float density = mix(radial,radial*radial*smoothstep(.18,.74,cloud)*1.55,mist);
        vec3 color = mix(vec3(.72,.85,.93),vec3(.42,.52,.61)+.14*cloud,mist);
        gl_FragColor = vec4(color,opacity*density);
        #include <colorspace_fragment>
      }`,
  });
  const plume = new T.Mesh(particles, spray);
  plume.renderOrder = 1;
  scene.add(plume);
}
