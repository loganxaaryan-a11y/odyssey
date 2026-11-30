// ============================================================================
// ODYSSEY v3 — PLAYABLE 3D SURFACE LANDINGS (Moon, Mars, Europa, Titan)
//              Procedural 3D heightfield terrain, boulders, atmospheric domes,
//              and colossal parent worlds hanging in the alien sky!
// ============================================================================
import * as THREE from 'three';
import { createEarthMaterial, createPlanetMaterial, createSaturnRingMaterial, createSoftGlowTexture } from './shaders.js';

function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x, z, oct = 4) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += a * noise2(x * f, z * f); f *= 2.08; a *= 0.5; }
  return v;
}

function makeSkyDome(topHex, midHex, horizonHex) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uMid: { value: new THREE.Color(midHex) },
      uHor: { value: new THREE.Color(horizonHex) }
    },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uTop, uMid, uHor;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.24, h));
        col = mix(col, uTop, smoothstep(0.24, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
        #include <logdepthbuf_fragment>
      }
    `
  });
}

export const LANDING_SITES = {
  moon: {
    title: 'Mare Tranquillitatis · Lunar Surface',
    kicker: 'SURFACE LANDING · 0.165 G · VACUUM',
    caption: 'Ancient basaltic dust beneath a pitch-black sky — look up to see Earth glowing silently overhead.',
    hasAtmosphere: false,
    sky: ['#010206', '#02040a', '#050812'],
    fogColor: 0x050812,
    fogDensity: 0.0018,
    sunCol: 0xfff8ec,
    ambCol: 0x1e293b,
    groundCol: 0x8b8a86,
    groundAccent: 0x5c5b58,
    heightFn: (x, z) => {
      const r = Math.hypot(x, z);
      const base = (fbm(x * 0.015, z * 0.015, 4) - 0.5) * 14;
      // Sculpt realistic craters
      const craters = [
        [24, -46, 18, 5.2],
        [-38, -62, 24, 6.8],
        [52, -22, 14, 3.8],
        [-18, -24, 9, 2.2]
      ];
      let cOff = 0;
      for (const [cx, cz, cr, depth] of craters) {
        const d = Math.hypot(x - cx, z - cz) / cr;
        if (d < 1.35) {
          const bowl = d < 1.0 ? -(1 - d * d) * depth : 0;
          const rim = Math.exp(-Math.pow((d - 1.0) / 0.16, 2)) * depth * 0.36;
          cOff += bowl + rim;
        }
      }
      const flatPad = Math.min(1, Math.max(0, (r - 8) / 18));
      return (base + cOff) * flatPad;
    }
  },
  mars: {
    title: 'Valles Marineris Rim · Mars Surface',
    kicker: 'SURFACE LANDING · 0.38 G · CO₂ HAZE',
    caption: 'Iron-oxide canyons and basalt boulders beneath a dusty butterscotch sky — Phobos glides quietly overhead.',
    hasAtmosphere: true,
    sky: ['#1e110c', '#6b3622', '#c97b50'],
    fogColor: 0x8f4c2f,
    fogDensity: 0.0042,
    sunCol: 0xffd7b0,
    ambCol: 0x6b3a26,
    groundCol: 0xa64e2e,
    groundAccent: 0x612b18,
    heightFn: (x, z) => {
      const r = Math.hypot(x, z);
      const ridge = Math.pow(fbm(x * 0.012 + 4.2, z * 0.012 - 1.8, 5), 1.4) * 32 - 8;
      // Terraced canyon cliff stepping
      const stepped = Math.floor(ridge / 3.5) * 3.5 + (ridge % 3.5) * 0.45;
      const flatPad = Math.min(1, Math.max(0, (r - 10) / 22));
      return stepped * flatPad;
    }
  },
  jupiter: {
    title: 'Europa Ice Plains · Orbiting Jupiter',
    kicker: 'SURFACE LANDING · EUROPA · -171°C',
    caption: 'Standing on Europa’s fractured water-ice crust over a hidden subsurface ocean — colossal Jupiter fills the sky.',
    hasAtmosphere: false,
    sky: ['#01030a', '#040917', '#0a162b'],
    fogColor: 0x0a162b,
    fogDensity: 0.0022,
    sunCol: 0xdff1ff,
    ambCol: 0x3b5278,
    groundCol: 0xc2d5e8,
    groundAccent: 0x7a6558, // reddish-brown linea cracks!
    heightFn: (x, z) => {
      const r = Math.hypot(x, z);
      const wave = Math.abs(Math.sin(x * 0.06 + fbm(x * 0.02, z * 0.02, 3) * 4.5)) * 5.2;
      const hummock = (fbm(x * 0.03, z * 0.03, 4) - 0.5) * 6.0;
      const flatPad = Math.min(1, Math.max(0, (r - 9) / 18));
      return (wave + hummock) * flatPad;
    }
  },
  saturn: {
    title: 'Kraken Mare Shore · Titan Surface',
    kicker: 'SURFACE LANDING · TITAN · 1.45 ATM',
    caption: 'Liquid methane shoreline beneath golden nitrogen haze — ringed Saturn looms impossibly large across the horizon.',
    hasAtmosphere: true,
    sky: ['#140d05', '#4c3012', '#b87c34'],
    fogColor: 0x7c501e,
    fogDensity: 0.0046,
    sunCol: 0xffd599,
    ambCol: 0x5c3e1b,
    groundCol: 0x875d31,
    groundAccent: 0x3d2814,
    hasLake: true,
    heightFn: (x, z) => {
      const r = Math.hypot(x, z);
      const hills = (fbm(x * 0.011 + 8.1, z * 0.011 + 2.4, 4) - 0.42) * 26;
      // Carve a tranquil methane basin toward -Z so Saturn reflects over the water!
      const lakeDip = z < -12 ? -Math.min(10, (-z - 12) * 0.16) : 0;
      const flatPad = Math.min(1, Math.max(0, (r - 10) / 18));
      return (hills + lakeDip) * flatPad;
    }
  }
};

export class SurfaceLandingController {
  constructor(scene, textures, sunDir) {
    this.textures = textures;
    this.sunDir = sunDir;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    this.activeSiteId = null;
    this.dustPoints = null;
    this.skyWorld = null;
    this.glowTex = createSoftGlowTexture('rgba(255,255,255,1)', 'rgba(255,220,170,0.45)', 'rgba(0,0,0,0)');
  }

  _clear() {
    while (this.group.children.length > 0) this.group.remove(this.group.children[0]);
    this.dustPoints = null;
    this.skyWorld = null;
  }

  buildSite(worldId) {
    const cfg = LANDING_SITES[worldId];
    if (!cfg) return null;
    this.activeSiteId = worldId;
    this._clear();

    // Lighting
    const dir = new THREE.DirectionalLight(cfg.sunCol, 2.3);
    dir.position.set(120, 68, -90);
    this.group.add(dir);
    this.group.add(new THREE.AmbientLight(cfg.ambCol, 0.55));
    this.group.add(new THREE.HemisphereLight(cfg.sunCol, cfg.groundAccent, 0.35));

    // Atmospheric Sky Dome
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(820, 48, 32),
      makeSkyDome(...cfg.sky)
    );
    this.group.add(dome);

    // Subtle crisp starfield on airless worlds (Moon & Europa)
    if (!cfg.hasAtmosphere) {
      const N = 1600;
      const pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(Math.random() * 0.96 + 0.04); // upper hemisphere
        const r = 740;
        pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
        pos[i * 3 + 1] = r * Math.cos(ph);
        pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      }
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.group.add(new THREE.Points(sGeo, new THREE.PointsMaterial({
        color: 0xffffff, map: this.glowTex, size: 4.5, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false
      })));
    }

    // 3D Procedural Heightfield Terrain (140x140 vertices, 420x420 meters)
    const size = 420;
    const segs = 136;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cMain = new THREE.Color(cfg.groundCol);
    const cAcc = new THREE.Color(cfg.groundAccent);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = cfg.heightFn(x, z);
      pos.setY(i, y);
      const n = fbm(x * 0.05 + 2.1, z * 0.05 - 3.4, 3);
      tmp.copy(cMain).lerp(cAcc, Math.max(0, Math.min(1, n * 1.15 - (y > 4 ? 0.15 : 0))));
      cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const groundMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: worldId === 'jupiter' ? 0.35 : 0.92,
      metalness: worldId === 'jupiter' ? 0.12 : 0.02
    });
    this.group.add(new THREE.Mesh(geo, groundMat));

    // Liquid Methane Lake on Titan
    if (cfg.hasLake) {
      const lake = new THREE.Mesh(
        new THREE.PlaneGeometry(380, 260),
        new THREE.MeshStandardMaterial({
          color: 0x1a130b, roughness: 0.08, metalness: 0.78, transparent: true, opacity: 0.92
        })
      );
      lake.rotation.x = -Math.PI / 2;
      lake.position.set(0, -2.4, -95);
      this.group.add(lake);
    }

    // Scattered 3D Surface Boulders / Ice Ridges
    const rockCount = 120;
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
    const rockMat = new THREE.MeshStandardMaterial({
      color: cfg.groundAccent,
      roughness: worldId === 'jupiter' ? 0.32 : 0.94
    });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < rockCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 12 + Math.random() * 145;
      const rx = Math.cos(ang) * dist;
      const rz = Math.sin(ang) * dist;
      const ry = cfg.heightFn(rx, rz);
      const sx = 0.4 + Math.random() * 2.4;
      const sy = sx * (0.45 + Math.random() * 0.55);
      dummy.position.set(rx, ry + sy * 0.3, rz);
      dummy.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      dummy.scale.set(sx, sy, sx * (0.7 + Math.random() * 0.6));
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.instanceMatrix.needsUpdate = true;
    this.group.add(rocks);

    // Floating Atmospheric Dust Motes (Mars / Titan)
    if (cfg.hasAtmosphere) {
      const dN = 280;
      const dPos = new Float32Array(dN * 3);
      for (let i = 0; i < dN; i++) {
        dPos[i * 3] = (Math.random() - 0.5) * 90;
        dPos[i * 3 + 1] = 0.5 + Math.random() * 18;
        dPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
      }
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
      this.dustPoints = new THREE.Points(dGeo, new THREE.PointsMaterial({
        color: cfg.sunCol, map: this.glowTex, size: 0.48, transparent: true, opacity: 0.35, depthWrite: false
      }));
      this.group.add(this.dustPoints);
    }

    // Hero Parent Planet / Earth Looming in the Alien Sky!
    const skySun = new THREE.Vector3(0.72, 0.42, 0.55).normalize();
    if (worldId === 'moon') {
      const earthMat = createEarthMaterial({
        day: this.textures.get('earth_day', true),
        night: this.textures.get('earth_night', true),
        spec: this.textures.get('earth_spec', false),
        clouds: this.textures.get('earth_clouds', false)
      }, skySun);
      const earth = new THREE.Mesh(new THREE.SphereGeometry(28, 64, 48), earthMat);
      earth.position.set(32, 138, -420);
      earth.rotation.y = -2.1;
      this.group.add(earth);
      this.skyWorld = earth;
    } else if (worldId === 'mars') {
      const phobos = new THREE.Mesh(
        new THREE.DodecahedronGeometry(9, 2),
        new THREE.MeshStandardMaterial({ color: 0xa6998d, roughness: 0.95 })
      );
      phobos.position.set(-48, 165, -360);
      this.group.add(phobos);
      this.skyWorld = phobos;
    } else if (worldId === 'jupiter') {
      // COLOSSAL JUPITER filling the Europa sky!
      const jMat = createPlanetMaterial(this.textures.get('jupiter', true), skySun, {
        atmoCol: [0.95, 0.80, 0.62], atmoAmt: 0.32
      });
      const jup = new THREE.Mesh(new THREE.SphereGeometry(142, 72, 54), jMat);
      jup.scale.set(1.0, 0.935, 1.0);
      jup.position.set(18, 128, -430);
      this.group.add(jup);
      this.skyWorld = jup;
    } else if (worldId === 'saturn') {
      // COLOSSAL RINGED SATURN rising above Titan's golden methane shore!
      const satGrp = new THREE.Group();
      satGrp.position.set(12, 108, -430);
      satGrp.rotation.z = 0.38;
      satGrp.rotation.x = 0.24;
      const sMat = createPlanetMaterial(this.textures.get('saturn', true), skySun, {
        atmoCol: [1.0, 0.86, 0.60], atmoAmt: 0.35
      });
      const sat = new THREE.Mesh(new THREE.SphereGeometry(76, 64, 48), sMat);
      sat.scale.set(1.0, 0.902, 1.0);
      satGrp.add(sat);

      const rGeo = new THREE.RingGeometry(76 * 1.26, 76 * 2.34, 112);
      const rPos = rGeo.attributes.position, rUv = rGeo.attributes.uv, v3 = new THREE.Vector3();
      for (let i = 0; i < rPos.count; i++) {
        v3.fromBufferAttribute(rPos, i);
        rUv.setXY(i, (v3.length() - 76 * 1.26) / (76 * 1.08), 0.5);
      }
      rGeo.rotateX(-Math.PI / 2);
      const rMat = createSaturnRingMaterial(this.textures.get('saturn_ring', true), skySun, satGrp.position, 76);
      satGrp.add(new THREE.Mesh(rGeo, rMat));

      this.group.add(satGrp);
      this.skyWorld = satGrp;
    }

    return cfg;
  }

  update(camera, state, dt, now) {
    if (this.skyWorld) this.skyWorld.rotation.y += dt * 0.015;
    if (this.dustPoints) {
      this.dustPoints.position.x = Math.sin(now * 0.00025) * 6.0;
      this.dustPoints.position.z = Math.cos(now * 0.00018) * 6.0;
    }

    // Smooth descent from 45m altitude down to 2.8m human eye-level!
    state.landAlt += (2.8 - state.landAlt) * Math.min(1, dt * 1.8);
    camera.position.set(0, state.landAlt, 0);

    const euler = new THREE.Euler(
      Math.max(-0.22, Math.min(0.88, 0.14 + state.pitchOff)),
      state.yawOff,
      0,
      'YXZ'
    );
    camera.quaternion.setFromEuler(euler);
  }
}
