import { AvatarShape, Billboard, BillboardMode, engine, Entity, Schemas, TextShape, Transform } from '@dcl/sdk/ecs'
import { Color3, Color4, Vector3 } from '@dcl/sdk/math'
import { isServer, registerMessages } from '@dcl/sdk/network'
import { getPlayer } from '@dcl/sdk/players'
import { buildDog, DogModel, hideWhileDressing, playPupClip, setPupBreed, showAvatar } from './characters'
import { AVATAR_SCALE } from './config'
import { tapGrow } from './phone'
import { t } from './lang'
import { carerPose, isInPark, parkPups, parkTapHandlers, startPlaydate } from './game'
import { LOOKS } from './ownerLooks'
import { getParkRoot, PARK_Y } from './park'
import { setPos, setRot, setScale, turnTowards, yawTo } from './parts'
import { PUPS, shownHeight } from './pups'

// The park is where pups make friends.
//
// Caramelo, a vira-lata caramelo, lives in the park, so there's always someone to play with. Tap him
// while one of your pups is up here and they have a play-date.
//
// Other players up in the park show here too, with their pups. Tap one of them (or one of their pups)
// to offer a play-date; they get a little Yes / Not now card. If they say yes, both pups bound over and play.
// If someone leaves halfway through, Caramelo runs over and finishes the play-date.

// ---------------------------------------------------------------- messages
const Messages = {
  /** client -> server: where I and my pups are in the park ({gone: true} when leaving it) */
  parkPose: Schemas.Map({ json: Schemas.String }),
  /** server -> clients: everyone's park poses */
  parkPeers: Schemas.Map({ json: Schemas.String }),
  /** client -> server -> client: would your pup like to play? */
  playAsk: Schemas.Map({ to: Schemas.String, json: Schemas.String }),
  playAsked: Schemas.Map({ from: Schemas.String, json: Schemas.String }),
  /** client -> server -> client: yes (with the meeting point) or not now */
  playAnswer: Schemas.Map({ to: Schemas.String, yes: Schemas.Boolean, json: Schemas.String }),
  playAnswered: Schemas.Map({ from: Schemas.String, yes: Schemas.Boolean, json: Schemas.String })
}
const room = registerMessages(Messages)

type PupPose = { b: string; n: string; x: number; z: number; y: number; m: boolean; p: boolean }
type Pose = { name: string; x: number; z: number; yaw: number; pups: PupPose[]; gone?: boolean }

/** What the UI shows: a play-date invitation waiting for an answer. */
export const parkHud = {
  ask: null as null | { from: string; fromName: string; pup: string; theirPup: string }
}

// ---------------------------------------------------------------- server side

/** Runs on the scene's server only: passes park poses and play-date messages between players. */
export function setupParkServer() {
  const poses: Record<string, { json: string; t: number }> = {}
  room.onMessage('parkPose', (data, ctx) => {
    if (!ctx || data.json.length > 4000) return
    if (data.json.includes('"gone":true')) delete poses[ctx.from]
    else poses[ctx.from] = { json: data.json, t: Date.now() }
  })
  room.onMessage('playAsk', (data, ctx) => {
    if (ctx) void room.send('playAsked', { from: ctx.from, json: data.json }, { to: [data.to] })
  })
  room.onMessage('playAnswer', (data, ctx) => {
    if (ctx) void room.send('playAnswered', { from: ctx.from, yes: data.yes, json: data.json }, { to: [data.to] })
  })
  let t = 0
  engine.addSystem((dt) => {
    t += dt
    if (t < 0.3) return
    t = 0
    const now = Date.now()
    const out: Record<string, Pose> = {}
    for (const [k, v] of Object.entries(poses)) {
      if (now - v.t > 4000) delete poses[k]
      else out[k] = JSON.parse(v.json) as Pose
    }
    if (Object.keys(out).length) void room.send('parkPeers', { json: JSON.stringify(out) })
  })
}

// ---------------------------------------------------------------- Caramelo, the park dog

