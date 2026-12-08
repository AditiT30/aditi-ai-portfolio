import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { terrainVert, terrainFrag, holoVert, holoFrag, trailVert, trailFrag } from './shaders.js'

gsap.registerPlugin(ScrollTrigger)

const V = THREE.Vector3
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const mobile = matchMedia('(max-width: 820px)').matches
const ICE = new THREE.Color('#cfe6f2')
const RED = new THREE.Color('#ff3b2f')
const BG = new THREE.Color('#06080a')
const $ = s => document.querySelector(s)

/* seeded random, so every visitor sees the same world */
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647 }
const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r())

/* ---------- renderer, scene, camera ---------- */
const canvas = $('#gl')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.3 : 1.75))
renderer.setClearColor(BG, 1)
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 900)
const composer = new EffectComposer(renderer)
composer.addPass(new RenderPass(scene, camera))
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.45, 0.62)
composer.addPass(bloom)
composer.addPass(new OutputPass())

function resize() {
  const w = innerWidth, h = innerHeight
  renderer.setSize(w, h, false)
  composer.setSize(w, h)
  camera.aspect = w / h
  camera.fov = w < 700 ? 58 : 45
  camera.updateProjectionMatrix()
  measure()
}

/* ---------- terrain: ridged noise with contour lines, drawn on the GPU ---------- */
const seg = mobile ? 160 : 256
const tGeo = new THREE.PlaneGeometry(520, 520, seg, seg)
tGeo.rotateX(-Math.PI / 2)
tGeo.translate(0, 0, -90)
const tUni = {
  uBg: { value: BG }, uLine: { value: ICE }, uRed: { value: RED },
  uScan: { value: new V(55, 0, -75) }, uScanR: { value: 0 }, uScanW: { value: 2.2 },
  uCam: { value: new V() }, uFogNear: { value: 60 }, uFogFar: { value: 260 }, uTime: { value: 0 }
}
const terrain = new THREE.Mesh(tGeo, new THREE.ShaderMaterial({ vertexShader: terrainVert, fragmentShader: terrainFrag, uniforms: tUni }))
scene.add(terrain)

/* ---------- holographic drone that breaks into the parts of a trusted AI product ---------- */
const holoMats = []
function holoMat(color) {
  const m = new THREE.ShaderMaterial({
    vertexShader: holoVert, fragmentShader: holoFrag, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: color.clone() }, uTime: { value: 0 }, uAlpha: { value: 1 } }
  })
  holoMats.push(m); return m
}
const edgeMats = []
function part(geo, color = ICE) {
  const g = new THREE.Group()
  g.add(new THREE.Mesh(geo, holoMat(color)))
  const em = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false })
  edgeMats.push(em)
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), em))
  return g
}
const drone = new THREE.Group()
drone.position.set(0, 30, 0)
scene.add(drone)
const frame = new THREE.Group(); drone.add(frame)
frame.add(part(new THREE.CylinderGeometry(1.05, 1.25, 0.5, 6)))
const rotors = []
for (let i = 0; i < 4; i++) {
  const a = Math.PI / 4 + i * Math.PI / 2, x = Math.cos(a) * 2.1, z = Math.sin(a) * 2.1
  const arm = part(new THREE.BoxGeometry(0.16, 0.12, 2.3)); arm.position.set(x / 2, 0, z / 2); arm.rotation.y = -a + Math.PI / 2; frame.add(arm)
  const motor = part(new THREE.CylinderGeometry(0.26, 0.3, 0.34, 16)); motor.position.set(x, 0.12, z); frame.add(motor)
  const ring = part(new THREE.TorusGeometry(0.95, 0.025, 6, 48)); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.32, z); frame.add(ring)
  const rotor = new THREE.Group(); rotor.position.set(x, 0.34, z); frame.add(rotor)
  rotor.add(part(new THREE.BoxGeometry(1.7, 0.02, 0.13)))
  rotors.push(rotor)
}
/* the five exploding pieces, each mapped to a principle */
const pieces = [
  { geo: new THREE.SphereGeometry(0.62, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), at: [0, 0.25, 0], dir: [0, 2.2, 0.2], color: ICE, label: 'LLM agent · proposes' },
  { geo: new THREE.TorusGeometry(1.55, 0.05, 8, 64), rot: [Math.PI / 2, 0, 0], at: [0, 0, 0], dir: [-2.4, 1.1, 0.4], color: RED, label: 'Rule engine · verifies', red: true },
  { geo: new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6), at: [0.55, 0.85, -0.55], dir: [2.2, 1.9, -0.6], color: ICE, label: 'Human approval · confirms' },
  { geo: new THREE.BoxGeometry(1.0, 0.34, 1.3), at: [0, -0.45, 0], dir: [0, -2.1, 0], color: ICE, label: 'Audit log · records' },
  { geo: new THREE.SphereGeometry(0.3, 18, 12), at: [0, -0.42, 1.35], dir: [0.4, -0.9, 2.4], color: ICE, label: 'Context · RAG + knowledge graph' }
]
pieces.forEach(p => {
  p.g = part(p.geo, p.color)
  if (p.rot) p.g.rotation.set(...p.rot)
  p.base = new V(...p.at); p.d = new V(...p.dir)
  p.g.position.copy(p.base); drone.add(p.g)
})
const metricsAnchor = new THREE.Object3D(); metricsAnchor.position.set(1.5, 0.4, 1.5); frame.add(metricsAnchor)
drone.scale.setScalar(1.1)

