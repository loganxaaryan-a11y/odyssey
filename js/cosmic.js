// ============================================================================
// ODYSSEY v2 — 16-TIER CONTINUOUS POWERS-OF-10 COSMIC SCALE VOYAGE
//              Smooth volumetric cross-fades, magnetic landmark pacing,
//              real 3D nested structures & zero empty dead zones!
// ============================================================================
import * as THREE from 'three';
import { COSMIC_LANDMARKS, describeCosmicScale } from './data.js';
import { buildSpiralGalaxy, buildCosmicWeb, createSoftGlowTexture } from './shaders.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Smooth bell fade based on log-distance (tierExp - currentExp)
function tierAlpha(diff, minD = -2.4, fadeInEnd = -0.8, fadeOutStart = 0.85, maxD = 2.0) {
  const aIn = smoothstep(minD, fadeInEnd, diff);
  const aOut = 1.0 - smoothstep(fadeOutStart, maxD, diff);
  return aIn * aOut;
}

function setGroupOpacity(obj, alpha) {
  obj.visible = alpha > 0.008;
  if (!obj.visible) return;
  obj.traverse((child) => {
    const m = child.material;
    if (!m) return;
    const base = child.userData.baseOpacity ?? 1.0;
    if (m.uniforms && m.uniforms.uOpacity) {
      m.uniforms.uOpacity.value = base * alpha;
    } else if ('opacity' in m) {
      m.opacity = base * alpha;
    }
  });
}

function makeCircleRing(radius, color, opacity = 0.65, segs = 128) {
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
  line.userData.baseOpacity = opacity;
  return line;
}

