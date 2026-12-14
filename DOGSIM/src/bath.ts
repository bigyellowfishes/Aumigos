import { engine, Entity, Transform } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { FLOOR_Y, ROOM_MAX, SHIFT } from './config'
import { model, part, setPos, setRot, setScale } from './parts'

// The bathroom, a tiled grooming salon: a tiled floor and walls, the corner tub (a sunken pool with
// a mosaic paw, a rolled rim and a puppy ramp) under a rain shower and a gathered curtain, a vanity
// with a mirror, a laundry basket, and the drying station (grooming table, salon hood dryer that
// slides down its pole, towel shelf). The washing mini game drives the shower and the hood.
//
// Everything is in the room frame.

const F = FLOOR_Y
const B = ROOM_MAX - 0.025 // front of the wainscoting
const P0 = 8.35 + SHIFT // tub platform starts here on both x and z, and runs to the walls
const H = 0.14 // platform height
const STEP = 0.12 // width of the half-height step round the open sides
const POOL_C = 8.98 + SHIFT // pool centre (x and z)
const POOL_HALF = 0.35
const WATER_TOP = F + H - 0.035

/** Where a pup stands before hopping up into the pool, and the pool's middle (floor height). */
export const BATH_FRONT = { x: P0 - STEP - 0.14, z: P0 - STEP - 0.14 }
export const BATH_POOL = { x: POOL_C, z: POOL_C, y: FLOOR_Y + 0.02 }

/** The grooming table: its middle, the height of its top, and where a pup stands to hop up. */
export const DRY = { x: 9.06 + SHIFT, z: 7.3 + SHIFT, top: F + 0.15 }
export const DRY_FRONT = { x: 8.52 + SHIFT, z: 7.3 + SHIFT }
const POLE = { x: 9.44 + SHIFT, z: 7.3 + SHIFT }
const HOOD_REST = F + 0.95

/** Where the carer stands to wash, and to dry. */
export const CARER_AT_TUB = { x: 7.92 + SHIFT, z: 8.62 + SHIFT }
export const CARER_AT_DRYER = { x: 8.62 + SHIFT, z: 6.82 + SHIFT }

/** Floor the characters walk round: the tub platform, the vanity and basket, the drying station. */
export const BATH_OBSTACLES = [
  { x0: P0 - STEP, x1: ROOM_MAX, z0: P0 - STEP, z1: ROOM_MAX },
  { x0: 6.45 + SHIFT, x1: 7.9 + SHIFT, z0: 9.12 + SHIFT, z1: ROOM_MAX },
  { x0: 8.7 + SHIFT, x1: ROOM_MAX, z0: 6.5 + SHIFT, z1: 7.56 + SHIFT }
]

type Walls = { wallZ: Entity; wallX: Entity; decorZ: Entity; decorX: Entity }

let duck: Entity
let hood: Entity
const bubbles: { e: Entity; x: number; z: number; t: number; speed: number; size: number }[] = []
const drops: { e: Entity; t: number; x: number; z: number }[] = []
const puffs: { e: Entity; t: number; a: number }[] = []
const SHOWER = { x: 9.12 + SHIFT, z: 9.1 + SHIFT, y: F + 0.99 }

let showerOn = false
let showerAt = { x: POOL_C, z: POOL_C }
let hoodY = HOOD_REST
let hoodWant = HOOD_REST
let blowing = 0

// ---- the hands-on tools: a sponge, a hand shower and a hairdryer, held where you point
type P3 = { x: number; y: number; z: number }
export type Tool = 'sponge' | 'shower' | 'dryer'
const tools: Record<Tool, Entity> = {} as Record<Tool, Entity>
/** The hand shower's spray (separate from the overhead drip), and soap bubbles off the sponge. */
const spray: { e: Entity; t: number; x: number; z: number }[] = []
const soap: { e: Entity; t: number; x: number; y: number; z: number; vx: number; vz: number; s: number }[] = []
let sprayOn = false
let sprayFrom: P3 = { x: 0, y: 0, z: 0 }
let sprayTo: P3 = { x: 0, y: 0, z: 0 }
let airFrom: P3 | null = null
let airTo: P3 | null = null