const CARAMELO = 'Caramelo'
const WAYPOINTS = [
  { x: 7.2, z: 8.8 },
  { x: 8.8, z: 7.2 },
  { x: 8.7, z: 8.55 },
  { x: 7.15, z: 7.25 },
  { x: 8.0, z: 9.35 },
  { x: 9.3, z: 7.9 },
  { x: 6.8, z: 8.0 }
]
let caramelo: DogModel
let cBubble: Entity
const c = { x: 7.2, z: 8.8, yaw: 120, target: 0, wait: 2, play: 0, playAt: { x: 8, z: 8 }, bubble: 0 }

function parkParent(e: Entity) {
  const t = Transform.getMutable(e)
  if (t.parent !== getParkRoot()) t.parent = getParkRoot()
}

function buildCaramelo() {
  caramelo = buildDog(c.x, c.z, PUPS.find((p) => p.id === 'caramelo') ?? PUPS[0])
  parkParent(caramelo.root)
  cBubble = engine.addEntity()
  Transform.create(cBubble, { position: Vector3.create(c.x, PARK_Y + 0.6, c.z), scale: Vector3.Zero() })
  Billboard.create(cBubble, { billboardMode: BillboardMode.BM_ALL })
  TextShape.create(cBubble, { text: t('Play?', 'Brincar?'), fontSize: 1.1, textColor: Color4.fromHexString('#E0962A'), outlineColor: Color4.White(), outlineWidth: 0.3 })
  parkParent(cBubble)
}

/** Caramelo trots between favourite spots, sniffing about, or plays when asked. */
function caramoloStep(dt: number, time: number) {
  let moving = false
  let to: { x: number; z: number } | null = null
  if (c.play > 0) {
    c.play -= dt
    const near = Math.hypot(c.playAt.x - c.x, c.playAt.z - c.z) < 0.4
    const a = time * 2.4 + Math.PI
    to = near ? { x: c.playAt.x + Math.cos(a) * 0.2, z: c.playAt.z + Math.sin(a) * 0.2 } : c.playAt
  } else {
    c.wait -= dt
    if (c.wait <= 0) to = WAYPOINTS[c.target]
  }
  if (to) {
    const dx = to.x - c.x
    const dz = to.z - c.z
    const d = Math.hypot(dx, dz)
    const step = 0.42 * dt
    if (d > 0.02) {
      const k = Math.min(1, step / d)
      c.x += dx * k
      c.z += dz * k
      c.yaw = turnTowards(c.yaw, yawTo(dx, dz), dt * 8)
      moving = true
    } else if (c.play <= 0) {
      // reached a favourite spot: sniff about, then pick the next one
      c.wait = 2 + Math.random() * 4
      c.target = (c.target + 1 + Math.floor(Math.random() * (WAYPOINTS.length - 1))) % WAYPOINTS.length
    }
  }
  const visible = isInPark()
  const s = visible ? 1 : 0
  setScale(caramelo.root, s, s, s)
  setPos(caramelo.root, c.x, PARK_Y, c.z)
  setRot(caramelo.root, 0, c.yaw, 0)
  playPupClip(caramelo, c.play > 0 && !moving ? 'happy' : moving ? 'walk' : 'idle', moving ? 1.1 : 1)
  // "Play?" pops up now and then while he's free
  c.bubble -= dt
  const show = visible && c.play <= 0 && c.bubble > 0 && c.bubble < 2.2
  if (c.bubble <= 0) c.bubble = 6 + Math.random() * 5
  const bs = show ? 1 : 0
  setScale(cBubble, bs, bs, bs)
  setPos(cBubble, c.x, PARK_Y + shownHeight(caramelo.pup) + 0.3, c.z)
}

/** Caramelo bounds over to a meeting point to play. */
function carameloPlay(at: { x: number; z: number }, seconds = 8) {
  c.play = seconds
  c.playAt = at
}

// ---------------------------------------------------------------- other players

type Peer = { carer: Entity; pups: DogModel[]; pose: Pose; x: number; z: number; yaw: number; dressed: boolean; seen: number }
const peers = new Map<string, Peer>()
const me = () => (getPlayer()?.userId ?? '').toLowerCase()

