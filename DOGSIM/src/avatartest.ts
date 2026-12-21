import { AvatarShape, Billboard, BillboardMode, engine, Entity, TextShape, Transform, VisibilityComponent } from '@dcl/sdk/ecs'
import { Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { getPlayer } from '@dcl/sdk/players'
import { AVATAR_SCALE, FLOOR_Y } from './config'
import { getCurrentRoom, ROOMS } from './room'
import { LOOKS } from './ownerLooks'

// Admin: a row of test avatars, A to F, each set up a different way, to find out on a phone which
// set-ups the phone explorer draws (the carer, a copy of your avatar, wasn't showing there).
//   A  like the carer now: in the room, at its small size from the start
//   B  like the carer used to be: in the room, made at a zero size, then grown after a second
//   C  not in the room (no parent), at the small size, in the same place
//   D  in the room, full size
//   E  in the room, small, in a plain base outfit (like the park walkers)
//   F  in the room, small, hidden for a second, then shown

const W = (id: string) => `urn:decentraland:off-chain:base-avatars:${id}`
const BASE = LOOKS[1].wearables.map(W)
const BASE_BODY = LOOKS[1].body === 'F' ? 'BaseFemale' : 'BaseMale'

let made: Entity[] = []
let pending: { e: Entity; t: number; what: 'grow' | 'show' }[] = []

function outfit(i: number, base: boolean) {
  const me = getPlayer()
  const mine = !base && me?.avatar?.bodyShapeUrn && me.wearables?.length
  return {
    id: 'test-' + i,
    name: '',
    bodyShape: mine ? me!.avatar!.bodyShapeUrn : W(BASE_BODY),
    skinColor: mine ? me!.avatar!.skinColor : undefined,
    hairColor: mine ? me!.avatar!.hairColor : undefined,
    eyeColor: mine ? me!.avatar!.eyesColor : undefined,
    wearables: mine ? me!.wearables : BASE,
    emotes: [],
    forceRender: []
  }
}

/** Shows the row of test avatars in the room you're in, or takes it away. True if it's now showing. */
export function toggleAvatarTest(): boolean {
  if (made.length) {
    for (const e of made) engine.removeEntityWithChildren(e)
    made = []
    pending = []
    return false
  }
  const room = getCurrentRoom()
  const root = ROOMS[room].root
  const rt = Transform.get(root)
  const S = AVATAR_SCALE
  for (let i = 0; i < 6; i++) {
    const letter = 'ABCDEF'[i]
    const local = Vector3.create(7.0 + i * 0.5, FLOOR_Y, 8.9)
    const e = engine.addEntity()
    if (letter === 'C') {
      // the same spot, worked out in the world (the room's own position and turn)
      const p = Vector3.add(rt.position, Vector3.rotate(local, rt.rotation))
      Transform.create(e, { position: p, rotation: rt.rotation, scale: Vector3.create(S, S, S) })
    } else {
      const s = letter === 'D' ? 1 : letter === 'B' ? 0 : S
      Transform.create(e, { parent: root, position: local, rotation: Quaternion.fromEulerDegrees(0, 180, 0), scale: Vector3.create(s, s, s) })
    }
    if (letter === 'F') VisibilityComponent.create(e, { visible: false })
    AvatarShape.create(e, outfit(i, letter === 'E'))
    if (letter === 'B') pending.push({ e, t: 1, what: 'grow' })
    if (letter === 'F') pending.push({ e, t: 1, what: 'show' })
    made.push(e)
    // its letter, floating over it
    const tag = engine.addEntity()
    Transform.create(tag, { parent: root, position: Vector3.create(local.x, FLOOR_Y + (letter === 'D' ? 2.2 : 0.95), local.z) })
    TextShape.create(tag, { text: letter, fontSize: 3, textColor: Color4.fromHexString('#FF3C78'), outlineWidth: 0.2, outlineColor: Color4.White() })
    Billboard.create(tag, { billboardMode: BillboardMode.BM_Y })
    made.push(tag)
  }
  return true
}

engine.addSystem(function avatarTestSystem(dt: number) {
  for (const p of pending) {
    if (p.t <= 0) continue
    p.t -= dt
    if (p.t > 0) continue
    if (p.what === 'grow') Transform.getMutable(p.e).scale = Vector3.create(AVATAR_SCALE, AVATAR_SCALE, AVATAR_SCALE)
    else VisibilityComponent.createOrReplace(p.e, { visible: true })
  }
})
