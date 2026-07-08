import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Points,
  Raycaster,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Alert, TriageCategory } from '../data/types'
import { CATEGORY_COLOR } from '../data/taxonomy'
import { raDecToVector3 } from './coords'

const SKY_RADIUS = 8

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

function makeGlowSprite(): CanvasTexture {
  const size = 64
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.75)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return new CanvasTexture(c)
}

function buildGraticule(): LineSegments {
  const positions: number[] = []
  const raSteps = 12
  const decRings = 5
  const seg = 48
  for (let i = 0; i < raSteps; i++) {
    const ra = (i * 360) / raSteps
    for (let s = 0; s < seg; s++) {
      const a = raDecToVector3(ra, -90 + (s * 180) / seg, SKY_RADIUS)
      const b = raDecToVector3(ra, -90 + ((s + 1) * 180) / seg, SKY_RADIUS)
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z)
    }
  }
  for (let i = 1; i <= decRings; i++) {
    const dec = -90 + (i * 180) / (decRings + 1)
    if (Math.abs(dec) < 1) continue // equator drawn separately, brighter
    for (let s = 0; s < seg; s++) {
      const a = raDecToVector3((s * 360) / seg, dec, SKY_RADIUS)
      const b = raDecToVector3(((s + 1) * 360) / seg, dec, SKY_RADIUS)
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  return new LineSegments(geo, new LineBasicMaterial({ color: 0x3a4260, transparent: true, opacity: 0.22 }))
}

function buildEquator(): LineSegments {
  const positions: number[] = []
  const seg = 128
  for (let s = 0; s < seg; s++) {
    const a = raDecToVector3((s * 360) / seg, 0, SKY_RADIUS)
    const b = raDecToVector3(((s + 1) * 360) / seg, 0, SKY_RADIUS)
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  return new LineSegments(geo, new LineBasicMaterial({ color: 0xff6a3d, transparent: true, opacity: 0.3 }))
}

function buildStarfield(): Points {
  const count = 5200
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const color = new Color()
  for (let i = 0; i < count; i++) {
    const u = Math.random()
    const v = Math.random()
    const theta = 2 * Math.PI * u
    const phi = Math.acos(2 * v - 1)
    const r = 140 * (0.7 + Math.random() * 0.3)
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = r * Math.cos(phi)
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
    const warm = Math.random() < 0.15
    color.setHSL(warm ? 0.07 : 0.6, warm ? 0.4 : 0.12, 0.75 + Math.random() * 0.25)
    colors[i * 3] = color.r
    colors[i * 3 + 1] = color.g
    colors[i * 3 + 2] = color.b
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  const mat = new ShaderMaterial({
    uniforms: { map: { value: makeGlowSprite() } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      attribute vec3 color;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float camDist = max(-mv.z, 0.001);
        gl_PointSize = 320.0 / camDist;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D map;
      varying vec3 vColor;
      void main() {
        gl_FragColor = vec4(vColor, 1.0) * texture2D(map, gl_PointCoord);
      }
    `,
  })
  return new Points(geo, mat)
}

/** Cheap fresnel rim-glow shell, additive — a lit-horizon look. Front-side
 * rendered: the constant-(0,0,1) view-space approximation below only reads
 * as a *rim* glow (dark center, bright silhouette) on front-facing normals;
 * pairing it with BackSide instead lights the whole far hemisphere. */
function buildAtmosphere(): Mesh {
  const geo = new SphereGeometry(SKY_RADIUS * 1.05, 48, 48)
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      varying vec3 vNormal;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      void main() {
        float facing = max(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0);
        float intensity = pow(1.0 - facing, 2.2);
        gl_FragColor = vec4(1.0, 0.42, 0.24, 1.0) * intensity;
      }
    `,
  })
  return new Mesh(geo, mat)
}

interface AlertPoints {
  points: Points
  visibleAttr: BufferAttribute
}

/** Custom point shader (not the built-in PointsMaterial) because filtering by
 * category needs true per-point visibility, and detection count maps to a
 * per-point size — neither is possible with a uniform PointsMaterial. */
function buildAlertPoints(alerts: Alert[]): AlertPoints {
  const n = alerts.length
  const positions = new Float32Array(n * 3)
  const colors = new Float32Array(n * 3)
  const sizes = new Float32Array(n)
  const visible = new Float32Array(n).fill(1)
  const color = new Color()

  alerts.forEach((a, i) => {
    const v = raDecToVector3(a.ra, a.dec, SKY_RADIUS * 1.01)
    positions[i * 3] = v.x
    positions[i * 3 + 1] = v.y
    positions[i * 3 + 2] = v.z
    color.set(CATEGORY_COLOR[a.triage])
    colors[i * 3] = color.r
    colors[i * 3 + 1] = color.g
    colors[i * 3 + 2] = color.b
    sizes[i] = 7 + Math.min(Math.log2(1 + a.ndet), 8) * 1.1
  })

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  geo.setAttribute('aSize', new BufferAttribute(sizes, 1))
  const visibleAttr = new BufferAttribute(visible, 1)
  geo.setAttribute('aVisible', visibleAttr)

  const mat = new ShaderMaterial({
    uniforms: { map: { value: makeGlowSprite() } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      attribute vec3 color;
      attribute float aSize;
      attribute float aVisible;
      varying vec3 vColor;
      varying float vVisible;
      void main() {
        vColor = color;
        vVisible = aVisible;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float camDist = max(-mv.z, 0.001);
        // 21 = the initial camera distance, so aSize is ~the on-screen pixel
        // size at the default view (was 280 -- a leftover starfield-scale
        // constant that blew every alert point up into a huge blurry blob).
        gl_PointSize = aVisible * aSize * (21.0 / camDist);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D map;
      varying vec3 vColor;
      varying float vVisible;
      void main() {
        if (vVisible < 0.5) discard;
        vec4 tex = texture2D(map, gl_PointCoord);
        if (tex.a < 0.04) discard;
        gl_FragColor = vec4(vColor, 1.0) * tex;
      }
    `,
  })

  return { points: new Points(geo, mat), visibleAttr }
}

function buildReticle(color: number): Group {
  const group = new Group()
  const ring = new Mesh(
    new RingGeometry(0.22, 0.27, 40),
    new MeshBasicMaterial({ color, transparent: true, opacity: 0.95, side: DoubleSide }),
  )
  const ring2 = new Mesh(
    new RingGeometry(0.36, 0.39, 40),
    new MeshBasicMaterial({ color, transparent: true, opacity: 0.4, side: DoubleSide }),
  )
  group.add(ring, ring2)
  group.visible = false
  return group
}

export interface GlobeOptions {
  canvas: HTMLCanvasElement
  alerts: Alert[]
  onHover: (alert: Alert | null) => void
  onSelect: (alert: Alert) => void
}

export interface GlobeHandle {
  setVisibleCategories(categories: Set<TriageCategory>): void
  focusAlert(alert: Alert): void
  selectAlert(alert: Alert | null): void
  dispose(): void
}

export function createGlobe(opts: GlobeOptions): GlobeHandle {
  const { canvas, alerts, onHover, onSelect } = opts

  const scene = new Scene()
  const camera = new PerspectiveCamera(50, 1, 0.1, 500)
  camera.position.set(0, 4.2, 21)

  const renderer = new WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.6
  renderer.setClearColor(0x05070d, 1)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.06
  controls.minDistance = 10.5
  controls.maxDistance = 42
  controls.enablePan = false
  controls.rotateSpeed = 0.55
  controls.autoRotate = !prefersReducedMotion()
  controls.autoRotateSpeed = 0.35

  scene.add(buildStarfield())
  scene.add(buildGraticule())
  scene.add(buildEquator())
  scene.add(buildAtmosphere())

  const { points, visibleAttr } = buildAlertPoints(alerts)
  scene.add(points)

  const hoverRing = buildReticle(0xf5f7fb)
  const selectRing = buildReticle(0xff6a3d)
  scene.add(hoverRing, selectRing)

  const raycaster = new Raycaster()
  raycaster.params.Points = { threshold: 0.32 }
  const pointer = new Vector2()
  let hoveredIndex = -1
  let idleTimer = 0

  function resize() {
    const w = window.innerWidth
    const h = window.innerHeight
    if (w === 0 || h === 0) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
  }
  resize()
  window.addEventListener('resize', resize)

  function pick(clientX: number, clientY: number): number {
    const rect = canvas.getBoundingClientRect()
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    const hits = raycaster.intersectObject(points)
    for (const hit of hits) {
      const idx = hit.index
      if (idx != null && visibleAttr.array[idx] > 0) return idx
    }
    return -1
  }

  function positionRing(ring: Group, idx: number) {
    if (idx < 0) {
      ring.visible = false
      return
    }
    const a = alerts[idx]
    const v = raDecToVector3(a.ra, a.dec, SKY_RADIUS * 1.01)
    ring.position.copy(v)
    ring.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), v.clone().normalize())
    ring.visible = true
  }

  function wake() {
    controls.autoRotate = false
    window.clearTimeout(idleTimer)
    idleTimer = window.setTimeout(() => {
      if (!prefersReducedMotion()) controls.autoRotate = true
    }, 4500)
  }

  canvas.addEventListener('pointermove', (e) => {
    const idx = pick(e.clientX, e.clientY)
    if (idx !== hoveredIndex) {
      hoveredIndex = idx
      positionRing(hoverRing, idx)
      onHover(idx >= 0 ? alerts[idx] : null)
      canvas.style.cursor = idx >= 0 ? 'pointer' : 'grab'
    }
  })

  canvas.addEventListener('pointerdown', (e) => {
    wake()
    const downX = e.clientX
    const downY = e.clientY
    const onUp = (ev: PointerEvent) => {
      canvas.removeEventListener('pointerup', onUp)
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 4) return
      const idx = pick(ev.clientX, ev.clientY)
      if (idx >= 0) {
        positionRing(selectRing, idx)
        onSelect(alerts[idx])
      }
    }
    canvas.addEventListener('pointerup', onUp)
  })
  canvas.addEventListener('wheel', wake, { passive: true })

  let raf = 0
  function animate() {
    controls.update()
    renderer.render(scene, camera)
    raf = requestAnimationFrame(animate)
  }
  animate()

  function focusAlert(alert: Alert) {
    wake()
    const distance = camera.position.length()
    const dir = raDecToVector3(alert.ra, alert.dec, 1)
    const endPos = dir.clone().multiplyScalar(distance)
    const startPos = camera.position.clone()
    const start = performance.now()
    const duration = prefersReducedMotion() ? 1 : 900
    controls.enabled = false
    function step(now: number) {
      const t = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - t, 3)
      camera.position.lerpVectors(startPos, endPos, eased)
      if (t >= 1) camera.position.copy(endPos)
      camera.position.normalize().multiplyScalar(distance)
      camera.lookAt(0, 0, 0)
      if (t < 1) requestAnimationFrame(step)
      else controls.enabled = true
    }
    requestAnimationFrame(step)
  }

  return {
    setVisibleCategories(categories) {
      alerts.forEach((a, i) => {
        ;(visibleAttr.array as Float32Array)[i] = categories.has(a.triage) ? 1 : 0
      })
      visibleAttr.needsUpdate = true
    },
    focusAlert,
    selectAlert(alert) {
      positionRing(selectRing, alert ? alerts.indexOf(alert) : -1)
    },
    dispose() {
      cancelAnimationFrame(raf)
      window.clearTimeout(idleTimer)
      window.removeEventListener('resize', resize)
      controls.dispose()
      renderer.dispose()
    },
  }
}
