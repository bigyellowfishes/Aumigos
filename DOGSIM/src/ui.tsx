import { askBoard, board, boardDay, BoardRow, isMe, myHomesToday } from './leaderboard'
import { filming } from './effects'
import { filmingPup } from './pups'
import { isFreecam, startFreecam, stopFreecam } from './freecam'
import { adminNote, amIAdmin, sendClearBoard, sendServerReset } from './admin'
import { toggleAvatarTest } from './avatartest'
import { adminCoins, adminStar, bioAction, closeBio, focusedPupIndex, goHome, goToPark, inTutorial, isInPark, mapInfo, pupProfile, restartCentre } from './game'
import { answerMeet, introAction, meetHud, throwSide } from './parkmeet'
import { pupStory } from './stories'
import { getLang, setLang, t } from './lang'
import { answerPlaydate, parkHud } from './parkfriends'
import { book, coins, profile, stampedCount } from './save'
import { PUPS } from './pups'
import { isMusicOn, toggleMusic } from './music'
import { Color4 } from '@dcl/sdk/math'
import { engine, UiCanvasInformation } from '@dcl/sdk/ecs'
import { isMobile } from '@dcl/sdk/platform'
import { onPhone, platformName } from './phone'
import ReactEcs, { ReactEcsRenderer, UiEntity, UiTransformProps } from '@dcl/sdk/react-ecs'
import { Txt, glyphTextOn, setGlyphText } from './text'
import { getZoom, isFirstPerson, setZoom, worldToScreen } from './camera'
import { MAX_HAPPY } from './config'
import {
  menuActions,
  DogAction,
  devAdoptDog,
  devDespawnDog,
  devSpawnDog,
  doAction,
  hud,
  actionLabel,
  miniButton,
  isDogShown,
  chooseOwner,
  keepPup,
  chooseLang,
  kennels,
  startNeed,
  buyPlace,
  changeWantPups,
  maxPups,
  ownedPlaces,
  placePrice,
  starLimit,
  MAX_KENNELS,
  closeMatch,
  noSuitableAdopter,
  getMatch,
  markUiPress,
  menuAnchor,
  neededActions,
  FOOD_PT,

  grabZoomWheel
} from './game'

/** Colour dot for each action in the pup's menu. */
const ACTION_COLORS: Record<DogAction, string> = {
  Pet: '#FF8FAB',
  Sit: '#B8A1FF',
  Follow: '#FF9EB5',
  Wash: '#7FC8F8',
  Eat: '#FFB37A',
  Drink: '#8BD3C7',
  Play: '#FFD166',
  Sleep: '#C9A8F0',
  Learn: '#FFC21A',
  Agility: '#8FD37E'
}
// ---------------------------------------------------------------- layout for every screen
// The UI is drawn on a virtual canvas: 1920x1080 on desktop, and 1600x720 on phones (the explorer
// swaps it in, as phones are wider than 16:9). The same sizes on the smaller phone canvas would be
// cramped and fiddly to tap, so on phones text and buttons go up by a third (k), the stats panel
// folds into a little pill, the pup's menu becomes a two-column grid, and the big panels fit
// themselves to what's left of the screen.

/** This frame's layout: phone or not, the size multiplier, and the screen and free area in virtual px. */
let L = { m: false, k: 1, w: 1920, h: 1080, aw: 1920, ah: 1080, il: 0 }

function measure() {
  // phone sizes when it's a phone; the virtual canvas is whatever the renderer picked (it switches
  // to 1600x720 only when the explorer says exactly "mobile")
  const m = onPhone()
  const vw = isMobile() ? 1600 : 1920
  const vh = isMobile() ? 720 : 1080
  const c = UiCanvasInformation.getOrNull(engine.RootEntity)
  let w = vw
  let h = vh
  let aw = vw
  let ah = vh
  let il = 0
  if (c && c.width > 0 && c.height > 0) {
    const s = Math.min(c.width / vw, c.height / vh)
    w = c.width / s
    h = c.height / s
    const ia = c.interactableArea
    aw = ia ? (c.width - ia.left - ia.right) / s : w
    ah = ia ? (c.height - ia.top - ia.bottom) / s : h
    il = ia ? ia.left / s : 0
  }
  // il: how much of the screen's left edge the explorer keeps for itself (our layout starts after it)
  L = { m, k: m ? 1.35 : 1, w, h, aw, ah, il }
}

/** A size for text or something you tap: a third bigger on phones. */
const f = (n: number) => Math.round(n * L.k)

// ---------------------------------------------------------------- the pastel kit
// Aumigos' look (the "Aumigos UI" design boards): cream panels and pastel buttons, each sitting on
// a slightly darker band along its bottom edge (its "lip"), plum text, and a deep pink for
// headings. Titles and buttons are Fredoka SemiBold, paragraphs Fredoka Medium (see text.tsx).

const hexCache = new Map<string, Color4>()
/** A colour from '#RRGGBB' (or '#RRGGBBAA'), made once. */
function hx(s: string) {
  let c = hexCache.get(s)
  if (!c) {
    c = Color4.fromHexString(s)
    hexCache.set(s, c)
  }
  return c
}

const K = {
  cream: '#FFF8EE',
  creamLip: '#EADBC8',
  white: '#FFFFFF',
  ink: '#3A2B45',
  muted: '#5E4E6B',
  faint: '#A89AAE',
  accent: '#C93A64',
  heart: '#FF7FA6',
  heartOff: '#FBE0E8',
  done: '#2F8A66',
  red: '#B23A4B',
  redSoft: '#FFE8EB',
  shade: '#78608C47'
}

/** A pastel tone: its face, the lip under it, a soft wash for chips, and an ink that reads on the wash. */
type Tone = { face: string; lip: string; soft: string; ink: string }
const TONES: Record<'pink' | 'mint' | 'peach' | 'lilac' | 'sky' | 'white' | 'cream', Tone> = {
  pink: { face: '#FF9EBB', lip: '#F07A9E', soft: '#FFE3EC', ink: '#C93A64' },
  mint: { face: '#BFF0DC', lip: '#8FD9BB', soft: '#DDF6EA', ink: '#2F8A66' },
  peach: { face: '#FFD8A8', lip: '#F2B67A', soft: '#FFF0DC', ink: '#8A4E1C' },
  lilac: { face: '#E7DCFF', lip: '#C9B5F2', soft: '#F3EEFF', ink: '#6A4FB3' },
  sky: { face: '#C8E6FA', lip: '#98CBEE', soft: '#E6F4FD', ink: '#2C6E9E' },
  white: { face: '#FFFFFF', lip: '#EADBC8', soft: '#FFFFFF', ink: '#5E4E6B' },
  cream: { face: '#FFF8EE', lip: '#EADBC8', soft: '#FFFFFF', ink: '#5E4E6B' }
}
type ToneName = keyof typeof TONES

/** An owner's card colour (owners.ts picks from the kit; anything older falls back to pink). */
function toneOf(face: string): Tone {
  for (const k in TONES) if (TONES[k as ToneName].face.toLowerCase() === face.toLowerCase()) return TONES[k as ToneName]
  return TONES.pink
}

const PINK = hx(K.accent)
const INK = hx(K.ink)
const MUTED = hx(K.muted)

// what goes on the outside (where it sits, how big) and what goes on the inside (how its contents lie)
const INNER_KEYS = ['flexDirection', 'alignItems', 'justifyContent', 'padding', 'flexWrap', 'overflow', 'alignContent'] as const

/**
 * A rounded block of colour on its lip: the lip is the block behind it, showing below by `lip`.
 * Drawn as two layers (not a bottom border), so it looks the same in every explorer.
 */
const Slab = (props: {
  key?: string
  tf: UiTransformProps
  face: string
  lip: string
  lipH: number
  onMouseDown?: () => void
  children?: ReactEcs.JSX.Element | (ReactEcs.JSX.Element | null)[] | null
}) => {
  const outer: any = {}
  const inner: any = {}
  for (const k in props.tf) {
    if ((INNER_KEYS as readonly string[]).includes(k)) inner[k] = (props.tf as any)[k]
    else outer[k] = (props.tf as any)[k]
  }
  const r = props.tf.borderRadius
  return (
    <UiEntity
      uiTransform={{ ...outer, flexDirection: 'column', alignItems: 'stretch', padding: { bottom: props.lipH } }}
      uiBackground={{ color: hx(props.lip) }}
      onMouseDown={props.onMouseDown}
    >
      <UiEntity uiTransform={{ flexDirection: 'row', ...inner, flexGrow: 1, borderRadius: r }} uiBackground={{ color: hx(props.face) }}>
        {props.children}
      </UiEntity>
    </UiEntity>
  )
}

/** A cream panel on its lip (the HUD's cards and windows). Swallows taps so they don't reach the world. */
const Panel = (props: { key?: string; tf: UiTransformProps; face?: string; children?: any }) => (
  <Slab tf={props.tf} face={props.face ?? K.cream} lip={K.creamLip} lipH={f(L.m ? 6 : 8)} onMouseDown={() => markUiPress()}>
    {props.children}
  </Slab>
)

/** A pill button in a pastel tone, its label in Fredoka. `w` 0 fits the label. */
const Btn = (props: {
  key?: string
  label: string
  tone: ToneName
  h: number
  w?: number
  fs?: number
  ink?: string
  off?: boolean
  margin?: UiTransformProps['margin']
  onPress: () => void
  children?: any
}) => {
  const tone = props.off ? { face: '#F3ECE4', lip: '#E4D8CA', soft: '', ink: '' } : TONES[props.tone]
  const lipH = Math.max(3, Math.round(props.h * 0.1))
  return (
    <Slab
      tf={{
        height: props.h,
        ...(props.w ? { width: props.w } : { padding: { left: props.h * 0.45, right: props.h * 0.45 } }),
        borderRadius: props.h / 2,
        margin: props.margin,
        justifyContent: 'center',
        alignItems: 'center'
      }}
      face={tone.face}
      lip={tone.lip}
      lipH={lipH}
      onMouseDown={() => {
        markUiPress()
        if (!props.off) props.onPress()
      }}
    >
      <Txt textWrap="nowrap" value={props.label} fontSize={props.fs ?? Math.round(props.h * 0.4)} color={hx(props.off ? K.faint : props.ink ?? K.ink)} />
      {props.children}
    </Slab>
  )
}

