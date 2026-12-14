import { clearStage } from './resources.js';
// ============================================================================
// ODYSSEY v2 — LOCAL 2K WEBP TEXTURE BANK & ALL 17 FLIGHT / WARP WORLDS
// ============================================================================
import * as THREE from 'three';
import { DEST_MAP } from './data.js';
import {
  createEarthMaterial,
  createAtmoHaloMaterial,
  createPlanetMaterial,
  createSaturnRingMaterial,
  createBoilingSunMaterial,
  createBlackHoleMaterial,
  createNebulaLayerMaterial,
  createSoftGlowTexture,
  buildSpiralGalaxy,
  buildCosmicWeb
} from './shaders.js';

export const R_EARTH = 24.0;
export const R_MOON = 6.545;
export const DIST_EM = 1448.1;
export const EARTH_POS = new THREE.Vector3(0, 0, 0);
export const DEST_POS = new THREE.Vector3(0, 0, -DIST_EM);

function makeSolidTexture(hex) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 4;
  const ctx = c.getContext('2d');
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 4, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class TextureBank {
  constructor(renderer) {
    this.loader = new THREE.TextureLoader();
    this.maxAniso = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
    this.cache = new Map();
    this.fallbackDark = makeSolidTexture('#0c1220');
    this.fallbackBlack = makeSolidTexture('#000000');
  }

  get(name, isColor = true) {
    if (this.cache.has(name)) return this.cache.get(name);
    const tex = this.loader.load(`./assets/textures/${name}.webp`, (loaded) => {
      loaded.anisotropy = this.maxAniso;
      loaded.wrapS = THREE.RepeatWrapping;
      loaded.wrapT = THREE.ClampToEdgeWrapping;
      loaded.needsUpdate = true;
    });
    tex.anisotropy = this.maxAniso;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(name, tex);
    return tex;
  }
}

