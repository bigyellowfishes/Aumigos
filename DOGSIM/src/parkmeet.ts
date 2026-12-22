import { AvatarShape, Billboard, BillboardMode, engine, Entity, TextShape, Transform } from '@dcl/sdk/ecs'
import { Color3, Color4, Vector3 } from '@dcl/sdk/math'
import { tapGrow } from './phone'
import { buildDog, buildVet, DogModel, hideWhileDressing, playPupClip, showAvatar, VetModel } from './characters'
import { AVATAR_SCALE } from './config'
import { t } from './lang'
import { claimIntroPup, finishIntro, introCarer, introPupPos, introSay, isInPark, parkTapHandlers, setIntroPup } from './game'
import { LOOKS } from './ownerLooks'
import { getParkRoot, PARK_Y } from './park'
import { nearestFree, PARK_SPACE } from './room'
import { setParkFirstPerson } from './camera'
import { model, paint, part, setPos, setRot, setScale, turnTowards, yawTo } from './parts'
import { Pup, PUPS, shownHeight } from './pups'
import { sfx } from './sfx'
import { rayHit } from './stations'

// People out walking their dogs in the park. Tap one of them (the person) and ask for a play-date:
// a game of fetch with both pups, seen through your own eyes. Your pup waits on your left, theirs on
// your right; tap the grass to throw. Throw left and your pup fetches, right and theirs does, down the
// middle and both dash for it and bump. Take turns and they make friends (a heart each time); throw
// to the same pup twice and the other gets jealous, and three grumps make a squabble.

type P = { x: number; z: number }
type Ray = { cam: { x: number; y: number; z: number }; dir: { x: number; y: number; z: number } }

/** The people (names and their dogs' names kept free of accents, so in-world text always renders). */
const PEOPLE: { name: string; dog: string; breed: string; temper: number }[] = [
  { name: 'Ana', dog: 'Biscoito', breed: 'beagle', temper: 0.36 },
  { name: 'Bruno', dog: 'Paçoca', breed: 'boxer', temper: 0.46 },
  { name: 'Lia', dog: 'Tapioca', breed: 'cavalier', temper: 0.32 },
  { name: 'Diego', dog: 'Nescau', breed: 'collie', temper: 0.42 }
]

/** Their walk round the edge of the park (the other way round from yours). */
const LOOP: P[] = [
  { x: 6.15, z: 6.55 },
  { x: 6.1, z: 8.3 },
  { x: 7.3, z: 9.95 },
  { x: 9.0, z: 9.85 },
  { x: 10.5, z: 9.7 },
  { x: 10.5, z: 8.1 },
  { x: 9.6, z: 6.5 },
  { x: 8.1, z: 6.15 }
]

/** The walkers as little chibi carers instead of avatars (off: avatars everywhere, phones too). */
const CHIBI_WALKERS = false

type Walker = {
  who: (typeof PEOPLE)[number]
  pup: Pup
  /** A Decentraland avatar (or, with CHIBI_WALKERS, the little chibi carer in their colours). */
  avatar: Entity | null
  chibi: VetModel | null
  dog: DogModel
  bubble: Entity
  bubbleT: number
  x: number
  z: number
  yaw: number
  moving: boolean
  dx: number
  dz: number
  dyaw: number
  dogMoving: boolean
  k: number
  wait: number
  /** Seconds before they'll try another play-date (after a squabble). */
  cooldown: number
  /** Playing with your pup (seconds left). */
  play: number
}
const walkers: Walker[] = []

/** What the UI shows: asking for a play-date, and the introduction in progress. */
export const meetHud = {
  ask: null as null | { w: number; name: string; dog: string; breed: string },
  /** The game of fetch in progress. */
  intro: null as null | {
    mine: { name: string; breed: string }
    theirs: { name: string; breed: string; owner: string }
    /** Hearts earned (taking turns) and the goal. */
    fun: number
    goal: number
    /** Grumps (jealousy, bumps) and how many make a squabble. */
    grumps: number
    maxGrumps: number
    /** Whose turn it'd be fairest to throw to: 0 yours (left), 1 theirs (right), -1 either. */
    turn: number
    /** The ball's at your feet: tap to throw. */
    ready: boolean
    phase: 'play' | 'fight' | 'friends'
    /** A word for what just happened ('' for none). */
    note: string
    firstThrow: boolean
  }
}
type Mood = 'calm' | 'unsure' | 'stiff' | 'fight'

