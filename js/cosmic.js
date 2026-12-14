// ============================================================================
// ODYSSEY v3 — 20-TIER MICRO-TO-MACRO POWERS-OF-10 COSMIC VOYAGE
//              From ants on a mossy patch of Earth (30 cm) -> Backyard
//              Stargazer -> City -> Clouds -> Spinning 2K Earth -> 2K Moon ->
//              Real 2K Mercury, Venus, Mars, Jupiter & Ringed Saturn ->
//              Milky Way -> Laniakea -> 93B-ly Observable Universe!
// ============================================================================
import { position, exponent, timeAt, duration, pathAt, last, magnification } from './voyage.js';
import { landscape, atmosphere } from './landscape.js';
import * as THREE from 'three';
import { COSMIC_LANDMARKS, describeCosmicScale } from './data.js?v=continuous';
import { buildSpiralGalaxy, buildCosmicWeb, createSoftGlowTexture } from './shaders.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// The flight and orrery share the same texture maps. Only the scale view fades.
function fadingShader(source) {
  const mat = source.clone();
  for (const [key, uniform] of Object.entries(source.uniforms)) {
    if (uniform.value?.isTexture) mat.uniforms[key] = uniform;
  }
  mat.transparent = true;
  mat.uniforms.uOpacity = {value: 1};
  mat.fragmentShader = 'uniform float uOpacity;\n' + source.fragmentShader.replace(
    '#include <logdepthbuf_fragment>', 'gl_FragColor.a *= uOpacity;\n#include <logdepthbuf_fragment>');
  return mat;
}

