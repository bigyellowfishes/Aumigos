import { AvatarShape, Billboard, BillboardMode, engine, Entity, TextShape, Transform } from '@dcl/sdk/ecs'
import { Color3, Color4, Vector3 } from '@dcl/sdk/math'
import { buildDog, buildVet, DogModel, playPupClip, VetModel } from './characters'
import { AVATAR_SCALE } from './config'
import { t } from './lang'
import { claimIntroPup, finishIntro, introCarer, introPupPos, introSay, isInPark, parkTapHandlers, setIntroPup } from './game'
import { LOOKS } from './ownerLooks'
import { getParkRoot, PARK_Y } from './park'
import { paint, part, setPos, setRot, setScale, turnTowards, yawTo } from './parts'
import { onPhone } from './phone'
import { Pup, PUPS, shownHeight } from './pups'
import { sfx } from './sfx'
import { rayHit } from './stations'

// People out walking their dogs in the park. Tap one of them (the person) and ask for a play-date:
// first the two pups are introduced. You lead them closer a step at a time while watching their body
// language: a loose, waggy pup is happy for you to step closer; ears back means give it a moment;
// stiff and staring means back off. Step closer while they're relaxed and they make friends and
// play; rush it and they squabble, and that's it for today with that dog.

type P = { x: number; z: number }
type Ray = { cam: { x: number; y: number; z: number }; dir: { x: number; y: number; z: number } }

