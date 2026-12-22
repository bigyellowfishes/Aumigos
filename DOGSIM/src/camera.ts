import { Billboard, engine, Entity, MainCamera, TextShape, Transform, UiCanvasInformation, VirtualCamera } from '@dcl/sdk/ecs'
import { linkFreecam } from './freecam'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import {
  CAM_ELEVATION_DEG,
  CAM_ORBIT_RADIUS,
  CAM_YAW_DEG,
  FLOOR_Y,
  ROOM_MIN,
  ROOM_SIZE,
  ROOM_SIZES,
  ROOM_TURN_SECONDS,
  ZOOM_BLEND_SECONDS,
  ZOOM_DEFAULT,
  ZOOM_FOVS
} from './config'
import { PARK_Y } from './park'

/** Seconds the camera takes to glide up to the park, or back down to a room. */
export const PARK_FLY_SECONDS = 1.8
/** Horizontal distance from the middle of the park (keeps the camera inside the parcel). */
const PARK_CAM_RADIUS = 7.2
const PARK_FOCUS = Vector3.create(8, PARK_Y + 0.15, 8)
/** The park is 2 x 2 rooms, so its lenses are wider to fit it all in. */
const PARK_FOVS = ZOOM_FOVS.map((f) => (2 * Math.atan(1.6 * Math.tan((f * Math.PI) / 360)) * 180) / Math.PI)

// Room frame vs world
// -------------------
// Every room is built (and all game logic runs) in the same "room frame": a 3.2 m square from
// ROOM_MIN to ROOM_MAX on x and z. In the world, the four rooms sit round a shared building centre,
// each turned a quarter turn from the last, with their open front edges touching their neighbours.
// Room k is the room frame turned by 90 * k degrees about BUILDING_CENTRE, with the room frame's
// (ROOM_MIN, ROOM_MIN) corner pinned to the centre.
//
// The camera is worked out in the room frame too, then turned by the same building angle. Moving to
// a neighbouring room just animates that angle by 90 degrees, which swings the camera round the
// centre of the building and brings the next room into view.

export const BUILDING_CENTRE = { x: 8, z: 8 }

/** Room-frame point -> world point, for a building angle in degrees. */
export function roomFrameToWorld(angleDeg: number, x: number, y: number, z: number) {
  const r = (angleDeg * Math.PI) / 180
  const lx = x - ROOM_MIN
  const lz = z - ROOM_MIN
  return Vector3.create(
    BUILDING_CENTRE.x + lx * Math.cos(r) + lz * Math.sin(r),
    y,
    BUILDING_CENTRE.z - lx * Math.sin(r) + lz * Math.cos(r)
  )
}

/** The point the camera orbits and looks at: the middle of the room, a little above the floor. */
let FOCUS = Vector3.create(8, FLOOR_Y + 0.45, 8)

// Bigger rooms (the Agility Course). The camera must stay inside the 16 m parcel, and the room's
// middle sits further from the building centre, so the camera orbits a little closer and switches
// to a wider set of lenses that frames the bigger room the same way a normal room is framed.
/** The room size the lenses in ZOOM_FOVS (and CAM_ORBIT_RADIUS) were first tuned for. */
const LENS_ROOM = 3.2
/** How far the camera can reach from the building centre along an axis (keeps it in the parcel). */
const CAM_REACH = LENS_ROOM / 2 + CAM_ORBIT_RADIUS
function orbitFor(size: number) {
  return Math.min(CAM_ORBIT_RADIUS, CAM_REACH - size / 2)
}
/** Lenses for a room of this size: widened so the room fills the view as a normal room does. */
function fovsFor(size: number) {
  const k = (size / LENS_ROOM) * (CAM_ORBIT_RADIUS / orbitFor(size))
  return ZOOM_FOVS.map((f) => (2 * Math.atan(k * Math.tan((f * Math.PI) / 360)) * 180) / Math.PI)
}
const SIZES = ROOM_SIZES.filter((v, i) => ROOM_SIZES.indexOf(v) === i)
/** Which room the camera is showing (or nearest to, mid-turn). */
function roomAt(deg: number) {
  const n = ROOM_SIZES.length
  return (((Math.round(deg / 90) % n) + n) % n)
}
/** The room size at this building angle, blended between neighbours while turning. */
function sizeAt(deg: number) {
  const n = ROOM_SIZES.length
  const lo = Math.floor(deg / 90)
  const f = deg / 90 - lo
  const a = ROOM_SIZES[((lo % n) + n) % n]
  const b = ROOM_SIZES[(((lo + 1) % n) + n) % n]
  const e = f * f * (3 - 2 * f)
  return a + (b - a) * e
}
let cameraPosition = Vector3.Zero() // in the room frame
let yaw = CAM_YAW_DEG
let targetYaw = CAM_YAW_DEG
let angle = 0 // building angle (degrees) currently shown
let turnFrom = 0
let turnTo = 0
let turnT = 1
let onTurned: (() => void) | null = null
let focusEntity: Entity

