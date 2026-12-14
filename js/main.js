// ============================================================================
// ODYSSEY v3 — MASTER OBSERVATORY ORCHESTRATOR
//              Zero-blink logarithmic depth buffer, damped IMAX camera,
//              20-tier Micro-to-Macro Cosmic Zoom & 3D Surface Landings!
// ============================================================================
import * as THREE from 'three';
import {
  SOLAR_BODIES,
  DESTINATIONS,
  DEST_MAP,
  COSMIC_LANDMARKS,
  getLiveDaysSinceJ2000,
  getDynamicRouteKm,
  formatCompactDist,
  formatLightTimeFromKm,
  formatVoyagerYears,
  formatMoonRoundTrips,
  getTonightsSkyData
} from './data.js?v=continuous';
import { createPostPipeline, createSoftGlowTexture } from './shaders.js';
import { TextureBank, FlightWorldController, EARTH_POS, DEST_POS } from './worlds.js';
import { SolarOrreryController } from './orrery.js';
import { CosmicScaleController } from './cosmic.js?v=continuous';
import { SurfaceLandingController, LANDING_SITES } from './landing.js';
import { SpaceAudioEngine } from './audio.js';

function smoothStep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// ============================================================================
// 1. RENDERER (Logarithmic Depth Buffer = ZERO Saturn/Ring/Halo Blinking!),
//    SCENE, CAMERA & SPECTRAL MILKY WAY BACKDROP
// ============================================================================
const viewport = document.getElementById('gl-viewport');
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  logarithmicDepthBuffer: true
});
// Keep high-density displays within a manageable HDR render budget.
function renderRatio() {
  return Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2400000 / (innerWidth * innerHeight)));
}
const activeDpr = renderRatio();
renderer.setPixelRatio(activeDpr);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x02040a, 1);
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.08, 48000);
const post = createPostPipeline(window.innerWidth, window.innerHeight, activeDpr);
const textures = new TextureBank(renderer);
const audio = new SpaceAudioEngine();

// Deep-Space Backdrop: 2K Real Milky Way Dome + 9,000 Soft Circular B-V Spectral Stars
const skyBackdrop = new THREE.Group();
scene.add(skyBackdrop);

const mwMat = new THREE.MeshBasicMaterial({
  map: textures.get('milky_way', true),
  side: THREE.BackSide,
  transparent: true,
  opacity: 0.42,
  depthWrite: false
});
const mwDome = new THREE.Mesh(new THREE.SphereGeometry(16000, 48, 32), mwMat);
mwDome.rotation.set(0.45, 0.8, 0.28);
skyBackdrop.add(mwDome);

(() => {
  const N = 14500;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const SPECTRAL = [
    [0.72, 0.85, 1.00],
    [0.93, 0.96, 1.00],
    [1.00, 0.96, 0.88],
    [1.00, 0.84, 0.62],
    [1.00, 0.68, 0.50]
  ];
  for (let i = 0; i < N; i++) {
    const r = 11500 + Math.random() * 3200;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph);
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    const sp = SPECTRAL[i % SPECTRAL.length];
    const br = 0.48 + Math.random() * 0.52;
    col[i * 3] = sp[0] * br;
    col[i * 3 + 1] = sp[1] * br;
    col[i * 3 + 2] = sp[2] * br;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const starGlow = createSoftGlowTexture('rgba(255,255,255,1)', 'rgba(220,235,255,0.45)', 'rgba(0,0,0,0)');
  const starPts = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 52,
    map: starGlow,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  }));
  skyBackdrop.add(starPts);
})();

// ============================================================================
// 2. CORE OBSERVATORY STATE & CONTROLLERS
// ============================================================================
const sunDir = new THREE.Vector3(1, 0.22, 0).normalize();

const state = {
  appMode: 'flight', // 'flight' | 'solar' | 'scale'
  destId: 'moon',
  camMode: 'director',
  shuttersOpened: false,
  progress: 0.0,
  playing: false,
  pace: 'cinema',
  zoom: 1.0,
  targetZoom: 1.0,
  yawOff: 0,
  pitchOff: 0,
  targetYawOff: 0,
  targetPitchOff: 0,
  sunAngleDeg: 142,
  bloomOn: true,
  cupolaOn: false,
  redLightOn: false,
  specialActive: false,
  uiHidden: false,
  destFilter: 'all',
  orbitTourAngle: 0,
  // Surface Landing Mode
  landed: false,
  landAlt: 45,
  // Solar Observatory
  orreryRate: 'realtime',
  orreryTrueAU: false,
  orrerySimDays: getLiveDaysSinceJ2000(),
  orreryFocusId: null,
  orreryYaw: 0.65,
  orreryPitch: 0.48,
  orreryDist: 440,
  orreryTargetDist: 440,
  orreryLook: new THREE.Vector3(0, 0, 0),
  // 20-Tier Micro-to-Macro Cosmic Scale (starts at Living Ground: Ants & Grass!)
  cosmicExp: -3.50,
  targetCosmicExp: -3.50,
  cosmicYaw: 0.42,
  cosmicPitch: 0.92,
  direction: 1,
  followScale: true,
  cosmicSpeed: 1,
  cosmicAuto: false
};

const visitedWorlds = new Set(['moon']);
const firstStop = COSMIC_LANDMARKS[0];
const lastStop = COSMIC_LANDMARKS.at(-1);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const byId = id => document.getElementById(id);
const story = byId('scale-story');
const related = byId('related-world');
const back = byId('scale-prev'), next = byId('scale-next');
const chapter = byId('chapter');
const excursions = {
  'moon-orbit': 'moon', 'sun-scale': 'sun', 'outer-solar': 'saturn',
  'nearby-stars': 'proxima', 'orion-cloud': 'orion', 'orion-arm': 'pillars',
  'milky-way': 'sgra', 'local-group': 'andromeda', virgo: 'cosmicweb',
  laniakea: 'cosmicweb', universe: 'cosmicweb'
};
function seekStop(index) {
  const lm = COSMIC_LANDMARKS[index];
  if (!lm) return;
  cosmicCtrl.lastTarget = null;
  state.targetCosmicExp = lm.exp;
  setCosmicAuto(false);
  state.followScale = true;
  if (reducedMotion.matches) state.cosmicExp = lm.exp;
  audio.playUiClick(580);
}
function stepStop(direction) {
  const at = cosmicCtrl.getNearestLandmark(state.targetCosmicExp);
  seekStop(COSMIC_LANDMARKS.indexOf(at) + direction);
}
back.onclick = () => stepStop(-1);
next.onclick = () => stepStop(1);
byId('scale-immersive').onclick = () => setClean(true);
function changeDirection(sign) {
  state.direction = sign;
  byId('scale-direction').textContent = sign > 0 ? 'Out ↑' : 'In ↓';
}
byId('scale-direction').onclick = () => {
  changeDirection(-state.direction);
  setCosmicAuto(true);
};
byId('scale-speed').onclick = e => {
  state.cosmicSpeed = state.cosmicSpeed === 1 ? 2 : state.cosmicSpeed === 2 ? 0.5 : 1;
  e.currentTarget.textContent = state.cosmicSpeed + '×';
};
related.onclick = () => {
  setCosmicAuto(false);
  const id = excursions[activeCosmicLmId];
  if (id) selectDestination(id, true, id !== 'moon');
  else if (activeCosmicLmId === 'inner-solar' || ['voyager', 'heliosphere', 'oort'].includes(activeCosmicLmId)) setAppMode('solar');
  else {
    selectDestination('moon');
    state.playing = false;
    elPlay.textContent = 'Begin Transit';
    if (activeCosmicLmId === 'stargazer') openTonightsSkyModal();
  }
};

