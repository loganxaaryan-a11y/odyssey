// ============================================================================
// ODYSSEY v2 — PHYSICAL GLSL SHADERS (EARTH, PLANETS, RAYMARCHED BLACK HOLE,
//              VOLUMETRIC NEBULA, BOILING SUN & HDR ACES FILMIC BLOOM)
// ============================================================================
import * as THREE from 'three';

// 1. Photorealistic 2K NASA Earth Shader (Cobalt Ocean, Thresholded Clouds,
//    Cloud Shadows, Ocean Glint, Amber Twilight, Night Cities & Rayleigh Limb)
export function createEarthMaterial(textures, sunDir) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDayMap:      { value: textures.day },
      uNightMap:    { value: textures.night },
      uSpecMap:     { value: textures.spec },
      uCloudMap:    { value: textures.clouds },
      uHasClouds:   { value: 1.0 },
      uHasNight:    { value: 1.0 },
      uSunDir:      { value: sunDir.clone() },
      uCloudOffset: { value: 0.0 }
    },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D uDayMap, uNightMap, uSpecMap, uCloudMap;
      uniform float uHasClouds, uHasNight, uCloudOffset;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vNormalWorld);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = dot(N, L);
        float dayFactor = smoothstep(-0.14, 0.18, ndl);
        float twilight = exp(-pow((ndl + 0.02) / 0.048, 2.0));

        vec3 dayCol = texture2D(uDayMap, vUv).rgb;
        vec3 dayLin = pow(max(dayCol, vec3(0.0001)), vec3(1.24));
        vec3 nightCol = texture2D(uNightMap, vUv).rgb * uHasNight;
        float oceanMask = texture2D(uSpecMap, vUv).r;

        vec2 cUv = vec2(fract(vUv.x + uCloudOffset), vUv.y);
        vec2 sUv = vec2(fract(vUv.x + uCloudOffset - 0.0022), clamp(vUv.y + 0.0014, 0.0, 1.0));
        float cloudA = smoothstep(0.18, 0.86, texture2D(uCloudMap, cUv).r) * uHasClouds;
        float cloudS = smoothstep(0.18, 0.86, texture2D(uCloudMap, sUv).r) * uHasClouds;

        float sunDiff = max(0.0, ndl);
        vec3 enrichedDay = mix(dayLin * vec3(1.06, 1.02, 0.94), dayLin * vec3(0.45, 0.78, 1.40), oceanMask * 0.65);
        vec3 litGround = enrichedDay * (sunDiff * 1.15 + 0.02) * (1.0 - cloudS * 0.56);

        vec3 H = normalize(L + V);
        float spec = pow(max(0.0, dot(N, H)), 64.0) * oceanMask * smoothstep(0.0, 0.25, ndl) * (1.0 - cloudA * 0.88);
        litGround += vec3(1.0, 0.92, 0.76) * spec * 0.86 + vec3(0.98, 0.40, 0.10) * twilight * 0.12;

        vec3 cloudLit = mix(vec3(0.96, 0.98, 1.0), vec3(1.0, 0.52, 0.22), twilight * 0.80) * (sunDiff * 0.98 + 0.015);
        vec3 surfMix = mix(litGround, cloudLit, clamp(cloudA * 0.88, 0.0, 1.0));

        float nightMask = 1.0 - smoothstep(-0.18, 0.05, ndl);
        vec3 cities = nightCol * vec3(1.0, 0.78, 0.42) * 2.35 * nightMask * (1.0 - cloudA * 0.45);

        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.5);
        vec3 limbCol = mix(vec3(0.20, 0.60, 1.0), vec3(1.0, 0.42, 0.12), twilight * 0.82);
        vec3 aerial = limbCol * fresnel * (dayFactor * 0.64 + twilight * 0.48);

        gl_FragColor = vec4(surfMix * dayFactor + cities + aerial, 1.0);
        #include <logdepthbuf_fragment>
      }
    `
  });
}

// 2. Backside Rayleigh Atmospheric Halo (for Earth, Mars, Venus, Neptune, Pluto)
export function createAtmoHaloMaterial(sunDir, dayColor = [0.22, 0.62, 1.0], sunsetColor = [1.0, 0.40, 0.13], intensity = 0.86) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: {
      uSunDir:   { value: sunDir.clone() },
      uDayCol:   { value: new THREE.Vector3(...dayColor) },
      uSunCol:   { value: new THREE.Vector3(...sunsetColor) },
      uIntensity:{ value: intensity }
    },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vN, vW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uSunDir, uDayCol, uSunCol;
      uniform float uIntensity;
      varying vec3 vN, vW;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        vec3 L = normalize(uSunDir);
        float rim = pow(clamp(0.70 - dot(-N, V), 0.0, 1.0), 3.6);
        float ndl = dot(N, L);
        float day = smoothstep(-0.26, 0.44, ndl);
        float sun = exp(-pow((ndl + 0.05) / 0.18, 2.0));
        vec3 col = mix(uDayCol, uSunCol, sun * 0.72);
        gl_FragColor = vec4(col, rim * (day * uIntensity + sun * 0.54));
        #include <logdepthbuf_fragment>
      }
    `
  });
}

