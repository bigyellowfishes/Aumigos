import { AvatarShape, Entity, Transform } from '@dcl/sdk/ecs'
import { Color3 } from '@dcl/sdk/math'
import { AVATAR_SCALE } from './config'
import { LOOKS } from './ownerLooks'
import { bi, tr } from './lang'
import type { Trait } from './needs'

// The would-be owners are made up on the spot. Each one is a random Decentraland avatar from the
// look pool (rendered with Decentraland's own renderer for their card portrait), a random name to
// match, and a random kind of person: what their home is like, what they're hoping for, what
// wouldn't suit them, and six stat bars that hint at all of it. The player reads the card against
// the pup's traits and picks. A good fit graduates; a poor fit brings the pup back.

const W = (id: string) => `urn:decentraland:off-chain:base-avatars:${id}`

export type Stat = { label: string; value: number }

export type Owner = {
  id: string
  name: string
  /** The kind of person, in English (stable, for remembering which homes a pup came back from). */
  kindId: string
  /** Short title, like "The Runner" (in the current language). */
  kind: string
  home: string
  wish: string
  notFor: string
  likes: string[]
  dislikes: string[]
  stats: Stat[]
  /** Card colour. */
  accent: string
  /** Index into LOOKS, and the portrait at assets/owners/NN.png. */
  look: number
  portrait: string
}

// ---------------------------------------------------------------- names
const NAMES_F = [
  'Ana', 'Beatriz', 'Camila', 'Mariana', 'Helena', 'Julia', 'Larissa', 'Leticia', 'Luana', 'Manuela',
  'Bianca', 'Carolina', 'Clara', 'Fernanda', 'Gabriela', 'Isabela', 'Lara', 'Livia', 'Marina', 'Melissa',
  'Natalia', 'Paula', 'Rafaela', 'Renata', 'Sofia', 'Tatiana', 'Valentina', 'Vitoria', 'Yasmin', 'Alice',
  'Debora', 'Elisa', 'Flavia', 'Giovana', 'Ingrid', 'Joana', 'Lorena', 'Priscila', 'Rosa', 'Sara'
]
const NAMES_M = [
  'Rafael', 'Lucas', 'Antonio', 'Gabriel', 'Thiago', 'Bruno', 'Caio', 'Daniel', 'Diego', 'Eduardo',
  'Felipe', 'Gustavo', 'Henrique', 'Igor', 'Joao', 'Leonardo', 'Marcelo', 'Mateus', 'Murilo', 'Nicolas',
  'Otavio', 'Paulo', 'Pedro', 'Renan', 'Rodrigo', 'Samuel', 'Tiago', 'Vinicius', 'Arthur', 'Bernardo',
  'Carlos', 'Davi', 'Enzo', 'Fabio', 'Heitor', 'Jorge', 'Luiz', 'Miguel', 'Ricardo', 'Wagner'
]
const NAMES_OLD_F = ['Dona Rosa', 'Dona Lucia', 'Dona Marta', 'Dona Celia', 'Dona Teresa']
const NAMES_OLD_M = ['Seu Jorge', 'Seu Antonio', 'Seu Raimundo', 'Seu Benedito', 'Seu Walter']

// ---------------------------------------------------------------- kinds of people
// Each kind loves some traits and doesn't want others. Homes, wishes and "not for" lines are
// drawn at random from the kind's own lists, so two Runners still read differently.
type Kind = {
  kind: string
  likes: string[]
  dislikes: string[]
  homes: string[]
  wishes: string[]
  notFor: string[]
  /** Suits an older look. */
  old?: boolean
}

