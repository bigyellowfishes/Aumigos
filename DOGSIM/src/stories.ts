import { Bi, bi, tr } from './lang'

// Every pup's life story, for its profile (tap its picture). Made up from who it is, the same every
// time for the same pup: a pup's name and breed pick its age, where it came from and its little
// quirks, and its traits say what it loves and what it could do without. Each breed has a fact.

/** A steady number from a string, so the same pup always gets the same story. */
function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}
const pick = <T>(list: T[], seed: number, salt: number) => list[(seed >>> (salt % 16)) % list.length]

/** Where the pup was before the centre. {n} is its name. */
const ORIGINS: Bi[] = [
  bi('{n} was found trotting along the high street, very pleased with a stolen sausage.', '{n} foi encontrado trotando pela rua principal, todo orgulhoso de uma salsicha roubada.'),
  bi("{n}'s family moved abroad and couldn't take a dog along, so they brought {n} here with a bag of favourite toys.", 'A família de {n} se mudou para o exterior e não pôde levar um cachorro, então trouxe {n} para cá com uma sacola de brinquedos favoritos.'),
  bi('{n} turned up at the farm shop one rainy morning and waited politely by the door until someone let them in.', '{n} apareceu na lojinha da fazenda numa manhã de chuva e esperou educadamente na porta até alguém abrir.'),
  bi("{n} grew up with an older lady who loved them dearly. When she went into a care home, she asked us to find {n} a home that's just as kind.", '{n} cresceu com uma senhora que amava muito. Quando ela foi morar numa casa de repouso, pediu que encontrássemos para {n} um lar tão carinhoso quanto.'),
  bi('{n} was one of a litter of six. The other five found homes quickly, and now it is {n}\'s turn.', '{n} era um de uma ninhada de seis. Os outros cinco já encontraram um lar, e agora é a vez de {n}.'),
  bi('{n} was spotted in the park chasing pigeons. The pigeons were fine. {n} was very tired.', '{n} foi visto no parque correndo atrás de pombos. Os pombos ficaram bem. {n} ficou muito cansado.'),
  bi("{n} lived on a narrowboat and knows every duck on the canal. The boat's owner retired to somewhere with no room for a dog.", '{n} morava num barco no canal e conhece todos os patos de lá. O dono do barco se aposentou num lugar sem espaço para cachorro.'),
  bi('{n} was handed in by a student who loved them but was never home. {n} came with a very long list of instructions.', '{n} foi trazido por um estudante que adorava, mas nunca estava em casa. {n} chegou com uma lista enorme de instruções.'),
  bi('{n} hopped out of a delivery van at the bakery and refused to leave until someone shared a croissant.', '{n} pulou de uma van de entregas na padaria e se recusou a sair até alguém dividir um croissant.'),
  bi('{n} was born at a busy farm and had a great time there, but the farmer thinks {n} would be happier with a family of their own.', '{n} nasceu numa fazenda movimentada e se divertiu muito lá, mas o fazendeiro acha que {n} seria mais feliz com uma família só sua.')
]

/** A little quirk each pup has. */
const QUIRKS: Bi[] = [
  bi('Sneezes with excitement whenever the doorbell rings.', 'Espirra de empolgação sempre que a campainha toca.'),
  bi('Carries one sock everywhere. Nobody knows whose sock it is.', 'Carrega uma meia para todo lado. Ninguém sabe de quem é a meia.'),
  bi('Sleeps on their back with all four paws in the air.', 'Dorme de barriga para cima com as quatro patas para o ar.'),
  bi('Tilts their head at any song with whistling in it.', 'Inclina a cabeça para qualquer música que tenha assobio.'),
  bi("Does a happy spin before every meal, even when it isn't mealtime.", 'Dá uma voltinha de alegria antes de cada refeição, mesmo quando não é hora de comer.'),
  bi('Says hello to every single person in the room, one at a time.', 'Cumprimenta cada pessoa da sala, uma de cada vez.'),
  bi('Is convinced the vacuum cleaner is a friend.', 'Tem certeza de que o aspirador de pó é um amigo.'),
  bi('Leans on your legs when they want a fuss.', 'Se encosta nas suas pernas quando quer carinho.'),
  bi('Hides their favourite toy under the bed and then forgets where it is.', 'Esconde o brinquedo favorito embaixo da cama e depois esquece onde está.'),
  bi('Snores very gently, like a little kettle.', 'Ronca bem baixinho, como uma chaleirinha.')
]

