import { engine, Entity } from '@dcl/sdk/ecs'
import { FLOOR_Y } from './config'
import { group, model, setBuildRoot, setPos, setRot, setScale } from './parts'

// The park: a floating garden island the size of all four rooms together (2 x 2), sitting above the
// building. It is built in world coordinates, centred on the building centre. The Go to Park button
// brings you up here, and Go home takes you back down. A birdbath stands in the middle of the plaza.

export const PARK_HALF = 3.2
export const PARK_MIN = 8 - PARK_HALF
export const PARK_MAX = 8 + PARK_HALF
export const PARK_Y = FLOOR_Y + 2.4 // top of the lawn
/** Where the vet appears when arriving in the park. */
export const PARK_ARRIVE = { x: 7.45, z: 7.45 }

export type ParkRect = { x0: number; x1: number; z0: number; z1: number }
export const PARK_OBSTACLES: ParkRect[] = []

let root: Entity
let birdbath: Entity
const butterflies: { e: Entity; cx: number; cz: number; r: number; speed: number; phase: number; h: number }[] = []

const Y = PARK_Y
const LAWN = '#A3DE8E'

function block(x: number, z: number, half: number) {
  PARK_OBSTACLES.push({ x0: x - half, x1: x + half, z0: z - half, z1: z + half })
}

export function getParkRoot() {
  return root
}

export function parkBirdbath() {
  return birdbath
}

/** Shows or hides the whole park. */
export function showPark(visible: boolean) {
  const s = visible ? 1 : 0
  setScale(root, s, s, s)
}

export function buildPark() {
  root = group(undefined, [0, 0, 0])
  setBuildRoot(root)
  const S = PARK_HALF * 2

  // The island, plaza and stepping stones, the way-home marker, trees, pond, benches, flower beds
  // and the picket fence are all one model (assets/props/park.glb). Only what you walk round is
  // registered here.
  model(undefined, 'park.glb', [8, Y, 8])
  for (const [x, z] of [
    [6.0, 6.1],
    [10.0, 6.0],
    [10.1, 10.0],
    [5.9, 9.4]
  ]) {
    block(x, z, 0.16) // tree trunks
  }
  PARK_OBSTACLES.push({ x0: 9.6 - 0.5, x1: 9.6 + 0.5, z0: 8.95 - 0.38, z1: 8.95 + 0.38 }) // pond
  // the birdbath in the middle of the plaza
  birdbath = model(undefined, 'birdbath.glb', [8, Y, 8])
  block(8, 8, 0.2)
  bench(6.55, 7.35, 90)
  bench(8.55, 10.55, 180)

  // Butterflies.
  butterfly(7.0, 7.2, 0.7, 'pink', 0.0)
  butterfly(9.4, 9.0, 0.8, 'yellow', 2.0)
  butterfly(9.0, 6.4, 0.6, 'lilac', 4.0)

  setBuildRoot(undefined)
  showPark(false)
  engine.addSystem(parkSystem)
}

function bench(x: number, z: number, yaw: number) {
  const r = yaw % 180 === 0 ? { hx: 0.34, hz: 0.14 } : { hx: 0.14, hz: 0.34 }
  PARK_OBSTACLES.push({ x0: x - r.hx, x1: x + r.hx, z0: z - r.hz, z1: z + r.hz })
}

function butterfly(cx: number, cz: number, r: number, color: string, phase: number) {
  const e = model(undefined, `butterfly_${color}.glb`, [cx, Y + 0.5, cz])
  butterflies.push({ e, cx, cz, r, speed: 0.5 + phase * 0.05, phase, h: 0.45 + phase * 0.03 })
}

let time = 0
function parkSystem(dt: number) {
  time += dt
  for (const b of butterflies) {
    const a = time * b.speed + b.phase
    const x = b.cx + Math.cos(a) * b.r
    const z = b.cz + Math.sin(a * 1.3) * b.r * 0.7
    setPos(b.e, x, Y + b.h + Math.sin(time * 2.2 + b.phase) * 0.08, z)
    const dx = -Math.sin(a) * b.r
    const dz = Math.cos(a * 1.3) * b.r * 0.91
    setRot(b.e, 0, (Math.atan2(dx, dz) * 180) / Math.PI, 0)
    // flap: squeeze the wings in towards the body and out again
    const flap = 0.2 + 0.8 * Math.abs(Math.cos(time * 11 + b.phase))
    setScale(b.e, flap, 1, 1)
  }
}