const KINDS: Kind[] = [
  {
    kind: 'The Runner', likes: ['sporty', 'restless'], dislikes: ['sleepy'],
    homes: ['A flat by the beach', 'A house at the foot of the hills', 'A flat next to the running track'],
    wishes: ['I run every morning. I want a buddy who keeps up!', 'Five kilometres before breakfast. Who is in?', 'I need a training partner with four legs.'],
    notFor: ['A pup who only wants to snooze', 'A sofa dog']
  },
  {
    kind: 'The Bookworm', likes: ['shy', 'sleepy', 'clever'], dislikes: ['bouncy', 'restless'],
    homes: ['A quiet flat full of books', 'A tiny house above a bookshop', 'A cottage with a reading nook'],
    wishes: ['Someone calm to curl up with while I read.', 'A quiet friend for long rainy afternoons.', 'A gentle pup who likes a slow life.'],
    notFor: ['Bouncing off the walls', 'A pup who needs to run all day']
  },
  {
    kind: 'The Big Family', likes: ['playful', 'digger', 'bouncy'], dislikes: ['shy'],
    homes: ['A big garden and three little kids', 'A busy house with a trampoline', 'A noisy house full of cousins'],
    wishes: ['A playful pup for the kids. Mud is fine, we have a hose!', 'The kids want someone to play with all day.', 'Lots of love, lots of noise, lots of fun!'],
    notFor: ['A very timid pup (it gets loud here)', 'A pup who wants peace and quiet']
  },
  {
    kind: 'The Cook', likes: ['greedy', 'playful'], dislikes: ['digger'],
    homes: ['Above a little restaurant', 'A flat that always smells of bread', 'A kitchen with a sunny window'],
    wishes: ['There are always tasty leftovers here!', 'A hungry pup would love my kitchen.', 'Someone to taste-test my cooking.'],
    notFor: ['Muddy paws in the kitchen', 'A pup who digs up the herbs']
  },
  {
    kind: 'The Teacher', likes: ['clever', 'shy'], dislikes: ['digger'],
    homes: ['A cosy house near the school', 'A neat flat with a little garden', 'A house full of puzzles'],
    wishes: ["I'd love a clever pup I can teach tricks to.", 'A smart pup to visit my class on Fridays.', 'Someone curious who loves to learn.'],
    notFor: ['A digger (my flowerbeds!)', 'A pup who hates lessons']
  },
  {
    kind: 'The Retiree', likes: ['sleepy', 'greedy', 'shy'], dislikes: ['restless', 'sporty'], old: true,
    homes: ['A house with a sunny porch', 'A bungalow with a big armchair', 'A quiet street by the park'],
    wishes: ['Long naps, good snacks and plenty of cuddles.', 'A lap dog for slow, happy days.', 'Company for my morning coffee.'],
    notFor: ['A pup who needs to run all day', 'Zooming round the house']
  },
  {
    kind: 'The Student', likes: ['playful', 'clever', 'bouncy'], dislikes: ['sleepy'],
    homes: ['A student house near the park', 'A shared flat with four friends', 'A small room near the campus'],
    wishes: ['Fetch between classes, and someone smart to hang out with!', 'My housemates want a dog as much as I do!', 'A fun pup for park picnics.'],
    notFor: ['A couch potato', 'A pup who sleeps all day']
  },
  {
    kind: 'The Farmer', likes: ['digger', 'restless', 'sporty'], dislikes: ['shy'],
    homes: ['A farm with fields to explore', 'A smallholding with goats', 'An orchard out in the country'],
    wishes: ['Fields to run in and holes to dig. Bring your wellies!', 'Lots of space, and mud is welcome.', 'Help me round up the chickens!'],
    notFor: ['A pup who wants a quiet life', 'A nervous pup (the goats are loud)']
  },
  {
    kind: 'The Surfer', likes: ['bouncy', 'sporty', 'playful'], dislikes: ['shy'],
    homes: ['A surf shack by the sea', 'A van parked by the beach', 'A beach hut with a hammock'],
    wishes: ['Splashing in the waves all day!', 'A bouncy pup who loves the water.', 'Sunrise surf, then a run on the sand.'],
    notFor: ['A nervous pup (the waves are loud)', 'A pup who hates getting wet']
  },
  {
    kind: 'The Artist', likes: ['shy', 'clever', 'sleepy'], dislikes: ['bouncy'],
    homes: ['A quiet studio full of plants', 'A loft with big windows', 'A cottage with a pottery wheel'],
    wishes: ['A gentle pup to keep me company while I paint.', 'A calm friend for the studio.', 'Someone to sit for my portraits!'],
    notFor: ['Knocking over my paint pots', 'A bouncy pup (my pottery!)']
  },
  {
    kind: 'The Baker', likes: ['sleepy', 'greedy'], dislikes: ['restless'], old: true,
    homes: ['Above a bakery, up before dawn', 'A warm flat behind the bakery', 'A house that smells of cake'],
    wishes: ['Early starts, long afternoon naps and lots of crusts.', 'A sleepy pup for my afternoon nap.', 'Someone to share the broken biscuits.'],
    notFor: ['A pup who wants walks all day', 'A restless pup (I am up at four!)']
  },
  {
    kind: 'The Hiker', likes: ['restless', 'sporty', 'digger'], dislikes: ['sleepy'],
    homes: ['A cabin in the woods', 'A house by the forest trails', 'A cottage in the mountains'],
    wishes: ['Long walks every weekend, in any weather!', 'A trail buddy who loves the outdoors.', 'Muddy paths and big views. Come along!'],
    notFor: ['A pup who hates walks', 'A sofa dog']
  },
  {
    kind: 'The Homebody', likes: ['shy', 'sleepy', 'playful'], dislikes: ['restless'],
    homes: ['A cosy flat, working from home', 'A small house with a big sofa', 'A flat with lots of blankets'],
    wishes: ['I work from home and want a friend under my desk.', 'Movie nights and soft toys.', 'A cuddly pup for cosy days in.'],
    notFor: ['A pup who needs to run all day', 'Long walks every hour']
  },
  {
    kind: 'The Musician', likes: ['bouncy', 'playful'], dislikes: ['shy'],
    homes: ['A flat full of guitars', 'A house where the band practises', 'A loft above a music shop'],
    wishes: ['A happy pup who loves a sing-along!', 'Someone to dance with between songs.', 'Lots of music and lots of fun.'],
    notFor: ['A timid pup (we play loud)', 'A pup who hates noise']
  },
  {
    kind: 'The Trainer', likes: ['sporty', 'clever'], dislikes: ['sleepy', 'greedy'],
    homes: ['A house next to the agility club', 'A flat with a garden full of hoops', 'A house with a trophy shelf'],
    wishes: ['I want a smart, fast pup to train for agility!', 'Tricks every day and trophies on the shelf.', 'Let us win a clear round together!'],
    notFor: ['A pup who only wants snacks', 'A sleepy pup']
  },
  {
    kind: 'The Gardener', likes: ['shy', 'sleepy', 'clever'], dislikes: ['digger'],
    homes: ['A cottage with a rose garden', 'A house with a vegetable patch', 'A flat with a rooftop garden'],
    wishes: ['A gentle pup to sit with me in the garden.', 'Someone calm for sunny afternoons.', 'A quiet friend for my tomatoes and me.'],
    notFor: ['A digger (my carrots!)', 'A pup who digs holes']
  }
]


