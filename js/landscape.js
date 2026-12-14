import * as THREE from 'three';

// The same ground plane runs beneath the garden, the forest and the city.
// Shade in local coordinates so roads stay fixed as the camera gains altitude.
export function landscape(group) {
  const mat = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{uOpacity:{value:1}, uHeight:{value:0}},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 p;
      void main() {
        p = position.xy * vec2(1.,-1.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 p;
      uniform float uOpacity, uHeight;
      float h(vec2 v) { vec3 q=fract(v.xyx*vec3(.1031,.103,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float noise(vec2 v) {
        vec2 i=floor(v), f=fract(v); f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
      }
      void main() {
        float r=length(p);
        float forest = noise(p*6.)*.5 + noise(p*34.)*.3 + noise(p*230.)*.2;
        float coast=.28+.22*sin(p.y*3.)-p.x+.04*(forest-.5);
        vec3 land=mix(vec3(.004,.014,.023),vec3(.075,.15,.104),forest);
        float day = 1.-smoothstep(.45,1.96,uHeight);
        land *= .35+day*1.3;
        if(uHeight<1.5){
          float blades=noise(p*70000.)*.55+noise(p*9000.)*.45;
          land=mix(land,mix(vec3(.033,.017,.008),vec3(.147,.23,.047),blades),day);
        }
        vec2 grid = abs(fract(p*48.+.5)-.5);
        float road=1.-smoothstep(.01,.06,min(grid.x,grid.y));
        float highway=1.-smoothstep(.001,.005,abs(p.y-.14*sin(p.x*4.)-.13));
        float district=smoothstep(.012,.11,r)*(1.-smoothstep(.55,1.5,r))*smoothstep(.18,.52,forest);
        land+=vec3(.65,.31,.08)*district*(.5*road+1.3*highway);
        vec3 ocean=vec3(.004,.026,.064)*(.65+forest*.6);
        vec3 c=mix(ocean,land,smoothstep(-.008,.008,coast));
        c+=vec3(.2,.55,.9)*.12*(1.-smoothstep(.0,.012,abs(coast)));
        gl_FragColor=vec4(c,uOpacity*(1.-smoothstep(1.9,3.7,r)));
        #include <logdepthbuf_fragment>
      }`
  });
  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(8,8),mat);
  terrain.rotation.x=-Math.PI/2;
  terrain.renderOrder=-4;
  group.add(terrain);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  function populate(geometry, count, tree) {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({
      transparent:true,roughness:.9
    }),count);
    mesh.renderOrder=-1;
    for(let i=0;i<count;i++) {
      const a=i*2.399963;
      const radius=tree ? .009+.12*Math.pow(i/count,1.5) : .065+Math.sqrt(i/count)*.78;
      let x=Math.cos(a)*radius, z=Math.sin(a)*radius;
      if(!tree) {
        x=(Math.round(x*48)+.5)/48;
        z=(Math.round(z*48)+.5)/48;
      }
      const byWater = x>.255+.22*Math.sin(z*3);
      const height = tree ? .0008+Math.random()*.0017 : .003+.022*Math.random()**3*(1-radius);
      const w=tree ? height*.29 : .006+Math.random()*.008;
      dummy.scale.set(w, height, w);
      if (byWater || (!tree && Math.abs(z-.14*Math.sin(x*4)-.13)<.01)) dummy.scale.setScalar(0);
      dummy.position.set(x,height*.5,z);
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
      mesh.setColorAt(i,color.setHSL(tree ? .29 : .61,tree ? .46 : .34, .045+Math.random()*.13));
    }
    group.add(mesh);
  }
  populate(new THREE.ConeGeometry(1,1,5),1350,true);
  populate(new THREE.BoxGeometry(),1750,false);
  return mat.uniforms.uHeight;
}

// Light scattered at the limb, rendered on the same curved surface as Earth.
export function atmosphere(radius=.521, tint=0x2073ff, haze=0) {
  const mat = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.BackSide,
    uniforms:{uOpacity:{value:1}, tint:{value:new THREE.Color(tint)}, haze:{value:haze}},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vN,vEye,vLocal;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        vLocal=normal; vN=normalMatrix*normal; vEye=v.xyz;
        gl_Position=projectionMatrix*v;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vN,vEye,vLocal;
      uniform float uOpacity,haze; uniform vec3 tint;
      void main(){
        float mu=abs(dot(normalize(vN),normalize(vEye)));
        float rim=1.-smoothstep(.02,.32+.5*haze,mu);
        if(haze>0.){
          vec3 p=vLocal*9.;
          float wisps=dot(sin(p+sin(p.zxy*1.8)),cos(p.yzx*2.+sin(p*4.)));
          rim=(rim+.08)*(.62+.17*wisps);
        }
        gl_FragColor=vec4(mix(vec3(.12,.45,1.),tint,haze),rim*uOpacity*.68);
        #include <logdepthbuf_fragment>
      }`
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius,128,96),mat);
}
