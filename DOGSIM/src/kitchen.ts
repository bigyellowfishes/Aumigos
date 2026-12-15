import { Entity, GltfContainer } from '@dcl/sdk/ecs'
import { FLOOR_Y } from './config'
import { group, model, paint, part, setPos, setRot, setScale } from './parts'
import type { Rect } from './room'

// The main room's kitchen and feeding corner.
//  - A free-standing kitchen island in the open front of the room, turned to face the front corner.
//    You cook a hungry pup's dinner here (the cooking mini game in game.ts drives the pot).
//  - A bone-shaped mat by the left wall with the food bowl (empty until you serve dinner) and the
//    water bowl.
// The models are in assets/props (kitchen.glb and friends, from /home/claude/props/kitchen.mjs).
// Everything is in the room frame.

const F = FLOOR_Y

/** The island's middle; it runs along U (left to right, seen from the front) and its back is V. */
export const KITCHEN = { x: 7.85, z: 7.85 }
const U = { x: Math.SQRT1_2, z: -Math.SQRT1_2 }
const V = { x: Math.SQRT1_2, z: Math.SQRT1_2 }
/** A point on the island's own grid: u along it, v towards the back. */
function at(u: number, v: number) {
  return { x: KITCHEN.x + U.x * u + V.x * v, z: KITCHEN.z + U.z * u + V.z * v }
}
/** The worktop's surface. */
export const WORKTOP_Y = F + 0.36
const TOP = WORKTOP_Y
export const POT = at(0.27, 0)
/** The chopping board's middle. */
export const BOARD = at(-0.17, -0.02)
const BOARD_Y = TOP + 0.016
/** Where the knife lies on the board when it isn't chopping (along the board's front edge). */
const KNIFE_REST = at(-0.143, -0.067)
const KNIFE_REST_YAW = 49

/** Where the carer stands to cook (behind the hob, facing the room), and where a hungry pup begs. */
export const CARER_AT_HOB = at(0.22, 0.5)
export const BEG_SPOT = at(-0.05, -0.72)
/** What you look at while cooking in first person: the worktop's front edge (the pup begs beyond). */
export const COOK_LOOK = { ...at(0, -0.3), y: F + 0.3 }

/** The bowls on their mat, and where the carer stands to fill the food bowl. */
export const FOOD_BOWL = { x: 6.9, z: 10.15 }
export const WATER_BOWL = { x: 7.3, z: 10.15 }
export const CARER_AT_BOWL = { x: 7.45, z: 9.7 }
/**
 * Spare bowls, only out while a second pup eats or drinks at the same time: a full food bowl just
 * past the water bowl, and a water bowl just before the food bowl (towards the open edge).
 */
export const SPARE_FOOD_BOWL = { x: 7.7, z: 10.15 }
export const SPARE_WATER_BOWL = { x: 6.5, z: 10.15 }

/** The island (as a row of squares along its diagonal) and the bowls, to walk round. */
export const KITCHEN_OBSTACLES: Rect[] = [
  ...[-0.42, -0.21, 0, 0.21, 0.42].map((u) => {
    const c = at(u, 0)
    return { x0: c.x - 0.17, x1: c.x + 0.17, z0: c.z - 0.17, z1: c.z + 0.17 }
  }),
  { x0: FOOD_BOWL.x - 0.09, x1: WATER_BOWL.x + 0.09, z0: FOOD_BOWL.z - 0.09, z1: FOOD_BOWL.z + 0.09 }
]

/** A point in the island's own grid: how far along it (u) and how far behind it (v). */
function toUV(p: { x: number; z: number }) {
  const dx = p.x - KITCHEN.x
  const dz = p.z - KITCHEN.z
  return { u: dx * U.x + dz * U.z, v: dx * V.x + dz * V.z }
}
// how far the island's walk-round squares reach, plus a little room for whoever is walking
const REACH_U = 0.66 + 0.1
const REACH_V = 0.24 + 0.1
// the corners to walk round by
const ROUND_U = 0.86
const ROUND_V = 0.46

/**
 * Where to head next on the way from cur to goal in the main room: straight there, unless the
 * island is in the way, then round its nearer end (via the corner on your side, then the corner on
 * the far side).
 */
