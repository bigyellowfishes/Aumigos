import { tr } from './lang'
// The pups: our 31 breeds. Each is a rigged GLB in assets/dogs/ wearing its own fitted collar.
// h is the breed's height and noseZ how far in front of its middle the nose is when it lies at a
// bowl, both at full size in metres; the diorama shows them smaller (see pupScale).

export type Pup = { id: string; name: string; h: number; noseZ: number }

export const PUPS: Pup[] = [
  { id: 'golden', name: 'Golden Retriever', h: 0.6, noseZ: 0.38 },
  { id: 'dachshund', name: 'Dachshund', h: 0.45, noseZ: 0.361 },
  { id: 'dane', name: 'Great Dane', h: 0.72, noseZ: 0.42 },
  { id: 'labrador', name: 'Labrador Retriever', h: 0.6, noseZ: 0.423 },
  { id: 'frenchie', name: 'French Bulldog', h: 0.4, noseZ: 0.215 },
  { id: 'pug', name: 'Pug', h: 0.38, noseZ: 0.201 },
  { id: 'husky', name: 'Siberian Husky', h: 0.6, noseZ: 0.267 },
  { id: 'collie', name: 'Border Collie', h: 0.55, noseZ: 0.301 },
  { id: 'shepherd', name: 'German Shepherd', h: 0.64, noseZ: 0.334 },
  { id: 'beagle', name: 'Beagle', h: 0.48, noseZ: 0.249 },
  { id: 'cavalier', name: 'Cavalier King Charles Spaniel', h: 0.42, noseZ: 0.275 },
  { id: 'cocker', name: 'Cocker Spaniel', h: 0.48, noseZ: 0.29 },
  { id: 'corgi', name: 'Pembroke Welsh Corgi', h: 0.4, noseZ: 0.192 },
  { id: 'dalmatian', name: 'Dalmatian', h: 0.6, noseZ: 0.354 },
  { id: 'shiba', name: 'Shiba Inu', h: 0.48, noseZ: 0.241 },
  { id: 'pomeranian', name: 'Pomeranian', h: 0.34, noseZ: 0.142 },
  { id: 'chihuahua', name: 'Chihuahua', h: 0.32, noseZ: 0.147 },
  { id: 'bulldog', name: 'British Bulldog', h: 0.44, noseZ: 0.23 },
  { id: 'boxer', name: 'Boxer', h: 0.6, noseZ: 0.381 },
  { id: 'rottweiler', name: 'Rottweiler', h: 0.64, noseZ: 0.394 },
  { id: 'dobermann', name: 'Dobermann', h: 0.66, noseZ: 0.352 },
  { id: 'poodle', name: 'Standard Poodle', h: 0.56, noseZ: 0.276 },
  { id: 'bernese', name: 'Bernese Mountain Dog', h: 0.66, noseZ: 0.435 },
  { id: 'jackrussell', name: 'Jack Russell Terrier', h: 0.4, noseZ: 0.201 },
  { id: 'staffie', name: 'Staffordshire Bull Terrier', h: 0.48, noseZ: 0.295 },
  { id: 'whippet', name: 'Whippet', h: 0.54, noseZ: 0.274 },
  { id: 'westie', name: 'West Highland White Terrier', h: 0.38, noseZ: 0.186 },
  { id: 'basset', name: 'Basset Hound', h: 0.4, noseZ: 0.215 },
  { id: 'samoyed', name: 'Samoyed', h: 0.58, noseZ: 0.256 },
  { id: 'schnauzer', name: 'Miniature Schnauzer', h: 0.42, noseZ: 0.199 },
  { id: 'caramelo', name: 'Caramelo', h: 0.56, noseZ: 0.316 }
]

/**
 * How big a pup looks in the diorama. Real sizes would make a Great Dane twice a Chihuahua and
 * dwarf the carer, so heights are squeezed into 24 cm (smallest) to 42 cm (biggest).
 */
export function pupScale(p: Pup): number {
  const t = Math.min(1, Math.max(0, (p.h - 0.32) / 0.4))
  return (0.24 + t * 0.18) / p.h
}

/** Height of the pup as shown, in metres. */
export function shownHeight(p: Pup): number {
  return p.h * pupScale(p)
}

/** Where the bowl goes: just in front of the nose when the pup lies down to eat or drink. */
export function bowlDistance(p: Pup): number {
  return p.noseZ * pupScale(p) + 0.03
}

/**
 * How high a pup's bark is: little dogs yip (up to 1.55 times the recorded pitch), big dogs woof
 * (down to 0.75). Changing the pitch also changes how big the dog sounds.
 */
export function barkPitch(p: Pup): number {
  const t = Math.min(1, Math.max(0, (p.h - 0.32) / 0.4))
  return 1.55 - t * 0.8
}

let lastPup = -1
/** A random breed, never the same one twice in a row. */
/** Admin, for filming: the breed the next pup to arrive will be (then back to random). */
export const filmingPup = { next: '' }

export function randomPup(): Pup {
  if (filmingPup.next) {
    const want = PUPS.find((p) => p.id === filmingPup.next)
    filmingPup.next = ''
    if (want) return want
  }
  let i = Math.floor(Math.random() * PUPS.length)
  if (i === lastPup) i = (i + 1 + Math.floor(Math.random() * (PUPS.length - 1))) % PUPS.length
  lastPup = i
  return PUPS[i]
}

// Breed names in Portuguese (the ones Brazilians use); the rest are the same in both languages.
const BREED_PT: Record<string, string> = {
  dane: 'Dogue Alemão',
  labrador: 'Labrador',
  frenchie: 'Buldogue Francês',
  husky: 'Husky Siberiano',
  shepherd: 'Pastor Alemão',
  cocker: 'Cocker Spaniel',
  corgi: 'Corgi Pembroke',
  dalmatian: 'Dálmata',
  pomeranian: 'Lulu da Pomerânia',
  bulldog: 'Buldogue Inglês',
  poodle: 'Poodle',
  bernese: 'Boiadeiro Bernês',
  westie: 'West Highland Terrier',
  samoyed: 'Samoieda',
  schnauzer: 'Schnauzer Miniatura',
  caramelo: 'Vira-lata Caramelo'
}
for (const p of PUPS) {
  const en = p.name
  const pt = BREED_PT[p.id] ?? en
  Object.defineProperty(p, 'name', { get: () => tr({ en, pt }), enumerable: true })
}