// ---------------------------------------------------------------- the walkers

function look(i: number) {
  return LOOKS[(i * 7 + 3) % LOOKS.length]
}

function buildWalker(i: number, start: number) {
  const who = PEOPLE[i]
  const pup = PUPS.find((p) => p.id === who.breed) ?? PUPS[i % PUPS.length]
  const p = LOOP[start]
  const l = look(i)
  let avatar: Entity | null = null
  let chibi: VetModel | null = null
  if (CHIBI_WALKERS) {
    chibi = buildVet(p.x, p.z)
    for (const e of chibi.skin) paint(e, l.skin)
    for (const e of chibi.hair) paint(e, l.hair)
    Transform.getMutable(chibi.root).parent = getParkRoot()
  } else {
    avatar = engine.addEntity()
    Transform.create(avatar, { parent: getParkRoot(), position: Vector3.create(p.x, PARK_Y, p.z), scale: Vector3.create(AVATAR_SCALE, AVATAR_SCALE, AVATAR_SCALE) })
    const W = (id: string) => `urn:decentraland:off-chain:base-avatars:${id}`
    hideWhileDressing(avatar)
    AvatarShape.create(avatar, {
      id: `walker-${i}`,
      name: '', // no name tags
      bodyShape: W(l.body === 'F' ? 'BaseFemale' : 'BaseMale'),
      skinColor: Color3.fromHexString(l.skin),
      hairColor: Color3.fromHexString(l.hair),
      eyeColor: Color3.fromHexString(l.eyes),
      wearables: l.wearables.map(W),
      emotes: [],
      forceRender: []
    })
  }
  const dog = buildDog(p.x + 0.3, p.z, pup)
  Transform.getMutable(dog.root).parent = getParkRoot()
  const bubble = engine.addEntity()
  Transform.create(bubble, { parent: getParkRoot(), position: Vector3.create(p.x, PARK_Y + 0.9, p.z), scale: Vector3.Zero() })
  Billboard.create(bubble, { billboardMode: BillboardMode.BM_ALL })
  TextShape.create(bubble, { text: '', fontSize: 1.0, textColor: Color4.fromHexString('#7A5AA6'), outlineColor: Color4.White(), outlineWidth: 0.3 })
  walkers.push({ who, pup, avatar, chibi, dog, bubble, bubbleT: 0, x: p.x, z: p.z, yaw: 0, moving: false, dx: p.x + 0.3, dz: p.z, dyaw: 0, dogMoving: false, k: (start + 1) % LOOP.length, wait: 1 + i * 2, cooldown: 0, play: 0 })
}

function walkerSay(w: Walker, text: string, seconds = 2.4) {
  TextShape.getMutable(w.bubble).text = text
  w.bubbleT = seconds
}

/** Moves a point towards a goal at a speed; true once there. */
function stepTo(p: { x: number; z: number }, goal: P, speed: number, dt: number) {
  const dx = goal.x - p.x
  const dz = goal.z - p.z
  const d = Math.hypot(dx, dz)
  if (d < 0.02) return true
  const k = Math.min(1, (speed * dt) / d)
  p.x += dx * k
  p.z += dz * k
  return false
}

/** While a game of fetch is on, the other walkers wait at the edge rather than stroll through it. */
function keepOffField(w: Walker): boolean {
  const f = fetch
  if (!f || walkers[f.wi] === w) return false
  const zx = f.c.x + f.ax * 1.1
  const zz = f.c.z + f.az * 1.1
  const R = 1.7
  if (Math.hypot(w.x - zx, w.z - zz) < R) return false // already in it: walk on out
  const n = LOOP[w.k]
  const mx = (w.x + n.x) / 2
  const mz = (w.z + n.z) / 2
  return Math.hypot(n.x - zx, n.z - zz) < R || Math.hypot(mx - zx, mz - zz) < R
}

