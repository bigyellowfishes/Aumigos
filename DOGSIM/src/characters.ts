import { Animator, AudioSource, AvatarShape, engine, Entity, GltfContainer, Transform, VisibilityComponent } from '@dcl/sdk/ecs'
import { onPhone } from './phone'
import { getPlayer } from '@dcl/sdk/players'
import { Vector3 } from '@dcl/sdk/math'
import { AVATAR_SCALE, FLOOR_Y } from './config'
import { group, paint, part } from './parts'
import { Pup, pupScale } from './pups'

// The carer is a chibi model built from primitives; the pups are rigged GLB models (see pups.ts).
// Both face +Z with their feet at y = 0.

export type VetModel = {
  root: Entity
  body: Entity
  footL: Entity
  footR: Entity
  handR: Entity
  handL: Entity
  eyes: Entity[]
  /** The skin and hair parts (to tint with the player's colours). */
  skin: Entity[]
  hair: Entity[]
}

export type DogModel = {
  /** Positioned, turned and shown or hidden by the game. */
  root: Entity
  /** Hops and bounces on top of the clips. */
  bob: Entity
  /** The GLB with its Animator. */
  model: Entity
  /** Plays the barks. */
  voice: Entity
  pup: Pup
  /** The clip playing now, and its speed. */
  clip: string
  speed: number
  /** The clip the game asked for (a walk on a pup that isn't going anywhere plays idle instead). */
  want?: string
  wantSpeed?: number
  /** How long the pup has stood still, and where it was last frame. */
  still?: number
  lastX?: number
  lastZ?: number
}

/** Every pup built, so the still-pup check can look after them all. */
const allDogs: DogModel[] = []
/** A walk or run on a pup that hasn't moved for this long becomes idle. */
const STILL_SECS = 0.25
const isStride = (c: string | undefined) => c === 'walk' || c === 'run'

const SKIN = '#FFE0C7'
const HAIR = '#8A5A44'
const JUMPER = '#FFD58A' // a cosy butter-yellow jumper
const TROUSERS = '#8FAEDD'
const APRON = '#8BD3C7'
const PINK = '#FF8FAB'
const BLUSH = '#FF9EB5'
const INK = '#3B2B3B'

export const EYE_SCALE_VET = { x: 0.034, y: 0.05, z: 0.02 }