/* labels projected from 3D every frame */
const tagWrap = $('#tags')
const tags = [...pieces.map(p => ({ obj: p.g, text: p.label, red: p.red })), { obj: metricsAnchor, text: 'Metrics · measure trust' }]
tags.forEach(t => {
  t.el = document.createElement('div'); t.el.className = 'tag' + (t.red ? ' red' : '')
  t.el.innerHTML = '<i></i><span></span>'; t.el.lastChild.textContent = t.text; tagWrap.appendChild(t.el)
})

/* ---------- mission 01: three proposed routes ---------- */
const R = new V(-65, 0, -45)
const routeDefs = [
  { pts: [[-26, 22, 16], [-12, 27, 2], [4, 24, -4], [24, 22, -16]], info: 'Route A · 4.2 km · battery reserve 31% · assumes wind 12 km/h', ok: true },
  { pts: [[-26, 22, 16], [-8, 20, 18], [10, 19, 6], [24, 22, -16]], info: 'Route B · 3.6 km · battery reserve 18% · below the 25% rule', ok: false },
  { pts: [[-26, 22, 16], [-20, 30, -10], [6, 31, -22], [24, 22, -16]], info: 'Route C · 5.1 km · battery reserve 27% · wind unknown, asks you first', ok: true }
]
const routes = routeDefs.map(d => {
  const curve = new THREE.CatmullRomCurve3(d.pts.map(p => new V(...p).add(R)))
  const pts = curve.getPoints(160), pos = [], t = []
  pts.forEach((p, i) => { pos.push(p.x, p.y, p.z); t.push(i / 160) })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1))
  const m = new THREE.ShaderMaterial({
    vertexShader: trailVert, fragmentShader: trailFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: ICE.clone() }, uAlpha: { value: 0 }, uDash: { value: 1 }, uTime: { value: 0 }, uProg: { value: 1 } }
  })
  const line = new THREE.Line(g, m); scene.add(line)
  return { ...d, curve, m }
})
const token = new THREE.Mesh(new THREE.OctahedronGeometry(0.9), new THREE.MeshBasicMaterial({ color: RED, transparent: true }))
scene.add(token)
const padGeo = new THREE.RingGeometry(2.2, 2.6, 6); padGeo.rotateX(-Math.PI / 2)
const padA = new THREE.Mesh(padGeo, new THREE.MeshBasicMaterial({ color: ICE, transparent: true, side: THREE.DoubleSide })); padA.position.copy(routes[0].curve.getPoint(0)); scene.add(padA)
const padB = padA.clone(); padB.material = padA.material.clone(); padB.position.copy(routes[0].curve.getPoint(1)); scene.add(padB)
let routeSel = 0, routeApproved = -1