export function kitchenWaypoint(cur: { x: number; z: number }, goal: { x: number; z: number }) {
  const a = toUV(cur)
  const b = toUV(goal)
  let crosses = false
  for (let k = 1; k < 24 && !crosses; k++) {
    const u = a.u + ((b.u - a.u) * k) / 24
    const v = a.v + ((b.v - a.v) * k) / 24
    crosses = Math.abs(u) < REACH_U && Math.abs(v) < REACH_V
  }
  if (!crosses) return goal
  const d = (p: { u: number; v: number }, q: { u: number; v: number }) => Math.hypot(p.u - q.u, p.v - q.v)
  const side = (s: number) => d(a, { u: s * ROUND_U, v: Math.sign(a.v || 1) * ROUND_V }) + d({ u: s * ROUND_U, v: Math.sign(b.v || 1) * ROUND_V }, b)
  const s = side(1) <= side(-1) ? 1 : -1
  // already round the end? then on to the far corner
  const vSide = Math.abs(a.u) >= ROUND_U - 0.03 ? Math.sign(b.v || 1) : Math.sign(a.v || 1)
  return at(s * ROUND_U, vSide * ROUND_V)
}

// ---------------------------------------------------------------- the cooking show

let stew: Entity
let spoon: Entity
let fill: Entity
let stewLevel = 0 // 0 = empty pot, 1 = full
let spin = 0 // seconds of stirring left
let spoonA = 0
let spoonLean = 45
/** How far from the middle of the pot the spoon's bowl can go (the pot's inside is 7.8 cm). */
const SPOON_REACH = 0.05
/** How far the handle leans out of upright towards you (degrees). */
const SPOON_LEAN = 22
const blobs: { e: Entity; t: number; food: string; from: { x: number; y: number; z: number } }[] = []
const steam: { e: Entity; t: number; a: number }[] = []
let steamTimer = 0

// The hands-on part: the food you're preparing sits on the board (whole, then chopped into pieces),
// a knife chops it, you carry the pieces to the pot, and the spoon follows your hand as you stir.
type P3 = { x: number; y: number; z: number }
let whole: Entity
const pieces: Entity[] = []
let knife: Entity
let item: { food: string; need: number; chops: number } | null = null
let knifeT = 1 // 0..1 through a chop
let carry: P3 | null = null
let stirAtP: { x: number; z: number } | null = null
const PILE = [
  [0, 0], [0.025, 0.012], [-0.022, 0.014], [0.012, -0.022], [-0.016, -0.018], [0.03, -0.012], [-0.03, -0.004]
]

export function buildKitchen() {
  model(undefined, 'kitchen.glb', [8, F, 8])
  model(undefined, 'feeding_mat.glb', [8, F, 8])
  stew = model(undefined, 'kitchen_stew.glb', [POT.x, TOP + 0.03, POT.z])
  spoon = model(undefined, 'kitchen_spoon.glb', [POT.x, TOP + 0.04, POT.z])
  fill = model(undefined, 'food_fill.glb', [FOOD_BOWL.x, F + 0.006, FOOD_BOWL.z])
  setScale(stew, 0, 0, 0)
  setScale(fill, 0, 0, 0)
  // the food on the board, its chopped pieces, and the knife (a blade and a pink handle)
  // (the models are swapped for each food: assets/props/food_<food>.glb and food_<food>_piece.glb)
  whole = model(undefined, 'food_Carrot.glb', [BOARD.x, -5, BOARD.z], [0, 20, 0])
  setScale(whole, 0, 0, 0)
  for (let i = 0; i < PILE.length; i++) {
    const e = model(undefined, 'food_Carrot_piece.glb', [BOARD.x, -5, BOARD.z], [0, i * 37, 0])
    setScale(e, 0, 0, 0)
    pieces.push(e)
  }
  knife = model(undefined, 'kitchen_knife.glb', [KNIFE_REST.x, BOARD_Y + 0.001, KNIFE_REST.z], [0, KNIFE_REST_YAW, 0])

  // ingredients in flight, and wisps of steam
  for (let i = 0; i < 4; i++) {
    const e = model(undefined, 'food_Carrot_piece.glb', [8, -5, 8])
    setScale(e, 0, 0, 0)
    blobs.push({ e, t: -1, food: '', from: { x: 0, y: 0, z: 0 } })
  }
  for (let i = 0; i < 6; i++) {
    const e = part(undefined, 'sphere', [8, -5, 8], [0.04, 0.04, 0.04], '#FFFFFF')
    setScale(e, 0, 0, 0)
    steam.push({ e, t: -1, a: 0 })
  }
}

/** Foods with a whole model (the rest come ready to tip in: kibble, rice and peas). */
const WHOLE = ['Chicken', 'Carrot', 'Pumpkin', 'Salmon', 'Egg']
/** Foods with models at all (bad foods never reach the board). */
const MODELLED = [...WHOLE, 'Kibble', 'Rice', 'Peas']