export function buildVet(x: number, z: number): VetModel {
  // (the skin and hair parts are kept, so the carer can take on the player's own colours)
  const skinParts: Entity[] = []
  const hairParts: Entity[] = []
  const root = group(undefined, [x, FLOOR_Y, z])
  const body = group(root, [0, 0, 0])

  // Little feet.
  const footL = part(root, 'sphere', [-0.045, 0.022, 0.01], [0.07, 0.045, 0.095], '#6B4F6B')
  const footR = part(root, 'sphere', [0.045, 0.022, 0.01], [0.07, 0.045, 0.095], '#6B4F6B')

  // Day-centre carer: a cosy jumper, a mint apron with a big pocket, and a pink heart on it.
  part(body, 'cyl', [0, 0.06, 0], [0.13, 0.06, 0.12], TROUSERS)
  part(body, 'cyl', [0, 0.135, 0], [0.19, 0.15, 0.17], JUMPER)
  part(body, 'cyl', [0, 0.212, 0], [0.12, 0.02, 0.11], JUMPER)
  part(body, 'box', [0, 0.12, 0.078], [0.13, 0.13, 0.012], APRON)
  part(body, 'box', [0, 0.09, 0.086], [0.08, 0.04, 0.008], '#A9E2D8')
  part(body, 'sphere', [-0.011, 0.155, 0.085], [0.026, 0.026, 0.01], PINK)
  part(body, 'sphere', [0.011, 0.155, 0.085], [0.026, 0.026, 0.01], PINK)
  part(body, 'box', [0, 0.143, 0.085], [0.024, 0.024, 0.01], PINK, [0, 0, 45])

  // Arms (sleeves) and hands. The right hand does the petting.
  part(body, 'sphere', [-0.1, 0.15, 0], [0.065, 0.09, 0.065], JUMPER)
  part(body, 'sphere', [0.1, 0.15, 0], [0.065, 0.09, 0.065], JUMPER)
  const handL = part(body, 'sphere', [-0.108, 0.095, 0.015], [0.05, 0.05, 0.05], SKIN)
  const handR = part(body, 'sphere', [0.108, 0.095, 0.015], [0.05, 0.05, 0.05], SKIN)
  skinParts.push(handL, handR)

  // Big round head.
  const head = group(body, [0, 0.33, 0])
  skinParts.push(part(head, 'sphere', [0, 0, 0], [0.24, 0.23, 0.23], SKIN))
  // Hair: a cap over the back of the head, bangs, and two buns with pink bows.
  hairParts.push(part(head, 'sphere', [0, 0.025, -0.02], [0.255, 0.24, 0.235], HAIR))
  hairParts.push(part(head, 'sphere', [0, 0.085, 0.055], [0.2, 0.075, 0.12], HAIR))
  hairParts.push(part(head, 'sphere', [-0.065, 0.075, 0.075], [0.09, 0.06, 0.07], HAIR, [0, 0, 20]))
  for (const s of [-1, 1]) {
    hairParts.push(part(head, 'sphere', [s * 0.12, 0.09, -0.03], [0.09, 0.09, 0.09], HAIR))
    part(head, 'sphere', [s * 0.15, 0.13, -0.01], [0.05, 0.04, 0.03], PINK, [0, 0, s * 30])
    part(head, 'sphere', [s * 0.11, 0.15, -0.01], [0.05, 0.04, 0.03], PINK, [0, 0, -s * 30])
  }

  // Face: shiny eyes, rosy cheeks and a tiny smile.
  const eyes: Entity[] = []
  for (const s of [-1, 1]) {
    const eye = part(head, 'sphere', [s * 0.048, -0.005, 0.1], [EYE_SCALE_VET.x, EYE_SCALE_VET.y, EYE_SCALE_VET.z], INK)
    part(eye, 'sphere', [0.18, 0.22, 0.4], [0.38, 0.28, 0.4], '#FFFFFF', [0, 0, 0], 1)
    eyes.push(eye)
    part(head, 'sphere', [s * 0.078, -0.038, 0.088], [0.045, 0.024, 0.012], BLUSH, [0, 0, 0], 0.6)
  }
  part(head, 'sphere', [0, -0.045, 0.108], [0.022, 0.012, 0.01], '#E0607E')

  return { root, body, footL, footR, handR, handL, eyes, skin: skinParts, hair: hairParts }
}

/**
 * The clips in every pup's GLB. Body clips key every bone, because Unity (which runs the
 * explorer) leaves a bone where the last clip put it if the next clip says nothing about it.
 * blink and pant are face-only overlays and are not used here.
 */
export const CLIP_NAMES = ['idle', 'walk', 'run', 'happy', 'sit', 'bark', 'sleep', 'eat', 'drink']

export function buildDog(x: number, z: number, pup: Pup): DogModel {
  const root = group(undefined, [x, FLOOR_Y, z])
  const bob = group(root, [0, 0, 0])
  const model = engine.addEntity()
  Transform.create(model, { parent: bob })
  const voice = engine.addEntity()
  Transform.create(voice, { parent: bob, position: Vector3.create(0, 0.25, 0.1) })
  const dog: DogModel = { root, bob, model, voice, pup, clip: '', speed: 1 }
  setPupBreed(dog, pup)
  allDogs.push(dog)
  return dog
}

/** Swaps the pup for another breed (used each time a new pup arrives). */
export function setPupBreed(dog: DogModel, pup: Pup) {
  dog.pup = pup
  const s = pupScale(pup)
  Transform.getMutable(dog.model).scale = Vector3.create(s, s, s)
  // clicks are worked out in maths, so the model needs no colliders
  GltfContainer.createOrReplace(dog.model, {
    src: `assets/dogs/${pup.id}.glb`,
    visibleMeshesCollisionMask: 0,
    invisibleMeshesCollisionMask: 0
  })
  Animator.createOrReplace(dog.model, {
    states: CLIP_NAMES.map((clip) => ({ clip, playing: clip === 'idle', loop: clip !== 'bark', speed: 1 }))
  })
  dog.clip = 'idle'
  dog.speed = 1
  dog.want = 'idle'
  dog.wantSpeed = 1
}

/**
 * Real bark recordings in three sizes: little yaps (Chihuahua to Dachshund), middling woofs (Beagle
 * to Samoyed) and big booming barks (Boxer to Great Dane). One is picked at random each time.
 */
const BARK_SETS = { small: 9, medium: 4, big: 9 }