function getPortraitPad() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  return aspect < 0.9 ? Math.min(1.62, 0.95 / Math.max(0.42, aspect)) : 1.0;
}

const flightCtrl = new FlightWorldController(scene, textures, sunDir);
const orreryCtrl = new SolarOrreryController(
  scene,
  textures,
  flightCtrl.sunMat,
  document.getElementById('orrery-labels'),
  (bodyId) => focusSolarBody(bodyId)
);
const cosmicCtrl = new CosmicScaleController(
  scene,
  textures,
  flightCtrl.earthMat,
  flightCtrl.sunMat,
  document.getElementById('cosmic-labels')
);
const landingCtrl = new SurfaceLandingController(scene, textures, sunDir);

// ============================================================================
// 3. DOM REFERENCES & HELPERS
// ============================================================================
const elCallout      = document.getElementById('callout-toast');
const elPhase        = document.getElementById('phase-title');
const elScalePill    = document.getElementById('scale-pill');
const elTele         = document.getElementById('telemetry-line');
const elPlay         = document.getElementById('btn-play');
const elSlider       = document.getElementById('slider-journey');
const elSunSlider    = document.getElementById('slider-sun');
const elZoomSlider   = document.getElementById('slider-zoom');
const elZoomLabel    = document.getElementById('zoom-label');
const elTelHud       = document.getElementById('telescope-hud');
const elTelRead      = document.getElementById('telescope-readout');
const elClock        = document.getElementById('mission-clock');
const elSpeedBadge   = document.getElementById('speed-badge');
const elBtnSpecial   = document.getElementById('btn-special');
const elBtnLand      = document.getElementById('btn-land-surface');
const elCanopyTint   = document.getElementById('canopy-tint');
const elControlsBtn  = document.getElementById('btn-controls-menu');
const elControlsPop  = document.getElementById('controls-popover');
const elDestModal    = document.getElementById('destinations-modal');
const elDestGrid     = document.getElementById('destinations-grid');
const elTonightModal = document.getElementById('tonight-modal');
const elFacts        = document.getElementById('facts-card');
const elStoryCard    = document.getElementById('story-card');
const elStoryKicker  = document.getElementById('story-kicker');
const elStoryText    = document.getElementById('story-text');
const elQuickBar     = document.getElementById('quick-worlds-bar');
const elQuickScroll  = document.getElementById('quick-worlds-scroll');
const elCosmicSlider = document.getElementById('slider-cosmic');
const elCosmicLabel  = document.getElementById('cosmic-exp-label');
const elCosmicName   = document.getElementById('cosmic-landmark-name');
const elCosmicMeta   = document.getElementById('cosmic-landmark-meta');
const elCosmicNote   = document.getElementById('cosmic-landmark-note');
const elCosmicRail   = document.getElementById('cosmic-rail');
const elCosmicAuto   = document.getElementById('btn-cosmic-auto');
const elOrreryDate   = byId('orbit-date');

let activeCosmicLmId = '';
let calloutTimer = null;
function showCallout(msg) {
  if (!msg) return;
  elCallout.textContent = msg;
  elCallout.classList.add('is-visible');
  if (calloutTimer) clearTimeout(calloutTimer);
  calloutTimer = setTimeout(() => elCallout.classList.remove('is-visible'), 3800);
}

function setControlsMenu(open) {
  elControlsPop.classList.toggle('hidden', !open);
  elControlsBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
}

function updateSunAngle() {
  const rad = (state.sunAngleDeg * Math.PI) / 180;
  sunDir.set(Math.cos(rad), 0.22, Math.sin(rad)).normalize();
  flightCtrl.syncSunDir(sunDir);
}
updateSunAngle();

function setZoom(z) {
  const cl = Math.max(1.0, Math.min(25.0, z));
  state.targetZoom = cl;
  elZoomSlider.value = cl.toFixed(1);
  elZoomLabel.textContent = cl.toFixed(1) + '×';
  elTelHud.classList.toggle('is-on', cl >= 3.0);
  if (cl >= 3.0) elTelRead.textContent = `OPTICAL ${cl.toFixed(1)}×`;
}

// ============================================================================
// 4. SURFACE LANDING MODE (Moon, Mars, Europa, Titan)
// ============================================================================
function updateLandButton() {
  const canLand = state.appMode === 'flight' && Boolean(LANDING_SITES[state.destId]);
  elBtnLand.classList.toggle('hidden', !canLand);
  if (!canLand) return;
  if (state.landed) {
    elBtnLand.textContent = 'Liftoff to Orbit ↑';
    elBtnLand.classList.add('is-active');
  } else {
    const label = state.destId === 'jupiter' ? 'Land on Europa ↓'
      : state.destId === 'saturn' ? 'Land on Titan ↓'
      : state.destId === 'mars' ? 'Land on Mars ↓'
      : 'Land on Moon ↓';
    elBtnLand.textContent = label;
    elBtnLand.classList.remove('is-active');
  }
}

function enterSurfaceLanding() {
  const site = landingCtrl.buildSite(state.destId);
  if (!site) return;
  audio.playShutterWhoosh();
  state.landed = true;
  elFacts.classList.add('hidden');
  document.body.classList.add('landed');
  elBtnSpecial.classList.add('hidden');
  state.playing = false;
  byId('look-sky').textContent = 'Find ' + ({moon:'Earth',mars:'Phobos',jupiter:'Jupiter',saturn:'Saturn'})[state.destId];
  state.landAlt = 48.0; // smooth atmospheric descent right to eye level!
  state.yawOff = 0; state.targetYawOff = 0;
  state.pitchOff = -0.18; state.targetPitchOff = 0.035;
  setZoom(1.0);

  flightCtrl.group.visible = false;
  skyBackdrop.visible = false;
  landingCtrl.group.visible = true;
  scene.fog = new THREE.FogExp2(site.fogColor, site.fogDensity);

  // Brief golden atmospheric reentry glow on worlds with atmosphere!
  if (site.hasAtmosphere) {
    elCanopyTint.style.opacity = '0.72';
    setTimeout(() => { if (state.landed) elCanopyTint.style.opacity = '0'; }, 950);
  } else {
    elCanopyTint.style.opacity = '0';
  }

  elPhase.textContent = site.title;
  elScalePill.textContent = 'SURFACE VIEW';
  elTele.textContent = 'Drag 360° across the horizon · Scroll or pinch to use optical telescope';
  elStoryKicker.textContent = site.kicker;
  elStoryText.textContent = site.caption;
  elStoryCard.classList.add('is-visible');
  elPlay.textContent = 'Liftoff';
  updateLandButton();
  showCallout('Descending · Drag to look around');
}

