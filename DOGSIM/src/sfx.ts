import { AudioSource, engine, Entity, Transform } from '@dcl/sdk/ecs'

// Little sound effects for the hands-on jobs: pops, splashes, chops, a chime when something's done,
// and the things you can tap around the centre and the park (a quacking duck, a squeaky toy...).
// A few players take turns so quick sounds can overlap. Heard everywhere at the same volume, like
// the barks (it's a diorama).

export type Sfx = 'pop' | 'scrub' | 'splash' | 'whoosh' | 'sparkle' | 'chime' | 'chop' | 'plop' | 'stir' | 'crunch' | 'boing' | 'tap' | 'quack' | 'squeak' | 'chirp' | 'ding' | 'rustle' | 'growl'

const VOLUME: Record<Sfx, number> = {
  pop: 0.5,
  scrub: 0.35,
  splash: 0.4,
  whoosh: 0.35,
  sparkle: 0.45,
  chime: 0.5,
  chop: 0.55,
  plop: 0.55,
  stir: 0.45,
  crunch: 0.6,
  boing: 0.45,
  tap: 0.3,
  quack: 0.5,
  squeak: 0.45,
  chirp: 0.4,
  ding: 0.4,
  rustle: 0.4,
  growl: 0.5
}
const players: Entity[] = []
let next = 0
const lastAt = new Map<Sfx, number>()
let clock = 0

function setup() {
  for (let i = 0; i < 4; i++) {
    const e = engine.addEntity()
    Transform.create(e)
    players.push(e)
  }
  engine.addSystem((dt: number) => {
    clock += dt
  })
}

/**
 * Plays a sound. `gap` (seconds): skip it if the same sound played more recently than that, for
 * sounds fired every frame while you work (scrubbing, spraying).
 */
export function sfx(name: Sfx, gap = 0, pitch = 0.94 + Math.random() * 0.12) {
  if (!players.length) setup()
  const last = lastAt.get(name)
  if (gap > 0 && last !== undefined && clock - last < gap) return
  lastAt.set(name, clock)
  const e = players[next]
  next = (next + 1) % players.length
  AudioSource.playSound(e, `assets/sounds/sfx-${name}.mp3`, true)
  const a = AudioSource.getMutable(e)
  a.loop = false
  a.volume = VOLUME[name]
  a.pitch = pitch
  a.global = true
}