export function buildBath(w: Walls) {
  model(undefined, 'bath_floor.glb', [8, F, 8])
  model(w.wallZ, 'bath_wallz.glb', [8, F, 8])
  model(w.wallX, 'bath_wallx.glb', [8, F, 8])
  model(undefined, 'bath_corner.glb', [8 + SHIFT, F, 8 + SHIFT])
  model(w.decorZ, 'bath_shower.glb', [8 + SHIFT, F, 8 + SHIFT])
  model(undefined, 'bath_vanity.glb', [8 + SHIFT, F, 8 + SHIFT])
  model(undefined, 'bath_basket.glb', [8 + SHIFT, F, 8 + SHIFT])
  model(w.decorZ, 'bath_mirror.glb', [8 + SHIFT, F, 8 + SHIFT])
  model(undefined, 'dry_station.glb', [8 + SHIFT, F, 8 + SHIFT])
  model(w.decorX, 'dry_decor.glb', [8 + SHIFT, F, 8 + SHIFT])
  hood = model(undefined, 'dryer_hood.glb', [POLE.x, HOOD_REST, POLE.z])

  // Rubber duck (bobs round the pool).
  duck = model(undefined, 'duck.glb', [POOL_C + 0.12, WATER_TOP, POOL_C - 0.1], [0, 220, 0])

  // Bubbles drifting up off the water.
  for (let i = 0; i < 7; i++) {
    const size = 0.025 + Math.random() * 0.03
    const e = part(undefined, 'sphere', [POOL_C, WATER_TOP, POOL_C], [size, size, size], i % 3 === 0 ? '#FFE3F0' : '#F2FCFF', [0, 0, 0], 0.8)
    bubbles.push({ e, x: 0, z: 0, t: Math.random() * 3, speed: 0.12 + Math.random() * 0.1, size })
  }

  // Shower drops: a lazy drip, or a proper spray while rinsing.
  for (let i = 0; i < 14; i++) {
    const e = part(w.decorZ, 'sphere', [SHOWER.x, SHOWER.y, SHOWER.z], [0.016, 0.03, 0.016], '#A8E4FA', [0, 0, 0], 0.9)
    drops.push({ e, t: i / 14, x: (Math.random() - 0.5) * 0.08, z: (Math.random() - 0.5) * 0.08 })
  }

  // Warm air puffs under the dryer hood.
  for (let i = 0; i < 8; i++) {
    const e = part(undefined, 'sphere', [DRY.x, -5, DRY.z], [0.03, 0.03, 0.03], '#FFFFFF', [0, 0, 0], 0.6)
    puffs.push({ e, t: i / 8, a: (i / 8) * Math.PI * 2 })
  }

  // The handheld tools (hidden until a mini game hands you one).
  tools.sponge = model(undefined, 'sponge.glb', [POOL_C, -5, POOL_C])
  tools.shower = model(undefined, 'hand_shower.glb', [POOL_C, -5, POOL_C])
  tools.dryer = model(undefined, 'hairdryer.glb', [DRY.x, -5, DRY.z])
  for (const k of Object.keys(tools) as Tool[]) setScale(tools[k], 0, 0, 0)
  for (let i = 0; i < 16; i++) {
    const e = part(undefined, 'sphere', [POOL_C, -5, POOL_C], [0.014, 0.026, 0.014], '#A8E4FA', [0, 0, 0], 0.9)
    setScale(e, 0, 0, 0)
    spray.push({ e, t: i / 16, x: 0, z: 0 })
  }
  for (let i = 0; i < 12; i++) {
    const e = part(undefined, 'sphere', [POOL_C, -5, POOL_C], [0.02, 0.02, 0.02], i % 3 ? '#F2FCFF' : '#FFE3F0', [0, 0, 0], 0.8)
    setScale(e, 0, 0, 0)
    soap.push({ e, t: -1, x: 0, y: 0, z: 0, vx: 0, vz: 0, s: 0 })
  }

  engine.addSystem(bathSystem)
}