/** A small rounded label (a trait, a food). */
const Chip = (props: { key?: string; label: string; tone: ToneName; h: number; fs?: number; done?: boolean }) => (
  <UiEntity
    uiTransform={{ height: props.h, padding: { left: props.h * 0.45, right: props.h * 0.45 }, margin: { right: Math.round(props.h * 0.25) }, borderRadius: props.h / 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
    uiBackground={{ color: hx(TONES[props.tone].soft) }}
  >
    {props.done ? <UiEntity uiTransform={{ width: props.h * 0.55, height: props.h * 0.55, margin: { right: 4 } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/tick.png' } }} /> : null}
    <Txt textWrap="nowrap" value={props.label} fontSize={props.fs ?? Math.round(props.h * 0.5)} color={hx(TONES[props.tone].ink)} />
  </UiEntity>
)

/** A round white × to close a window. */
const CloseX = (props: { onPress: () => void }) => (
  <Slab
    tf={{ width: f(44), height: f(44), borderRadius: f(22), justifyContent: 'center', alignItems: 'center' }}
    face={K.white}
    lip={K.creamLip}
    lipH={f(3)}
    onMouseDown={() => {
      markUiPress()
      props.onPress()
    }}
  >
    <Txt textWrap="nowrap" value="×" fontSize={f(30)} color={INK} />
  </Slab>
)

/** The soft plum wash behind a window, over the whole screen. */
const Shade = () => <UiEntity uiTransform={{ positionType: 'absolute', position: { left: -2000, top: -2000 }, width: 6000, height: 6000 }} uiBackground={{ color: hx(K.shade) }} />

/** Roughly how tall a wrapped paragraph comes out (Fredoka's letters average about half an em). */
function paraH(text: string, fs: number, w: number, minLines = 1) {
  const lines = Math.max(minLines, Math.ceil((text.length * fs * 0.52) / Math.max(1, w)))
  return Math.ceil(lines * fs * 1.28)
}

export function setupUi() {
  // The HUD keeps to the part of the screen the explorer's own UI leaves free; things pinned to the
  // pup (its menu) use the whole screen, so they line up with it.
  ReactEcsRenderer.setUiRenderer(uiMenu, { virtualWidth: 1920, virtualHeight: 1080, screenInset: 'interactable' })
  ReactEcsRenderer.addUiRenderer(engine.addEntity(), uiOverlay, { virtualWidth: 1920, virtualHeight: 1080, screenInset: 'none' })
}

/** One heart in the happiness meter: two round lobes over a turned square. */
const Heart = (props: { full: boolean; key: string; k?: number }) => {
  // (k: smaller hearts, e.g. on a pup's profile)
  const hf = (n: number) => Math.round(f(n) * (props.k ?? 1))
  const c = hx(props.full ? K.heart : K.heartOff)
  return (
    <UiEntity key={props.key} uiTransform={{ width: hf(40), height: hf(40), margin: { left: hf(3), right: hf(3) } }}>
      <UiEntity
        uiTransform={{ positionType: 'absolute', position: { left: hf(2), top: hf(4) }, width: hf(20), height: hf(20), borderRadius: hf(10) }}
        uiBackground={{ color: c }}
      />
      <UiEntity
        uiTransform={{ positionType: 'absolute', position: { left: hf(18), top: hf(4) }, width: hf(20), height: hf(20), borderRadius: hf(10) }}
        uiBackground={{ color: c }}
      />
      <UiEntity
        uiTransform={{ positionType: 'absolute', position: { left: hf(10), top: hf(14) }, width: hf(20), height: hf(20), borderRadius: { bottomRight: hf(6) } }}
        uiBackground={{ color: c }}
      />
    </UiEntity>
  )
}

/** Small developer panel on the right-hand edge, halfway down, for testing pups. */
const DevButton = (props: { label: string; key: string; onPress: () => void }) => (
  <UiEntity
    key={props.key}
    uiTransform={{ width: 200, height: 44, margin: { top: 6 }, borderRadius: 12, justifyContent: 'center', alignItems: 'center' }}
    uiBackground={{ color: Color4.fromHexString('#3E3A6DDD') }}
    onMouseDown={() => {
      markUiPress()
      props.onPress()
    }}
  >
    <Txt textWrap="nowrap" value={props.label} fontSize={20} color={Color4.White()} />
  </UiEntity>
)

/** Set true while testing to show the DEV box (bottom right, desktop). */
const SHOW_DEV = false

const DevMenu = () => (
  <UiEntity
    uiTransform={{
      positionType: 'absolute',
      // Bottom right (the zoom wheel has the middle of the right-hand edge).
      position: { right: 24, bottom: 24 },
      flexDirection: 'column',
      alignItems: 'center',
      padding: 10,
      borderRadius: 16
    }}
    uiBackground={{ color: Color4.fromHexString('#00000055') }}
  >
    <Txt textWrap="nowrap" value="DEV" fontSize={18} color={Color4.fromHexString('#FFD166')} />
    <DevButton key="spawn" label="Spawn dog" onPress={devSpawnDog} />
    <DevButton key="despawn" label="Despawn dog" onPress={devDespawnDog} />
    <DevButton key="adopt" label="Adopt now" onPress={devAdoptDog} />
  </UiEntity>
)

/** One of the three totals (arrived, adopted, came back): a white chip, the number over its name. */
const StatChip = (props: { key: string; label: string; value: number; hot?: boolean; b: (n: number) => number }) => {
  const b = props.b
  return (
    <UiEntity key={props.key} uiTransform={{ minWidth: b(56), height: b(48), padding: { left: b(8), right: b(8) }, margin: { right: b(6) }, borderRadius: b(16), flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }} uiBackground={{ color: hx(K.white) }}>
      <Txt textWrap="nowrap" value={String(props.value)} fontSize={b(20)} color={props.hot ? PINK : INK} uiTransform={{ height: b(22) }} />
      <Txt textWrap="nowrap" value={props.label} fontSize={b(11)} color={MUTED} uiTransform={{ height: b(14) }} face="body" />
    </UiEntity>
  )
}

/** Five stars for the centre's rating: full, half or empty (the rating moves in quarter steps). */
const Stars = (props: { rating: number; size: number; left?: boolean }) => (
  <UiEntity uiTransform={{ flexDirection: 'row', alignSelf: props.left ? 'flex-start' : 'center' }}>
    {[0, 1, 2, 3, 4].map((i) => {
      const r = props.rating - i
      const kind = r >= 0.75 ? 'full' : r >= 0.25 ? 'half' : 'empty'
      return (
        <UiEntity
          key={'s' + i}
          uiTransform={{ width: props.size, height: props.size, margin: { right: 1 } }}
          uiBackground={{ textureMode: 'stretch', texture: { src: `assets/ui/star_${kind}.png` } }}
        />
      )
    })}
  </UiEntity>
)

/** The lesson buttons in Portuguese. */
const MINI_PT: Record<string, string> = { 'Sit!': 'Senta!', Treat: 'Petisco', 'Come!': 'Vem!', 'Stir!': 'Mexer!', ...FOOD_PT }

/** Joel's flags for the language switch. */
const FLAG = { pt: 'assets/ui/flag_br.png', en: 'assets/ui/flag_gb.png' }

/** The language switch: a white tray with the Brazilian and British flags; the one in use is lilac. */
const LangToggle = (props: { b: (n: number) => number }) => {
  const b = props.b
  return (
    <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', padding: b(3), borderRadius: b(22) }} uiBackground={{ color: hx(K.white) }}>
      {(['pt', 'en'] as const).map((l) => {
        const on = getLang() === l
        return (
          <UiEntity
            key={'lang' + l}
            uiTransform={{ height: b(36), padding: { left: b(7), right: b(10) }, margin: { right: l === 'pt' ? b(4) : 0 }, borderRadius: b(18), flexDirection: 'row', alignItems: 'center' }}
            uiBackground={{ color: hx(on ? TONES.lilac.face : K.white) }}
            onMouseDown={() => {
              markUiPress()
              chooseLang(l)
            }}
          >
            <UiEntity uiTransform={{ width: b(26), height: b(17), margin: { right: b(6) }, borderRadius: b(4) }} uiBackground={{ textureMode: 'stretch', texture: { src: FLAG[l] } }} />
            <Txt textWrap="nowrap" value={l.toUpperCase()} fontSize={b(13)} color={on ? INK : MUTED} />
          </UiEntity>
        )
      })}
    </UiEntity>
  )
}

/**
 * The tutorial's opening question: which language? Asked in both, with a big card for each (its
 * flag and the language's own name). The first pup waits behind the door until you choose.
 */
const LangPick = () => {
  const W = Math.min(L.aw - 24, f(L.m ? 640 : 760))
  const pad = f(L.m ? 26 : 36)
  const cardW = Math.floor((W - 2 * pad - f(20)) / 2)
  const cardH = f(L.m ? 190 : 220)
  const flagW = f(L.m ? 110 : 128)
  const card = (l: 'pt' | 'en', name: string, tone: ToneName) => (
    <Slab
      key={'pick' + l}
      tf={{ width: cardW, height: cardH, borderRadius: f(L.m ? 28 : 34), flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}
      face={TONES[tone].face}
      lip={TONES[tone].lip}
      lipH={f(7)}
      onMouseDown={() => {
        markUiPress()
        chooseLang(l)
      }}
    >
      <UiEntity uiTransform={{ width: flagW, height: Math.round(flagW * 0.625), borderRadius: f(10) }} uiBackground={{ textureMode: 'stretch', texture: { src: FLAG[l] } }} />
      <Txt textWrap="nowrap" value={name} fontSize={f(L.m ? 28 : 34)} color={INK} uiTransform={{ height: f(42), margin: { top: f(14) } }} />
    </Slab>
  )
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}>
      <Shade />
      <Panel tf={{ width: W, borderRadius: f(L.m ? 36 : 48), padding: pad, flexDirection: 'column', alignItems: 'center' }}>
        <UiEntity uiTransform={{ width: f(L.m ? 190 : 220), height: f(L.m ? 57 : 66) }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/aumigos_wordmark.png' } }} />
        <Txt textWrap="nowrap" value="Escolha o idioma" fontSize={f(L.m ? 30 : 36)} color={INK} uiTransform={{ height: f(L.m ? 38 : 44), margin: { top: f(18) } }} />
        <Txt textWrap="nowrap" value="Choose your language" fontSize={f(L.m ? 19 : 22)} color={MUTED} uiTransform={{ height: f(28) }} />
        <UiEntity uiTransform={{ width: W - 2 * pad, flexDirection: 'row', justifyContent: 'space-between', margin: { top: f(22) } }}>
          {card('pt', 'Português', 'mint')}
          {card('en', 'English', 'lilac')}
        </UiEntity>
      </Panel>
    </UiEntity>
  )
}

/** The music switch: a round mint button with a note (crossed out when it's off). */
const MusicBtn = (props: { b: (n: number) => number }) => {
  const b = props.b
  return (
    <Slab
      tf={{ width: b(40), height: b(40), borderRadius: b(20), justifyContent: 'center', alignItems: 'center', margin: { right: b(8) } }}
      face={isMusicOn() ? TONES.mint.soft : K.white}
      lip={isMusicOn() ? TONES.mint.face : K.creamLip}
      lipH={b(4)}
      onMouseDown={() => {
        markUiPress()
        toggleMusic()
      }}
    >
      <UiEntity uiTransform={{ width: b(18), height: b(18) }} uiBackground={{ textureMode: 'stretch', texture: { src: isMusicOn() ? 'assets/ui/icon_music.png' : 'assets/ui/icon_music_off.png' } }} />
    </Slab>
  )
}

/** Phones: the stats panel's contents (room, rating, totals, pups, coins, buttons, language). */
const PanelBody = () => (
  <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center' }}>
    <UiEntity uiTransform={{ width: f(160), height: f(48) }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/aumigos_wordmark.png' } }} />
    <Txt textWrap="nowrap" value={t('Centre rating', 'Nota do centro')} fontSize={f(13)} color={MUTED} face="body" uiTransform={{ height: f(18), margin: { top: f(6) } }} />
    <Stars rating={profile.rating} size={f(24)} />
    <UiEntity uiTransform={{ flexDirection: 'row', margin: { top: f(8) } }}>
      <StatChip key="arrived" label={t('Arrived', 'Chegaram')} value={hud.arrived} b={f} />
      <StatChip key="adopted" label={t('Adopted', 'Adotados')} value={hud.adopted} hot b={f} />
      <StatChip key="returned" label={t('Came back', 'Voltaram')} value={hud.returned} b={f} />
    </UiEntity>
    <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { top: f(8) } }}>
      <PupsControl b={f} />
      <CoinsBadge b={f} />
    </UiEntity>
    <PupsHint b={f} />
    <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { top: f(8) } }}>
      <Btn
        label={`Doggidex ${stampedCount()}/${PUPS.length}`}
        tone="pink"
        h={f(40)}
        margin={{ right: f(8) }}
        onPress={() => {
          hud.dex = !hud.dex
          hud.board = false
          panelOpen = false
        }}
      />
      <Btn
        label={t("Today's top", 'Top do dia')}
        tone="peach"
        h={f(40)}
        onPress={() => {
          toggleBoard()
          panelOpen = false
        }}
      />
    </UiEntity>
    <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { top: f(10) } }}>
      <MusicBtn b={f} />
      <LangToggle b={f} />
    </UiEntity>
    <Txt textWrap="nowrap" value={platformName() || '...'} fontSize={f(11)} color={hx(K.faint)} uiTransform={{ height: f(16), margin: { top: 4 } }} />
  </UiEntity>
)

/**
 * Little icons drawn from bars, so they don't depend on the font having the symbol: plus, minus,
 * a three-bar menu, and its open state (one bar, fold away).
 */
const Bars = (props: { kind: 'plus' | 'minus' | 'menu' | 'fold'; size: number; color: Color4 }) => {
  const z = props.size
  const t = Math.max(3, Math.round(z * 0.16))
  const bar = (w: number, h: number, key: string, top?: number) => (
    <UiEntity
      key={key}
      uiTransform={{ positionType: 'absolute', position: { left: (z - w) / 2, top: top ?? (z - h) / 2 }, width: w, height: h, borderRadius: t / 2 }}
      uiBackground={{ color: props.color }}
    />
  )
  return (
    <UiEntity uiTransform={{ width: z, height: z }}>
      {props.kind === 'plus' ? [bar(z, t, 'h'), bar(t, z, 'v')] : null}
      {props.kind === 'minus' || props.kind === 'fold' ? bar(z, t, 'h') : null}
      {props.kind === 'menu' ? [bar(z, t, 'a', z * 0.15), bar(z, t, 'b', (z - t) / 2), bar(z, t, 'c', z * 0.85 - t)] : null}
    </UiEntity>
  )
}

/** On phones the stats panel folds away: this opens it. */
let panelOpen = false
/** Dev/tests (the UI previewer): open the folded stats panel. */
export function devOpenPanel() {
  panelOpen = true
}
export function devClosePanel() {
  panelOpen = false
}