/**
 * One virtual camera per zoom level, all sharing the same spot. The explorer only reads a virtual
 * camera's field of view when it becomes active, so zooming switches to the camera with the wider
 * or narrower lens and lets the explorer blend between them.
 *
 * Zooming changes the lens rather than pulling the camera back: Decentraland switches a custom
 * camera off if it leaves the parcel.
 */
let cams: Entity[] = []
/**
 * Zoom is one smooth amount: zoomF eases towards zoomTarget every frame, and the room camera glides
 * with it (no cuts between cameras). 0 is the closest; ZOOM_DEFAULT is where you start. The
 * camera moves straight in or back along its view, with no lens change (the phone explorer may
 * ignore one). zoomLevel is the nearest notch.
 */
let zoomLevel = ZOOM_DEFAULT
let zoomF = ZOOM_DEFAULT
let zoomTarget = ZOOM_DEFAULT
const ZOOM_EASE = 9
/** Notches per second at most. */
const ZOOM_MAX_SPEED = 4.5
/** One set of normal and slow cameras per room size. */
const lensSets: { size: number; fov: number; zoomFovs: number[]; cams: Entity[]; slowCams: Entity[] }[] = []
let lensSize = ROOM_SIZE
// The same room views again, but blending in slowly: used when gliding back down from the park,
// then swapped for the normal ones (an identical view, so the swap is invisible).
let slowCams: Entity[] = []
const parkCams: Entity[] = []
let parkFocusEntity: Entity
let inPark = false
let landingTimer = 0

// First person, for the mini games: one more camera at the carer's eyes, looking at the job in hand
// (the tub, the grooming table, the pot, the pup on its mat). Set in the room frame.
type P3 = { x: number; y: number; z: number }
let fp: { eye: P3; look: P3 } | null = null
let fpCam: Entity
let fpFocus: Entity
/** The first-person lens: wide enough to see your hands' work and the pup. */
const FP_FOV = 52
/** Seconds the camera takes to swoop down to (and back up from) first person. */
const FP_BLEND = 0.35
let parkCamPosition = Vector3.Zero()
/**
 * How far out (sideways) the camera may go from what it's looking at. The scene is 3 x 3 parcels
 * with the building in the middle one, so 20 m keeps it inside the scene whichever way it faces
 * (Decentraland switches a scene's camera off if it leaves the scene).
 */
const CAM_FAR = 20