function walkerStep(w: Walker, dt: number, time: number, shown: boolean, inIntro: boolean) {
  if (w.cooldown > 0) w.cooldown -= dt
  const was = { x: w.x, z: w.z }
  if (!inIntro) {
    if (w.play > 0) {
      // playing with your pup: their dog bounds round the meeting point, they watch
      w.play -= dt
    } else {
      w.wait -= dt
      if (w.wait <= 0 && !keepOffField(w) && stepTo(w, LOOP[w.k], 0.42, dt)) {
        w.k = (w.k + 1) % LOOP.length
        // now and then they stop for a moment (to admire the pond, or chat)
        if (Math.random() < 0.3) w.wait = 1.5 + Math.random() * 2.5
      }
    }
  }
  w.moving = Math.hypot(w.x - was.x, w.z - was.z) > 0.0015
  if (w.moving) w.yaw = turnTowards(w.yaw, yawTo(w.x - was.x, w.z - was.z), dt * 8)
  // the dog trots along at their side (unless it's being introduced or playing)
  const dwas = { x: w.dx, z: w.dz }
  if (!inIntro) {
    if (w.play > 0) {
      const a = time * 2.4
      const at = playAt
      const near = Math.hypot(at.x - w.dx, at.z - w.dz) < 0.4
      const to = near ? { x: at.x + Math.cos(a) * 0.22, z: at.z + Math.sin(a) * 0.22 } : at
      const p = { x: w.dx, z: w.dz }
      stepTo(p, to, 0.6, dt)
      w.dx = p.x
      w.dz = p.z
    } else {
      const a = (w.yaw * Math.PI) / 180
      const heel = { x: w.x + Math.cos(a) * 0.28 - Math.sin(a) * 0.15, z: w.z - Math.sin(a) * 0.28 - Math.cos(a) * 0.15 }
      const p = { x: w.dx, z: w.dz }
      if (Math.hypot(heel.x - p.x, heel.z - p.z) > 0.06) stepTo(p, heel, 0.5, dt)
      w.dx = p.x
      w.dz = p.z
    }
  }
  w.dogMoving = Math.hypot(w.dx - dwas.x, w.dz - dwas.z) > 0.0015
  if (w.dogMoving) w.dyaw = turnTowards(w.dyaw, yawTo(w.dx - dwas.x, w.dz - dwas.z), dt * 8)
  // draw them
  const s = shown ? 1 : 0
  if (w.avatar) {
    Transform.getMutable(w.avatar).position = Vector3.create(w.x, PARK_Y, w.z)
    setRot(w.avatar, 0, w.yaw, 0)
    showAvatar(w.avatar, s > 0, AVATAR_SCALE)
  }
  if (w.chibi) {
    const walk = w.moving ? time * 13 : 0
    setPos(w.chibi.root, w.x, PARK_Y, w.z)
    setRot(w.chibi.root, 0, w.yaw, 0)
    setScale(w.chibi.root, s, s, s)
    setPos(w.chibi.body, 0, w.moving ? Math.abs(Math.sin(walk)) * 0.03 : 0, 0)
    setPos(w.chibi.footL, -0.045, 0.022 + (w.moving ? Math.max(0, Math.sin(walk)) * 0.03 : 0), 0.01 + (w.moving ? Math.sin(walk) * 0.03 : 0))
    setPos(w.chibi.footR, 0.045, 0.022 + (w.moving ? Math.max(0, -Math.sin(walk)) * 0.03 : 0), 0.01 - (w.moving ? Math.sin(walk) * 0.03 : 0))
  }
  setScale(w.dog.root, s, s, s)
  setPos(w.dog.root, w.dx, PARK_Y, w.dz)
  setRot(w.dog.root, 0, w.dyaw, 0)
  if (!inIntro) playPupClip(w.dog, w.play > 0 && !w.dogMoving ? 'happy' : w.dogMoving ? 'walk' : 'idle', w.dogMoving ? 1.1 : 1)
  // their speech bubble
  if (w.bubbleT > 0) w.bubbleT -= dt
  const bs = shown && w.bubbleT > 0 ? Math.min(1, w.bubbleT * 4) : 0
  setScale(w.bubble, bs, bs, bs)
  setPos(w.bubble, w.x, PARK_Y + 0.85, w.z)
}