/** Your coins in a peach chip. (The green "+n" when you earn some pops up in the world: see effects.ts.) */
const CoinsBadge = (props: { b: (n: number) => number }) => {
  const b = props.b
  return (
    <UiEntity uiTransform={{ height: b(36), flexDirection: 'row', alignItems: 'center', padding: { left: b(10), right: b(12) }, margin: { right: b(6) }, borderRadius: b(18) }} uiBackground={{ color: hx(TONES.peach.soft) }}>
      <UiEntity uiTransform={{ width: b(20), height: b(20), margin: { right: b(6) } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/coin.png' } }} />
      <Txt textWrap="nowrap" value={String(coins())} fontSize={b(18)} color={hx(TONES.peach.ink)} textAlign="middle-left" />
    </UiEntity>
  )
}

/** How many pups at once, in a white chip: Filhotes − n +. */
const PupsControl = (props: { b: (n: number) => number }) => {
  const b = props.b
  const n = kennels()
  const canLess = n > 1
  const canMore = n < maxPups()
  const round = (kind: 'plus' | 'minus', on: boolean, key: string, go: () => void) => (
    <UiEntity
      key={key}
      uiTransform={{ width: b(28), height: b(28), borderRadius: b(14), justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: hx(on ? TONES.mint.soft : '#F5EFE8') }}
      onMouseDown={() => {
        markUiPress()
        if (on) go()
      }}
    >
      <Bars kind={kind} size={b(12)} color={hx(on ? K.ink : '#D8CBBE')} />
    </UiEntity>
  )
  return (
    <UiEntity uiTransform={{ height: b(36), flexDirection: 'row', alignItems: 'center', padding: { left: b(12), right: b(5) }, margin: { right: b(6) }, borderRadius: b(18) }} uiBackground={{ color: hx(K.white) }}>
      <Txt textWrap="nowrap" value={t('Pups', 'Filhotes')} fontSize={b(12)} color={MUTED} uiTransform={{ margin: { right: b(6) } }} />
      {round('minus', canLess, 'less', () => changeWantPups(-1))}
      <Txt textWrap="nowrap" value={String(n)} fontSize={b(18)} color={INK} uiTransform={{ width: b(26), height: b(24) }} />
      {round('plus', canMore, 'more', () => changeWantPups(1))}
    </UiEntity>
  )
}

/**
 * Why you can't have more pups yet: buy the next bed and bowls (a peach button, faded until you can
 * afford it), or how many stars the next pup needs. Nothing when there's nothing to say.
 */
const PupsHint = (props: { b: (n: number) => number }) => {
  const b = props.b
  const n = kennels()
  const canMore = n < maxPups()
  const price = placePrice()
  const needBed = n >= ownedPlaces() && ownedPlaces() < MAX_KENNELS
  const needStars = !needBed && n >= starLimit() && starLimit() < MAX_KENNELS
  const afford = coins() >= price
  if (needBed)
    return (
      <Slab
        tf={{ height: b(32), padding: { left: b(12), right: b(12) }, margin: { right: b(6) }, borderRadius: b(16), flexDirection: 'row', alignItems: 'center' }}
        face={afford ? TONES.peach.face : '#F3ECE4'}
        lip={afford ? TONES.peach.lip : '#E4D8CA'}
        lipH={b(3)}
        onMouseDown={() => {
          markUiPress()
          if (afford) buyPlace()
        }}
      >
        <Txt textWrap="nowrap" value={t('Buy bed + bowls', 'Comprar caminha + tigelas')} fontSize={b(12)} color={hx(afford ? K.ink : K.faint)} />
        <UiEntity uiTransform={{ width: b(15), height: b(15), margin: { left: b(6), right: b(3) } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/coin.png' } }} />
        <Txt textWrap="nowrap" value={String(price)} fontSize={b(12)} color={hx(afford ? K.ink : K.faint)} />
      </Slab>
    )
  const note = needStars ? t(`More pups at ${starLimit() + 1} stars`, `Mais filhotes com ${starLimit() + 1} estrelas`) : !canMore && n >= MAX_KENNELS ? t('A full house!', 'Casa cheia!') : ''
  if (!note) return null
  return (
    <UiEntity uiTransform={{ height: b(28), padding: { left: b(12), right: b(12) }, borderRadius: b(14), justifyContent: 'center' }} uiBackground={{ color: hx(K.white) }}>
      <Txt textWrap="nowrap" value={note} fontSize={b(12)} color={PINK} />
    </UiEntity>
  )
}

// ---------------------------------------------------------------- a pup's profile

/** Whose profile is open (a pup's slot), or -1. */
let profileOf = -1

/** The pup whose bio is showing: opened from its name tag, or by tapping the pup itself. */
function bioOf() {
  if (profileOf >= 0) return profileOf
  return hud.menu && !inMiniGame() ? focusedPupIndex() : -1
}

function closeProfile() {
  profileOf = -1
  closeBio()
}

/** Dev/previews: opens a pup's profile (-1 closes it). */
export function devOpenProfile(i: number) {
  profileOf = i
}

function openProfile(i: number) {
  profileOf = i
  hud.menu = false
}

/**
 * A pup's profile: tap its picture (on its card, or its name tag) to read about its life: how old
 * it is, where it came from, a little quirk, what it loves and could do without, and a fact about
 * its breed. Its needs are there too, to start one from here.
 */
const ProfilePanel = () => {
  const who = bioOf()
  if (who < 0) return null
  const p = pupProfile(who)
  if (!p) {
    closeProfile()
    return null
  }
  // what you can do with it from here: a cuddle and a sit (and a game of ball up in the park),
  // or, once it's ready, meet the families
  const park = isInPark()
  const acts: { id: 'Pet' | 'Sit' | 'Play' | 'Home' | 'Rehome'; label: string; tone: ToneName }[] = p.ready
    ? [{ id: 'Home', label: t('Meet the families', 'Conhecer as famílias'), tone: 'pink' }]
    : [
        { id: 'Pet', label: t('Cuddle', 'Carinho'), tone: 'pink' },
        { id: 'Sit', label: t('Sit', 'Senta'), tone: 'mint' },
        ...(park ? [{ id: 'Play' as const, label: t('Ball', 'Bolinha'), tone: 'peach' as const }] : []),
        // your own pup: find it the perfect home
        ...(p.pet && !park ? [{ id: 'Rehome' as const, label: t('Find a home', 'Achar um lar'), tone: 'lilac' as const }] : [])
      ]
  const s = pupStory(p.id, p.name, p.traitIds)
  // a cream card: the pup on the left (portrait, hearts, needs, buttons), its story on the right
  const W = Math.min(L.aw - 24, f(L.m ? 1000 : 1260))
  const pad = f(L.m ? 22 : 34)
  const leftW = f(L.m ? 220 : 300)
  const pic = f(L.m ? 150 : 236)
  const gap = f(L.m ? 22 : 34)
  const rightW = W - 2 * pad - leftW - gap
  const boxPad = f(L.m ? 16 : 26)
  const innerW = rightW - 2 * boxPad
  const colGap = f(L.m ? 18 : 30)
  const colW = Math.floor((innerW - colGap) / 2)
  const fs = f(L.m ? 15 : 20)
  const block = (key: string, head: string, text: string, w: number) => (
    <UiEntity key={key} uiTransform={{ width: w, flexDirection: 'column', margin: { bottom: f(L.m ? 10 : 18) } }}>
      <Txt textWrap="nowrap" value={head} fontSize={f(L.m ? 16 : 22)} color={PINK} textAlign="middle-left" uiTransform={{ height: f(L.m ? 22 : 30) }} />
      <Txt value={text} fontSize={fs} color={INK} textWrap="wrap" textAlign="top-left" uiTransform={{ width: w, height: paraH(text, fs, w) }} />
    </UiEntity>
  )
  const list = (items: string[]) => (items.length ? items.join(' · ') : t('Nothing yet!', 'Nada ainda!'))
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}>
      <Shade />
      <Panel tf={{ width: W, borderRadius: f(L.m ? 32 : 48), padding: pad, flexDirection: 'row' }}>
        {/* the pup: portrait, hearts, what they need now, and what you can do */}
        <UiEntity uiTransform={{ width: leftW, flexDirection: 'column', alignItems: 'center' }}>
          <UiEntity uiTransform={{ width: pic, height: pic, borderRadius: pic / 2, justifyContent: 'center', alignItems: 'center' }} uiBackground={{ color: hx(TONES.mint.soft) }}>
            <UiEntity uiTransform={{ width: pic * 0.92, height: pic * 0.92 }} uiBackground={{ textureMode: 'stretch', texture: { src: `assets/faces/${p.id}.png` } }} />
          </UiEntity>
          <UiEntity uiTransform={{ flexDirection: 'row', margin: { top: f(12) } }}>
            {Array.from({ length: MAX_HAPPY }, (_, k) => (
              <Heart key={'h' + k} full={k < p.happy} k={L.m ? 0.6 : 0.75} />
            ))}
          </UiEntity>
          {p.needs.length ? <Txt textWrap="nowrap" value={t('NEEDS NOW', 'PRECISA AGORA')} fontSize={f(L.m ? 12 : 16)} color={PINK} uiTransform={{ height: f(22), margin: { top: f(10) } }} /> : null}
          <UiEntity uiTransform={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', width: leftW }}>
            {p.needs.map((n, k) => (
              <UiEntity
                key={'n' + k}
                uiTransform={{ width: f(L.m ? 42 : 50), height: f(L.m ? 42 : 50), margin: f(4) }}
                uiBackground={{ textureMode: 'stretch', texture: { src: `assets/ui/needs/${n}.png` } }}
                onMouseDown={() => {
                  markUiPress()
                  closeProfile()
                  startNeed(p.i, n)
                }}
              />
            ))}
          </UiEntity>
          {p.ready ? <Txt textWrap="nowrap" value={t('Ready for a home!', 'Pronto para um lar!')} fontSize={f(L.m ? 15 : 20)} color={PINK} uiTransform={{ height: f(26), margin: { top: f(10) } }} /> : null}
          {/* Cuddle, Sit (Ball in the park), or Meet the families */}
          <UiEntity uiTransform={{ width: leftW, flexDirection: 'column', margin: { top: f(10) } }}>
            {acts.map((a) => (
              <Btn
                key={'a' + a.id}
                label={a.label}
                tone={a.tone}
                h={f(L.m ? 50 : 66)}
                w={leftW}
                fs={f(L.m ? 18 : 26)}
                margin={{ top: f(6), bottom: f(6) }}
                onPress={() => {
                  closeProfile()
                  bioAction(p.i, a.id)
                }}
              />
            ))}
          </UiEntity>
        </UiEntity>
        {/* who they are */}
        <UiEntity uiTransform={{ width: rightW, flexDirection: 'column', margin: { left: gap } }}>
          <UiEntity uiTransform={{ width: rightW, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <UiEntity uiTransform={{ flexDirection: 'column' }}>
              <Txt textWrap="nowrap" value={p.name} fontSize={f(L.m ? 36 : 56)} color={INK} textAlign="middle-left" uiTransform={{ height: f(L.m ? 42 : 62) }} />
              <Txt textWrap="nowrap" value={`${p.breed} · ${s.age}${p.pet ? t(' · your pup', ' · seu filhote') : ''}`} fontSize={f(L.m ? 16 : 21)} color={PINK} textAlign="middle-left" uiTransform={{ height: f(L.m ? 22 : 28) }} />
            </UiEntity>
            <CloseX onPress={closeProfile} />
          </UiEntity>
          <UiEntity uiTransform={{ flexDirection: 'row', margin: { top: f(10), bottom: f(14) } }}>
            {p.traitLabels.map((x, k) => (
              <Chip key={'t' + k} label={x} tone="peach" h={f(L.m ? 28 : 34)} fs={f(L.m ? 14 : 18)} />
            ))}
          </UiEntity>
          {/* the story, in a white box: where they came from across the top, then two columns */}
          <UiEntity uiTransform={{ width: rightW, flexDirection: 'column', padding: { left: boxPad, right: boxPad, top: boxPad, bottom: f(4) }, borderRadius: f(L.m ? 20 : 32) }} uiBackground={{ color: hx(K.white) }}>
            {block('o', t('Their story', 'A história'), s.origin, innerW)}
            <UiEntity uiTransform={{ width: innerW, flexDirection: 'row', justifyContent: 'space-between' }}>
              {block('q', t('Quirk', 'Mania'), s.quirk, colW)}
              {block('l', t('Loves', 'Adora'), list(s.loves), colW)}
            </UiEntity>
            <UiEntity uiTransform={{ width: innerW, flexDirection: 'row', justifyContent: 'space-between' }}>
              {block('n', t('Not so keen on', 'Não curte muito'), list(s.notKeen), colW)}
              {s.fact ? block('f', t('Did you know?', 'Você sabia?'), s.fact, colW) : <UiEntity uiTransform={{ width: colW }} />}
            </UiEntity>
          </UiEntity>
        </UiEntity>
      </Panel>
    </UiEntity>
  )
}

// ---------------------------------------------------------------- the park button

/** A pup's face to tap (on the park button), in a white ring: off you go. */
const MiniFace = (props: { key: string; id: string; size: number; onTap: () => void }) => (
  <UiEntity
    key={props.key}
    uiTransform={{ width: props.size, height: props.size, margin: { left: 3 }, borderRadius: props.size / 2, justifyContent: 'center', alignItems: 'center' }}
    uiBackground={{ color: hx(K.white) }}
    onMouseDown={() => {
      markUiPress()
      props.onTap()
    }}
  >
    <UiEntity uiTransform={{ width: props.size * 0.86, height: props.size * 0.86 }} uiBackground={{ textureMode: 'stretch', texture: { src: `assets/faces/${props.id}.png` } }} />
  </UiEntity>
)

/** The tutorial's bobbing arrow, over a box w wide and h high (put it inside the box). */
const TapPointer = (props: { w: number; h: number }) => {
  const pw = f(L.m ? 64 : 56)
  const bob = Math.abs(Math.sin(Date.now() / 250)) * f(14)
  return <UiEntity uiTransform={{ positionType: 'absolute', position: { left: props.w / 2 - pw / 2, bottom: props.h + f(4) + bob }, width: pw, height: Math.round((pw * 160) / 128) }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/tap_pointer.png' } }} />
}

/**
 * Go to Park, bottom left, a mint button (with the faces of pups who'd love a walk), which turns
 * into Go home up in the park. In the tutorial, when it's time, it's big in the middle of the screen.
 */
const ParkButton = () => {
  const info = mapInfo()
  const park = info.here < 0
  const big = inTutorial() && hud.tutPoint === 'park'
  const bh = big ? f(L.m ? 96 : 110) : f(L.m ? 58 : 84)
  const faces = !park ? info.walks.slice(0, 3) : []
  const label = park ? t('Go home', 'Voltar') : t('Go to Park', 'Ir ao Parque')
  const fs = big ? f(L.m ? 34 : 40) : f(L.m ? 22 : 30)
  const face = Math.round(bh * 0.66)
  const bw = Math.round(label.length * fs * 0.55 + bh * 0.9 + faces.length * (face + 3))
  // phones: when the pup card along the bottom would run into it, it sits just above the card
  const lift = L.m && hud.selected && bw + pupCardW() + f(14) * 3 > L.aw ? f(L.m ? 56 : 78) + f(16) + f(6) + f(10) : 0
  const where = big
    ? { position: { left: '50%' as const, top: '50%' as const }, margin: { left: -bw / 2, top: -bh / 2 } }
    : { position: { left: f(L.m ? 14 : 30), bottom: f(L.m ? 12 : 32) + lift } }
  const lipH = Math.round(bh * 0.09)
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', ...where, width: bw, height: bh }}>
      <Slab
        tf={{ width: bw, height: bh, borderRadius: bh / 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: { left: bh * 0.3, right: faces.length ? bh * 0.14 : bh * 0.3 } }}
        face={TONES.mint.face}
        lip={TONES.mint.lip}
        lipH={lipH}
        onMouseDown={() => {
          markUiPress()
          if (park) goHome()
          else goToPark()
        }}
      >
        <Txt textWrap="nowrap" value={label} fontSize={fs} color={INK} uiTransform={{ margin: { right: faces.length ? bh * 0.12 : 0 } }} />
        {faces.map((x, n) => (
          <MiniFace key={'w' + n} id={x.id} size={face} onTap={() => goToPark()} />
        ))}
      </Slab>
      {hud.tutPoint === 'park' ? <TapPointer w={bw} h={bh} /> : null}
    </UiEntity>
  )
}

// ---------------------------------------------------------------- play-dates with people in the park

/** A small cream card with a title, a few words and two buttons (play-date asks). */
const AskCard = (props: { title: string; text: string; yes: string; no: string; onAnswer: (yes: boolean) => void; face?: string; pos: UiTransformProps['position'] }) => {
  const W = f(L.m ? 420 : 500)
  const pad = f(L.m ? 18 : 26)
  const tw = W - 2 * pad - (props.face ? f(72) : 0)
  const fs = f(L.m ? 15 : 19)
  return (
    <Panel tf={{ positionType: 'absolute', position: props.pos, margin: (props.pos as any)?.left === '50%' ? { left: -W / 2 } : undefined, width: W, borderRadius: f(L.m ? 28 : 42), padding: pad, flexDirection: 'column' }}>
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
        {props.face ? <UiEntity uiTransform={{ width: f(60), height: f(60), margin: { right: f(12) } }} uiBackground={{ textureMode: 'stretch', texture: { src: props.face } }} /> : null}
        <UiEntity uiTransform={{ width: tw, flexDirection: 'column' }}>
          <Txt textWrap="nowrap" value={props.title} fontSize={f(L.m ? 21 : 30)} color={INK} textAlign="middle-left" uiTransform={{ height: f(L.m ? 28 : 38) }} />
          <Txt value={props.text} fontSize={fs} color={MUTED} textWrap="wrap" textAlign="top-left" uiTransform={{ width: tw, height: paraH(props.text, fs, tw), margin: { top: f(4) } }} />
        </UiEntity>
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'row', justifyContent: 'space-between', margin: { top: f(12) } }}>
        <Btn label={props.yes} tone="pink" h={f(L.m ? 50 : 66)} w={(W - 2 * pad - f(12)) / 2} fs={f(L.m ? 18 : 25)} onPress={() => props.onAnswer(true)} />
        <Btn label={props.no} tone="white" h={f(L.m ? 50 : 66)} w={(W - 2 * pad - f(12)) / 2} fs={f(L.m ? 18 : 25)} onPress={() => props.onAnswer(false)} />
      </UiEntity>
    </Panel>
  )
}

/** Someone you tapped in the park: would they like a play-date? (bottom right, as on the Park board) */
const MeetAsk = () => {
  const a = meetHud.ask
  if (!a || meetHud.intro) return null
  return (
    <AskCard
      title={t(`A play-date with ${a.dog}?`, `Um encontro com ${a.dog}?`)}
      text={t(`${a.name} would love ${a.dog} to meet your pup. Take turns with the ball!`, `${a.name} adoraria que ${a.dog} conhecesse seu filhote. Revezem a bolinha!`)}
      yes={t('Play-date!', 'Vamos!')}
      no={t('Not now', 'Agora não')}
      face={`assets/faces/${a.breed}.png`}
      pos={L.m ? { right: f(14), top: f(14) } : { right: f(36), bottom: f(160) }}
      onAnswer={answerMeet}
    />
  )
}

/**
 * The play-date's game of fetch (you see it through your own eyes): your pup's face on the left and
 * theirs on the right (whose turn it is bounces, in a pink ring), hearts in the middle for taking
 * turns, and a few grumps under them. Tap the grass to throw: left for yours, right for theirs.
 */
const IntroPanel = () => {
  const it = meetHud.intro
  if (!it) return null
  const W = Math.min(L.aw - 24, f(L.m ? 820 : 960))
  const face = f(L.m ? 84 : 120)
  const sideW = f(L.m ? 140 : 170)
  const bob = Math.abs(Math.sin(Date.now() / 220)) * f(8)
  // (a plain function, not a component: a component made inside here would be a new kind each
  // frame, so the face and name would be thrown away and rebuilt every frame and never load)
  const side = (props: { key: string; breed: string; name: string; on: boolean; mine: boolean }) => (
    <UiEntity key={props.key} uiTransform={{ width: sideW, flexDirection: 'column', alignItems: 'center' }}>
      <UiEntity
        uiTransform={{ width: face, height: face, margin: { bottom: props.on ? bob : 0 }, borderRadius: face / 2, borderWidth: f(6), borderColor: hx(props.on ? TONES.pink.face : K.white), justifyContent: 'center', alignItems: 'center' }}
        uiBackground={{ color: hx(props.mine ? TONES.pink.soft : TONES.mint.soft) }}
      >
        <UiEntity uiTransform={{ width: face * 0.8, height: face * 0.8 }} uiBackground={{ textureMode: 'stretch', texture: { src: `assets/faces/${props.breed}.png` } }} />
      </UiEntity>
      <Txt textWrap="nowrap" value={props.name} fontSize={f(L.m ? 17 : 25)} color={INK} uiTransform={{ height: f(L.m ? 24 : 32), margin: { top: f(6) } }} />
    </UiEntity>
  )
  const over = it.phase !== 'play'
  const firstHint = L.m ? t('Pick a side to throw', 'Escolha um lado para lançar') : t('Tap the grass to throw', 'Toque na grama para lançar')
  const hint = it.phase === 'friends' ? t('Best friends!', 'Melhores amigos!') : it.phase === 'fight' ? t('They squabbled!', 'Eles brigaram!') : it.note || (it.firstThrow ? firstHint : t('Take turns!', 'Revezem!'))
  const grumps = it.maxGrumps > 9 ? 0 : it.maxGrumps
  return (
    <Panel tf={{ positionType: 'absolute', position: { left: '50%', top: f(L.m ? 12 : 27) }, margin: { left: -W / 2 }, width: W, borderRadius: f(L.m ? 30 : 48), padding: { left: f(24), right: f(24), top: f(20), bottom: f(20) }, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {side({ key: 'm', breed: it.mine.breed, name: it.mine.name, on: !over && it.ready && it.turn !== 1, mine: true })}
      <UiEntity uiTransform={{ width: W - 2 * sideW - f(60), flexDirection: 'column', alignItems: 'center' }}>
        {/* hearts for taking turns */}
        <UiEntity uiTransform={{ flexDirection: 'row' }}>
          {Array.from({ length: it.goal }, (_, k) => (
            <Heart key={'h' + k} full={k < it.fun} k={L.m ? 0.9 : 0.95} />
          ))}
        </UiEntity>
        {/* grumps (none in the tutorial's quick game, where they can't squabble) */}
        {grumps ? (
          <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { top: f(6) } }}>
            <Txt textWrap="nowrap" value={t('Grumps', 'Briguinhas')} fontSize={f(L.m ? 13 : 18)} color={MUTED} uiTransform={{ margin: { right: f(6) } }} />
            {Array.from({ length: grumps }, (_, k) => (
              <UiEntity key={'g' + k} uiTransform={{ width: f(16), height: f(16), margin: { left: f(3), right: f(3) }, borderRadius: f(8) }} uiBackground={{ color: hx(k < it.grumps ? TONES.peach.lip : K.creamLip) }} />
            ))}
          </UiEntity>
        ) : null}
        <Txt textWrap="nowrap" value={hint} fontSize={f(L.m ? 20 : 30)} color={PINK} uiTransform={{ height: f(L.m ? 28 : 40), margin: { top: f(6) } }} />
        {/* stop, or OK once it's over */}
        <Btn
          label={over ? (it.phase === 'friends' ? t('Yay!', 'Oba!') : t('OK', 'OK')) : t('Stop', 'Parar')}
          tone={over ? 'pink' : 'white'}
          h={f(L.m ? 44 : 57)}
          fs={f(L.m ? 17 : 23)}
          margin={{ top: f(8) }}
          onPress={() => introAction('stop')}
        />
      </UiEntity>
      {side({ key: 't', breed: it.theirs.breed, name: it.theirs.name, on: !over && it.ready && it.turn !== 0, mine: false })}
    </Panel>
  )
}

/**
 * Phones: two big buttons along the bottom to throw the ball off to the left (towards your pup) or
 * the right (towards theirs), since tapping the grass through your own eyes is hit and miss there.
 * They grey out while the ball's away.
 */
const ThrowButtons = () => {
  const it = meetHud.intro
  if (!it || !L.m || it.phase !== 'play') return null
  const h = f(64)
  const w = Math.min(f(300), (L.aw - f(80)) / 2)
  const btn = (key: string, side: -1 | 1, label: string) => (
    <Btn key={key} label={label} tone={side < 0 ? 'pink' : 'mint'} h={h} w={w} fs={f(21)} off={!it.ready} onPress={() => throwSide(side)} />
  )
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, bottom: f(18) }, width: '100%', flexDirection: 'row', justifyContent: 'space-between', padding: { left: f(24), right: f(24) } }}>
      {btn('l', -1, t('Throw left', 'Lançar à esquerda'))}
      {btn('r', 1, t('Throw right', 'Lançar à direita'))}
    </UiEntity>
  )
}