// ---------------------------------------------------------------- Portuguese
// The same kinds of people in Brazilian Portuguese, line for line. Job titles come in two forms
// (for a man's or a woman's avatar); everything else reads right for anyone.
const KINDS_PT: Record<string, { kind: [string, string]; homes: string[]; wishes: string[]; notFor: string[] }> = {
  'The Runner': {
    kind: ['Corredor', 'Corredora'],
    homes: ['Um apê pertinho da praia', 'Uma casa ao pé da serra', 'Um apê ao lado da pista de corrida'],
    wishes: ['Corro toda manhã. Quero um parceiro que me acompanhe!', 'Cinco quilômetros antes do café. Quem topa?', 'Preciso de um parceiro de treino de quatro patas.'],
    notFor: ['Um filhote que só quer dormir', 'Um cão de sofá']
  },
  'The Bookworm': {
    kind: ['Rato de biblioteca', 'Rato de biblioteca'],
    homes: ['Um apê tranquilo cheio de livros', 'Uma casinha em cima de uma livraria', 'Um chalé com cantinho de leitura'],
    wishes: ['Alguém calmo para ficar juntinho enquanto eu leio.', 'Uma companhia tranquila para tardes de chuva.', 'Um filhote gentil que goste de vida mansa.'],
    notFor: ['Quem vive pulando pelas paredes', 'Um filhote que precisa correr o dia todo']
  },
  'The Big Family': {
    kind: ['Família grande', 'Família grande'],
    homes: ['Um quintal enorme e três crianças', 'Uma casa agitada com cama elástica', 'Uma casa barulhenta cheia de primos'],
    wishes: ['Um filhote brincalhão para as crianças. Lama não é problema, temos mangueira!', 'As crianças querem alguém para brincar o dia todo.', 'Muito amor, muito barulho, muita diversão!'],
    notFor: ['Um filhote muito tímido (aqui é barulhento)', 'Um filhote que quer paz e sossego']
  },
  'The Cook': {
    kind: ['Chef', 'Chef'],
    homes: ['Em cima de um restaurantezinho', 'Um apê que sempre cheira a pão', 'Uma cozinha com janela ensolarada'],
    wishes: ['Aqui sempre sobra um petisco gostoso!', 'Um filhote comilão ia amar minha cozinha.', 'Alguém para provar minha comida.'],
    notFor: ['Patinhas de lama na cozinha', 'Um filhote que cava a horta']
  },
  'The Teacher': {
    kind: ['Professor', 'Professora'],
    homes: ['Uma casa aconchegante perto da escola', 'Um apê arrumadinho com jardim', 'Uma casa cheia de quebra-cabeças'],
    wishes: ['Adoraria um filhote esperto para ensinar truques.', 'Um filhote esperto para visitar minha turma às sextas.', 'Alguém curioso que ame aprender.'],
    notFor: ['Quem cava buracos (meus canteiros!)', 'Um filhote que detesta aula']
  },
  'The Retiree': {
    kind: ['Aposentado', 'Aposentada'],
    homes: ['Uma casa com varanda ensolarada', 'Uma casa térrea com uma poltrona enorme', 'Uma rua tranquila perto do parque'],
    wishes: ['Sonecas longas, petiscos gostosos e muito carinho.', 'Um cão de colo para dias calmos e felizes.', 'Companhia para o meu cafezinho da manhã.'],
    notFor: ['Um filhote que precisa correr o dia todo', 'Correria pela casa']
  },
  'The Student': {
    kind: ['Estudante', 'Estudante'],
    homes: ['Uma república perto do parque', 'Um apê dividido com quatro amigos', 'Um quartinho perto da faculdade'],
    wishes: ['Bolinha entre as aulas, e alguém esperto para fazer companhia!', 'O pessoal da república quer um cachorro tanto quanto eu!', 'Um filhote animado para piqueniques no parque.'],
    notFor: ['Um bicho-preguiça', 'Um filhote que dorme o dia inteiro']
  },
  'The Farmer': {
    kind: ['Fazendeiro', 'Fazendeira'],
    homes: ['Uma fazenda com campos para explorar', 'Um sítio com cabritinhos', 'Um pomar lá no interior'],
    wishes: ['Campos para correr e buracos para cavar. Traga suas galochas!', 'Muito espaço, e lama é bem-vinda.', 'Me ajuda a juntar as galinhas!'],
    notFor: ['Um filhote que quer sossego', 'Um filhote medroso (os cabritos são barulhentos)']
  },
  'The Surfer': {
    kind: ['Surfista', 'Surfista'],
    homes: ['Uma casinha de surfe na praia', 'Uma kombi estacionada na orla', 'Um quiosque de praia com rede'],
    wishes: ['Pular nas ondas o dia todo!', 'Um filhote saltitante que ame água.', 'Surfe ao nascer do sol, depois corrida na areia.'],
    notFor: ['Um filhote medroso (as ondas são barulhentas)', 'Um filhote que odeia se molhar']
  },
  'The Artist': {
    kind: ['Artista', 'Artista'],
    homes: ['Um ateliê tranquilo cheio de plantas', 'Um loft com janelões', 'Um chalé com torno de cerâmica'],
    wishes: ['Um filhote gentil para me fazer companhia enquanto pinto.', 'Uma companhia calma para o ateliê.', 'Alguém para posar para os meus retratos!'],
    notFor: ['Derrubar meus potes de tinta', 'Um filhote saltitante (minhas cerâmicas!)']
  },
  'The Baker': {
    kind: ['Padeiro', 'Padeira'],
    homes: ['Em cima da padaria, de pé antes do sol', 'Um apê quentinho atrás da padaria', 'Uma casa com cheiro de bolo'],
    wishes: ['Madrugar, tirar uma soneca à tarde e ganhar muita casquinha de pão.', 'Um filhote sonolento para a minha soneca da tarde.', 'Alguém para dividir os biscoitos quebrados.'],
    notFor: ['Um filhote que quer passear o dia todo', 'Um filhote agitado (acordo às quatro!)']
  },
  'The Hiker': {
    kind: ['Trilheiro', 'Trilheira'],
    homes: ['Uma cabana no meio do mato', 'Uma casa perto das trilhas', 'Um chalé na serra'],
    wishes: ['Caminhadas longas todo fim de semana, faça chuva ou sol!', 'Um parceiro de trilha que ame a natureza.', 'Trilhas de lama e vistas lindas. Vem comigo!'],
    notFor: ['Um filhote que odeia passear', 'Um cão de sofá']
  },
  'The Homebody': {
    kind: ['Caseiro', 'Caseira'],
    homes: ['Um apê aconchegante, trabalho de casa', 'Uma casinha com um sofá enorme', 'Um apê cheio de cobertores'],
    wishes: ['Trabalho de casa e quero um amigo debaixo da mesa.', 'Noites de filme e brinquedos fofinhos.', 'Um filhote carinhoso para dias em casa.'],
    notFor: ['Um filhote que precisa correr o dia todo', 'Passeios a cada hora']
  },
  'The Musician': {
    kind: ['Músico', 'Musicista'],
    homes: ['Um apê cheio de violões', 'Uma casa onde a banda ensaia', 'Um loft em cima de uma loja de música'],
    wishes: ['Um filhote feliz que ame uma cantoria!', 'Alguém para dançar entre uma música e outra.', 'Muita música e muita diversão.'],
    notFor: ['Um filhote medroso (a gente toca alto)', 'Um filhote que odeia barulho']
  },
  'The Trainer': {
    kind: ['Adestrador', 'Adestradora'],
    homes: ['Uma casa ao lado do clube de agility', 'Um apê com quintal cheio de argolas', 'Uma casa com estante de troféus'],
    wishes: ['Quero um filhote esperto e rápido para treinar agility!', 'Truques todo dia e troféus na estante.', 'Vamos fazer um percurso perfeito juntos!'],
    notFor: ['Um filhote que só quer petisco', 'Um filhote sonolento']
  },
  'The Gardener': {
    kind: ['Jardineiro', 'Jardineira'],
    homes: ['Um chalé com roseiras', 'Uma casa com horta', 'Um apê com jardim na cobertura'],
    wishes: ['Um filhote gentil para ficar comigo no jardim.', 'Alguém calmo para tardes de sol.', 'Uma companhia tranquila para mim e meus tomates.'],
    notFor: ['Quem cava (minhas cenouras!)', 'Um filhote que faz buracos']
  }
}
const STAT_PT: Record<string, string> = { Energy: 'Energia', Cuddles: 'Carinho', Playtime: 'Brincar', Tricks: 'Truques', Digging: 'Cavar', Snacks: 'Petiscos' }