/**
 * Holds a tool (or none). The sponge sits on the point it touches; the shower and the dryer sit at
 * `from`, pointing at `at`. `wiggle` (0..1) gives the sponge a scrubbing jiggle.
 */
export function holdTool(tool: Tool | null, at?: P3, from?: P3, yaw = 0, wiggle = 0) {
  for (const k of Object.keys(tools) as Tool[]) if (k !== tool) setScale(tools[k], 0, 0, 0)
  if (!tool || !at) return
  const e = tools[tool]
  setScale(e, 1, 1, 1)
  if (tool === 'sponge') {
    // flat against the pup: its underside along the body's surface (from = the surface normal)
    const t = Transform.getMutable(e)
    t.position = Vector3.create(at.x, at.y, at.z)
    const up = from ? Vector3.normalize(Vector3.create(from.x, from.y, from.z)) : Vector3.Up()
    const lie = Quaternion.fromToRotation(Vector3.Up(), up)
    const jiggle = Quaternion.fromEulerDegrees(Math.sin(time * 30) * 14 * wiggle, yaw + Math.sin(time * 23) * 20 * wiggle, Math.cos(time * 27) * 10 * wiggle)
    t.rotation = Quaternion.multiply(lie, jiggle)
  } else if (from) {
    const t = Transform.getMutable(e)
    t.scale = tool === 'dryer' ? Vector3.create(0.8, 0.8, 0.8) : Vector3.One()
    t.position = Vector3.create(from.x, from.y, from.z)
    t.rotation = Quaternion.fromLookAt(Vector3.create(from.x, from.y, from.z), Vector3.create(at.x, at.y, at.z))
  }
}

/** The hand shower spraying from `from` onto `at` (or off). */
export function handSpray(on: boolean, from?: P3, at?: P3) {
  sprayOn = on
  if (from) sprayFrom = from
  if (at) sprayTo = at
}

/** A few soap bubbles popping off the sponge. */
export function soapBubbles(at: P3, n = 1) {
  for (let i = 0; i < n; i++) {
    const b = soap.find((x) => x.t < 0)
    if (!b) return
    b.t = 0
    b.x = at.x
    b.y = at.y
    b.z = at.z
    b.vx = (Math.random() - 0.5) * 0.12
    b.vz = (Math.random() - 0.5) * 0.12
    b.s = 0.012 + Math.random() * 0.014
  }
}

/** Turns the shower spray on (aimed at a point in the pool) or back to a drip. */
export function setShower(on: boolean, at?: { x: number; z: number }) {
  showerOn = on
  if (at) showerAt = { x: at.x, z: at.z }
}

/** Lowers the hood so its rim sits just above a pup of this height on the table (or raises it). */
export function setHood(down: boolean, pupHeight = 0.3) {
  hoodWant = down ? DRY.top + pupHeight + 0.12 : HOOD_REST
}

/** Warm air: from the hood, or (with from/to) from the hairdryer's nozzle onto the pup. */
export function blowAir(from?: P3, to?: P3) {
  blowing = 0.25
  airFrom = from ?? null
  airTo = to ?? null
}