function place() {
  const a = (yaw * Math.PI) / 180
  const size = sizeAt(angle)
  const orbit = orbitFor(size)
  FOCUS = Vector3.create(ROOM_MIN + size / 2, FLOOR_Y + 0.45, ROOM_MIN + size / 2)
  const tilt = Math.tan((CAM_ELEVATION_DEG * Math.PI) / 180)
  /**
   * Where the camera sits at zoom amount z, in the room frame: the distance that frames the room as
   * a lens of that zoom level would, in from the start by moving closer, out from it by rising.
   */
  const camAt = (z: number) => {
    const lens = lensSets.find((l) => l.size === lensSize)
    const L = lens ? lens.zoomFovs : ZOOM_FOVS
    const t0 = Math.tan((L[ZOOM_DEFAULT] * Math.PI) / 360)
    const distOf = (i: number) => Math.tan((L[Math.max(0, Math.min(L.length - 1, i))] * Math.PI) / 360) / t0
    const i = Math.floor(z)
    const u = z - i
    // in between two notches, blend their distances smoothly (in proportion)
    const d = distOf(i) * Math.pow(distOf(i + 1) / distOf(i), u)
    const d0 = orbit / Math.cos((CAM_ELEVATION_DEG * Math.PI) / 180)
    const dist = d0 * d
    // straight back along the view (the scene's parcels round the building leave room for it)
    let r = dist * Math.cos((CAM_ELEVATION_DEG * Math.PI) / 180)
    let h = r * tilt
    if (r > CAM_FAR) {
      // (only if it ever ran out of scene: up instead)
      r = CAM_FAR
      h = Math.sqrt(dist * dist - r * r)
    }
    return Vector3.create(FOCUS.x + Math.cos(a) * r, FOCUS.y + h, FOCUS.z + Math.sin(a) * r)
  }
  // the nearest room's lenses (switching blends, like a zoom)
  const want = ROOM_SIZES[roomAt(angle)]
  if (want !== lensSize && lensSets.length) {
    useLenses(want)
    activate(zoomLevel)
  }
  cameraPosition = camAt(zoomF)
  const worldFocus = roomFrameToWorld(angle, FOCUS.x, FOCUS.y, FOCUS.z)
  Transform.getMutable(focusEntity).position = worldFocus
  const w = roomFrameToWorld(angle, cameraPosition.x, cameraPosition.y, cameraPosition.z)
  const rot = Quaternion.fromLookAt(w, worldFocus)
  for (const l of lensSets) {
    for (const cam of [...l.cams, ...l.slowCams]) {
      const t = Transform.getMutable(cam)
      t.position = w
      t.rotation = rot
    }
  }

  // The park view looks the same way round as the room view, from further back and higher up.
  const r = (angle * Math.PI) / 180
  const dx = Math.cos(a) * Math.cos(r) + Math.sin(a) * Math.sin(r)
  const dz = -Math.cos(a) * Math.sin(r) + Math.sin(a) * Math.cos(r)
  // Zooming in the park moves the camera too (closer in, or up higher out), like the rooms: one lens,
  // because the phone explorer ignores a change of lens.
  const el = (CAM_ELEVATION_DEG * Math.PI) / 180
  const pt0 = Math.tan((ZOOM_FOVS[ZOOM_DEFAULT] * Math.PI) / 360)
  const pDist = (i: number) => Math.tan((ZOOM_FOVS[Math.max(0, Math.min(ZOOM_FOVS.length - 1, i))] * Math.PI) / 360) / pt0
  const pi = Math.floor(zoomF)
  const pd = pDist(pi) * Math.pow(pDist(pi + 1) / pDist(pi), zoomF - pi)
  const pAway = (PARK_CAM_RADIUS / Math.cos(el)) * pd
  const pr = Math.min(CAM_FAR, pAway * Math.cos(el))
  const parkHeight = pr < CAM_FAR ? pr * Math.tan(el) : Math.sqrt(pAway * pAway - pr * pr)
  parkCamPosition = Vector3.create(PARK_FOCUS.x + dx * pr, PARK_FOCUS.y + parkHeight, PARK_FOCUS.z + dz * pr)
  const parkRotation = Quaternion.fromLookAt(parkCamPosition, PARK_FOCUS)
  for (const cam of parkCams) {
    const t = Transform.getMutable(cam)
    t.position = parkCamPosition
    t.rotation = parkRotation
  }
}

function useLenses(size: number) {
  const set = lensSets.find((l) => l.size === size) ?? lensSets[0]
  lensSize = set.size
  cams = set.cams
  slowCams = set.slowCams
}

/** Every room camera (all lens sets), for placing. */
function allRoomCams() {
  const out: Entity[] = []
  for (const l of lensSets) out.push(...l.cams, ...l.slowCams)
  return out
}

/** Admin's freecam: while set, it's the camera, whatever the game asks for (freecam.ts). */
let override: Entity | null = null
linkFreecam((e) => {
  override = e
  activate(zoomLevel)
})