function setGroupOpacity(obj, alpha) {
  obj.visible = alpha > 0.008;
  if (!obj.visible || obj.userData.fade === alpha) return;
  obj.userData.fade = alpha;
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


    const earth = fadingShader(earthMat);
    earth.uniforms.uSunDir.value.set(-0.65, 0.55, 0.55).normalize();
    this.sun = fadingShader(sunMat);
    this._buildAllTiers(earth, this.sun);
    this._buildPinTags();
    this.elapsed = 0;
    this.lastTarget = null;
    this.motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    // PointsMaterial does not scale its point size with the parent transform.
    for (const tier of this.tiers) {
      tier.points = [];
      tier.obj.traverse(child => {
        if (child.isPoints) tier.points.push([child.material, child.material.size]);
      });
    }
  }

  _registerTier(exp, obj, opts = {}) {
    this.group.add(obj);
    this.tiers.push({
      exp,
      obj,
      spin: opts.spin ?? 0,
      onUpdate: opts.onUpdate ?? null
    });
  }

  _buildAllTiers(earthMat, sunMat) {
    // ------------------------------------------------------------------------
    // TIER 1: LIVING GROUND (30 cm · 10^-3.50 km) — Moss, Grass & Walking Ants!
    // ------------------------------------------------------------------------
    const groundGrp = new THREE.Group();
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

    // Short tufts catch the light around a winding path.
    const meadow = new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,4),
      new THREE.MeshStandardMaterial({transparent:true, roughness:0.85}), 1550);
    const stem = new THREE.Object3D();
    const grassColor = new THREE.Color();
    for (let i = 0; i < meadow.count; i++) {
      const a = Math.random()*Math.PI*2, r = Math.sqrt(Math.random());
      const h = .012 + .13 * Math.random() * r*r;
      stem.position.set(r*Math.cos(a), h*.41, r*Math.sin(a));
      stem.rotation.set(Math.random()-.5, a, Math.random()-.5);
      stem.scale.set(.018,h,.01);
      stem.updateMatrix();
      meadow.setMatrixAt(i,stem.matrix);
      meadow.setColorAt(i,grassColor.setHSL(.19+Math.random()*.085,.63,.10+Math.random()*.20));
    }
    groundGrp.add(meadow);
    const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.018, 0),
      new THREE.MeshStandardMaterial({transparent:true, roughness:.7}), 144);
    for (let i=0; i<24; i++) {
      const a = Math.random()*Math.PI*2, r = .62 + Math.random()*.35;
      for (let j=0; j<6; j++) {
        const dx = j ? Math.sin(j*1.257)*.025 : 0;
        const dz = j ? Math.cos(j*1.257)*.025 : 0;
        stem.position.set(Math.cos(a)*r+dx, .068 + (j ? 0 : .013), Math.sin(a)*r+dz);
        stem.scale.set(1,.58,1);
        stem.updateMatrix();
        flowers.setMatrixAt(i*6+j, stem.matrix);
        flowers.setColorAt(i*6+j,grassColor.setHex(j ? (i%3 ? 0xffedc5 : 0xc6a4ff) : 0xfbb52b));
      }
    }
    groundGrp.add(flowers);

    // Swaying grass blades around the living patch
    const blades = [];
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x96c848, roughness: 0.75, transparent: true, opacity: 0.95 });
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
    const antMat = new THREE.MeshStandardMaterial({ color: 0xf18426, roughness: 0.45, metalness: 0.15, transparent: true, opacity: 1.0 });
    for (let i = 0; i < 6; i++) {
      const ant = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), antMat); s1.position.z = 0.032; s1.userData.baseOpacity = 1.0;
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), antMat); s2.userData.baseOpacity = 1.0;
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), antMat); s3.position.z = -0.038; s3.scale.set(0.85, 0.85, 1.3); s3.userData.baseOpacity = 1.0;
      ant.add(s1, s2, s3);
      const legs = [];
      for (const side of [-1,1]) {
        for (let n = -1; n <= 1; n++) {
          const dz = n * .025;
          legs.push(0,0,dz*.45, side*.032,.008,dz, side*.032,.008,dz, side*.051,-.024,dz*1.35);
        }
        legs.push(side*.008,.009,.04,side*.024,.027,.069);
      }
      const limbs = new THREE.BufferGeometry();
      limbs.setAttribute('position',new THREE.Float32BufferAttribute(legs,3));
      ant.add(new THREE.LineSegments(limbs,new THREE.LineBasicMaterial({color:0xffae5c,transparent:true})));
      ant.scale.setScalar(1.3);
      groundGrp.add(ant);
      ants.push({ grp: ant, r: 0.18 + i * 0.11, spd: 0.42 + (i % 3) * 0.16, off: i * 1.15, dir: i % 2 ? 1 : -1 });
    }

    this._registerTier(-3.50, groundGrp, {
      onUpdate: (now) => {
        const t = now * 0.001;
        blades.forEach((b) => { b.rotation.x = Math.sin(t * 1.6 + b.userData.phase) * 0.12; });
        ants.forEach((a) => {
          const ang = a.off + t * a.spd * a.dir;
          const x = Math.cos(ang) * a.r + Math.sin(ang * 2.3) * 0.05;
          const z = Math.sin(ang) * a.r;
          a.grp.position.set(x, 0.037, z);
          a.grp.rotation.y = -ang + (a.dir > 0 ? 0 : Math.PI);
        });
      }
    });

    // ------------------------------------------------------------------------
    // TIER 2: BACKYARD OBSERVATORY & TRIPOD TELESCOPE (15 m · 10^-1.82 km)
    // ------------------------------------------------------------------------
    const gazerGrp = new THREE.Group();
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

    const lantern = makeGlowSprite(this.warmGlowTex, 0xffcf70, 0.13, 0.65);
    lantern.position.set(-.16,.06,.12);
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
    this._registerTier(-1.82, gazerGrp, { spin: 0.02 });

    // ------------------------------------------------------------------------
    // TIER 3: CITY & COASTLINE LIGHTS (15 km · 10^1.18 km)
    // ------------------------------------------------------------------------
    const cityGrp = new THREE.Group();
    this.height = landscape(cityGrp);
    const cCount = 9500;
    const cPos = new Float32Array(cCount * 3);
    const cCol = new Float32Array(cCount * 3);
    const colGold = new THREE.Color(0xffc966), colWarm = new THREE.Color(0xfff1d0), colSea = new THREE.Color(0x1d4ed8);
    const tmpC = new THREE.Color();
    for (let i = 0; i < cCount; i++) {
      // Structured street-grid feel + curved dark coastline bay!
      const gx = (Math.random() - 0.5) * 1.9;
      const gz = (Math.random() - 0.5) * 1.9;
      const r = Math.hypot(gx, gz);
      const snapX = Math.round(gx * 48) / 48 + (Math.random() - 0.5) * 0.005;
      const snapZ = Math.round(gz * 48) / 48 + (Math.random() - 0.5) * 0.005;
      const inBay = snapX > 0.28 + Math.sin(snapZ * 3.0) * 0.22;
      cPos[i * 3] = snapX;
      cPos[i * 3 + 1] = .001;
      cPos[i * 3 + 2] = snapZ;
      if (inBay || r > 0.98 || r < .054) {
        tmpC.setScalar(0);
      } else {
        tmpC.copy(colGold).lerp(colWarm, Math.random() * 0.65).multiplyScalar(Math.max(0.25, 1.0 - r * 0.7));
      }
      cCol[i * 3] = tmpC.r; cCol[i * 3 + 1] = tmpC.g; cCol[i * 3 + 2] = tmpC.b;
    }
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
    cGeo.setAttribute('color', new THREE.BufferAttribute(cCol, 3));
    const cPts = new THREE.Points(cGeo, new THREE.PointsMaterial({
      size: 0.019, map: this.glowTex, vertexColors: true, transparent: true, opacity: 0.90,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    cPts.userData.baseOpacity = 0.90;
    cityGrp.add(cPts);

    this._registerTier(1.18, cityGrp, { spin: 0.015 });

    // ------------------------------------------------------------------------
    // TIER 4: STRATOSPHERE & CLOUD DECK (400 km · 10^2.60 km)
    // ------------------------------------------------------------------------
    const cloudGrp = new THREE.Group();
    // Patchy cloud cover leads into the matching layer on the globe.
    // The extra detail thins as the horizon comes into view.
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(7,7),new THREE.MeshBasicMaterial({
      alphaMap:this.textures.get('earth_clouds',false), color:0xcce9ff,
      transparent:true, side:THREE.DoubleSide, depthWrite:false
    }));
    deck.rotation.x = -Math.PI/2;
    deck.position.y = .026;
    deck.userData.baseOpacity = .47;
    deck.renderOrder = 3;
    cloudGrp.add(deck);
    this._registerTier(2.60,cloudGrp);

    // The tangent point stays under the garden until we clear the atmosphere.
    const earthGrp = new THREE.Group();
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(.5,160,112),earthMat);
    this.earth.rotation.set(-1.08,-2.15,0);
    this.earth.renderOrder = -6;
    const air = this.air = atmosphere(.5);
    air.renderOrder = -5;
    earthGrp.add(this.earth,air);
    this._registerTier(4.106,earthGrp);

    // TIER 6: EARTH & REAL 2K TEXTURED MOON ORBITING (768,800 km · 10^5.886)
    // ------------------------------------------------------------------------
    const moonGrp = new THREE.Group();
    moonGrp.add(makeGlowSprite(this.glowTex,0x71ccff,.23,.56));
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
      onUpdate: (now, dt) => {
        const a = now * .00023;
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
    const sunDisk = new THREE.Mesh(new THREE.SphereGeometry(.89, 64, 42), sunMat.clone());
    for (const [key, uniform] of Object.entries(sunMat.uniforms)) {
      if (key !== 'uOpacity') sunDisk.material.uniforms[key] = uniform;
    }
    sunGrp.add(sunDisk);
    sunGrp.add(makeCircleRing(0.92, 0xffd166, 0.78));
    sunGrp.add(makeGlowSprite(this.warmGlowTex, 0xffc857, 2.55, 0.56));
    this._registerTier(6.144, sunGrp, { spin: 0.08 });

    // ------------------------------------------------------------------------
    // TIER 8: INNER PLANETS — REAL 2K MERCURY, VENUS, EARTH & MARS SWEEPING IN!
    // ------------------------------------------------------------------------
    const innerGrp = new THREE.Group();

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
    outerGrp.add(makeGlowSprite(this.warmGlowTex, 0xffdf8c, .21, 1));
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
    this._registerTier(10.69, kuiperGrp, { spin: 0.025 });

    // 11. Heliosphere Bubble (10^11.60)
    const helioGrp = new THREE.Group();
    const wind = atmosphere(.95,0x52c5ed,1);
    wind.scale.set(1.38,.85,.92);
    wind.userData.baseOpacity = .52;
    helioGrp.add(wind, makeGlowSprite(this.glowTex,0xffdfaa,.22,.98));
    this._registerTier(11.60, helioGrp, { spin: 0.015 });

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
    oortGrp.add(makeGlowSprite(this.glowTex,0xffdfaa,.12,.92));
    this._registerTier(13.05, oortGrp, { spin: 0.015 });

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
    this._registerTier(14.25, starsGrp, { spin: 0.012 });

    // 14. Local Bubble & Orion Clouds (10^15.65)
    const bubbleGrp = new THREE.Group();
    const bubMesh = atmosphere(.68,0x75cbd7,1);
    bubMesh.userData.baseOpacity = .42;
    bubbleGrp.add(bubMesh);
    [[0.72, -0.14, 0.44, 0xe07a5f, 0.65], [-0.62, 0.22, -0.46, 0x64dfdf, 0.55], [0.24, 0.35, -0.78, 0xf2cc8f, 0.58], [-0.45, -0.28, 0.65, 0x81b29a, 0.52]].forEach(([x, y, z, col, sz]) => {
      const neb = makeGlowSprite(this.glowTex, col, sz, 0.46); neb.position.set(x, y, z); bubbleGrp.add(neb);
    });
    this._registerTier(15.65, bubbleGrp, { spin: 0.01 });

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
    this._registerTier(16.95, armGrp, { spin: 0.008 });

    // 16. Milky Way Galaxy (10^17.98)
    const mwGrp = new THREE.Group();
    mwGrp.add(buildSpiralGalaxy(4, 62000, 1.0, 0xfff0c8, 0x6ba8ff));
    mwGrp.add(makeGlowSprite(this.warmGlowTex, 0xffe4a0, 0.52, 0.72));
    const solPin = makeCircleRing(0.052, 0x56cfe1, 0.95, 32); solPin.position.set(0.52, 0.02, 0.0); mwGrp.add(solPin);
    const solGlow = makeGlowSprite(this.glowTex, 0x56cfe1, 0.14, 0.95); solGlow.position.set(0.52, 0.02, 0.0); mwGrp.add(solGlow);
    this._registerTier(17.98, mwGrp);

    // 17. Local Group (10^19.68)
    const lgGrp = new THREE.Group();

    const andro = buildSpiralGalaxy(2, 9500, 0.24, 0xfff0c8, 0x9ec5fe);
    andro.position.set(0.76, 0.14, -0.38); andro.rotation.set(0.75, 0.25, 0.35); lgGrp.add(andro);
    const tri = buildSpiralGalaxy(2, 3200, 0.11, 0xffe5a8, 0x7dd3fc);
    tri.position.set(0.88, -0.10, -0.14); tri.rotation.set(0.35, -0.4, 0.2); lgGrp.add(tri);
    const lmc = makeGlowSprite(this.glowTex, 0xa8dadc, 0.12, 0.8); lmc.position.set(-0.14, -0.12, 0.16); lgGrp.add(lmc);

    this._registerTier(19.68, lgGrp, { spin: 0.015 });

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
    this._registerTier(20.95, virgoGrp, { spin: 0.012 });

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
    this._registerTier(21.72, laniGrp, { spin: 0.014 });

    // 20. Observable Universe & CMB (10^23.944)
    const webGrp = new THREE.Group();
    const web = buildCosmicWeb(1.05, 160, 43000, 0.37);
    web.traverse((c) => { if (c.material) c.userData.baseOpacity = c.material.opacity; });
    web.userData.ptsMat.size *= .92;
    web.userData.ptsMat.map = this.glowTex;
    web.traverse(c => { if (c.isPoints) c.userData.baseOpacity = .62; else if(c.isLineSegments) c.userData.baseOpacity = .05; });
    webGrp.add(web);
    const cmb = atmosphere(1.16,0x548dca,1);
    cmb.userData.baseOpacity = .20;
    webGrp.add(cmb);
    this._registerTier(23.944, webGrp, { spin: 0.016 });
  }

  _buildPinTags() {
    this.labelsEl.innerHTML = '';
    const pins = [
      { label:'Voyager 1', exp:10.69, off:new THREE.Vector3(.84,.34,-.48) },
      { label:'Proxima Centauri', exp:14.25, off:new THREE.Vector3(.34,-.04,.22) },
      { label:'Sirius', exp:14.25, off:new THREE.Vector3(-.66,-.10,-.34) },
      { label:'Our Sun', exp:17.98, off:new THREE.Vector3(.52,.12,0) },
      { label:'Andromeda', exp:19.68, off:new THREE.Vector3(.76,.26,-.38) },
      { label:'Great Attractor', exp:21.72, off:new THREE.Vector3(.18,.25,-.12) }
    ];
    this.pinTags = pins.map((p) => {
      const el = document.createElement('div');
      el.className = 'float-tag cosmic-pin';
      el.textContent = p.label;
      this.labelsEl.appendChild(el);
      return { ...p, el, tier:this.tiers.find(t => t.exp === p.exp) };
    });
  }

  advance(state, dt) {
    if (this.lastTarget !== state.targetCosmicExp) {
      this.elapsed = timeAt(position(state.targetCosmicExp));
    }
    this.elapsed = THREE.MathUtils.clamp(this.elapsed + dt*state.cosmicSpeed*state.direction, 0, duration);
    this.lastTarget = state.targetCosmicExp = exponent(pathAt(this.elapsed));
    if (this.elapsed === duration || this.elapsed === 0) state.cosmicAuto = false;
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
    if (state.cosmicAuto) this.advance(state, dt);
    const target = position(state.targetCosmicExp);
    const from = position(state.cosmicExp);
    const delta = target - from;
    const progress = Math.abs(delta) < .0001 ? target : from + delta * (1 - Math.exp(-dt*7));
    state.cosmicExp = exponent(progress);
    const nearest = COSMIC_LANDMARKS[Math.round(progress)];
    const lerp = THREE.MathUtils.lerp;
    const ease = (a,b) => smoothstep(a,b,progress);
    const i = Math.min(last-1, Math.floor(progress));
    const pitch = lerp(COSMIC_LANDMARKS[i].pitch,COSMIC_LANDMARKS[i+1].pitch,ease(i,i+1));
    if (state.cosmicAuto || state.followScale) {
      state.cosmicPitch += (pitch-state.cosmicPitch)*(1-Math.exp(-dt*5));
    }
    // All outbound and inbound moves follow the same path, including scrubs.
    const yaw = state.cosmicYaw + (this.motion ? .24*Math.sin(progress*1.25) + .31*ease(1,4) - .68*ease(11,16) : 0);
    this.sun.uniforms.uTime.value = now * .001;
    this.height.value = progress;
    this.air.scale.setScalar(1.004 + .027 * ease(3.1,4));
    this.earth.material.uniforms.uCloudOffset.value = now*.000003;
    this.earth.rotation.y = -2.15 + ease(3,5)*.85;

    // Change the unit of length around the camera every frame. A child
    // keeps the same size relative to its parent on both sides of a stop.
    const span = 14.2;
    const ratio = n => magnification(n, progress);
    const orbit = ease(3.08,4.02);
    const earthRadius = span * ratio(4) * .84;
    const groundY = earthRadius*orbit;
    const armOffset = .52*span*ratio(15);
    const pan = ease(14.1,15.12);
    const groupPan = ease(15.65,16.15);
    const clusterPan = ease(16.22,17.22);
    const offset = -.32*groupPan*span*ratio(16);
    const cluster = -.42*clusterPan*span*ratio(17);
    for (let n=0; n<this.tiers.length; n++) {
      const tier = this.tiers[n];
      const rel = ratio(n);
      let alpha = smoothstep(.018,.14,rel)*(1-smoothstep(2.6,6.4,rel));
      if (n===0) alpha=1-ease(.98,1.28);
      if (n===1) alpha=ease(.12,.52)*(1-ease(1.48,1.84));
      if (n===2) alpha=1-ease(2.22,2.91);
      if (n===3) alpha=ease(2.05,2.32)*(1-ease(2.34,2.63));
      if (n===4) alpha=ease(2.16,2.6)*(1-ease(5.22,5.8));
      if (n===5) alpha=ease(4.33,4.87)*(1-ease(5.78,6.1));
      if (n===6) alpha=ease(5.29,5.98)*(1-ease(7.97,8.67));
      if (n===7) alpha=ease(6.12,6.74)*(1-ease(8.22,8.95));
      if (n===8) alpha=ease(7.07,7.77)*(1-ease(9.27,10));
      if (n===10 || n===13) alpha*=1-smoothstep(1.32,2.65,rel);
      if (n===15) alpha=ease(14,14.62)*(1-ease(16.36,17.14));
      if (n===19) alpha=ease(18,18.84);
      setGroupOpacity(tier.obj, alpha);
      if (!tier.obj.visible) continue;
      const scale = span * rel * (n===4 ? 1.68 : 1);
      tier.obj.scale.setScalar(scale);
      tier.obj.position.set(0,0,0);
      if(n<=3) tier.obj.position.y = groundY + (n===2 ? -.003 : 0);
      if(n===4) tier.obj.position.y = groundY-earthRadius;
      // Solar diameter comparison. Keep the shrinking lunar orbit in
      // front of the Sun until the larger reference disk fills the view.
      if(n===6) tier.obj.position.y = -scale*1.05*(1-ease(5.32,6));
      if(n<=14 && n>=12) tier.obj.position.x = armOffset*pan + offset + cluster;
      if(n===15) tier.obj.position.x = -armOffset*(1-pan)+offset+cluster;
      if(n===16) tier.obj.position.x = offset+cluster;
      if(n===17) tier.obj.position.x = .42*span*ratio(17)*(1-clusterPan);
      for (const [material, size] of tier.points) {
        material.size = THREE.MathUtils.clamp(size * scale * .8,.075,n===2 ? .32 : .82);
      }
      if (tier.spin && n>4 && this.motion) tier.obj.rotation.y += tier.spin * dt;
      if (tier.onUpdate) tier.onUpdate(now,dt);
    }

    const narrow = innerWidth <= 950 && !(innerHeight <= 520 && innerWidth > innerHeight);
    const dx = narrow || uiHidden ? 0 : -.146;
    const dy = uiHidden ? 0 : narrow ? Math.min(.135, 86 / innerHeight) : .064;
    const cd = 43 * portraitPad * (narrow && !uiHidden && innerHeight<740 ? 1.13 : 1);
    camera.setViewOffset(innerWidth,innerHeight,dx*innerWidth,dy*innerHeight,innerWidth,innerHeight);
    camera.position.set(
      Math.cos(state.cosmicPitch) * Math.sin(yaw) * cd,
      Math.sin(state.cosmicPitch) * cd,
      Math.cos(state.cosmicPitch) * Math.cos(yaw) * cd
    );
    camera.lookAt(0, 0, 0);

    camera.updateMatrixWorld();
    const labels = [];
    for (const pt of this.pinTags) {
      pt.el.style.opacity = '0';
      if (uiHidden || nearest.exp !== pt.exp || !pt.tier.obj.visible) continue;
      const pr = pt.tier.obj.localToWorld(pt.off.clone()).project(camera);
      const x = (pr.x + 1) * innerWidth / 2, y = (1 - pr.y) * innerHeight / 2;
      if (x < 62 || x > innerWidth - 62 || y < 135 || y > innerHeight - (narrow ? 285 : 155)) continue;
      if (labels.some(l => Math.abs(l.x-x) < 125 && Math.abs(l.y-y) < 28)) continue;
      labels.push({x,y});
      pt.el.style.left = x + 'px';
      pt.el.style.top = y + 'px';
      pt.el.style.opacity = String(1-smoothstep(.22,.49,Math.abs(position(pt.exp)-progress)));
    }

    return {
      nearest,
      scaleInfo: describeCosmicScale(state.cosmicExp),
      progress
    };
  }
}