// ---------------------------------------------------------------- stats
// Six bars on the card, a hint at what the home is like. Each bar follows the traits it stands for:
// loved ones push it up, unwanted ones push it down, with a little wobble so cards don't look the
// same.
const STATS: { label: string; up: string[]; down?: string[] }[] = [
  { label: 'Energy', up: ['sporty', 'restless', 'bouncy'], down: ['sleepy'] },
  { label: 'Cuddles', up: ['shy', 'sleepy'] },
  { label: 'Playtime', up: ['playful', 'bouncy'] },
  { label: 'Tricks', up: ['clever'] },
  { label: 'Digging', up: ['digger'] },
  { label: 'Snacks', up: ['greedy'] }
]

// the pastel tones from the UI kit (ui.tsx TONES): pink, mint, peach, sky (lilac is your own card)
const ACCENTS = ['#FF9EBB', '#BFF0DC', '#FFD8A8', '#C8E6FA']

const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)]
const wobble = (n: number) => Math.round((Math.random() * 2 - 1) * n)
const clamp = (v: number) => Math.max(5, Math.min(98, v))

function statsFor(k: Kind): Stat[] {
  return STATS.map((s) => {
    let v = 45
    for (const t of s.up) {
      if (k.likes.includes(t)) v += 28
      if (k.dislikes.includes(t)) v -= 32
    }
    for (const t of s.down ?? []) if (k.likes.includes(t)) v -= 22
    return { label: s.label, value: clamp(v + wobble(9)) }
  })
}