let time = 0
function bathSystem(dt: number) {
  time += dt
  // Duck bobs and turns lazily round the pool.
  const a = time * 0.35
  setPos(duck, POOL_C + Math.cos(a) * 0.14, WATER_TOP - 0.005 + Math.sin(time * 2.4) * 0.008, POOL_C + Math.sin(a) * 0.14)
  setRot(duck, 0, (-a * 180) / Math.PI, 0)

  for (const b of bubbles) {
    b.t += dt * b.speed * 4
    if (b.t > 1.6) {
      b.t = 0
      b.x = POOL_C + (Math.random() - 0.5) * POOL_HALF * 1.6
      b.z = POOL_C + (Math.random() - 0.5) * POOL_HALF * 1.6
    }
    const k = b.t / 1.6
    const s = b.size * (k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1)
    setPos(b.e, b.x + Math.sin(time * 3 + b.size * 90) * 0.01, WATER_TOP + k * 0.35, b.z)
    setScale(b.e, s, s, s)
  }

  // A drip (5 drops) normally; a full spray from rose to pup while rinsing.
  drops.forEach((d, i) => {
    const live = showerOn || i < 5
    d.t += dt * (showerOn ? 2.6 : 1.6)
    if (d.t > 1) {
      d.t -= 1
      const spread = showerOn ? 0.12 : 0.08
      d.x = (Math.random() - 0.5) * spread
      d.z = (Math.random() - 0.5) * spread
    }
    if (!live) {
      setScale(d.e, 0, 0, 0)
      return
    }
    setScale(d.e, 0.016, 0.03, 0.016)
    const to = showerOn ? showerAt : { x: SHOWER.x, z: SHOWER.z }
    const floor = showerOn ? WATER_TOP + 0.05 : WATER_TOP
    const y = SHOWER.y - d.t * (SHOWER.y - floor)
    setPos(d.e, SHOWER.x + (to.x - SHOWER.x) * d.t + d.x * (0.4 + d.t), y, SHOWER.z + (to.z - SHOWER.z) * d.t + d.z * (0.4 + d.t))
  })

  // The hood glides along its pole.
  hoodY += (hoodWant - hoodY) * Math.min(1, dt * 3)
  setPos(hood, POLE.x, hoodY, POLE.z)

  // The hand shower's spray, from the rose onto where you aim.
  spray.forEach((d) => {
    if (!sprayOn) {
      setScale(d.e, 0, 0, 0)
      return
    }
    d.t += dt * 3.2
    if (d.t > 1) {
      d.t -= 1
      d.x = (Math.random() - 0.5) * 0.06
      d.z = (Math.random() - 0.5) * 0.06
    }
    const k = d.t
    setPos(d.e, sprayFrom.x + (sprayTo.x - sprayFrom.x) * k + d.x * k, sprayFrom.y + (sprayTo.y - sprayFrom.y) * k, sprayFrom.z + (sprayTo.z - sprayFrom.z) * k + d.z * k)
    setScale(d.e, 0.012, 0.024, 0.012)
  })

  // Soap bubbles drift up off the sponge and pop.
  for (const b of soap) {
    if (b.t < 0) continue
    b.t += dt / 0.9
    if (b.t >= 1) {
      b.t = -1
      setScale(b.e, 0, 0, 0)
      continue
    }
    setPos(b.e, b.x + b.vx * b.t, b.y + b.t * 0.12, b.z + b.vz * b.t)
    const s = b.s * (b.t < 0.15 ? b.t / 0.15 : 1)
    setScale(b.e, s, s, s)
  }

  // Air puffs: out of the hairdryer onto the pup, or swirling down out of the hood.
  blowing = Math.max(0, blowing - dt)
  const rim = hoodY - 0.06
  for (const p of puffs) {
    if (blowing <= 0) {
      setScale(p.e, 0, 0, 0)
      continue
    }
    p.t += dt * 2.2
    if (p.t > 1) p.t -= 1
    if (airFrom && airTo) {
      const k = p.t
      const sw = Math.sin(p.a + time * 7) * 0.02 * k
      setPos(p.e, airFrom.x + (airTo.x - airFrom.x) * k + sw, airFrom.y + (airTo.y - airFrom.y) * k + Math.cos(p.a + time * 5) * 0.015 * k, airFrom.z + (airTo.z - airFrom.z) * k - sw)
      const s = 0.03 * Math.sin(k * Math.PI)
      setScale(p.e, s, s, s)
      continue
    }
    const r = 0.06 + p.t * 0.14
    const ang = p.a + time * 3
    const s = 0.035 * Math.sin(p.t * Math.PI) * Math.min(1, blowing / 0.2)
    setPos(p.e, DRY.x + Math.cos(ang) * r, rim - p.t * 0.16, DRY.z + Math.sin(ang) * r)
    setScale(p.e, s, s, s)
  }
}

/** The rubber duck (you can tap it). */
export function bathDuck() {
  return duck
}
