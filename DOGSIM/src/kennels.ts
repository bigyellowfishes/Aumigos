import { engine, Entity, Material, MaterialTransparencyMode } from '@dcl/sdk/ecs'
import { Color3 } from '@dcl/sdk/math'
import { FLOOR_Y, ROOM_MAX, SHIFT } from './config'
import { group, model, part, setPos } from './parts'
import { ROOMS, ROOM_MAIN } from './room'

// Two little dog houses set against the back walls:
//  - Arrivals (left wall): a mint kennel with a coral roof. New pups wait inside, the door halves
//    slide apart, and the pup trots out into the room.
//  - Adoptions (right wall): a lavender kennel with a mint roof, graduation bunting over the door,
//    a mortarboard on the roof and balloons. Pups ready for their new home trot in here.
//
// Both are flat fronts set against the wall, only standing out a few centimetres. Each is built in
// its own local frame: x runs along the wall, y is up, and +z points out of the wall into the room.
// The door sits on the front face at z = DEPTH; behind it is a dark doorway, and pups slip through
// it to a spot behind the wall where they are out of sight.

export type P = { x: number; z: number }

export type Kennel = {
  /** Behind the wall, past the doorway: out of sight. */
  inside: P
  /** Just in front of the door on the floor: where pups start or finish walking. */
  front: P
  /** Opens (true) or closes (false) the sliding door. */
  setOpen: (open: boolean) => void
  /** 0 = shut, 1 = fully open. */
  openness: () => number
}

const HALF_W = 0.37 // half the kennel's width
const DEPTH = 0.09 // the kennel is a shallow front set flat against the wall
const BODY_H = 0.52 // height of the walls under the roof
const DOOR_HALF = 0.17 // half the doorway's width
const DOOR_H = 0.46
const GABLE_H = 0.35 // roof pitch is 45 degrees: the gable is as tall as half its width
const WHITE = '#FFFFFF'
const GOLD = '#F6D46A'

type Style = {
  siding: string
  plank: string
  roof: string
  roofEdge: string
  door: string
  doorLine: string
  interior: string
}

type Doors = { left: Entity; right: Entity; open: number; target: number }
const allDoors: Doors[] = []
let balloons: Entity | undefined // the adoption kennel's bunch of balloons (bobs gently)
let balloonBounce = 0 // tapped: they bounce up and settle

export let arrivals: Kennel
export let adoptions: Kennel

export function buildKennels() {
  const wall = ROOM_MAX - 0.025 // just in front of the wainscoting
  arrivals = buildKennel('arrivals', 7.45 + SHIFT, wall, 180, {
    siding: '#A8E6CF',
    plank: '#93DBBF',
    roof: '#FF8FA3',
    roofEdge: '#FFB3C6',
    door: '#F7C59F',
    doorLine: '#E9AE85',
    interior: '#6B4A5C'
  }, decorateArrivals)
  adoptions = buildKennel('adoptions', wall, 7.45 + SHIFT, 270, {
    siding: '#CDB8F2',
    plank: '#BEA5EC',
    roof: '#8BD3C7',
    roofEdge: '#B5EAD7',
    door: '#FFE29A',
    doorLine: '#F5CF6E',
    interior: '#5E4B6E'
  }, decorateAdoptions)
  engine.addSystem(kennelSystem)
}