// 3. Physical Planetary Shader (Real 2K WebP Map + Lommel-Seeliger / Limb Shading +
//    Optional Analytic Ring Shadow for Saturn!)
export function createPlanetMaterial(mapTex, sunDir, opts = {}) {
  const {
    atmoCol = [0.55, 0.72, 0.95],
    atmoAmt = 0.18,
    roughnessBoost = 0.0,
    ambient = 0.025,
    ringShadow = false,
    ringInner = 1.24,
    ringOuter = 2.34,
    ringNormal = new THREE.Vector3(0, 1, 0),
    planetCenter = new THREE.Vector3(0, 0, 0),
    planetRadius = 30.0
  } = opts;

  return new THREE.ShaderMaterial({
    uniforms: {
      uMap:         { value: mapTex },
      uSunDir:      { value: sunDir.clone() },
      uAtmoCol:     { value: new THREE.Vector3(...atmoCol) },
      uAtmoAmt:     { value: atmoAmt },
      uRough:       { value: roughnessBoost },
      uAmbient:     { value: ambient },
      uRingShadow:  { value: ringShadow ? 1.0 : 0.0 },
      uRingInner:   { value: ringInner * planetRadius },
      uRingOuter:   { value: ringOuter * planetRadius },
      uRingNormal:  { value: ringNormal.clone().normalize() },
      uCenter:      { value: planetCenter.clone() }
    },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      varying vec3 vN, vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D uMap;
      uniform vec3 uSunDir, uAtmoCol, uRingNormal, uCenter;
      uniform float uAtmoAmt, uRough, uAmbient, uRingShadow, uRingInner, uRingOuter;
      varying vec2 vUv;
      varying vec3 vN, vW;

      void main() {
        vec3 N = normalize(vN);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vW);

        vec3 albedo = pow(max(texture2D(uMap, vUv).rgb, vec3(0.0001)), vec3(1.12));
        float ndl = max(0.0, dot(N, L));
        float ndv = max(0.02, dot(N, V));

        float ls = ndl / (ndl + ndv + 0.25) * 1.42;
        float diff = mix(ndl, ls, uRough);

        float rShad = 1.0;
        if (uRingShadow > 0.5 && ndl > 0.0) {
          float denom = dot(L, uRingNormal);
          if (abs(denom) > 0.001) {
            float t = dot(uCenter - vW, uRingNormal) / denom;
            if (t > 0.0) {
              vec3 hit = (vW + L * t) - uCenter;
              float dist = length(hit);
              if (dist > uRingInner && dist < uRingOuter) {
                float normR = (dist - uRingInner) / (uRingOuter - uRingInner);
                float cassini = smoothstep(0.56, 0.59, normR) * (1.0 - smoothstep(0.63, 0.66, normR));
                float band = 0.55 + 0.30 * sin(normR * 46.0);
                rShad = mix(1.0 - clamp(band * (1.0 - cassini * 0.85), 0.15, 0.82), 1.0, 0.15);
              }
            }
          }
        }

        float terminator = smoothstep(-0.08, 0.14, dot(N, L));
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2);
        vec3 limb = uAtmoCol * fresnel * uAtmoAmt * terminator;

        vec3 col = albedo * (diff * 1.18 * rShad + uAmbient) + limb;
        gl_FragColor = vec4(col, 1.0);
        #include <logdepthbuf_fragment>
      }
    `
  });
}

// 4. Sunlit Saturn Ring Shader with Accurate Planet Umbra Shadow Cast Across Rings
export function createSaturnRingMaterial(ringTex, sunDir, planetCenter, planetRadius) {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uRingMap: { value: ringTex },
      uSunDir:  { value: sunDir.clone() },
      uCenter:  { value: planetCenter.clone() },
      uRadius:  { value: planetRadius }
    },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D uRingMap;
      uniform vec3 uSunDir, uCenter;
      uniform float uRadius;
      varying vec2 vUv;
      varying vec3 vW;

      void main() {
        vec4 tex = texture2D(uRingMap, vec2(vUv.x, 0.5));
        float alpha = tex.a;
        if (alpha < 0.02) discard;

        vec3 rel = vW - uCenter;
        vec3 L = normalize(uSunDir);
        float proj = dot(rel, L);
        float shadow = 1.0;
        if (proj < 0.0) {
          vec3 perp = rel - L * proj;
          float d = length(perp);
          shadow = smoothstep(uRadius * 0.97, uRadius * 1.03, d);
          shadow = mix(0.06, 1.0, shadow);
        }

        vec3 col = tex.rgb * vec3(1.04, 0.98, 0.88) * shadow;
        gl_FragColor = vec4(col, alpha * 0.94);
        #include <logdepthbuf_fragment>
      }
    `
  });
}