function exitSurfaceLanding() {
  if (!state.landed) return;
  audio.playUiClick(580);
  state.landed = false;
  document.body.classList.remove('landed');
  lastStoryKey = '';
  setZoom(1);
  const d = DEST_MAP[state.destId];
  elBtnSpecial.classList.toggle('hidden', !d.specialBtn);
  elScalePill.textContent = d.id === 'moon' ? 'TRUE 1:1 SCALE' : 'ORBITAL FLIGHT';
  landingCtrl.group.visible = false;
  scene.fog = null;
  skyBackdrop.visible = true;
  flightCtrl.group.visible = state.appMode === 'flight';
  state.yawOff = 0; state.targetYawOff = 0;
  state.pitchOff = 0; state.targetPitchOff = 0;
  elCanopyTint.style.opacity = '0';
  state.progress = 1;
  elSlider.value = '1000';
  smoothLook.copy(state.destId === 'moon' ? EARTH_POS : DEST_POS);
  elPlay.textContent = 'Replay';
  updateLandButton();
  showCallout('ORBITAL LIFTOFF · BACK IN HIGH ORBIT');
}

// ============================================================================
// 5. QUICK JOURNEY RAIL, DESTINATIONS MANIFEST, COSMIC RAIL & TONIGHT'S SKY
// ============================================================================
function renderQuickWorlds() {
  const quickList = DESTINATIONS.filter((d) => d.quick);
  elQuickScroll.innerHTML = quickList.map((d) => {
    const active = d.id === state.destId;
    return `
      <button type="button" class="qw-pill ${active ? 'is-active' : ''}" data-qpick="${d.id}">
        <span class="qw-dot" style="background:${d.orbColor};box-shadow:0 0 8px ${d.orbColor};"></span>
        <span>${d.short}</span>
      </button>
    `;
  }).join('') + `<button type="button" class="qw-pill" id="qw-all-btn" style="color:var(--brass);">All 17 →</button>`;

  elQuickScroll.querySelectorAll('[data-qpick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-qpick');
      selectDestination(id, true, id !== 'moon');
    });
  });
  const allBtn = document.getElementById('qw-all-btn');
  if (allBtn) allBtn.addEventListener('click', openDestinationsModal);
}

function renderSolarPills() {
  const wrap = document.getElementById('solar-planet-pills');
  wrap.innerHTML = SOLAR_BODIES.map((b) => `
    <button type="button" class="solar-pill mini-pill" data-body="${b.id}">${b.name}</button>
  `).join('');
  wrap.querySelectorAll('.solar-pill').forEach((btn) => {
    btn.addEventListener('click', () => focusSolarBody(btn.getAttribute('data-body')));
  });
}

function renderCosmicRail() {
  elCosmicRail.innerHTML = COSMIC_LANDMARKS.map((lm) => `
    <button type="button" class="cosmic-lm-pill mini-pill" data-exp="${lm.exp}" data-id="${lm.id}">${lm.short}</button>
  `).join('');
  elCosmicRail.querySelectorAll('.cosmic-lm-pill').forEach((btn, index) => {
    btn.onclick = () => seekStop(index);
  });
}

function updateBoardingPass(d) {
  const dynKm = getDynamicRouteKm('earth', d.id);
  const dynLight = d.tier === 'universe' ? d.lightText : formatLightTimeFromKm(dynKm);
  document.getElementById('bp-route').textContent = `Earth → ${d.name}`;
  document.getElementById('bp-light').textContent = `${formatCompactDist(dynKm)} · ${dynLight}`;
  document.getElementById('bp-voyager').textContent = formatVoyagerYears(dynKm);
  document.getElementById('bp-moons').textContent = formatMoonRoundTrips(dynKm);
  document.getElementById('visited-counter').textContent = `Explored: ${visitedWorlds.size} / ${DESTINATIONS.length} worlds`;

  document.getElementById('fact-kicker').textContent = d.tier === 'universe' ? 'Deep-Space Boarding Pass' : 'Orbital Route Telemetry';
  document.getElementById('fact-heading').textContent = d.name;
  document.getElementById('fact-body').textContent = d.desc;
  document.getElementById('fact-meta').textContent = `${dynLight} · ${formatMoonRoundTrips(dynKm)} · Voyager: ${formatVoyagerYears(dynKm)}`;
  document.getElementById('fact-fly-row').classList.add('hidden');
}

function renderDestGrid() {
  const list = DESTINATIONS.filter((d) => state.destFilter === 'all' || d.tier === state.destFilter);
  elDestGrid.innerHTML = list.map((d) => {
    const active = d.id === state.destId;
    const landTag = LANDING_SITES[d.id] ? ' · Landable' : '';
    const cls = `dest-card ${d.tier === 'universe' ? 'is-universe' : ''} ${active ? 'is-active' : ''}`;
    return `
      <button type="button" class="${cls}" data-pick="${d.id}">
        <div>
          <div class="dest-top">
            <span class="dest-name-wrap">
              <span class="dest-orb" style="color:${d.orbColor};background:${d.orbColor};"></span>
              <span class="dest-name">${d.name}</span>
            </span>
            <span class="dest-badge tab-nums">${d.badge}</span>
          </div>
          <div class="dest-sub">${d.sub}${landTag}</div>
          <p class="dest-desc">${d.desc}</p>
        </div>
        <div class="dest-foot tab-nums">
          <span>${d.lightText} · ${formatVoyagerYears(d.distKm)}</span>
          <span class="dest-go">${active ? 'Active' : (d.tier === 'universe' ? 'Warp →' : 'Fly →')}</span>
        </div>
      </button>
    `;
  }).join('');

  elDestGrid.querySelectorAll('[data-pick]').forEach((card) => {
    card.addEventListener('click', () => {
      const id = card.getAttribute('data-pick');
      selectDestination(id, true, id !== 'moon');
    });
  });
}

function openDestinationsModal() {
  setControlsMenu(false);
  updateBoardingPass(DEST_MAP[state.destId]);
  renderDestGrid();
  elDestModal.classList.remove('hidden');
}

function openTonightsSkyModal() {
  setControlsMenu(false);
  const sky = getTonightsSkyData(new Date());
  document.getElementById('tonight-date-title').textContent = `Tonight’s Sky · ${sky.dateStr}`;
  document.getElementById('ts-moon-phase').textContent = sky.phaseName;
  document.getElementById('ts-moon-illum').textContent = `${sky.illum}% lit · Day ${sky.lunarAgeDays}`;
  document.getElementById('ts-saturn-tilt').textContent = `${sky.ringTiltDeg}° tilt`;
  document.getElementById('ts-galilean').textContent = sky.galileanOrder;

  const listEl = document.getElementById('ts-planets-list');
  listEl.innerHTML = sky.visiblePlanets.map((p) => `
    <div class="tonight-planet">
      <div>
        <strong>${p.name} · <span class="tab-nums" style="color:var(--brass);">${p.distAU} AU</span></strong>
        <small>${p.visibility} · ${p.lightTime}</small>
      </div>
      <button type="button" class="mini-pill is-active" data-ts-fly="${p.id}">Visit →</button>
    </div>
  `).join('');

  listEl.querySelectorAll('[data-ts-fly]').forEach((btn) => {
    btn.addEventListener('click', () => {
      elTonightModal.classList.add('hidden');
      openCanopyShutters(true);
      selectDestination(btn.getAttribute('data-ts-fly'), true, true);
    });
  });

  elTonightModal.classList.remove('hidden');
}