/** The tutorial's tip: a white pill under the top bar, an icon in a pink circle and a few words. */
const TipBanner = () => {
  if (!hud.tip) return null
  const fs = f(L.m ? 20 : 30)
  const ic = f(L.m ? 44 : 60)
  const w = Math.min(L.m ? L.aw - f(80) - 580 : L.aw - f(80), ic + f(28) + Math.round(hud.tip.length * fs * 0.54) + f(36))
  // desktop: just under the top bar; phones: top right, beside the menu pill (the pup's card has
  // the bottom)
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: L.m ? { top: 10, right: f(80) } : { top: f(150), left: 0 }, width: L.m ? w : '100%', flexDirection: 'row', justifyContent: 'center' }}>
      <Slab tf={{ width: w, height: ic + f(14), flexDirection: 'row', alignItems: 'center', padding: { left: f(7), right: f(20) }, borderRadius: (ic + f(14)) / 2 }} face={K.white} lip={K.creamLip} lipH={f(5)}>
        <UiEntity uiTransform={{ width: ic, height: ic, borderRadius: ic / 2, margin: { right: f(14) }, justifyContent: 'center', alignItems: 'center' }} uiBackground={{ color: hx(TONES.pink.soft) }}>
          <UiEntity uiTransform={{ width: ic * 0.8, height: ic * 0.8 }} uiBackground={{ textureMode: 'stretch', texture: { src: hud.tipIcon } }} />
        </UiEntity>
        <Txt value={hud.tip} fontSize={fs} color={INK} textWrap="nowrap" textAlign="middle-left" uiTransform={{ height: ic }} />
      </Slab>
    </UiEntity>
  )
}

/**
 * The room the desktop top bar allows for its contents at the design's size (1.5x its 1280px board).
 * Only used to scale it down on narrow screens: the bar itself is as wide as what's in it.
 */
const TOPBAR_W = 1960

/**
 * Desktop: the top bar, as on the HUD board. The Aumigos wordmark, where you are and the star
 * rating, the three totals, the pups stepper and your coins; then the Doggidex, Top do dia, music
 * and the language flags. No width is set, so it hugs its contents: add or remove something and
 * the bar grows or shrinks to match, staying centred.
 */
const TopBar = () => {
  const k = Math.min(1.5, (1.5 * (L.aw - 32)) / TOPBAR_W)
  const b = (n: number) => Math.round(n * k)
  const divider = (key: string) => <UiEntity key={key} uiTransform={{ width: 2, height: b(36), margin: { left: b(4), right: b(10) } }} uiBackground={{ color: hx(K.creamLip) }} />
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: b(14), left: 0 }, width: '100%', flexDirection: 'row', justifyContent: 'center' }}>
      <Panel tf={{ height: b(68) + f(8), borderRadius: b(34), flexDirection: 'row', alignItems: 'center', padding: { left: b(14), right: b(10) } }}>
        <UiEntity uiTransform={{ width: b(110), height: b(34), margin: { right: b(10) } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/aumigos_wordmark.png' } }} />
        {divider('d1')}
        {/* where you are, and how the centre is doing */}
        <UiEntity uiTransform={{ flexDirection: 'column', margin: { right: b(12) } }}>
          <Txt textWrap="nowrap" value={hud.room} fontSize={b(18)} color={INK} textAlign="middle-left" uiTransform={{ height: b(22) }} />
          <Stars rating={profile.rating} size={b(14)} left />
        </UiEntity>
        <StatChip key="arrived" label={t('Arrived', 'Chegaram')} value={hud.arrived} b={b} />
        <StatChip key="adopted" label={t('Adopted', 'Adotados')} value={hud.adopted} hot b={b} />
        <StatChip key="returned" label={t('Came back', 'Voltaram')} value={hud.returned} b={b} />
        {/* (why you can't have more pups yet hangs just under the bar, below the stepper) */}
        <UiEntity uiTransform={{ flexDirection: 'column' }}>
          <PupsControl b={b} />
          <UiEntity uiTransform={{ positionType: 'absolute', position: { top: b(60), left: 0 } }}>
            <PupsHint b={b} />
          </UiEntity>
        </UiEntity>
        <CoinsBadge b={b} />
        <Btn
          label={`Doggidex ${stampedCount()}/${PUPS.length}`}
          tone="pink"
          h={b(40)}
          fs={b(16)}
          margin={{ right: b(8) }}
          onPress={() => {
            hud.dex = !hud.dex
            hud.board = false
          }}
        />
        <Btn label={t("Today's top", 'Top do dia')} tone="peach" h={b(40)} fs={b(16)} margin={{ right: b(8) }} onPress={toggleBoard} />
        <MusicBtn b={b} />
        <LangToggle b={b} />
      </Panel>
    </UiEntity>
  )
}

const Counters = () => {
  if (hud.dex || hud.board || hud.match) return null
  if (!L.m) return <TopBar />
  // phones: a little pill in the top corner (room and stars); tap it for the full panel. It steps
  // aside while a mini game, the Doggidex or the home cards have the screen.
  if (hud.mini || hud.dex || hud.board || hud.match) return null
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 12, top: 10 }, flexDirection: 'column', alignItems: 'flex-start' }}>
      <Slab
        tf={{ flexDirection: 'row', alignItems: 'center', height: f(50), padding: { left: f(16), right: f(6) }, borderRadius: f(25) }}
        face={K.cream}
        lip={K.creamLip}
        lipH={f(5)}
        onMouseDown={() => {
          markUiPress()
          panelOpen = !panelOpen
          // (the pup's menu folds away, so the two don't sit on top of each other)
          if (panelOpen) hud.menu = false
        }}
      >
        <Txt textWrap="nowrap" value={hud.room} fontSize={f(18)} color={INK} uiTransform={{ margin: { right: f(8) } }} />
        <Stars rating={profile.rating} size={f(18)} />
        <UiEntity
          uiTransform={{ width: f(36), height: f(36), borderRadius: f(18), margin: { left: f(10) }, justifyContent: 'center', alignItems: 'center' }}
          uiBackground={{ color: hx(panelOpen ? TONES.pink.face : K.white) }}
        >
          <Bars kind={panelOpen ? 'fold' : 'menu'} size={f(16)} color={INK} />
        </UiEntity>
      </Slab>
      {panelOpen ? (
        <Panel tf={{ margin: { top: 8 }, padding: { top: f(12), bottom: f(12), left: f(16), right: f(16) }, borderRadius: f(28), flexDirection: 'column' }}>
          <PanelBody />
        </Panel>
      ) : null}
    </UiEntity>
  )
}