let nextId = 1

/** One brand new person. `kind` forces the kind (used to guarantee a good fit). */
export function makeOwner(kind?: Kind, avoidLooks: number[] = [], avoidNames: string[] = []): Owner {
  // Pick a look first, so an older look can lean towards the older kinds of people.
  const free = LOOKS.map((_, i) => i).filter((i) => !avoidLooks.includes(i))
  let look = pick(free.length ? free : LOOKS.map((_, i) => i))
  if (kind) {
    // Match the look to the kind where possible: older looks for older kinds, younger for the rest.
    const suits = free.filter((i) => LOOKS[i].old === !!kind.old)
    if (suits.length && (kind.old || Math.random() < 0.9)) look = pick(suits)
  }
  const l = LOOKS[look]
  const k = kind ?? (l.old && Math.random() < 0.7 ? pick(KINDS.filter((x) => x.old)) : pick(KINDS.filter((x) => !x.old)))
  const bank = l.old ? (l.body === 'F' ? NAMES_OLD_F : NAMES_OLD_M) : l.body === 'F' ? NAMES_F : NAMES_M
  const names = bank.filter((n) => !avoidNames.includes(n))
  const p = KINDS_PT[k.kind]
  const hi = Math.floor(Math.random() * k.homes.length)
  const wi = Math.floor(Math.random() * k.wishes.length)
  const ni = Math.floor(Math.random() * k.notFor.length)
  const kindName = bi(k.kind, p ? p.kind[l.body === 'F' ? 1 : 0] : k.kind)
  const home = bi(k.homes[hi], p?.homes[hi] ?? k.homes[hi])
  const wish = bi(k.wishes[wi], p?.wishes[wi] ?? k.wishes[wi])
  const notFor = bi(k.notFor[ni], p?.notFor[ni] ?? k.notFor[ni])
  const stats = statsFor(k).map((st) => {
    const label = bi(st.label, STAT_PT[st.label] ?? st.label)
    return {
      value: st.value,
      get label() {
        return tr(label)
      }
    }
  })
  return {
    id: `owner${nextId++}`,
    name: pick(names.length ? names : bank),
    kindId: k.kind,
    get kind() {
      return tr(kindName)
    },
    get home() {
      return tr(home)
    },
    get wish() {
      return tr(wish)
    },
    get notFor() {
      return tr(notFor)
    },
    likes: k.likes,
    dislikes: k.dislikes,
    stats,
    accent: pick(ACCENTS),
    look,
    portrait: `assets/owners/${String(look).padStart(2, '0')}.png`
  }
}