// ============================================================================
// 6. MODE SWITCHING, DESTINATION SELECTION & SOLAR FOCUS
// ============================================================================
function setAppMode(mode) {
  if (state.landed) exitSurfaceLanding();
  if (mode !== 'scale') setCosmicAuto(false);
  camera.clearViewOffset();
  elCallout.classList.remove('is-visible');
  if (mode === 'scale') activeCosmicLmId = '';
  state.appMode = mode;
  document.body.dataset.mode = mode;
  elFacts.classList.add('hidden');
  story.classList.toggle('hidden', mode !== 'scale');
  byId('camera-section').classList.toggle('hidden', mode !== 'flight');
  byId('btn-facts').classList.toggle('hidden', mode !== 'flight');
  const isF = mode === 'flight', isS = mode === 'solar', isC = mode === 'scale';

  flightCtrl.group.visible = isF;
  orreryCtrl.group.visible = isS;
  cosmicCtrl.group.visible = isC;
  skyBackdrop.visible = true;

  document.getElementById('orrery-labels').classList.toggle('hidden', !isS);
  document.getElementById('cosmic-labels').classList.toggle('hidden', !isC);
  document.getElementById('flight-controls').classList.toggle('hidden', !isF);
  document.getElementById('solar-controls').classList.toggle('hidden', !isS);
  document.getElementById('scale-controls').classList.toggle('hidden', !isC);
  elQuickBar.classList.toggle('hidden', !isF);
  elStoryCard.classList.toggle('hidden', !isF);

  [['mode-flight', isF], ['mode-solar', isS], ['mode-scale', isC]].forEach(([id, on]) => {
    byId(id).classList.toggle('is-active', on);
    byId(id).setAttribute('aria-pressed', String(on));
  });

  updateLandButton();

  if (isS) {
    setZoom(1.0);
    elBtnSpecial.classList.add('hidden');
    elCanopyTint.style.opacity = '0';
    elScalePill.textContent = 'SOLAR SYSTEM 3D';
    focusSolarBody(null);
    state.orreryDist = state.orreryTargetDist;
    state.orreryLook.set(0,0,0);
  } else if (isC) {
    setZoom(1.0);
    elBtnSpecial.classList.add('hidden');
    elCanopyTint.style.opacity = '0';
    elScalePill.textContent = 'POWERS OF 10';
    elFacts.classList.add('hidden');
  } else {
    const d = DEST_MAP[state.destId];
    elScalePill.textContent = d.id === 'moon' ? 'TRUE 1:1 SCALE' : (d.tier === 'universe' ? 'SPACE WARP' : 'ORBITAL FLIGHT');
    if (d.specialBtn) elBtnSpecial.classList.remove('hidden');
  }
}

function selectDestination(id, autoStart = false, fastArrival = false) {
  const d = DEST_MAP[id];
  if (!d) return;
  if (state.landed) exitSurfaceLanding();
  audio.playUiClick(620);
  state.destId = id;
  state.playing = autoStart;
  visitedWorlds.add(id);
  state.specialActive = false;
  state.orbitTourAngle = 0; // Prevents ANY camera snap/blink on arrival!
  elBtnSpecial.classList.remove('is-active');
  state.targetYawOff = 0;
  state.targetPitchOff = 0;
  setZoom(1.0);

  flightCtrl.buildDestination(id, getPortraitPad());
  updateBoardingPass(d);

  state.progress = fastArrival ? 0.87 : 0.0;
  smoothLook.copy(fastArrival ? DEST_POS : EARTH_POS);
  elSlider.value = String(Math.round(state.progress * 1000));
  setAppMode('flight');

  if (d.specialBtn) {
    elBtnSpecial.textContent = d.specialBtn;
    elBtnSpecial.classList.remove('hidden');
  } else {
    elBtnSpecial.classList.add('hidden');
  }

  if (autoStart) {
    state.playing = true;
    elDestModal.classList.add('hidden');
  }
  elPlay.textContent = state.playing ? 'Pause' : (d.tier === 'universe' ? 'Engage Warp' : 'Begin Transit');
  renderQuickWorlds();
  renderDestGrid();
  updateLandButton();
  showCallout(fastArrival ? `APPROACHING ${d.name.toUpperCase()}` : `COURSE LOCKED → ${d.name.toUpperCase()}`);
}

function focusSolarBody(id) {
  state.orreryFocusId = id;
  document.querySelectorAll('.solar-pill').forEach((p) => {
    p.classList.toggle('is-active', p.getAttribute('data-body') === id);
  });
  const pad = getPortraitPad();
  if (!id) {
    // Fit Pluto at aphelion, including the narrow axis in portrait.
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(24));
    state.orreryTargetDist = (state.orreryTrueAU ? 2440 : 460) / (halfHeight * Math.min(1, camera.aspect));
    elPhase.textContent = state.orreryTrueAU ? 'AU spacing' : 'Compact orbits';
    elTele.textContent = 'Planets enlarged · Tap a planet to focus';
    document.getElementById('fact-fly-row').classList.add('hidden');
    elFacts.classList.add('hidden');
    return;
  }

  const info = orreryCtrl.getBodyReadout(id, state.orrerySimDays);
  if (!info) return;
  const { body, dest, earthStr } = info;
  audio.playUiClick(520);
  const zoomMult = { jupiter: 8, saturn: 6.6, earth: 6.5 }[id] || 4.5;
  state.orreryTargetDist = Math.max(12, body.r * zoomMult * Math.min(1.45, pad));
  elPhase.textContent = `Observatory · ${body.name}`;
  elTele.textContent = `${earthStr} · Orbit ${body.velKmS} km/s`;

  document.getElementById('fact-kicker').textContent = 'Simulated orbit';
  document.getElementById('fact-heading').textContent = `${body.name} — ${body.distText}`;
  document.getElementById('fact-body').textContent = dest ? dest.desc : '';
  document.getElementById('fact-meta').textContent = `${earthStr} · Light-time from Sun: ${body.lightText}`;
  document.getElementById('fact-fly-row').classList.remove('hidden');
  document.getElementById('btn-fly-focused').textContent = `Launch Flight to ${body.name} →`;
  elFacts.classList.remove('hidden');
}

function setCosmicAuto(on) {
  if (!on && !state.shuttersOpened) cosmicCtrl.lastTarget = null;
  if (on) {
    if (state.targetCosmicExp >= lastStop.exp) changeDirection(-1);
    if (state.targetCosmicExp <= firstStop.exp) changeDirection(1);
    state.followScale = true;
  }
  state.cosmicAuto = on;
  elCosmicAuto.setAttribute('aria-pressed', String(on));
  elCosmicAuto.textContent = on ? 'Pause' : 'Play';
  elCosmicAuto.style.background = on ? 'var(--brass)' : 'var(--ivory)';
}

function openCanopyShutters(silent = false) {
  if (state.shuttersOpened) return;
  state.shuttersOpened = true;
  byId('top-bar').inert = byId('bottom-wrap').inert = false;
  byId('shutter-wrap').inert = true;
  camera.clearViewOffset();
  updateSunAngle();
  viewport.tabIndex = -1;
  viewport.focus({preventScroll:true});
  state.zoom = 1.18;
  state.targetZoom = 1.0;
  document.getElementById('shutter-wrap').classList.add('shutters-open');
  audio.playShutterWhoosh();
  if (!silent) showCallout('Drag to look around · Pinch or scroll to zoom');
}