// ---------------------------------------------------------------- the play-date: fetch

type Fetch = {
  w: Walker
  wi: number
  me: { id: number; name: string; breed: string; shy: boolean }
  /** Where you stand, which way you throw (a), and your right (r). */
  c: P
  ax: number
  az: number
  rx: number
  rz: number
  ball: { x: number; y: number; z: number }
  ballState: 'feet' | 'fly' | 'ground' | 'carried'
  from: { x: number; y: number; z: number }
  to: P
  /** Turns to take to be friends, and grumps before a squabble (a quick game in the tutorial). */
  goal: number
  maxGrumps: number
  flyT: number
  /** Who's after it (0 yours, 1 theirs) and who has it (-1 nobody). */
  chase: [boolean, boolean]
  holder: number
  last: number
  fun: number
  grumps: number
  phase: 'play' | 'fight' | 'friends'
  phaseT: number
  note: string
  noteT: number
  throws: number
  /** A grump just now: that pup sulks a moment (barks). */
  sulk: [number, number]
}
let fetch: Fetch | null = null
/** Where the two pups play together after making friends. */
let playAt: P = { x: 8, z: 8 }
let ballEnt: Entity
const GOAL = 5
const MAX_GRUMPS = 3
const EYE = 0.8

/** Open lawn to play fetch on: where you stand and which way you throw. */
const FIELDS = [
  { x: 8.0, z: 7.2, ax: 0, az: -1 },
  { x: 8.6, z: 7.3, ax: 1, az: 0 }
]

const puffs: { e: Entity; t: number; x: number; z: number; a: number }[] = []

/** Asks a walker for a play-date (from the card). */
export function answerMeet(yes: boolean) {
  const ask = meetHud.ask
  meetHud.ask = null
  if (!ask) return
  const w = walkers[ask.w]
  if (!w) return
  if (!yes) {
    walkerSay(w, t('Another time!', 'Outro dia!'))
    return
  }
  startFetch(ask.w)
}

function home(f: Fetch, k: number) {
  const side = k === 0 ? -0.3 : 0.3
  return { x: f.c.x + f.ax * 0.55 + f.rx * side, z: f.c.z + f.az * 0.55 + f.rz * side }
}

function feet(f: Fetch) {
  return { x: f.c.x + f.ax * 0.32, y: PARK_Y + 0.04, z: f.c.z + f.az * 0.32 }
}

function startFetch(wi: number, quick = false) {
  const w = walkers[wi]
  const me = claimIntroPup()
  if (!me) {
    walkerSay(w, t('Bring a pup along for a play-date!', 'Traga um filhote para brincar!'))
    return
  }
  const mine = introPupPos(me.id) ?? { x: 8, z: 8 }
  const fld = FIELDS.reduce((a, b) => (Math.hypot(a.x - mine.x, a.z - mine.z) <= Math.hypot(b.x - mine.x, b.z - mine.z) ? a : b))
  const f: Fetch = {
    w,
    wi,
    me,
    c: { x: fld.x, z: fld.z },
    ax: fld.ax,
    az: fld.az,
    // your right, looking along the throw (x right, z forward: forward (0, 1) has right (1, 0))
    rx: fld.az,
    rz: -fld.ax,
    ball: { x: 0, y: 0, z: 0 },
    ballState: 'feet',
    from: { x: 0, y: 0, z: 0 },
    to: { x: 0, z: 0 },
    flyT: 0,
    chase: [false, false],
    holder: -1,
    last: -1,
    fun: 0,
    grumps: 0,
    phase: 'play',
    phaseT: 0,
    note: '',
    noteT: 0,
    throws: 0,
    sulk: [0, 0],
    goal: quick ? 2 : GOAL,
    maxGrumps: quick ? 99 : MAX_GRUMPS
  }
  const b = feet(f)
  f.ball = { ...b }
  fetch = f
  w.wait = 999
  walkerSay(w, t(`Fetch with ${w.who.dog}!`, `Bolinha com ${w.who.dog}!`))
  sfx('pop')
  syncHud()
}