// 5. Boiling Photosphere Solar Shader (Animated 3D Convection Granules + Limb Darkening)
export function createBoilingSunMaterial(sunTex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime:   { value: 0 },
      uSunMap: { value: sunTex }
    },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      varying vec3 vN, vW, vPos;
      void main() {
        vUv = uv;
        vPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uTime;
      uniform sampler2D uSunMap;
      varying vec2 vUv;
      varying vec3 vN, vW, vPos;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise(vec3 x) {
        vec3 i = floor(x), f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }
      float fbm(vec3 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.12; a *= 0.5; }
        return v;
      }

      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        float ndv = max(0.0, dot(N, V));

        vec2 uvAnim = vec2(fract(vUv.x + uTime * 0.004), vUv.y);
        vec3 baseTex = texture2D(uSunMap, uvAnim).rgb;
        float g1 = fbm(vPos * 7.5 + vec3(uTime * 0.14, -uTime * 0.09, uTime * 0.11));
        float g2 = fbm(vPos * 16.0 - vec3(uTime * 0.18, uTime * 0.12, 0.0));
        float gran = g1 * 0.65 + g2 * 0.35;

        vec3 hot = mix(vec3(0.95, 0.26, 0.02), vec3(1.0, 0.72, 0.18), smoothstep(0.28, 0.72, gran));
        hot = mix(hot, vec3(1.25, 1.15, 0.85), smoothstep(0.72, 0.94, gran));

        vec3 surface = mix(hot, baseTex * vec3(1.35, 1.12, 0.88), 0.45);
        float limbDark = pow(ndv, 0.42);
        vec3 coronaRim = vec3(1.2, 0.48, 0.08) * pow(1.0 - ndv, 3.2) * 1.15;
        gl_FragColor = vec4(surface * (0.45 + 0.78 * limbDark) + coronaRim, 1.0);
        #include <logdepthbuf_fragment>
      }
    `
  });
}

// 6. TRUE RAYMARCHED GLSL BLACK HOLE (Sagittarius A* — Interstellar Gargantua Style!)
export function createBlackHoleMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime:     { value: 0 },
      uCenter:   { value: new THREE.Vector3(0, 0, 0) },
      uRadius:   { value: 11.5 },
      uDilation: { value: 0.0 }
    },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uTime, uRadius, uDilation;
      uniform vec3 uCenter;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm2(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 ro = cameraPosition - uCenter;
        vec3 rd = normalize(vWorldPos - cameraPosition);

        float tiltX = 0.17;
        float ct = cos(tiltX), st = sin(tiltX);
        mat3 rotDisk = mat3(1.0, 0.0, 0.0,  0.0, ct, -st,  0.0, st, ct);
        ro = rotDisk * ro;
        rd = normalize(rotDisk * rd);

        float rs = uRadius;
        float diskInner = rs * 1.48;
        float diskOuter = rs * 5.6;

        float b = dot(ro, rd);
        float c = dot(ro, ro) - (rs * 9.2) * (rs * 9.2);
        float disc = b * b - c;
        if (disc < 0.0) discard;
        float tStart = max(0.0, -b - sqrt(disc));

        vec3 pos = ro + rd * tStart;
        vec3 dir = rd;

        vec3 accum = vec3(0.0);
        float alpha = 0.0;
        bool swallowed = false;
        float minR = 1e6;
        float speed = mix(1.0, 0.28, uDilation);

        for (int i = 0; i < 56; i++) {
          float r = length(pos);
          minR = min(minR, r);

          if (r < rs * 1.02) {
            swallowed = true;
            break;
          }
          if (r > rs * 10.5 && i > 8) break;

          float stepLen = max(rs * 0.14, (r - rs) * 0.24);
          stepLen = min(stepLen, rs * 1.15);

          vec3 h = cross(pos, dir);
          float h2 = dot(h, h);
          vec3 accel = -1.5 * rs * h2 * pos / pow(r, 5.0);
          vec3 nextDir = normalize(dir + accel * stepLen);
          vec3 nextPos = pos + dir * stepLen;

          if (pos.y * nextPos.y <= 0.0) {
            float frac = abs(pos.y) / (abs(pos.y) + abs(nextPos.y) + 1e-5);
            vec3 hit = mix(pos, nextPos, frac);
            float hr = length(hit.xz);
            if (hr > diskInner && hr < diskOuter) {
              float radialT = (hr - diskInner) / (diskOuter - diskInner);
              float ang = atan(hit.z, hit.x);
              float swirl = ang + (3.8 / (radialT + 0.25)) - uTime * speed * (1.45 / (radialT + 0.35));
              float rings = 0.55 + 0.45 * sin(radialT * 34.0 + fbm2(vec2(radialT * 6.0, swirl * 1.5)) * 4.5);
              float turb = fbm2(vec2(radialT * 9.0, swirl * 2.2));
              float density = smoothstep(0.0, 0.08, radialT) * (1.0 - smoothstep(0.45, 1.0, radialT));
              density *= (0.45 + 0.85 * rings * turb);

              vec3 tangent = normalize(vec3(-hit.z, 0.0, hit.x));
              float doppler = dot(tangent, -dir);
              float boost = pow(clamp(1.0 + doppler * 0.52, 0.35, 1.85), 2.1);

              vec3 innerCol = vec3(1.18, 0.96, 0.78);
              vec3 midCol   = vec3(1.05, 0.58, 0.18);
              vec3 outerCol = vec3(0.58, 0.16, 0.04);
              vec3 diskCol = mix(innerCol, midCol, smoothstep(0.0, 0.42, radialT));
              diskCol = mix(diskCol, outerCol, smoothstep(0.42, 1.0, radialT));
              diskCol = mix(diskCol, vec3(0.88, 0.95, 1.25), clamp(doppler * 0.42, 0.0, 0.55));
              if (uDilation > 0.01) {
                diskCol = mix(diskCol, diskCol * vec3(1.15, 0.88, 0.78), uDilation * 0.45);
              }

              float contrib = density * 0.82 * boost;
              accum += diskCol * contrib * (1.0 - alpha * 0.65);
              alpha = clamp(alpha + density * 0.78, 0.0, 1.0);
            }
          }

          pos = nextPos;
          dir = nextDir;
        }

        float photonRing = exp(-pow((minR - rs * 1.48) / (rs * 0.11), 2.0));
        vec3 ringGlow = vec3(1.25, 0.88, 0.52) * photonRing * (1.15 + uDilation * 0.45);

        if (swallowed) {
          vec3 col = accum + ringGlow * 0.55;
          gl_FragColor = vec4(col, 1.0);
        } else {
          float gravHalo = exp(-pow((minR - rs * 1.6) / (rs * 1.35), 2.0));
          vec3 col = accum + ringGlow + vec3(0.32, 0.48, 0.85) * gravHalo * 0.14;
          float outAlpha = clamp(alpha + photonRing * 0.95 + gravHalo * 0.25, 0.0, 1.0);
          if (outAlpha < 0.01) discard;
          gl_FragColor = vec4(col, outAlpha);
        }
        #include <logdepthbuf_fragment>
      }
    `
  });
}

