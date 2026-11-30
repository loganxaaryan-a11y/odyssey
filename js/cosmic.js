// ============================================================================
// ODYSSEY v3 — 20-TIER MICRO-TO-MACRO POWERS-OF-10 COSMIC VOYAGE
//              From ants on a mossy patch of Earth (30 cm) -> Backyard
//              Stargazer -> City -> Clouds -> Spinning 2K Earth -> 2K Moon ->
//              Real 2K Mercury, Venus, Mars, Jupiter & Ringed Saturn ->
//              Milky Way -> Laniakea -> 93B-ly Observable Universe!
// ============================================================================
import * as THREE from 'three';
import { COSMIC_LANDMARKS, describeCosmicScale } from './data.js';
import { buildSpiralGalaxy, buildCosmicWeb, createSoftGlowTexture } from './shaders.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function tierAlpha(diff, minD = -2.3, fadeInEnd = -0.7, fadeOutStart = 0.75, maxD = 1.9) {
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
  constructor(scene, textures, earthMat, sunMat, labelsContainer) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    this.textures = textures;
    this.labelsEl = labelsContainer;
    this.glowTex = createSoftGlowTexture('rgba(255,255,255,1)', 'rgba(170,210,255,0.42)', 'rgba(0,0,0,0)');
    this.warmGlowTex = createSoftGlowTexture('rgba(255,250,225,1)', 'rgba(255,175,80,0.48)', 'rgba(0,0,0,0)');

    // Soft local lighting for micro-scale ground, stargazer & textured planets
    this.group.add(new THREE.AmbientLight(0xdbeafe, 0.72));
    const keyLight = new THREE.DirectionalLight(0xfff4df, 1.55);
    keyLight.position.set(60, 85, 50);
    this.group.add(keyLight);

    this.tiers = [];
    this.pinTags = [];

    this._buildDepthStreaks();
    this._buildAllTiers(earthMat, sunMat);
    this._buildPinTags();
  }

  _buildDepthStreaks() {
    const N = 360;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const r = 10 + Math.random() * 54;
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
      size: 0.52,
      transparent: true,
      opacity: 0.20,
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
      minD: opts.minD ?? -2.3,
      fadeInEnd: opts.fadeInEnd ?? -0.7,
      fadeOutStart: opts.fadeOutStart ?? 0.75,
      maxD: opts.maxD ?? 1.9,
      spin: opts.spin ?? 0,
      onUpdate: opts.onUpdate ?? null
    });
  }

  _buildAllTiers(earthMat, sunMat) {
    // ------------------------------------------------------------------------
    // TIER 1: LIVING GROUND (30 cm · 10^-3.50 km) — Moss, Grass & Walking Ants!
    // ------------------------------------------------------------------------
    const groundGrp = new THREE.Group();
    const soilMat = new THREE.MeshStandardMaterial({
      color: 0x26321b, roughness: 0.95, transparent: true, opacity: 1.0
    });
    const soilDisk = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.08, 48), soilMat);
    soilDisk.position.y = -0.04;
    soilDisk.userData.baseOpacity = 1.0;
    groundGrp.add(soilDisk);
    groundGrp.add(makeCircleRing(1.05, 0x84cc16, 0.42));

    // Pebbles & sunlit moss tufts
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + i * 0.3;
      const r = 0.18 + (i % 5) * 0.16;
      const peb = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.05 + (i % 3) * 0.025, 0),
        new THREE.MeshStandardMaterial({ color: i % 2 ? 0x5c574f : 0x3f6212, roughness: 0.9, transparent: true, opacity: 1.0 })
      );
      peb.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      peb.scale.set(1.2, 0.55, 1.0);
      peb.userData.baseOpacity = 1.0;
      groundGrp.add(peb);
    }

    // Swaying grass blades around the living patch
    const blades = [];
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.75, transparent: true, opacity: 0.95 });
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.25 + Math.random() * 0.72;
      const h = 0.20 + Math.random() * 0.28;
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.018, h, 4), bladeMat);
      blade.position.set(Math.cos(a) * r, h * 0.48, Math.sin(a) * r);
      blade.rotation.z = (Math.random() - 0.5) * 0.35;
      blade.userData.baseOpacity = 0.95;
      blade.userData.phase = Math.random() * 6.28;
      groundGrp.add(blade);
      blades.push(blade);
    }

    // 6 Animated 3D Walking Ants (head + thorax + abdomen) tracing organic paths!
    const ants = [];
    const antMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.15, transparent: true, opacity: 1.0 });
    for (let i = 0; i < 6; i++) {
      const ant = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), antMat); s1.position.z = 0.032; s1.userData.baseOpacity = 1.0;
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), antMat); s2.userData.baseOpacity = 1.0;
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), antMat); s3.position.z = -0.038; s3.scale.set(0.85, 0.85, 1.3); s3.userData.baseOpacity = 1.0;
      ant.add(s1, s2, s3);
      groundGrp.add(ant);
      ants.push({ grp: ant, r: 0.18 + i * 0.11, spd: 0.42 + (i % 3) * 0.16, off: i * 1.15, dir: i % 2 ? 1 : -1 });
    }

    this._registerTier(-3.50, groundGrp, {
      minD: -2.2, fadeInEnd: -0.6, fadeOutStart: 0.9, maxD: 2.0,
      onUpdate: (now) => {
        const t = now * 0.001;
        blades.forEach((b) => { b.rotation.x = Math.sin(t * 1.6 + b.userData.phase) * 0.12; });
        ants.forEach((a) => {
          const ang = a.off + t * a.spd * a.dir;
          const x = Math.cos(ang) * a.r + Math.sin(ang * 2.3) * 0.05;
          const z = Math.sin(ang) * a.r;
          a.grp.position.set(x, 0.025, z);
          a.grp.rotation.y = -ang * a.dir + (a.dir > 0 ? 0 : Math.PI);
        });
      }
    });

    // ------------------------------------------------------------------------
    // TIER 2: BACKYARD OBSERVATORY & TRIPOD TELESCOPE (15 m · 10^-1.82 km)
    // ------------------------------------------------------------------------
    const gazerGrp = new THREE.Group();
    const hill = new THREE.Mesh(
      new THREE.CylinderGeometry(1.0, 1.15, 0.10, 48),
      new THREE.MeshStandardMaterial({ color: 0x18251c, roughness: 0.94, transparent: true, opacity: 1.0 })
    );
    hill.position.y = -0.05;
    hill.userData.baseOpacity = 1.0;
    gazerGrp.add(hill);
    gazerGrp.add(makeCircleRing(1.0, 0xe3b567, 0.42));

    // Sleek Backyard Observatory Dome with open viewing slit
    const domeBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.20, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: 0xd8d5cc, roughness: 0.55, transparent: true, opacity: 1.0 })
    );
    domeBase.position.set(-0.22, 0.07, -0.10); domeBase.userData.baseOpacity = 1.0;
    const domeTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.42, metalness: 0.12, transparent: true, opacity: 1.0 })
    );
    domeTop.position.set(-0.22, 0.14, -0.10); domeTop.userData.baseOpacity = 1.0;
    const slitMat = new THREE.MeshBasicMaterial({ color: 0x091324, transparent: true, opacity: 1.0 });
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.19), slitMat);
    slit.position.set(-0.22, 0.21, -0.03); slit.userData.baseOpacity = 1.0;
    gazerGrp.add(domeBase, domeTop, slit);

    // Sculpted 3-legged Brass Tripod + Refracting Telescope pointed skyward
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xe3b567, metalness: 0.65, roughness: 0.28, transparent: true, opacity: 1.0 });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.16, 8), brassMat);
      leg.position.set(0.16 + Math.cos(a) * 0.04, 0.07, 0.08 + Math.sin(a) * 0.04);
      leg.rotation.z = Math.cos(a) * 0.32;
      leg.rotation.x = -Math.sin(a) * 0.32;
      leg.userData.baseOpacity = 1.0;
      gazerGrp.add(leg);
    }
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.020, 0.22, 16), brassMat);
    tube.position.set(0.18, 0.19, 0.08);
    tube.rotation.z = -0.62;
    tube.userData.baseOpacity = 1.0;
    gazerGrp.add(tube);

    const lantern = makeGlowSprite(this.warmGlowTex, 0xffcf70, 0.32, 0.65);
    lantern.position.set(0.0, 0.08, 0.18);
    gazerGrp.add(lantern);

    // Moonlit pine tree silhouettes ringing the hilltop clearing
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x1e3a27, roughness: 0.9, transparent: true, opacity: 0.96 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = 0.64 + (i % 3) * 0.13;
      const h = 0.22 + (i % 4) * 0.07;
      const tree = new THREE.Mesh(new THREE.ConeGeometry(0.085, h, 7), pineMat);
      tree.position.set(Math.cos(a) * r, h * 0.5, Math.sin(a) * r);
      tree.userData.baseOpacity = 0.96;
      gazerGrp.add(tree);
    }
    this._registerTier(-1.82, gazerGrp, { minD: -2.1, fadeInEnd: -0.6, fadeOutStart: 0.85, maxD: 1.9, spin: 0.02 });

    // ------------------------------------------------------------------------
    // TIER 3: CITY & COASTLINE LIGHTS (15 km · 10^1.18 km)
    // ------------------------------------------------------------------------
    const cityGrp = new THREE.Group();
    const cCount = 2400;
    const cPos = new Float32Array(cCount * 3);
    const cCol = new Float32Array(cCount * 3);
    const colGold = new THREE.Color(0xffc966), colWarm = new THREE.Color(0xfff1d0), colSea = new THREE.Color(0x1d4ed8);
    const tmpC = new THREE.Color();
    for (let i = 0; i < cCount; i++) {
      // Structured street-grid feel + curved dark coastline bay!
      const gx = (Math.random() - 0.5) * 1.9;
      const gz = (Math.random() - 0.5) * 1.9;
      const r = Math.hypot(gx, gz);
      const snapX = Math.round(gx * 12) / 12 + (Math.random() - 0.5) * 0.025;
      const snapZ = Math.round(gz * 12) / 12 + (Math.random() - 0.5) * 0.025;
      const inBay = snapX > 0.28 + Math.sin(snapZ * 3.0) * 0.22;
      cPos[i * 3] = snapX;
      cPos[i * 3 + 1] = 0;
      cPos[i * 3 + 2] = snapZ;
      if (inBay || r > 0.98) {
        tmpC.copy(colSea).multiplyScalar(0.28);
      } else {
        tmpC.copy(colGold).lerp(colWarm, Math.random() * 0.65).multiplyScalar(Math.max(0.25, 1.0 - r * 0.7));
      }
      cCol[i * 3] = tmpC.r; cCol[i * 3 + 1] = tmpC.g; cCol[i * 3 + 2] = tmpC.b;
    }
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
    cGeo.setAttribute('color', new THREE.BufferAttribute(cCol, 3));
    const cPts = new THREE.Points(cGeo, new THREE.PointsMaterial({
      size: 0.036, map: this.glowTex, vertexColors: true, transparent: true, opacity: 0.90,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    cPts.userData.baseOpacity = 0.90;
    cityGrp.add(cPts);
    cityGrp.add(makeCircleRing(1.0, 0xf6bd60, 0.32));
    this._registerTier(1.18, cityGrp, { minD: -2.2, fadeInEnd: -0.65, fadeOutStart: 0.85, maxD: 1.9, spin: 0.015 });

    // ------------------------------------------------------------------------
    // TIER 4: STRATOSPHERE & CLOUD DECK (400 km · 10^2.60 km)
    // ------------------------------------------------------------------------
    const cloudGrp = new THREE.Group();
    const cloudDisk = new THREE.Mesh(
      new THREE.CircleGeometry(1.02, 48),
      new THREE.MeshBasicMaterial({
        map: this.textures.get('earth_clouds', false),
        color: 0xbde0fe,
        transparent: true,
        opacity: 0.52,
        depthWrite: false
      })
    );
    cloudDisk.rotation.x = -Math.PI / 2;
    cloudDisk.userData.baseOpacity = 0.52;
    cloudGrp.add(cloudDisk);
    cloudGrp.add(makeCircleRing(1.02, 0x60b6ff, 0.62));
    this._registerTier(2.60, cloudGrp, { minD: -2.0, fadeInEnd: -0.6, fadeOutStart: 0.85, maxD: 1.8, spin: 0.03 });

    // ------------------------------------------------------------------------
    // TIER 5: ROTATING PLANET EARTH (12,756 km · 10^4.106 km)
    // ------------------------------------------------------------------------
    const earthGrp = new THREE.Group();
    const earthSphere = new THREE.Mesh(new THREE.SphereGeometry(0.5, 56, 42), earthMat);
    earthSphere.rotation.y = -2.15;
    earthGrp.add(earthSphere);
    earthGrp.add(makeCircleRing(0.56, 0x60b6ff, 0.42));
    this._registerTier(4.106, earthGrp, {
      minD: -2.2, fadeInEnd: -0.75, fadeOutStart: 1.4, maxD: 2.6,
      spin: 0.18
    });

    // ------------------------------------------------------------------------
    // TIER 6: EARTH & REAL 2K TEXTURED MOON ORBITING (768,800 km · 10^5.886)
    // ------------------------------------------------------------------------
    const moonGrp = new THREE.Group();
    moonGrp.add(makeCircleRing(1.0, 0x9fd6ff, 0.72));
    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 32, 24),
      new THREE.MeshStandardMaterial({
        map: this.textures.get('moon', true),
        roughness: 0.9,
        transparent: true,
        opacity: 1.0
      })
    );
    moonMesh.userData.baseOpacity = 1.0;
    moonGrp.add(moonMesh);
    moonMesh.add(makeGlowSprite(this.glowTex, 0xdbeafe, 0.30, 0.45));
    this._registerTier(5.886, moonGrp, {
      minD: -2.2, fadeInEnd: -0.6, fadeOutStart: 0.9, maxD: 2.1,
      onUpdate: (now, dt) => {
        const a = now * 0.00055;
        moonMesh.position.set(Math.cos(a), 0, Math.sin(a));
        moonMesh.rotation.y += dt * 0.22;
      }
    });

    // ------------------------------------------------------------------------
    // TIER 7: THE SUN SWALLOWING THE MOON ORBIT (1.39M km · 10^6.144)
    // ------------------------------------------------------------------------
    const sunGrp = new THREE.Group();
    const sunShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 40, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffb703, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending
      })
    );
    sunShell.userData.baseOpacity = 0.22;
    sunGrp.add(sunShell);
    sunGrp.add(makeCircleRing(0.92, 0xffd166, 0.78));
    sunGrp.add(makeGlowSprite(this.warmGlowTex, 0xffc857, 2.55, 0.56));
    this._registerTier(6.144, sunGrp, { minD: -1.9, fadeInEnd: -0.35, fadeOutStart: 0.65, maxD: 1.7, spin: 0.08 });

    // ------------------------------------------------------------------------
    // TIER 8: INNER PLANETS — REAL 2K MERCURY, VENUS, EARTH & MARS SWEEPING IN!
    // ------------------------------------------------------------------------
    const innerGrp = new THREE.Group();
    const innerSun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 32, 24), sunMat);
    innerGrp.add(innerSun);
    innerGrp.add(makeGlowSprite(this.warmGlowTex, 0xffe082, 0.55, 0.85));

    const innerSpecs = [
      { id: 'mercury', r: 0.28, sz: 0.036, col: 0xb0a99f, spd: 1.55 },
      { id: 'venus',   r: 0.48, sz: 0.052, col: 0xe8c78b, spd: 1.05 },
      { id: 'earth',   r: 0.68, sz: 0.056, col: 0x56b4ff, spd: 0.72 },
      { id: 'mars',    r: 1.00, sz: 0.044, col: 0xe07a5f, spd: 0.45 }
    ];
    const innerOrbs = innerSpecs.map((sp) => {
      innerGrp.add(makeCircleRing(sp.r, sp.col, sp.id === 'earth' ? 0.88 : 0.48));
      const texName = sp.id === 'earth' ? 'earth_day' : sp.id;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(sp.sz, 24, 18),
        new THREE.MeshStandardMaterial({ map: this.textures.get(texName, true), roughness: 0.7, transparent: true, opacity: 1.0 })
      );
      orb.userData.baseOpacity = 1.0;
      innerGrp.add(orb);
      return { orb, ...sp };
    });
    this._registerTier(8.48, innerGrp, {
      minD: -2.2, fadeInEnd: -0.65, fadeOutStart: 0.9, maxD: 2.1,
      onUpdate: (now, dt) => {
        innerOrbs.forEach((d, i) => {
          const a = i * 1.45 + now * 0.00038 * d.spd;
          d.orb.position.set(Math.cos(a) * d.r, 0, Math.sin(a) * d.r);
          d.orb.rotation.y += dt * 0.45;
        });
      }
    });

    // ------------------------------------------------------------------------
    // TIER 9: OUTER GIANT PLANETS — REAL 2K JUPITER, RINGED SATURN, URANUS, NEPTUNE
    // ------------------------------------------------------------------------
    const outerGrp = new THREE.Group();
    const outerSpecs = [
      { id: 'jupiter', r: 0.20, sz: 0.072, col: 0xd4a373, spd: 0.44 },
      { id: 'saturn',  r: 0.38, sz: 0.062, col: 0xe9d8a6, spd: 0.30, rings: true },
      { id: 'uranus',  r: 0.68, sz: 0.046, col: 0x90e0ef, spd: 0.18 },
      { id: 'neptune', r: 1.00, sz: 0.045, col: 0x4895ef, spd: 0.12 }
    ];
    const outerOrbs = outerSpecs.map((sp) => {
      outerGrp.add(makeCircleRing(sp.r, sp.col, 0.52));
      const holder = new THREE.Group();
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(sp.sz, 24, 18),
        new THREE.MeshStandardMaterial({ map: this.textures.get(sp.id, true), roughness: 0.72, transparent: true, opacity: 1.0 })
      );
      orb.userData.baseOpacity = 1.0;
      holder.add(orb);
      if (sp.rings) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(sp.sz * 1.35, sp.sz * 2.35, 48),
          new THREE.MeshBasicMaterial({ map: this.textures.get('saturn_ring', true), side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })
        );
        ring.rotation.x = Math.PI / 2 - 0.4;
        ring.userData.baseOpacity = 0.9;
        holder.add(ring);
      }
      outerGrp.add(holder);
      return { holder, orb, ...sp };
    });
    this._registerTier(9.954, outerGrp, {
      minD: -2.2, fadeInEnd: -0.65, fadeOutStart: 0.9, maxD: 2.0,
      onUpdate: (now, dt) => {
        outerOrbs.forEach((d, i) => {
          const a = i * 2.05 + now * 0.00024 * d.spd;
          d.holder.position.set(Math.cos(a) * d.r, 0, Math.sin(a) * d.r);
          d.orb.rotation.y += dt * 0.35;
        });
      }
    });

    // ------------------------------------------------------------------------
    // TIERS 10–20: KUIPER & VOYAGER -> HELIOSPHERE -> OORT -> STARS -> MILKY WAY -> COSMIC WEB
    // ------------------------------------------------------------------------
    // 10. Kuiper Belt & Voyager 1 (10^10.69)
    const kuiperGrp = new THREE.Group();
    const kPos = new Float32Array(1800 * 3);
    for (let i = 0; i < 1800; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.24 + Math.random() * 0.34;
      kPos[i * 3] = Math.cos(a) * r; kPos[i * 3 + 1] = (Math.random() - 0.5) * 0.07; kPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const kGeo = new THREE.BufferGeometry(); kGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
    const kPts = new THREE.Points(kGeo, new THREE.PointsMaterial({ color: 0x93c5fd, map: this.glowTex, size: 0.032, transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false }));
    kPts.userData.baseOpacity = 0.58;
    kuiperGrp.add(kPts);
    kuiperGrp.add(makeCircleRing(1.0, 0x8ecae6, 0.45));
    const vLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.84, 0.26, -0.48)]), new THREE.LineBasicMaterial({ color: 0xe3b567, transparent: true, opacity: 0.85 }));
    vLine.userData.baseOpacity = 0.85;
    kuiperGrp.add(vLine);
    const vBeacon = makeGlowSprite(this.warmGlowTex, 0xffd166, 0.24, 1.0);
    vBeacon.position.set(0.84, 0.26, -0.48);
    kuiperGrp.add(vBeacon);
    this._registerTier(10.69, kuiperGrp, { minD: -2.0, fadeInEnd: -0.6, fadeOutStart: 0.85, maxD: 1.9, spin: 0.025 });

    // 11. Heliosphere Bubble (10^11.60)
    const helioGrp = new THREE.Group();
    const helioGeo = new THREE.SphereGeometry(0.95, 32, 24); helioGeo.scale(1.38, 0.85, 0.92);
    const helioMesh = new THREE.Mesh(helioGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.12, wireframe: true, depthWrite: false }));
    helioMesh.userData.baseOpacity = 0.12;
    helioGrp.add(helioMesh);
    helioGrp.add(makeCircleRing(0.95, 0x64dfdf, 0.42));
    this._registerTier(11.60, helioGrp, { minD: -2.0, fadeInEnd: -0.6, fadeOutStart: 0.85, maxD: 1.9, spin: 0.015 });

    // 12. 3D Spherical Oort Cloud (10^13.05)
    const oortGrp = new THREE.Group();
    const oPos = new Float32Array(3200 * 3);
    for (let i = 0; i < 3200; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      const r = 0.48 + Math.pow(Math.random(), 0.7) * 0.55;
      oPos[i * 3] = r * Math.sin(ph) * Math.cos(th); oPos[i * 3 + 1] = r * Math.cos(ph); oPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const oGeo = new THREE.BufferGeometry(); oGeo.setAttribute('position', new THREE.BufferAttribute(oPos, 3));
    const oPts = new THREE.Points(oGeo, new THREE.PointsMaterial({ color: 0xbae6fd, map: this.glowTex, size: 0.032, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false }));
    oPts.userData.baseOpacity = 0.65;
    oortGrp.add(oPts);
    oortGrp.add(makeCircleRing(1.0, 0xa8dadc, 0.34));
    this._registerTier(13.05, oortGrp, { minD: -2.0, fadeInEnd: -0.6, fadeOutStart: 0.9, maxD: 2.0, spin: 0.015 });

    // 13. Local Stellar Neighborhood (10^14.25)
    const starsGrp = new THREE.Group();
    const nearby = [
      { pos: [0.34, -0.14, 0.22], col: 0xff7b54, sz: 0.17 },
      { pos: [-0.46, 0.18, 0.26], col: 0xff6b6b, sz: 0.13 },
      { pos: [-0.66, -0.22, -0.34], col: 0x93c5fd, sz: 0.24 },
      { pos: [0.76, 0.34, -0.28], col: 0xffd166, sz: 0.16 },
      { pos: [-0.28, 0.56, -0.58], col: 0xffe5a8, sz: 0.16 },
      { pos: [0.22, -0.44, -0.78], col: 0xfff1d0, sz: 0.18 },
      { pos: [0.88, -0.25, 0.45], col: 0x90e0ef, sz: 0.22 },
      { pos: [-0.85, 0.48, 0.42], col: 0xbde0fe, sz: 0.24 }
    ];
    const bridgePts = [];
    nearby.forEach((st) => {
      const sp = makeGlowSprite(this.glowTex, st.col, st.sz, 0.95);
      sp.position.set(...st.pos);
      starsGrp.add(sp);
      bridgePts.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(...st.pos));
    });
    const bLine = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(bridgePts), new THREE.LineBasicMaterial({ color: 0xe3b567, transparent: true, opacity: 0.26, depthWrite: false }));
    bLine.userData.baseOpacity = 0.26;
    starsGrp.add(bLine);
    starsGrp.add(makeCircleRing(1.0, 0xff9f68, 0.30));
    this._registerTier(14.25, starsGrp, { minD: -2.1, fadeInEnd: -0.6, fadeOutStart: 0.9, maxD: 2.0, spin: 0.012 });

    // 14. Local Bubble & Orion Clouds (10^15.65)
    const bubbleGrp = new THREE.Group();
    const bubMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 2), new THREE.MeshBasicMaterial({ color: 0x56cfe1, transparent: true, opacity: 0.11, wireframe: true, depthWrite: false }));
    bubMesh.userData.baseOpacity = 0.11;
    bubbleGrp.add(bubMesh);
    [[0.72, -0.14, 0.44, 0xe07a5f, 0.65], [-0.62, 0.22, -0.46, 0x64dfdf, 0.55], [0.24, 0.35, -0.78, 0xf2cc8f, 0.58], [-0.45, -0.28, 0.65, 0x81b29a, 0.52]].forEach(([x, y, z, col, sz]) => {
      const neb = makeGlowSprite(this.glowTex, col, sz, 0.46); neb.position.set(x, y, z); bubbleGrp.add(neb);
    });
    this._registerTier(15.65, bubbleGrp, { minD: -2.1, fadeInEnd: -0.6, fadeOutStart: 0.9, maxD: 2.0, spin: 0.01 });

    // 15. Orion–Cygnus Spiral Arm (10^16.95)
    const armGrp = new THREE.Group();
    const aPos = new Float32Array(5000 * 3), aCol = new Float32Array(5000 * 3);
    const c1 = new THREE.Color(0x6cb8ff), c2 = new THREE.Color(0xf6d089), c3 = new THREE.Color(0xe07a5f), tc = new THREE.Color();
    for (let i = 0; i < 5000; i++) {
      const t = (Math.random() - 0.5) * 2.2;
      aPos[i * 3] = Math.sin(t * 1.4) * 0.38 + (Math.random() - 0.5) * 0.42;
      aPos[i * 3 + 1] = (Math.random() - 0.5) * 0.12;
      aPos[i * 3 + 2] = t * 0.92;
      tc.copy(c1).lerp(Math.random() < 0.25 ? c3 : c2, Math.random());
      aCol[i * 3] = tc.r; aCol[i * 3 + 1] = tc.g; aCol[i * 3 + 2] = tc.b;
    }
    const aGeo = new THREE.BufferGeometry();
    aGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
    aGeo.setAttribute('color', new THREE.BufferAttribute(aCol, 3));
    const aPts = new THREE.Points(aGeo, new THREE.PointsMaterial({ size: 0.032, map: this.glowTex, vertexColors: true, transparent: true, opacity: 0.80, blending: THREE.AdditiveBlending, depthWrite: false }));
    aPts.userData.baseOpacity = 0.80;
    armGrp.add(aPts);
    this._registerTier(16.95, armGrp, { minD: -2.0, fadeInEnd: -0.6, fadeOutStart: 0.85, maxD: 1.9, spin: 0.008 });

    // 16. Milky Way Galaxy (10^17.98)
    const mwGrp = new THREE.Group();
    mwGrp.add(buildSpiralGalaxy(4, 22000, 1.0, 0xfff0c8, 0x6ba8ff));
    mwGrp.add(makeGlowSprite(this.warmGlowTex, 0xffe4a0, 0.52, 0.72));
    const solPin = makeCircleRing(0.052, 0x56cfe1, 0.95, 32); solPin.position.set(0.52, 0.02, 0.0); mwGrp.add(solPin);
    const solGlow = makeGlowSprite(this.glowTex, 0x56cfe1, 0.14, 0.95); solGlow.position.set(0.52, 0.02, 0.0); mwGrp.add(solGlow);
    this._registerTier(17.98, mwGrp, { minD: -2.4, fadeInEnd: -0.75, fadeOutStart: 1.15, maxD: 2.3, spin: 0.035 });

    // 17. Local Group (10^19.68)
    const lgGrp = new THREE.Group();
    const andro = buildSpiralGalaxy(2, 9500, 0.24, 0xfff0c8, 0x9ec5fe);
    andro.position.set(0.76, 0.14, -0.38); andro.rotation.set(0.75, 0.25, 0.35); lgGrp.add(andro);
    const tri = buildSpiralGalaxy(2, 3200, 0.11, 0xffe5a8, 0x7dd3fc);
    tri.position.set(0.88, -0.10, -0.14); tri.rotation.set(0.35, -0.4, 0.2); lgGrp.add(tri);
    const lmc = makeGlowSprite(this.glowTex, 0xa8dadc, 0.12, 0.8); lmc.position.set(-0.14, -0.12, 0.16); lgGrp.add(lmc);
    lgGrp.add(makeCircleRing(1.0, 0xc7b8ea, 0.26));
    this._registerTier(19.68, lgGrp, { minD: -2.2, fadeInEnd: -0.6, fadeOutStart: 0.95, maxD: 2.1, spin: 0.015 });

    // 18. Virgo Supercluster (10^20.95)
    const virgoGrp = new THREE.Group();
    const vPos = new Float32Array(4200 * 3), vCol = new Float32Array(4200 * 3);
    const vc1 = new THREE.Color(0xffe09e), vc2 = new THREE.Color(0x7db7ff);
    for (let i = 0; i < 4200; i++) {
      const r = Math.pow(Math.random(), 1.4) * 1.05, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      vPos[i * 3] = r * Math.sin(ph) * Math.cos(th); vPos[i * 3 + 1] = r * Math.cos(ph) * 0.55; vPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      tc.copy(vc1).lerp(vc2, r); vCol[i * 3] = tc.r; vCol[i * 3 + 1] = tc.g; vCol[i * 3 + 2] = tc.b;
    }
    const vGeo = new THREE.BufferGeometry();
    vGeo.setAttribute('position', new THREE.BufferAttribute(vPos, 3));
    vGeo.setAttribute('color', new THREE.BufferAttribute(vCol, 3));
    const vPts = new THREE.Points(vGeo, new THREE.PointsMaterial({ size: 0.032, map: this.glowTex, vertexColors: true, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false }));
    vPts.userData.baseOpacity = 0.82;
    virgoGrp.add(vPts);
    this._registerTier(20.95, virgoGrp, { minD: -2.1, fadeInEnd: -0.6, fadeOutStart: 0.95, maxD: 2.0, spin: 0.012 });

    // 19. Laniakea Supercluster (10^21.72)
    const laniGrp = new THREE.Group();
    for (let s = 0; s < 26; s++) {
      const a0 = (s / 26) * Math.PI * 2, elev = (Math.random() - 0.5) * 0.9, pts = [];
      for (let k = 0; k <= 16; k++) {
        const u = k / 16, rad = 1.05 - u * 0.92, swirl = a0 + u * 0.85 * (s % 2 ? 1 : -1);
        pts.push(new THREE.Vector3(Math.cos(swirl) * rad + 0.18 * u, Math.sin(u * Math.PI) * elev * 0.45, Math.sin(swirl) * rad - 0.12 * u));
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: s % 3 === 0 ? 0xf6bd60 : 0x64b5f6, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false }));
      line.userData.baseOpacity = 0.48;
      laniGrp.add(line);
    }
    const gaCore = makeGlowSprite(this.warmGlowTex, 0xffd166, 0.42, 0.88); gaCore.position.set(0.18, 0, -0.12); laniGrp.add(gaCore);
    this._registerTier(21.72, laniGrp, { minD: -2.0, fadeInEnd: -0.6, fadeOutStart: 1.05, maxD: 2.1, spin: 0.014 });

    // 20. Observable Universe & CMB (10^23.944)
    const webGrp = new THREE.Group();
    const web = buildCosmicWeb(1.12, 36, 17000);
    web.traverse((c) => { if (c.material) c.userData.baseOpacity = c.material.opacity; });
    webGrp.add(web);
    const cmb = new THREE.Mesh(new THREE.SphereGeometry(1.16, 36, 24), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.09, wireframe: true, depthWrite: false }));
    cmb.userData.baseOpacity = 0.09;
    webGrp.add(cmb);
    this._registerTier(23.944, webGrp, { minD: -2.2, fadeInEnd: -0.8, fadeOutStart: 2.0, maxD: 3.0, spin: 0.016 });
  }

  _buildPinTags() {
    this.labelsEl.innerHTML = '';
    const pins = [
      { label: 'Living Ground · Ants (30 cm)',  exp: -3.50,  off: new THREE.Vector3(0, 0.32, 0) },
      { label: 'Backyard Telescope (15 m)',     exp: -1.82,  off: new THREE.Vector3(0.12, 0.34, 0) },
      { label: 'City & Coastline (15 km)',      exp: 1.18,   off: new THREE.Vector3(0, 0.25, 0) },
      { label: 'ISS Cloud Horizon (400 km)',    exp: 2.60,   off: new THREE.Vector3(0.65, 0.16, 0) },
      { label: 'Earth (12,756 km)',             exp: 4.106,  off: new THREE.Vector3(0, 0.58, 0) },
      { label: 'Moon Orbit (384,400 km)',       exp: 5.886,  off: new THREE.Vector3(1.0, 0.14, 0) },
      { label: 'The Sun (1.39M km)',            exp: 6.144,  off: new THREE.Vector3(-0.75, 0.72, 0) },
      { label: 'Mercury · Venus · Earth · Mars',exp: 8.48,   off: new THREE.Vector3(0.85, 0.16, 0) },
      { label: 'Jupiter · Saturn · Neptune',    exp: 9.954,  off: new THREE.Vector3(0.95, 0.18, 0) },
      { label: 'Voyager 1 (165 AU)',            exp: 10.69,  off: new THREE.Vector3(0.84, 0.34, -0.48) },
      { label: 'Oort Cloud (1.2 ly)',           exp: 13.05,  off: new THREE.Vector3(0.85, 0.35, 0) },
      { label: 'Alpha / Proxima Cen (4.2 ly)',  exp: 14.25,  off: new THREE.Vector3(0.34, -0.04, 0.22) },
      { label: 'Sirius (8.6 ly)',               exp: 14.25,  off: new THREE.Vector3(-0.66, -0.10, -0.34) },
      { label: 'You Are Here (Orion Arm)',      exp: 17.98,  off: new THREE.Vector3(0.52, 0.12, 0.0) },
      { label: 'Milky Way (100,000 ly)',        exp: 17.98,  off: new THREE.Vector3(-0.72, 0.26, 0) },
      { label: 'Andromeda M31 (2.54M ly)',      exp: 19.68,  off: new THREE.Vector3(0.76, 0.26, -0.38) },
      { label: 'Great Attractor · Laniakea',    exp: 21.72,  off: new THREE.Vector3(0.18, 0.25, -0.12) },
      { label: 'Observable Universe (93B ly)',  exp: 23.944, off: new THREE.Vector3(0, 0.92, 0) }
    ];

    this.pinTags = pins.map((p) => {
      const el = document.createElement('div');
      el.className = 'float-tag cosmic-pin';
      el.textContent = p.label;
      this.labelsEl.appendChild(el);
      return { ...p, el };
    });
  }

  computeAutoStep(currentExp, dt) {
    let minDist = Infinity;
    for (const lm of COSMIC_LANDMARKS) {
      const d = Math.abs(lm.exp - currentExp);
      if (d < minDist) minDist = d;
    }
    const speed = 0.24 + 0.64 * smoothstep(0.06, 0.55, minDist);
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

    // Smooth choreographed camera elevation & gentle continuous crane rotation
    if (state.cosmicAuto) {
      state.cosmicYaw += dt * 0.16;
      state.cosmicPitch += (nearest.pitch - state.cosmicPitch) * Math.min(1, dt * 1.5);
    }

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

    this.streaks.rotation.y += dt * (0.04 + zoomVel * 0.24);
    const streakCycle = ((state.cosmicExp * 0.85) % 1 + 1) % 1;
    this.streaks.scale.setScalar(1.35 - streakCycle * 0.55);
    this.streakMat.opacity = Math.min(0.45, 0.10 + zoomVel * 0.20);

    const cd = 40 * Math.min(1.5, portraitPad);
    camera.position.set(
      Math.cos(state.cosmicPitch) * Math.sin(state.cosmicYaw) * cd,
      Math.sin(state.cosmicPitch) * cd,
      Math.cos(state.cosmicPitch) * Math.cos(state.cosmicYaw) * cd
    );
    camera.lookAt(0, 0, 0);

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