/** Throws the ball at a spot on the lawn (from a tap), if it's at your feet. */
function throwAt(x: number, z: number) {
  const f = fetch
  if (!f || f.phase !== 'play' || f.ballState !== 'feet' || !dogsHome(f)) return
  // keep it on the lawn in front of you, a fair way off
  let along = (x - f.c.x) * f.ax + (z - f.c.z) * f.az
  let lat = (x - f.c.x) * f.rx + (z - f.c.z) * f.rz
  along = Math.max(0.9, Math.min(2.3, along))
  lat = Math.max(-1.2, Math.min(1.2, lat))
  const spot = nearestFree(f.c.x + f.ax * along + f.rx * lat, f.c.z + f.az * along + f.rz * lat, 0.1, PARK_SPACE)
  f.from = { x: f.c.x + f.rx * 0.1, y: PARK_Y + 0.6, z: f.c.z + f.rz * 0.1 }
  f.to = spot
  f.flyT = 0
  f.ballState = 'fly'
  f.throws++
  // who goes for it: the side it lands on, or both down the middle
  const side = (spot.x - f.c.x) * f.rx + (spot.z - f.c.z) * f.rz
  f.chase = side < -0.3 ? [true, false] : side > 0.3 ? [false, true] : [true, true]
  sfx('whoosh')
}

function dogsHome(f: Fetch) {
  const m = introPupPos(f.me.id)
  const h0 = home(f, 0)
  const h1 = home(f, 1)
  return !!m && Math.hypot(m.x - h0.x, m.z - h0.z) < 0.12 && Math.hypot(f.w.dx - h1.x, f.w.dz - h1.z) < 0.12
}

function note(f: Fetch, en: string, pt: string) {
  f.note = t(en, pt)
  f.noteT = 1.8
}

function grump(f: Fetch, who: number) {
  f.grumps++
  f.sulk[who] = 1.2
  sfx('growl', 0.15)
  if (who === 0) introSay(f.me.id, t('Hey! My turn!', 'Ei! É minha vez!'))
  else walkerSay(f.w, `${f.w.who.dog}: ${t('Hey! My turn!', 'Ei! É minha vez!')}`, 1.6)
  if (f.grumps >= f.maxGrumps) {
    f.phase = 'fight'
    f.phaseT = 0
    note(f, 'Too much! They squabbled.', 'Demais! Eles brigaram.')
    f.noteT = 3
    sfx('growl')
    walkerSay(f.w, t('Whoa! Easy there!', 'Opa! Calma aí!'), 2)
    for (let i = 0; i < puffs.length; i++) {
      puffs[i].t = i * 0.12
      puffs[i].a = (i / puffs.length) * Math.PI * 2
    }
  }
}

/** The phone buttons: throw it off to the left (your pup's side) or to the right (theirs). */
export function throwSide(side: -1 | 1) {
  const f = fetch
  if (!f) return
  const lat = side * 0.75
  throwAt(f.c.x + f.ax * 1.7 + f.rx * lat, f.c.z + f.az * 1.7 + f.rz * lat)
}

/** The buttons: Stop (or OK once it's over). */
export function introAction(what: 'stop') {
  const f = fetch
  if (!f || what !== 'stop') return
  endFetch(f.phase === 'friends' ? 'friends' : f.phase === 'fight' ? 'fight' : 'cancel')
}

function endFetch(outcome: 'friends' | 'fight' | 'cancel') {
  const f = fetch
  if (!f) return
  fetch = null
  meetHud.intro = null
  setParkFirstPerson(null)
  setScale(ballEnt, 0, 0, 0)
  const mid = { x: f.c.x + f.ax * 1.2, z: f.c.z + f.az * 1.2 }
  finishIntro(f.me.id, outcome, `${f.w.who.dog} (${f.w.who.name})`, mid)
  const w = f.w
  w.wait = 0.5
  if (outcome === 'friends') {
    playAt = mid
    w.play = 8
    w.wait = 8.5
  } else if (outcome === 'fight') {
    w.cooldown = 30
    walkerSay(w, t('Maybe another day!', 'Quem sabe outro dia!'))
  }
}

