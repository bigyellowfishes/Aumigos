import { Billboard, BillboardMode, engine, Entity, Material, MaterialTransparencyMode, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { FLOOR_Y, SHIFT } from './config'
import type { NeedKind } from './needs'
import { group, model, setPos, setScale } from './parts'
import { BATH_POOL, CARER_AT_TUB } from './bath'
import { CARER_AT_BOWL, CARER_AT_HOB, KITCHEN } from './kitchen'
import { LESSON_SPOT, TEACHER_SPOT } from './school'
import { COURSE_START } from './agility'
import { NAP_BEDS, NAP_TOP } from './mainroom'
import { tapGrow } from './phone'

// The things in each room that pups need: the kitchen, the water bowl, the beds and the toy basket
// in the Main Room, the bath, the Puppy School mat and the Agility Course. A pup that needs one shows
// its face in a little bubble over it. Tap the face (or the thing) and you and the pup go over and
// get on with it. The Adoptions door shows the faces of pups ready for a new home.

export type StationKind = NeedKind | 'Home'
type P = { x: number; z: number }
type P3 = { x: number; y: number; z: number }

export type Station = {
  kind: StationKind
  room: number
  /** Where the faces float (room frame). */
  face: P3
  /** The thing itself, for taps: a sphere round it. */
  item: P3
  r: number
  /** Where you stand to watch or help. */
  carer: P
}

const F = FLOOR_Y
const ROOM_MAIN = 0
const ROOM_BATH = 1
const ROOM_SCHOOL = 2
const ROOM_AGILITY = 3

/** The toy basket in the Main Room (a game of ball). */
export const TOY_BASKET = { x: 9.55, z: 6.95 }
const napMid = { x: (NAP_BEDS[0].x + NAP_BEDS[1].x) / 2, z: (NAP_BEDS[0].z + NAP_BEDS[1].z) / 2 }

export const STATIONS: Station[] = [
  { kind: 'Eat', room: ROOM_MAIN, face: { x: KITCHEN.x - 0.12, y: F + 0.7, z: KITCHEN.z - 0.12 }, item: { x: KITCHEN.x, y: F + 0.25, z: KITCHEN.z }, r: 0.5, carer: CARER_AT_HOB },
  { kind: 'Drink', room: ROOM_MAIN, face: { x: 7.1, y: F + 0.4, z: 10.05 }, item: { x: 7.1, y: F + 0.05, z: 10.12 }, r: 0.36, carer: CARER_AT_BOWL },
  { kind: 'Sleep', room: ROOM_MAIN, face: { x: napMid.x - 0.1, y: NAP_TOP + 0.4, z: napMid.z - 0.1 }, item: { x: napMid.x, y: NAP_TOP + 0.08, z: napMid.z }, r: 0.42, carer: { x: 8.75 + SHIFT, z: 8.75 + SHIFT } },
  { kind: 'Play', room: ROOM_MAIN, face: { x: TOY_BASKET.x, y: F + 0.5, z: TOY_BASKET.z }, item: { x: TOY_BASKET.x, y: F + 0.1, z: TOY_BASKET.z }, r: 0.24, carer: { x: TOY_BASKET.x - 0.45, z: TOY_BASKET.z + 0.35 } },
  { kind: 'Home', room: ROOM_MAIN, face: { x: 9.95, y: F + 0.92, z: 8.25 }, item: { x: 10.28, y: F + 0.45, z: 8.25 }, r: 0.42, carer: { x: 9.35, z: 8.25 } },
  { kind: 'Wash', room: ROOM_BATH, face: { x: BATH_POOL.x - 0.15, y: F + 0.62, z: BATH_POOL.z - 0.15 }, item: { x: BATH_POOL.x, y: F + 0.15, z: BATH_POOL.z }, r: 0.62, carer: CARER_AT_TUB },
  { kind: 'Learn', room: ROOM_SCHOOL, face: { x: LESSON_SPOT.x, y: F + 0.42, z: LESSON_SPOT.z }, item: { x: LESSON_SPOT.x, y: F + 0.03, z: LESSON_SPOT.z }, r: 0.4, carer: TEACHER_SPOT },
  { kind: 'Agility', room: ROOM_AGILITY, face: { x: COURSE_START.x, y: F + 0.45, z: COURSE_START.z }, item: { x: COURSE_START.x, y: F + 0.1, z: COURSE_START.z }, r: 0.35, carer: { x: COURSE_START.x + 0.45, z: COURSE_START.z - 0.1 } }
]

export function stationOf(kind: StationKind): Station | undefined {
  return STATIONS.find((s) => s.kind === kind)
}

/** Which room a need is met in (Walk: the park, so none; Pet and Sit: wherever the pup is). */
export function stationRoom(kind: StationKind): number {
  return stationOf(kind)?.room ?? -1
}

// ---------------------------------------------------------------- faces over the things

const MAX_FACES = 4
const FACE_W = 0.27
const FACE_H = (FACE_W * 184) / 160
const FACE_GAP = 0.29

type Row = { st: Station; root: Entity; faces: Entity[]; shown: string[]; pop: number[]; want: string[] }
const rows: Row[] = []
let clock = 0

/**
 * Builds the face rows for one room (call with the room's build root set): one over each thing, and
 * one over each doorway arrow, for pups needing something in the rooms that way.
 */
export function buildStationFaces(room: number, exits: { left: P; right: P }) {
  const atDoor = (p: P, dir: number): Station => {
    // a little way into the room from the arrow, low over the floor
    const x = p.x + (dir < 0 ? 0.12 : 0)
    const z = p.z + (dir > 0 ? 0.12 : 0)
    return { kind: (dir < 0 ? 'exit-1' : 'exit1') as StationKind, room, face: { x, y: FLOOR_Y + 0.3, z }, item: { x, y: FLOOR_Y, z }, r: 0, carer: { x, z } }
  }
  for (const st of [...STATIONS, atDoor(exits.left, -1), atDoor(exits.right, 1)]) {
    if (st.room !== room) continue
    const root = group(undefined, [st.face.x, st.face.y, st.face.z])
    Billboard.create(root, { billboardMode: BillboardMode.BM_Y })
    const faces: Entity[] = []
    for (let k = 0; k < MAX_FACES; k++) {
      const e = engine.addEntity()
      Transform.create(e, { parent: root, scale: Vector3.Zero() })
      MeshRenderer.setPlane(e)
      faces.push(e)
    }
    rows.push({ st, root, faces, shown: faces.map(() => ''), pop: faces.map(() => 0), want: [] })
  }
}

/** The faces to show over a thing this frame (breed ids, in order). */
export function setStationFaces(kind: StationKind, breeds: string[], room = -1) {
  for (const r of rows) if (r.st.kind === kind) r.want = room < 0 || r.st.room === room ? breeds.slice(0, MAX_FACES) : []
}

/** Hides every face (in a mini game, or up in the park). */
export function clearStationFaces() {
  for (const r of rows) r.want = []
}

function faceX(k: number, n: number) {
  return (k - (n - 1) / 2) * FACE_GAP
}

export function stationFacesSystem(dt: number) {
  clock += dt
  for (const r of rows) {
    const n = r.want.length
    r.faces.forEach((e, k) => {
      const id = r.want[k] ?? ''
      if (id && id !== r.shown[k]) {
        // The picture's own alpha cuts out the bubble's shape (no square behind it), and it glows so
        // the face stays bright and clear whatever the room's light (the same as the doormats).
        const tex = Material.Texture.Common({ src: `assets/faces/bubble/${id}.png` })
        Material.setPbrMaterial(e, {
          texture: tex,
          emissiveTexture: tex,
          emissiveColor: Color3.White(),
          emissiveIntensity: 0.9,
          roughness: 1,
          metallic: 0,
          specularIntensity: 0,
          transparencyMode: MaterialTransparencyMode.MTM_ALPHA_TEST,
          alphaTest: 0.5,
          castShadows: false
        })
        r.shown[k] = id
        r.pop[k] = 0
      }
      const target = id ? 1 : 0
      r.pop[k] = target ? Math.min(1, r.pop[k] + dt * 3) : Math.max(0, r.pop[k] - dt * 5)
      const p = r.pop[k]
      // pop in with a little overshoot, then bob gently (each face a little out of step)
      const over = target ? 1 + Math.sin(Math.min(1, p) * Math.PI) * 0.18 : p
      const s = p <= 0.001 ? 0 : over
      const t = Transform.getMutable(e)
      t.position = Vector3.create(faceX(k, Math.max(n, k + 1)), Math.sin(clock * 2.4 + k * 1.3) * 0.025, 0)
      t.scale = Vector3.create(FACE_W * s, FACE_H * s, 1)
      if (!id && p <= 0.001) r.shown[k] = ''
    })
  }
}

type Ray = { cam: P3; dir: P3 }

/** How far along the ray a sphere is hit (or -1). */
export function rayHit(ray: Ray, x: number, y: number, z: number, r: number) {
  const { cam, dir } = ray
  const hx = x - cam.x
  const hy = y - cam.y
  const hz = z - cam.z
  const l = Math.hypot(dir.x, dir.y, dir.z) || 1
  const a = (hx * dir.x + hy * dir.y + hz * dir.z) / l
  if (a <= 0) return -1
  return hx * hx + hy * hy + hz * hz - a * a < r * r ? a : -1
}

/** How far a point is to the side of the ray (squared), for picking the nearest of several hits. */
export function rayMiss(ray: Ray, x: number, y: number, z: number) {
  const { cam, dir } = ray
  const hx = x - cam.x
  const hy = y - cam.y
  const hz = z - cam.z
  const l = Math.hypot(dir.x, dir.y, dir.z) || 1
  const a = (hx * dir.x + hy * dir.y + hz * dir.z) / l
  return hx * hx + hy * hy + hz * hz - a * a
}

/**
 * A tap on a face over a thing in this room: which thing and which face (index into the faces
 * given), and how far along the ray. Faces turn to face you, so a sphere round each is close enough.
 */
export function faceUnderRay(ray: Ray, room: number): { kind: StationKind; k: number; along: number } | null {
  // (on a phone the circles round the faces are much bigger and overlap their neighbours: the
  // face whose middle is nearest the finger wins)
  const rr = FACE_W * 0.62 * tapGrow('icon')
  let best: { kind: StationKind; k: number; along: number; miss: number } | null = null
  for (const r of rows) {
    if (r.st.room !== room) continue
    const n = r.want.length
    if (!n) continue
    // the row's sideways direction: square to the camera's view, flat (a billboard's +X is the
    // camera's right, so face 0 is on the left)
    const fx = r.st.face.x - ray.cam.x
    const fz = r.st.face.z - ray.cam.z
    const fl = Math.hypot(fx, fz) || 1
    const sx = fz / fl
    const sz = -fx / fl
    for (let k = 0; k < n; k++) {
      const off = faceX(k, n)
      const px = r.st.face.x + sx * off
      const pz = r.st.face.z + sz * off
      const a = rayHit(ray, px, r.st.face.y, pz, rr)
      if (a <= 0) continue
      const miss = rayMiss(ray, px, r.st.face.y, pz)
      if (!best || miss < best.miss - 1e-4 || (Math.abs(miss - best.miss) <= 1e-4 && a < best.along)) best = { kind: r.st.kind, k, along: a, miss }
    }
  }
  return best ? { kind: best.kind, k: best.k, along: best.along } : null
}

/** A tap on one of the things themselves (in this room). */
export function stationUnderRay(ray: Ray, room: number): { st: Station; along: number } | null {
  let best: { st: Station; along: number } | null = null
  const g = tapGrow('thing')
  for (const st of STATIONS) {
    if (st.room !== room) continue
    const a = rayHit(ray, st.item.x, st.item.y, st.item.z, st.r * g)
    if (a > 0 && (!best || a < best.along)) best = { st, along: a }
  }
  return best
}

// ---------------------------------------------------------------- the toy basket

let basket: Entity | undefined
export function buildToyBasket() {
  basket = model(undefined, 'toy_basket.glb', [TOY_BASKET.x, F, TOY_BASKET.z], [0, 225, 0])
  return basket
}
export function toyBasket() {
  return basket
}

export const TOY_BASKET_OBSTACLE = { x0: TOY_BASKET.x - 0.15, x1: TOY_BASKET.x + 0.15, z0: TOY_BASKET.z - 0.15, z1: TOY_BASKET.z + 0.15 }

/** Dev/tests: where a face is, to aim a tap at it. */
export function devFaceAt(kind: StationKind, k: number) {
  const r = rows.find((x) => x.st.kind === kind)
  if (!r) return null
  return { x: r.st.face.x, y: r.st.face.y, z: r.st.face.z, n: r.want.length, k }
}

export { Quaternion, Color4, setPos, setScale }

// ---------------------------------------------------------------- a cuddle or a sit: over the pup's head
// Those two happen wherever the pup is, so instead of a face over a thing, the pup wears a little
// bubble over its head: a heart for a cuddle, a sitting pup for a sit. Tap it (or the pup).

type Icon = { e: Entity; kind: 'Pet' | 'Sit' | ''; pop: number; space: number; x: number; y: number; z: number; shown: boolean }
const icons = new Map<number, Icon>()
const ICON_W = 0.2

function iconMaterial(e: Entity, kind: 'Pet' | 'Sit') {
  const tex = Material.Texture.Common({ src: `assets/ui/needs/bubble_${kind}.png` })
  Material.setPbrMaterial(e, {
    texture: tex,
    emissiveTexture: tex,
    emissiveColor: Color3.White(),
    emissiveIntensity: 0.9,
    roughness: 1,
    metallic: 0,
    specularIntensity: 0,
    transparencyMode: MaterialTransparencyMode.MTM_ALPHA_TEST,
    alphaTest: 0.5,
    castShadows: false
  })
}

/**
 * Every frame for each pup: the bubble over its head (kind '' hides it). `parent` is the room (or
 * park) it's in; x, y, z the spot over its head in that room's frame.
 */
export function setNeedIcon(id: number, kind: 'Pet' | 'Sit' | '', parent: Entity, space: number, x: number, y: number, z: number, dt: number) {
  let ic = icons.get(id)
  if (!ic) {
    if (!kind) return
    const e = engine.addEntity()
    Transform.create(e, { parent, scale: Vector3.Zero() })
    MeshRenderer.setPlane(e)
    Billboard.create(e, { billboardMode: BillboardMode.BM_Y })
    ic = { e, kind: '', pop: 0, space, x, y, z, shown: false }
    icons.set(id, ic)
  }
  if (kind && kind !== ic.kind) {
    iconMaterial(ic.e, kind)
    ic.kind = kind
    ic.pop = 0
  }
  ic.pop = kind ? Math.min(1, ic.pop + dt * 3) : Math.max(0, ic.pop - dt * 5)
  ic.shown = !!kind
  ic.space = space
  ic.x = x
  ic.y = y
  ic.z = z
  const t = Transform.getMutable(ic.e)
  t.parent = parent
  const over = kind ? 1 + Math.sin(Math.min(1, ic.pop) * Math.PI) * 0.18 : ic.pop
  const s = ic.pop <= 0.001 ? 0 : over
  t.position = Vector3.create(x, y + Math.sin(clock * 2.6 + id) * 0.02, z)
  t.scale = Vector3.create(ICON_W * s, ((ICON_W * 147) / 128) * s, 1)
}

/** A pup's gone (adopted, or away): its bubble goes too. */
export function dropNeedIcon(id: number) {
  const ic = icons.get(id)
  if (!ic) return
  engine.removeEntity(ic.e)
  icons.delete(id)
}

/** The pups with a bubble (to tidy up after pups that have left). */
export function needIconIds() {
  return [...icons.keys()]
}

/** A tap on a bubble over a pup's head in this room: whose, and what it wants. */
export function needIconUnderRay(ray: Ray, space: number): { id: number; kind: 'Pet' | 'Sit' } | null {
  let best: { id: number; kind: 'Pet' | 'Sit'; miss: number } | null = null
  const r = ICON_W * 0.7 * tapGrow('icon')
  for (const [id, ic] of icons) {
    if (!ic.shown || !ic.kind || ic.space !== space) continue
    const a = rayHit(ray, ic.x, ic.y, ic.z, r)
    if (a <= 0) continue
    const miss = rayMiss(ray, ic.x, ic.y, ic.z)
    if (!best || miss < best.miss) best = { id, kind: ic.kind, miss }
  }
  return best ? { id: best.id, kind: best.kind } : null
}

// ---------------------------------------------------------------- the tutorial's pointer
// A big pink arrow bobbing over the very thing to tap next, so the tutorial needs no reading.

let pointer: Entity | undefined
let pointerPop = 0
const POINTER_W = 0.32

/** Every frame: the arrow over a spot (in `parent`'s frame), or hidden (parent undefined). */
export function setTutorialPointer(parent: Entity | undefined, x: number, y: number, z: number, dt: number) {
  if (!pointer) {
    if (!parent) return
    pointer = engine.addEntity()
    Transform.create(pointer, { parent, scale: Vector3.Zero() })
    MeshRenderer.setPlane(pointer)
    Billboard.create(pointer, { billboardMode: BillboardMode.BM_Y })
    const tex = Material.Texture.Common({ src: 'assets/ui/tap_pointer.png' })
    Material.setPbrMaterial(pointer, { texture: tex, emissiveTexture: tex, emissiveColor: Color3.White(), emissiveIntensity: 1, roughness: 1, metallic: 0, specularIntensity: 0, transparencyMode: MaterialTransparencyMode.MTM_ALPHA_TEST, alphaTest: 0.5, castShadows: false })
  }
  pointerPop = parent ? Math.min(1, pointerPop + dt * 4) : Math.max(0, pointerPop - dt * 6)
  const t = Transform.getMutable(pointer)
  if (parent) {
    t.parent = parent
    // bob up and down, pointing at it
    t.position = Vector3.create(x, y + 0.12 + Math.abs(Math.sin(clock * 4)) * 0.1, z)
  }
  const s = pointerPop
  t.scale = Vector3.create(POINTER_W * s, ((POINTER_W * 160) / 128) * s, 1)
}