/** Shows a food's model on an entity (only touching it when it changes). */
const shown = new Map<Entity, string>()
function showFood(e: Entity, file: string) {
  if (shown.get(e) === file) return
  shown.set(e, file)
  GltfContainer.createOrReplace(e, { src: `assets/props/${file}`, visibleMeshesCollisionMask: 0, invisibleMeshesCollisionMask: 0 })
}

/** Puts a food on the board (by its English name, with the chops it needs; 0 = ready to carry), or clears the board. */
export function boardItem(food: string | null, need = 0) {
  item = food && MODELLED.includes(food) ? { food, need, chops: 0 } : null
  carry = null
  if (item) {
    if (WHOLE.includes(item.food)) showFood(whole, `food_${item.food}.glb`)
    else item.need = 0
    for (const e of pieces) showFood(e, `food_${item.food}_piece.glb`)
  }
}

/** One chop of the knife. True once the food's all chopped. */
export function chopItem() {
  if (!item) return false
  knifeT = 0
  item.chops = Math.min(item.need, item.chops + 1)
  return item.chops >= item.need
}

/** The pieces in your hand (following the pointer), or back on the board. */
export function carryItem(p: P3 | null) {
  carry = p
}

/** Is a point on the worktop over the board, or over the pot? */
export function overBoard(p: { x: number; z: number }) {
  return Math.hypot(p.x - BOARD.x, p.z - BOARD.z) < 0.15
}
export function overPot(p: { x: number; z: number }) {
  return Math.hypot(p.x - POT.x, p.z - POT.z) < 0.13
}

/** The spoon held at a point in the pot while you stir (null: it rests and drifts round). */
export function stirSpoon(p: { x: number; z: number } | null) {
  stirAtP = p
}

/** Starts a fresh pot (empty, spoon still) and empties the food bowl. */
export function resetKitchen() {
  stewLevel = 0
  spin = 0
  item = null
  carry = null
  stirAtP = null
  setScale(stew, 0, 0, 0)
  for (const b of blobs) {
    b.t = -1
    setScale(b.e, 0, 0, 0)
  }
}

/** An ingredient hops off the chopping board into the pot. */
export function dropIngredient(food: string, from?: P3) {
  if (!MODELLED.includes(food)) return
  const b = blobs.find((x) => x.t < 0) ?? blobs[0]
  b.t = 0
  b.food = food
  b.from = from ?? { x: BOARD.x, y: TOP + 0.04, z: BOARD.z }
  showFood(b.e, `food_${food}_piece.glb`)
}

/** A good stir: the spoon whirls round and the pot puffs steam. */
export function stirPot() {
  spin = 0.7
  for (let i = 0; i < 2; i++) puff()
}

/** Fills or empties the food bowl. */
export function setFoodBowl(full: boolean) {
  const s = full ? 1 : 0
  setScale(fill, s, s, s)
}

function puff() {
  const s = steam.find((x) => x.t < 0)
  if (!s) return
  s.t = 0
  s.a = Math.random() * Math.PI * 2
}