/* ---------- mission 02: swarm with live mesh links ---------- */
const S = { c: new V(55, 24, -75), base: new V(55, 15, -52) }
const N = mobile ? 24 : 36
const sr = rng(11)
const birds = Array.from({ length: N }, () => ({
  p: new V((sr() - .5) * 40, (sr() - .5) * 6, (sr() - .5) * 40).add(S.c),
  v: new V(sr() - .5, 0, sr() - .5).normalize().multiplyScalar(7)
}))
const chevGeo = new THREE.ConeGeometry(0.45, 1.5, 3); chevGeo.rotateX(Math.PI / 2)
const swarmMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 1, color: 0xaab4ba })
const swarm = new THREE.InstancedMesh(chevGeo, swarmMat, N)
swarm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3)
scene.add(swarm)
const linkPos = new Float32Array(N * N * 3)
const linkGeo = new THREE.BufferGeometry(); linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3))
const linkMat = new THREE.LineBasicMaterial({ color: ICE, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })
const links = new THREE.LineSegments(linkGeo, linkMat); scene.add(links)
const baseRing = new THREE.Mesh(new THREE.RingGeometry(5.5, 6, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: RED, transparent: true, side: THREE.DoubleSide }))
baseRing.position.copy(S.base); scene.add(baseRing)
let jam = false, jamT = 0
const dummy = new THREE.Object3D(), fwd = new V(0, 0, 1)

/* ---------- mission 03: 300 seeded Monte Carlo flights ---------- */
const M = new V(-35, 0, -150)
const mcMat = new THREE.ShaderMaterial({
  vertexShader: trailVert.replace('attribute float aT;', 'attribute float aT; attribute float aFail; varying float vFail;').replace('vT = aT;', 'vT = aT; vFail = aFail;'),
  fragmentShader: trailFrag.replace('varying float vT;', 'varying float vT; varying float vFail; uniform vec3 uFailColor;').replace('vec3 col = uColor;', 'vec3 col = mix(uColor, uFailColor, vFail);').replace('float a = uAlpha;', 'float a = uAlpha * mix(0.05, 0.4, vFail);'),
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uColor: { value: ICE.clone() }, uFailColor: { value: RED.clone() }, uAlpha: { value: 0 }, uDash: { value: 0 }, uTime: { value: 0 }, uProg: { value: 0 } }
})
const mc = new THREE.LineSegments(new THREE.BufferGeometry(), mcMat); scene.add(mc)
const STEPS = 36, RUNS = 300
let mcThreshold = null, mcSeed = 7, mcPassed = 0
function buildRuns(seed) {
  const r = rng(seed), start = new V(-32, 20, 6).add(M), goal = new V(32, 20, -6).add(M)
  const runs = []
  for (let k = 0; k < RUNS; k++) {
    let dx = 0, dz = 0, dy = 0; const pts = []
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS
      dx += gauss(r) * 0.55 * t; dz += gauss(r) * 0.55 * t; dy += gauss(r) * 0.25 * t
      const p = start.clone().lerp(goal, t); p.y += Math.sin(t * Math.PI) * 9 + dy * 2; p.x += dx * t * 4; p.z += dz * t * 6
      pts.push(p)
    }
    runs.push({ pts, dev: Math.hypot(dx, dz) })
  }
  if (mcThreshold === null) mcThreshold = [...runs.map(x => x.dev)].sort((a, b) => a - b)[Math.floor(RUNS * 0.87)]
  const pos = [], ts = [], fail = []; mcPassed = 0
  runs.forEach(run => {
    const f = run.dev > mcThreshold ? 1 : 0; if (!f) mcPassed++
    for (let i = 0; i < STEPS; i++) {
      const a = run.pts[i], b = run.pts[i + 1]
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z); ts.push(i / STEPS, (i + 1) / STEPS); fail.push(f, f)
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aT', new THREE.Float32BufferAttribute(ts, 1))
  g.setAttribute('aFail', new THREE.Float32BufferAttribute(fail, 1))
  mc.geometry.dispose(); mc.geometry = g
}
buildRuns(mcSeed)
const goalRing = baseRing.clone(); goalRing.material = baseRing.material.clone(); goalRing.material.color = ICE.clone(); goalRing.position.copy(new V(32, 20, -6).add(M)); scene.add(goalRing)

/* ---------- mission 04: message mesh with priority lanes ---------- */
const Mn = new V(60, 0, -165)
const mr = rng(5)
const nodes = Array.from({ length: 14 }, () => new V((mr() - .5) * 56, 14 + mr() * 12, (mr() - .5) * 40).add(Mn))
const edges = []
nodes.forEach((a, i) => {
  nodes.map((b, j) => [j, a.distanceTo(b)]).filter(x => x[0] !== i).sort((x, y) => x[1] - y[1]).slice(0, 3)
    .forEach(([j]) => { if (!edges.some(e => (e[0] === i && e[1] === j) || (e[0] === j && e[1] === i))) edges.push([i, j]) })
})
const meshLineGeo = new THREE.BufferGeometry().setFromPoints(edges.flatMap(([i, j]) => [nodes[i], nodes[j]]))
const meshLineMat = new THREE.LineBasicMaterial({ color: ICE, transparent: true, opacity: 0, depthWrite: false })
scene.add(new THREE.LineSegments(meshLineGeo, meshLineMat))
const nodeMat = new THREE.MeshBasicMaterial({ color: ICE, transparent: true, opacity: 0 })
nodes.forEach(n => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), nodeMat); m.position.copy(n); scene.add(m) })
const PMAX = 420
const pkt = Array.from({ length: PMAX }, () => ({ on: false }))
const pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3)
const pGeo = new THREE.BufferGeometry()
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3))
const dot = document.createElement('canvas'); dot.width = dot.height = 32
{ const c = dot.getContext('2d'), g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.4, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32) }
const pMat = new THREE.PointsMaterial({ size: 1.3, map: new THREE.CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })
scene.add(new THREE.Points(pGeo, pMat))
let flood = false, ctrlDelivered = 0, teleShed = 0, ctrlTimer = 0
function spawn(type) {
  const p = pkt.find(x => !x.on); if (!p) { if (type === 'tele') teleShed++; return }
  const e = edges[Math.floor(Math.random() * edges.length)]
  Object.assign(p, { on: true, type, e, t: 0, rev: Math.random() < .5, sp: type === 'ctrl' ? 0.9 : 0.35 + Math.random() * 0.3 })
}