// 7. Volumetric Layered Nebula Shader (Smooth Hubble Visible <-> JWST Near-IR Morph!)
export function createNebulaLayerMaterial(seed = 1.0, style = 'orion') {
  const visA = style === 'pillars' ? [0.16, 0.52, 0.64] : [0.85, 0.24, 0.34];
  const visB = style === 'pillars' ? [0.78, 0.54, 0.24] : [0.22, 0.62, 0.76];
  const irA  = style === 'pillars' ? [0.95, 0.42, 0.16] : [0.96, 0.56, 0.20];
  const irB  = style === 'pillars' ? [0.24, 0.64, 0.96] : [0.45, 0.76, 1.0];

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime:     { value: 0 },
      uSeed:     { value: seed },
      uInfraMix: { value: 0.0 },
      uOpacity:  { value: 0.55 },
      uVisA:     { value: new THREE.Vector3(...visA) },
      uVisB:     { value: new THREE.Vector3(...visB) },
      uIrA:      { value: new THREE.Vector3(...irA) },
      uIrB:      { value: new THREE.Vector3(...irB) }
    },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uTime, uSeed, uInfraMix, uOpacity;
      uniform vec3 uVisA, uVisB, uIrA, uIrB;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.04; a *= 0.5; }
        return v;
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float mask = smoothstep(1.0, 0.12, r);
        vec2 q = p * 2.3 + vec2(uSeed * 3.1, uSeed * 1.7);
        float n1 = fbm(q + vec2(uTime * 0.012, -uTime * 0.008));
        float n2 = fbm(q * 1.7 + vec2(n1 * 1.6, -n1 * 1.2));
        float wisps = smoothstep(0.26, 0.82, n2) * mask;

        vec3 colA = mix(uVisA, uIrA, uInfraMix);
        vec3 colB = mix(uVisB, uIrB, uInfraMix);
        vec3 col = mix(colA, colB, smoothstep(0.30, 0.74, n1));
        col += vec3(1.0, 0.88, 0.72) * pow(smoothstep(0.62, 0.92, n2), 2.0) * 0.45;
        float irSpark = pow(smoothstep(0.78, 0.96, n1 * n2 * 1.45), 3.0) * uInfraMix;
        col += vec3(1.2, 0.75, 0.45) * irSpark;

        gl_FragColor = vec4(col * wisps, wisps * uOpacity);
        #include <logdepthbuf_fragment>
      }
    `
  });
}

// 8. HDR ACES Filmic Tone Mapping + Selective Optical Bloom + Subtle Warp Chromatic Aberration
export function createPostPipeline(width, height, dpr) {
  const rtOpts = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType
  };
  const rtScene = new THREE.WebGLRenderTarget(Math.max(1, Math.floor(width * dpr)), Math.max(1, Math.floor(height * dpr)), rtOpts);
  const rtBlurH = new THREE.WebGLRenderTarget(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5)), rtOpts);
  const rtBlurV = new THREE.WebGLRenderTarget(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5)), rtOpts);

  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);

  const bloomExtractMat = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      uTexel:   { value: new THREE.Vector2(1 / width, 1 / height) }
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uTexel;
      varying vec2 vUv;
      vec3 hi(vec2 uv) {
        vec3 c = texture2D(tDiffuse, uv).rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        return c * smoothstep(0.84, 1.24, l);
      }
      void main() {
        vec2 o = vec2(uTexel.x * 2.2, 0.0);
        vec3 sum = hi(vUv) * 0.28
          + (hi(vUv + o) + hi(vUv - o)) * 0.21
          + (hi(vUv + o * 2.0) + hi(vUv - o * 2.0)) * 0.11
          + (hi(vUv + o * 3.2) + hi(vUv - o * 3.2)) * 0.04;
        gl_FragColor = vec4(sum, 1.0);
      }
    `
  });

  const bloomBlurVMat = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      uTexel:   { value: new THREE.Vector2(1 / width, 1 / height) }
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uTexel;
      varying vec2 vUv;
      void main() {
        vec2 o = vec2(0.0, uTexel.y * 2.2);
        vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.28
          + (texture2D(tDiffuse, vUv + o).rgb + texture2D(tDiffuse, vUv - o).rgb) * 0.21
          + (texture2D(tDiffuse, vUv + o * 2.0).rgb + texture2D(tDiffuse, vUv - o * 2.0).rgb) * 0.11
          + (texture2D(tDiffuse, vUv + o * 3.2).rgb + texture2D(tDiffuse, vUv - o * 3.2).rgb) * 0.04;
        gl_FragColor = vec4(sum, 1.0);
      }
    `
  });

  const compositeMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene:    { value: null },
      tBloom:    { value: null },
      uBloomAmt: { value: 0.34 },
      uWarpAmt:  { value: 0.0 }
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tScene, tBloom;
      uniform float uBloomAmt, uWarpAmt;
      varying vec2 vUv;

      // ACES Filmic Tone Mapping (Narkowicz 2015)
      vec3 acesFilm(vec3 x) {
        const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      }

      void main() {
        vec2 centered = vUv - 0.5;
        vec3 base;
        if (uWarpAmt > 0.002) {
          vec2 ca = centered * uWarpAmt * 0.012;
          base = vec3(
            texture2D(tScene, vUv + ca).r,
            texture2D(tScene, vUv).g,
            texture2D(tScene, vUv - ca).b
          );
        } else {
          base = texture2D(tScene, vUv).rgb;
        }
        vec3 bloom = texture2D(tBloom, vUv).rgb;
        vec3 hdr = base + bloom * uBloomAmt;
        vec3 col = acesFilm(hdr * 1.06);

        // Subtle IMAX optical lens vignette
        float dist = length(centered * vec2(1.12, 1.0));
        col *= 1.0 - smoothstep(0.58, 1.12, dist) * 0.20;
        gl_FragColor = vec4(pow(col, vec3(0.56)), 1.0);
      }
    `
  });

  const postScene = new THREE.Scene();
  const postQuad = new THREE.Mesh(quadGeo, compositeMat);
  postScene.add(postQuad);

  function resize(w, h, newDpr) {
    rtScene.setSize(Math.max(1, Math.floor(w * newDpr)), Math.max(1, Math.floor(h * newDpr)));
    rtBlurH.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    rtBlurV.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    bloomExtractMat.uniforms.uTexel.value.set(1 / w, 1 / h);
    bloomBlurVMat.uniforms.uTexel.value.set(1 / w, 1 / h);
  }

  function render(renderer, scene, camera, bloomOn, warpAmt = 0) {
    if (!bloomOn) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }
    renderer.setRenderTarget(rtScene);
    renderer.render(scene, camera);

    postQuad.material = bloomExtractMat;
    bloomExtractMat.uniforms.tDiffuse.value = rtScene.texture;
    renderer.setRenderTarget(rtBlurH);
    renderer.render(postScene, postCam);

    postQuad.material = bloomBlurVMat;
    bloomBlurVMat.uniforms.tDiffuse.value = rtBlurH.texture;
    renderer.setRenderTarget(rtBlurV);
    renderer.render(postScene, postCam);

    postQuad.material = compositeMat;
    compositeMat.uniforms.tScene.value = rtScene.texture;
    compositeMat.uniforms.tBloom.value = rtBlurV.texture;
    compositeMat.uniforms.uWarpAmt.value = warpAmt;
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }

  return { resize, render, compositeMat };
}