/** The zoom wheel on the right-hand edge: tap a notch to jump there, tap + or −, or press and slide. */
const ZoomWheel = () => {
  const z = getZoom()
  if (z.locked || hud.match || hud.dex || hud.board) return null
  const notchH = f(L.m ? 30 : 26)
  const bs = f(L.m ? 44 : 60)
  const btn = (kind: 'plus' | 'minus', to: number, key: string) => (
    <UiEntity
      key={key}
      uiTransform={{ width: bs, height: bs, borderRadius: bs / 2, justifyContent: 'center', alignItems: 'center', margin: { top: 4, bottom: 4 } }}
      uiBackground={{ color: hx(TONES.pink.face) }}
      onMouseDown={() => {
        grabZoomWheel()
        setZoom(to)
      }}
    >
      <Bars kind={kind} size={f(L.m ? 18 : 22)} color={INK} />
    </UiEntity>
  )
  const H = z.levels * notchH + bs * 2 + 28 + f(8)
  return (
    <Slab
      tf={{ positionType: 'absolute', position: { right: f(L.m ? 14 : 33), top: '50%' }, margin: { top: -H / 2 }, width: bs + f(18), flexDirection: 'column', alignItems: 'center', padding: { top: 6, bottom: 6 }, borderRadius: (bs + f(18)) / 2 }}
      face={K.cream}
      lip={K.creamLip}
      lipH={f(L.m ? 6 : 8)}
    >
      {btn('plus', z.level - 1, 'zin')}
      {/* the track: a notch per zoom step (closest at the top), and a pink thumb that glides along it */}
      <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center' }}>
        {Array.from({ length: z.levels }, (_, i) => (
          <UiEntity
            key={'zn' + i}
            uiTransform={{ width: bs, height: notchH, justifyContent: 'center', alignItems: 'center' }}
            uiBackground={{ color: Color4.create(1, 1, 1, 0.01) }}
            onMouseDown={() => {
              grabZoomWheel()
              setZoom(i)
            }}
          >
            <UiEntity uiTransform={{ width: f(9), height: f(9), borderRadius: f(4.5) }} uiBackground={{ color: hx(K.creamLip) }} />
          </UiEntity>
        ))}
        <UiEntity
          uiTransform={{ positionType: 'absolute', position: { top: z.value * notchH + (notchH - f(21)) / 2, left: (bs - f(21)) / 2 }, width: f(21), height: f(21), borderRadius: f(10.5) }}
          uiBackground={{ color: hx(TONES.pink.face) }}
        />
      </UiEntity>
      {btn('minus', z.level + 1, 'zout')}
    </Slab>
  )
}

/** Wide enough for the row of buttons (the kitchen has five). */
function panelW(m: { buttons?: string[] }) {
  const n = m.buttons?.length ?? 0
  return Math.min(L.aw - 24, Math.max(f(L.m ? 560 : 1080), n > 3 ? n * f(L.m ? 124 : 180) + 60 : 0))
}

/** "Favourite" and the foods still to go in the pot, as peach chips (green with a tick once in). */
const RecipeLine = (props: { items: { name: string; done: boolean }[]; w: number }) => (
  <UiEntity
    uiTransform={{ width: props.w, height: f(L.m ? 46 : 64), flexDirection: 'row', alignItems: 'center', padding: { left: f(18), right: f(18) }, margin: { top: f(10) }, borderRadius: f(L.m ? 18 : 27) }}
    uiBackground={{ color: hx(K.white) }}
  >
    <Txt textWrap="nowrap" value={t('FAVOURITE', 'FAVORITO')} fontSize={f(L.m ? 13 : 19)} color={MUTED} uiTransform={{ margin: { right: f(12) } }} />
    {props.items.map((it, i) => (
      <Chip key={'f' + i} label={it.name} tone={it.done ? 'mint' : 'peach'} done={it.done} h={f(L.m ? 30 : 40)} fs={f(L.m ? 15 : 20)} />
    ))}
  </UiEntity>
)

/**
 * The mini games (bath, lessons, cooking): a cream card at the top with the title and progress
 * dots, the recipe, and what to tap; what to do sits in a lilac pill along the bottom.
 */
const MiniPanel = () => {
  const m = hud.mini
  if (!m || hud.dex || hud.board) return null
  const many = (m.buttons?.length ?? 0) > 3
  const W = panelW(m)
  const pad = f(L.m ? 18 : 30)
  const bw = many ? f(L.m ? 118 : 168) : f(L.m ? 150 : 200)
  const bh = f(L.m ? 52 : 75)
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%' }}>
      <Panel tf={{ positionType: 'absolute', position: { left: '50%', top: f(L.m ? 12 : 27) }, margin: { left: -W / 2 }, width: W, borderRadius: f(L.m ? 30 : 48), padding: { left: pad, right: pad, top: f(L.m ? 12 : 24), bottom: f(L.m ? 14 : 28) }, flexDirection: 'column', alignItems: 'center' }}>
        <UiEntity uiTransform={{ width: W - 2 * pad, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt textWrap="nowrap" value={m.title} fontSize={f(L.m ? 28 : 42)} color={INK} textAlign="middle-left" uiTransform={{ height: f(L.m ? 36 : 52) }} />
          {m.total ? (
            <UiEntity uiTransform={{ flexDirection: 'row' }}>
              {Array.from({ length: m.total }, (_, i) => (
                <UiEntity key={'d' + i} uiTransform={{ width: f(L.m ? 18 : 21), height: f(L.m ? 18 : 21), borderRadius: f(L.m ? 9 : 10.5), margin: { left: f(4), right: f(4) } }} uiBackground={{ color: hx(i < m.done ? TONES.pink.face : '#F7D3DE') }} />
              ))}
            </UiEntity>
          ) : null}
        </UiEntity>
        {m.recipe ? <RecipeLine items={m.recipe} w={W - 2 * pad} /> : null}
        {m.buttons ? (
          <UiEntity uiTransform={{ flexDirection: 'row', margin: { top: f(12) } }}>
            {m.buttons.map((b, bi) => {
              const label = MINI_PT[b] ? t(b, MINI_PT[b]) : b
              return (
                <Btn
                  key={'b' + b}
                  label={label}
                  tone={b === 'Treat' ? 'peach' : 'pink'}
                  h={bh}
                  w={bw}
                  fs={label.length > 8 ? f(L.m ? 16 : 23) : f(L.m ? 19 : 27)}
                  margin={{ left: f(6), right: f(6) }}
                  onPress={() => miniButton(b)}
                >
                  {bi === 0 && hud.tutPoint === 'mini' ? <TapPointer w={bw} h={bh} /> : null}
                </Btn>
              )
            })}
          </UiEntity>
        ) : null}
      </Panel>
      {m.hint ? (
        <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, bottom: f(L.m ? 14 : 39) }, width: '100%', flexDirection: 'row', justifyContent: 'center' }}>
          <UiEntity uiTransform={{ height: f(L.m ? 46 : 66), padding: { left: f(30), right: f(30) }, borderRadius: f(L.m ? 23 : 33), justifyContent: 'center', alignItems: 'center' }} uiBackground={{ color: hx(TONES.lilac.face) }}>
            <Txt textWrap="nowrap" value={m.hint} fontSize={f(L.m ? 19 : 23)} color={INK} />
          </UiEntity>
        </UiEntity>
      ) : null}
    </UiEntity>
  )
}

/** The Doggidex: a book of every breed. Stamped breeds show in colour with a count. */
/** The book's layout: cards per row and per page, and how big they are (c). */
function dexLayout() {
  // six across on a wide screen, five or four on a squarer one; as big as fits, up to 1.15x on phones
  const rows = L.m ? 2 : 3
  const wantC = L.m ? 1.15 : 1
  const fitH = (L.ah - f(56) - f(44) - 150) / (rows * 196)
  let cols = 6
  while (cols > 4 && (L.aw - 120) / (cols * 166) < Math.min(wantC, fitH) * 0.92) cols--
  const fitW = (L.aw - 120) / (cols * 166)
  const c = Math.max(0.55, Math.min(wantC, fitW, fitH))
  return { cols, rows, per: cols * rows, c }
}
/** The joke "scientific" names Brazilians give their mixed-breed dogs, shown under the breed once found. */
const JOKE_NAMES: Record<string, string> = { caramelo: 'Caninus caramelus' }

const DexCard = (props: { key: string; n: number; id: string; name: string; c: number }) => {
  const count = book[props.id] ?? 0
  const got = count > 0
  const joke = got ? JOKE_NAMES[props.id] : undefined
  const c = props.c
  const r = (n: number) => Math.round(n * c)
  return (
    <UiEntity
      key={props.key}
      uiTransform={{ width: r(154), height: r(184), margin: 5, flexDirection: 'column', alignItems: 'center', borderRadius: r(20), borderWidth: got ? 0 : 2, borderColor: hx(K.creamLip) }}
      uiBackground={{ color: hx(got ? K.white : '#FBF3E8') }}
    >
      <Txt textWrap="nowrap" value={`Nº ${String(props.n).padStart(2, '0')}`} fontSize={r(L.m ? 14 : 13)} color={MUTED} uiTransform={{ height: r(18), alignSelf: 'flex-start', margin: { left: r(10), top: r(6) } }} />
      <UiEntity
        uiTransform={{ width: r(joke ? 96 : 112), height: r(joke ? 96 : 112) }}
        uiBackground={{ textureMode: 'stretch', texture: { src: `assets/dex/${props.id}${got ? '' : '_shadow'}.png` } }}
      />
      <Txt value={got ? props.name : '???'} fontSize={r(L.m ? 15 : 15)} color={got ? INK : hx(K.faint)} textWrap="wrap" face="display" uiTransform={{ width: r(140), height: r(36) }} />
      {joke ? <Txt textWrap="nowrap" value={joke} fontSize={r(12)} color={MUTED} uiTransform={{ height: r(16) }} /> : null}
      {got ? (
        <UiEntity
          uiTransform={{ positionType: 'absolute', position: { right: r(6), top: r(6) }, width: r(38), height: r(38), borderRadius: r(19), justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: Color4.White() }}
          uiBackground={{ color: hx(TONES.pink.face) }}
        >
          <Txt textWrap="nowrap" value={`x${count}`} fontSize={r(L.m ? 16 : 14)} color={INK} />
        </UiEntity>
      ) : null}
    </UiEntity>
  )
}

// ---------------------------------------------------------------- admin tools (admin.ts)

let adminOpen = false
/** Admin: the whole interface tucked away (for screenshots and filming), bar a faint Show UI tab. */
let uiHidden = false
/** The server reset needs a second tap within a few seconds. */
let resetArmedAt = -1

/** Dev/previews: opens the admin panel. */
export function devOpenAdmin() {
  adminOpen = true
}

/** A small Admin button in the bottom right corner, for admins only. */
const AdminButton = () => {
  if (!amIAdmin() || adminOpen) return null
  return (
    <UiEntity
      uiTransform={{ positionType: 'absolute', position: { bottom: f(L.m ? 12 : 16), right: f(L.m ? 12 : 16) }, height: f(36), padding: { left: f(14), right: f(14) }, borderRadius: f(18), justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: Color4.fromHexString('#6B5A7A') }}
      uiBackground={{ color: Color4.fromHexString('#3F3550E6') }}
      onMouseDown={() => {
        markUiPress()
        adminOpen = true
        adminNote.text = ''
      }}
    >
      <Txt textWrap="nowrap" value="Admin" fontSize={f(16)} color={Color4.White()} />
    </UiEntity>
  )
}

/** The admin panel: start again (you, or everyone), the leaderboard, and test coins and stars. */
const AdminPanel = () => {
  if (!adminOpen || !amIAdmin()) return null
  const W = f(L.m ? 520 : 440)
  const now = Date.now()
  const armed = resetArmedAt > 0 && now - resetArmedAt < 4000
  const btn = (key: string, label: string, bg: string, go: () => void, ink = Color4.White()) => (
    <UiEntity
      key={key}
      uiTransform={{ width: '100%', height: f(L.m ? 34 : 44), margin: { top: f(L.m ? 4 : 6) }, borderRadius: f(L.m ? 17 : 22), justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.fromHexString(bg) }}
      onMouseDown={() => {
        markUiPress()
        go()
      }}
    >
      <Txt textWrap="nowrap" value={label} fontSize={f(17)} color={ink} />
    </UiEntity>
  )
  return (
    <UiEntity
      uiTransform={{ positionType: 'absolute', position: { bottom: f(L.m ? 12 : 16), right: f(L.m ? 12 : 16) }, width: W, flexDirection: 'column', alignItems: 'center', padding: f(16), borderRadius: f(24), borderWidth: 3, borderColor: Color4.fromHexString('#6B5A7A') }}
      uiBackground={{ color: Color4.fromHexString('#2E2640F2') }}
      onMouseDown={() => markUiPress()}
    >
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt textWrap="nowrap" value="Admin" fontSize={f(22)} color={Color4.White()} textAlign="middle-left" uiTransform={{ height: f(30) }} />
        <UiEntity
          uiTransform={{ height: f(32), padding: { left: f(12), right: f(12) }, borderRadius: f(16), justifyContent: 'center', alignItems: 'center' }}
          uiBackground={{ color: Color4.fromHexString('#5B4E70') }}
          onMouseDown={() => {
            markUiPress()
            adminOpen = false
            resetArmedAt = -1
          }}
        >
          <Txt textWrap="nowrap" value="Close" fontSize={f(15)} color={Color4.White()} />
        </UiEntity>
      </UiEntity>
      <Txt textWrap="nowrap" value="Just you" fontSize={f(14)} color={Color4.fromHexString('#BBAFD0')} textAlign="middle-left" uiTransform={{ width: '100%', height: f(22), margin: { top: f(8) } }} />
      {btn('tut', 'Play the tutorial again', '#7A5FD0', () => {
        restartCentre('tutorial')
        adminNote.text = 'Tutorial started.'
      })}
      {btn('me', 'Reset my progress', '#B0558C', () => {
        restartCentre('fresh')
        adminNote.text = 'Your progress was reset.'
      })}
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between' }}>
        <UiEntity uiTransform={{ width: '48%' }}>{btn('coins', '+500 coins', '#4C8C6A', () => adminCoins(500))}</UiEntity>
        <UiEntity uiTransform={{ width: '48%' }}>{btn('star', '+1 star', '#4C8C6A', () => adminStar(1))}</UiEntity>
      </UiEntity>
      {btn('avtest', 'Avatar test (A to F)', '#3F7FBF', () => {
        adminNote.text = toggleAvatarTest() ? 'Six test avatars, A to F, are in this room. Which letters have a person under them?' : 'Avatar test put away.'
      })}
      {btn('hideui', 'Hide UI (for screenshots)', '#3F7FBF', () => {
        uiHidden = true
        adminOpen = false
      })}
      {/* for filming ads: no "+n" coins in the world, and a caramelo as the next pup in */}
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between' }}>
        <UiEntity uiTransform={{ width: '48%' }}>
          {btn('nocoins', filming.hideCoins ? 'Coins: hidden' : 'Coins: shown', '#3F7FBF', () => {
            filming.hideCoins = !filming.hideCoins
          })}
        </UiEntity>
        <UiEntity uiTransform={{ width: '48%' }}>
          {btn('nextcaramelo', filmingPup.next ? 'Next: Caramelo (on)' : 'Next: Caramelo', '#3F7FBF', () => {
            filmingPup.next = filmingPup.next ? '' : 'caramelo'
          })}
        </UiEntity>
      </UiEntity>
      {btn('freecam', 'Freecam (fly the camera)', '#3F7FBF', () => {
        startFreecam()
        freecamHelp = true
        adminOpen = false
      })}
      {btn('glyphs', glyphTextOn() && !onPhone() ? 'Text: phone letters (on)' : 'Text: phone letters (off)', '#3F7FBF', () => {
        setGlyphText(!(glyphTextOn() && !onPhone()))
        adminNote.text = glyphTextOn() ? 'Text is drawn from the letter pictures, as phones see it.' : 'Text is back to the Fredoka font file.'
      })}
      <Txt textWrap="nowrap" value="Everyone (the server)" fontSize={f(14)} color={Color4.fromHexString('#BBAFD0')} textAlign="middle-left" uiTransform={{ width: '100%', height: f(22), margin: { top: f(10) } }} />
      {btn('board', "Clear today's leaderboard", '#5B4E70', () => sendClearBoard())}
      {btn('reset', armed ? 'Tap again to reset EVERYONE' : 'Reset the server', armed ? '#E04050' : '#8C2F3C', () => {
        if (armed) {
          resetArmedAt = -1
          sendServerReset()
        } else resetArmedAt = Date.now()
      })}
      {adminNote.text ? <Txt value={adminNote.text} fontSize={f(14)} color={Color4.fromHexString('#FFD6E0')} textWrap="wrap" uiTransform={{ width: '100%', height: f(40), margin: { top: f(8) } }} /> : null}
    </UiEntity>
  )
}