/* ---------- chapters and camera path ---------- */
const sections = [...document.querySelectorAll('.ch')]
const K = {
  hero: [[-2, 32.5, 17], [-5.6, 28.4, 0]],
  anatomy: [[11, 34.5, 17], [6.2, 29.2, 0]],
  routes: [[-52, 64, 14], [-77, 18, -46]],
  swarm: [[44, 42, -36], [67, 20, -76]],
  montecarlo: [[-30, 66, -84], [-46, 16, -152]],
  mesh: [[52, 48, -122], [75, 18, -166]],
  projects: [[0, 110, -40], [0, 0, -230]],
  toolkit: [[-30, 90, -110], [40, 0, -280]],
  home: [[-2, 33.5, 17], [-5.6, 28.2, 0]]
}
if (mobile) Object.assign(K, {
  hero: [[0, 33, 22], [0, 25.5, 0]],
  anatomy: [[2, 35, 24], [0, 25, 0]],
  home: [[0, 33.5, 22], [0, 25.5, 0]]
})
const keys = sections.map(s => K[s.dataset.ch])
let centers = []
function measure() { centers = sections.map(s => s.offsetTop + s.offsetHeight / 2) }
const camPos = new V(...K.hero[0]), camTgt = new V(...K.hero[1])
const wantPos = new V(), wantTgt = new V()
let chapterF = 0

function chapterFloat() {
  const y = scrollY + innerHeight / 2
  if (y <= centers[0]) return 0
  for (let i = 0; i < centers.length - 1; i++) {
    if (y < centers[i + 1]) { const f = (y - centers[i]) / (centers[i + 1] - centers[i]); return i + f * f * (3 - 2 * f) }
  }
  return centers.length - 1
}
const weight = name => {
  let w = 0
  sections.forEach((s, i) => { if (s.dataset.ch === name) w = Math.max(w, 1 - Math.min(1, Math.abs(chapterF - i) * 1.4)) })
  return w
}