/** How well a home suits a pup: +1 for each trait the owner loves, -1 for each they don't want. */
export function fit(owner: { likes: string[]; dislikes: string[] }, traits: Trait[]) {
  let s = 0
  for (const t of traits) {
    if (owner.likes.includes(t.id)) s += 1
    if (owner.dislikes.includes(t.id)) s -= 1
  }
  return s
}

/**
 * Three brand new people to meet a pup: always at least one good fit and, when the pup's traits
 * allow it, at least one poor fit, so the choice matters. `avoidKinds` are kinds of home the pup
 * has already come back from (they won't be offered again for this pup).
 */
export function pickOwners(traits: Trait[], avoidKinds: string[] = []): Owner[] {
  const kinds = KINDS.filter((k) => !avoidKinds.includes(k.kind))
  const good = kinds.filter((k) => fit(k, traits) >= 1)
  const poor = kinds.filter((k) => fit(k, traits) <= 0)
  const chosen: Kind[] = []
  if (good.length) chosen.push(pick(good))
  if (poor.length) chosen.push(pick(poor))
  const rest = kinds.filter((k) => !chosen.includes(k))
  while (chosen.length < 3 && rest.length) chosen.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0])

  const out: Owner[] = []
  for (const k of chosen) {
    const o = makeOwner(k, out.map((x) => x.look), out.map((x) => x.name))
    o.accent = pick(ACCENTS.filter((a) => !out.some((x) => x.accent === a)))
    out.push(o)
  }
  return out.sort(() => Math.random() - 0.5)
}

/** The tutorial's one family: the kind of home that suits these traits best (and dislikes none). */
export function perfectOwner(traits: Trait[]): Owner {
  const best = KINDS.slice().sort((a, b) => fit(b, traits) - fit(a, traits))[0]
  const o = makeOwner(best)
  o.accent = pick(ACCENTS)
  return o
}

/** Dresses an entity as this owner, a mini avatar like the carer. */
export function dressOwner(e: Entity, o: Owner) {
  const l = LOOKS[o.look]
  AvatarShape.createOrReplace(e, {
    id: o.id,
    name: '', // no name tag over their head (their name is on their card)
    bodyShape: W(l.body === 'F' ? 'BaseFemale' : 'BaseMale'),
    skinColor: Color3.fromHexString(l.skin),
    hairColor: Color3.fromHexString(l.hair),
    eyeColor: Color3.fromHexString(l.eyes),
    wearables: l.wearables.map(W),
    emotes: [],
    forceRender: []
  })
  Transform.getMutable(e).scale = { x: AVATAR_SCALE, y: AVATAR_SCALE, z: AVATAR_SCALE }
}