/** Opens or closes the daily leaderboard (and asks for the latest when opening). */
function toggleBoard() {
  hud.board = !hud.board
  if (hud.board) {
    hud.dex = false
    askBoard()
  }
}

/** The top three's place in a coloured circle: peach, lilac, pink. */
const MEDALS = [TONES.peach.face, TONES.lilac.face, TONES.pink.face]

/** The daily leaderboard: today's top pup finders, with your own place. */
const BoardPanel = () => {
  const W = f(L.m ? 620 : 660)
  const b = board && board.day === boardDay() ? board : null
  const rows = b ? b.top : []
  const youOnTop = rows.some(isMe)
  // rows shrink to fit a short screen (phones): heading, up to ten rows and your own row
  const lines = Math.max(1, rows.length) + (youOnTop ? 0 : 1)
  const rowH = Math.max(26, Math.min(f(48), Math.floor((L.ah - f(190)) / lines) - 4))
  const fs = Math.round(rowH * 0.42)
  const H = f(120) + lines * (rowH + 4) + f(30)
  const inW = W - 2 * f(28)
  const row = (r: BoardRow, key: string) => {
    const me = isMe(r)
    const c = rowH - 14
    return (
      <UiEntity
        key={key}
        uiTransform={{ width: inW, height: rowH, flexDirection: 'row', alignItems: 'center', padding: { left: f(10), right: f(16) }, margin: { top: 2, bottom: 2 }, borderRadius: rowH / 2 }}
        uiBackground={{ color: hx(me ? TONES.pink.soft : K.white) }}
      >
        <UiEntity uiTransform={{ width: c, height: c, borderRadius: c / 2, justifyContent: 'center', alignItems: 'center', margin: { right: f(12) } }} uiBackground={{ color: hx(MEDALS[r.rank - 1] ?? K.white) }}>
          <Txt textWrap="nowrap" value={String(r.rank)} fontSize={Math.round(fs * 0.85)} color={INK} />
        </UiEntity>
        <Txt textWrap="nowrap" value={(r.name || t('Guest', 'Visitante')) + (me ? t(' (you)', ' (você)') : '')} fontSize={fs} color={INK} textAlign="middle-left" uiTransform={{ width: inW - f(26) - c - f(12) - f(130), height: rowH }} />
        <Txt textWrap="nowrap" value={r.homes === 1 ? t('1 home', '1 lar') : t(`${r.homes} homes`, `${r.homes} lares`)} fontSize={fs} color={PINK} textAlign="middle-right" uiTransform={{ width: f(120), height: rowH }} />
      </UiEntity>
    )
  }
  const mineToday = myHomesToday()
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}>
      <Shade />
      <Panel tf={{ width: W, borderRadius: f(L.m ? 32 : 48), padding: { left: f(28), right: f(28), top: f(22), bottom: f(24) }, flexDirection: 'column', alignItems: 'center' }}>
        <UiEntity uiTransform={{ width: inW, height: f(66), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <UiEntity uiTransform={{ flexDirection: 'column' }}>
            <Txt textWrap="nowrap" value={t("Today's top", 'Top do dia')} fontSize={f(L.m ? 30 : 40)} color={INK} textAlign="middle-left" uiTransform={{ height: f(L.m ? 36 : 46) }} />
            <Txt textWrap="nowrap" value={t('Who found the most homes today', 'Quem achou mais lares hoje')} fontSize={f(L.m ? 14 : 17)} color={PINK} textAlign="middle-left" uiTransform={{ height: f(22) }} />
          </UiEntity>
          <CloseX onPress={() => (hud.board = false)} />
        </UiEntity>
        <UiEntity uiTransform={{ width: inW, flexDirection: 'column', margin: { top: f(12) } }}>
          {!b ? (
            <Txt textWrap="nowrap" value={t('Fetching the board...', 'Buscando o quadro...')} fontSize={f(18)} color={INK} uiTransform={{ height: rowH, alignSelf: 'center' }} />
          ) : rows.length === 0 ? (
            <Txt textWrap="nowrap" value={t('No homes found yet today. Be the first!', 'Nenhum lar encontrado hoje ainda. Seja o primeiro!')} fontSize={f(18)} color={INK} uiTransform={{ height: rowH, alignSelf: 'center' }} />
          ) : (
            rows.map((r, i) => row(r, 'r' + i))
          )}
        </UiEntity>
        {b && !youOnTop ? (
          <UiEntity uiTransform={{ width: inW, flexDirection: 'column', margin: { top: f(8) } }}>
            <UiEntity uiTransform={{ width: '100%', height: 2, margin: { bottom: f(6) } }} uiBackground={{ color: hx(K.creamLip) }} />
            {b.you ? (
              row(b.you, 'you')
            ) : (
              <Txt
                textWrap="nowrap"
                value={mineToday ? t(`You: ${mineToday} today`, `Você: ${mineToday} hoje`) : t('Find a pup a home to get on the board!', 'Encontre um lar para um filhote e entre no quadro!')}
                fontSize={f(17)}
                color={INK}
                uiTransform={{ height: rowH, alignSelf: 'center' }}
              />
            )}
          </UiEntity>
        ) : null}
      </Panel>
    </UiEntity>
  )
}

const DexBook = () => {
  const dl = dexLayout()
  const pages = Math.ceil(PUPS.length / dl.per)
  const page = Math.min(hud.dexPage, pages - 1)
  const items = PUPS.slice(page * dl.per, (page + 1) * dl.per)
  // card sizes plus margins, with a little slack all round so rounding never pushes a card over
  const gridW = dl.cols * (Math.round(154 * dl.c) + 10) + 8
  const bookW = gridW + 64
  const headH = f(66)
  const navH = f(50)
  const bookH = headH + dl.rows * (Math.round(184 * dl.c) + 10) + navH + 80
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}>
      <Shade />
      <Panel tf={{ width: bookW, height: bookH, borderRadius: f(L.m ? 32 : 48), padding: { top: 18, left: 16, right: 16, bottom: 14 }, flexDirection: 'column', alignItems: 'center' }}>
        <UiEntity uiTransform={{ width: '100%', height: headH, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: { left: 16, right: 6 } }}>
          <UiEntity uiTransform={{ flexDirection: 'column' }}>
            <Txt textWrap="nowrap" value="Doggidex" fontSize={f(L.m ? 32 : 40)} color={INK} textAlign="middle-left" uiTransform={{ height: f(L.m ? 38 : 46) }} />
            <Txt textWrap="nowrap" value={t(`${stampedCount()} of ${PUPS.length} breeds stamped`, `${stampedCount()} de ${PUPS.length} raças carimbadas`)} fontSize={f(L.m ? 15 : 17)} color={PINK} textAlign="middle-left" uiTransform={{ height: f(22) }} />
          </UiEntity>
          <CloseX onPress={() => (hud.dex = false)} />
        </UiEntity>
        <UiEntity uiTransform={{ width: gridW, flexDirection: 'column', alignItems: 'flex-start', margin: { top: 8 } }}>
          {Array.from({ length: dl.rows }, (_, r) => (
            <UiEntity key={'r' + r} uiTransform={{ flexDirection: 'row' }}>
              {items.slice(r * dl.cols, (r + 1) * dl.cols).map((p, k) => (
                <DexCard key={'c' + p.id} n={page * dl.per + r * dl.cols + k + 1} id={p.id} name={p.name} c={dl.c} />
              ))}
            </UiEntity>
          ))}
        </UiEntity>
        <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: 8 }, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
          <Btn label={t('Previous', 'Anterior')} tone="white" off={page <= 0} h={navH} w={f(150)} fs={f(L.m ? 17 : 19)} onPress={() => (hud.dexPage = page - 1)} />
          <Txt textWrap="nowrap" value={t(`Page ${page + 1} of ${pages}`, `Página ${page + 1} de ${pages}`)} fontSize={f(L.m ? 15 : 17)} color={MUTED} uiTransform={{ width: f(150), height: navH }} />
          <Btn label={t('Next', 'Próxima')} tone="pink" off={page >= pages - 1} h={navH} w={f(150)} fs={f(L.m ? 17 : 19)} onPress={() => (hud.dexPage = page + 1)} />
        </UiEntity>
      </Panel>
    </UiEntity>
  )
}

/** A fresh stamp: pops up for a few seconds after a match sticks. */
const StampToast = () => {
  const st = hud.stamp
  if (!st) return null
  const W = f(L.m ? 470 : 560)
  return (
    <Panel tf={{ positionType: 'absolute', position: { left: '50%', top: f(L.m ? 110 : 160) }, margin: { left: -W / 2 }, width: W, borderRadius: f(L.m ? 30 : 42), padding: f(14), flexDirection: 'row', alignItems: 'center' }}>
      <UiEntity uiTransform={{ width: f(110), height: f(110), borderRadius: f(55), justifyContent: 'center', alignItems: 'center' }} uiBackground={{ color: hx(TONES.pink.soft) }}>
        <UiEntity uiTransform={{ width: f(100), height: f(100) }} uiBackground={{ textureMode: 'stretch', texture: { src: `assets/dex/${st.id}.png` } }} />
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'column', margin: { left: f(16) }, width: W - f(160) }}>
        <Txt textWrap="nowrap" value={st.isNew ? t('New Doggidex stamp!', 'Carimbo novo no Doggidex!') : t('Doggidex stamp', 'Carimbo no Doggidex')} fontSize={f(L.m ? 22 : 26)} color={PINK} textAlign="middle-left" uiTransform={{ height: f(32) }} />
        <Txt textWrap="nowrap" value={st.breed} fontSize={f(L.m ? 20 : 24)} color={INK} textAlign="middle-left" uiTransform={{ height: f(30) }} />
        <Txt textWrap="nowrap" value={st.isNew ? t(`${stampedCount()} of ${PUPS.length} breeds`, `${stampedCount()} de ${PUPS.length} raças`) : t(`${st.count} homed so far`, `${st.count} com lar até agora`)} fontSize={f(16)} color={MUTED} textAlign="middle-left" uiTransform={{ height: f(22) }} />
        {st.rating > 0 ? (
          <Txt textWrap="nowrap" value={st.rating >= 0.5 ? t('Centre rating +half a star', 'Nota do centro +meia estrela') : t('Centre rating +a quarter star', 'Nota do centro +um quarto de estrela')} fontSize={f(15)} color={hx(TONES.peach.ink)} textAlign="middle-left" uiTransform={{ height: f(20) }} />
        ) : null}
      </UiEntity>
    </Panel>
  )
}

/** Another player's pup would like a play-date with yours. */
const PlayAsk = () => {
  const a = parkHud.ask
  if (!a) return null
  return (
    <AskCard
      title={t('Play-date?', 'Encontro no parque?')}
      text={t(`${a.fromName}'s pup ${a.pup} wants to play with ${a.theirPup}!`, `${a.pup}, de ${a.fromName}, quer brincar com ${a.theirPup}!`)}
      yes={t('Yes!', 'Sim!')}
      no={t('Not now', 'Agora não')}
      pos={{ left: '50%', top: f(L.m ? 90 : 160) }}
      onAnswer={answerPlaydate}
    />
  )
}

/** About how wide the pup card comes out (Fredoka letters average a little over half an em). */
function pupCardW() {
  const sub = [hud.breed, hud.traits].filter((x) => !!x).join(' · ')
  const nameW = (hud.name || hud.breed).length * f(L.m ? 24 : 30) * 0.58
  const subW = sub.length * f(L.m ? 15 : 18) * 0.55
  const hearts = MAX_HAPPY * Math.round(f(46) * (L.m ? 0.68 : 0.9))
  return f(10) + f(L.m ? 56 : 78) + f(16) + Math.max(nameW, subW) + f(14) + hearts + f(L.m ? 18 : 28)
}