/* ---------- HUD ---------- */
const hudChapter = $('#hudChapter'), hudAlt = $('#hudAlt'), hudPct = $('#hudPct'), hudBar = $('#hudBar'), hudLink = $('#hudLink')
let lastLabel = ''

/* ---------- interactions ---------- */
const fnv = s => { let h = 0x811c9dc5; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return (h >>> 0).toString(16).padStart(8, '0') }
document.querySelectorAll('#tryRoutes .seg button').forEach(b => b.addEventListener('click', () => {
  routeSel = +b.dataset.r; routeApproved = -1
  document.querySelectorAll('#tryRoutes .seg button').forEach(x => x.setAttribute('aria-pressed', x === b))
  $('#routeInfo').textContent = routes[routeSel].info
}))
$('#approveRoute').addEventListener('click', () => {
  const r = routes[routeSel]
  if (!r.ok) { $('#routeInfo').textContent = 'Blocked by rule: battery reserve under 25%. The copilot cannot override it.'; return }
  routeApproved = routeSel
  $('#routeInfo').textContent = `Approved by you · recorded in the audit log as #${fnv(r.info + Date.now())}`
})
$('#jamBtn').addEventListener('click', e => {
  jam = !jam; jamT = 0; e.currentTarget.setAttribute('aria-pressed', jam); e.currentTarget.textContent = jam ? 'Restore the link' : 'Jam the link'
  hudLink.textContent = jam ? 'LOST' : 'OK'; hudLink.classList.toggle('alert', jam)
  if (!jam) $('#jamInfo').textContent = `Link restored. ${N} offline decisions queued for a person to ratify.`
})
$('#runBtn').addEventListener('click', () => {
  mcSeed = Math.floor(Math.random() * 9000) + 11; buildRuns(mcSeed); mcMat.uniforms.uProg.value = 0
  gsap.to(mcMat.uniforms.uProg, { value: 1, duration: reduce ? 0 : 2.4, ease: 'power2.out' })
  const pct = Math.round(mcPassed / RUNS * 100)
  $('#runInfo').textContent = `Seed ${mcSeed} · ${mcPassed} of ${RUNS} passed · ${pct}% (needs 95%)`
})
$('#floodBtn').addEventListener('click', e => {
  flood = !flood; e.currentTarget.setAttribute('aria-pressed', flood); e.currentTarget.textContent = flood ? 'Stop the flood' : 'Flood with telemetry'
})

/* ---------- smooth scroll and text reveals ---------- */
let lenis = null
if (!reduce) {
  lenis = new Lenis({ lerp: 0.085, smoothWheel: true })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add(t => lenis.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
}
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const el = document.querySelector(a.getAttribute('href')); if (!el) return
  e.preventDefault(); lenis ? lenis.scrollTo(el, { duration: 2.2 }) : el.scrollIntoView()
}))
document.querySelectorAll('.split').forEach(h => {
  const words = h.textContent.trim().split(/\s+/)
  h.innerHTML = words.map(w => `<span class="w"><span>${w.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</span></span>`).join(' ')
  const inner = h.querySelectorAll('.w > span')
  if (reduce) { gsap.set(inner, { yPercent: 0 }); return }
  gsap.set(inner, { yPercent: 105 })
  gsap.to(inner, { yPercent: 0, duration: 1, ease: 'expo.out', stagger: 0.045, scrollTrigger: { trigger: h, start: 'top 85%' } })
})
if (!reduce) document.querySelectorAll('.panel, .card, .kit div').forEach(p => gsap.from(p, { y: 40, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: p, start: 'top 88%' } }))