function makeGlowSprite(tex, color, size, opacity = 0.9) {
  const mat = new THREE.SpriteMaterial({
    map: tex, color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.setScalar(size);
  sp.userData.baseOpacity = opacity;
  return sp;
}

export class CosmicScaleController {
  constructor(scene, earthMat, sunMat, labelsContainer) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    this.labelsEl = labelsContainer;
    this.glowTex = createSoftGlowTexture('rgba(255,255,255,1)', 'rgba(170,210,255,0.42)', 'rgba(0,0,0,0)');
    this.warmGlowTex = createSoftGlowTexture('rgba(255,250,225,1)', 'rgba(255,175,80,0.48)', 'rgba(0,0,0,0)');
    this.tiers = [];
    this.pinTags = [];

    this._buildDepthStreaks();
    this._buildAllTiers(earthMat, sunMat);
    this._buildPinTags();
  }

  _buildDepthStreaks() {
    // Subtle 3D radial dust/star field that reacts to zoom velocity so scale shifts feel visceral!
    const N = 420;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const r = 10 + Math.random() * 56;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph);
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.streakMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      map: this.glowTex,
      size: 0.55,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.streaks = new THREE.Points(geo, this.streakMat);
    this.group.add(this.streaks);
  }

  _registerTier(exp, obj, opts = {}) {
    this.group.add(obj);
    this.tiers.push({
      exp,
      obj,
      minD: opts.minD ?? -2.4,
      fadeInEnd: opts.fadeInEnd ?? -0.75,
      fadeOutStart: opts.fadeOutStart ?? 0.75,
      maxD: opts.maxD ?? 2.0,
      spin: opts.spin ?? 0,
      onUpdate: opts.onUpdate ?? null
    });
  }

  _buildAllTiers(earthMat, sunMat) {
    // 1. EARTH (10^4.106 km)
    const earthGrp = new THREE.Group();
    const earthSphere = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 36), earthMat);
    earthSphere.rotation.y = -2.15;
    earthGrp.add(earthSphere);
    earthGrp.add(makeCircleRing(0.56, 0x60b6ff, 0.35));
    this._registerTier(4.106, earthGrp, {
      minD: -2.2, fadeInEnd: -0.9, fadeOutStart: 1.5, maxD: 3.0,
      spin: 0.16
    });

    // 2. EARTH–MOON SYSTEM (10^5.886 km)
    const moonGrp = new THREE.Group();
    moonGrp.add(makeCircleRing(1.0, 0x9fd6ff, 0.72));
    const moonDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xe6e4dc, transparent: true, opacity: 1.0 })
    );
    moonDot.userData.baseOpacity = 1.0;
    moonGrp.add(moonDot);
    const moonHalo = makeGlowSprite(this.glowTex, 0xdbeafe, 0.24, 0.55);
    moonDot.add(moonHalo);
    this._registerTier(5.886, moonGrp, {
      minD: -2.3, fadeInEnd: -0.6, fadeOutStart: 0.9, maxD: 2.1,
      onUpdate: (now) => {
        const a = now * 0.00055;
        moonDot.position.set(Math.cos(a), 0, Math.sin(a));
      }
    });

    // 3. THE SUN SWALLOWING THE MOON ORBIT (10^6.144 km) — unforgettable comparison!
    const sunGrp = new THREE.Group();
    const sunGhostMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0.22,
      wireframe: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const sunShell = new THREE.Mesh(new THREE.SphereGeometry(0.92, 40, 28), sunGhostMat);
    sunShell.userData.baseOpacity = 0.24;
    sunGrp.add(sunShell);
    sunGrp.add(makeCircleRing(0.92, 0xffd166, 0.78));
    sunGrp.add(makeGlowSprite(this.warmGlowTex, 0xffc857, 2.55, 0.58));
    this._registerTier(6.144, sunGrp, {
      minD: -1.9, fadeInEnd: -0.35, fadeOutStart: 0.65, maxD: 1.7,
      spin: 0.08
    });

    // 4. INNER ROCKY PLANETS (10^8.48 km — 2 AU diameter)
    const innerGrp = new THREE.Group();
    innerGrp.add(makeGlowSprite(this.warmGlowTex, 0xffe082, 0.28, 0.95));
    const innerSpecs = [
      { r: 0.25, col: 0xb0a99f, spd: 1.6 },  // Mercury
      { r: 0.47, col: 0xe8c78b, spd: 1.1 },  // Venus
      { r: 0.66, col: 0x56b4ff, spd: 0.75 }, // Earth
      { r: 1.00, col: 0xe07a5f, spd: 0.48 }  // Mars
    ];
    const innerDots = innerSpecs.map((sp) => {
      innerGrp.add(makeCircleRing(sp.r, sp.col, sp.r === 0.66 ? 0.85 : 0.48));
      const dot = makeGlowSprite(this.glowTex, sp.col, 0.13, 0.95);
      innerGrp.add(dot);
      return { dot, ...sp };
    });
    this._registerTier(8.48, innerGrp, {
      minD: -2.2, fadeInEnd: -0.7, fadeOutStart: 0.9, maxD: 2.1,
      onUpdate: (now) => {
        innerDots.forEach((d, i) => {
          const a = i * 1.4 + now * 0.0004 * d.spd;
          d.dot.position.set(Math.cos(a) * d.r, 0, Math.sin(a) * d.r);
        });
      }
    });

    // 5. OUTER GIANT PLANETS (10^9.954 km — 60 AU diameter)
    const outerGrp = new THREE.Group();
    const outerSpecs = [
      { r: 0.17, col: 0xd4a373, spd: 0.45 }, // Jupiter
      { r: 0.32, col: 0xe9d8a6, spd: 0.32 }, // Saturn
      { r: 0.64, col: 0x90e0ef, spd: 0.18 }, // Uranus
      { r: 1.00, col: 0x4895ef, spd: 0.12 }  // Neptune
    ];
    const outerDots = outerSpecs.map((sp) => {
      outerGrp.add(makeCircleRing(sp.r, sp.col, 0.52));
      const dot = makeGlowSprite(this.glowTex, sp.col, 0.14, 0.92);
      outerGrp.add(dot);
      return { dot, ...sp };
    });
    this._registerTier(9.954, outerGrp, {
      minD: -2.2, fadeInEnd: -0.7, fadeOutStart: 0.9, maxD: 2.0,
      onUpdate: (now) => {
        outerDots.forEach((d, i) => {
          const a = i * 2.1 + now * 0.00025 * d.spd;
          d.dot.position.set(Math.cos(a) * d.r, 0, Math.sin(a) * d.r);
        });
      }
    });

    // 6. KUIPER BELT & VOYAGER 1 (10^10.69 km — 330 AU diameter)
    const kuiperGrp = new THREE.Group();
    const kPos = new Float32Array(1800 * 3);
    for (let i = 0; i < 1800; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.24 + Math.random() * 0.34;
      kPos[i * 3] = Math.cos(a) * r;
      kPos[i * 3 + 1] = (Math.random() - 0.5) * 0.07;
      kPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const kGeo = new THREE.BufferGeometry();
    kGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
    const kPts = new THREE.Points(kGeo, new THREE.PointsMaterial({
      color: 0x93c5fd, size: 0.025, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    kPts.userData.baseOpacity = 0.55;
    kuiperGrp.add(kPts);
    kuiperGrp.add(makeCircleRing(1.0, 0x8ecae6, 0.45));
    // Voyager 1 golden outbound trajectory vector!
    const vLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.84, 0.26, -0.48)
    ]);
    const vLine = new THREE.Line(vLineGeo, new THREE.LineBasicMaterial({ color: 0xe3b567, transparent: true, opacity: 0.85 }));
    vLine.userData.baseOpacity = 0.85;
    kuiperGrp.add(vLine);
    const vBeacon = makeGlowSprite(this.warmGlowTex, 0xffd166, 0.24, 1.0);
    vBeacon.position.set(0.84, 0.26, -0.48);
    kuiperGrp.add(vBeacon);
    this._registerTier(10.69, kuiperGrp, { minD: -2.0, fadeInEnd: -0.6, fadeOutStart: 0.85, maxD: 1.9, spin: 0.025 });

    // 7. SOLAR HELIOSPHERE BUBBLE (10^11.60 km)
    const helioGrp = new THREE.Group();
    const helioGeo = new THREE.SphereGeometry(0.95, 32, 24);
    helioGeo.scale(1.38, 0.85, 0.92); // interstellar-wind teardrop wake
    const helioMesh = new THREE.Mesh(helioGeo, new THREE.MeshBasicMaterial({
      color: 0x38bdf8, transparent: true, opacity: 0.10, wireframe: true, depthWrite: false
    }));
    helioMesh.userData.baseOpacity = 0.13;
    helioGrp.add(helioMesh);
    helioGrp.add(makeCircleRing(0.95, 0x64dfdf, 0.42));
    this._registerTier(11.60, helioGrp, { minD: -2.0, fadeInEnd: -0.6, fadeOutStart: 0.85, maxD: 1.9, spin: 0.015 });

    // 8. 3D SPHERICAL OORT CLOUD (10^13.05 km — ~1.2 ly)
    const oortGrp = new THREE.Group();
    const oCount = 3400;
    const oPos = new Float32Array(oCount * 3);
    for (let i = 0; i < oCount; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const r = 0.48 + Math.pow(Math.random(), 0.7) * 0.55;
      oPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      oPos[i * 3 + 1] = r * Math.cos(ph);
      oPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const oGeo = new THREE.BufferGeometry();
    oGeo.setAttribute('position', new THREE.BufferAttribute(oPos, 3));
    const oPts = new THREE.Points(oGeo, new THREE.PointsMaterial({
      color: 0xbae6fd, size: 0.024, transparent: true, opacity: 0.62,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    oPts.userData.baseOpacity = 0.62;
    oortGrp.add(oPts);
    oortGrp.add(makeCircleRing(1.0, 0xa8dadc, 0.34));
    this._registerTier(13.05, oortGrp, { minD: -2.0, fadeInEnd: -0.6, fadeOutStart: 0.9, maxD: 2.0, spin: 0.015 });

    // 9. LOCAL STELLAR NEIGHBORHOOD (10^14.25 km — Real 3D Nearest Stars!)
    const starsGrp = new THREE.Group();
    const nearby = [
      { pos: [0.34, -0.14, 0.22], col: 0xff7b54, sz: 0.17 }, // Alpha/Proxima Cen (4.24 ly)
      { pos: [-0.46, 0.18, 0.26], col: 0xff6b6b, sz: 0.13 }, // Barnard's Star (5.96 ly)
      { pos: [-0.66, -0.22, -0.34], col: 0x93c5fd, sz: 0.24 }, // Sirius (8.6 ly)
      { pos: [0.76, 0.34, -0.28], col: 0xffd166, sz: 0.16 }, // Epsilon Eridani (10.5 ly)
      { pos: [-0.28, 0.56, -0.58], col: 0xffe5a8, sz: 0.16 }, // Tau Ceti (11.9 ly)
      { pos: [0.22, -0.44, -0.78], col: 0xfff1d0, sz: 0.18 }, // Procyon (11.4 ly)
      { pos: [0.88, -0.25, 0.45], col: 0x90e0ef, sz: 0.22 }, // Altair (16.7 ly)
      { pos: [-0.85, 0.48, 0.42], col: 0xbde0fe, sz: 0.24 }, // Vega (25 ly)
      { pos: [0.12, 0.82, 0.36], col: 0xffb703, sz: 0.15 },
      { pos: [-0.52, -0.66, 0.48], col: 0xf4a261, sz: 0.14 }
    ];
    const bridgePts = [];
    nearby.forEach((st) => {
      const sp = makeGlowSprite(this.glowTex, st.col, st.sz, 0.95);
      sp.position.set(...st.pos);
      starsGrp.add(sp);
      bridgePts.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(...st.pos));
    });
    const bGeo = new THREE.BufferGeometry().setFromPoints(bridgePts);
    const bLine = new THREE.LineSegments(bGeo, new THREE.LineBasicMaterial({
      color: 0xe3b567, transparent: true, opacity: 0.26, depthWrite: false
    }));
    bLine.userData.baseOpacity = 0.26;
    starsGrp.add(bLine);
    starsGrp.add(makeCircleRing(1.0, 0xff9f68, 0.30));
    this._registerTier(14.25, starsGrp, { minD: -2.1, fadeInEnd: -0.6, fadeOutStart: 0.9, maxD: 2.0, spin: 0.012 });

    // 10. LOCAL BUBBLE & ORION MOLECULAR CLOUDS (10^15.65 km)
    const bubbleGrp = new THREE.Group();
    const bubGeo = new THREE.IcosahedronGeometry(0.68, 2);
    const bubMesh = new THREE.Mesh(bubGeo, new THREE.MeshBasicMaterial({
      color: 0x56cfe1, transparent: true, opacity: 0.10, wireframe: true, depthWrite: false
    }));
    bubMesh.userData.baseOpacity = 0.11;
    bubbleGrp.add(bubMesh);
    [
      [0.72, -0.14, 0.44, 0xe07a5f, 0.65], // Orion Nebula complex
      [-0.62, 0.22, -0.46, 0x64dfdf, 0.55], // Vela / Gum complex
      [0.24, 0.35, -0.78, 0xf2cc8f, 0.58],  // Taurus molecular cloud
      [-0.45, -0.28, 0.65, 0x81b29a, 0.52]  // Sco-Cen OB association
    ].forEach(([x, y, z, col, sz]) => {
      const neb = makeGlowSprite(this.glowTex, col, sz, 0.46);
      neb.position.set(x, y, z);
      bubbleGrp.add(neb);
    });
    this._registerTier(15.65, bubbleGrp, { minD: -2.1, fadeInEnd: -0.6, fadeOutStart: 0.9, maxD: 2.0, spin: 0.01 });

    // 11. ORION–CYGNUS SPIRAL ARM STREAM (10^16.95 km)
    const armGrp = new THREE.Group();
    const aCount = 5500;
    const aPos = new Float32Array(aCount * 3);
    const aCol = new Float32Array(aCount * 3);
    const c1 = new THREE.Color(0x6cb8ff), c2 = new THREE.Color(0xf6d089), c3 = new THREE.Color(0xe07a5f);
    const tc = new THREE.Color();
    for (let i = 0; i < aCount; i++) {
      const t = (Math.random() - 0.5) * 2.2;
      const curveZ = t * 0.92;
      const curveX = Math.sin(t * 1.4) * 0.38 + (Math.random() - 0.5) * 0.42;
      const curveY = (Math.random() - 0.5) * 0.12;
      aPos[i * 3] = curveX; aPos[i * 3 + 1] = curveY; aPos[i * 3 + 2] = curveZ;
      tc.copy(c1).lerp(Math.random() < 0.25 ? c3 : c2, Math.random());
      aCol[i * 3] = tc.r; aCol[i * 3 + 1] = tc.g; aCol[i * 3 + 2] = tc.b;
    }
    const aGeo = new THREE.BufferGeometry();
    aGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
    aGeo.setAttribute('color', new THREE.BufferAttribute(aCol, 3));
    const aPts = new THREE.Points(aGeo, new THREE.PointsMaterial({
      size: 0.024, vertexColors: true, transparent: true, opacity: 0.78,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    aPts.userData.baseOpacity = 0.78;
    armGrp.add(aPts);
    this._registerTier(16.95, armGrp, { minD: -2.0, fadeInEnd: -0.6, fadeOutStart: 0.85, maxD: 1.9, spin: 0.008 });

    // 12. MILKY WAY GALAXY (10^17.98 km — 100,000 ly)
    const mwGrp = new THREE.Group();
    const mwPts = buildSpiralGalaxy(4, 22000, 1.0, 0xfff0c8, 0x6ba8ff);
    mwGrp.add(mwPts);
    mwGrp.add(makeGlowSprite(this.warmGlowTex, 0xffe4a0, 0.52, 0.72));
    // Glowing cyan Solar System Beacon 26,670 ly out on the Orion Arm!
    const solPin = makeCircleRing(0.052, 0x56cfe1, 0.95, 32);
    solPin.position.set(0.52, 0.02, 0.0);
    mwGrp.add(solPin);
    const solGlow = makeGlowSprite(this.glowTex, 0x56cfe1, 0.14, 0.95);
    solGlow.position.set(0.52, 0.02, 0.0);
    mwGrp.add(solGlow);
    this._registerTier(17.98, mwGrp, { minD: -2.4, fadeInEnd: -0.75, fadeOutStart: 1.15, maxD: 2.3, spin: 0.035 });

    // 13. LOCAL GROUP OF GALAXIES (10^19.68 km — 5M ly)
    const lgGrp = new THREE.Group();
    const andro = buildSpiralGalaxy(2, 9500, 0.24, 0xfff0c8, 0x9ec5fe);
    andro.position.set(0.76, 0.14, -0.38);
    andro.rotation.set(0.75, 0.25, 0.35);
    lgGrp.add(andro);
    const triangulum = buildSpiralGalaxy(2, 3200, 0.11, 0xffe5a8, 0x7dd3fc);
    triangulum.position.set(0.88, -0.10, -0.14);
    triangulum.rotation.set(0.35, -0.4, 0.2);
    lgGrp.add(triangulum);
    // Magellanic Clouds orbiting Milky Way
    const lmc = makeGlowSprite(this.glowTex, 0xa8dadc, 0.12, 0.8);
    lmc.position.set(-0.14, -0.12, 0.16);
    lgGrp.add(lmc);
    lgGrp.add(makeCircleRing(1.0, 0xc7b8ea, 0.26));
    this._registerTier(19.68, lgGrp, { minD: -2.2, fadeInEnd: -0.6, fadeOutStart: 0.95, maxD: 2.1, spin: 0.015 });

    // 14. VIRGO SUPERCLUSTER (10^20.95 km — 100M ly)
    const virgoGrp = new THREE.Group();
    const vCount = 4200;
    const vPos = new Float32Array(vCount * 3);
    const vCol = new Float32Array(vCount * 3);
    const vc1 = new THREE.Color(0xffe09e), vc2 = new THREE.Color(0x7db7ff);
    for (let i = 0; i < vCount; i++) {
      const r = Math.pow(Math.random(), 1.4) * 1.05;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      vPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      vPos[i * 3 + 1] = r * Math.cos(ph) * 0.55;
      vPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      tc.copy(vc1).lerp(vc2, r);
      vCol[i * 3] = tc.r; vCol[i * 3 + 1] = tc.g; vCol[i * 3 + 2] = tc.b;
    }
    const vGeo = new THREE.BufferGeometry();
    vGeo.setAttribute('position', new THREE.BufferAttribute(vPos, 3));
    vGeo.setAttribute('color', new THREE.BufferAttribute(vCol, 3));
    const vPts = new THREE.Points(vGeo, new THREE.PointsMaterial({
      size: 0.026, vertexColors: true, transparent: true, opacity: 0.80,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    vPts.userData.baseOpacity = 0.80;
    virgoGrp.add(vPts);
    this._registerTier(20.95, virgoGrp, { minD: -2.1, fadeInEnd: -0.6, fadeOutStart: 0.95, maxD: 2.0, spin: 0.012 });

    // 15. LANIAKEA SUPERCLUSTER FLOW RIVERS (10^21.72 km — 520M ly)
    const laniGrp = new THREE.Group();
    const lStreamLines = [];
    for (let s = 0; s < 26; s++) {
      const a0 = (s / 26) * Math.PI * 2;
      const elev = (Math.random() - 0.5) * 0.9;
      const pts = [];
      for (let k = 0; k <= 16; k++) {
        const u = k / 16;
        const rad = (1.05 - u * 0.92);
        const swirl = a0 + u * 0.85 * (s % 2 ? 1 : -1);
        pts.push(new THREE.Vector3(
          Math.cos(swirl) * rad + 0.18 * u,
          Math.sin(u * Math.PI) * elev * 0.45,
          Math.sin(swirl) * rad - 0.12 * u
        ));
      }
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: s % 3 === 0 ? 0xf6bd60 : 0x64b5f6, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      line.userData.baseOpacity = 0.48;
      laniGrp.add(line);
      lStreamLines.push(line);
    }
    const gaCore = makeGlowSprite(this.warmGlowTex, 0xffd166, 0.42, 0.88);
    gaCore.position.set(0.18, 0, -0.12);
    laniGrp.add(gaCore);
    this._registerTier(21.72, laniGrp, { minD: -2.0, fadeInEnd: -0.6, fadeOutStart: 1.05, maxD: 2.1, spin: 0.014 });

    // 16. OBSERVABLE UNIVERSE & COSMIC WEB + CMB HORIZON (10^23.944 km — 93B ly)
    const webGrp = new THREE.Group();
    const web = buildCosmicWeb(1.12, 36, 17000);
    web.traverse((c) => {
      if (c.material) c.userData.baseOpacity = c.material.opacity;
    });
    webGrp.add(web);
    // Faint spherical CMB horizon shell
    const cmbSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.16, 36, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.08, wireframe: true, depthWrite: false })
    );
    cmbSphere.userData.baseOpacity = 0.09;
    webGrp.add(cmbSphere);
    this._registerTier(23.944, webGrp, { minD: -2.2, fadeInEnd: -0.8, fadeOutStart: 2.0, maxD: 3.0, spin: 0.016 });
  }

  _buildPinTags() {
    this.labelsEl.innerHTML = '';
    const pins = [
      { label: 'Earth (12,756 km)',           exp: 4.106,  off: new THREE.Vector3(0, 0.56, 0) },
      { label: 'Moon Orbit (384,400 km)',     exp: 5.886,  off: new THREE.Vector3(1.0, 0.14, 0) },
      { label: 'The Sun (1.39M km)',          exp: 6.144,  off: new THREE.Vector3(-0.75, 0.72, 0) },
      { label: 'Inner Planets (2 AU)',        exp: 8.48,   off: new THREE.Vector3(0.85, 0.16, 0) },
      { label: 'Neptune Orbit (60 AU)',       exp: 9.954,  off: new THREE.Vector3(0.95, 0.18, 0) },
      { label: 'Voyager 1 (165 AU)',          exp: 10.69,  off: new THREE.Vector3(0.84, 0.34, -0.48) },
      { label: 'Solar Heliosphere',           exp: 11.60,  off: new THREE.Vector3(-0.9, 0.25, 0) },
      { label: 'Oort Cloud (1.2 ly)',         exp: 13.05,  off: new THREE.Vector3(0.85, 0.35, 0) },
      { label: 'Alpha / Proxima Cen (4.2 ly)',exp: 14.25,  off: new THREE.Vector3(0.34, -0.04, 0.22) },
      { label: 'Sirius (8.6 ly)',             exp: 14.25,  off: new THREE.Vector3(-0.66, -0.10, -0.34) },
      { label: 'Orion Molecular Cloud',       exp: 15.65,  off: new THREE.Vector3(0.72, -0.02, 0.44) },
      { label: 'Orion–Cygnus Spiral Arm',     exp: 16.95,  off: new THREE.Vector3(0.35, 0.22, 0.55) },
      { label: 'You Are Here (Orion Arm)',    exp: 17.98,  off: new THREE.Vector3(0.52, 0.12, 0.0) },
      { label: 'Milky Way (100,000 ly)',      exp: 17.98,  off: new THREE.Vector3(-0.72, 0.26, 0) },
      { label: 'Andromeda M31 (2.54M ly)',    exp: 19.68,  off: new THREE.Vector3(0.76, 0.26, -0.38) },
      { label: 'Virgo Supercluster',          exp: 20.95,  off: new THREE.Vector3(0.0, 0.55, 0) },
      { label: 'Great Attractor · Laniakea',  exp: 21.72,  off: new THREE.Vector3(0.18, 0.25, -0.12) },
      { label: 'Observable Universe (93B ly)',exp: 23.944, off: new THREE.Vector3(0, 0.92, 0) }
    ];

    this.pinTags = pins.map((p) => {
      const el = document.createElement('div');
      el.className = 'float-tag cosmic-pin';
      el.textContent = p.label;
      this.labelsEl.appendChild(el);
      return { ...p, el };
    });
  }

  // Magnetic auto-voyage speed: slows naturally at landmarks, glides across gulfs!
  computeAutoStep(currentExp, dt) {
    let minDist = Infinity;
    for (const lm of COSMIC_LANDMARKS) {
      const d = Math.abs(lm.exp - currentExp);
      if (d < minDist) minDist = d;
    }
    // Slow to 0.22 exp/s right at a landmark, glide at 0.78 exp/s between landmarks
    const speed = 0.22 + 0.56 * smoothstep(0.05, 0.52, minDist);
    return dt * speed;
  }

  getNearestLandmark(exp) {
    let best = COSMIC_LANDMARKS[0], bestD = Infinity;
    for (const lm of COSMIC_LANDMARKS) {
      const d = Math.abs(lm.exp - exp);
      if (d < bestD) { bestD = d; best = lm; }
    }
    return best;
  }

  update(state, camera, dt, now, portraitPad, uiHidden) {
    const prevExp = state.cosmicExp;
    if (state.cosmicAuto) {
      state.targetCosmicExp = Math.min(23.96, state.targetCosmicExp + this.computeAutoStep(state.targetCosmicExp, dt));
      if (state.targetCosmicExp >= 23.95) state.cosmicAuto = false;
    }
    state.cosmicExp += (state.targetCosmicExp - state.cosmicExp) * Math.min(1, dt * 6.5);
    const zoomVel = Math.abs(state.cosmicExp - prevExp) / Math.max(0.001, dt);

    const nearest = this.getNearestLandmark(state.cosmicExp);

    // Subtle choreographed camera elevation & gentle orbital drift during Auto Voyage
    if (state.cosmicAuto) {
      state.cosmicYaw += dt * 0.14;
      state.cosmicPitch += (nearest.pitch - state.cosmicPitch) * Math.min(1, dt * 1.4);
    }

    // Update all 16 nested tiers with continuous logarithmic scaling + smooth cross-fade
    for (const tier of this.tiers) {
      const diff = tier.exp - state.cosmicExp;
      const alpha = tierAlpha(diff, tier.minD, tier.fadeInEnd, tier.fadeOutStart, tier.maxD);
      setGroupOpacity(tier.obj, alpha);
      if (tier.obj.visible) {
        const sc = Math.pow(10, diff) * 16.5;
        tier.obj.scale.setScalar(Math.max(0.0005, Math.min(4500, sc)));
        if (tier.spin) tier.obj.rotation.y += tier.spin * dt;
        if (tier.onUpdate) tier.onUpdate(now, dt);
      }
    }

    // Subtle passing depth streaks react to zoom speed
    this.streaks.rotation.y += dt * (0.04 + zoomVel * 0.25);
    const streakCycle = ((state.cosmicExp * 0.9) % 1 + 1) % 1;
    this.streaks.scale.setScalar(1.35 - streakCycle * 0.55);
    this.streakMat.opacity = Math.min(0.48, 0.10 + zoomVel * 0.22);

    // Camera orbit around cosmic origin
    const cd = 40 * Math.min(1.5, portraitPad);
    camera.position.set(
      Math.cos(state.cosmicPitch) * Math.sin(state.cosmicYaw) * cd,
      Math.sin(state.cosmicPitch) * cd,
      Math.cos(state.cosmicPitch) * Math.cos(state.cosmicYaw) * cd
    );
    camera.lookAt(0, 0, 0);

    // Project 3D pin labels smoothly
    for (const pt of this.pinTags) {
      const df = pt.exp - state.cosmicExp;
      const a = tierAlpha(df, -1.25, -0.45, 0.55, 1.15);
      if (!uiHidden && a > 0.08) {
        const sc = Math.pow(10, df) * 16.5;
        const wp = pt.off.clone().multiplyScalar(sc);
        const pr = wp.project(camera);
        if (pr.z < 1 && pr.x > -0.92 && pr.x < 0.92 && pr.y > -0.78 && pr.y < 0.82) {
          pt.el.style.left = ((pr.x * 0.5 + 0.5) * window.innerWidth) + 'px';
          pt.el.style.top = ((-pr.y * 0.5 + 0.5) * window.innerHeight) + 'px';
          pt.el.style.opacity = String(a.toFixed(2));
          continue;
        }
      }
      pt.el.style.opacity = '0';
    }

    return {
      nearest,
      scaleInfo: describeCosmicScale(state.cosmicExp),
      zoomVel
    };
  }
}
