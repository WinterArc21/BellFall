import * as T from "three";

// One full-screen pass for contact shading, atmospheric light and lens glow.
export function evening(renderer, scene, camera) {
  const size = new T.Vector2();
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: 2,
    type: renderer.extensions.has("EXT_color_buffer_float")
      ? T.HalfFloatType
      : T.UnsignedByteType,
  });
  const light = new T.Vector3();
  const material = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      image: { value: target.texture },
      depthMap: { value: target.depthTexture },
      size: { value: size },
      light: { value: light },
      near: { value: camera.near },
      far: { value: camera.far },
    },
    vertexShader: `varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 st;
  uniform vec2 size;uniform vec3 light;uniform float near,far;
  uniform sampler2D image,depthMap;
  float depth(vec2 uv){return near*far/(far-texture2D(depthMap,uv).r*(far-near));}
  void main(){
    vec3 c=texture2D(image,st).rgb;
    float z=depth(st);
    float cavity=0.;vec3 glow=vec3(0.);
    for(int i=0;i<12;i++){
      float a=float(i)*2.39996;
      vec2 ray=vec2(cos(a),sin(a))/size;
      float radius=2.+float(i)*1.23;
      float delta=z-depth(st+ray*radius);
      float scale=radius*z/size.y;
      cavity+=smoothstep(.25,1.8,delta/scale)*(1.-smoothstep(2.,14.,delta/scale));
      vec3 sampleColor=texture2D(image,st+ray*radius*1.35).rgb;
      glow+=sampleColor*smoothstep(.45,.91,dot(sampleColor,vec3(.37,.51,.12)));
    }
    c*=1.-.86*cavity/12.;
    c+=min(glow,vec3(18.))*.014;
    vec2 uv=st-light.xy;
    float r=length(uv*vec2(size.x/size.y,1.));
    if(light.z>0.&&r<.77){
      float haze=0.;
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      for(int j=0;j<16;j++)haze+=smoothstep(54.,480.,depth(st-uv*(.059*(float(j)+jitter))));
      c+=vec3(1.,.49,.145)*exp(-r*6.)*(haze/16.)*.49;
    }
    // Warm highlights, cool skylight and a soft shoulder on sunlit surfaces.
    c=pow(max(c,vec3(0.)),vec3(1.115,1.075,1.035))*vec3(1.28,1.19,1.15);
    c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,.93);
    vec3 high=max(c-.58,0.);
    c=min(c,vec3(.58))+.42*(1.-exp(-high*2.38));
    c+=vec3(.002,.003,.006);
    c*=1.-.35*dot(st-.5,st-.5);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`,
  });
  const screen = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  screen.frustumCulled = false;
  const lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return () => {
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    light
      .set(-0.56, 0.045, -0.83)
      .applyQuaternion(camera.quaternion.clone().invert());
    const visible = light.z < -0.12;
    light
      .applyMatrix4(camera.projectionMatrix)
      .multiplyScalar(0.5)
      .addScalar(0.5);
    light.z = visible ? 1 : 0;
    renderer.render(screen, lens);
  };
}