function buildKennel(name: string, ox: number, oz: number, yaw: number, st: Style, decorate: (g: Entity) => void): Kennel {
  const g = group(undefined, [ox, FLOOR_Y, oz], [0, yaw, 0])
  const D = DEPTH
  void st
  // The house (front, roof, trims and its decorations) is modelled: assets/props/kennel_<name>.glb.
  model(g, `kennel_${name}.glb`, [0, 0, 0])

  // Two sliding door halves (one shared model), sitting just behind the front so they can slip
  // behind the pillars.
  const doorZ = D - 0.055
  const left = group(g, [-DOOR_HALF / 2, 0, doorZ])
  const right = group(g, [DOOR_HALF / 2, 0, doorZ])
  model(left, `door_${name}.glb`, [0, 0, 0])
  model(right, `door_${name}.glb`, [0, 0, 0])
  const doors: Doors = { left, right, open: 0, target: 0 }
  allDoors.push(doors)

  decorate(g)

  // Local (x, z) in the kennel's frame to world (x, z).
  const r = (yaw * Math.PI) / 180
  const toWorld = (lx: number, lz: number): P => ({
    x: ox + lx * Math.cos(r) + lz * Math.sin(r),
    z: oz - lx * Math.sin(r) + lz * Math.cos(r)
  })

  // Keep characters from walking through the house, its lanterns and balloons.
  const corners = [toWorld(-0.58, 0), toWorld(0.58, 0), toWorld(-0.58, D + 0.06), toWorld(0.58, D + 0.06)]
  ROOMS[ROOM_MAIN].obstacles.push({
    x0: Math.min(...corners.map((c) => c.x)),
    x1: Math.max(...corners.map((c) => c.x)),
    z0: Math.min(...corners.map((c) => c.z)),
    z1: Math.max(...corners.map((c) => c.z))
  })

  return {
    inside: toWorld(0, -0.3),
    front: toWorld(0, D + 0.42),
    setOpen: (open) => {
      doors.target = open ? 1 : 0
    },
    openness: () => doors.open
  }
}

/**
 * Extra turn (degrees) applied to both mats' artwork. The mats are flat boxes with the word painted
 * into their texture; if the words show up sideways or upside down in the preview, change this
 * (90, 180 or 270) to line them up.
 */
const MAT_ART_TURN = 90

/**
 * A rug in front of the door with the word painted on it (see assets/textures/mat_*.png).
 * facingDoor = false: the word reads the right way up for a pup stepping out of the door ("Welcome").
 * facingDoor = true: it reads the right way up for a pup walking towards the door ("Goodbye").
 */
function mat(g: Entity, src: string, facingDoor: boolean) {
  // The box's top face maps the picture's width along the box's local Z, so the box is built long in
  // Z and turned a quarter turn to lie along the wall.
  const e = part(g, 'box', [0, 0.007, DEPTH + 0.3], [0.31, 0.012, 0.62], undefined, [0, (facingDoor ? 180 : 0) + MAT_ART_TURN, 0])
  const tex = Material.Texture.Common({ src })
  Material.setPbrMaterial(e, {
    texture: tex,
    emissiveTexture: tex,
    emissiveColor: Color3.White(),
    emissiveIntensity: 0.35,
    roughness: 1,
    metallic: 0,
    specularIntensity: 0,
    transparencyMode: MaterialTransparencyMode.MTM_ALPHA_TEST,
    alphaTest: 0.5
  })
}

function decorateArrivals(g: Entity) {
  // The bone sign, heart, lanterns and flower pots are part of the kennel model.
  mat(g, 'assets/textures/mat_welcome.png', false)
}

function decorateAdoptions(g: Entity) {
  // Bunting, mortarboard, heart medal, diplomas and balloon weights are part of the kennel model;
  // the balloons are their own model so they can bob.
  balloons = model(g, 'balloons.glb', [0, 0, 0])
  mat(g, 'assets/textures/mat_goodbye.png', true)
}

function kennelSystem(dt: number) {
  for (const d of allDoors) {
    const diff = d.target - d.open
    if (Math.abs(diff) > 0.001) {
      d.open += Math.sign(diff) * Math.min(Math.abs(diff), dt * 2.2)
      // Ease in and out so the halves glide rather than snap.
      const e = d.open * d.open * (3 - 2 * d.open)
      const slide = DOOR_HALF * 1.02 * e
      setPos(d.left, -DOOR_HALF / 2 - slide, 0, DEPTH - 0.055)
      setPos(d.right, DOOR_HALF / 2 + slide, 0, DEPTH - 0.055)
    }
  }
  if (balloons) {
    const t = Date.now() / 1000
    balloonBounce = Math.max(0, balloonBounce - dt * 1.2)
    const hop = Math.abs(Math.sin(balloonBounce * Math.PI * 3)) * balloonBounce * 0.09
    setPos(balloons, Math.sin(t * 1.1) * 0.008, Math.sin(t * 1.7) * 0.012 + hop, 0)
  }
}

/** Tapped: the adoption kennel's balloons bounce. */
export function bounceBalloons() {
  balloonBounce = 1
}