function toggleRedLightMode() {
  state.redLightOn = !state.redLightOn;
  document.documentElement.dataset.night = state.redLightOn ? 'on' : 'off';
  const btn = document.getElementById('btn-redlight');
  btn.textContent = state.redLightOn ? 'Red-Light Night Mode: On (R)' : 'Red-Light Night Mode: Off (R)';
  btn.classList.toggle('is-on', state.redLightOn);
  showCallout(state.redLightOn ? 'RED-LIGHT NIGHT VISION ACTIVE · DARK-ADAPTED HUD' : 'STANDARD OBSERVATORY LIGHTING RESTORED');
}

function setClean(hide) {
  state.uiHidden = hide;
  byId('top-bar').inert = byId('bottom-wrap').inert = story.inert = hide;
  story.classList.toggle('ui-hidden', hide);
  if (hide) setControlsMenu(false);
  document.getElementById('top-bar').classList.toggle('ui-hidden', hide);
  document.getElementById('bottom-wrap').classList.toggle('ui-hidden', hide);
  elStoryCard.classList.toggle('ui-hidden', hide);
  if (hide) elFacts.classList.add('hidden');
  document.getElementById('btn-restore-ui').classList.toggle('hidden', !hide);
}

// ============================================================================
// 7. WIRE ALL INTERACTIONS, SIGNATURE VOYAGES & GESTURES
// ============================================================================
byId('home').onclick = () => {
  setControlsMenu(false);
  setClean(false);
  if (state.landed) exitSurfaceLanding();
  if (location.hash === '#cosmic-zoom') history.replaceState(null,'',location.pathname + location.search);
  state.shuttersOpened = false;
  state.camMode = 'director';
  document.querySelectorAll('.cam-dir-btn').forEach(b => b.classList.toggle('is-active', b.dataset.cam === 'director'));
  state.yawOff = state.pitchOff = 0;
  selectDestination('moon');
  elCallout.classList.remove('is-visible');
  byId('top-bar').inert = byId('bottom-wrap').inert = true;
  byId('shutter-wrap').inert = false;
  byId('shutter-wrap').classList.remove('shutters-open');
  byId('shutter-hud').scrollTop = 0;
  byId('btn-open-shutters').focus({preventScroll:true});
};
byId('btn-open-shutters').onclick = () => openCanopyShutters(false);

document.querySelectorAll('.voyage-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const dest = chip.getAttribute('data-launch');
    const mode = chip.getAttribute('data-launch-mode');
    openCanopyShutters(true);
    if (mode === 'scale') {
      setAppMode('scale');
      state.cosmicExp = -3.50;
      state.targetCosmicExp = firstStop.exp;
      state.cosmicPitch = 0.92;
      cosmicCtrl.lastTarget = null;
      changeDirection(1);
      setCosmicAuto(true);
      state.cosmicYaw = 0.42;
    } else if (dest) {
      selectDestination(dest, true, dest !== 'moon');
    }
  });
});

document.getElementById('btn-enter-solar').addEventListener('click', () => {
  openCanopyShutters(true);
  setAppMode('solar');

});
document.getElementById('btn-enter-tonight').addEventListener('click', () => {
  openCanopyShutters(true);
  openTonightsSkyModal();
});

byId('look-horizon').onclick = () => {
  state.targetPitchOff = 0;
  state.targetYawOff = Math.round(state.yawOff / (2 * Math.PI)) * 2 * Math.PI;
  setZoom(1);
};
byId('look-sky').onclick = () => {
  const {x,y,z} = landingCtrl.skyWorld.position;
  const yaw = Math.atan2(-x, -z);
  state.targetYawOff = yaw + Math.round((state.yawOff - yaw) / (2 * Math.PI)) * 2 * Math.PI;
  state.targetPitchOff = Math.atan2(y - 2.8, Math.hypot(x,z));
  setZoom(({moon:3.2,mars:5,jupiter:1,saturn:1.1})[state.destId]);
};

elBtnLand.addEventListener('click', () => {
  if (state.landed) exitSurfaceLanding();
  else enterSurfaceLanding();
});

document.getElementById('mode-flight').addEventListener('click', () => { setControlsMenu(false); audio.playUiClick(); setAppMode('flight'); });
document.getElementById('mode-solar').addEventListener('click', () => { setControlsMenu(false); audio.playUiClick(); setAppMode('solar'); });
document.getElementById('mode-scale').addEventListener('click', () => { setControlsMenu(false); audio.playUiClick(); setAppMode('scale'); });

elControlsBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  setControlsMenu(elControlsPop.classList.contains('hidden'));
});
document.addEventListener('click', (e) => {
  if (!elControlsPop.classList.contains('hidden') && !elControlsPop.contains(e.target) && !elControlsBtn.contains(e.target)) {
    setControlsMenu(false);
  }
});

function hopWorld(delta) {
  const idx = DESTINATIONS.findIndex((d) => d.id === state.destId);
  const next = DESTINATIONS[(idx + delta + DESTINATIONS.length) % DESTINATIONS.length];
  selectDestination(next.id, true, next.id !== 'moon');
}
document.getElementById('btn-prev-world').addEventListener('click', () => hopWorld(-1));
document.getElementById('btn-next-world').addEventListener('click', () => hopWorld(1));

document.getElementById('btn-destinations').addEventListener('click', openDestinationsModal);
document.getElementById('btn-close-destinations').addEventListener('click', () => elDestModal.classList.add('hidden'));
elDestModal.addEventListener('click', (e) => { if (e.target === elDestModal) elDestModal.classList.add('hidden'); });
document.getElementById('btn-surprise-warp').addEventListener('click', () => {
  const pool = DESTINATIONS.filter((d) => d.id !== state.destId);
  const pick = pool[Math.floor(Math.random() * pool.length)];
  selectDestination(pick.id, true, true);
});
document.querySelectorAll('.dest-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    state.destFilter = tab.getAttribute('data-tier');
    document.querySelectorAll('.dest-tab').forEach((t) => t.classList.toggle('is-ivory', t === tab));
    renderDestGrid();
  });
});

document.getElementById('btn-tonight').addEventListener('click', openTonightsSkyModal);
document.getElementById('btn-orrery-tonight').addEventListener('click', openTonightsSkyModal);
document.getElementById('btn-close-tonight').addEventListener('click', () => elTonightModal.classList.add('hidden'));
elTonightModal.addEventListener('click', (e) => { if (e.target === elTonightModal) elTonightModal.classList.add('hidden'); });

document.querySelectorAll('.cam-dir-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.camMode = btn.getAttribute('data-cam');
    state.targetYawOff = 0; state.targetPitchOff = 0;
    document.querySelectorAll('.cam-dir-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
  });
});