// Reusable Procedural Helpers for Galaxies, Cosmic Web & Glowing Star Sprites
export function createSoftGlowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(180,215,255,0.45)', outer = 'rgba(0,0,0,0)') {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.0, inner);
  g.addColorStop(0.32, mid);
  g.addColorStop(1.0, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

let galaxyGlow;
export function buildSpiralGalaxy(arms = 4, count = 16000, radius = 1.0, coreHex = 0xfff0c8, armHex = 0x6ea8fe) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const cCore = new THREE.Color(coreHex);
  const cArm = new THREE.Color(armHex);
  const cDust = new THREE.Color(0xd97757);
  const tmp = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const r = Math.pow(u, 0.85) * radius;
    const armIdx = i % arms;
    const baseAngle = (armIdx / arms) * Math.PI * 2;
    const twist = (r / radius) * 4.4;
    const disk = Math.random() < .36;
    const spread = disk ? Math.random()*Math.PI*2 :
      (Math.random() + Math.random() + Math.random() - 1.5) * (.38 + .22*u);
    const ang = baseAngle + twist + spread;
    // Slight galactic bar in the center
    const barBoost = r < radius * 0.22 ? 0.35 : 0.0;
    const x = Math.cos(ang) * r * (1.0 + barBoost);
    const z = Math.sin(ang) * r * (1.0 - barBoost * 0.35);
    const thickness = radius * (0.09 * Math.exp(-r / (radius * 0.28)) + 0.015);
    const y = (Math.random() - 0.5) * 2.0 * thickness;

    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    const mixT = Math.min(1, r / (radius * 0.72));
    tmp.copy(cCore).lerp(cArm, mixT);
    if (Math.random() < 0.09 && r > radius * 0.25) tmp.lerp(cDust, 0.55);
    const bright = (disk ? .18 : .52) * (.2 + Math.random() ** 3 * 1.8) * (1.08 - .52*u);
    col[i * 3] = tmp.r * bright;
    col[i * 3 + 1] = tmp.g * bright;
    col[i * 3 + 2] = tmp.b * bright;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: radius * 0.032,
    map: galaxyGlow ??= createSoftGlowTexture(),
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const pts = new THREE.Points(geo, mat);
  pts.userData.baseOpacity = 0.92;
  return pts;
}