function barkSize(p: DogModel['pup']): keyof typeof BARK_SETS {
  return p.h <= 0.45 ? 'small' : p.h < 0.6 ? 'medium' : 'big'
}

/** One bark sized to the pup, with a touch of pitch variety so repeats don't sound identical. */
export function playBark(dog: DogModel) {
  const size = barkSize(dog.pup)
  const src = `assets/sounds/bark-${size}-${1 + Math.floor(Math.random() * BARK_SETS[size])}.mp3`
  AudioSource.playSound(dog.voice, src, true)
  const a = AudioSource.getMutable(dog.voice)
  a.loop = false
  a.volume = 0.8
  // the smallest of each size a little higher, the largest a little lower
  const lo = size === 'small' ? 0.32 : size === 'medium' ? 0.46 : 0.6
  const hi = size === 'small' ? 0.45 : size === 'medium' ? 0.58 : 0.72
  const t = Math.min(1, Math.max(0, (dog.pup.h - lo) / (hi - lo)))
  a.pitch = (1.08 - t * 0.14) * (0.96 + Math.random() * 0.08)
  // heard at the same volume wherever the camera is, like everything else in the diorama
  a.global = true
}

/**
 * Plays one clip (only touching the Animator when the clip or its speed actually changes).
 * A walk or run asked of a pup that isn't actually moving plays idle instead, so a pup that gets
 * stuck never treads the air; it strides again the moment it moves.
 */
export function playPupClip(dog: DogModel, clip: string, speed = 1) {
  // A pup that's mid-stride and only paused for a frame or two (catching up with its walker in
  // little steps) keeps striding: swapping to another clip and back restarts both every few frames,
  // which reads as the pup flickering. It changes over once it has really stopped (stillPupSystem).
  if (!isStride(clip) && isStride(dog.clip) && (dog.still ?? 0) <= STILL_SECS) {
    dog.want = dog.clip
    return
  }
  dog.want = clip
  dog.wantSpeed = speed
  if (isStride(clip) && (dog.still ?? 0) > STILL_SECS) applyClip(dog, 'idle', 1)
  else applyClip(dog, clip, speed)
}

/** Each frame: notes which pups have stood still, and swaps a walk in place for idle (and back). */
export function stillPupSystem(dt: number) {
  for (const dog of allDogs) {
    const t = Transform.getOrNull(dog.root)
    if (!t) continue
    const x = t.position.x
    const z = t.position.z
    const moved = dog.lastX === undefined || Math.hypot(x - dog.lastX, z - (dog.lastZ ?? z)) > 0.0015
    dog.lastX = x
    dog.lastZ = z
    dog.still = moved ? 0 : (dog.still ?? 0) + dt
    if (!isStride(dog.want)) continue
    if (dog.still > STILL_SECS) applyClip(dog, 'idle', 1)
    else applyClip(dog, dog.want!, dog.wantSpeed ?? 1)
  }
}
engine.addSystem(stillPupSystem)

function applyClip(dog: DogModel, clip: string, speed: number) {
  if (dog.clip !== clip) {
    Animator.playSingleAnimation(dog.model, clip, true)
    dog.clip = clip
    dog.speed = -1
  }
  if (Math.abs(dog.speed - speed) > 0.05) {
    Animator.getClip(dog.model, clip).speed = speed
    dog.speed = speed
  }
}

/**
 * The player's own avatar, shrunk to the diorama, standing in for the carer. It copies the outfit
 * from the player's profile (wearables, body shape, skin, hair and eye colours); an outfit the
 * scene puts on the player isn't included. Returns false until the profile has loaded.
 *
 * The game moves this entity's own Transform every frame (not a parent's): Decentraland walks an
 * avatar to wherever its Transform is set, and plays its walk while it does.
 */
export function dressAsPlayer(e: Entity): boolean {
  const me = getPlayer()
  // wait for the actual avatar: on a phone the player turns up before their body shape and
  // wearables do, and a copy built from nothing would be invisible
  if (!me || !me.avatar?.bodyShapeUrn || !me.wearables?.length) return false
  hideWhileDressing(e)
  AvatarShape.createOrReplace(e, {
    id: 'carer',
    name: '',
    bodyShape: me.avatar?.bodyShapeUrn,
    skinColor: me.avatar?.skinColor,
    hairColor: me.avatar?.hairColor,
    eyeColor: me.avatar?.eyesColor,
    wearables: me.wearables,
    emotes: [],
    forceRender: []
  })
  Transform.getMutable(e).scale = { x: AVATAR_SCALE, y: AVATAR_SCALE, z: AVATAR_SCALE }
  return true
}