/** Dresses a visiting carer as that player's own avatar (or a stand-in look until we know it). */
function dressPeer(e: Entity, address: string, name: string): boolean {
  const p = getPlayer({ userId: address })
  hideWhileDressing(e)
  if (p?.avatar) {
    AvatarShape.createOrReplace(e, {
      id: address,
      name: '', // no name tags
      bodyShape: p.avatar.bodyShapeUrn,
      skinColor: p.avatar.skinColor,
      hairColor: p.avatar.hairColor,
      eyeColor: p.avatar.eyesColor,
      wearables: p.wearables,
      emotes: [],
      forceRender: []
    })
    return true
  }
  const l = LOOKS[Math.abs([...address].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7)) % LOOKS.length]
  const W = (id: string) => `urn:decentraland:off-chain:base-avatars:${id}`
  AvatarShape.createOrReplace(e, {
    id: address,
    name: '', // no name tags
    bodyShape: W(l.body === 'F' ? 'BaseFemale' : 'BaseMale'),
    skinColor: Color3.fromHexString(l.skin),
    hairColor: Color3.fromHexString(l.hair),
    eyeColor: Color3.fromHexString(l.eyes),
    wearables: l.wearables.map(W),
    emotes: [],
    forceRender: []
  })
  return false
}

/** Everyone's park poses, from the server. */
export function onPeers(all: Record<string, Pose>) {
  const self = me()
  const now = Date.now()
  for (const [addr, pose] of Object.entries(all)) {
    if (addr.toLowerCase() === self || pose.gone) continue
    let peer = peers.get(addr)
    if (!peer) {
      const carer = engine.addEntity()
      Transform.create(carer, { position: Vector3.create(pose.x, PARK_Y, pose.z), scale: Vector3.create(AVATAR_SCALE, AVATAR_SCALE, AVATAR_SCALE) })
      parkParent(carer)
      peer = { carer, pups: [], pose, x: pose.x, z: pose.z, yaw: pose.yaw, dressed: false, seen: now }
      peer.dressed = dressPeer(carer, addr, pose.name)
      peers.set(addr, peer)
    }
    peer.pose = pose
    peer.seen = now
    // one dog model per visiting pup, re-dressed if the breed changes
    pose.pups.forEach((pp, i) => {
      const breed = PUPS.find((p) => p.id === pp.b) ?? PUPS[0]
      let d = peer!.pups[i]
      if (!d) {
        d = buildDog(pp.x, pp.z, breed)
        parkParent(d.root)
        peer!.pups[i] = d
      } else if (d.pup.id !== breed.id) setPupBreed(d, breed)
    })
  }
}

/** Smoothly moves visiting carers and pups to their latest poses; hides them outside the park. */
function peersStep(dt: number) {
  const now = Date.now()
  const shown = isInPark()
  for (const [addr, peer] of peers) {
    const stale = now - peer.seen > 5000
    if (!peer.dressed && now % 3000 < 40) peer.dressed = dressPeer(peer.carer, addr, peer.pose.name)
    const k = Math.min(1, dt * 6)
    peer.x += (peer.pose.x - peer.x) * k
    peer.z += (peer.pose.z - peer.z) * k
    peer.yaw = turnTowards(peer.yaw, peer.pose.yaw, dt * 8)
    const cs = shown && !stale ? AVATAR_SCALE : 0
    Transform.getMutable(peer.carer).position = Vector3.create(peer.x, PARK_Y, peer.z)
    setRot(peer.carer, 0, peer.yaw, 0)
    showAvatar(peer.carer, cs > 0, AVATAR_SCALE)
    peer.pups.forEach((d, i) => {
      const pp = peer.pose.pups[i]
      const s = shown && !stale && pp ? 1 : 0
      setScale(d.root, s, s, s)
      if (!pp) return
      const t = Transform.getMutable(d.root)
      const x = t.position.x + (pp.x - t.position.x) * k
      const z = t.position.z + (pp.z - t.position.z) * k
      setPos(d.root, x, PARK_Y, z)
      setRot(d.root, 0, pp.y, 0)
      playPupClip(d, pp.p && !pp.m ? 'happy' : pp.m ? 'walk' : 'idle', 1)
    })
    // gone a while: tidy them away
    if (now - peer.seen > 15000) {
      engine.removeEntity(peer.carer)
      for (const d of peer.pups) {
        engine.removeEntity(d.model)
        engine.removeEntity(d.voice)
        engine.removeEntity(d.bob)
        engine.removeEntity(d.root)
      }
      peers.delete(addr)
      // halfway through a play-date with them? Caramelo finishes it
      if (playingWith === addr) {
        carameloPlay(playSpot, 5)
        playingWith = ''
      }
    }
  }
}