/** What a trait means they love, and what they could do without. */
const LOVES: Record<string, Bi> = {
  greedy: bi('Dinnertime, and the sound of a treat bag', 'A hora do jantar e o barulhinho do saco de petiscos'),
  digger: bi('Muddy puddles and digging for treasure', 'Poças de lama e cavar atrás de tesouros'),
  bouncy: bi('Bouncing about, and lots of fresh water after', 'Pular por aí, e muita água fresquinha depois'),
  playful: bi('Squeaky toys and games of fetch', 'Brinquedos que apitam e buscar a bolinha'),
  sleepy: bi('Long naps somewhere soft', 'Sonecas compridas num cantinho macio'),
  shy: bi('Quiet corners and gentle voices', 'Cantinhos tranquilos e vozes calmas'),
  clever: bi('Learning new things (once someone teaches them!)', 'Aprender coisas novas (quando alguém ensina!)'),
  sporty: bi('Running, jumping and the agility course', 'Correr, pular e a pista de agility'),
  restless: bi('Walks, and then more walks', 'Passeios, e depois mais passeios')
}
const NOT_KEEN: Record<string, Bi> = {
  greedy: bi('Waiting for dinner', 'Esperar pelo jantar'),
  digger: bi('Staying clean for long', 'Ficar limpinho por muito tempo'),
  bouncy: bi('Sitting still', 'Ficar parado'),
  playful: bi('Being bored', 'Ficar entediado'),
  sleepy: bi('Early mornings', 'Acordar cedo'),
  shy: bi('Loud noises and big crowds', 'Barulho alto e muita gente'),
  clever: bi('Not knowing what to do', 'Não saber o que fazer'),
  sporty: bi('Lazy days indoors', 'Dias preguiçosos dentro de casa'),
  restless: bi('Staying in', 'Ficar em casa')
}

