import { Billboard, BillboardMode, engine, Entity, TextShape, Transform } from '@dcl/sdk/ecs'
import { Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { FLOOR_Y, SHIFT } from './config'
import { model, setPos, setScale } from './parts'
import { getParkRoot, PARK_Y } from './park'
import { PARK_SPACE, ROOMS } from './room'
import { sfx, Sfx } from './sfx'
import { rayHit } from './stations'
import { tapGrow } from './phone'
import { t } from './lang'

// Things to tap around the centre and the park, just for fun: the bath duck quacks, the toy basket
// squeaks, birds chirp at the windows, the tyre on the agility course boings, the pond splashes.
// Each has a sound, a little burst of stars and, where it's its own model, a happy squash and
// stretch.

type P3 = { x: number; y: number; z: number }
export type Touchable = {
  space: number
  at: P3
  r: number
  sound: Sfx
  /** A word that pops up over it ("Quack!"). */
  word?: () => string
  /** Its own model, to squash and stretch (or spin). */
  e?: Entity
  anim?: 'squash' | 'spin'
  /** On a wall that hides while the camera swings round ('z' or 'x'). */
  wall?: 'z' | 'x'
  /** Something else to do (bounce the balloons...). */
  extra?: () => void
  /** Small things win over big ones they sit inside (the duck in the bath). */
  small?: boolean
}

const F = FLOOR_Y
export const TOUCHABLES: Touchable[] = []
type Anim = { e: Entity; t: number; kind: 'squash' | 'spin'; base: { s: Vector3; r: Quaternion } }
const anims: Anim[] = []
const stars: { e: Entity; t: number; x: number; y: number; z: number; vx: number; vz: number; spin: number }[] = []
let word: Entity
let wordT = 0
let nextStar = 0

export function touchable(t: Touchable) {
  TOUCHABLES.push(t)
}

function spaceRoot(space: number) {
  return space === PARK_SPACE ? getParkRoot() : ROOMS[space]?.root
}

/** The fun things in each room and in the park (call once the rooms and the park are built). */
export function buildTouchables(ents: { duck?: Entity; basket?: Entity; birdbath?: Entity; bounceBalloons?: () => void }) {
  const say = (en: string, pt: string) => () => t(en, pt)
  // Main Room
  touchable({ space: 0, at: { x: 9.0 + SHIFT, y: F + 0.84, z: 10.36 }, r: 0.3, sound: 'chirp', wall: 'z', word: say('Tweet!', 'Piu!') })
  touchable({ space: 0, at: { x: 10.36, y: F + 0.84, z: 9.0 + SHIFT }, r: 0.3, sound: 'chirp', wall: 'x', word: say('Tweet!', 'Piu!') })
  touchable({ space: 0, at: { x: 8.25, y: F + 0.5, z: 10.28 }, r: 0.36, sound: 'tap', word: say('Knock knock!', 'Toc toc!') })
  touchable({ space: 0, at: { x: 10.15, y: F + 1.0, z: 8.5 }, r: 0.24, sound: 'boing', small: true, extra: ents.bounceBalloons })
  if (ents.basket) touchable({ space: 0, at: { x: 9.55, y: F + 0.1, z: 6.95 }, r: 0.24, sound: 'squeak', e: ents.basket, anim: 'squash', word: say('Squeak!', 'Fom fom!') })
  touchable({ space: 0, at: { x: 7.85, y: F + 0.3, z: 7.85 }, r: 0.5, sound: 'ding', word: say('Ding!', 'Plim!') })
  touchable({ space: 0, at: { x: 7.1, y: F + 0.05, z: 10.12 }, r: 0.36, sound: 'plop' })
  touchable({ space: 0, at: { x: 9.94, y: F + 0.26, z: 9.94 }, r: 0.42, sound: 'boing', word: say('Comfy!', 'Fofinho!') })
  touchable({ space: 0, at: { x: 10.28, y: F + 0.45, z: 8.25 }, r: 0.42, sound: 'ding', word: say('Ding dong!', 'Dim dom!') })
  // Bath
  if (ents.duck) touchable({ space: 1, at: { x: 9.9, y: F + 0.12, z: 9.68 }, r: 0.14, sound: 'quack', e: ents.duck, anim: 'spin', small: true, word: say('Quack!', 'Quá quá!') })
  touchable({ space: 1, at: { x: 9.78, y: F + 0.15, z: 9.78 }, r: 0.62, sound: 'splash' })
  touchable({ space: 1, at: { x: 9.92, y: F + 1.0, z: 9.9 }, r: 0.22, sound: 'splash', small: true, wall: 'z' })
  touchable({ space: 1, at: { x: 7.98, y: F + 0.86, z: 10.34 }, r: 0.24, sound: 'sparkle', wall: 'z', word: say('Looking good!', 'Que beleza!') })
  touchable({ space: 1, at: { x: 7.98, y: F + 0.3, z: 10.16 }, r: 0.4, sound: 'pop' })
  touchable({ space: 1, at: { x: 9.95, y: F + 0.55, z: 7.83 }, r: 0.4, sound: 'whoosh' })
  // Puppy School
  touchable({ space: 2, at: { x: 9.0, y: F + 0.86, z: 10.36 }, r: 0.38, sound: 'tap', wall: 'z', word: say('Sit! Paw! Spin!', 'Senta! Pata! Gira!') })
  touchable({ space: 2, at: { x: 10.36, y: F + 0.86, z: 8.9 }, r: 0.34, sound: 'ding', wall: 'x', word: say('Gold star!', 'Estrelinha!') })
  touchable({ space: 2, at: { x: 7.67, y: F + 0.14, z: 10.05 }, r: 0.3, sound: 'chop', word: say('Clack!', 'Pá!') })
  touchable({ space: 2, at: { x: 10.25, y: F + 0.3, z: 7.85 }, r: 0.36, sound: 'pop' })
  touchable({ space: 2, at: { x: 10.07, y: F + 0.25, z: 10.07 }, r: 0.26, sound: 'pop' })
  touchable({ space: 2, at: { x: 8.1, y: F + 0.12, z: 7.97 }, r: 0.26, sound: 'boing' })
  // Agility Course
  touchable({ space: 3, at: { x: 9.84, y: F + 0.3, z: 9.22 }, r: 0.3, sound: 'boing', word: say('Boing!', 'Boing!') })
  touchable({ space: 3, at: { x: 9.84, y: F + 0.18, z: 7.96 }, r: 0.4, sound: 'whoosh', word: say('Whoosh!', 'Vuuush!') })
  touchable({ space: 3, at: { x: 8.75, y: F + 0.2, z: 6.98 }, r: 0.42, sound: 'tap' })
  touchable({ space: 3, at: { x: 8.4, y: F + 0.2, z: 9.78 }, r: 0.4, sound: 'tap' })
  touchable({ space: 3, at: { x: 7.25, y: F + 0.15, z: 8.65 }, r: 0.3, sound: 'boing' })
  // the Park
  touchable({ space: PARK_SPACE, at: { x: 9.6, y: PARK_Y + 0.02, z: 8.95 }, r: 0.5, sound: 'splash', word: say('Splash!', 'Tchibum!') })
  if (ents.birdbath) touchable({ space: PARK_SPACE, at: { x: 8, y: PARK_Y + 0.2, z: 8 }, r: 0.26, sound: 'chirp', e: ents.birdbath, anim: 'squash', small: true, word: say('Tweet tweet!', 'Piu piu!') })
  for (const [x, z] of [
    [6.0, 6.1],
    [10.0, 6.0],
    [10.1, 10.0],
    [5.9, 9.4]
  ])
    touchable({ space: PARK_SPACE, at: { x, y: PARK_Y + 0.7, z }, r: 0.42, sound: 'rustle' })
  for (const [x, z] of [
    [6.55, 7.35],
    [8.55, 10.55]
  ])
    touchable({ space: PARK_SPACE, at: { x, y: PARK_Y + 0.12, z }, r: 0.3, sound: 'tap' })

  word = engine.addEntity()
  Transform.create(word, { position: Vector3.create(8, -5, 8), scale: Vector3.Zero() })
  Billboard.create(word, { billboardMode: BillboardMode.BM_ALL })
  TextShape.create(word, { text: '', fontSize: 1.2, textColor: Color4.fromHexString('#FF5C8A'), outlineColor: Color4.White(), outlineWidth: 0.25 })
  for (let i = 0; i < 9; i++) {
    const e = model(undefined, 'star.glb', [8, -5, 8])
    setScale(e, 0, 0, 0)
    stars.push({ e, t: -1, x: 0, y: 0, z: 0, vx: 0, vz: 0, spin: 0 })
  }
  engine.addSystem(touchSystem)
}

/** Is a thing on a wall that's folded away right now? (Can't tap what you can't see.) */
function hidden(tc: Touchable) {
  if (!tc.wall || tc.space === PARK_SPACE) return false
  const room = ROOMS[tc.space]
  return !room || (tc.wall === 'z' ? room.level.z : room.level.x) < 0.8
}

/** The thing to tap under the ray in this space (small things first), and how far along. */
export function touchUnderRay(ray: { cam: P3; dir: P3 }, space: number): { tc: Touchable; along: number } | null {
  let best: { tc: Touchable; along: number } | null = null
  for (const tc of TOUCHABLES) {
    if (tc.space !== space || hidden(tc)) continue
    const a = rayHit(ray, tc.at.x, tc.at.y, tc.at.z, tc.r * tapGrow('thing'))
    if (a <= 0) continue
    if (!best || (tc.small && !best.tc.small) || (!!tc.small === !!best.tc.small && a < best.along)) best = { tc, along: a }
  }
  return best
}

/** Tapped: its sound, stars, a word and a wiggle. */
export function poke(tc: Touchable) {
  sfx(tc.sound, 0.15)
  const parent = spaceRoot(tc.space)
  for (let i = 0; i < 3; i++) {
    const s = stars[nextStar++ % stars.length]
    const a = Math.random() * Math.PI * 2
    Transform.getMutable(s.e).parent = parent
    s.t = 0
    s.x = tc.at.x
    s.y = tc.at.y + 0.08
    s.z = tc.at.z
    s.vx = Math.cos(a) * 0.35
    s.vz = Math.sin(a) * 0.35
    s.spin = (Math.random() - 0.5) * 720
  }
  if (tc.word) {
    TextShape.getMutable(word).text = tc.word()
    Transform.getMutable(word).parent = parent
    setPos(word, tc.at.x, tc.at.y + 0.32, tc.at.z)
    wordT = 1.2
  }
  if (tc.e && tc.anim) {
    const old = anims.find((x) => x.e === tc.e)
    if (old) old.t = 0
    else {
      const tr = Transform.get(tc.e)
      anims.push({ e: tc.e, t: 0, kind: tc.anim, base: { s: Vector3.clone(tr.scale), r: Quaternion.create(tr.rotation.x, tr.rotation.y, tr.rotation.z, tr.rotation.w) } })
    }
  }
  tc.extra?.()
}

function touchSystem(dt: number) {
  for (const s of stars) {
    if (s.t < 0) continue
    s.t += dt
    const k = s.t / 0.7
    if (k >= 1) {
      s.t = -1
      setScale(s.e, 0, 0, 0)
      continue
    }
    const size = 0.9 * Math.sin(Math.min(1, k * 2.5) * Math.PI * 0.5) * (1 - k * k)
    setScale(s.e, size, size, size)
    setPos(s.e, s.x + s.vx * k, s.y + Math.sin(k * Math.PI) * 0.22 + k * 0.1, s.z + s.vz * k)
    Transform.getMutable(s.e).rotation = Quaternion.fromEulerDegrees(0, s.spin * k, 0)
  }
  if (wordT > 0) {
    wordT -= dt
    const s = wordT <= 0 ? 0 : Math.min(1, wordT * 5, (1.2 - wordT) * 8)
    setScale(word, s, s, s)
  }
  for (let i = anims.length - 1; i >= 0; i--) {
    const a = anims[i]
    a.t += dt
    const tr = Transform.getMutable(a.e)
    if (a.t >= 0.6) {
      tr.scale = a.base.s
      tr.rotation = a.base.r
      anims.splice(i, 1)
      continue
    }
    const k = a.t / 0.6
    if (a.kind === 'squash') {
      // squash and stretch, settling
      const w = Math.sin(k * Math.PI * 3) * (1 - k) * 0.22
      tr.scale = Vector3.create(a.base.s.x * (1 + w), a.base.s.y * (1 - w), a.base.s.z * (1 + w))
    } else {
      // a happy spin with a little hop in the scale
      tr.rotation = Quaternion.multiply(a.base.r, Quaternion.fromEulerDegrees(0, 360 * (k * k * (3 - 2 * k)), 0))
      const w = Math.sin(k * Math.PI) * 0.15
      tr.scale = Vector3.create(a.base.s.x * (1 + w), a.base.s.y * (1 + w), a.base.s.z * (1 + w))
    }
  }
}
