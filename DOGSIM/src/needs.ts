// A pup's personality: each pup arrives with a name and two or three traits. Every trait gives the
// pup a need, shown in a bubble over its head; meeting a need adds a heart. Once every need is met, a
// cuddle fills the last hearts. Traits stay with the pup, ready for matching it with an owner.

import type { DogAction } from './game'
import { bi, Bi, tr } from './lang'

/** What a need asks for: one of the menu actions, or a walk (follow you up to the Park). */
export type NeedKind = DogAction | 'Walk'

export type Trait = {
  id: string
  /** Shown on the pup's card, e.g. "Greedy". */
  label: string
  /** The need this trait gives. */
  need: NeedKind
  /** Shown in the bubble over the pup's head while the need is open. */
  bubble: string
  /** How the pup looks while the need is open, for messages: "Mel looks hungry". */
  looks: string
  /** Said when the need is met. */
  thanks: string
}

/** A trait whose words follow the language setting (English / Português). */
function trait(id: string, need: NeedKind, label: Bi, bubble: Bi, looks: Bi, thanks: Bi): Trait {
  return {
    id,
    need,
    get label() {
      return tr(label)
    },
    get bubble() {
      return tr(bubble)
    },
    get looks() {
      return tr(looks)
    },
    get thanks() {
      return tr(thanks)
    }
  }
}

// Portuguese words are chosen to read right for any pup (no he/she endings): "Fominha", "Atleta".
export const TRAITS: Trait[] = [
  trait('greedy', 'Eat', bi('Greedy', 'Fominha'), bi('Hungry', 'Com fome'), bi('hungry', 'com fome'), bi('Yum, so full!', 'Nham, que barriga cheia!')),
  trait('digger', 'Wash', bi('Digger', 'Pé na lama'), bi('Muddy', 'Hora do banho?'), bi('muddy', 'precisando de um banho'), bi('Squeaky clean!', 'Que banho gostoso!')),
  trait('bouncy', 'Drink', bi('Bouncy', 'Saltitante'), bi('Thirsty', 'Com sede'), bi('thirsty', 'com sede'), bi('Ahh, lovely!', 'Ahh, que refrescante!')),
  trait('playful', 'Play', bi('Playful', 'Peralta'), bi('Bored', 'Quero brincar!'), bi('bored', 'querendo brincar'), bi('Best game ever!', 'Melhor brincadeira!')),
  trait('sleepy', 'Sleep', bi('Sleepy', 'Fã de soneca'), bi('Tired', 'Com sono'), bi('tired', 'com sono'), bi('What a nap!', 'Que soneca boa!')),
  trait('shy', 'Sit', bi('Shy', 'Coração tímido'), bi('Nervous', 'Com medinho'), bi('nervous', 'com um pouco de medo'), bi('Feeling braver!', 'Já tenho mais coragem!')),
  trait('clever', 'Learn', bi('Untrained', 'Sem treino'), bi('Train me!', 'Me treina!'), bi('untrained', 'precisando de treino'), bi('I can sit and follow!', 'Já sei sentar e seguir!')),
  trait('sporty', 'Agility', bi('Sporty', 'Atleta'), bi('Zoomies!', 'Energia!'), bi('full of beans', 'com muita energia'), bi('Clear round!', 'Percurso perfeito!')),
  trait('restless', 'Walk', bi('Restless', 'Ligado no 220'), bi('Walkies?', 'Passeio?'), bi('restless', 'querendo passear'), bi('What a walk!', 'Que passeio!'))
]

const byId = (id: string) => TRAITS.find((t) => t.id === id)!

/**
 * Traits for a new pup. The very first pup is always greedy and a digger (hungry and muddy), so the
 * first minute teaches the loop: the food bubble, then the bath. Later pups get two traits, and from
 * the fourth pup on sometimes three.
 */
export function pickTraits(arrivals: number): Trait[] {
  if (arrivals === 0) return [byId('greedy'), byId('digger')]
  const n = arrivals >= 3 && Math.random() < 0.35 ? 3 : 2
  const pool = TRAITS.slice()
  const out: Trait[] = []
  while (out.length < n) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
  return out
}

/** Dog names popular in Brazil (kept free of accents so in-world text always renders). */
const NAMES = [
  'Mel', 'Thor', 'Luna', 'Pipoca', 'Nina', 'Bidu', 'Fred', 'Lola', 'Bolinha', 'Pingo', 'Amora', 'Belinha',
  'Toby', 'Max', 'Chico', 'Jade', 'Kiara', 'Zeus', 'Theo', 'Maya', 'Biscoito', 'Sol', 'Lua', 'Bento',
  // Brazilians love naming dogs after sweets
  'Bombom'
]
let lastName = ''
export function pickName(): string {
  let n = NAMES[Math.floor(Math.random() * NAMES.length)]
  if (n === lastName) n = NAMES[(NAMES.indexOf(n) + 1) % NAMES.length]
  lastName = n
  return n
}

/** The words for a list of needs, e.g. "Hungry · Muddy". */
export function needText(needs: Trait[]): string {
  return needs.map((t) => t.bubble).join('  ·  ')
}