document.getElementById('btn-bloom').addEventListener('click', (e) => {
  state.bloomOn = !state.bloomOn;
  e.currentTarget.textContent = state.bloomOn ? 'HDR Bloom: On' : 'HDR Bloom: Off';
  e.currentTarget.classList.toggle('is-on', state.bloomOn);
});
document.getElementById('btn-cupola').addEventListener('click', (e) => {
  state.cupolaOn = !state.cupolaOn;
  document.getElementById('cupola-overlay').classList.toggle('is-on', state.cupolaOn);
  e.currentTarget.textContent = state.cupolaOn ? 'Cupola: On' : 'Cupola: Off';
  e.currentTarget.classList.toggle('is-on', state.cupolaOn);
});
document.getElementById('btn-sound').addEventListener('click', (e) => {
  const on = audio.toggle();
  e.currentTarget.textContent = on ? 'Soundscape: On' : 'Soundscape: Off';
  e.currentTarget.classList.toggle('is-on', on);
});
document.getElementById('btn-redlight').addEventListener('click', toggleRedLightMode);
document.getElementById('btn-facts').addEventListener('click', () => {
  setControlsMenu(false);
  if (state.appMode === 'flight') updateBoardingPass(DEST_MAP[state.destId]);
  elFacts.classList.toggle('hidden');
});
document.getElementById('btn-close-facts').addEventListener('click', () => elFacts.classList.add('hidden'));
document.getElementById('btn-fly-focused').addEventListener('click', () => {
  const b = SOLAR_BODIES.find((x) => x.id === state.orreryFocusId);
  if (b) {
    elFacts.classList.add('hidden');
    selectDestination(b.destId, true, b.destId !== 'moon');
  }
});
document.getElementById('btn-clean').addEventListener('click', () => setClean(true));
document.getElementById('btn-restore-ui').addEventListener('click', () => setClean(false));

elPlay.addEventListener('click', () => {
  if (state.landed) { exitSurfaceLanding(); return; }
  if (state.progress >= 0.999) { state.progress = 0.0; state.orbitTourAngle = 0; }
  state.playing = !state.playing;
  elPlay.textContent = state.playing ? 'Pause' : (state.progress === 0 ? 'Begin Transit' : 'Resume');
});
elSlider.addEventListener('input', () => {
  if (state.landed) exitSurfaceLanding();
  state.progress = parseFloat(elSlider.value) / 1000;
  if (state.progress === 1) state.playing = false;
  elPlay.textContent = state.playing ? 'Pause' : (state.progress >= 0.999 ? 'Replay' : 'Resume');
});
document.querySelectorAll('.stage-jump').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (state.landed) exitSurfaceLanding();
    state.progress = parseFloat(btn.getAttribute('data-jump')) / 1000;
    elSlider.value = String(Math.round(state.progress * 1000));
    elSlider.dispatchEvent(new Event('input'));
    state.targetYawOff = 0; state.targetPitchOff = 0;
    setZoom(state.progress >= 0.999 && state.destId === 'moon' ? 2.6 : 1.0);
  });
});
document.querySelectorAll('.pace-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.pace = btn.getAttribute('data-pace');
    elSpeedBadge.textContent = btn.textContent;
    document.querySelectorAll('.pace-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
  });
});
elSunSlider.addEventListener('input', () => { state.sunAngleDeg = parseFloat(elSunSlider.value); updateSunAngle(); });
elZoomSlider.addEventListener('input', () => setZoom(parseFloat(elZoomSlider.value)));
elBtnSpecial.addEventListener('click', () => {
  state.specialActive = !state.specialActive;
  elBtnSpecial.classList.toggle('is-active', state.specialActive);
  flightCtrl.toggleSpecial(state.specialActive);
  if (state.destId === 'sun') setZoom(state.specialActive ? 2.6 : 1.0);
  if (state.destId === 'sgra') setZoom(state.specialActive ? 1.8 : 1.0);
});

elOrreryDate.onchange = () => {
  if (!elOrreryDate.value || !elOrreryDate.validity.valid) {
    elOrreryDate.value = new Date(Date.UTC(2000,0,1,12) + state.orrerySimDays*86400000).toISOString().slice(0,10);
    return;
  }
  state.orrerySimDays = getLiveDaysSinceJ2000(new Date(elOrreryDate.value + 'T12:00:00Z'));
  document.querySelector('[data-rate="paused"]').click();
};
document.querySelectorAll('.orrery-rate-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.orreryRate = btn.getAttribute('data-rate');
    document.querySelectorAll('.orrery-rate-btn').forEach((b) => b.classList.toggle('is-ivory', b === btn));
  });
});
document.getElementById('btn-orrery-scale').addEventListener('click', (e) => {
  state.orreryTrueAU = !state.orreryTrueAU;
  e.currentTarget.textContent = state.orreryTrueAU ? 'AU spacing' : 'Compact orbits';
  orreryCtrl.rebuildOrbitLines(state.orreryTrueAU);
  focusSolarBody(state.orreryFocusId);
  showCallout(state.orreryTrueAU ? 'TRUE AU SCALE · REAL PLANETARY GAPS' : 'ORRERY SCALE · COMPRESSED SPACING, REAL KEPLERIAN PERIODS');
});
document.getElementById('btn-orrery-today').addEventListener('click', () => {
  state.orrerySimDays = getLiveDaysSinceJ2000();
  state.orreryRate = 'realtime';
  elOrreryDate.value = new Date().toISOString().slice(0,10);
  document.querySelectorAll('.orrery-rate-btn').forEach((b) => b.classList.toggle('is-ivory', b.getAttribute('data-rate') === 'realtime'));
  showCallout('EPHEMERIS RESET TO LIVE REAL-TIME POSITIONS');
});
document.getElementById('btn-orrery-overview').addEventListener('click', () => focusSolarBody(null));

elCosmicAuto.addEventListener('click', () => setCosmicAuto(!state.cosmicAuto));
elCosmicSlider.addEventListener('input', () => {
  if (state.cosmicAuto) setCosmicAuto(false);
  state.followScale = true;
  state.targetCosmicExp = parseFloat(elCosmicSlider.value);
});

const activePtrs = new Map();
let lastPinchDist = 0, lx = 0, ly = 0;

viewport.addEventListener('pointerdown', (e) => {
  activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  viewport.setPointerCapture(e.pointerId);
  if (activePtrs.size === 1) { lx = e.clientX; ly = e.clientY; }
  else if (activePtrs.size === 2) {
    const pts = [...activePtrs.values()];
    lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }
});

viewport.addEventListener('pointermove', (e) => {
  if (!activePtrs.has(e.pointerId)) return;
  activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (activePtrs.size === 2) {
    const pts = [...activePtrs.values()];
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    if (lastPinchDist > 5) {
      const ratio = dist / lastPinchDist;
      if (state.appMode === 'flight') setZoom(state.targetZoom * ratio);
      else if (state.appMode === 'solar') state.orreryTargetDist = Math.max(8, Math.min(22000, state.orreryTargetDist / ratio));
      else {
        if (state.cosmicAuto) setCosmicAuto(false);
        state.targetCosmicExp = Math.max(-3.50, Math.min(lastStop.exp, state.targetCosmicExp - (ratio - 1) * 3.5));
      }
    }
    lastPinchDist = dist;
    return;
  }
  const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
  if (state.appMode === 'flight') {
    const s = 0.0034 / Math.sqrt(state.zoom);
    state.targetYawOff += dx * s;
    state.targetPitchOff = Math.max(-1.1, Math.min(1.1, state.targetPitchOff + dy * s));
  } else if (state.appMode === 'solar') {
    state.orreryYaw -= dx * 0.0055;
    state.orreryPitch = Math.max(-1.35, Math.min(1.35, state.orreryPitch + dy * 0.0055));
  } else {
    if (state.cosmicAuto) setCosmicAuto(false);
    state.followScale = false;
    state.cosmicYaw -= dx * 0.005;
    state.cosmicPitch = Math.max(0.10, Math.min(1.42, state.cosmicPitch + dy * 0.005));
  }
});