/** The people (names and their dogs' names kept free of accents, so in-world text always renders). */
const PEOPLE: { name: string; dog: string; breed: string; temper: number }[] = [
  { name: 'Ana', dog: 'Biscoito', breed: 'beagle', temper: 0.36 },
  { name: 'Bruno', dog: 'Pacoca', breed: 'boxer', temper: 0.46 },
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

type Walker = {
  who: (typeof PEOPLE)[number]
  pup: Pup
  /** A Decentraland avatar on desktop; the little chibi carer (in their colours) on phones. */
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
  intro: null as null | {
    mine: { name: string; breed: string; mood: Mood; cue: string; calm: number }
    theirs: { name: string; breed: string; mood: Mood; cue: string; calm: number; owner: string }
    step: number
    steps: number
    phase: 'meet' | 'fight' | 'friends'
    note: string
    /** Buttons wait while the pups take their step. */
    settling: boolean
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
  if (onPhone()) {
    chibi = buildVet(p.x, p.z)
    for (const e of chibi.skin) paint(e, l.skin)
    for (const e of chibi.hair) paint(e, l.hair)
    Transform.getMutable(chibi.root).parent = getParkRoot()
  } else {
    avatar = engine.addEntity()
    Transform.create(avatar, { parent: getParkRoot(), position: Vector3.create(p.x, PARK_Y, p.z), scale: Vector3.create(AVATAR_SCALE, AVATAR_SCALE, AVATAR_SCALE) })
    const W = (id: string) => `urn:decentraland:off-chain:base-avatars:${id}`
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

function walkerStep(w: Walker, dt: number, time: number, shown: boolean, inIntro: boolean) {
  if (w.cooldown > 0) w.cooldown -= dt
  const was = { x: w.x, z: w.z }
  if (!inIntro) {
    if (w.play > 0) {
      // playing with your pup: their dog bounds round the meeting point, they watch
      w.play -= dt
    } else {
      w.wait -= dt
      if (w.wait <= 0 && stepTo(w, LOOP[w.k], 0.42, dt)) {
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
    setScale(w.avatar, AVATAR_SCALE * s, AVATAR_SCALE * s, AVATAR_SCALE * s)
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

// ---------------------------------------------------------------- the introduction

type Intro = {
  w: Walker
  wi: number
  me: { id: number; name: string; breed: string; shy: boolean }
  mid: P
  /** From your pup towards theirs (flat, unit length). */
  ax: number
  az: number
  step: number
  calm: [number, number]
  mood: [Mood, Mood]
  /** How much a step unsettles each (a shy pup more). */
  temper: [number, number]
  /** How fast each settles. */
  settle: [number, number]
  waitBoost: number
  settling: number
  playBow: number
  phase: 'meet' | 'fight' | 'friends'
  phaseT: number
  note: string
}
let intro: Intro | null = null
let playAt: P = { x: 8, z: 8 }
const STEPS = 5
/** How far apart the pups stand at each step (metres). */
const GAPS = [2.1, 1.65, 1.25, 0.9, 0.6, 0.34]

const puffs: { e: Entity; t: number; x: number; z: number; a: number }[] = []

/** Open stretches of lawn for an introduction (the middle, and which way the line runs). */
const MEETING_SPOTS = [
  { x: 8.0, z: 9.6, ax: 1, az: 0 },
  { x: 8.0, z: 6.55, ax: 1, az: 0 },
  { x: 7.0, z: 8.6, ax: 0, az: 1 },
  { x: 9.45, z: 7.35, ax: 1, az: 0 }
]

function moodOf(c: number): Mood {
  return c >= 0.66 ? 'calm' : c >= 0.33 ? 'unsure' : 'stiff'
}

function cueOf(m: Mood, playBow: boolean): string {
  if (playBow) return t('Play bow! Bum up, tail wagging', 'Convite para brincar! Rabinho abanando')
  if (m === 'calm') return t('Loose and waggy', 'Solto e abanando o rabo')
  if (m === 'unsure') return t('Ears back, unsure', 'Orelhas para trás, desconfiado')
  if (m === 'stiff') return t('Stiff, staring hard', 'Duro, encarando')
  return t('Squabbling!', 'Brigando!')
}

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
  startIntro(ask.w)
}

function startIntro(wi: number) {
  const w = walkers[wi]
  const me = claimIntroPup()
  if (!me) {
    walkerSay(w, t('Bring a pup along for a play-date!', 'Traga um filhote para brincar!'))
    return
  }
  const mine = introPupPos(me.id) ?? { x: 8, z: 8 }
  // meet on one of the open stretches of lawn (clear of the trees, pond, benches and birdbath),
  // whichever is handiest, your side being the end nearer your pup
  const between = { x: (mine.x + w.dx) / 2, z: (mine.z + w.dz) / 2 }
  const spot = MEETING_SPOTS.reduce((a, b) => (Math.hypot(a.x - between.x, a.z - between.z) <= Math.hypot(b.x - between.x, b.z - between.z) ? a : b))
  const mx = spot.x
  const mz = spot.z
  let ax = spot.ax
  let az = spot.az
  if ((mine.x - mx) * ax + (mine.z - mz) * az > 0) {
    ax = -ax
    az = -az
  }
  const temperMe = me.shy ? 0.5 : 0.4
  intro = {
    w,
    wi,
    me,
    mid: { x: mx, z: mz },
    ax,
    az,
    step: 0,
    calm: [0.72, 0.7],
    mood: ['calm', 'calm'],
    temper: [temperMe, w.who.temper],
    settle: [me.shy ? 0.2 : 0.28, 0.34 - w.who.temper * 0.3],
    waitBoost: 0,
    settling: 1,
    playBow: 0,
    phase: 'meet',
    phaseT: 0,
    note: t('Step closer only while both look relaxed. Rush it and they will squabble!', 'Só aproxime quando os dois parecerem tranquilos. Com pressa, eles brigam!')
  }
  w.wait = 999
  walkerSay(w, t(`Let's introduce them!`, `Vamos apresentar os dois!`))
  sfx('pop')
  syncHud()
}

/** The buttons: step closer, give them a moment, back off, or call it a day. */
export function introAction(what: 'closer' | 'wait' | 'back' | 'stop') {
  const it = intro
  if (!it) return
  if (it.phase !== 'meet') {
    if (what === 'stop') endIntro(it.phase === 'friends' ? 'friends' : 'fight')
    return
  }
  if (what === 'stop') {
    endIntro('cancel')
    return
  }
  if (it.settling > 0) return
  if (what === 'wait') {
    it.waitBoost = 3
    it.note = t('Giving them a moment to sniff the air...', 'Dando um tempinho para eles se acostumarem...')
    sfx('tap')
  } else if (what === 'back') {
    if (it.step > 0) it.step--
    it.calm = [Math.min(1, it.calm[0] + 0.3), Math.min(1, it.calm[1] + 0.3)]
    it.settling = 0.8
    it.note = t('A step back: some space helps them relax.', 'Um passo para trás: espaço ajuda a relaxar.')
    sfx('tap')
  } else {
    // a step closer unsettles them both a little (much less after a play bow)
    const bow = it.playBow > 0
    for (const k of [0, 1] as const) {
      const cost = (it.temper[k] * (0.85 + 0.08 * it.step) + (Math.random() * 0.15 - 0.05)) * (bow ? 0.5 : 1)
      it.calm[k] -= cost
    }
    it.playBow = 0
    it.step++
    it.settling = 0.9
    sfx('tap')
    if (it.calm[0] < 0 || it.calm[1] < 0) {
      // too much, too soon
      it.phase = 'fight'
      it.phaseT = 0
      it.mood = ['fight', 'fight']
      it.note = t('Too close, too soon! They squabbled.', 'Perto demais, rápido demais! Eles brigaram.')
      sfx('growl')
      introSay(it.me.id, t('Grrr!', 'Grrr!'))
      walkerSay(it.w, t('Whoa! Easy there!', 'Opa! Calma aí!'), 2)
      for (let i = 0; i < 6; i++) {
        const p = puffs[i]
        p.t = i * 0.12
        p.a = (i / 6) * Math.PI * 2
      }
    } else if (it.step >= STEPS) {
      it.phase = 'friends'
      it.phaseT = 0
      it.note = t(`Nose to nose, tails wagging: ${it.me.name} and ${it.w.who.dog} are friends!`, `Focinho com focinho, rabinhos abanando: ${it.me.name} e ${it.w.who.dog} são amigos!`)
      sfx('chime')
      walkerSay(it.w, t('They love each other!', 'Eles se adoraram!'), 2.5)
    } else it.note = bow ? t('Perfect timing!', 'Na hora certa!') : ''
  }
  syncHud()
}

function endIntro(outcome: 'friends' | 'fight' | 'cancel') {
  const it = intro
  if (!it) return
  intro = null
  meetHud.intro = null
  finishIntro(it.me.id, outcome, `${it.w.who.dog} (${it.w.who.name})`, it.mid)
  const w = it.w
  w.wait = 0.5
  if (outcome === 'friends') {
    playAt = { ...it.mid }
    w.play = 8
    w.wait = 8.5
  } else if (outcome === 'fight') {
    w.cooldown = 30
    walkerSay(w, t('Maybe another day!', 'Quem sabe outro dia!'))
  }
}

function syncHud() {
  const it = intro
  if (!it) {
    meetHud.intro = null
    return
  }
  const bow = it.playBow > 0
  meetHud.intro = {
    mine: { name: it.me.name, breed: it.me.breed, mood: it.mood[0], cue: cueOf(it.mood[0], false), calm: Math.max(0, it.calm[0]) },
    theirs: { name: it.w.who.dog, breed: it.w.pup.id, mood: it.mood[1], cue: cueOf(it.mood[1], bow), calm: Math.max(0, it.calm[1]), owner: it.w.who.name },
    step: it.step,
    steps: STEPS,
    phase: it.phase,
    note: it.note,
    settling: it.settling > 0
  }
}

function introStep(dt: number, time: number) {
  const it = intro
  if (!it) return
  if (!isInPark()) {
    endIntro('cancel')
    return
  }
  it.phaseT += dt
  if (it.settling > 0) it.settling -= dt
  if (it.waitBoost > 0) it.waitBoost -= dt
  if (it.playBow > 0) it.playBow -= dt
  if (it.phase === 'meet') {
    // they settle as the moments pass (faster while you hold back)
    for (const k of [0, 1] as const) it.calm[k] = Math.min(1, it.calm[k] + dt * it.settle[k] * (it.waitBoost > 0 ? 1.6 : 1) * (it.settling > 0 ? 0.3 : 1))
    const before = [...it.mood]
    it.mood = [moodOf(it.calm[0]), moodOf(it.calm[1])]
    // a little something to read: what each pup says as its mood changes
    for (const k of [0, 1] as const) {
      if (it.mood[k] === before[k]) continue
      const line = it.mood[k] === 'calm' ? t('*wag wag*', '*abana*') : it.mood[k] === 'unsure' ? t('*sniff...*', '*fareja...*') : t('Grrr...', 'Grrr...')
      if (k === 0) introSay(it.me.id, line)
      else walkerSay(it.w, `${it.w.who.dog}: ${line}`, 1.4)
    }
    // their dog sometimes play-bows once it's happy: the best moment to step closer
    if (it.playBow <= 0 && it.calm[1] > 0.85 && it.calm[0] > 0.66 && it.step > 0 && Math.random() < dt * 0.25) {
      it.playBow = 2.2
      walkerSay(it.w, t(`${it.w.who.dog} play-bows!`, `${it.w.who.dog} chama para brincar!`), 1.8)
    }
  } else if (it.phase === 'fight') {
    if (it.phaseT > 2.2) endIntro('fight')
  } else if (it.phase === 'friends') {
    if (it.phaseT > 2.2) endIntro('friends')
  }
  if (!intro) return
  // where everyone stands
  const gap = GAPS[Math.min(it.step, GAPS.length - 1)] * (it.phase === 'fight' ? 0.4 + 0.6 * Math.min(1, it.phaseT / 1.6) : 1)
  const jiggle = it.phase === 'fight' && it.phaseT < 1.6 ? Math.sin(time * 30) * 0.05 : 0
  const px = -it.az
  const pz = it.ax
  const mine = { x: it.mid.x - it.ax * (gap / 2) + px * jiggle, z: it.mid.z - it.az * (gap / 2) + pz * jiggle }
  const theirs = { x: it.mid.x + it.ax * (gap / 2) - px * jiggle, z: it.mid.z + it.az * (gap / 2) - pz * jiggle }
  setIntroPup(it.me.id, mine.x, mine.z, theirs.x, theirs.z, it.mood[0])
  introCarer(it.mid.x - it.ax * (gap / 2 + 0.45) + px * 0.22, it.mid.z - it.az * (gap / 2 + 0.45) + pz * 0.22)
  const w = it.w
  const wGoal = { x: it.mid.x + it.ax * (gap / 2 + 0.45) - px * 0.22, z: it.mid.z + it.az * (gap / 2 + 0.45) - pz * 0.22 }
  const wp = { x: w.x, z: w.z }
  stepTo(wp, wGoal, 0.45, dt)
  if (Math.hypot(wp.x - w.x, wp.z - w.z) > 0.001) {
    w.yaw = turnTowards(w.yaw, yawTo(wp.x - w.x, wp.z - w.z), dt * 8)
    w.x = wp.x
    w.z = wp.z
  } else w.yaw = turnTowards(w.yaw, yawTo(it.mid.x - w.x, it.mid.z - w.z), dt * 6)
  const dp = { x: w.dx, z: w.dz }
  const moving = !stepTo(dp, theirs, 0.4, dt)
  w.dx = dp.x
  w.dz = dp.z
  w.dyaw = turnTowards(w.dyaw, moving ? yawTo(theirs.x - w.dx, theirs.z - w.dz) : yawTo(mine.x - w.dx, mine.z - w.dz), dt * 7)
  const m = it.mood[1]
  playPupClip(w.dog, moving && it.phase !== 'fight' ? 'walk' : it.playBow > 0 ? 'happy' : m === 'calm' ? 'happy' : m === 'unsure' ? 'idle' : 'bark', 1)
  // the dust cloud of a squabble
  for (const p of puffs) {
    if (it.phase !== 'fight' || p.t < 0) continue
    p.t += dt
    const k = Math.min(1, p.t / 1.4)
    const r = 0.15 + k * 0.35
    const sz = k >= 1 ? 0 : 0.16 * Math.sin(k * Math.PI)
    setPos(p.e, it.mid.x + Math.cos(p.a + time) * r, PARK_Y + 0.12 + k * 0.15, it.mid.z + Math.sin(p.a + time) * r)
    setScale(p.e, sz, sz * 0.8, sz)
  }
  syncHud()
}

// ---------------------------------------------------------------- taps

function walkerTap(cam: Ray['cam'], dir: Ray['dir']): boolean {
  const ray = { cam, dir }
  for (let i = 0; i < walkers.length; i++) {
    const w = walkers[i]
    const onPerson = rayHit(ray, w.x, PARK_Y + 0.34, w.z, 0.24) > 0
    const onDog = rayHit(ray, w.dx, PARK_Y + shownHeight(w.pup) * 0.5, w.dz, Math.max(0.18, shownHeight(w.pup) * 0.6)) > 0
    if (!onPerson && !onDog) continue
    if (intro) return true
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
  parkTapHandlers.push(walkerTap)
  let time = 0
  engine.addSystem((dt) => {
    time += dt
    const shown = isInPark()
    if (!shown) {
      if (meetHud.ask) meetHud.ask = null
    }
    walkers.forEach((w, i) => walkerStep(w, dt, time, shown, !!intro && intro.wi === i))
    introStep(dt, time)
    if (!intro) for (const p of puffs) if (p.t >= 0) {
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

/** Dev/tests: the introduction's numbers. */
export function devIntro() {
  return intro ? { step: intro.step, calm: [...intro.calm], mood: [...intro.mood], phase: intro.phase, settling: intro.settling, mid: intro.mid } : null
}