function activate(level: number) {
  if (override) {
    MainCamera.createOrReplace(engine.CameraEntity, { virtualCameraEntity: override })
    return
  }
  if ((fp && !inPark) || (parkFp && inPark)) {
    MainCamera.createOrReplace(engine.CameraEntity, { virtualCameraEntity: fpCam })
    return
  }
  // the room view has one camera that glides as you zoom; the park still has one per notch
  const cam = inPark ? parkCams[ZOOM_DEFAULT] : landingTimer > 0 ? slowCams[0] : cams[0]
  MainCamera.createOrReplace(engine.CameraEntity, { virtualCameraEntity: cam })
}

function placeFp() {
  if (!fp) return
  const eye = roomFrameToWorld(angle, fp.eye.x, fp.eye.y, fp.eye.z)
  const look = roomFrameToWorld(angle, fp.look.x, fp.look.y, fp.look.z)
  Transform.getMutable(fpFocus).position = look
  const t = Transform.getMutable(fpCam)
  t.position = eye
  t.rotation = Quaternion.fromLookAt(eye, look)
}

/**
 * Swoops down into first person (eye and look in the room frame), or back up to the room view
 * with null. Calling it again with the same view does nothing.
 */
export function setFirstPerson(view: { eye: P3; look: P3 } | null) {
  const same = (a: P3, b: P3) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < 0.01
  if (!view && !fp) return
  if (view && fp && same(view.eye, fp.eye) && same(view.look, fp.look)) return
  fp = view
  placeFp()
  activate(zoomLevel)
}

// First person up in the park too (a play-date's game of fetch): eye and look in world coordinates.
let parkFp: { eye: P3; look: P3 } | null = null

/** Swoops down to your eyes in the park (world coordinates), or back up with null. */
export function setParkFirstPerson(view: { eye: P3; look: P3 } | null) {
  const same = (a: P3, b: P3) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < 0.01
  if (!view && !parkFp) return
  if (view && parkFp && same(view.eye, parkFp.eye) && same(view.look, parkFp.look)) return
  parkFp = view
  if (view) {
    Transform.getMutable(fpFocus).position = Vector3.create(view.look.x, view.look.y, view.look.z)
    const t = Transform.getMutable(fpCam)
    t.position = Vector3.create(view.eye.x, view.eye.y, view.eye.z)
    t.rotation = Quaternion.fromLookAt(t.position, Vector3.create(view.look.x, view.look.y, view.look.z))
  }
  activate(zoomLevel)
}

export function isParkFirstPerson() {
  return parkFp !== null && inPark
}

/**
 * No floating text while you play fetch through your own eyes: the speech bubbles over people and
 * pups (anything with words on a billboard) would hang right in front of your face. This runs after
 * every other system, so whatever grew a bubble this frame, it's shrunk away again before drawing;
 * once you're back in the normal view the bubbles' own systems bring them back.
 */
engine.addSystem(() => {
  if (!isParkFirstPerson()) return
  for (const [e] of engine.getEntitiesWith(TextShape, Billboard, Transform)) {
    const sc = Transform.get(e).scale
    if (sc.x !== 0 || sc.y !== 0 || sc.z !== 0) Transform.getMutable(e).scale = Vector3.Zero()
  }
}, -1000)

/** The first-person view in use (room frame) and its lens, or null. */
export function firstPersonView(): { eye: P3; look: P3; fov: number } | null {
  return fp && !inPark ? { eye: fp.eye, look: fp.look, fov: FP_FOV } : null
}

export function isFirstPerson() {
  return fp !== null && !inPark
}

/** Glide up to the park. */
export function flyToPark() {
  inPark = true
  landingTimer = 0
  activate(zoomLevel)
}

/** Glide back down to the current room. */
export function flyToRoom() {
  inPark = false
  landingTimer = PARK_FLY_SECONDS
  activate(zoomLevel)
}

export function isInParkView() {
  return inPark
}