/**
 * Gives the little carer the player's own skin and hair colours (used on phones, where the copy of
 * the player's avatar isn't drawn). False until the player's avatar has loaded.
 */
export function tintVetAsPlayer(vet: VetModel): boolean {
  const a = getPlayer()?.avatar
  if (!a?.skinColor || !a?.hairColor) return false
  const hex = (c: { r: number; g: number; b: number }) =>
    '#' + [c.r, c.g, c.b].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')
  for (const e of vet.skin) paint(e, hex(a.skinColor))
  for (const e of vet.hair) paint(e, hex(a.hairColor))
  return true
}

/** A short fingerprint of the player's look (body and wearables), to notice when it changes. */
export function playerLook(): string {
  const me = getPlayer()
  if (!me || !me.avatar?.bodyShapeUrn) return ''
  return `${me.avatar.bodyShapeUrn}|${me.avatar.skinColor?.r ?? ''}|${(me.wearables ?? []).join(',')}`
}

/** Plays one of the base emotes (wave, kiss, clap, ...) on the avatar copy. */
export function avatarEmote(e: Entity, emote: string) {
  const a = AvatarShape.getMutableOrNull(e)
  if (!a) return
  a.expressionTriggerId = emote
  a.expressionTriggerTimestamp = (a.expressionTriggerTimestamp ?? 0) + 1
}

/** Dev/tests: pups striding on the spot (should always be none). */
export function devStridingInPlace(): number {
  return allDogs.filter((d) => isStride(d.clip) && (d.still ?? 0) > STILL_SECS + 0.1 && Transform.getOrNull(d.root)).length
}

// ---------------------------------------------------------------- avatars on phones
// The phone explorer (Godot, checked with the Admin avatar test, Dec 2026) only draws an avatar
// that was made hidden and then shown: one that's visible from the start never turns up, whatever
// its size, parent or outfit. So on phones every avatar is hidden just before it's dressed and
// shown a moment later. Meanwhile the game can still say whether it wants it seen; that's applied
// once the wait is over.

/** Whether each avatar should be seen (as the game last asked). */
const avatarShown = new Map<Entity, boolean>()
/** Avatars just dressed on a phone, and how long until they're shown. */
const dressing = new Map<Entity, number>()
/** What the phone has actually been told, so it only hears about changes. */
const avatarSent = new Map<Entity, boolean>()
const SHOW_AFTER = 1

function sendVisible(e: Entity, visible: boolean) {
  if (avatarSent.get(e) === visible && VisibilityComponent.has(e)) return
  avatarSent.set(e, visible)
  VisibilityComponent.createOrReplace(e, { visible })
}

/**
 * Call just before giving an entity its AvatarShape (or changing it). On a phone the avatar is
 * hidden now and shown a moment later (unless the game has hidden it meanwhile).
 */
export function hideWhileDressing(e: Entity) {
  if (!onPhone()) return
  dressing.set(e, SHOW_AFTER)
  sendVisible(e, false)
}

/** Shows or hides an avatar by its visibility (phones; while it's still being dressed, later). */
export function setAvatarVisible(e: Entity, shown: boolean) {
  avatarShown.set(e, shown)
  if (!dressing.has(e)) sendVisible(e, shown)
}

engine.addSystem(function avatarDressingSystem(dt: number) {
  for (const [e, t] of dressing) {
    if (!Transform.getOrNull(e)) {
      dressing.delete(e)
      avatarShown.delete(e)
      avatarSent.delete(e)
      continue
    }
    if (t - dt > 0) {
      dressing.set(e, t - dt)
      continue
    }
    dressing.delete(e)
    sendVisible(e, avatarShown.get(e) ?? true)
  }
})

/**
 * Shows or hides an avatar (an AvatarShape) at this size. On a computer it's shrunk to nothing to
 * hide it; on a phone it keeps its size and is hidden instead, because the phone explorer can lose
 * an avatar that has been at a zero scale.
 */
export function showAvatar(e: Entity, shown: boolean, size: number) {
  const phone = onPhone()
  const s = phone || shown ? size : 0
  const t = Transform.getMutable(e)
  if (t.scale.x !== s || t.scale.y !== s || t.scale.z !== s) t.scale = { x: s, y: s, z: s }
  if (phone) setAvatarVisible(e, shown)
}