function endPtr(e) {
  activePtrs.delete(e.pointerId);
  if (activePtrs.size < 2) lastPinchDist = 0;
  if (activePtrs.size === 1) { const p0 = [...activePtrs.values()][0]; lx = p0.x; ly = p0.y; }
}
viewport.addEventListener('pointerup', endPtr);
viewport.addEventListener('pointercancel', endPtr);

viewport.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (state.appMode === 'flight') {
    setZoom(state.targetZoom + (e.deltaY > 0 ? -0.7 : 0.7));
  } else if (state.appMode === 'solar') {
    state.orreryTargetDist = Math.max(8, Math.min(22000, state.orreryTargetDist * (e.deltaY > 0 ? 1.12 : 0.89)));
  } else {
    if (state.cosmicAuto) setCosmicAuto(false);
    state.targetCosmicExp = Math.max(-3.50, Math.min(lastStop.exp, state.targetCosmicExp + (e.deltaY > 0 ? 0.30 : -0.30)));
  }
}, { passive: false });

window.addEventListener('keydown', (e) => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const k = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if ((k === ' ' || k === 'enter') && (tag === 'BUTTON' || tag === 'A')) return;
  if (k === 'escape') {
    elDestModal.classList.add('hidden');
    elTonightModal.classList.add('hidden');
    elFacts.classList.add('hidden');
    setControlsMenu(false);
    return;
  }
  if (!state.shuttersOpened && (k === 'enter' || k === ' ')) {
    e.preventDefault();
    openCanopyShutters(false);
    return;
  }
  if (!state.shuttersOpened || !elDestModal.classList.contains('hidden') || !elTonightModal.classList.contains('hidden')) return;
  if (state.appMode === 'scale') {
    if (k === 'arrowleft') stepStop(-1);
    if (k === 'arrowright') stepStop(1);
    if (k === ' ') { e.preventDefault(); elCosmicAuto.click(); }
  }
  if (k === 'h') setClean(!state.uiHidden);
  if (k === 'r') toggleRedLightMode();
  if (k === '[') hopWorld(-1);
  if (k === ']') hopWorld(1);
  if (k === ' ' && state.appMode === 'flight' && elDestModal.classList.contains('hidden')) {
    e.preventDefault();
    elPlay.click();
  }
});

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(renderRatio());
  renderer.setSize(w, h);
  post.resize(w, h, renderRatio());
  if (state.appMode === "solar") focusSolarBody(state.orreryFocusId);
});

// ============================================================================
// 8. INITIALIZE & MASTER RENDER LOOP
// ============================================================================
flightCtrl.buildDestination('moon', getPortraitPad());
updateBoardingPass(DEST_MAP.moon);
renderQuickWorlds();
renderSolarPills();
renderCosmicRail();
setAppMode("flight");
updateLandButton();

new ResizeObserver(([entry]) => {
  document.body.style.setProperty("--dock-height", entry.contentRect.height + "px");
}).observe(byId("bottom-wrap"));

let prevNow = performance.now();
const baseLookMat = new THREE.Matrix4();
const baseQuat = new THREE.Quaternion();
const offEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const offQuat = new THREE.Quaternion();
const lookPoint = new THREE.Vector3();
const smoothLook = new THREE.Vector3(0, 0, 0);
let lastStoryKey = '';

