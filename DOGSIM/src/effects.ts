import { Billboard, BillboardMode, engine, Entity, TextShape, Transform } from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { FLOOR_Y } from './config'
import { group, model, part, setPos, setScale } from './parts'

// Floating hearts, a speech bubble over the pup, a green "+5" when you earn coins, and a little ring
// where you click.

type Heart = { e: Entity; t: number; x: number; y: number; z: number; drift: number; size: number }
const hearts: Heart[] = []
const HEART_LIFE = 1.5

/** The "+n" that floats up when you earn coins (a few, so quick earnings can overlap). */
type CoinPop = { e: Entity; t: number; x: number; y: number; z: number }
const coinPops: CoinPop[] = []
/** How long a coin pop-up lasts (seconds), how far it floats up (metres), and its text size. */
const COIN_POP_LIFE = 1.6
const COIN_POP_RISE = 0.35
const COIN_POP_SIZE = 1.3

/**
 * Each pup has its own voice: a speech bubble ("Woof!") and a needs bubble ("Hungry · Muddy",
 * shown while it isn't talking). The game points these functions at one pup at a time with
 * useVoice().
 */
export type Voice = { bubble: Entity; bubbleTimer: number; needBubble: Entity; needText: string; needShown: number; space: Entity | undefined }
const voices: Voice[] = []
let cur: Voice
let marker: Entity
let markerTimer = 1

export function setupEffects() {
  for (let i = 0; i < 10; i++) {
    const e = group(undefined, [8, -5, 8])
    Billboard.create(e, { billboardMode: BillboardMode.BM_ALL })
    // A modelled puffy heart with a little shine (assets/props/heart.glb).
    model(e, 'heart.glb', [0, 0, 0])
    setScale(e, 0, 0, 0)
    hearts.push({ e, t: -1, x: 0, y: 0, z: 0, drift: 0, size: 0.1 })
  }

  for (let i = 0; i < 4; i++) {
    const e = group(undefined, [8, -5, 8])
    setScale(e, 0, 0, 0)
    Billboard.create(e, { billboardMode: BillboardMode.BM_ALL })
    TextShape.create(e, {
      text: '',
      fontSize: COIN_POP_SIZE,
      textColor: Color4.fromHexString('#2FA866'),
      outlineColor: Color4.White(),
      outlineWidth: 0.25
    })
    coinPops.push({ e, t: -1, x: 0, y: 0, z: 0 })
  }

  cur = makeVoice()
  marker = part(undefined, 'cyl', [8, -5, 8], [0, 0, 0], '#FF8FAB', [0, 0, 0], 0.8)

  engine.addSystem(effectsSystem)
}

/** A speech bubble and a needs bubble for one pup. */
export function makeVoice(): Voice {
  const bubble = engine.addEntity()
  Transform.create(bubble, { position: Vector3.create(8, -5, 8), scale: Vector3.Zero() })
  Billboard.create(bubble, { billboardMode: BillboardMode.BM_ALL })
  TextShape.create(bubble, {
    text: 'Woof!',
    fontSize: 1.4,
    textColor: Color4.fromHexString('#FF5C8A'),
    outlineColor: Color4.White(),
    outlineWidth: 0.25
  })

  const needBubble = engine.addEntity()
  Transform.create(needBubble, { position: Vector3.create(8, -5, 8), scale: Vector3.Zero() })
  Billboard.create(needBubble, { billboardMode: BillboardMode.BM_ALL })
  TextShape.create(needBubble, {
    text: '',
    fontSize: 1.1,
    textColor: Color4.fromHexString('#7A5AA6'),
    outlineColor: Color4.White(),
    outlineWidth: 0.3
  })
  const v: Voice = { bubble, bubbleTimer: 0, needBubble, needText: '', needShown: 0, space: undefined }
  voices.push(v)
  return v
}

/** Points say(), showNeeds() and friends at this pup. */
export function useVoice(v: Voice) {
  cur = v
}

// Effects are positioned in the room frame and hang off a room's root entity, so they show in the
// right room. Hearts and the speech bubble follow the pup's room; the click marker the vet's room.
let playerSpace: Entity | undefined

function setParent(e: Entity, parent: Entity | undefined) {
  const t = Transform.getMutable(e)
  if (t.parent !== parent) t.parent = parent
}

/** The room root the pup is in. */
export function setDogSpace(e: Entity) {
  cur.space = e
  setParent(cur.bubble, e)
  setParent(cur.needBubble, e)
}

/** What the pup needs, shown over its head ('' hides it). */
export function showNeeds(text: string) {
  if (text !== cur.needText) {
    cur.needText = text
    if (text) TextShape.getMutable(cur.needBubble).text = text
  }
}

/** Puts the needs bubble over the pup (it hides itself while the pup is talking). */
export function needsAt(x: number, y: number, z: number) {
  setPos(cur.needBubble, x, y, z)
}