/** Replaces the normal avatar camera with an isometric camera that orbits the room. */
export function setupCamera() {
  focusEntity = engine.addEntity()
  Transform.create(focusEntity)

  fpFocus = engine.addEntity()
  Transform.create(fpFocus)
  fpCam = engine.addEntity()
  Transform.create(fpCam)
  VirtualCamera.create(fpCam, { lookAtEntity: fpFocus, fov: FP_FOV, defaultTransition: { transitionMode: VirtualCamera.Transition.Time(FP_BLEND) } })

  parkFocusEntity = engine.addEntity()
  Transform.create(parkFocusEntity, { position: PARK_FOCUS })
  const makeCam = (fov: number, look: Entity, blend: number) => {
    const cam = engine.addEntity()
    Transform.create(cam)
    VirtualCamera.create(cam, {
      lookAtEntity: look,
      fov,
      defaultTransition: { transitionMode: VirtualCamera.Transition.Time(blend) }
    })
    return cam
  }
  for (const size of SIZES) {
    // one lens per room size (the default zoom's); the zoom moves the camera instead
    const zoomFovs = fovsFor(size)
    const fov = zoomFovs[ZOOM_DEFAULT]
    lensSets.push({
      size,
      fov,
      zoomFovs,
      cams: [makeCam(fov, focusEntity, ZOOM_BLEND_SECONDS)],
      slowCams: [makeCam(fov, focusEntity, PARK_FLY_SECONDS)]
    })
  }
  ZOOM_FOVS.forEach((fov, i) => parkCams.push(makeCam(PARK_FOVS[i], parkFocusEntity, inParkBlend())))
  useLenses(ROOM_SIZES[roomAt(angle)])
  place()
  activate(zoomLevel)

  engine.addSystem((dt: number) => {
    let changed = false
    if (landingTimer > 0) {
      landingTimer -= dt
      if (landingTimer <= 0) activate(zoomLevel)
    }
    if (Math.abs(zoomTarget - zoomF) > 0.0005) {
      // ease in towards the target, but never faster than a steady glide (no lurch on a long zoom)
      const want = (zoomTarget - zoomF) * Math.min(1, dt * ZOOM_EASE)
      const cap = ZOOM_MAX_SPEED * dt
      zoomF += Math.max(-cap, Math.min(cap, want))
      if (Math.abs(zoomTarget - zoomF) <= 0.0005) zoomF = zoomTarget
      const lvl = Math.round(zoomF)
      if (lvl !== zoomLevel) {
        zoomLevel = lvl
        if (inPark) activate(zoomLevel)
      }
      changed = true
    }
    if (spinVel !== 0) {
      targetYaw += spinVel * dt
      spinVel *= Math.exp(-dt * 4.5)
      if (Math.abs(spinVel) < 4) spinVel = 0
    }
    const diff = targetYaw - yaw
    if (Math.abs(diff) > 0.01) {
      yaw += diff * Math.min(1, dt * 14)
      changed = true
    }
    if (turnT < 1) {
      turnT = Math.min(1, turnT + dt / ROOM_TURN_SECONDS)
      const e = turnT * turnT * (3 - 2 * turnT)
      angle = turnFrom + (turnTo - turnFrom) * e
      changed = true
      if (turnT >= 1 && onTurned) {
        const done = onTurned
        onTurned = null
        done()
      }
    }
    if (changed) {
      place()
      placeFp()
    }
  })
}

/**
 * Swings the camera a quarter turn round the building to the neighbouring room.
 * dir = +1 for the room on the right, -1 for the room on the left.
 */
export function turnToNeighbour(dir: number, done: () => void) {
  turnRooms(dir, done)
}

/** Swings the camera round the building by this many rooms (+ to the right, - to the left). */
export function turnRooms(steps: number, done: () => void) {
  turnFrom = angle
  turnTo = angle + steps * 90
  turnT = 0
  onTurned = done
}

export function isTurning() {
  return turnT < 1
}

/** Park cameras blend in slowly (that's the glide up). */
function inParkBlend() {
  return PARK_FLY_SECONDS
}

/** A world direction (such as the pointer ray) turned into the room frame (the park uses world). */
export function worldDirToRoomFrame(d: { x: number; y: number; z: number }) {
  if (inPark) return { x: d.x, y: d.y, z: d.z }
  const r = (angle * Math.PI) / 180
  return { x: d.x * Math.cos(r) - d.z * Math.sin(r), y: d.y, z: d.x * Math.sin(r) + d.z * Math.cos(r) }
}

/** Spins the view around the room. Any angle, no limits. */
export function rotateView(degrees: number) {
  if (fp || parkFp) return // first person looks where the job is
  spinVel = 0
  if (Number.isFinite(degrees)) targetYaw += degrees
}