// ---------------------------------------------------------------- play-dates

let playingWith = ''
let playSpot = { x: 8, z: 8 }
let poseTimer = 0
let wasInPark = false

/** Is the ray from the camera close to a point? Returns how far along it is (or -1). */
function rayHit(cam: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, x: number, y: number, z: number, r: number) {
  const hx = x - cam.x
  const hy = y - cam.y
  const hz = z - cam.z
  const l = Math.hypot(dir.x, dir.y, dir.z) || 1
  const a = (hx * dir.x + hy * dir.y + hz * dir.z) / l
  if (a <= 0) return -1
  return hx * hx + hy * hy + hz * hz - a * a < r * r ? a : -1
}

/** Taps in the park: Caramelo, or another player's pup. */
function parkTap(cam: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }): boolean {
  // Caramelo
  const ch = shownHeight(caramelo.pup)
  if (rayHit(cam, dir, c.x, PARK_Y + ch * 0.5, c.z, Math.max(0.2, ch * 0.7) * tapGrow('pup')) > 0) {
    if (c.play > 0) return true
    const mine = parkPups()
    if (!mine.length) {
      sayCaramelo(t('Woof? Bring a pup up to play!', 'Au? Traga um filhote para brincar!'))
      return true
    }
    const p = mine[0]
    const at = { x: (p.x + c.x) / 2, z: (p.z + c.z) / 2 }
    const name = startPlaydate(at, CARAMELO)
    if (name) carameloPlay(at)
    else sayCaramelo(t('Woof! Your pups are busy.', 'Au! Seus filhotes estão ocupados.'))
    return true
  }
  // another player (tap the person): ask them for a play-date with one of their pups
  for (const [addr, peer] of peers) {
    const pp = peer.pose.pups[0]
    if (!pp || rayHit(cam, dir, peer.x, PARK_Y + 0.34, peer.z, 0.24 * tapGrow('thing')) <= 0) continue
    const mine = parkPups()
    if (!mine.length) {
      sayCaramelo(t(`Bring a pup up to play with ${pp.n}!`, `Traga um filhote para brincar com ${pp.n}!`))
      return true
    }
    void room.send('playAsk', { to: addr, json: JSON.stringify({ fromName: getPlayer()?.name ?? t('A friend', 'Um amigo'), pup: mine[0].name, theirPup: pp.n }) })
    sayCaramelo(t(`Asked ${peer.pose.name} if ${pp.n} wants to play...`, `Perguntei a ${peer.pose.name} se ${pp.n} quer brincar...`))
    return true
  }
  // ...or one of their pups
  for (const [addr, peer] of peers) {
    for (let i = 0; i < peer.pups.length; i++) {
      const pp = peer.pose.pups[i]
      if (!pp) continue
      const h = shownHeight(peer.pups[i].pup)
      if (rayHit(cam, dir, pp.x, PARK_Y + h * 0.5, pp.z, Math.max(0.2, h * 0.7) * tapGrow('pup')) <= 0) continue
      const mine = parkPups()
      if (!mine.length) {
        sayCaramelo(t(`Bring a pup up to play with ${pp.n}!`, `Traga um filhote para brincar com ${pp.n}!`))
        return true
      }
      void room.send('playAsk', { to: addr, json: JSON.stringify({ fromName: getPlayer()?.name ?? t('A friend', 'Um amigo'), pup: mine[0].name, theirPup: pp.n }) })
      sayCaramelo(t(`Asked ${peer.pose.name} if ${pp.n} wants to play...`, `Perguntei a ${peer.pose.name} se ${pp.n} quer brincar...`))
      return true
    }
  }
  return false
}