/** Animates the pot, the spoon, the flying ingredients and the steam. */
export function kitchenSystem(dt: number) {
  for (const b of blobs) {
    if (b.t < 0) continue
    b.t += dt / 0.4
    if (b.t >= 1) {
      b.t = -1
      setScale(b.e, 0, 0, 0)
      stewLevel = Math.min(1, stewLevel + 0.34)
      puff()
      continue
    }
    const k = b.t
    const x = b.from.x + (POT.x - b.from.x) * k
    const z = b.from.z + (POT.z - b.from.z) * k
    const y = b.from.y + (TOP + 0.08 - b.from.y) * k + Math.sin(k * Math.PI) * 0.1
    setPos(b.e, x, y, z)
    setRot(b.e, k * 300, k * 120, 0)
    setScale(b.e, 1.3, 1.3, 1.3)
  }
  // the stew rises as ingredients go in
  if (stewLevel > 0) {
    setScale(stew, 1, 1, 1)
    setPos(stew, POT.x, TOP + 0.03 + stewLevel * 0.045, POT.z)
  }
  // The spoon: its bowl down in the pot, the handle leaning up and away from you. It follows your
  // hand round the pot while you stir; otherwise it rests against the rim, and whirls round after a
  // good stir.
  if (spin > 0) spin -= dt
  const surface = TOP + 0.03 + stewLevel * 0.045
  const tipY = Math.max(TOP + 0.02, surface - 0.022)
  let ang: number
  let rr: number
  if (stirAtP) {
    const dx = stirAtP.x - POT.x
    const dz = stirAtP.z - POT.z
    ang = Math.atan2(dx, dz)
    rr = Math.min(SPOON_REACH, Math.hypot(dx, dz))
    spoonA = (ang * 180) / Math.PI
  } else {
    spoonA += dt * (spin > 0 ? 540 : stewLevel > 0 ? 25 : 0)
    // at rest its bowl sits on your side of the pot, the handle across it to the far rim; a stir sends it round
    if (spin <= 0 && stewLevel === 0) spoonA = (Math.atan2(CARER_AT_HOB.x - POT.x, CARER_AT_HOB.z - POT.z) * 180) / Math.PI
    ang = (spoonA * Math.PI) / 180
    rr = SPOON_REACH * 1.1
  }
  setPos(spoon, POT.x + Math.sin(ang) * rr, tipY, POT.z + Math.cos(ang) * rr)
  const toYou = Math.atan2(CARER_AT_HOB.x - POT.x, CARER_AT_HOB.z - POT.z)
  const near = Math.cos(ang - toYou) // 1: bowl on your side of the pot, -1: the far side
  // The handle leans away from you, over the far side. In your hand it stands fairly upright; let
  // go, it rests against the rim: well over when the bowl is on your side (the handle lies across
  // the pot to the far rim), less when the bowl is at the back (so the handle clears that rim).
  const leanTo = stirAtP ? SPOON_LEAN + near * 8 : 30 + near * 15
  spoonLean += (leanTo - spoonLean) * Math.min(1, dt * 8)
  setRot(spoon, -spoonLean, (toYou * 180) / Math.PI, 0)

  // the food on the board: whole, chopped into a pile, or in your hand on its way to the pot
  knifeT = Math.min(1, knifeT + dt / 0.22)
  const knifeRest = () => {
    setPos(knife, KNIFE_REST.x, BOARD_Y + 0.001, KNIFE_REST.z)
    setRot(knife, 0, KNIFE_REST_YAW, 0)
  }
  if (!item) {
    setScale(whole, 0, 0, 0)
    for (const e of pieces) setScale(e, 0, 0, 0)
    knifeRest()
  } else {
    const done = item.need === 0 ? 1 : item.chops / item.need
    const at = carry ?? { x: BOARD.x, y: BOARD_Y, z: BOARD.z }
    // still whole (or partly): a rounded lump that shrinks as the pieces pile up
    const w = item.need > 0 && !carry ? 1 - done : 0
    setPos(whole, BOARD.x, BOARD_Y, BOARD.z)
    setScale(whole, w, w, w)
    const shown = item.need === 0 ? pieces.length : Math.round(done * pieces.length)
    pieces.forEach((e, i) => {
      if (i >= shown) {
        setScale(e, 0, 0, 0)
        return
      }
      const [px, pz] = PILE[i]
      const off = item!.need > 0 && !carry ? 0.05 : 0 // chopped pieces slide aside from the lump
      setPos(e, at.x + px + off, at.y + (i % 3) * 0.003, at.z + pz)
      setScale(e, 1, 1, 1)
    })
    // the knife hovers over the lump and comes down for each chop
    // (stood on its edge, blade along the board, coming down beside the lump)
    if (item.need > 0 && item.chops < item.need && !carry) {
      const dip = Math.sin(knifeT * Math.PI) * 0.045
      setPos(knife, BOARD.x + 0.012, BOARD_Y + 0.05 - dip, BOARD.z + 0.012)
      setRot(knife, 90, -30, 0)
    } else knifeRest()
  }
  // a cooking pot steams gently
  if (stewLevel > 0) {
    steamTimer -= dt
    if (steamTimer <= 0) {
      steamTimer = 0.45
      puff()
    }
  }
  for (const s of steam) {
    if (s.t < 0) continue
    s.t += dt / 1.4
    if (s.t >= 1) {
      s.t = -1
      setScale(s.e, 0, 0, 0)
      continue
    }
    const r = 0.03 + s.t * 0.03
    setPos(s.e, POT.x + Math.cos(s.a) * r, TOP + 0.1 + s.t * 0.28, POT.z + Math.sin(s.a) * r)
    const sz = 0.018 + s.t * 0.03
    const fade = s.t < 0.7 ? 1 : (1 - s.t) / 0.3
    setScale(s.e, sz * fade, sz * fade, sz * fade)
  }
}