function getPaceDuration(d) {
  if (state.pace === 'cinema') return 90;
  if (state.pace === 'scenic') return 240;
  return d.scaleSec || 120;
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.max(0, Math.min(state.appMode === 'scale' ? .12 : .05, (now - prevNow) / 1000));
  prevNow = now;
  const portraitPad = getPortraitPad();
  const portraitBoost = Math.max(0, Math.min(1, (0.95 - camera.aspect) / 0.50)) * 12;

  let warpAmt = 0;
  if (!state.shuttersOpened) {
    // Frame the actual departure world behind the title, leaving the night side visible.
    const phone = innerWidth <= 680 && camera.aspect < 1;
    const diameter = phone ? Math.min(innerWidth * 1.10, innerHeight * .47) : Math.min(innerWidth * .56, innerHeight * .88);
    const focal = innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(23)));
    const dist = 24 * Math.hypot(1, 2 * focal / diameter);
    camera.position.set(.46, .23, .86).setLength(dist);
    camera.lookAt(EARTH_POS);
    camera.fov = 46;
    camera.setViewOffset(innerWidth, innerHeight, innerWidth * (phone ? -.08 : -.265), innerHeight * (phone ? .178 : .006), innerWidth, innerHeight);
    flightCtrl.syncSunDir(sunDir.set(-.65,.58,.18).normalize());
    flightCtrl.trajGroup.visible = false;
    skyBackdrop.position.copy(camera.position);
    if (!reducedMotion.matches) flightCtrl.update(dt, now, 0, false, camera.position, false);
    post.render(renderer, scene, camera, state.bloomOn, 0);
    return;
  }

  if (state.appMode === 'flight' && state.landed) {
    // PLAYABLE 3D SURFACE LANDING VIEW!
    state.yawOff += (state.targetYawOff - state.yawOff) * Math.min(1, dt * 8);
    state.pitchOff += (state.targetPitchOff - state.pitchOff) * Math.min(1, dt * 8);
    state.zoom += (state.targetZoom - state.zoom) * Math.min(1, dt * 8);
    landingCtrl.update(camera, state, dt, now);
    camera.fov = (56 + portraitBoost) / state.zoom;
    camera.updateProjectionMatrix();
  } else if (state.appMode === 'flight') {
    const d = DEST_MAP[state.destId];
    if (state.playing && state.progress < 1.0) {
      state.progress = Math.min(1.0, state.progress + dt / getPaceDuration(d));
      elSlider.value = String(Math.round(state.progress * 1000));
      if (state.progress >= 1.0) {
        state.playing = false;
        elPlay.textContent = 'Replay';
        const hint = LANDING_SITES[d.id] ? ' · CLICK LAND ON SURFACE TO TOUCH DOWN' : ' · DRAG TO LOOK AROUND OR SCROLL TO ZOOM';
        showCallout(`ARRIVED AT ${d.name.toUpperCase()}${hint}`);
      }
    }

    const p = state.progress;
    const camPos = flightCtrl.flightCurve.getPointAt(p);
    if (p < 0.004) {
      const f = 1.0 - smoothStep(0.0, 0.004, p);
      camPos.x += Math.sin(now * 0.00022) * 3.8 * f;
      camPos.y += Math.cos(now * 0.00017) * 1.8 * f;
    }
    // Smoothly ramped arrival orbit (ZERO snap/blink on Saturn or any planet!)
    if (d.id !== 'moon' && p > 0.94) {
      const orbitFade = smoothStep(0.94, 1.0, p);
      state.orbitTourAngle += dt * 0.12 * orbitFade;
      const r = (d.id === 'sun' ? 24 : (d.id === 'sgra' ? 20 : 15)) * orbitFade;
      camPos.x += Math.sin(state.orbitTourAngle) * r;
      camPos.y += Math.sin(state.orbitTourAngle * 0.7) * 3.5 * orbitFade;
    }
    flightCtrl.trajGroup.visible = !state.uiHidden && state.zoom < 3.0 && p < 0.94;
    camera.position.copy(camPos);

    warpAmt = flightCtrl.update(dt, now, p, state.playing, camPos, d.tier === 'universe');

    if (state.camMode === 'rear') {
      lookPoint.copy(EARTH_POS);
    } else if (state.camMode === 'forward') {
      lookPoint.copy(DEST_POS);
    } else {
      if (p < 0.24) {
        lookPoint.copy(EARTH_POS);
      } else if (d.id === 'moon' && p > 0.91) {
        const t = smoothStep(0.91, 0.99, p);
        lookPoint.copy(DEST_POS).lerp(EARTH_POS, t);
      } else {
        const t = smoothStep(0.24, 0.38, p);
        lookPoint.copy(EARTH_POS).lerp(DEST_POS, t);
      }
    }

    smoothLook.lerp(lookPoint, Math.min(1, dt * 6.5));
    state.yawOff += (state.targetYawOff - state.yawOff) * Math.min(1, dt * 8);
    state.pitchOff += (state.targetPitchOff - state.pitchOff) * Math.min(1, dt * 8);
    state.zoom += (state.targetZoom - state.zoom) * Math.min(1, dt * 8);

    baseLookMat.lookAt(camera.position, smoothLook, camera.up);
    baseQuat.setFromRotationMatrix(baseLookMat);
    offEuler.set(state.pitchOff, state.yawOff, 0, 'YXZ');
    offQuat.setFromEuler(offEuler);
    camera.quaternion.copy(baseQuat).multiply(offQuat);

    camera.fov = (46 + portraitBoost) / state.zoom;
    camera.updateProjectionMatrix();
    skyBackdrop.position.copy(camera.position);

    elCanopyTint.style.opacity = d.id === 'sun' ? String((smoothStep(0.75, 0.98, p) * 0.55).toFixed(2)) : '0';

    const remKm = Math.max(0, getDynamicRouteKm('earth', d.id) * (1.0 - p));
    elPhase.textContent = p < 0.08
      ? `Earth High Orbit · Next: ${d.short}`
      : p > 0.92
      ? `${d.name} · Orbital Vista`
      : `In Transit → ${d.name}`;
    elTele.textContent = p > 0.96
      ? `${d.sub} · ${d.lightText} from Earth`
      : `${formatCompactDist(remKm)} remaining · ${formatLightTimeFromKm(remKm)} · ${Math.round(p * 100)}%`;

    const secElapsed = Math.floor(p * getPaceDuration(d));
    const mm = String(Math.floor(secElapsed / 60)).padStart(2, '0');
    const ss = String(secElapsed % 60).padStart(2, '0');
    elClock.textContent = p < 0.02 ? 'LEO · T+00:00' : `MET · T+${mm}:${ss}`;

    if (d.chapters && d.chapters.length && state.shuttersOpened && !state.uiHidden && state.zoom < 3.0) {
      let ch = d.chapters[0];
      for (const c of d.chapters) { if (p >= c.p) ch = c; }
      const key = `${d.id}:${ch.kicker}`;
      if (key !== lastStoryKey) {
        lastStoryKey = key;
        elStoryKicker.textContent = ch.kicker;
        elStoryText.textContent = ch.text;
      }
      elStoryCard.classList.add('is-visible');
    } else {
      elStoryCard.classList.remove('is-visible');
    }
  } else if (state.appMode === 'solar') {

    camera.fov = 48 + portraitBoost;
    camera.updateProjectionMatrix();
    const simDate = orreryCtrl.update(state, camera, dt, portraitPad, state.uiHidden);
    skyBackdrop.position.copy(camera.position);
    if (state.orreryFocusId) {
      const {body, earthStr} = orreryCtrl.getBodyReadout(state.orreryFocusId, state.orrerySimDays);
      if (elTele.textContent !== earthStr) {
        elTele.textContent = earthStr;
        byId('fact-meta').textContent = earthStr + ' · Light from Sun in ' + body.lightText;
      }
    }
    flightCtrl.sunMat.uniforms.uTime.value = now * 0.001;
    const date = simDate.toISOString().slice(0, 10);
    if (date > elOrreryDate.max) {
      state.orrerySimDays = getLiveDaysSinceJ2000(new Date(elOrreryDate.max + 'T12:00:00Z'));
      document.querySelector('[data-rate="paused"]').click();
    }
    if (date <= elOrreryDate.max && document.activeElement !== elOrreryDate && date !== elOrreryDate.value) elOrreryDate.value = date;
  } else {
    camera.fov = 48 + portraitBoost;
    camera.updateProjectionMatrix();
    const wasPlaying = state.cosmicAuto;
    const { nearest, scaleInfo } = cosmicCtrl.update(state, camera, dt, now, portraitPad, state.uiHidden);
    if (wasPlaying && !state.cosmicAuto) {
      changeDirection(-state.direction);
      setCosmicAuto(false);
    }
    skyBackdrop.position.copy(camera.position);
    elCosmicSlider.value = state.targetCosmicExp;
    elCosmicSlider.setAttribute('aria-valuetext', scaleInfo.spanText);
    elCosmicLabel.textContent = scaleInfo.spanText + ' across';
    elCosmicMeta.textContent = scaleInfo.lightText;
    elPhase.textContent = 'Cosmic Zoom';
    elScalePill.textContent = '10^' + state.cosmicExp.toFixed(2) + ' km';
    if (nearest.id !== activeCosmicLmId) {
      const index = COSMIC_LANDMARKS.indexOf(nearest);
      const prev = COSMIC_LANDMARKS[index-1];
      const factor = prev && 10 ** (nearest.exp - prev.exp);
      const comparison = prev ? Number(factor.toPrecision(3)).toLocaleString('en-US') + '× the span of ' + prev.short : 'Drag to rotate · Pinch to zoom';
      elTele.textContent = comparison;
      activeCosmicLmId = nearest.id;
      back.disabled = index === 0;
      next.disabled = nearest === lastStop;
      chapter.textContent = String(index+1).padStart(2, '0') + ' / 20   ·   ' +
        (index < 5 ? 'Home' : index < 12 ? 'Solar System' : index < 16 ? 'Our galaxy' : 'Beyond the Milky Way');
      if (!reducedMotion.matches) {
        story.animate([{opacity:.38,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:440,easing:'ease-out'});
      }
      elCosmicName.textContent = nearest.name;
      elCosmicNote.textContent = nearest.note;
      const route = excursions[nearest.id];
      related.textContent = (route ? 'Fly to ' + DEST_MAP[route].short :
        index === 1 ? 'Tonight’s sky' : index < 5 ? 'Enter Earth orbit' : 'Explore orbits') + '  →';
      elCosmicRail.querySelectorAll('.cosmic-lm-pill').forEach((btn) => {
        const on = btn.getAttribute('data-id') === nearest.id;
        btn.classList.toggle('is-active', on);
        if (on && (state.cosmicAuto || Math.abs(nearest.exp - state.targetCosmicExp) < .85)) {
          btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      });
    }
  }

  audio.update({
    mode: state.appMode,
    destId: state.destId,
    progress: state.progress,
    playing: state.playing && state.appMode === 'flight',
    cosmicExp: state.cosmicExp,
    specialActive: state.specialActive
  });

  post.render(renderer, scene, camera, state.bloomOn, warpAmt);
}

requestAnimationFrame(animate);

// A shared voyage link opens straight into the journey. Audio remains opt-in.
function openLinkedVoyage() {
  if (location.hash !== '#cosmic-zoom') return;
  document.querySelector('[data-launch-mode="scale"]').click();
}
window.addEventListener('hashchange', openLinkedVoyage);
openLinkedVoyage();