function syncHud() {
  const f = fetch
  if (!f) {
    meetHud.intro = null
    return
  }
  meetHud.intro = {
    mine: { name: f.me.name, breed: f.me.breed },
    theirs: { name: f.w.who.dog, breed: f.w.pup.id, owner: f.w.who.name },
    fun: f.fun,
    goal: f.goal,
    grumps: f.grumps,
    maxGrumps: f.maxGrumps,
    turn: f.last < 0 ? -1 : 1 - f.last,
    ready: f.ballState === 'feet' && f.phase === 'play',
    phase: f.phase,
    note: f.noteT > 0 ? f.note : '',
    firstThrow: f.throws === 0
  }
}

function fetchStep(dt: number, time: number) {
  const f = fetch
  if (!f) return
  if (!isInPark()) {
    endFetch('cancel')
    return
  }
  f.phaseT += dt
  if (f.noteT > 0) f.noteT -= dt
  f.sulk = [Math.max(0, f.sulk[0] - dt), Math.max(0, f.sulk[1] - dt)]
  // through your eyes, looking out over the lawn with the pups at your feet
  setParkFirstPerson({
    eye: { x: f.c.x - f.ax * 0.3, y: PARK_Y + EYE, z: f.c.z - f.az * 0.3 },
    look: { x: f.c.x + f.ax * 1.5, y: PARK_Y + 0.05, z: f.c.z + f.az * 1.5 }
  })
  introCarer(f.c.x, f.c.z)
  const w = f.w
  // their person stands a little to your right, watching
  const wGoal = { x: f.c.x + f.rx * 1.2 + f.ax * 0.35, z: f.c.z + f.rz * 1.2 + f.az * 0.35 }
  const wp = { x: w.x, z: w.z }
  if (!stepTo(wp, wGoal, 0.6, dt)) {
    w.yaw = turnTowards(w.yaw, yawTo(wp.x - w.x, wp.z - w.z), dt * 8)
    w.x = wp.x
    w.z = wp.z
  } else w.yaw = turnTowards(w.yaw, yawTo(f.ax, f.az), dt * 6)

  // the ball
  if (f.ballState === 'fly') {
    f.flyT = Math.min(1, f.flyT + dt / 0.85)
    const k = f.flyT
    f.ball.x = f.from.x + (f.to.x - f.from.x) * k
    f.ball.z = f.from.z + (f.to.z - f.from.z) * k
    f.ball.y = f.from.y + (PARK_Y + 0.04 - f.from.y) * k + Math.sin(k * Math.PI) * 0.55
    if (k >= 1) {
      f.ballState = 'ground'
      f.flyT = 0
      sfx('boing', 0.1)
    }
  }
  const mine = introPupPos(f.me.id) ?? { x: f.c.x, z: f.c.z }
  const dogAt = [mine, { x: w.dx, z: w.dz }]
  // who's going where
  const target = (k: number): P => {
    if (f.holder === k || f.ballState === 'feet' || !f.chase[k] || (f.holder >= 0 && f.holder !== k)) return home(f, k)
    return f.ballState === 'carried' ? home(f, k) : f.to
  }
  // pick-up: the first one there gets it; if both were after it, they bump
  if (f.ballState === 'ground' && f.phase === 'play') {
    f.flyT += dt
    // (a pup that can't quite get there in a few seconds: the ball rolls to it)
    const late = f.flyT > 5
    for (const k of [0, 1]) {
      if (!f.chase[k]) continue
      if (late || Math.hypot(dogAt[k].x - f.to.x, dogAt[k].z - f.to.z) < 0.16) {
        f.ballState = 'carried'
        f.holder = k
        sfx('pop', 0.1)
        if (f.chase[0] && f.chase[1]) {
          note(f, 'Bump! Both went for it.', 'Bum! Os dois foram juntos.')
          grump(f, 1 - k)
        }
        break
      }
    }
  }
  // carrying it home: drop it at your feet
  if (f.ballState === 'carried' && f.holder >= 0) {
    const k = f.holder
    const d = dogAt[k]
    const fwd = k === 0 ? yawTo(f.c.x - d.x, f.c.z - d.z) : w.dyaw
    const a = (fwd * Math.PI) / 180
    const h = k === 0 ? shownHeight(PUPS.find((p) => p.id === f.me.breed) ?? w.pup) : shownHeight(w.pup)
    f.ball = { x: d.x + Math.sin(a) * 0.12, y: PARK_Y + h * 0.55, z: d.z + Math.cos(a) * 0.12 }
    const hm = home(f, k)
    if (Math.hypot(d.x - hm.x, d.z - hm.z) < 0.1 && f.phase === 'play') {
      f.ballState = 'feet'
      f.ball = feet(f)
      f.holder = -1
      // taking turns makes friends; the same pup twice and the other gets jealous
      if (f.last === k) {
        note(f, 'Not fair! Take turns.', 'Não vale! Revezem.')
        grump(f, 1 - k)
      } else {
        f.fun++
        sfx('chime', 0.1)
        note(f, 'Good turn-taking!', 'Isso, revezando!')
      }
      f.last = k
      f.chase = [false, false]
      if (f.fun >= f.goal && f.phase === 'play') {
        f.phase = 'friends'
        f.phaseT = 0
        note(f, 'Best friends!', 'Melhores amigos!')
        f.noteT = 3
        walkerSay(w, t('They love each other!', 'Eles se adoraram!'), 2.5)
      }
    }
  }
  if (f.ballState === 'feet' && f.holder < 0) f.ball = feet(f)

  // your pup
  const t0 = target(0)
  const look0 = f.ballState === 'fly' || f.ballState === 'ground' ? f.ball : { x: f.c.x, z: f.c.z }
  const mood0 = f.phase === 'fight' || f.sulk[0] > 0 ? 'stiff' : 'calm'
  setIntroPup(f.me.id, t0.x, t0.z, look0.x, look0.z, mood0, true)
  // theirs
  const t1 = target(1)
  const dp = { x: w.dx, z: w.dz }
  const moving = !stepTo(dp, t1, 0.95 * 1.25, dt)
  if (moving) w.dyaw = turnTowards(w.dyaw, yawTo(dp.x - w.dx, dp.z - w.dz), dt * 10)
  else w.dyaw = turnTowards(w.dyaw, yawTo(look0.x - w.dx, look0.z - w.dz), dt * 6)
  w.dx = dp.x
  w.dz = dp.z
  const mood1 = f.phase === 'fight' || f.sulk[1] > 0 ? 'bark' : 'happy'
  playPupClip(w.dog, moving && f.phase !== 'fight' ? 'walk' : mood1, moving ? 1.25 : 1)

  // draw the ball
  setScale(ballEnt, 1, 1, 1)
  setPos(ballEnt, f.ball.x, f.ball.y, f.ball.z)

  // the end: a squabble (a dust cloud) or friends
  if (f.phase === 'fight') {
    const mid = { x: (dogAt[0].x + dogAt[1].x) / 2, z: (dogAt[0].z + dogAt[1].z) / 2 }
    for (const p of puffs) {
      if (p.t < 0) continue
      p.t += dt
      const k = Math.min(1, p.t / 1.4)
      const r = 0.15 + k * 0.35
      const sz = k >= 1 ? 0 : 0.16 * Math.sin(k * Math.PI)
      setPos(p.e, mid.x + Math.cos(p.a + time) * r, PARK_Y + 0.12 + k * 0.15, mid.z + Math.sin(p.a + time) * r)
      setScale(p.e, sz, sz * 0.8, sz)
    }
    if (f.phaseT > 2.6) endFetch('fight')
  } else if (f.phase === 'friends' && f.phaseT > 2.2) endFetch('friends')
  syncHud()
}