/** Let go of a spin while it's moving: it carries on a little and slows to a stop (degrees/second). */
export function flingView(degreesPerSecond: number) {
  if (fp || parkFp || !Number.isFinite(degreesPerSecond)) return
  spinVel = Math.max(-540, Math.min(540, degreesPerSecond))
}
let spinVel = 0

/** +1 zooms out one level, -1 zooms in one level. */
export function zoomView(steps: number) {
  if (fp || parkFp) return
  // a notch at a time (from the notch you're heading for)
  zoomTarget = Math.min(ZOOM_FOVS.length - 1, Math.max(0, Math.round(zoomTarget) + Math.round(steps)))
}

/** Zooms by a fraction of a notch (dragging the wheel, or dragging up/down with a mouse). */
export function zoomBy(notches: number) {
  if (fp || parkFp) return
  zoomTarget = Math.min(ZOOM_FOVS.length - 1, Math.max(0, zoomTarget + notches))
}

/** The zoom level (0 = closest) and how many there are, for the on-screen zoom wheel. */
export function getZoom() {
  return { level: zoomLevel, value: zoomF, levels: ZOOM_FOVS.length, locked: (fp !== null && !inPark) || (parkFp !== null && inPark) }
}

/** Jumps straight to a zoom level (the zoom wheel's notches). */
export function setZoom(level: number) {
  if (fp) return
  zoomTarget = Math.min(ZOOM_FOVS.length - 1, Math.max(0, Math.round(level)))
}

/** Camera position in the room frame (or in the world, while in the park). */
export function getCameraPosition(): Vector3 {
  if (fp && !inPark) return Vector3.create(fp.eye.x, fp.eye.y, fp.eye.z)
  if (parkFp && inPark) return Vector3.create(parkFp.eye.x, parkFp.eye.y, parkFp.eye.z)
  return inPark ? parkCamPosition : cameraPosition
}

/** Direction the camera sits in, seen from the room (degrees around the vertical axis). */
export function getCameraYawDeg(): number {
  // in first person, the side of the job the camera is on (so the walls behind it lower, not ahead)
  if (fp && !inPark) return (Math.atan2(fp.eye.z - fp.look.z, fp.eye.x - fp.look.x) * 180) / Math.PI
  return yaw
}

/**
 * Where a room-frame point appears on screen, as fractions of the screen (0..1 from the left and
 * from the top), or null if it is behind the camera. Used to float menus over things in the room.
 */
export function worldToScreen(x: number, y: number, z: number): { x: number; y: number } | null {
  const first = fp && !inPark
  const camPos = first ? fp!.eye : inPark ? parkCamPosition : cameraPosition
  const focus = first ? fp!.look : inPark ? PARK_FOCUS : FOCUS
  const fx = focus.x - camPos.x
  const fy = focus.y - camPos.y
  const fz = focus.z - camPos.z
  const fl = Math.sqrt(fx * fx + fy * fy + fz * fz)
  const f = { x: fx / fl, y: fy / fl, z: fz / fl }
  // right = up x forward, camUp = forward x right
  const rl = Math.sqrt(f.z * f.z + f.x * f.x)
  const r = { x: f.z / rl, y: 0, z: -f.x / rl }
  const u = { x: f.y * r.z - f.z * r.y, y: f.z * r.x - f.x * r.z, z: f.x * r.y - f.y * r.x }
  const px = x - camPos.x
  const py = y - camPos.y
  const pz = z - camPos.z
  const depth = px * f.x + py * f.y + pz * f.z
  if (depth <= 0.01) return null
  const canvas = UiCanvasInformation.getOrNull(engine.RootEntity)
  const aspect = canvas && canvas.height > 0 ? canvas.width / canvas.height : 16 / 9
  const lens = lensSets.find((l) => l.size === lensSize)
  const fov = first ? FP_FOV : inPark ? PARK_FOVS[ZOOM_DEFAULT] : lens ? lens.fov : ZOOM_FOVS[ZOOM_DEFAULT]
  const t = Math.tan(((fov / 2) * Math.PI) / 180)
  const nx = (px * r.x + py * r.y + pz * r.z) / (depth * t * aspect)
  const ny = (px * u.x + py * u.y + pz * u.z) / (depth * t)
  return { x: (nx + 1) / 2, y: (1 - ny) / 2 }
}
