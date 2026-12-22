import { engine, Entity, InputAction, inputSystem, MainCamera, PointerEventType, PrimaryPointerInfo, Transform, VirtualCamera } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'

// ---------------------------------------------------------------- freecam (Admin, for filming)
// A camera you fly round the scene yourself, for trailer shots. It starts where the game's camera
// is, looking the same way, and glides: moves and turns ease in and out, so a shot is smooth even
// with keys.
//
//   W / S         forward and back, the way you're looking
//   A / D         sideways
//   Space / Shift up and down
//   drag          look around (hold the mouse button or a finger down and move)
//   1 / 2         zoom the lens in and out
//   3 / 4         slower and faster
//
// While it's on the game's own camera and keys wait (see camera.ts, setCameraOverride, and the
// input handler in game.ts); turning it off puts the game's view back where it was.

/** The scene is 3 x 3 parcels around the base one: x and z from -16 to 32 m. Decentraland switches
 * a scene's camera off if it leaves the scene, so freecam stays just inside. */
const MIN_XZ = -15.6
const MAX_XZ = 31.6
const MIN_Y = 0.15
const MAX_Y = 30

const SPEEDS = [0.25, 0.5, 1, 1.8, 3, 5]
const LOOK_SENS = 0.16 // degrees per pixel dragged
const FOV_MIN = 15
const FOV_MAX = 90

type Free = {
  pos: Vector3
  vel: Vector3
  yaw: number
  pitch: number
  wantYaw: number
  wantPitch: number
  fov: number
  wantFov: number
  speed: number
  cam: Entity
  look: Entity
}
let free: Free | null = null
let override: ((e: Entity | null) => void) | null = null

/** camera.ts hands over its "use this camera instead" switch. */
export function linkFreecam(setOverride: (e: Entity | null) => void) {
  override = setOverride
}

export function isFreecam() {
  return free !== null
}

function forward(yaw: number, pitch: number) {
  const y = (yaw * Math.PI) / 180
  const p = (pitch * Math.PI) / 180
  return Vector3.create(Math.sin(y) * Math.cos(p), -Math.sin(p), Math.cos(y) * Math.cos(p))
}

/** Starts freecam from the view the game is showing now. */
export function startFreecam() {
  if (free) return
  const vc = MainCamera.getOrNull(engine.CameraEntity)?.virtualCameraEntity
  let pos = Vector3.create(8, 4, 2)
  let target = Vector3.create(8, 1, 8)
  let fov = 50
  if (vc !== undefined && Transform.has(vc as Entity)) {
    pos = Vector3.clone(Transform.get(vc as Entity).position)
    const v = VirtualCamera.getOrNull(vc as Entity)
    if (v) {
      fov = v.fov ?? fov
      const la = v.lookAtEntity as Entity | undefined
      if (la !== undefined && Transform.has(la)) target = Vector3.clone(Transform.get(la).position)
      else target = Vector3.add(pos, Vector3.rotate(Vector3.Forward(), Transform.get(vc as Entity).rotation))
    }
  }
  const d = Vector3.normalize(Vector3.subtract(target, pos))
  const yaw = (Math.atan2(d.x, d.z) * 180) / Math.PI
  const pitch = (-Math.asin(Math.max(-1, Math.min(1, d.y))) * 180) / Math.PI
  const cam = engine.addEntity()
  const look = engine.addEntity()
  Transform.create(cam, { position: pos })
  Transform.create(look, { position: target })
  VirtualCamera.create(cam, { lookAtEntity: look, fov, defaultTransition: { transitionMode: VirtualCamera.Transition.Time(0.4) } })
  free = { pos, vel: Vector3.Zero(), yaw, pitch, wantYaw: yaw, wantPitch: pitch, fov, wantFov: fov, speed: 2, cam, look }
  place(free)
  override?.(cam)
}

/** Back to the game's own camera. */
export function stopFreecam() {
  if (!free) return
  const f = free
  free = null
  override?.(null)
  engine.removeEntity(f.cam)
  engine.removeEntity(f.look)
}