/** The room root the vet is in. */
export function setPlayerSpace(e: Entity) {
  playerSpace = e
  setParent(marker, e)
}

/** Pops a heart that floats up from (x, y, z). */
export function spawnHeart(x: number, y: number, z: number) {
  const h = hearts.find((h) => h.t < 0) ?? hearts[0]
  setParent(h.e, cur.space)
  h.t = 0
  h.x = x + (Math.random() - 0.5) * 0.12
  h.y = y
  h.z = z + (Math.random() - 0.5) * 0.12
  h.drift = Math.random() * Math.PI * 2
  h.size = 0.07 + Math.random() * 0.05
}

/** Admin, for filming ads: no "+n" coins popping up in the world (they read as money in an ad). */
export const filming = { hideCoins: false }

/** Coins earned: a small green "+n" that pops up at (x, y, z) in this room and floats away. */
export function spawnCoins(n: number, space: Entity, x: number, y: number, z: number) {
  if (filming.hideCoins) return
  // a free one, or the one that has been up the longest
  const c = coinPops.find((c) => c.t < 0) ?? coinPops.reduce((a, b) => (b.t > a.t ? b : a))
  setParent(c.e, space)
  TextShape.getMutable(c.e).text = `+${n}`
  c.t = 0
  c.x = x
  c.y = y
  c.z = z
}

/** Shows a short word above the pup, e.g. 'Woof!' or 'zzz'. */
export function say(text: string, seconds = 1.4) {
  TextShape.getMutable(cur.bubble).text = text
  cur.bubbleTimer = seconds
}

export function bubbleAt(x: number, y: number, z: number) {
  setPos(cur.bubble, x, y, z)
}

/** A pink ring that pops on the floor where the player clicked. */
export function showMarker(x: number, z: number, floorY = FLOOR_Y) {
  setPos(marker, x, floorY + 0.012, z)
  markerTimer = 0
}

function effectsSystem(dt: number) {
  for (const h of hearts) {
    if (h.t < 0) continue
    h.t += dt
    const k = h.t / HEART_LIFE
    if (k >= 1) {
      h.t = -1
      setScale(h.e, 0, 0, 0)
      continue
    }
    // Pop in with a little overshoot, float up wobbling, then shrink away.
    const pop = k < 0.15 ? Math.sin((k / 0.15) * Math.PI * 0.5) * 1.25 : k > 0.75 ? (1 - k) / 0.25 : 1
    const s = h.size * pop
    setScale(h.e, s, s, s)
    setPos(h.e, h.x + Math.sin(h.t * 5 + h.drift) * 0.04, h.y + k * 0.45, h.z + Math.cos(h.t * 4 + h.drift) * 0.03)
  }

  for (const c of coinPops) {
    if (c.t < 0) continue
    c.t += dt
    const k = c.t / COIN_POP_LIFE
    if (k >= 1) {
      c.t = -1
      setScale(c.e, 0, 0, 0)
      continue
    }
    // Pop in a touch too big and settle, float up slowing down, then shrink away.
    const s = k < 0.12 ? (k / 0.12) * 1.25 : k < 0.22 ? 1.25 - ((k - 0.12) / 0.1) * 0.25 : k > 0.75 ? (1 - k) / 0.25 : 1
    setScale(c.e, s, s, s)
    setPos(c.e, c.x, c.y + (1 - (1 - k) * (1 - k)) * COIN_POP_RISE, c.z)
  }

  for (const v of voices) {
    if (v.bubbleTimer > 0) {
      v.bubbleTimer -= dt
      const k = Math.min(1, Math.min(v.bubbleTimer * 4, 1))
      const s = k * (1 + Math.sin(v.bubbleTimer * 18) * 0.05)
      setScale(v.bubble, s, s, s)
    } else {
      setScale(v.bubble, 0, 0, 0)
    }

    // the needs bubble steps aside while the pup is talking, and gently bobs
    const want = v.needText && v.bubbleTimer <= 0 ? 1 : 0
    v.needShown += (want - v.needShown) * Math.min(1, dt * 8)
    const ns = v.needShown < 0.02 ? 0 : v.needShown * (1 + Math.sin(Date.now() / 260) * 0.03)
    setScale(v.needBubble, ns, ns, ns)
  }

  if (markerTimer < 1) {
    markerTimer += dt * 2.2
    const k = Math.min(1, markerTimer)
    // a quick ripple that grows and is gone (a flattened disc still shows its top, so it's
    // scaled right down to nothing at the end rather than left lying on the floor)
    const s = k >= 1 ? 0 : (0.08 + k * 0.16) * (k > 0.7 ? (1 - k) / 0.3 : 1)
    setScale(marker, s, k >= 1 ? 0 : 0.008 * (1 - k), s)
  }
}