/** The selected pup along the bottom: its face, name, breed and traits, and its hearts. Tap for its profile. */
const Happiness = () => {
  const i = focusedPupIndex()
  const p = i >= 0 ? pupProfile(i) : null
  const av = f(L.m ? 56 : 78)
  const sub = [hud.breed, hud.traits].filter((x) => !!x).join(' · ')
  return (
    <Slab
      // (phones: over to the right, so it sits beside the park button rather than on top of it)
      tf={{ flexDirection: 'row', alignItems: 'center', padding: { top: f(8), bottom: f(8), left: f(10), right: f(L.m ? 18 : 28) }, borderRadius: f(L.m ? 40 : 51), ...(L.m ? { alignSelf: 'flex-end' as const, margin: { right: f(14) } } : {}) }}
      face={K.cream}
      lip={K.creamLip}
      lipH={f(L.m ? 6 : 8)}
      onMouseDown={() => {
        markUiPress()
        openProfile(focusedPupIndex())
      }}
    >
      <UiEntity uiTransform={{ width: av, height: av, borderRadius: av / 2, margin: { right: f(16) }, justifyContent: 'center', alignItems: 'center' }} uiBackground={{ color: hx(TONES.peach.face) }}>
        {p ? <UiEntity uiTransform={{ width: av * 0.88, height: av * 0.88 }} uiBackground={{ textureMode: 'stretch', texture: { src: `assets/faces/${p.id}.png` } }} /> : null}
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'column', margin: { right: f(14) } }}>
        <Txt textWrap="nowrap" value={hud.name || hud.breed || t('Happiness', 'Felicidade')} fontSize={f(L.m ? 24 : 30)} color={INK} textAlign="middle-left" uiTransform={{ height: f(L.m ? 30 : 36) }} />
        {hud.name && sub ? <Txt textWrap="nowrap" value={sub} fontSize={f(L.m ? 15 : 18)} color={MUTED} textAlign="middle-left" uiTransform={{ height: f(L.m ? 20 : 24) }} /> : null}
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'row' }}>
        {Array.from({ length: MAX_HAPPY }, (_, k) => (
          <Heart key={'h' + k} full={k < hud.happy} k={L.m ? 0.68 : 0.9} />
        ))}
      </UiEntity>
    </Slab>
  )
}

/** The Match panel's scale this frame (its cards shrink together to fit a small screen). */
let mq = 1
const q = (n: number) => Math.round(n * mq)

/**
 * One thing about their home: its name, then five pips filled in the card's colour. What they're
 * really into (four or five) reads in ink, what they can do without (none or one) fades back.
 */
const StatBar = (props: { key: string; label: string; value: number; tone: Tone; w: number; s: (n: number) => number }) => {
  const s = props.s
  const n = Math.max(0, Math.min(5, Math.round(props.value / 20)))
  const pip = s(13)
  return (
    <UiEntity key={props.key} uiTransform={{ width: props.w, height: s(30), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Txt textWrap="nowrap" value={props.label} fontSize={s(18)} color={hx(n <= 1 ? K.faint : K.muted)} textAlign="middle-left" />
      <UiEntity uiTransform={{ flexDirection: 'row' }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <UiEntity key={'p' + i} uiTransform={{ width: pip, height: pip, borderRadius: pip / 2, margin: { left: s(2.5) } }} uiBackground={{ color: hx(i < n ? props.tone.lip : props.tone.soft === '#FFFFFF' ? K.creamLip : props.tone.soft) }} />
        ))}
      </UiEntity>
    </UiEntity>
  )
}

type CardOwner = ReturnType<typeof getMatch>['owners'][number]

/** Card sizes on the desktop match screen (1.5x the Match board), scaled together by mq. */
const OWNER_W = 440
const YOU_W = 330
const CARD_H = 610