/** One thing worth knowing about each breed. */
const FACTS: Record<string, Bi> = {
  golden: bi('Golden Retrievers were bred in Scotland to fetch birds from water, and they still love a swim.', 'Os Golden Retrievers foram criados na Escócia para buscar aves na água, e ainda adoram nadar.'),
  dachshund: bi('Dachshund means "badger dog" in German. Those short legs were made for burrows.', 'Dachshund quer dizer "cão de texugo" em alemão. Aquelas perninhas curtas foram feitas para tocas.'),
  dane: bi('Great Danes are one of the tallest breeds, and one of the gentlest.', 'O Dogue Alemão é uma das raças mais altas, e uma das mais gentis.'),
  labrador: bi('Labradors have water-resistant coats and webbed toes, a bit like a duck.', 'Os Labradores têm pelo que repele água e membranas entre os dedos, parecido com um pato.'),
  frenchie: bi('French Bulldogs talk in yips, grumbles and yawns rather than barks.', 'Os Buldogues Franceses conversam com resmungos e bocejos em vez de latidos.'),
  pug: bi('A group of Pugs is called a grumble.', 'Um grupo de Pugs em inglês se chama "grumble", um resmungo.'),
  husky: bi('Siberian Huskies can pull sleds for miles, and they love to "talk" with howls.', 'Os Huskies Siberianos puxam trenós por quilômetros e adoram "conversar" uivando.'),
  collie: bi('Border Collies are often called the cleverest dogs of all. They can learn hundreds of words.', 'O Border Collie costuma ser chamado de o cão mais inteligente. Pode aprender centenas de palavras.'),
  shepherd: bi('German Shepherds have about 225 million scent receptors in their noses.', 'O Pastor Alemão tem cerca de 225 milhões de receptores de cheiro no focinho.'),
  beagle: bi('Beagles follow their noses everywhere. A good smell beats almost anything.', 'Os Beagles seguem o focinho para todo lado. Um cheiro bom vence quase tudo.'),
  cavalier: bi('Cavaliers were the favourite lap dogs of English kings and queens.', 'Os Cavaliers eram os cães de colo favoritos de reis e rainhas da Inglaterra.'),
  cocker: bi('Cocker Spaniels got their name from hunting woodcock birds.', 'O Cocker Spaniel ganhou o nome por caçar uma ave chamada galinhola ("woodcock").'),
  corgi: bi("Corgis herded cattle by nipping at their heels, too short to be kicked.", 'Os Corgis pastoreavam o gado mordiscando os calcanhares, baixinhos demais para levar coice.'),
  dalmatian: bi('Dalmatian puppies are born pure white. The spots come later.', 'Os filhotes de Dálmata nascem todos brancos. As pintas aparecem depois.'),
  shiba: bi('Shiba Inus are one of the oldest breeds in Japan, and famous for their happy "Shiba scream".', 'O Shiba Inu é uma das raças mais antigas do Japão, famoso pelo seu "grito Shiba" de alegria.'),
  pomeranian: bi('Pomeranians come from much bigger sled dogs, and still think they are big.', 'Os Lulus da Pomerânia descendem de cães de trenó bem maiores, e ainda acham que são grandes.'),
  chihuahua: bi('Chihuahuas are the smallest breed, with some of the biggest personalities.', 'O Chihuahua é a menor raça, com uma das maiores personalidades.'),
  bulldog: bi('British Bulldogs are calm, cuddly couch lovers who snore like champions.', 'Os Buldogues Ingleses são calmos, carinhosos, adoram o sofá e roncam como campeões.'),
  boxer: bi('Boxers "box" with their front paws when they play, which is how they got their name.', 'Os Boxers "boxeiam" com as patas da frente quando brincam, e daí vem o nome.'),
  rottweiler: bi('Rottweilers once pulled butchers\' carts to market in the German town of Rottweil.', 'Os Rottweilers puxavam as carroças dos açougueiros até o mercado na cidade alemã de Rottweil.'),
  dobermann: bi('Dobermanns were first bred by a tax collector who wanted a loyal companion on his rounds.', 'Os Dobermanns foram criados por um cobrador de impostos que queria um companheiro leal nas suas rondas.'),
  poodle: bi('Poodles were bred as water dogs. Their fancy haircut kept their joints warm while swimming.', 'Os Poodles eram cães de água. O corte de pelo chique mantinha as articulações quentes enquanto nadavam.'),
  bernese: bi('Bernese Mountain Dogs pulled carts of milk and cheese through the Swiss Alps.', 'Os Boiadeiros Berneses puxavam carroças de leite e queijo pelos Alpes suíços.'),
  jackrussell: bi('Jack Russells can jump five times their own height.', 'Os Jack Russells conseguem pular cinco vezes a própria altura.'),
  staffie: bi('Staffies are known in Britain as "nanny dogs" for being so good with children.', 'Os Staffies são conhecidos no Reino Unido como "cães babá" por serem ótimos com crianças.'),
  whippet: bi('Whippets can reach 35 miles an hour, then spend the rest of the day asleep.', 'Os Whippets chegam a 56 km por hora, e depois passam o resto do dia dormindo.'),
  westie: bi('Westies were bred white so they could be spotted easily in the Scottish heather.', 'Os Westies foram criados brancos para serem vistos facilmente no mato escocês.'),
  basset: bi("A Basset Hound's long ears sweep smells up towards its nose.", 'As orelhas compridas do Basset Hound varrem os cheiros do chão até o focinho.'),
  samoyed: bi('Samoyeds have a famous "Sammy smile": their mouths curl up at the corners.', 'Os Samoiedas têm o famoso "sorriso Sammy": os cantos da boca se curvam para cima.'),
  schnauzer: bi('Schnauzer comes from the German word for snout, after their bushy moustaches.', 'Schnauzer vem da palavra alemã para focinho, por causa do bigodão.'),
  caramelo: bi("Caramelos are Brazil's beloved street dogs: clever, friendly and famously good at finding a meal. Unofficial scientific name: Caninus caramelus.", 'Os Caramelos são os queridos vira-latas do Brasil: espertos, amigáveis e famosos por achar comida. Nome científico (não oficial): Caninus caramelus.')
}

export type PupStory = { age: string; origin: string; quirk: string; loves: string[]; notKeen: string[]; fact: string }

/** The pup's life story, in the current language. */
export function pupStory(breed: string, name: string, traitIds: string[]): PupStory {
  const seed = hash(`${breed}:${name}`)
  const months = 4 + (seed % 80) // 4 months to about 7 years
  const age =
    months < 12
      ? tr(bi(`${months} months old`, `${months} meses`))
      : Math.floor(months / 12) === 1
        ? tr(bi('1 year old', '1 ano'))
        : tr(bi(`${Math.floor(months / 12)} years old`, `${Math.floor(months / 12)} anos`))
  const fill = (b: Bi) => tr(b).split('{n}').join(name)
  return {
    age,
    origin: fill(pick(ORIGINS, seed, 3)),
    quirk: tr(pick(QUIRKS, seed, 7)),
    loves: traitIds.filter((id) => LOVES[id]).map((id) => tr(LOVES[id])),
    notKeen: traitIds.filter((id) => NOT_KEEN[id]).map((id) => tr(NOT_KEEN[id])),
    fact: FACTS[breed] ? tr(FACTS[breed]) : ''
  }
}