/* ---------- frame loop ---------- */
let last = performance.now(), elapsed = 0
const tmp = new V(), tmp2 = new V()
function frameLoop() {
  const now = performance.now(), dt = Math.min((now - last) / 1000, 0.05); last = now; elapsed += dt; const t = elapsed
  chapterF = chapterFloat()
  const i = Math.floor(chapterF), f = chapterF - i, a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)]
  wantPos.set(...a[0]).lerp(tmp.set(...b[0]), f)
  wantTgt.set(...a[1]).lerp(tmp.set(...b[1]), f)
  if (mobile && !['hero', 'anatomy', 'home'].includes(sections[Math.round(chapterF)].dataset.ch)) wantTgt.y -= 3
  const k = reduce ? 1 : 1 - Math.pow(0.0025, dt)
  camPos.lerp(wantPos, k); camTgt.lerp(wantTgt, k)
  camera.position.copy(camPos).add(tmp.set(Math.sin(t * .3) * .25, Math.sin(t * .4) * .2, 0))
  camera.lookAt(camTgt)
  tUni.uCam.value.copy(camera.position); tUni.uTime.value = t

  /* drone */
  const wDrone = Math.max(weight('hero'), weight('anatomy'), weight('home'))
  const ex = weight('anatomy')
  drone.visible = wDrone > 0.01
  drone.position.y = 30 + Math.sin(t * 1.1) * 0.25
  drone.rotation.y = reduce ? 0.6 : t * 0.18 + 0.6
  rotors.forEach((r, j) => { r.rotation.y = t * (14 + j) })
  pieces.forEach(p => p.g.position.copy(p.base).addScaledVector(p.d, ex * 1.1))
  holoMats.forEach(m => { m.uniforms.uTime.value = t; m.uniforms.uAlpha.value = wDrone })
  edgeMats.forEach(m => { m.opacity = 0.55 * wDrone })
  tagWrap.classList.toggle('on', ex > 0.6)
  if (ex > 0.05) tags.forEach(tg => {
    tg.obj.getWorldPosition(tmp2); tmp2.project(camera)
    const x = (tmp2.x * .5 + .5) * innerWidth, y = (-tmp2.y * .5 + .5) * innerHeight
    tg.el.style.transform = `translate(${Math.min(x - 4, innerWidth - 240)}px, ${Math.max(y - 12, 110)}px)`
  })

  /* routes */
  const wR = weight('routes')
  routes.forEach((r, j) => {
    const sel = j === routeSel, ok = j === routeApproved
    r.m.uniforms.uAlpha.value = wR * (sel ? 1 : 0.35); r.m.uniforms.uTime.value = t
    r.m.uniforms.uDash.value = ok ? 0 : 1
    r.m.uniforms.uColor.value.copy(ok ? ICE : sel ? (r.ok ? RED : RED) : ICE)
  })
  const rt = (t * 0.12) % 1, rc = routes[routeSel].curve
  token.position.copy(rc.getPoint(rt)); token.rotation.y = t * 2
  token.material.opacity = wR; token.material.color.copy(routeApproved === routeSel ? ICE : RED)
  padA.material.opacity = padB.material.opacity = wR * .8

  /* swarm */
  const wS = weight('swarm')
  swarm.visible = links.visible = baseRing.visible = wS > 0.01
  if (jam) jamT += dt
  tUni.uScan.value.y = wS; tUni.uScanR.value = (t * 22) % 60
  if (swarm.visible) {
    let n = 0
    birds.forEach((bd, j) => {
      const acc = tmp.set(0, 0, 0)
      if (jam && jamT > 1.2) {
        const slot = tmp2.set((j % 6 - 2.5) * 1.6, 0, (Math.floor(j / 6) - 2.5) * 1.6).add(S.base)
        acc.copy(slot).sub(bd.p).multiplyScalar(1.6).sub(tmp2.copy(bd.v).multiplyScalar(1.4))
      } else {
        birds.forEach(o => {
          if (o === bd) return
          const d = bd.p.distanceTo(o.p)
          if (d < 3.2) acc.addScaledVector(tmp2.copy(bd.p).sub(o.p).normalize(), (3.2 - d) * 4)
          else if (d < 9) { acc.addScaledVector(o.v, 0.02); acc.addScaledVector(tmp2.copy(o.p).sub(bd.p), 0.012) }
        })
        tmp2.copy(S.c).sub(bd.p); tmp2.y *= 3; acc.addScaledVector(tmp2, 0.06)
        acc.add(tmp2.set(-(bd.p.z - S.c.z), 0, bd.p.x - S.c.x).multiplyScalar(0.05))
      }
      if (!reduce) { bd.v.addScaledVector(acc, dt); const sp = bd.v.length(), max = jam ? 6 : 9; if (sp > max) bd.v.multiplyScalar(max / sp); if (!jam && sp < 4) bd.v.multiplyScalar(4 / sp); bd.p.addScaledVector(bd.v, dt) }
      dummy.position.copy(bd.p)
      dummy.quaternion.setFromUnitVectors(fwd, tmp2.copy(bd.v).normalize())
      dummy.updateMatrix(); swarm.setMatrixAt(j, dummy.matrix)
      const c = jam && jamT < 4 && Math.floor(t * 5) % 2 ? RED : jam ? RED : ICE
      swarm.setColorAt(j, c)
      if (!jam) birds.forEach((o, m) => { if (m > j && bd.p.distanceTo(o.p) < 8.5) { linkPos.set([bd.p.x, bd.p.y, bd.p.z, o.p.x, o.p.y, o.p.z], n * 6); n++ } })
    })
    swarm.instanceMatrix.needsUpdate = true; swarm.instanceColor.needsUpdate = true
    linkGeo.setDrawRange(0, n * 2); linkGeo.attributes.position.needsUpdate = true
    swarmMat.opacity = wS; linkMat.opacity = 0.32 * wS; baseRing.material.opacity = wS * (jam ? .7 : .25)
    if (jam) {
      const st = jamT < 1.2 ? 'No message for 1 s: telemetry stale.' : jamT < 2.5 ? 'Link lost: ground replans the fleet.' : jamT < 4 ? 'Cut off: onboard guard takes over within its mandate.' : 'Returning to base, landing and disarming.'
      if ($('#jamInfo').textContent !== st) $('#jamInfo').textContent = st
    }
  }

  /* monte carlo */
  const wM = weight('montecarlo')
  mc.visible = goalRing.visible = wM > 0.01
  mcMat.uniforms.uAlpha.value = wM; goalRing.material.opacity = wM * .8
  if (wM > 0.5 && mcMat.uniforms.uProg.value === 0 && !mcMat.userData.played) { mcMat.userData.played = true; gsap.to(mcMat.uniforms.uProg, { value: 1, duration: reduce ? 0 : 2.6, ease: 'power2.out' }) }

  /* mesh */
  const wN = weight('mesh')
  meshLineMat.opacity = 0.22 * wN; nodeMat.opacity = 0.7 * wN; pMat.opacity = wN
  if (wN > 0.01) {
    ctrlTimer += dt
    if (ctrlTimer > 0.5) { ctrlTimer = 0; spawn('ctrl') }
    const want = flood ? 380 : 40
    const live = pkt.filter(p => p.on && p.type === 'tele').length
    for (let s = live; s < Math.min(want, live + 12); s++) spawn('tele')
    if (flood && live > 340) { const v = pkt.find(p => p.on && p.type === 'tele' && p.t > .5); if (v) { v.on = false; teleShed++ } }
    pkt.forEach((p, j) => {
      if (!p.on) { pPos[j * 3 + 1] = -999; return }
      p.t += dt * p.sp * (flood && p.type === 'tele' ? .6 : 1)
      if (p.t >= 1) { p.on = false; if (p.type === 'ctrl') ctrlDelivered++; return }
      const [a, b2] = p.rev ? [p.e[1], p.e[0]] : p.e
      tmp.copy(nodes[a]).lerp(nodes[b2], p.t)
      pPos.set([tmp.x, tmp.y, tmp.z], j * 3)
      const c = p.type === 'ctrl' ? RED : ICE; pCol.set([c.r, c.g, c.b], j * 3)
    })
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true
    const txt = `Control packets delivered: ${ctrlDelivered} · dropped: 0${teleShed ? ` · telemetry shed: ${teleShed}` : ''}`
    if ($('#floodInfo').textContent !== txt) $('#floodInfo').textContent = txt
  }

  /* hud */
  const idx = Math.round(chapterF), label = sections[idx].dataset.label
  if (label !== lastLabel) { hudChapter.textContent = label; lastLabel = label }
  hudAlt.textContent = Math.round(camera.position.y * 4)
  const pr = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)
  hudPct.textContent = String(Math.round(pr * 100)).padStart(3, '0'); hudBar.style.height = pr * 100 + '%'

  composer.render()
}

addEventListener('resize', resize)
resize()
new ResizeObserver(measure).observe(document.body)
gsap.ticker.add(frameLoop)