function place(f: Free) {
  Transform.getMutable(f.cam).position = f.pos
  Transform.getMutable(f.cam).rotation = Quaternion.fromEulerDegrees(f.pitch, f.yaw, 0)
  Transform.getMutable(f.look).position = Vector3.add(f.pos, forward(f.yaw, f.pitch))
  const v = VirtualCamera.getMutable(f.cam)
  if (Math.abs((v.fov ?? 0) - f.fov) > 0.01) v.fov = f.fov
}

const key = (a: InputAction) => (inputSystem.isPressed(a) ? 1 : 0)
const tapped = (a: InputAction) => inputSystem.isTriggered(a, PointerEventType.PET_DOWN)

/** Every frame while freecam is on (called by the game's input handler, which then stops). */
export function freecamStep(dt: number, uiPressed: boolean) {
  const f = free
  if (!f || dt <= 0) return
  // speed and lens steps
  const si = SPEEDS.indexOf(f.speed)
  if (tapped(InputAction.IA_ACTION_5)) f.speed = SPEEDS[Math.max(0, (si < 0 ? 2 : si) - 1)]
  if (tapped(InputAction.IA_ACTION_6)) f.speed = SPEEDS[Math.min(SPEEDS.length - 1, (si < 0 ? 2 : si) + 1)]
  if (key(InputAction.IA_ACTION_3)) f.wantFov = Math.max(FOV_MIN, f.wantFov - 22 * dt)
  if (key(InputAction.IA_ACTION_4)) f.wantFov = Math.min(FOV_MAX, f.wantFov + 22 * dt)
  // look: drag (not on a button)
  if (inputSystem.isPressed(InputAction.IA_POINTER) && !uiPressed) {
    const d = PrimaryPointerInfo.getOrNull(engine.RootEntity)?.screenDelta
    if (d) {
      f.wantYaw += d.x * LOOK_SENS
      f.wantPitch = Math.max(-85, Math.min(85, f.wantPitch + d.y * LOOK_SENS))
    }
  }
  // move: forward/back where you look, sideways flat, up/down straight
  const fw = forward(f.yaw, f.pitch)
  const right = Vector3.create(Math.cos((f.yaw * Math.PI) / 180), 0, -Math.sin((f.yaw * Math.PI) / 180))
  const fb = key(InputAction.IA_FORWARD) - key(InputAction.IA_BACKWARD)
  const lr = key(InputAction.IA_RIGHT) - key(InputAction.IA_LEFT)
  const ud = key(InputAction.IA_JUMP) - key(InputAction.IA_WALK)
  let want = Vector3.add(Vector3.add(Vector3.scale(fw, fb), Vector3.scale(right, lr)), Vector3.create(0, ud, 0))
  const len = Vector3.length(want)
  if (len > 1) want = Vector3.scale(want, 1 / len)
  want = Vector3.scale(want, f.speed)
  // ease: a soft start and a soft stop
  const k = 1 - Math.exp(-dt * 3.2)
  f.vel = Vector3.add(f.vel, Vector3.scale(Vector3.subtract(want, f.vel), k))
  const p = Vector3.add(f.pos, Vector3.scale(f.vel, dt))
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
  f.pos = Vector3.create(clamp(p.x, MIN_XZ, MAX_XZ), clamp(p.y, MIN_Y, MAX_Y), clamp(p.z, MIN_XZ, MAX_XZ))
  const kl = 1 - Math.exp(-dt * 9)
  f.yaw += (f.wantYaw - f.yaw) * kl
  f.pitch += (f.wantPitch - f.pitch) * kl
  f.fov += (f.wantFov - f.fov) * (1 - Math.exp(-dt * 5))
  place(f)
}

/** Dev/tests: where freecam is and how it's set. */
export function devFreecam() {
  return free ? { pos: free.pos, yaw: free.yaw, pitch: free.pitch, fov: free.fov, speed: free.speed } : null
}