export function buildCosmicWeb(radius = 1.6, nodesCount = 34, ptsCount = 16000, linkRadius = .68) {
  const grp = new THREE.Group();
  const nodes = [];
  for (let i = 0; i < nodesCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = Math.cbrt(Math.random()) * radius * 0.92;
    nodes.push(new THREE.Vector3(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi) * 0.85,
      r * Math.sin(phi) * Math.sin(theta)
    ));
  }

  const edges = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const d = nodes[i].distanceTo(nodes[j]);
      if (d < radius * linkRadius) edges.push([nodes[i], nodes[j]]);
    }
  }

  // Filament lines
  const linePos = [];
  edges.forEach(([a, b]) => { linePos.push(a.x, a.y, a.z, b.x, b.y, b.z); });
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: 0x5ea9e8,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  grp.add(new THREE.LineSegments(lineGeo, lineMat));

  // Galaxy clusters & filament beads
  const pPos = new Float32Array(ptsCount * 3);
  const pCol = new Float32Array(ptsCount * 3);
  const cHot = new THREE.Color(0xf6d089);
  const cFil = new THREE.Color(0x52a8f2);
  const cDeep = new THREE.Color(0x45c4b0);
  const tmp = new THREE.Color();

  for (let i = 0; i < ptsCount; i++) {
    let x, y, z, tCol;
    if (edges.length && i < ptsCount * 0.78) {
      const [a, b] = edges[i % edges.length];
      const u = Math.random();
      const jitter = radius * 0.055 * (0.4 + Math.sin(u * Math.PI));
      x = a.x + (b.x - a.x) * u + (Math.random() - 0.5) * jitter;
      y = a.y + (b.y - a.y) * u + (Math.random() - 0.5) * jitter;
      z = a.z + (b.z - a.z) * u + (Math.random() - 0.5) * jitter;
      tCol = Math.abs(u - 0.5) * 2.0; // brighter gold near supercluster nodes
      tmp.copy(cFil).lerp(cHot, Math.pow(tCol, 1.6));
    } else {
      const n = nodes[i % nodes.length];
      const j = radius * 0.09;
      x = n.x + (Math.random() - 0.5) * j;
      y = n.y + (Math.random() - 0.5) * j;
      z = n.z + (Math.random() - 0.5) * j;
      tmp.copy(cHot).lerp(cDeep, Math.random() * 0.4);
    }
    pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
    pCol[i * 3] = tmp.r; pCol[i * 3 + 1] = tmp.g; pCol[i * 3 + 2] = tmp.b;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pMat = new THREE.PointsMaterial({
    size: radius * 0.017,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  grp.add(new THREE.Points(pGeo, pMat));
  grp.userData.lineMat = lineMat;
  grp.userData.ptsMat = pMat;
  return grp;
}