/** One would-be owner on the Match panel: a white card on a lip in their colour. */
const OwnerCard = (props: { i: number; key: string; o: CardOwner }) => {
  const o = props.o
  const tone = toneOf(o.accent)
  const W = q(OWNER_W)
  const pad = q(24)
  const inW = W - 2 * pad
  const av = q(108)
  const gap = q(14)
  const colW = Math.floor((inW - 2 * q(16) - q(20)) / 2)
  const quote = `"${o.wish}"`
  const not = t(`Not for: ${o.notFor}`, `Não combina: ${o.notFor}`)
  return (
    <Slab key={props.key} tf={{ width: W, height: q(CARD_H), margin: { left: q(12), right: q(12) }, borderRadius: q(39), padding: pad, flexDirection: 'column' }} face={K.white} lip={tone.lip} lipH={q(9)}>
      {/* portrait and who they are */}
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
        <UiEntity uiTransform={{ width: av, height: av, borderRadius: av / 2, margin: { right: q(18) }, overflow: 'hidden' }} uiBackground={{ color: hx(tone.soft) }}>
          <UiEntity uiTransform={{ width: av, height: av }} uiBackground={{ textureMode: 'stretch', texture: { src: o.portrait } }} />
        </UiEntity>
        <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          <Txt textWrap="nowrap" value={o.name} fontSize={q(o.name.length > 11 ? 27 : 33)} color={INK} textAlign="middle-left" uiTransform={{ height: q(40) }} />
          <UiEntity uiTransform={{ height: q(30), padding: { left: q(13), right: q(13) }, margin: { top: q(4) }, borderRadius: q(15), justifyContent: 'center' }} uiBackground={{ color: hx(tone.soft) }}>
            <Txt textWrap="nowrap" value={o.kind} fontSize={q(17)} color={hx(tone.ink)} />
          </UiEntity>
        </UiEntity>
      </UiEntity>
      <Txt value={o.home} fontSize={q(19)} color={MUTED} textWrap="wrap" textAlign="top-left" uiTransform={{ width: inW, height: paraH(o.home, q(19), inW), margin: { top: gap } }} />
      {/* what home is like, in two columns on a cream wash */}
      <UiEntity uiTransform={{ width: inW, flexDirection: 'row', justifyContent: 'space-between', padding: { left: q(16), right: q(16), top: q(12), bottom: q(12) }, margin: { top: gap }, borderRadius: q(21) }} uiBackground={{ color: hx(K.cream) }}>
        <UiEntity uiTransform={{ flexDirection: 'column' }}>
          {o.stats.slice(0, 3).map((st, k) => <StatBar key={'l' + k} label={st.label} value={st.value} tone={tone} w={colW} s={q} />)}
        </UiEntity>
        <UiEntity uiTransform={{ flexDirection: 'column' }}>
          {o.stats.slice(3).map((st, k) => <StatBar key={'r' + k} label={st.label} value={st.value} tone={tone} w={colW} s={q} />)}
        </UiEntity>
      </UiEntity>
      <Txt value={quote} fontSize={q(19)} color={INK} textWrap="wrap" face="display" textAlign="top-left" uiTransform={{ width: inW, height: paraH(quote, q(19), inW), margin: { top: gap } }} />
      {/* the one kind of pup that won't work for them, where you can't miss it */}
      <UiEntity uiTransform={{ width: inW, flexDirection: 'row', alignItems: 'center', padding: { left: q(14), right: q(14), top: q(9), bottom: q(9) }, margin: { top: gap }, borderRadius: q(18) }} uiBackground={{ color: hx(K.redSoft) }}>
        <UiEntity uiTransform={{ width: q(22), height: q(22), margin: { right: q(10) } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/cross.png' } }} />
        <Txt value={not} fontSize={q(17)} color={hx(K.red)} textAlign="middle-left" textWrap="wrap" uiTransform={{ width: inW - q(60), height: paraH(not, q(17), inW - q(60)) }} />
      </UiEntity>
      <UiEntity uiTransform={{ flexGrow: 1 }} />
      <Btn label={t(`Choose ${o.name}`, `Escolher ${o.name}`)} tone={(Object.keys(TONES) as ToneName[]).find((k) => TONES[k] === tone) ?? 'pink'} h={q(69)} w={inW} fs={q(o.name.length > 10 ? 22 : 25)} onPress={() => chooseOwner(props.i)}>
        {hud.tutPoint === 'match' ? <TapPointer w={inW} h={q(62)} /> : null}
      </Btn>
    </Slab>
  )
}

/** Your own card, in lilac: your avatar, and the choice to keep the pup yourself. */
const YouCard = (props: { pup: string; userId: string }) => {
  const W = q(YOU_W)
  const pad = q(27)
  const inW = W - 2 * pad
  const av = q(180)
  const text = t(`Keep ${props.pup} as your own pup. They'll follow you everywhere, and be here next time you visit.`, `Fique com ${props.pup} para você. Vai te seguir pelo centro e estará aqui na sua próxima visita.`)
  return (
    <Slab tf={{ width: W, height: q(CARD_H), margin: { left: q(12), right: q(12) }, borderRadius: q(39), padding: pad, flexDirection: 'column', alignItems: 'center' }} face={TONES.lilac.face} lip={TONES.lilac.lip} lipH={q(9)}>
      <UiEntity uiTransform={{ width: av, height: av, borderRadius: av / 2, overflow: 'hidden' }} uiBackground={{ color: hx('#F4EEFF') }}>
        {props.userId ? <UiEntity uiTransform={{ width: av, height: av }} uiBackground={{ textureMode: 'stretch', avatarTexture: { userId: props.userId } }} /> : null}
      </UiEntity>
      <Txt textWrap="nowrap" value={t('You!', 'Você!')} fontSize={q(39)} color={INK} uiTransform={{ height: q(48), margin: { top: q(14) } }} />
      <Txt value={text} fontSize={q(19)} color={MUTED} textWrap="wrap" uiTransform={{ width: inW, height: paraH(text, q(19), inW), margin: { top: q(8) } }} />
      <UiEntity uiTransform={{ flexGrow: 1 }} />
      <Btn label={t(`Keep ${props.pup}`, `Ficar com ${props.pup}`)} tone="peach" h={q(69)} w={inW} fs={q(props.pup.length > 8 ? 21 : 24)} onPress={() => keepPup()} />
    </Slab>
  )
}

/** Phones: which card of the home choice is showing (owners first, then your own card). */
let phoneCard = 0
let phoneCardsFor = ''

/**
 * Phones: the home choice one family at a time, laid out across the screen (portrait and who they
 * are, what home is like, then what they want and the button), big enough to read on a phone.
 * Arrows (or the dots) flip between them.
 */
const PhoneMatch = () => {
  const m = getMatch()
  const pages = m.owners.length + (m.keep.can ? 1 : 0)
  // a fresh set of families starts at the first one
  const sig = m.owners.map((o) => o.name).join('|')
  if (sig !== phoneCardsFor) {
    phoneCardsFor = sig
    phoneCard = 0
  }
  phoneCard = Math.max(0, Math.min(pages - 1, phoneCard))
  const W = Math.min(L.aw - 20, 1500)
  const H = Math.min(L.ah - 16, 700)
  const cardW = W - 2 * 84
  const cardH = H - 196
  const o = phoneCard < m.owners.length ? m.owners[phoneCard] : null
  const tone = o ? toneOf(o.accent) : TONES.lilac
  const toneName = (Object.keys(TONES) as ToneName[]).find((k) => TONES[k] === tone) ?? 'pink'
  const arrow = (dir: -1 | 1) => {
    const on = phoneCard + dir >= 0 && phoneCard + dir < pages
    return (
      <Slab
        key={'arrow' + dir}
        tf={{ width: 64, height: 120, margin: { left: 10, right: 10 }, borderRadius: 32, justifyContent: 'center', alignItems: 'center' }}
        face={on ? TONES.pink.face : '#F3ECE4'}
        lip={on ? TONES.pink.lip : '#E4D8CA'}
        lipH={6}
        onMouseDown={() => {
          markUiPress()
          if (on) phoneCard += dir
        }}
      >
        <Txt textWrap="nowrap" value={dir < 0 ? '<' : '>'} fontSize={44} color={hx(on ? K.ink : '#D8CBBE')} />
      </Slab>
    )
  }
  const colW = (cardW - 100) / 3
  // a stat row fits its column (phones differ a lot in how much room the explorer leaves us)
  const rowW = colW + 20
  const pip = Math.min(26, Math.floor((rowW * 0.55) / 5) - 8)
  const stat = (st: { label: string; value: number }, k: number) => {
    const n = Math.max(0, Math.min(5, Math.round(st.value / 20)))
    return (
      <UiEntity key={'s' + k} uiTransform={{ width: rowW, height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt textWrap="nowrap" value={st.label} fontSize={Math.min(24, Math.round(rowW / 12))} color={hx(n <= 1 ? K.faint : K.muted)} textAlign="middle-left" />
        <UiEntity uiTransform={{ flexDirection: 'row' }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <UiEntity key={'p' + i} uiTransform={{ width: pip, height: pip, borderRadius: pip / 2, margin: { left: 4, right: 4 } }} uiBackground={{ color: hx(i < n ? tone.lip : tone.soft) }} />
          ))}
        </UiEntity>
      </UiEntity>
    )
  }
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}>
      <Shade />
      <Panel tf={{ width: W, height: H, flexDirection: 'column', alignItems: 'center', padding: { top: 10, bottom: 10 }, borderRadius: 34 }}>
        {/* who's going home, and what they're like */}
        <UiEntity uiTransform={{ height: 56, flexDirection: 'row', alignItems: 'center' }}>
          <Txt textWrap="nowrap" value={t(`Who should take ${m.pup} home?`, `Quem vai levar ${m.pup} para casa?`)} fontSize={32} color={INK} uiTransform={{ height: 48, margin: { right: 16 } }} />
          {m.traitList.map((x, k) => (
            <Chip key={'t' + k} label={x} tone="peach" h={40} fs={22} />
          ))}
        </UiEntity>
        {/* one card at a time, with arrows */}
        <UiEntity uiTransform={{ width: '100%', height: cardH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', margin: { top: 6 } }}>
          {arrow(-1)}
          {o ? (
            <Slab tf={{ width: cardW, height: cardH, flexDirection: 'row', padding: 16, borderRadius: 28 }} face={K.white} lip={tone.lip} lipH={7}>
              {/* who they are */}
              <UiEntity uiTransform={{ width: colW, height: '100%', flexDirection: 'column', alignItems: 'center' }}>
                <UiEntity uiTransform={{ width: Math.min(colW - 20, 230), height: Math.min(cardH - 190, 200), borderRadius: 18, overflow: 'hidden' }} uiBackground={{ color: hx(tone.soft) }}>
                  <UiEntity uiTransform={{ width: '100%', height: '100%' }} uiBackground={{ textureMode: 'stretch', texture: { src: o.portrait } }} />
                </UiEntity>
                <Txt textWrap="nowrap" value={o.name} fontSize={34} color={INK} uiTransform={{ height: 44, margin: { top: 6 } }} />
                <UiEntity uiTransform={{ height: 34, padding: { left: 14, right: 14 }, borderRadius: 17, justifyContent: 'center' }} uiBackground={{ color: hx(tone.soft) }}>
                  <Txt textWrap="nowrap" value={o.kind} fontSize={21} color={hx(tone.ink)} />
                </UiEntity>
                <Txt value={o.home} fontSize={21} color={MUTED} textWrap="wrap" uiTransform={{ width: colW - 10, height: 60, margin: { top: 6 } }} />
              </UiEntity>
              {/* what home is like */}
              <UiEntity uiTransform={{ width: colW + 20, height: '100%', flexDirection: 'column', alignItems: 'center', margin: { left: 10, right: 10 } }}>
                <Txt textWrap="nowrap" value={t('Life at home', 'Como é a casa')} fontSize={22} color={PINK} uiTransform={{ height: 34 }} />
                {o.stats.map((st, k) => stat(st, k))}
              </UiEntity>
              {/* what they're hoping for, the pup they're not right for, and the choice */}
              <UiEntity uiTransform={{ width: colW, height: '100%', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between' }}>
                <Txt value={`"${o.wish}"`} fontSize={24} color={INK} textWrap="wrap" face="display" uiTransform={{ width: colW - 10, height: 120 }} />
                <UiEntity uiTransform={{ width: colW - 10, minHeight: 90, flexDirection: 'row', alignItems: 'center', padding: { left: 14, right: 14, top: 8, bottom: 8 }, borderRadius: 16 }} uiBackground={{ color: hx(K.redSoft) }}>
                  <UiEntity uiTransform={{ width: 28, height: 28, margin: { right: 10 } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/cross.png' } }} />
                  <Txt value={t(`Not for: ${o.notFor}`, `Não combina: ${o.notFor}`)} fontSize={21} color={hx(K.red)} textAlign="middle-left" textWrap="wrap" uiTransform={{ width: colW - 70, height: 74 }} />
                </UiEntity>
                <UiEntity uiTransform={{ width: colW - 10 }}>
                  <Btn label={t(`Choose ${o.name}`, `Escolher ${o.name}`)} tone={toneName} h={62} w={colW - 10} fs={26} onPress={() => chooseOwner(phoneCard)}>
                    {hud.tutPoint === 'match' ? <TapPointer w={colW - 10} h={56} /> : null}
                  </Btn>
                </UiEntity>
              </UiEntity>
            </Slab>
          ) : (
            <Slab tf={{ width: cardW, height: cardH, flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 28 }} face={TONES.lilac.face} lip={TONES.lilac.lip} lipH={7}>
              <UiEntity uiTransform={{ width: Math.min(cardH - 40, 300), height: Math.min(cardH - 40, 300), borderRadius: Math.min(cardH - 40, 300) / 2, margin: { left: 20, right: 30 }, overflow: 'hidden' }} uiBackground={{ color: hx('#F4EEFF') }}>
                {m.keep.userId ? <UiEntity uiTransform={{ width: '100%', height: '100%' }} uiBackground={{ textureMode: 'stretch', avatarTexture: { userId: m.keep.userId } }} /> : null}
              </UiEntity>
              <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'flex-start', width: cardW - Math.min(cardH - 40, 300) - 100 }}>
                <Txt textWrap="nowrap" value={t('You!', 'Você!')} fontSize={40} color={INK} uiTransform={{ height: 52 }} />
                <Txt value={t(`Keep ${m.pup} as your own pup. They'll follow you everywhere, and be here next time you visit.`, `Fique com ${m.pup} para você. Vai te seguir pelo centro e estará aqui na sua próxima visita.`)} fontSize={26} color={MUTED} textAlign="top-left" textWrap="wrap" uiTransform={{ width: cardW - Math.min(cardH - 40, 300) - 110, height: 110 }} />
                <Btn label={t(`Keep ${m.pup}`, `Ficar com ${m.pup}`)} tone="peach" h={62} w={340} fs={26} onPress={() => keepPup()} />
              </UiEntity>
            </Slab>
          )}
          {arrow(1)}
        </UiEntity>
        {/* where you are in the cards: a dot each (tap one to jump to it) */}
        <UiEntity uiTransform={{ height: 34, flexDirection: 'row', alignItems: 'center', margin: { top: 8 } }}>
          {Array.from({ length: pages }, (_, i) => (
            <UiEntity
              key={'d' + i}
              uiTransform={{ width: i === phoneCard ? 40 : 22, height: 22, borderRadius: 11, margin: { left: 6, right: 6 } }}
              uiBackground={{ color: hx(i === phoneCard ? TONES.pink.face : '#F7D3DE') }}
              onMouseDown={() => {
                markUiPress()
                phoneCard = i
              }}
            />
          ))}
        </UiEntity>
        <UiEntity uiTransform={{ flexDirection: 'row', justifyContent: 'center', margin: { top: 6 } }}>
          {m.tutorial ? null : <Btn label={t('No suitable adopter', 'Nenhum adotante ideal')} tone="white" ink={K.red} h={60} w={380} fs={25} margin={{ left: 8, right: 8 }} onPress={noSuitableAdopter} />}
          <Btn label={t('Not yet', 'Ainda não')} tone="white" h={60} w={220} fs={25} margin={{ left: 8, right: 8 }} onPress={closeMatch} />
        </UiEntity>
      </Panel>
    </UiEntity>
  )
}

/** Desktop: who takes the pup home. The families side by side, your own card in lilac at the end. */
const MatchPanel = () => {
  if (L.m) return <PhoneMatch />
  const m = getMatch()
  // the cards keep their layout and scale together to fit the free area
  // (three families, or the tutorial's one, and your own card if you can keep the pup)
  const cardsW = m.owners.length * (OWNER_W + 24) + (m.keep.can ? YOU_W + 24 : 0)
  const wide = Math.max(900, cardsW + 78)
  const tall = CARD_H + 300
  mq = Math.max(0.45, Math.min(1, (L.aw - 24) / wide, (L.ah - 24) / tall))
  // Centred on the screen (not just our part of it), unless that would tuck it under the explorer's
  // own panels on the left; and centred top to bottom.
  const pw = q(wide)
  const left = Math.max(12, L.w / 2 - L.il - pw / 2)
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start' }}>
      <Shade />
      <Panel tf={{ margin: { left }, width: pw, borderRadius: q(51), padding: { top: q(30), bottom: q(30), left: q(39), right: q(39) }, flexDirection: 'column', alignItems: 'center' }}>
        <Txt textWrap="nowrap" value={t(`Who should take ${m.pup} home?`, `Quem vai levar ${m.pup} para casa?`)} fontSize={q(48)} color={INK} uiTransform={{ height: q(56) }} />
        <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { top: q(8), bottom: q(24) } }}>
          <Txt textWrap="nowrap" value={m.breed} fontSize={q(21)} color={MUTED} uiTransform={{ margin: { right: q(12) } }} />
          {m.traitList.map((x, k) => (
            <Chip key={'t' + k} label={x} tone="peach" h={q(32)} fs={q(18)} />
          ))}
        </UiEntity>
        <UiEntity uiTransform={{ flexDirection: 'row' }}>
          {m.owners.map((o, i) => (
            <OwnerCard key={'o' + i} i={i} o={o} />
          ))}
          {m.keep.can ? <YouCard pup={m.pup} userId={m.keep.userId} /> : null}
        </UiEntity>
        <UiEntity uiTransform={{ flexDirection: 'row', justifyContent: 'center', margin: { top: q(24) } }}>
          {/* none of them is right: new families come in their place (not in the tutorial) */}
          {m.tutorial ? null : <Btn label={t('No suitable adopter', 'Nenhum adotante ideal')} tone="white" ink={K.red} h={q(57)} fs={q(22)} margin={{ left: q(8), right: q(8) }} onPress={noSuitableAdopter} />}
          <Btn label={t('Not yet', 'Ainda não')} tone="white" h={q(57)} fs={q(22)} margin={{ left: q(8), right: q(8) }} onPress={closeMatch} />
        </UiEntity>
      </Panel>
    </UiEntity>
  )
}

/** In a mini game (bath, lesson, cooking): only its own panel shows, the rest of the HUD steps aside. */
const inMiniGame = () => !!hud.mini || isFirstPerson()

/** Freecam's controls card, shown when it starts (the "Controls" tab hides and shows it). */
let freecamHelp = true
const FREECAM_KEYS: [string, string][] = [
  ['W  A  S  D', 'move'],
  ['Space / Shift', 'up / down'],
  ['Drag', 'look around'],
  ['1 / 2', 'zoom in / out'],
  ['3 / 4', 'slower / faster']
]
/** While Admin's freecam is flying: no game UI, just two faint tabs (and the keys, until hidden). */
const FreecamBar = () => {
  const tab = (key: string, label: string, act: () => void) => (
    <UiEntity
      key={key}
      uiTransform={{ height: f(28), padding: { left: f(10), right: f(10) }, margin: { left: f(6) }, borderRadius: f(14), justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.create(0.25, 0.2, 0.31, 0.25) }}
      onMouseDown={() => {
        markUiPress()
        act()
      }}
    >
      <Txt textWrap="nowrap" value={label} fontSize={f(13)} color={Color4.create(1, 1, 1, 0.6)} />
    </UiEntity>
  )
  return (
    <UiEntity uiTransform={{ width: '100%', height: '100%' }}>
      {freecamHelp ? (
        <UiEntity
          uiTransform={{ positionType: 'absolute', position: { bottom: f(46), right: f(L.m ? 8 : 10) }, flexDirection: 'column', padding: f(12), borderRadius: f(16) }}
          uiBackground={{ color: Color4.create(0.23, 0.17, 0.27, 0.6) }}
        >
          <Txt textWrap="nowrap" value="Freecam" fontSize={f(16)} color={Color4.White()} textAlign="middle-left" uiTransform={{ height: f(24), margin: { bottom: f(4) } }} />
          {FREECAM_KEYS.map(([k, what]) => (
            <UiEntity key={k} uiTransform={{ flexDirection: 'row', height: f(22), alignItems: 'center' }}>
              <Txt textWrap="nowrap" value={k} fontSize={f(13)} color={hx('#FFD8A8')} textAlign="middle-left" uiTransform={{ width: f(118) }} />
              <Txt textWrap="nowrap" value={what} fontSize={f(13)} color={Color4.create(1, 1, 1, 0.85)} textAlign="middle-left" />
            </UiEntity>
          ))}
        </UiEntity>
      ) : null}
      <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: f(L.m ? 8 : 10), right: f(L.m ? 8 : 10) }, flexDirection: 'row' }}>
        {tab('help', freecamHelp ? 'Hide controls' : 'Controls', () => (freecamHelp = !freecamHelp))}
        {tab('exit', 'Exit freecam', () => stopFreecam())}
      </UiEntity>
    </UiEntity>
  )
}

/** The HUD, inside the part of the screen the explorer's own UI leaves free. */
/** While the UI is hidden: a small, faint tab in the bottom right corner that brings it back. */
const ShowUiTab = () => (
  <UiEntity uiTransform={{ width: '100%', height: '100%' }}>
    <UiEntity
      uiTransform={{ positionType: 'absolute', position: { bottom: f(L.m ? 8 : 10), right: f(L.m ? 8 : 10) }, height: f(28), padding: { left: f(10), right: f(10) }, borderRadius: f(14), justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.create(0.25, 0.2, 0.31, 0.25) }}
      onMouseDown={() => {
        markUiPress()
        uiHidden = false
      }}
    >
      <Txt textWrap="nowrap" value="Show UI" fontSize={f(13)} color={Color4.create(1, 1, 1, 0.55)} />
    </UiEntity>
  </UiEntity>
)

export const uiMenu = () => {
  measure()
  if (isFreecam()) return <FreecamBar />
  if (uiHidden) return <ShowUiTab />
  // tapping a pup while the phone panel is open: its menu takes over
  if (hud.menu && panelOpen) panelOpen = false
  const mini = inMiniGame()
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: '100%',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        alignItems: 'center',
        padding: { bottom: L.m ? 14 : 40 }
      }}
    >
      {mini || meetHud.intro ? null : <Counters />}
      {/* (in the tutorial it only turns up when it's time to go to the park, or home) */}
      {mini || hud.dex || hud.board || hud.match || bioOf() >= 0 || meetHud.intro || (L.m && panelOpen) || (inTutorial() && hud.tutPoint !== 'park') ? null : <ParkButton />}
      {mini || hud.dex || hud.board || meetHud.intro || (L.m && panelOpen) ? null : <TipBanner />}
      {hud.selected && !hud.match && !hud.dex && !hud.board && bioOf() < 0 && !mini && !meetHud.intro ? <Happiness /> : null}
      {hud.match ? <MatchPanel /> : null}
      <MiniPanel />
      {mini || meetHud.intro ? null : <ZoomWheel />}
      <StampToast />
      {mini ? null : <PlayAsk />}
      {mini ? null : <MeetAsk />}
      {mini ? null : <IntroPanel />}
      {mini ? null : <ThrowButtons />}
      {hud.dex ? <DexBook /> : null}
      {hud.board && !hud.dex ? <BoardPanel /> : null}
      {!mini && !hud.match && !hud.dex && !hud.board ? <ProfilePanel /> : null}
      {hud.langPick ? <LangPick /> : null}
      {mini || hud.match ? null : <AdminButton />}
      <AdminPanel />
      {/* the DEV box (Spawn dog, Despawn dog, Adopt now) is for testing only: not shown to players */}
      {SHOW_DEV && !L.m && !hud.match && !hud.dex && !hud.board && !mini ? <DevMenu /> : null}
    </UiEntity>
  )
}

/** Things pinned to the pup (its menu), over the whole screen so they line up with it. */
export const uiOverlay = () => {
  measure()
  return (
    <UiEntity uiTransform={{ width: '100%', height: '100%' }}>
    </UiEntity>
  )
}