let sayTimer = 0
/** Caramelo's bubble doubles as a little hint line in the park. */
function sayCaramelo(text: string) {
  TextShape.getMutable(cBubble).text = text
  c.bubble = 2.1
  sayTimer = 2.5
}

/** You answer a play-date invitation (from the UI). */
export function answerPlaydate(yes: boolean) {
  const ask = parkHud.ask
  parkHud.ask = null
  if (!ask) return
  const peer = peers.get(ask.from)
  const theirs = peer?.pose.pups.find((p) => p.n === ask.pup)
  const mine = parkPups().find((p) => p.name === ask.theirPup) ?? parkPups()[0]
  if (!yes || !mine || !theirs) {
    void room.send('playAnswer', { to: ask.from, yes: false, json: '{}' })
    return
  }
  const at = { x: (mine.x + theirs.x) / 2, z: (mine.z + theirs.z) / 2 }
  const name = startPlaydate(at, `${ask.pup} (${ask.fromName})`, mine.name)
  playingWith = ask.from
  playSpot = at
  void room.send('playAnswer', { to: ask.from, yes: !!name, json: JSON.stringify({ x: at.x, z: at.z, pup: name, theirPup: ask.pup }) })
}

export function setupParkFriends() {
  buildCaramelo()
  parkTapHandlers.push(parkTap)
  room.onMessage('parkPeers', (data) => {
    try {
      onPeers(JSON.parse(data.json) as Record<string, Pose>)
    } catch (e) {
      console.log('park: bad peers', e)
    }
  })
  room.onMessage('playAsked', (data) => {
    if (!isInPark() || !parkPups().length) {
      void room.send('playAnswer', { to: data.from, yes: false, json: '{}' })
      return
    }
    try {
      const j = JSON.parse(data.json) as { fromName: string; pup: string; theirPup: string }
      parkHud.ask = { from: data.from, fromName: j.fromName, pup: j.pup, theirPup: j.theirPup }
    } catch (e) {
      console.log('park: bad invitation', e)
    }
  })
  room.onMessage('playAnswered', (data) => {
    if (!data.yes) {
      sayCaramelo(t('Maybe next time!', 'Fica para a próxima!'))
      return
    }
    try {
      const j = JSON.parse(data.json) as { x: number; z: number; pup: string; theirPup: string }
      const peer = peers.get(data.from)
      startPlaydate({ x: j.x, z: j.z }, `${j.pup} (${peer?.pose.name ?? t('a friend', 'um amigo')})`, j.theirPup)
      playingWith = data.from
      playSpot = { x: j.x, z: j.z }
    } catch (e) {
      console.log('park: bad answer', e)
    }
  })

  let time = 0
  engine.addSystem((dt) => {
    time += dt
    caramoloStep(dt, time)
    peersStep(dt)
    if (sayTimer > 0) {
      sayTimer -= dt
      if (sayTimer <= 0) TextShape.getMutable(cBubble).text = t('Play?', 'Brincar?')
    }
    // tell the others where you and your pups are (and when you've left)
    const inPark = isInPark()
    poseTimer -= dt
    if (inPark && poseTimer <= 0) {
      poseTimer = 0.3
      const v = carerPose()
      const pose: Pose = {
        name: getPlayer()?.name ?? 'Player',
        x: +v.x.toFixed(2),
        z: +v.z.toFixed(2),
        yaw: Math.round(v.yaw),
        pups: parkPups()
          .slice(0, 6)
          .map((p) => ({ b: p.breed, n: p.name, x: +p.x.toFixed(2), z: +p.z.toFixed(2), y: Math.round(p.yaw), m: p.moving, p: p.playing }))
      }
      void room.send('parkPose', { json: JSON.stringify(pose) })
    } else if (!inPark && wasInPark) {
      void room.send('parkPose', { json: JSON.stringify({ gone: true }) })
    }
    wasInPark = inPark
  })
}

/** Dev/tests: tap Caramelo. */
export function devTapCaramelo() {
  return parkTap({ x: c.x, y: PARK_Y + 2, z: c.z }, { x: 0, y: -1, z: 0 })
}

export { isServer }