/** A tap during the game: throw the ball there. */
function fetchTap(cam: Ray['cam'], dir: Ray['dir']): boolean {
  if (!fetch) return false
  if (dir.y < -0.001) {
    const k = (PARK_Y - cam.y) / dir.y
    throwAt(cam.x + dir.x * k, cam.z + dir.z * k)
  }
  return true
}

// ---------------------------------------------------------------- taps

function walkerTap(cam: Ray['cam'], dir: Ray['dir']): boolean {
  const ray = { cam, dir }
  for (let i = 0; i < walkers.length; i++) {
    const w = walkers[i]
    const onPerson = rayHit(ray, w.x, PARK_Y + 0.34, w.z, 0.24 * tapGrow('thing')) > 0
    const onDog = rayHit(ray, w.dx, PARK_Y + shownHeight(w.pup) * 0.5, w.dz, Math.max(0.18, shownHeight(w.pup) * 0.6) * tapGrow('pup')) > 0
    if (!onPerson && !onDog) continue
    if (fetch) return true
    if (w.play > 0) {
      walkerSay(w, t('They are having a lovely time!', 'Estão se divertindo!'))
      return true
    }
    if (w.cooldown > 0) {
      walkerSay(w, t(`${w.who.dog} has had enough excitement for today.`, `${w.who.dog} já se agitou demais hoje.`))
      return true
    }
    if (!onPerson) {
      // (it's their person you ask)
      walkerSay(w, t(`Hi! I'm ${w.who.name}. Ask me about a play-date!`, `Oi! Sou ${w.who.name}. Me pergunte sobre um encontro!`))
      sfx('tap')
      return true
    }
    w.wait = Math.max(w.wait, 6)
    walkerSay(w, t(`Hello! This is ${w.who.dog}.`, `Olá! Este é o ${w.who.dog}.`))
    meetHud.ask = { w: i, name: w.who.name, dog: w.who.dog, breed: w.pup.id }
    sfx('pop')
    return true
  }
  return false
}

