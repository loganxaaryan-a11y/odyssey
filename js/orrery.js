// ============================================================================
// ODYSSEY v2 — LIVE J2000 SOLAR SYSTEM OBSERVATORY (Real 2K Textures + Moons)
// ============================================================================
import * as THREE from 'three';
import {
  SOLAR_BODIES,
  DEST_MAP,
  KM_PER_AU,
  solveKeplerAU,
  formatCompactDist,
  formatLightTimeFromKm
} from './data.js';
import { createSoftGlowTexture } from './shaders.js';

export class SolarOrreryController {
  constructor(scene, textures, sunMat, labelsContainer, onSelectBody) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    this.textures = textures;
    this.labelsEl = labelsContainer;
    this.onSelectBody = onSelectBody;
    this.orbitLines = [];
    this.bodies = [];

    // Central Solar point light for real-time 3D shading across every planet!
    this.group.add(new THREE.PointLight(0xfff5e0, 2.8, 0, 0.0));
    this.group.add(new THREE.AmbientLight(0x3a4a6b, 0.48));

    this._buildBelts();
    this._buildBodies(sunMat);
    this.rebuildOrbitLines(false);
  }

  keplerToPos(b, days, trueAU) {
    const p = solveKeplerAU(b, days);
    if (b.aAU === 0) return new THREE.Vector3(0, 0, 0);
    if (trueAU) {
      const sc = 48.0;
      return new THREE.Vector3(p.x * sc, p.y * sc, p.z * sc);
    }
    // Compressed logarithmic-friendly orrery spacing so all 9 planets fit gracefully
    const rAU = Math.hypot(p.x, p.y, p.z) || 1;
    const mapped = 24 + Math.pow(b.aAU, 0.56) * 52;
    const k = mapped / rAU;
    return new THREE.Vector3(p.x * k, p.y * k * 1.4, p.z * k);
  }

  _buildBelts() {
    // Main Asteroid Belt (2.2 - 3.3 AU) + Kuiper Belt (30 - 46 AU)
    const makeBelt = (count, rMin, rMax, color, opacity) => {
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = rMin + Math.random() * (rMax - rMin);
        pos[i * 3] = Math.cos(a) * r;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 4.5;
        pos[i * 3 + 2] = Math.sin(a) * r;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({
        color, size: 1.35, transparent: true, opacity, depthWrite: false
      }));
      this.group.add(pts);
      return pts;
    };
    this.asteroidBelt = makeBelt(1800, 108, 155, 0x9aa5b8, 0.36);
    this.kuiperBelt = makeBelt(1600, 1450, 2100, 0x7ea6cf, 0.24);
  }

  _buildBodies(sunMat) {
    this.labelsEl.innerHTML = '';
    const warmGlow = createSoftGlowTexture('rgba(255,250,230,1)', 'rgba(255,180,80,0.52)', 'rgba(0,0,0,0)');

    this.bodies = SOLAR_BODIES.map((spec) => {
      const grp = new THREE.Group();
      this.group.add(grp);

      let mesh;
      if (spec.id === 'sun') {
        mesh = new THREE.Mesh(new THREE.SphereGeometry(spec.r, 56, 42), sunMat);
        grp.add(mesh);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: warmGlow, color: 0xffb703, transparent: true, opacity: 0.78,
          blending: THREE.AdditiveBlending, depthWrite: false
        }));
        halo.scale.setScalar(spec.r * 5.2);
        grp.add(halo);
      } else {
        const texKey = spec.id === 'earth' ? 'earth_day' : spec.id;
        const mat = new THREE.MeshStandardMaterial({
          map: this.textures.get(texKey, true),
          roughness: spec.id === 'earth' ? 0.55 : 0.78,
          metalness: 0.04
        });
        mesh = new THREE.Mesh(new THREE.SphereGeometry(spec.r, 48, 36), mat);
        grp.add(mesh);

        if (spec.id === 'earth') {
          const cMesh = new THREE.Mesh(
            new THREE.SphereGeometry(spec.r * 1.02, 40, 30),
            new THREE.MeshStandardMaterial({
              map: this.textures.get('earth_clouds', false),
              transparent: true, opacity: 0.42, depthWrite: false
            })
          );
          grp.add(cMesh);
        }

        if (spec.hasRings) {
          const rGeo = new THREE.RingGeometry(spec.r * 1.32, spec.r * 2.38, 72);
          rGeo.rotateX(-Math.PI / 2);
          const pos = rGeo.attributes.position;
          const uv = rGeo.attributes.uv;
          const v3 = new THREE.Vector3();
          for (let i = 0; i < pos.count; i++) {
            v3.fromBufferAttribute(pos, i);
            const u = (v3.length() - spec.r * 1.32) / (spec.r * 1.06);
            uv.setXY(i, u, 0.5);
          }
          const rMesh = new THREE.Mesh(rGeo, new THREE.MeshBasicMaterial({
            map: this.textures.get('saturn_ring', true),
            transparent: true, opacity: 0.90, side: THREE.DoubleSide, depthWrite: false
          }));
          rMesh.rotation.z = 0.44;
          grp.add(rMesh);
        }
      }

      // Live orbiting Moon for Earth & 4 Galilean Moons for Jupiter!
      let moonChild = null;
      let moons = null;
      if (spec.id === 'earth') {
        moonChild = new THREE.Mesh(
          new THREE.SphereGeometry(0.95, 20, 16),
          new THREE.MeshStandardMaterial({ map: this.textures.get('moon', true), roughness: 0.9 })
        );
        grp.add(moonChild);
      } else if (spec.id === 'jupiter') {
        const defs = [
          { r: 9.8,  sz: 0.55, col: 0xf4d35e, period: 1.769,  ang: 0.4 },
          { r: 12.2, sz: 0.48, col: 0xd8e2dc, period: 3.551,  ang: 1.9 },
          { r: 15.2, sz: 0.72, col: 0xb7b1a8, period: 7.155,  ang: 3.2 },
          { r: 19.0, sz: 0.65, col: 0x8d867e, period: 16.689, ang: 5.1 }
        ];
        moons = defs.map((d) => {
          const mm = new THREE.Mesh(new THREE.SphereGeometry(d.sz, 16, 12), new THREE.MeshStandardMaterial({ color: d.col, roughness: 0.85 }));
          grp.add(mm);
          return { ...d, mesh: mm };
        });
      }

      if (spec.aAU > 0) {
        const beacon = new THREE.Sprite(new THREE.SpriteMaterial({
          color:spec.col, map:warmGlow, transparent:true, depthWrite:false,
          blending: THREE.AdditiveBlending
        }));
        beacon.name = 'beacon';
        grp.add(beacon);
      }
      const tagEl = document.createElement('button');
      tagEl.type = 'button';
      tagEl.className = 'float-tag orrery-tag';
      tagEl.textContent = spec.name;
      tagEl.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onSelectBody(spec.id);
      });
      this.labelsEl.appendChild(tagEl);

      return { ...spec, group: grp, mesh, moonChild, moons, tagEl };
    });
  }

  rebuildOrbitLines(trueAU) {
    this.orbitLines.forEach(l => { this.group.remove(l); l.geometry.dispose(); l.material.dispose(); });
    this.orbitLines = [];
    this.asteroidBelt.visible = trueAU;
    this.kuiperBelt.visible = trueAU;

    this.bodies.forEach((b) => {
      if (b.aAU === 0) return;
      const pts = [];
      const steps = 160;
      for (let i = 0; i <= steps; i++) {
        const simD = (i / steps) * b.periodDays;
        pts.push(this.keplerToPos(b, simD, trueAU));
      }
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({
          color: b.id === 'earth' ? 0x60b6ff : 0xa6c1e0,
          transparent: true,
          opacity: b.id === 'earth' ? 0.36 : 0.14
        })
      );
      this.group.add(line);
      this.orbitLines.push(line);
    });
  }

  getBodyReadout(id, simDays) {
    const b = this.bodies.find((x) => x.id === id);
    if (!b) return null;
    const d = DEST_MAP[b.destId];
    const ePos = solveKeplerAU(SOLAR_BODIES.find((x) => x.id === 'earth'), simDays);
    const bPos = solveKeplerAU(b, simDays);
    const liveAU = Math.hypot(bPos.x - ePos.x, bPos.y - ePos.y, bPos.z - ePos.z);
    const liveKm = liveAU * KM_PER_AU;
    const earthStr = b.id === 'earth'
      ? 'Home World · 1.00 AU from Sun'
      : `${liveAU.toFixed(2)} AU (${formatCompactDist(liveKm)} · ${formatLightTimeFromKm(liveKm)}) from Earth`;
    return {
      body: b,
      dest: d,
      earthStr
    };
  }

  update(state, camera, dt, portraitPad, uiHidden) {
    const rateDaysPerSec = state.orreryRate === 'paused' ? 0
      : state.orreryRate === 'realtime' ? (1 / 86400)
      : state.orreryRate === 'day' ? 1
      : state.orreryRate === 'month' ? 30
      : 365.25;
    state.orrerySimDays += dt * rateDaysPerSec;

    this.bodies.forEach((b) => {
      if (b.aAU > 0) {
        b.group.position.copy(this.keplerToPos(b, state.orrerySimDays, state.orreryTrueAU));
        if (rateDaysPerSec) b.mesh.rotation.y += (state.orreryRate === 'realtime' ? 0.06 : 0.42) * dt;
        if (b.moonChild) {
          const ma = (state.orrerySimDays / 27.321) * Math.PI * 2;
          b.moonChild.position.set(Math.cos(ma) * 7.2, 0.4, Math.sin(ma) * 7.2);
        }
        if (b.moons) {
          b.moons.forEach((m) => {
            const ma = m.ang + (state.orrerySimDays / m.period) * Math.PI * 2;
            m.mesh.position.set(Math.cos(ma) * m.r, 0, Math.sin(ma) * m.r);
          });
        }
      }
    });

    const focused = this.bodies.find((x) => x.id === state.orreryFocusId);
    state.orreryLook.lerp(focused ? focused.group.position : new THREE.Vector3(0, 0, 0), Math.min(1, dt * 5.2));
    state.orreryDist += (state.orreryTargetDist - state.orreryDist) * Math.min(1, dt * 5.8);

    camera.position.set(
      state.orreryLook.x + Math.cos(state.orreryPitch) * Math.sin(state.orreryYaw) * state.orreryDist,
      state.orreryLook.y + Math.sin(state.orreryPitch) * state.orreryDist,
      state.orreryLook.z + Math.cos(state.orreryPitch) * Math.cos(state.orreryYaw) * state.orreryDist
    );
    camera.lookAt(state.orreryLook);

    // Project through this frame's camera, prioritizing the selected world.
    camera.updateMatrixWorld();
    for (const body of this.bodies) {
      const beacon = body.group.getObjectByName('beacon');
      if (!beacon) continue;
      beacon.visible = !focused;
      beacon.scale.setScalar(16 * state.orreryDist / innerHeight);
    }
    const placed = [];
    const order = focused ? [focused, ...this.bodies.filter(b => b !== focused)] : this.bodies;
    for (const b of order) {
      const pr = b.group.position.clone().add(new THREE.Vector3(0, b.r + 2.4, 0)).project(camera);
      const x = (pr.x + 1) * innerWidth / 2, y = (1 - pr.y) * innerHeight / 2;
      const visible = !uiHidden && pr.z > -1 && pr.z < 1 &&
        x > 42 && x < innerWidth - 42 && y > (innerWidth < 960 ? 130 : 80) &&
        y < innerHeight - (innerWidth < 740 ? 170 : 115) &&
        !placed.some(other => Math.abs(x-other.x) < 74 && Math.abs(y-other.y) < 29);
      b.tagEl.hidden = !visible;
      if (!visible) continue;
      placed.push({x, y});
      b.tagEl.style.left = x + 'px';
      b.tagEl.style.top = y + 'px';
      b.tagEl.style.pointerEvents = 'auto';
      b.tagEl.classList.toggle('is-focused', b === focused);
    }

    // Return live formatted simulation date
    const j2000Ms = Date.UTC(2000, 0, 1, 12, 0, 0);
    return new Date(j2000Ms + state.orrerySimDays * 86400000);
  }
}