function makeSaturnRingGeometry(innerR, outerR, segs = 128) {
  const geo = new THREE.RingGeometry(innerR, outerR, segs, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const v3 = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v3.fromBufferAttribute(pos, i);
    const r = v3.length();
    const u = (r - innerR) / (outerR - innerR);
    uv.setXY(i, u, 0.5);
  }
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export class FlightWorldController {
  constructor(scene, textures, sunDir) {
    this.textures = textures;
    this.sunDir = sunDir;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.dirLight = new THREE.DirectionalLight(0xfff8ee, 2.2);
    this.dirLight.position.copy(sunDir).multiplyScalar(3000);
    this.group.add(this.dirLight);
    this.group.add(new THREE.AmbientLight(0x1b263b, 0.16));

    this.glowTex = createSoftGlowTexture('rgba(255,255,255,1)', 'rgba(185,220,255,0.42)', 'rgba(0,0,0,0)');
    this.warmGlow = createSoftGlowTexture('rgba(255,250,230,1)', 'rgba(255,180,90,0.50)', 'rgba(0,0,0,0)');

    // Shared Earth & Sun shaders (also reused in Cosmic Zoom!)
    this.earthMat = createEarthMaterial({
      day: textures.get('earth_day', true),
      night: textures.get('earth_night', true),
      spec: textures.get('earth_spec', false),
      clouds: textures.get('earth_clouds', false)
    }, sunDir);
    this.earthHaloMat = createAtmoHaloMaterial(sunDir, [0.20, 0.60, 1.0], [1.0, 0.40, 0.12], 0.86);
    this.sunMat = createBoilingSunMaterial(textures.get('sun', true));

    // Departure Earth Group at origin
    this.earthGroup = new THREE.Group();
    this.earthGroup.position.copy(EARTH_POS);
    this.earthMesh = new THREE.Mesh(new THREE.SphereGeometry(R_EARTH, 112, 84), this.earthMat);
    this.earthMesh.rotation.y = -2.15;
    this.earthGroup.add(this.earthMesh);
    this.earthGroup.add(new THREE.Mesh(new THREE.SphereGeometry(R_EARTH * 1.038, 84, 64), this.earthHaloMat));
    this.group.add(this.earthGroup);

    // Destination stage at DEST_POS
    this.destStage = new THREE.Group();
    this.destStage.position.copy(DEST_POS);
    this.group.add(this.destStage);

    // Mid-journey gravity-assist flyby stage
    this.flybyStage = new THREE.Group();
    this.group.add(this.flybyStage);

    // Trajectory arc
    this.trajGroup = new THREE.Group();
    this.group.add(this.trajGroup);

    // Warp star-streaks (visible during deep-space cruise)
    this.warpGroup = this._buildWarpStreaks();
    this.group.add(this.warpGroup);

    // Tracking refs for animation & sun angle sync
    this.planetMats = [];
    this.haloMats = [];
    this.ringMats = [];
    this.refs = {};
    this.flightCurve = null;
    this.currentDestId = 'moon';
  }

  _buildWarpStreaks() {
    const grp = new THREE.Group();
    grp.visible = false;
    const N = 340;
    const pos = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 16 + Math.random() * 88;
      const z = (Math.random() - 0.5) * 420;
      const len = 18 + Math.random() * 44;
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
      pos[i * 6 + 3] = x; pos[i * 6 + 4] = y; pos[i * 6 + 5] = z - len;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.warpMat = new THREE.LineBasicMaterial({
      color: 0x9fd6ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    grp.add(new THREE.LineSegments(geo, this.warpMat));
    return grp;
  }

  syncSunDir(sunDir) {
    this.sunDir.copy(sunDir);
    this.dirLight.position.copy(sunDir).multiplyScalar(3000);
    this.earthMat.uniforms.uSunDir.value.copy(sunDir);
    this.earthHaloMat.uniforms.uSunDir.value.copy(sunDir);
    this.planetMats.forEach((m) => m.uniforms.uSunDir.value.copy(sunDir));
    this.haloMats.forEach((m) => m.uniforms.uSunDir.value.copy(sunDir));
    this.ringMats.forEach((m) => m.uniforms.uSunDir.value.copy(sunDir));
  }

  _clearGroup(grp) {
    clearStage(grp, [this.earthMat, this.earthHaloMat, this.sunMat]);
  }

  _rebuildTrajectory(curve) {
    this._clearGroup(this.trajGroup);
    const pts = curve.getPoints(160);
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: 0xe3b567,
      transparent: true,
      opacity: 0.18,
      depthWrite: false
    });
    this.trajGroup.add(new THREE.Line(geo, mat));
  }

  _buildFlyby(flybyId, destId) {
    this._clearGroup(this.flybyStage);
    // Scenic Moon slingshot along outbound planetary journeys!
    if (destId && destId !== 'moon' && destId !== 'earth') {
      const mMat = createPlanetMaterial(this.textures.get('moon', true), this.sunDir, { roughnessBoost: 0.85, atmoAmt: 0.0 });
      this.planetMats.push(mMat);
      const mMesh = new THREE.Mesh(new THREE.SphereGeometry(7.2, 42, 32), mMat);
      mMesh.position.set(36, 16, -240);
      this.flybyStage.add(mMesh);
    }

    // 3D Sunlit Asteroid Belt cluster when cruising past Mars to outer worlds
    if (['jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].includes(destId)) {
      const astCount = 160;
      const astGeo = new THREE.DodecahedronGeometry(1.0, 0);
      const astMat = new THREE.MeshStandardMaterial({ color: 0x9b9288, roughness: 0.92, metalness: 0.08 });
      const astInst = new THREE.InstancedMesh(astGeo, astMat, astCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < astCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 18 + Math.random() * 68;
        dummy.position.set(Math.cos(ang) * rad, (Math.random() - 0.5) * 44, -460 - Math.random() * 190);
        dummy.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        const s = 0.5 + Math.random() * 2.1;
        dummy.scale.set(s, s * 0.72, s * 0.85);
        dummy.updateMatrix();
        astInst.setMatrixAt(i, dummy.matrix);
      }
      astInst.instanceMatrix.needsUpdate = true;
      this.flybyStage.add(astInst);
    }

    if (!flybyId) return;
    const rad = flybyId === 'jupiter' ? 32 : (flybyId === 'saturn' ? 26 : 16);
    const mat = createPlanetMaterial(this.textures.get(flybyId, true), this.sunDir, { atmoAmt: 0.26 });
    this.planetMats.push(mat);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(rad, 56, 42), mat);
    mesh.position.set(-46, 5, -760);
    this.flybyStage.add(mesh);
    if (flybyId === 'saturn') {
      const rMat = createSaturnRingMaterial(this.textures.get('saturn_ring', true), this.sunDir, mesh.position, rad);
      this.ringMats.push(rMat);
      const rMesh = new THREE.Mesh(makeSaturnRingGeometry(rad * 1.24, rad * 2.34, 96), rMat);
      rMesh.position.copy(mesh.position);
      rMesh.rotation.z = 0.42;
      this.flybyStage.add(rMesh);
    }
  }

  buildDestination(destId, portraitPad = 1.0) {
    const d = DEST_MAP[destId] || DEST_MAP.moon;
    this.currentDestId = d.id;
    this._clearGroup(this.destStage);
    this.planetMats = [];
    this.haloMats = [];
    this.ringMats = [];
    this.refs = {};

    const d0 = 66.0 * portraitPad;

    // 1. TRUE 1:1 MOON (Apollo 8 Earthrise)
    if (d.id === 'moon') {
      const moonMat = createPlanetMaterial(this.textures.get('moon', true), this.sunDir, {
        atmoAmt: 0.0,
        roughnessBoost: 0.88,
        ambient: 0.015
      });
      this.planetMats.push(moonMat);
      const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(R_MOON, 96, 72), moonMat);
      moonMesh.rotation.y = 1.2;
      this.destStage.add(moonMesh);
      this.refs.spinMesh = moonMesh;

      this._buildFlyby(null, d.id);
      this.flightCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3( d0 * 0.56,  d0 * 0.24,  d0 * 0.79),
        new THREE.Vector3( d0 * 0.68,  d0 * 0.30,  d0 * 0.20),
        new THREE.Vector3( d0 * 0.36,  d0 * 0.34, -d0 * 0.58),
        new THREE.Vector3( 22.0,       24.0,      -115.0),
        new THREE.Vector3( 18.0,       12.0,      -520.0),
        new THREE.Vector3( 12.0,        9.5,     -1060.0),
        new THREE.Vector3(  6.5,        8.8,     -1428.0),
        new THREE.Vector3(  2.4,        7.8,     -1448.2),
        new THREE.Vector3(  0.0,        7.12,    -1451.3)
      ], false, 'centripetal', 0.4);
      this._rebuildTrajectory(this.flightCurve);
      return;
    }

    // Standard cinematic curve to DEST_POS
    const baseStand = d.id === 'sun' ? 148
      : d.id === 'saturn' ? 116
      : d.id === 'jupiter' ? 88
      : d.id === 'sgra' ? 92
      : d.id === 'andromeda' ? 118
      : d.id === 'cosmicweb' ? 124
      : d.id === 'pillars' ? 76
      : d.id === 'orion' ? 56
      : (d.radius || 22) * 2.85;
    const standDist = baseStand * portraitPad;
    const midX = d.flyby ? -14.0 : 12.0;

    this._buildFlyby(d.flyby || null, d.id);
    this.flightCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3( d0 * 0.56,  d0 * 0.24,  d0 * 0.79),
      new THREE.Vector3( d0 * 0.68,  d0 * 0.30,  d0 * 0.20),
      new THREE.Vector3( d0 * 0.36,  d0 * 0.34, -d0 * 0.58),
      new THREE.Vector3( 22.0,       24.0,      -115.0),
      new THREE.Vector3( midX,       10.0,      -745.0),
      new THREE.Vector3( -6.0,        8.0,     -1120.0),
      new THREE.Vector3(-12.0,        9.0, -DIST_EM + standDist * 1.75),
      new THREE.Vector3(  0.0,        5.5, -DIST_EM + standDist)
    ], false, 'centripetal', 0.4);
    this._rebuildTrajectory(this.flightCurve);

    // 2. EARTH RETURN
    if (d.id === 'earth') {
      const eMesh = new THREE.Mesh(new THREE.SphereGeometry(R_EARTH, 112, 84), this.earthMat);
      eMesh.rotation.y = -1.6;
      this.destStage.add(eMesh);
      this.destStage.add(new THREE.Mesh(new THREE.SphereGeometry(R_EARTH * 1.038, 84, 64), this.earthHaloMat));
      this.refs.spinMesh = eMesh;
      return;
    }

    // 3. THE SUN (Boiling Photosphere + Corona + Prominence Loops + 1:109 Earth Marble)
    if (d.id === 'sun') {
      const R = 52;
      const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 72), this.sunMat);
      this.destStage.add(sunMesh);
      const corona = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.warmGlow, color: 0xff9e2c, transparent: true, opacity: 0.72,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      corona.scale.setScalar(R * 3.8);
      this.destStage.add(corona);

      // Magnetic prominence arcs
      for (let i = 0; i < 4; i++) {
        const ang = i * 1.55 + 0.4;
        const arcPts = [];
        for (let k = 0; k <= 24; k++) {
          const u = k / 24;
          const lift = Math.sin(u * Math.PI) * 9.5;
          const th = ang + (u - 0.5) * 0.32;
          arcPts.push(new THREE.Vector3(Math.cos(th) * (R + lift), Math.sin(u * Math.PI) * 4.5 - 2, Math.sin(th) * (R + lift)));
        }
        const loop = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(arcPts),
          new THREE.LineBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending })
        );
        this.destStage.add(loop);
      }

      // True 1:109 Earth scale marble (toggleable!)
      const scaleEarth = new THREE.Mesh(new THREE.SphereGeometry(R / 109.0 * 1.0, 28, 22), this.earthMat);
      scaleEarth.position.set(R + 8.5, 2.0, 38.0);
      scaleEarth.visible = false;
      this.destStage.add(scaleEarth);
      this.refs.scaleEarth = scaleEarth;
      this.refs.spinMesh = sunMesh;
      return;
    }

    // 4. MERCURY / VENUS / MARS / PLUTO / PROXIMA
    if (['mercury', 'venus', 'mars', 'pluto', 'proxima'].includes(d.id)) {
      const R = d.radius;
      const texName = d.id === 'proxima' ? 'mars' : d.id;
      const atmoCfg = d.id === 'mars'
        ? { col: [0.95, 0.54, 0.34], sun: [1.0, 0.65, 0.38], amt: 0.42, rough: 0.62 }
        : d.id === 'venus'
        ? { col: [1.0, 0.84, 0.48], sun: [1.0, 0.62, 0.25], amt: 0.58, rough: 0.15 }
        : d.id === 'pluto'
        ? { col: [0.46, 0.72, 1.0], sun: [0.55, 0.75, 1.0], amt: 0.36, rough: 0.65 }
        : d.id === 'proxima'
        ? { col: [1.0, 0.36, 0.24], sun: [1.0, 0.28, 0.18], amt: 0.52, rough: 0.5 }
        : { col: [0.7, 0.7, 0.75], sun: [0.8, 0.7, 0.6], amt: 0.06, rough: 0.85 };

      const pMat = createPlanetMaterial(this.textures.get(texName, true), this.sunDir, {
        atmoCol: atmoCfg.col,
        atmoAmt: atmoCfg.amt,
        roughnessBoost: atmoCfg.rough
      });
      this.planetMats.push(pMat);
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 72), pMat);
      this.destStage.add(mesh);
      this.refs.spinMesh = mesh;

      if (d.id !== 'mercury') {
        const hMat = createAtmoHaloMaterial(this.sunDir, atmoCfg.col, atmoCfg.sun, d.id === 'venus' ? 0.92 : 0.62);
        this.haloMats.push(hMat);
        this.destStage.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.045, 72, 54), hMat));
      }

      if (d.id === 'mars') {
        const phobos = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), new THREE.MeshStandardMaterial({ color: 0x8f857d, roughness: 0.95 }));
        phobos.position.set(R * 1.75, 3.2, 6);
        this.destStage.add(phobos);
        this.refs.orbiters = [{ mesh: phobos, r: R * 1.78, speed: 0.45, y: 2.8, ang: 0.5 }];
      } else if (d.id === 'pluto') {
        const charonMat = createPlanetMaterial(this.textures.get('moon', true), this.sunDir, { roughnessBoost: 0.82, atmoAmt: 0.0 });
        this.planetMats.push(charonMat);
        const charon = new THREE.Mesh(new THREE.SphereGeometry(R * 0.51, 48, 36), charonMat);
        this.destStage.add(charon);
        this.refs.orbiters = [{ mesh: charon, r: R * 2.9, speed: 0.22, y: 1.5, ang: 0.8 }];
      } else if (d.id === 'proxima') {
        const dwarf = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.warmGlow, color: 0xff4d36, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        dwarf.position.set(-72, 18, -95);
        dwarf.scale.setScalar(56);
        this.destStage.add(dwarf);
      }
      return;
    }

    // 5. JUPITER & 4 LIVE GALILEAN MOONS
    if (d.id === 'jupiter') {
      const R = d.radius;
      const jMat = createPlanetMaterial(this.textures.get('jupiter', true), this.sunDir, {
        atmoCol: [0.92, 0.78, 0.62], atmoAmt: 0.28, roughnessBoost: 0.10
      });
      this.planetMats.push(jMat);
      const jMesh = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 72), jMat);
      jMesh.scale.set(1.0, 0.935, 1.0); // Real oblate gas giant flattening!
      this.destStage.add(jMesh);
      this.refs.spinMesh = jMesh;

      const moonDefs = [
        { r: R * 1.48, sz: 1.65, col: 0xf4d35e, spd: 0.48, ang: 0.4 }, // Io
        { r: R * 1.78, sz: 1.45, col: 0xd8e2dc, spd: 0.30, ang: 2.1 }, // Europa
        { r: R * 2.18, sz: 2.35, col: 0xb7b1a8, spd: 0.18, ang: 3.9 }, // Ganymede
        { r: R * 2.68, sz: 2.10, col: 0x8d867e, spd: 0.11, ang: 5.2 }  // Callisto
      ];
      this.refs.orbiters = moonDefs.map((m) => {
        const mm = new THREE.Mesh(
          new THREE.SphereGeometry(m.sz, 28, 22),
          new THREE.MeshStandardMaterial({ color: m.col, roughness: 0.82 })
        );
        this.destStage.add(mm);
        return { mesh: mm, r: m.r, speed: m.spd, y: (Math.random() - 0.5) * 2.2, ang: m.ang };
      });
      return;
    }

    // 6. SATURN (Analytic Ring Shadow on Clouds + Planet-Shadowed Rings + 650 Tumbling 3D Ice Boulders!)
    if (d.id === 'saturn') {
      const R = d.radius;
      const tilt = 0.44;
      const satGrp = new THREE.Group();
      satGrp.rotation.z = tilt;
      this.destStage.add(satGrp);

      const ringNormWorld = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), tilt);
      const sMat = createPlanetMaterial(this.textures.get('saturn', true), this.sunDir, {
        atmoCol: [0.96, 0.86, 0.64],
        atmoAmt: 0.32,
        ringShadow: true,
        ringInner: 1.24,
        ringOuter: 2.34,
        ringNormal: ringNormWorld,
        planetCenter: DEST_POS,
        planetRadius: R
      });
      this.planetMats.push(sMat);
      const sMesh = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 72), sMat);
      sMesh.scale.set(1.0, 0.902, 1.0); // Saturn's strong oblateness
      satGrp.add(sMesh);
      this.refs.spinMesh = sMesh;

      const rMat = createSaturnRingMaterial(this.textures.get('saturn_ring', true), this.sunDir, DEST_POS, R);
      this.ringMats.push(rMat);
      const rMesh = new THREE.Mesh(makeSaturnRingGeometry(R * 1.24, R * 2.34, 144), rMat);
      satGrp.add(rMesh);

      // 650 Sunlit Tumbling 3D Ice Boulders in the Ring Plane
      const iceCount = 650;
      const iceGeo = new THREE.IcosahedronGeometry(0.32, 0);
      const iceMat = new THREE.MeshStandardMaterial({ color: 0xeee8d8, roughness: 0.42, metalness: 0.08 });
      const inst = new THREE.InstancedMesh(iceGeo, iceMat, iceCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < iceCount; i++) {
        let rr = R * (1.28 + Math.random() * 1.02);
        // Carve out the Cassini Division gap!
        if (rr > R * 1.88 && rr < R * 1.98) rr += R * 0.14;
        const a = Math.random() * Math.PI * 2;
        dummy.position.set(Math.cos(a) * rr, (Math.random() - 0.5) * 0.9, Math.sin(a) * rr);
        dummy.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        dummy.scale.setScalar(0.35 + Math.random() * 1.45);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      satGrp.add(inst);
      this.refs.ringBoulders = inst;
      return;
    }

    // 7. URANUS & NEPTUNE
    if (d.id === 'uranus' || d.id === 'neptune') {
      const R = d.radius;
      const isU = d.id === 'uranus';
      const pMat = createPlanetMaterial(this.textures.get(d.id, true), this.sunDir, {
        atmoCol: isU ? [0.56, 0.90, 0.96] : [0.28, 0.56, 1.0],
        atmoAmt: 0.45
      });
      this.planetMats.push(pMat);
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 84, 64), pMat);
      this.destStage.add(mesh);
      this.refs.spinMesh = mesh;

      const hMat = createAtmoHaloMaterial(this.sunDir, isU ? [0.55, 0.92, 0.98] : [0.24, 0.56, 1.0], [0.4, 0.72, 1.0], 0.72);
      this.haloMats.push(hMat);
      this.destStage.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.045, 64, 48), hMat));

      if (isU) {
        // Sideways 97.8° vertical rings
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(R * 1.45, R * 1.88, 96),
          new THREE.MeshBasicMaterial({ color: 0xa8dadc, side: THREE.DoubleSide, transparent: true, opacity: 0.28, depthWrite: false })
        );
        ring.rotation.y = 0.24;
        this.destStage.add(ring);
      } else {
        const tritonMat = createPlanetMaterial(this.textures.get('moon', true), this.sunDir, { roughnessBoost: 0.75, atmoAmt: 0.0 });
        this.planetMats.push(tritonMat);
        const triton = new THREE.Mesh(new THREE.SphereGeometry(2.4, 36, 28), tritonMat);
        this.destStage.add(triton);
        this.refs.orbiters = [{ mesh: triton, r: R * 2.35, speed: -0.26, y: 5.5, ang: 1.2 }]; // Retrograde!
      }
      return;
    }

    // 8. GREAT ORION NEBULA (M42) & PILLARS OF CREATION (M16) — Volumetric GLSL + Hubble <-> JWST Morph!
    if (d.id === 'orion' || d.id === 'pillars') {
      const layers = [];
      const count = d.id === 'pillars' ? 7 : 6;
      for (let i = 0; i < count; i++) {
        const mat = createNebulaLayerMaterial(i * 1.37 + 0.5, d.id);
        const w = d.id === 'pillars' ? (24 + (i % 3) * 14) : (64 - i * 4);
        const h = d.id === 'pillars' ? (58 - i * 3) : (56 - i * 3);
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        if (d.id === 'pillars') {
          plane.position.set((i - 3) * 11, (i % 2 ? 4 : -3), (i - 3) * 5.5);
          plane.rotation.z = (i - 3) * 0.09;
        } else {
          plane.position.set((i - 2.5) * 6, (i % 2 ? 3 : -3), (i - 2.5) * 8);
          plane.rotation.z = i * 0.55;
        }
        this.destStage.add(plane);
        layers.push(mat);
      }

      // Newborn Trapezium / embedded protostars
      const starSprites = [];
      for (let i = 0; i < 18; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: i < 4 ? this.glowTex : this.warmGlow,
          color: i < 4 ? 0xbde0fe : 0xffb703,
          transparent: true,
          opacity: i < 5 ? 0.95 : 0.25,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }));
        sp.position.set((Math.random() - 0.5) * 44, (Math.random() - 0.5) * 38, (Math.random() - 0.5) * 24);
        sp.scale.setScalar(i < 4 ? 6.5 : 3.2);
        this.destStage.add(sp);
        starSprites.push({ sp, baseOp: i < 5 ? 0.95 : 0.25 });
      }
      this.refs.nebulaMats = layers;
      this.refs.nebulaStars = starSprites;
      this.refs.infraTarget = 0.0;
      this.refs.infraCurr = 0.0;
      return;
    }

    // 9. SAGITTARIUS A* — TRUE RAYMARCHED GLSL BLACK HOLE (Interstellar Gargantua Style!)
    if (d.id === 'sgra') {
      const bhMat = createBlackHoleMaterial();
      bhMat.uniforms.uCenter.value.copy(DEST_POS);
      bhMat.uniforms.uRadius.value = 11.2;
      // Large bounding sphere rendered BackSide so rays trace cleanly from any angle or distance
      const bhBox = new THREE.Mesh(new THREE.SphereGeometry(108, 48, 36), bhMat);
      this.destStage.add(bhBox);

      this.refs.blackHoleMat = bhMat;
      this.refs.dilationTarget = 0.0;
      this.refs.dilationCurr = 0.0;
      return;
    }

    // 10. ANDROMEDA GALAXY (M31)
    if (d.id === 'andromeda') {
      const m31 = buildSpiralGalaxy(2, 24000, 62, 0xfff0c8, 0x8ec5ff);
      m31.rotation.set(0.62, 0.15, 0.28);
      this.destStage.add(m31);
      const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.warmGlow, color: 0xffe4a0, transparent: true, opacity: 0.72,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      coreGlow.scale.setScalar(34);
      this.destStage.add(coreGlow);
      // Satellite M32 & M110
      const m32 = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.warmGlow, color: 0xfff0cc, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
      m32.position.set(18, 12, -8); m32.scale.setScalar(11);
      this.destStage.add(m32);
      this.refs.spinMesh = m31;
      return;
    }

    // 11. LANIAKEA & 93B-LY COSMIC WEB
    if (d.id === 'cosmicweb') {
      const web = buildCosmicWeb(68, 38, 18000);
      this.destStage.add(web);
      this.refs.cosmicWeb = web;
      this.refs.spinMesh = web;
    }
  }

  toggleSpecial(active) {
    if (this.refs.scaleEarth) this.refs.scaleEarth.visible = active;
    if (this.refs.nebulaMats) this.refs.infraTarget = active ? 1.0 : 0.0;
    if (this.refs.blackHoleMat) this.refs.dilationTarget = active ? 1.0 : 0.0;
    if (this.refs.cosmicWeb) {
      this.refs.cosmicWeb.userData.lineMat.opacity = active ? 0.45 : 0.20;
      this.refs.cosmicWeb.userData.ptsMat.opacity = active ? 0.98 : 0.72;
    }
  }

  update(dt, now, p, playing, camPos, isUniverse) {
    // Earth cloud drift & gentle rotation
    this.earthMat.uniforms.uCloudOffset.value = (this.earthMat.uniforms.uCloudOffset.value + dt * 0.0032) % 1.0;
    this.earthMesh.rotation.y += dt * 0.012;
    this.sunMat.uniforms.uTime.value = now * 0.001;

    if (this.refs.spinMesh) this.refs.spinMesh.rotation.y += dt * 0.05;
    if (this.refs.ringBoulders) this.refs.ringBoulders.rotation.y += dt * 0.035;

    if (this.refs.orbiters) {
      this.refs.orbiters.forEach((o) => {
        o.ang += dt * o.speed;
        o.mesh.position.set(Math.cos(o.ang) * o.r, o.y, Math.sin(o.ang) * o.r);
      });
    }

    // Smooth Hubble <-> JWST Infrared morph
    if (this.refs.nebulaMats) {
      this.refs.infraCurr += (this.refs.infraTarget - this.refs.infraCurr) * Math.min(1, dt * 3.2);
      const t = now * 0.001;
      this.refs.nebulaMats.forEach((m) => {
        m.uniforms.uTime.value = t;
        m.uniforms.uInfraMix.value = this.refs.infraCurr;
      });
      this.refs.nebulaStars.forEach((s) => {
        s.sp.material.opacity = s.baseOp + (1.0 - s.baseOp) * this.refs.infraCurr * 0.85;
      });
    }

    // Raymarched Black Hole live animation & smooth time-dilation
    if (this.refs.blackHoleMat) {
      this.refs.dilationCurr += (this.refs.dilationTarget - this.refs.dilationCurr) * Math.min(1, dt * 2.5);
      this.refs.blackHoleMat.uniforms.uTime.value = now * 0.001;
      this.refs.blackHoleMat.uniforms.uDilation.value = this.refs.dilationCurr;
    }

    // Warp streaks during mid-transit cruise
    const warpWindow = (playing && p > 0.14 && p < 0.82) ? Math.sin(((p - 0.14) / 0.68) * Math.PI) : 0.0;
    const warpStrength = isUniverse ? warpWindow * 0.85 : warpWindow * 0.25;
    this.warpGroup.visible = warpStrength > 0.02;
    if (this.warpGroup.visible) {
      this.warpGroup.position.copy(camPos);
      this.warpMat.opacity = warpStrength * 0.62;
    }
    return warpStrength;
  }
}