// ---------------------------------------------------------------- setup

export function setupParkMeet() {
  buildWalker(0, 0)
  buildWalker(1, 4)
  for (let i = 0; i < 6; i++) {
    const e = part(getParkRoot(), 'sphere', [8, PARK_Y - 2, 8], [0, 0, 0], '#F4EDE4')
    puffs.push({ e, t: -1, x: 0, z: 0, a: 0 })
  }
  parkTapHandlers.unshift(fetchTap)
  parkTapHandlers.push(walkerTap)
  ballEnt = model(getParkRoot(), 'ball.glb', [8, PARK_Y - 2, 8])
  setScale(ballEnt, 0, 0, 0)
  let time = 0
  engine.addSystem((dt) => {
    time += dt
    const shown = isInPark()
    if (!shown) {
      if (meetHud.ask) meetHud.ask = null
    }
    walkers.forEach((w, i) => walkerStep(w, dt, time, shown, !!fetch && fetch.wi === i))
    fetchStep(dt, time)
    if (!fetch) for (const p of puffs) if (p.t >= 0) {
      p.t = -1
      setScale(p.e, 0, 0, 0)
    }
  })
}

/** Dev/tests: ask the first walker for a play-date (or tap them). */
export function devMeet(i = 0) {
  const w = walkers[i]
  return w ? walkerTap({ x: w.x, y: PARK_Y + 2, z: w.z }, { x: 0, y: -1, z: 0 }) : false
}

/** Dev/tests: the game of fetch's numbers. */
export function devIntro() {
  const f = fetch
  return f ? { fun: f.fun, grumps: f.grumps, phase: f.phase, ball: f.ballState, holder: f.holder, last: f.last, c: f.c, ax: f.ax, az: f.az, rx: f.rx, rz: f.rz, home: dogsHome(f) } : null
}

/** Dev/tests: a throw to a spot (along the throw, and to your right). */
export function devThrow(along: number, right: number) {
  const f = fetch
  if (!f) return
  throwAt(f.c.x + f.ax * along + f.rx * right, f.c.z + f.az * along + f.rz * right)
}


/** Dev/tests: where a walker and their dog are. */
export function devWalker(i: number) {
  const w = walkers[i]
  return w ? { x: +w.x.toFixed(2), z: +w.z.toFixed(2), dx: +w.dx.toFixed(2), dz: +w.dz.toFixed(2) } : null
}

/** Is a game of fetch on? */
export function fetchOn(): boolean {
  return !!fetch
}

/** The tutorial's quick game of fetch (two turns each way, no squabbles) with the nearest walker. */
export function startTutorialFetch(): boolean {
  if (fetch) return true
  const me = { x: 8, z: 8 }
  let best = -1
  let bd = 1e9
  walkers.forEach((w, i) => {
    if (w.play > 0) return
    const d = Math.hypot(w.x - me.x, w.z - me.z)
    if (d < bd) {
      bd = d
      best = i
    }
  })
  if (best < 0) return false
  startFetch(best, true)
  return !!fetch
}
