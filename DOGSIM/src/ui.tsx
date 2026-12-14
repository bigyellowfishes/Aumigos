import { askBoard, board, boardDay, BoardRow, isMe, myHomesToday } from './leaderboard'
import { adminNote, amIAdmin, sendClearBoard, sendServerReset } from './admin'
import { adminCoins, adminStar, bioAction, closeBio, focusedPupIndex, goHome, goToPark, goToRoom, isInPark, mapInfo, pupProfile, restartCentre, useStation } from './game'
import { answerMeet, introAction, meetHud } from './parkmeet'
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
import ReactEcs, { Label, ReactEcsRenderer, UiEntity } from '@dcl/sdk/react-ecs'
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
  toggleFirstPerson,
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

const PINK = Color4.fromHexString('#FF5C8A')
const SOFT = Color4.fromHexString('#FFE3ECEE')
const INK = Color4.fromHexString('#6B4F6B')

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
  const c = props.full ? PINK : Color4.fromHexString(props.k ? '#F6D5E0' : '#FFFFFFAA')
  return (
    <UiEntity key={props.key} uiTransform={{ width: hf(40), height: hf(40), margin: { left: hf(4), right: hf(4) } }}>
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
    <Label textWrap="nowrap" value={props.label} fontSize={20} color={Color4.White()} />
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
    <Label textWrap="nowrap" value="DEV" fontSize={18} color={Color4.fromHexString('#FFD166')} />
    <DevButton key="spawn" label="Spawn dog" onPress={devSpawnDog} />
    <DevButton key="despawn" label="Despawn dog" onPress={devDespawnDog} />
    <DevButton key="adopt" label="Adopt now" onPress={devAdoptDog} />
  </UiEntity>
)

/** One counter row on the left-hand panel. */
const Counter = (props: { label: string; value: number; key: string }) => (
  <UiEntity key={props.key} uiTransform={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: f(220), height: f(40) }}>
    <Label textWrap="nowrap" value={props.label} fontSize={f(22)} color={INK} />
    <Label textWrap="nowrap" value={String(props.value)} fontSize={f(28)} color={PINK} />
  </UiEntity>
)

/** Arrived / Adopted totals, on the left-hand edge halfway down. */
/** Five stars for the centre's rating: full, half or empty (the rating moves in quarter steps). */
const Stars = (props: { rating: number; size: number }) => (
  <UiEntity uiTransform={{ flexDirection: 'row', alignSelf: 'center' }}>
    {[0, 1, 2, 3, 4].map((i) => {
      const r = props.rating - i
      const kind = r >= 0.75 ? 'full' : r >= 0.25 ? 'half' : 'empty'
      return (
        <UiEntity
          key={'s' + i}
          uiTransform={{ width: props.size, height: props.size, margin: { left: 1, right: 1 } }}
          uiBackground={{ textureMode: 'stretch', texture: { src: `assets/ui/star_${kind}.png` } }}
        />
      )
    })}
  </UiEntity>
)

/** The lesson buttons in Portuguese. */
const MINI_PT: Record<string, string> = { 'Sit!': 'Senta!', Treat: 'Petisco', 'Come!': 'Vem!', 'Stir!': 'Mexer!', ...FOOD_PT }

/** The language switch: Português | English. */
const LangToggle = () => (
  <UiEntity uiTransform={{ flexDirection: 'row', alignSelf: 'center', margin: { top: 8 } }}>
    {(['pt', 'en'] as const).map((l) => (
      <UiEntity
        key={'lang' + l}
        uiTransform={{ width: f(56), height: f(34), margin: { left: 3, right: 3 }, borderRadius: f(17), justifyContent: 'center', alignItems: 'center' }}
        uiBackground={{ color: Color4.fromHexString(getLang() === l ? '#FFB3C6' : '#FFFFFF') }}
        onMouseDown={() => {
          markUiPress()
          chooseLang(l)
        }}
      >
        <Label textWrap="nowrap" value={l === 'pt' ? 'PT' : 'EN'} fontSize={f(16)} color={INK} />
      </UiEntity>
    ))}
  </UiEntity>
)

/** The stats panel's contents: room, rating, kennels, totals, music, Doggidex, language. */
const PanelBody = () => (
  <UiEntity uiTransform={{ flexDirection: 'column' }}>
    {/*<Label textWrap="nowrap" value={hud.room} fontSize={f(20)} color={PINK} uiTransform={{ height: f(30), alignSelf: 'center' }} />*/}
    <Label textWrap="nowrap" value={t('Centre rating', 'Nota do centro')} fontSize={f(14)} color={INK} uiTransform={{ height: f(18), alignSelf: 'center' }} />
    <Stars rating={profile.rating} size={f(26)} />
    <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'center', margin: { top: 6 } }}>
      <PupsControl b={f} />
      <CoinsBadge b={f} />
    </UiEntity>
    <Counter key="arrived" label={t('Arrived', 'Chegaram')} value={hud.arrived} />
    <Counter key="adopted" label={t('Adopted', 'Adotados')} value={hud.adopted} />
    <Counter key="returned" label={t('Came back', 'Voltaram')} value={hud.returned} />
    <UiEntity
      uiTransform={{ height: f(34), margin: { top: f(8) }, padding: { left: f(14), right: f(14) }, borderRadius: f(17), alignSelf: 'center', justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.fromHexString(isMusicOn() ? '#FFB3C6' : '#FFFFFF') }}
      onMouseDown={() => {
        markUiPress()
        toggleMusic()
      }}
    >
      <Label textWrap="nowrap" value={isMusicOn() ? t('Music: on', 'Música: ligada') : t('Music: off', 'Música: desligada')} fontSize={f(16)} color={INK} />
    </UiEntity>
    <UiEntity
      uiTransform={{ height: f(38), margin: { top: f(8) }, padding: { left: f(14), right: f(14) }, borderRadius: f(19), alignSelf: 'center', justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.fromHexString('#FFD166') }}
      onMouseDown={() => {
        markUiPress()
        toggleBoard()
        panelOpen = false
      }}
    >
      <Label textWrap="nowrap" value={t("Today's top", 'Top do dia')} fontSize={f(17)} color={INK} />
    </UiEntity>
    <UiEntity
      uiTransform={{ height: f(38), margin: { top: f(8) }, padding: { left: f(14), right: f(14) }, borderRadius: f(19), alignSelf: 'center', justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.fromHexString('#FF8FAB') }}
      onMouseDown={() => {
        markUiPress()
        hud.dex = !hud.dex
        hud.board = false
        panelOpen = false
      }}
    >
      <Label textWrap="nowrap" value={`Doggidex ${stampedCount()}/${PUPS.length}`} fontSize={f(17)} color={Color4.White()} />
    </UiEntity>
    <LangToggle />
    <Label textWrap="nowrap" value={platformName() || '...'} fontSize={f(11)} color={Color4.fromHexString('#C9B8C9')} uiTransform={{ height: f(16), alignSelf: 'center', margin: { top: 4 } }} />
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

const panelLook = {
  borderRadius: 24,
  borderWidth: 4,
  borderColor: Color4.fromHexString('#FFB3C6')
}

/** Your coins, with a "+n" for a moment after you earn some. */
const CoinsBadge = (props: { b: (n: number) => number }) => {
  const b = props.b
  const offset = coins().toString().length * 15
  const gain = hud.coinGain
  return (
    <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { left: b(6), right: b(-45 + offset) } }}>
      <UiEntity uiTransform={{ width: b(26), height: b(26), margin: { right: b(5) } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/coin.png' } }} />
      <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', margin: { top: b(18), right: b(0) }}}>
        <Label textWrap="nowrap" value={String(coins())} fontSize={b(22)} color={Color4.fromHexString('#C98A12')} uiTransform={{ width: b(54), height: b(20) }} textAlign="middle-left" />
        <Label textWrap="nowrap" value={gain ? `+${gain.n}` : ''} fontSize={b(16)} color={GREEN} uiTransform={{ width: b(40), height: b(20) }} textAlign="middle-left" />
      </UiEntity>
    </UiEntity>
  )
}

/**
 * How many pups at once: − n +. Under it, why you can't have more yet: buy the next bed and bowls
 * (a button, greyed out until you can afford it), or how many stars the next pup needs.
 */
const PupsControl = (props: { b: (n: number) => number }) => {
  const b = props.b
  const n = kennels()
  const canLess = n > 1
  const canMore = n < maxPups()
  const price = placePrice()
  const needBed = n >= ownedPlaces() && ownedPlaces() < MAX_KENNELS
  const needStars = !needBed && n >= starLimit() && starLimit() < MAX_KENNELS
  const round = (kind: 'plus' | 'minus', on: boolean, key: string, go: () => void) => (
    <UiEntity
      key={key}
      uiTransform={{ width: b(30), height: b(30), borderRadius: b(15), justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.fromHexString(on ? '#FF8FAB' : '#F1E3EA') }}
      onMouseDown={() => {
        markUiPress()
        if (on) go()
      }}
    >
      <Bars kind={kind} size={b(14)} color={on ? Color4.White() : Color4.fromHexString('#D2C0CE')} />
    </UiEntity>
  )
  const afford = coins() >= price
  return (
    <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', margin: { left: b(4), right: b(4) } }}>
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
        <Label textWrap="nowrap" value={t('Pups at once', 'Filhotes')} fontSize={b(14)} color={INK} uiTransform={{ width: b(96), height: b(30) }} />
        {round('minus', canLess, 'less', () => changeWantPups(-1))}
        <Label textWrap="nowrap" value={String(n)} fontSize={b(24)} color={PINK} uiTransform={{ width: b(34), height: b(30) }} />
        {round('plus', canMore, 'more', () => changeWantPups(1))}
      </UiEntity>
      {needBed ? (
        <UiEntity
          uiTransform={{ height: b(24), margin: { top: b(3) }, padding: { left: b(10), right: b(10) }, borderRadius: b(12), flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
          uiBackground={{ color: Color4.fromHexString(afford ? '#FFD166' : '#F4ECF0') }}
          onMouseDown={() => {
            markUiPress()
            if (afford) buyPlace()
          }}
        >
          <Label textWrap="nowrap" value={t(`Buy bed + bowls`, `Comprar caminha + tigelas`)} fontSize={b(13)} color={afford ? INK : Color4.fromHexString('#B9A8B9')} uiTransform={{ height: b(22) }} />
          <UiEntity uiTransform={{ width: b(16), height: b(16), margin: { left: b(6), right: b(3) } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/coin.png' } }} />
          <Label textWrap="nowrap" value={String(price)} fontSize={b(13)} color={afford ? INK : Color4.fromHexString('#B9A8B9')} uiTransform={{ height: b(22) }} />
        </UiEntity>
      ) : needStars ? (
        <Label textWrap="nowrap" value={t(`More pups at ${starLimit() + 1} stars`, `Mais filhotes com ${starLimit() + 1} estrelas`)} fontSize={b(12)} color={PINK} uiTransform={{ height: b(24), margin: { top: b(3) } }} />
      ) : !canMore && n >= MAX_KENNELS ? (
        <Label textWrap="nowrap" value={t('A full house!', 'Casa cheia!')} fontSize={b(12)} color={PINK} uiTransform={{ height: b(24), margin: { top: b(3) } }} />
      ) : (
        <Label textWrap="nowrap" value={t('More dogs available!', 'Mais cães disponíveis!')} fontSize={b(12)} color={PINK} uiTransform={{ height: b(24), margin: { top: b(3) } }} />
      )}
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
  const acts: { id: 'Pet' | 'Sit' | 'Play' | 'Home'; label: string; col: string }[] = p.ready
    ? [{ id: 'Home', label: t('Meet the families', 'Conhecer as famílias'), col: '#FFD166' }]
    : [
        { id: 'Pet', label: t('Cuddle', 'Carinho'), col: '#FFB3C6' },
        { id: 'Sit', label: t('Sit', 'Senta'), col: '#D4C6FF' },
        ...(park ? [{ id: 'Play' as const, label: t('Ball', 'Bolinha'), col: '#FFE08A' }] : [])
      ]
  const s = pupStory(p.id, p.name, p.traitIds)
  const W = Math.min(L.aw - 24, f(L.m ? 900 : 760))
  const pic = f(L.m ? 150 : 170)
  const textW = W - pic - f(80)
  const fs = f(L.m ? 15 : 16)
  const heading = (txt: string) => <Label textWrap="nowrap" value={txt} fontSize={f(15)} color={PINK} textAlign="middle-left" uiTransform={{ width: textW, height: f(22), margin: { top: f(8) } }} />
  const para = (txt: string, h: number) => <Label value={txt} fontSize={fs} color={INK} textWrap="wrap" textAlign="top-left" uiTransform={{ width: textW, height: h }} />
  const list = (items: string[]) => para(items.length ? items.join(t(' · ', ' · ')) : t('Nothing yet!', 'Nada ainda!'), f(L.m ? 40 : 44))
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}>
      <UiEntity
        uiTransform={{ width: W, flexDirection: 'row', padding: f(20), borderRadius: f(30), borderWidth: 4, borderColor: Color4.fromHexString('#FFB3C6') }}
        uiBackground={{ color: Color4.fromHexString('#FFF8FAF7') }}
        onMouseDown={() => markUiPress()}
      >
        {/* the picture, hearts and what they need now */}
        <UiEntity uiTransform={{ width: pic + f(20), flexDirection: 'column', alignItems: 'center' }}>
          <UiEntity uiTransform={{ width: pic, height: pic }} uiBackground={{ textureMode: 'stretch', texture: { src: `assets/faces/${p.id}.png` } }} />
          <UiEntity uiTransform={{ flexDirection: 'row', margin: { top: f(8) } }}>
            {Array.from({ length: MAX_HAPPY }, (_, k) => (
              <Heart key={'h' + k} full={k < p.happy} k={0.62} />
            ))}
          </UiEntity>
          {p.needs.length ? <Label textWrap="nowrap" value={t('Needs now', 'Precisa agora')} fontSize={f(14)} color={PINK} uiTransform={{ height: f(20), margin: { top: f(10) } }} /> : null}
          <UiEntity uiTransform={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', width: pic + f(20) }}>
            {p.needs.map((n, k) => (
              <UiEntity
                key={'n' + k}
                uiTransform={{ width: f(42), height: f(42), margin: f(3) }}
                uiBackground={{ textureMode: 'stretch', texture: { src: `assets/ui/needs/${n}.png` } }}
                onMouseDown={() => {
                  markUiPress()
                  closeProfile()
                  startNeed(p.i, n)
                }}
              />
            ))}
          </UiEntity>
          {p.ready ? <Label textWrap="nowrap" value={t('Ready for a home!', 'Pronto para um lar!')} fontSize={f(15)} color={PINK} uiTransform={{ height: f(22), margin: { top: f(10) } }} /> : null}
          {/* Cuddle, Sit (Ball in the park), or Meet the families */}
          <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', margin: { top: f(12) } }}>
            {acts.map((a) => (
              <UiEntity
                key={'a' + a.id}
                uiTransform={{ width: pic + f(10), height: f(L.m ? 46 : 40), margin: { top: f(4), bottom: f(4) }, borderRadius: f(L.m ? 23 : 20), justifyContent: 'center', alignItems: 'center' }}
                uiBackground={{ color: Color4.fromHexString(a.col) }}
                onMouseDown={() => {
                  markUiPress()
                  closeProfile()
                  bioAction(p.i, a.id)
                }}
              >
                <Label textWrap="nowrap" value={a.label} fontSize={f(18)} color={INK} />
              </UiEntity>
            ))}
          </UiEntity>
        </UiEntity>
        {/* who they are */}
        <UiEntity uiTransform={{ width: textW, flexDirection: 'column', margin: { left: f(20) } }}>
          <UiEntity uiTransform={{ width: textW, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <UiEntity uiTransform={{ flexDirection: 'column' }}>
              <Label textWrap="nowrap" value={p.name} fontSize={f(30)} color={INK} textAlign="middle-left" uiTransform={{ height: f(36) }} />
              <Label textWrap="nowrap" value={`${p.breed} · ${s.age}${p.pet ? t(' · your pup', ' · seu filhote') : ''}`} fontSize={f(16)} color={PINK} textAlign="middle-left" uiTransform={{ height: f(22) }} />
            </UiEntity>
            <UiEntity
              uiTransform={{ height: f(40), padding: { left: f(16), right: f(16) }, borderRadius: f(20), justifyContent: 'center', alignItems: 'center' }}
              uiBackground={{ color: Color4.fromHexString('#FFB3C6') }}
              onMouseDown={() => {
                markUiPress()
                closeProfile()
              }}
            >
              <Label textWrap="nowrap" value={t('Close', 'Fechar')} fontSize={f(17)} color={INK} />
            </UiEntity>
          </UiEntity>
          <UiEntity uiTransform={{ flexDirection: 'row', margin: { top: f(6) } }}>
            {p.traitLabels.map((x, k) => (
              <UiEntity key={'t' + k} uiTransform={{ height: f(28), padding: { left: f(12), right: f(12) }, margin: { right: f(6) }, borderRadius: f(14), justifyContent: 'center' }} uiBackground={{ color: Color4.fromHexString('#FFE3EC') }}>
                <Label textWrap="nowrap" value={x} fontSize={f(15)} color={INK} />
              </UiEntity>
            ))}
          </UiEntity>
          {heading(t('Their story', 'A história'))}
          {para(s.origin, f(L.m ? 62 : 66))}
          {heading(t('Quirk', 'Mania'))}
          {para(s.quirk, f(L.m ? 40 : 44))}
          {heading(t('Loves', 'Adora'))}
          {list(s.loves)}
          {heading(t('Not so keen on', 'Não curte muito'))}
          {list(s.notKeen)}
          {s.fact ? heading(t('Did you know?', 'Você sabia?')) : null}
          {s.fact ? para(s.fact, f(L.m ? 40 : 44)) : null}
        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}

// ---------------------------------------------------------------- the map and the park button

/** The rooms as they sit in the building, one in each quarter (as seen from above). */
const MAP_GRID = [
  [3, 0],
  [2, 1]
]
const ROOM_TINT = ['#FFD1DC', '#BFE8F5', '#FFE7A8', '#C6EBB5']
const roomShort = (k: number) => [t('Main Room', 'Sala'), t('Bathroom', 'Banheiro'), t('School', 'Escolinha'), t('Agility', 'Agility')][k]

/** A pup's face to tap (on the map, or the park button): off you go to do what it needs. */
const MiniFace = (props: { key: string; id: string; size: number; onTap: () => void }) => (
  <UiEntity
    key={props.key}
    uiTransform={{ width: props.size, height: props.size, margin: { left: 2, right: 2 } }}
    uiBackground={{ textureMode: 'stretch', texture: { src: `assets/faces/${props.id}.png` } }}
    onMouseDown={() => {
      markUiPress()
      props.onTap()
    }}
  />
)

/**
 * The map, bottom left: the centre's four rooms, one in each quarter. The room you're in is
 * outlined; faces show which pups need something in each room (tap one to go and do it), and
 * tapping a room walks you there through the doorways. Under it, Go to Park (with the faces of
 * pups who'd love a walk), which turns into Go home up in the park.
 */
const MapPad = () => {
  const info = mapInfo()
  const tile = f(L.m ? 86 : 92)
  const th = Math.round(tile * 0.74)
  const face = f(L.m ? 28 : 26)
  const gap = 6
  const park = info.here < 0
  /*const Tile = (props: { key: string; room: number }) => {
    const k = props.room
    const here = info.here === k
    const going = info.going === k
    const faces = info.rooms[k].faces
    return (
      <UiEntity
        key={props.key}
        uiTransform={{ width: tile, height: th, margin: gap / 2, borderRadius: f(14), borderWidth: here ? 4 : going ? 3 : 2, borderColor: Color4.fromHexString(here ? '#FF5C8A' : going ? '#FFB3C6' : '#FFFFFF'), flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', padding: { top: 3, bottom: 4 } }}
        uiBackground={{ color: Color4.fromHexString(ROOM_TINT[k]) }}
        onMouseDown={() => {
          markUiPress()
          goToRoom(k)
        }}
      >
        <Label textWrap="nowrap" value={roomShort(k)} fontSize={f(13)} color={INK} uiTransform={{ height: f(17) }} />
        <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', height: face }}>
          {faces.slice(0, 3).map((x, n) => (
            <MiniFace key={'f' + n} id={x.id} size={face} onTap={() => useStation(x.kind, x.i)} />
          ))}
          {faces.length > 3 ? <Label textWrap="nowrap" value={`+${faces.length - 3}`} fontSize={f(13)} color={INK} /> : null}
          {here && !faces.length ? <Label textWrap="nowrap" value={t('You are here', 'Você está aqui')} fontSize={f(11)} color={PINK} /> : null}
        </UiEntity>
      </UiEntity>
    )
  }*/
  const bw = tile * 2 + gap * 2
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: f(14), bottom: f(L.m ? 12 : 22) }, flexDirection: 'column', alignItems: 'center' }} onMouseDown={() => markUiPress()}>
      <UiEntity
        uiTransform={{ width: bw, height: f(L.m ? 50 : 44), margin: { top: 6 }, borderRadius: f(L.m ? 25 : 22), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: Color4.White() }}
        uiBackground={{ color: Color4.fromHexString(park ? '#FFB3C6' : '#9EDFB8') }}
        onMouseDown={() => {
          markUiPress()
          if (park) goHome()
          else goToPark()
        }}
      >
        <Label textWrap="nowrap" value={park ? t('Go home', 'Voltar') : t('Go to Park', 'Ir ao Parque')} fontSize={f(18)} color={INK} />
        {!park
          ? info.walks.slice(0, 3).map((x, n) => <MiniFace key={'w' + n} id={x.id} size={f(L.m ? 30 : 28)} onTap={() => goToPark()} />)
          : null}
      </UiEntity>
    </UiEntity>
  )
}

// ---------------------------------------------------------------- play-dates with people in the park

/** Someone you tapped in the park: would they like a play-date? */
const MeetAsk = () => {
  const a = meetHud.ask
  if (!a || meetHud.intro) return null
  const btn = (label: string, yes: boolean, col: string) => (
    <UiEntity
      key={label}
      uiTransform={{ width: f(170), height: f(L.m ? 50 : 42), borderRadius: f(L.m ? 25 : 21), margin: { left: 8, right: 8 }, justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.fromHexString(col) }}
      onMouseDown={() => {
        markUiPress()
        answerMeet(yes)
      }}
    >
      <Label textWrap="nowrap" value={label} fontSize={f(20)} color={INK} />
    </UiEntity>
  )
  const W = f(500)
  return (
    <UiEntity
      uiTransform={{ positionType: 'absolute', position: { left: '50%', top: f(L.m ? 90 : 150) }, margin: { left: -W / 2 }, width: W, flexDirection: 'column', alignItems: 'center', padding: 14, borderRadius: 26, borderWidth: 4, borderColor: Color4.fromHexString('#A8E6CF') }}
      uiBackground={{ color: Color4.fromHexString('#F4FFF8F5') }}
      onMouseDown={() => markUiPress()}
    >
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
        <UiEntity uiTransform={{ width: f(64), height: f(64), margin: { right: f(12) } }} uiBackground={{ textureMode: 'stretch', texture: { src: `assets/faces/${a.breed}.png` } }} />
        <UiEntity uiTransform={{ flexDirection: 'column', width: W - f(110) }}>
          <Label textWrap="nowrap" value={t(`A play-date with ${a.dog}?`, `Um encontro com ${a.dog}?`)} fontSize={f(24)} color={INK} textAlign="middle-left" uiTransform={{ height: f(32) }} />
          <Label value={t(`${a.name} would love ${a.dog} to meet your pup. Introduce them gently!`, `${a.name} adoraria que ${a.dog} conhecesse seu filhote. Apresente os dois com calma!`)} fontSize={f(16)} color={PINK} textWrap="wrap" textAlign="top-left" uiTransform={{ width: W - f(110), height: f(44) }} />
        </UiEntity>
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'row', margin: { top: 8 } }}>
        {btn(t('Play-date!', 'Vamos!'), true, '#A8E6CF')}
        {btn(t('Not now', 'Agora não'), false, '#FFFFFF')}
      </UiEntity>
    </UiEntity>
  )
}

const MOOD_COL: Record<string, string> = { calm: '#7FD38E', unsure: '#FFC85A', stiff: '#FF7B7B', fight: '#FF5C5C' }

/**
 * The introduction: both pups' faces with how each is feeling (its body language), how close they
 * are, and the buttons: give them a moment, step closer, back off.
 */
const IntroPanel = () => {
  const it = meetHud.intro
  if (!it) return null
  const W = Math.min(L.aw - 24, f(L.m ? 900 : 760))
  const face = f(L.m ? 70 : 76)
  const col = (Math.round(W - f(150)) / 2) | 0
  const Side = (props: { key: string; d: typeof it.mine; title: string }) => (
    <UiEntity key={props.key} uiTransform={{ width: col, flexDirection: 'column', alignItems: 'center' }}>
      <UiEntity uiTransform={{ width: face, height: face }} uiBackground={{ textureMode: 'stretch', texture: { src: `assets/faces/${props.d.breed}.png` } }} />
      <Label textWrap="nowrap" value={props.title} fontSize={f(17)} color={INK} uiTransform={{ height: f(22) }} />
      <UiEntity uiTransform={{ height: f(26), padding: { left: f(10), right: f(10) }, borderRadius: f(13), justifyContent: 'center', alignItems: 'center' }} uiBackground={{ color: Color4.fromHexString(MOOD_COL[props.d.mood]) }}>
        <Label textWrap="nowrap" value={props.d.cue} fontSize={f(14)} color={INK} />
      </UiEntity>
      {/* how relaxed: a little bar */}
      <UiEntity uiTransform={{ width: col - f(40), height: f(8), margin: { top: f(6) }, borderRadius: f(4) }} uiBackground={{ color: Color4.fromHexString('#EEE3EA') }}>
        <UiEntity uiTransform={{ width: Math.max(2, Math.round((col - f(40)) * Math.min(1, props.d.calm))), height: f(8), borderRadius: f(4) }} uiBackground={{ color: Color4.fromHexString(MOOD_COL[props.d.mood]) }} />
      </UiEntity>
    </UiEntity>
  )
  const btn = (label: string, what: 'closer' | 'wait' | 'back' | 'stop', c: string, on = true) => (
    <UiEntity
      key={what}
      uiTransform={{ height: f(L.m ? 50 : 42), padding: { left: f(16), right: f(16) }, margin: { left: 6, right: 6 }, borderRadius: f(L.m ? 25 : 21), justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.fromHexString(on ? c : '#EEE6EA') }}
      onMouseDown={() => {
        markUiPress()
        introAction(what)
      }}
    >
      <Label textWrap="nowrap" value={label} fontSize={f(18)} color={on ? INK : Color4.fromHexString('#B9A8B4')} />
    </UiEntity>
  )
  const meet = it.phase === 'meet'
  return (
    <UiEntity
      uiTransform={{ positionType: 'absolute', position: { left: '50%', top: f(L.m ? 70 : 130) }, margin: { left: -W / 2 }, width: W, flexDirection: 'column', alignItems: 'center', padding: f(12), borderRadius: f(26), borderWidth: 4, borderColor: Color4.fromHexString('#A8E6CF') }}
      uiBackground={{ color: Color4.fromHexString('#F7FFFAF5') }}
      onMouseDown={() => markUiPress()}
    >
      <Label textWrap="nowrap" value={t(`Introduce ${it.mine.name} and ${it.theirs.name}`, `Apresente ${it.mine.name} e ${it.theirs.name}`)} fontSize={f(22)} color={INK} uiTransform={{ height: f(30) }} />
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { top: f(4) } }}>
        <Side key="m" d={it.mine} title={it.mine.name} />
        {/* how close they are: paw steps */}
        <UiEntity uiTransform={{ width: f(150), flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}>
          {Array.from({ length: it.steps }, (_, k) => (
            <UiEntity key={'s' + k} uiTransform={{ width: f(14), height: f(14), margin: 3, borderRadius: f(7) }} uiBackground={{ color: Color4.fromHexString(k < it.step ? '#FF8FAB' : '#EAD9E2') }} />
          ))}
        </UiEntity>
        <Side key="t" d={it.theirs} title={t(`${it.theirs.name} (${it.theirs.owner})`, `${it.theirs.name} (${it.theirs.owner})`)} />
      </UiEntity>
      {it.note ? <Label value={it.note} fontSize={f(16)} color={PINK} textWrap="wrap" uiTransform={{ width: W - f(40), height: f(42), margin: { top: f(4) } }} /> : null}
      <UiEntity uiTransform={{ flexDirection: 'row', margin: { top: f(6) } }}>
        {meet
          ? [
              btn(t('Give them a moment', 'Dar um tempinho'), 'wait', '#FFFFFF', !it.settling),
              btn(t('Step closer', 'Aproximar'), 'closer', '#A8E6CF', !it.settling),
              btn(t('Back off', 'Afastar'), 'back', '#FFE3EC', !it.settling),
              btn(t('Stop', 'Parar'), 'stop', '#FFFFFF')
            ]
          : [btn(it.phase === 'friends' ? t('Yay!', 'Oba!') : t('OK', 'OK'), 'stop', '#FFD166')]}
      </UiEntity>
    </UiEntity>
  )
}

/** The welcome tutorial's tip: a soft card across the top, under the bar, saying what to do next. */
const TipBanner = () => {
  if (!hud.tip) return null
  const w = L.m ? Math.min(L.aw - f(80) - 580, f(600)) : Math.min(L.aw - f(80), f(820))
  // desktop: just under the top bar; phones: top right, beside the menu pill (the pup's name tag
  // has the bottom)
  const k = Math.min(1, (L.aw - 40) / TOPBAR_W)
  const half = Math.max(L.w / 2 - L.il, (TOPBAR_W * k) / 2 + 12)
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: L.m ? { top: 10, right: f(80) } : { top: f(104), left: 0 }, width: L.m ? w : half * 2, flexDirection: 'row', justifyContent: 'center' }}>
      <UiEntity
        uiTransform={{ width: w, minHeight: f(58), flexDirection: 'row', alignItems: 'center', padding: { left: f(14), right: f(18), top: f(8), bottom: f(8) }, borderRadius: f(29), borderWidth: 3, borderColor: Color4.fromHexString('#FF8FAB') }}
        uiBackground={{ color: Color4.fromHexString('#FFF4F7') }}
      >
        <UiEntity uiTransform={{ width: f(40), height: f(40), margin: { right: f(12) } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/needs/Walk.png' } }} />
        <Label value={hud.tip} fontSize={f(L.m ? 17 : 19)} color={INK} textWrap="wrap" textAlign="middle-left" uiTransform={{ width: w - f(90), minHeight: f(40) }} />
      </UiEntity>
    </UiEntity>
  )
}

/**
 * A little paw print drawn from circles (like Bars, it doesn't depend on the font or on an image
 * file). Used as the Doggidex icon. To use your own picture instead, swap the body of this
 * component for a UiEntity with uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/dex.png' } }}.
 */
const PawIcon = (props: { size: number; color: Color4 }) => {
  const z = props.size
  const d = Math.round(z * 0.24)
  const dot = (key: string, left: number, top: number) => (
    <UiEntity
      key={key}
      uiTransform={{ positionType: 'absolute', position: { left: Math.round(left * z), top: Math.round(top * z) }, width: d, height: d, borderRadius: d / 2 }}
      uiBackground={{ color: props.color }}
    />
  )
  return (
    <UiEntity uiTransform={{ width: z, height: z }}>
      {dot('t1', 0.0, 0.34)}
      {dot('t2', 0.2, 0.1)}
      {dot('t3', 0.56, 0.1)}
      {dot('t4', 0.76, 0.34)}
      <UiEntity
        uiTransform={{ positionType: 'absolute', position: { left: Math.round(z * 0.22), top: Math.round(z * 0.5) }, width: Math.round(z * 0.56), height: Math.round(z * 0.46), borderRadius: Math.round(z * 0.23) }}
        uiBackground={{ color: props.color }}
      />
    </UiEntity>
  )
}

/** Desktop: is the burger menu (music, today's top, language) open? */
let burgerOpen = false
/** Dev/tests (the UI previewer): open or close the burger menu. */
export function devOpenBurger(open = true) {
  burgerOpen = open
}

const FLAG = { pt: 'assets/ui/flag_br.png', en: 'assets/ui/flag_gb.png' }

// a language button: flag + code
const langBtn = (l: 'pt' | 'en') => (
  <UiEntity
    key={'lang' + l}
    uiTransform={{ width: f(84), height: f(38), borderRadius: f(19), margin: { left: f(3), right: f(3) }, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}
    uiBackground={{ color: Color4.fromHexString(getLang() === l ? '#FFB3C6' : '#FFFFFF') }}
    onMouseDown={() => {
      markUiPress()
      chooseLang(l)
    }}
  >
    <UiEntity
      uiTransform={{ width: f(26), height: f(17), margin: { right: f(6) }, borderRadius: f(3) }}
      uiBackground={{ textureMode: 'stretch', texture: { src: FLAG[l] } }}
    />
    <Label textWrap="nowrap" value={l.toUpperCase()} fontSize={f(16)} color={INK} />
  </UiEntity>
)

/** How wide the desktop top bar is at full size (it shrinks to fit a narrow window). */
const TOPBAR_W = 1120

/**
 * Desktop: the centre's stats as one bar across the top. The star rating, the three totals, pups
 * and coins, then the Doggidex (a paw icon) and a burger button. The burger opens a small menu
 * underneath with music, today's top and the language.
 */
const TopBar = () => {
  const k = Math.min(1, (L.aw - 40) / TOPBAR_W)
  const b = (n: number) => Math.round(n * k)
  const divider = (key: string) => <UiEntity key={key} uiTransform={{ width: 2, height: b(44), margin: { left: b(14), right: b(14) } }} uiBackground={{ color: Color4.fromHexString('#FFB3C6') }} />
  const stat = (key: string, label: string, value: number) => (
    <UiEntity key={key} uiTransform={{ width: b(80), flexDirection: 'column', alignItems: 'center' }}>
      <Label textWrap="nowrap" value={String(value)} fontSize={b(26)} color={PINK} uiTransform={{ height: b(30) }} />
      <Label textWrap="nowrap" value={label} fontSize={b(14)} color={INK} uiTransform={{ height: b(18) }} />
    </UiEntity>
  )
  const pill = (key: string, label: string, w: number, bg: string, ink: Color4, go: () => void) => (
    <UiEntity
      key={key}
      uiTransform={{ width: b(w), height: b(38), borderRadius: b(19), margin: { left: b(4), right: b(4) }, justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.fromHexString(bg) }}
      onMouseDown={() => {
        markUiPress()
        go()
      }}
    >
      <Label textWrap="nowrap" value={label} fontSize={b(16)} color={ink} />
    </UiEntity>
  )
  const kennelLine = t('Centre rating', 'Nota do centro')
  // a round icon button on the bar (the Doggidex paw and the burger)
  const roundBtn = (key: string, bg: string, go: () => void, icon: any) => (
    <UiEntity
      key={key}
      uiTransform={{ width: b(40), height: b(40), borderRadius: b(20), margin: { left: b(5), right: b(5) }, justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.fromHexString(bg) }}
      onMouseDown={() => {
        markUiPress()
        go()
      }}
    >
      {icon}
    </UiEntity>
  )
  // a full-width row in the burger menu
  const menuRow = (key: string, label: string, bg: string, go: () => void) => (
    <UiEntity
      key={key}
      uiTransform={{ width: b(186), height: b(40), margin: { top: b(6) }, borderRadius: b(20), justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.fromHexString(bg) }}
      onMouseDown={() => {
        markUiPress()
        go()
      }}
    >
      <Label textWrap="nowrap" value={label} fontSize={b(16)} color={INK} />
    </UiEntity>
  )
  const half = Math.max(L.w / 2 - L.il, (TOPBAR_W * k) / 2 + 12)
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 14, left: 0 }, width: half * 2, flexDirection: 'row', justifyContent: 'center' }}>
      {/* the bar, with the burger's menu hanging under its right-hand end */}
      <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'flex-end' }}>
      <UiEntity
        uiTransform={{ height: b(76), flexDirection: 'row', alignItems: 'center', padding: { left: b(22), right: b(18) }, ...panelLook, borderRadius: b(38) }}
        uiBackground={{ color: SOFT }}
        onMouseDown={() => markUiPress()}
      >
        {/* where you are, and how the centre is doing */}
        <UiEntity uiTransform={{ width: b(125), flexDirection: 'column', alignItems: 'center' }}>
          <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
            {/*<Label textWrap="nowrap" value={hud.room} fontSize={b(20)} color={PINK} uiTransform={{ height: b(28), margin: { right: b(8) } }} />*/}
            <Stars rating={profile.rating} size={b(22)} />
          </UiEntity>
          <Label textWrap="nowrap" value={kennelLine} fontSize={b(13)} color={INK} uiTransform={{ height: b(18) }} />
        </UiEntity>
        {divider('d1')}
        {stat('arrived', t('Arrived', 'Chegaram'), hud.arrived)}
        {stat('adopted', t('Adopted', 'Adotados'), hud.adopted)}
        {stat('returned', t('Came back', 'Voltaram'), hud.returned)}
        {divider('d2')}
        <PupsControl b={b} />
        {divider('d3')}
        <CoinsBadge b={b} />
        {divider('d4')}
        {/* the Doggidex, as a paw icon */}
        {roundBtn('dex', '#FF8FAB', () => {
          hud.dex = !hud.dex
          hud.board = false
          burgerOpen = false
        }, <PawIcon size={b(22)} color={Color4.White()} />)}
        {/* the burger: music, today's top and the language live behind it */}
        {roundBtn('burger', burgerOpen ? '#FF8FAB' : '#FFFFFF', () => {
          burgerOpen = !burgerOpen
        }, <Bars kind={burgerOpen ? 'fold' : 'menu'} size={b(18)} color={burgerOpen ? Color4.White() : INK} />)}
      </UiEntity>
      {burgerOpen ? (
        <UiEntity
          uiTransform={{ width: b(210), flexDirection: 'column', alignItems: 'center', margin: { top: b(8), right: b(10) }, padding: { top: b(4), bottom: b(12), left: b(12), right: b(12) }, ...panelLook, borderRadius: b(26) }}
          uiBackground={{ color: SOFT }}
          onMouseDown={() => markUiPress()}
        >
          {menuRow('music', isMusicOn() ? t('Music: on', 'Música: ligada') : t('Music: off', 'Música: desligada'), isMusicOn() ? '#FFB3C6' : '#FFFFFF', toggleMusic)}
          {menuRow('board', t("Today's top", 'Top do dia'), '#FFD166', () => {
            burgerOpen = false
            toggleBoard()
          })}
          <UiEntity uiTransform={{ flexDirection: 'row', margin: { top: b(2) } }}>
            {(['pt', 'en'] as const).map(langBtn)}
          </UiEntity>
        </UiEntity>
      ) : null}
      </UiEntity>
    </UiEntity>
  )
}

const Counters = () => {
  if (hud.dex || hud.board || hud.match) {
    burgerOpen = false
    return null
  }
  if (!L.m) return <TopBar />
  // phones: a little pill in the top corner (room and stars); tap it for the full panel. It steps
  // aside while a mini game, the Doggidex or the home cards have the screen.
  if (hud.mini || hud.dex || hud.board || hud.match) return null
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 12, top: 10 }, flexDirection: 'column', alignItems: 'flex-start' }}>
      <UiEntity
        uiTransform={{ flexDirection: 'row', alignItems: 'center', height: f(48), padding: { left: f(16), right: f(10) }, ...panelLook, borderRadius: f(24) }}
        uiBackground={{ color: SOFT }}
        onMouseDown={() => {
          markUiPress()
          panelOpen = !panelOpen
          // (the pup's menu folds away, so the two don't sit on top of each other)
          if (panelOpen) hud.menu = false
        }}
      >
        <Label textWrap="nowrap" value={hud.room} fontSize={f(18)} color={PINK} uiTransform={{ margin: { right: f(8) } }} />
        <Stars rating={profile.rating} size={f(20)} />
        <UiEntity
          uiTransform={{ width: f(36), height: f(36), borderRadius: f(18), margin: { left: f(10) }, justifyContent: 'center', alignItems: 'center' }}
          uiBackground={{ color: Color4.fromHexString(panelOpen ? '#FF8FAB' : '#FFFFFF') }}
        >
          <Bars kind={panelOpen ? 'fold' : 'menu'} size={f(18)} color={panelOpen ? Color4.White() : INK} />
        </UiEntity>
      </UiEntity>
      {panelOpen ? (
        <UiEntity
          uiTransform={{ flexDirection: 'column', margin: { top: 8 }, padding: { top: 8, bottom: 12, left: 18, right: 18 }, ...panelLook }}
          uiBackground={{ color: SOFT }}
          onMouseDown={() => markUiPress()}
        >
          <PanelBody />
        </UiEntity>
      ) : null}
    </UiEntity>
  )
}

/** The zoom wheel on the right-hand edge: tap a notch to jump there, tap + or −, or press and slide. */
const ZoomWheel = () => {
  const z = getZoom()
  if (z.locked || hud.match || hud.dex || hud.board) return null
  const notchH = f(L.m ? 30 : 22)
  const btn = (kind: 'plus' | 'minus', to: number, key: string) => (
    <UiEntity
      key={key}
      uiTransform={{ width: f(44), height: f(44), borderRadius: f(22), justifyContent: 'center', alignItems: 'center', margin: { top: 4, bottom: 4 } }}
      uiBackground={{ color: Color4.fromHexString('#FFB3C6') }}
      onMouseDown={() => {
        grabZoomWheel()
        setZoom(to)
      }}
    >
      <Bars kind={kind} size={f(18)} color={INK} />
    </UiEntity>
  )
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { right: 14, top: '50%' },
        margin: { top: -(z.levels * notchH + f(44) * 2 + 40) / 2 },
        width: f(56),
        flexDirection: 'column',
        alignItems: 'center',
        padding: { top: 6, bottom: 6 },
        borderRadius: f(28),
        borderWidth: 3,
        borderColor: Color4.fromHexString('#FFB3C6')
      }}
      uiBackground={{ color: Color4.fromHexString('#FFF3F7DD') }}
    >
      {btn('plus', z.level - 1, 'zin')}
      {/* the track: a notch per zoom step (closest at the top), and a pink thumb that glides along it */}
      <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center' }}>
        {Array.from({ length: z.levels }, (_, i) => (
          <UiEntity
            key={'zn' + i}
            uiTransform={{ width: f(44), height: notchH, justifyContent: 'center', alignItems: 'center' }}
            uiBackground={{ color: Color4.create(1, 1, 1, 0.01) }}
            onMouseDown={() => {
              grabZoomWheel()
              setZoom(i)
            }}
          >
            <UiEntity uiTransform={{ width: f(10), height: f(10), borderRadius: f(5) }} uiBackground={{ color: Color4.fromHexString('#E6C9D5') }} />
          </UiEntity>
        ))}
        <UiEntity
          uiTransform={{ positionType: 'absolute', position: { top: z.value * notchH + (notchH - f(22)) / 2, left: (f(44) - f(22)) / 2 }, width: f(22), height: f(22), borderRadius: f(11) }}
          uiBackground={{ color: Color4.fromHexString('#FF5C8A') }}
        />
      </UiEntity>
      {btn('minus', z.level + 1, 'zout')}
    </UiEntity>
  )
}

/** Wide enough for the row of buttons (the kitchen has five). */
function panelW(m: { buttons?: string[] }) {
  const n = m.buttons?.length ?? 0
  return Math.min(L.aw - 24, Math.max(f(460), n > 3 ? n * f(112) + 40 : 0))
}

const GREEN = Color4.fromHexString('#2FA84F')

/** "Favourite: Kibble, Rice and Chicken", each food turning green (with a tick) once it's in the pot. */
const RecipeLine = (props: { items: { name: string; done: boolean }[] }) => {
  const n = props.items.length
  const size = f(18)
  // a width for each word, from its length (labels without one get squeezed and wrap mid-word)
  const wide = (text: string) => Math.ceil(text.length * size * 0.56) + 6
  const parts: { text: string; color: Color4; key: string; tick?: boolean }[] = [{ text: t('Favourite:', 'Favorito:'), color: INK, key: 'fav' }]
  props.items.forEach((it, i) => {
    const comma = i < n - 2 ? ',' : ''
    parts.push({ text: it.name + comma, color: it.done ? GREEN : PINK, key: 'f' + i, tick: it.done })
    if (i === n - 2) parts.push({ text: t('and', 'e'), color: PINK, key: 'a' + i })
  })
  return (
    <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', margin: { top: 2 } }}>
      {parts.map((p) => (
        <UiEntity key={p.key} uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { left: 2, right: 2 } }}>
          {p.tick ? <UiEntity uiTransform={{ width: f(16), height: f(16), margin: { right: 3 } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/tick.png' } }} /> : null}
          <Label textWrap="nowrap" value={p.text} fontSize={size} color={p.color} uiTransform={{ width: wide(p.text), height: f(26) }} />
        </UiEntity>
      ))}
    </UiEntity>
  )
}

/** The mini games (bath, lessons, cooking): what step you're on, what to tap, and progress bubbles. */
const MiniPanel = () => {
  const m = hud.mini
  if (!m || hud.dex || hud.board) return null
  const many = (m.buttons?.length ?? 0) > 3
  const dots = Array.from({ length: m.total }, (_, i) => i < m.done)
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: '50%', top: 24 },
        margin: { left: -panelW(m) / 2 },
        width: panelW(m),
        flexDirection: 'column',
        alignItems: 'center',
        padding: { top: 10, bottom: 12, left: 16, right: 16 },
        borderRadius: f(26),
        borderWidth: 4,
        borderColor: Color4.fromHexString('#9EDCF0')
      }}
      uiBackground={{ color: Color4.fromHexString('#EAF8FFEE') }}
    >
      <Label textWrap="nowrap" value={m.title} fontSize={f(28)} color={INK} uiTransform={{ height: f(36) }} />
      {hud.fp ? (
        // step back to the room view (or back into first person)
        <UiEntity
          uiTransform={{ positionType: 'absolute', position: { right: 12, top: 10 }, width: f(118), height: f(34), borderRadius: f(17), justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: Color4.fromHexString('#9EDCF0') }}
          uiBackground={{ color: Color4.White() }}
          onMouseDown={() => {
            markUiPress()
            toggleFirstPerson()
          }}
        >
          <Label textWrap="nowrap" value={hud.fp === 'on' ? t('Room view', 'Vista da sala') : t('Close up', 'De perto')} fontSize={f(14)} color={INK} />
        </UiEntity>
      ) : null}
      {m.hint ? <Label value={m.hint} fontSize={f(18)} color={PINK} textWrap="wrap" uiTransform={{ width: panelW(m) - 40, minHeight: f(26) }} /> : null}
      {m.recipe ? <RecipeLine items={m.recipe} /> : null}
      {m.total ? (
        <UiEntity uiTransform={{ flexDirection: 'row', margin: { top: 6 } }}>
          {dots.map((on, i) => (
            <UiEntity
              key={'d' + i}
              uiTransform={{ width: f(26), height: f(26), borderRadius: f(13), margin: { left: 4, right: 4 }, borderWidth: 3, borderColor: Color4.fromHexString('#9EDCF0') }}
              uiBackground={{ color: on ? Color4.fromHexString('#7FC8F8') : Color4.White() }}
            />
          ))}
        </UiEntity>
      ) : null}
      {m.buttons ? (
        <UiEntity uiTransform={{ flexDirection: 'row', margin: { top: 8 } }}>
          {m.buttons.map((b) => (
            <UiEntity
              key={'b' + b}
              uiTransform={{ width: many ? f(104) : f(130), height: f(L.m ? 52 : 44), borderRadius: f(L.m ? 26 : 22), margin: { left: many ? 4 : 8, right: many ? 4 : 8 }, justifyContent: 'center', alignItems: 'center' }}
              uiBackground={{ color: Color4.fromHexString(b === 'Treat' ? '#FFE29A' : '#FFB3C6') }}
              onMouseDown={() => {
                markUiPress()
                miniButton(b)
              }}
            >
              <Label
                textWrap="nowrap"
                value={MINI_PT[b] ? t(b, MINI_PT[b]) : b}
                fontSize={(MINI_PT[b] ? t(b, MINI_PT[b]) : b).length > 8 ? f(many ? 16 : 19) : f(many ? 19 : 22)}
                color={INK}
                uiTransform={{ width: many ? f(104) : f(130), height: f(L.m ? 52 : 44) }}
              />
            </UiEntity>
          ))}
        </UiEntity>
      ) : null}
    </UiEntity>
  )
}

/** The Doggidex: a two-page book of every breed. Stamped breeds show in colour with a count. */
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
const DexCard = (props: { key: string; n: number; id: string; name: string; c: number }) => {
  const count = book[props.id] ?? 0
  const got = count > 0
  const c = props.c
  const r = (n: number) => Math.round(n * c)
  return (
    <UiEntity
      key={props.key}
      uiTransform={{ width: r(154), height: r(184), margin: 5, flexDirection: 'column', alignItems: 'center', borderRadius: r(18), borderWidth: 3, borderColor: Color4.fromHexString(got ? '#FFB3C6' : '#EFE2E8') }}
      uiBackground={{ color: Color4.fromHexString(got ? '#FFFFFF' : '#FBF6F8') }}
    >
      <Label textWrap="nowrap" value={`No. ${String(props.n).padStart(2, '0')}`} fontSize={r(L.m ? 14 : 12)} color={Color4.fromHexString('#B39CB0')} uiTransform={{ height: r(18), alignSelf: 'flex-start', margin: { left: r(10), top: 4 } }} />
      <UiEntity
        uiTransform={{ width: r(116), height: r(116) }}
        uiBackground={{ textureMode: 'stretch', texture: { src: `assets/dex/${props.id}${got ? '' : '_shadow'}.png` } }}
      />
      <Label value={got ? props.name : '???'} fontSize={r(L.m ? 15 : 13)} color={got ? INK : Color4.fromHexString('#B39CB0')} textWrap="wrap" uiTransform={{ width: r(140), height: r(36) }} />
      {got ? (
        <UiEntity
          uiTransform={{ positionType: 'absolute', position: { right: r(6), top: r(6) }, width: r(40), height: r(40), borderRadius: r(20), justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: Color4.White() }}
          uiBackground={{ color: Color4.fromHexString('#FF8FAB') }}
        >
          <Label textWrap="nowrap" value={`x${count}`} fontSize={r(L.m ? 17 : 15)} color={Color4.White()} />
        </UiEntity>
      ) : null}
    </UiEntity>
  )
}

// ---------------------------------------------------------------- admin tools (admin.ts)

let adminOpen = false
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
      <Label textWrap="nowrap" value="Admin" fontSize={f(16)} color={Color4.White()} />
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
      uiTransform={{ width: '100%', height: f(44), margin: { top: f(6) }, borderRadius: f(22), justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.fromHexString(bg) }}
      onMouseDown={() => {
        markUiPress()
        go()
      }}
    >
      <Label textWrap="nowrap" value={label} fontSize={f(17)} color={ink} />
    </UiEntity>
  )
  return (
    <UiEntity
      uiTransform={{ positionType: 'absolute', position: { bottom: f(L.m ? 12 : 16), right: f(L.m ? 12 : 16) }, width: W, flexDirection: 'column', alignItems: 'center', padding: f(16), borderRadius: f(24), borderWidth: 3, borderColor: Color4.fromHexString('#6B5A7A') }}
      uiBackground={{ color: Color4.fromHexString('#2E2640F2') }}
      onMouseDown={() => markUiPress()}
    >
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Label textWrap="nowrap" value="Admin" fontSize={f(22)} color={Color4.White()} textAlign="middle-left" uiTransform={{ height: f(30) }} />
        <UiEntity
          uiTransform={{ height: f(32), padding: { left: f(12), right: f(12) }, borderRadius: f(16), justifyContent: 'center', alignItems: 'center' }}
          uiBackground={{ color: Color4.fromHexString('#5B4E70') }}
          onMouseDown={() => {
            markUiPress()
            adminOpen = false
            resetArmedAt = -1
          }}
        >
          <Label textWrap="nowrap" value="Close" fontSize={f(15)} color={Color4.White()} />
        </UiEntity>
      </UiEntity>
      <Label textWrap="nowrap" value="Just you" fontSize={f(14)} color={Color4.fromHexString('#BBAFD0')} textAlign="middle-left" uiTransform={{ width: '100%', height: f(22), margin: { top: f(8) } }} />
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
      <Label textWrap="nowrap" value="Everyone (the server)" fontSize={f(14)} color={Color4.fromHexString('#BBAFD0')} textAlign="middle-left" uiTransform={{ width: '100%', height: f(22), margin: { top: f(10) } }} />
      {btn('board', "Clear today's leaderboard", '#5B4E70', () => sendClearBoard())}
      {btn('reset', armed ? 'Tap again to reset EVERYONE' : 'Reset the server', armed ? '#E04050' : '#8C2F3C', () => {
        if (armed) {
          resetArmedAt = -1
          sendServerReset()
        } else resetArmedAt = Date.now()
      })}
      {adminNote.text ? <Label value={adminNote.text} fontSize={f(14)} color={Color4.fromHexString('#FFD6E0')} textWrap="wrap" uiTransform={{ width: '100%', height: f(40), margin: { top: f(8) } }} /> : null}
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

const MEDALS = ['#FFC93C', '#C9CED6', '#E0A46B']

/** The daily leaderboard: today's top pup finders, with your own place. */
const BoardPanel = () => {
  const W = f(L.m ? 620 : 600)
  const b = board && board.day === boardDay() ? board : null
  const rows = b ? b.top : []
  const youOnTop = rows.some(isMe)
  // rows shrink to fit a short screen (phones): heading, up to ten rows and your own row
  const lines = Math.max(1, rows.length) + (youOnTop ? 0 : 1)
  const rowH = Math.max(26, Math.min(f(42), Math.floor((L.ah - f(150)) / lines) - 4))
  const fs = Math.round(rowH * 0.45)
  const H = f(110) + lines * (rowH + 4) + f(20)
  const row = (r: BoardRow, key: string) => {
    const me = isMe(r)
    return (
      <UiEntity
        key={key}
        uiTransform={{ width: '100%', height: rowH, flexDirection: 'row', alignItems: 'center', padding: { left: f(10), right: f(16) }, margin: { top: 2, bottom: 2 }, borderRadius: rowH / 2 }}
        uiBackground={{ color: Color4.fromHexString(me ? '#FFD6E0' : '#FFFFFF') }}
      >
        <UiEntity uiTransform={{ width: rowH - 10, height: rowH - 10, borderRadius: (rowH - 10) / 2, justifyContent: 'center', alignItems: 'center', margin: { right: f(12) } }} uiBackground={{ color: Color4.fromHexString(MEDALS[r.rank - 1] ?? '#F4ECF0') }}>
          <Label textWrap="nowrap" value={String(r.rank)} fontSize={Math.round(fs * 0.85)} color={INK} />
        </UiEntity>
        <Label textWrap="nowrap" value={(r.name || t('Guest', 'Visitante')) + (me ? t(' (you)', ' (você)') : '')} fontSize={fs} color={INK} textAlign="middle-left" uiTransform={{ width: W - f(44) - f(26) - (rowH - 10) - f(12) - f(130), height: rowH }} />
        <Label textWrap="nowrap" value={r.homes === 1 ? t('1 home', '1 lar') : t(`${r.homes} homes`, `${r.homes} lares`)} fontSize={fs} color={PINK} textAlign="middle-right" uiTransform={{ width: f(120), height: rowH }} />
      </UiEntity>
    )
  }
  const mineToday = myHomesToday()
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: '50%', top: '50%' },
        margin: { left: -W / 2, top: -H / 2 },
        width: W,
        flexDirection: 'column',
        alignItems: 'center',
        padding: { left: f(22), right: f(22), top: f(16), bottom: f(18) },
        borderRadius: f(34),
        borderWidth: 6,
        borderColor: Color4.fromHexString('#FFD166')
      }}
      uiBackground={{ color: Color4.fromHexString('#FFFBEFF5') }}
      onMouseDown={() => markUiPress()}
    >
      <UiEntity uiTransform={{ width: '100%', height: f(60), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <UiEntity uiTransform={{ flexDirection: 'column' }}>
          <Label textWrap="nowrap" value={t("Today's top homes", 'Mais lares hoje')} fontSize={f(30)} color={INK} textAlign="middle-left" uiTransform={{ height: f(36) }} />
          <Label textWrap="nowrap" value={t('Pups found a forever home today. A new board every day!', 'Filhotes que acharam um lar hoje. Um quadro novo todo dia!')} fontSize={f(15)} color={PINK} textAlign="middle-left" uiTransform={{ height: f(20) }} />
        </UiEntity>
        <UiEntity
          uiTransform={{ width: f(100), height: f(42), borderRadius: f(21), justifyContent: 'center', alignItems: 'center' }}
          uiBackground={{ color: Color4.fromHexString('#FFD166') }}
          onMouseDown={() => {
            markUiPress()
            hud.board = false
          }}
        >
          <Label textWrap="nowrap" value={t('Close', 'Fechar')} fontSize={f(17)} color={INK} />
        </UiEntity>
      </UiEntity>
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', margin: { top: f(10) } }}>
        {!b ? (
          <Label textWrap="nowrap" value={t('Fetching the board...', 'Buscando o quadro...')} fontSize={f(18)} color={INK} uiTransform={{ height: rowH, alignSelf: 'center' }} />
        ) : rows.length === 0 ? (
          <Label textWrap="nowrap" value={t('No homes found yet today. Be the first!', 'Nenhum lar encontrado hoje ainda. Seja o primeiro!')} fontSize={f(18)} color={INK} uiTransform={{ height: rowH, alignSelf: 'center' }} />
        ) : (
          rows.map((r, i) => row(r, 'r' + i))
        )}
      </UiEntity>
      {b && !youOnTop ? (
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', margin: { top: f(8) } }}>
          <UiEntity uiTransform={{ width: '100%', height: 2, margin: { bottom: f(6) } }} uiBackground={{ color: Color4.fromHexString('#FFD166') }} />
          {b.you ? (
            row(b.you, 'you')
          ) : (
            <Label
              textWrap="nowrap"
              value={mineToday ? t(`You: ${mineToday} today`, `Você: ${mineToday} hoje`) : t('Find a pup a home to get on the board!', 'Encontre um lar para um filhote e entre no quadro!')}
              fontSize={f(17)}
              color={INK}
              uiTransform={{ height: rowH, alignSelf: 'center' }}
            />
          )}
        </UiEntity>
      ) : null}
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
  const headH = f(56)
  const navH = f(44)
  const bookH = headH + dl.rows * (Math.round(184 * dl.c) + 10) + navH + 80
  const navBtn = (label: string, key: string, on: boolean, go: () => void) => (
    <UiEntity
      key={key}
      uiTransform={{ width: f(130), height: navH, borderRadius: navH / 2, margin: { left: 10, right: 10 }, justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.fromHexString(on ? '#FFB3C6' : '#F4ECF0') }}
      onMouseDown={() => {
        markUiPress()
        if (on) go()
      }}
    >
      <Label textWrap="nowrap" value={label} fontSize={f(18)} color={on ? INK : Color4.fromHexString('#C9B8C9')} />
    </UiEntity>
  )
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: '50%', top: '50%' },
        margin: { left: -bookW / 2, top: -bookH / 2 },
        width: bookW,
        height: bookH,
        flexDirection: 'column',
        alignItems: 'center',
        padding: 16,
        borderRadius: f(34),
        borderWidth: 6,
        borderColor: Color4.fromHexString('#FFB3C6')
      }}
      uiBackground={{ color: Color4.fromHexString('#FFF8ECF5') }}
      onMouseDown={() => markUiPress()}
    >
      <UiEntity uiTransform={{ width: '100%', height: headH, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: { left: 16, right: 6 } }}>
        <UiEntity uiTransform={{ flexDirection: 'column' }}>
          <Label textWrap="nowrap" value="Doggidex" fontSize={f(34)} color={INK} textAlign="middle-left" uiTransform={{ height: f(38) }} />
          <Label textWrap="nowrap" value={t(`${stampedCount()} of ${PUPS.length} breeds stamped`, `${stampedCount()} de ${PUPS.length} raças carimbadas`)} fontSize={f(16)} color={PINK} textAlign="middle-left" uiTransform={{ height: f(20) }} />
        </UiEntity>
        <UiEntity
          uiTransform={{ width: f(110), height: f(44), borderRadius: f(22), justifyContent: 'center', alignItems: 'center' }}
          uiBackground={{ color: Color4.fromHexString('#FFB3C6') }}
          onMouseDown={() => {
            markUiPress()
            hud.dex = false
          }}
        >
          <Label textWrap="nowrap" value={t('Close', 'Fechar')} fontSize={f(18)} color={INK} />
        </UiEntity>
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
      <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: 14 }, flexDirection: 'row', alignItems: 'center' }}>
        {navBtn(t('Previous', 'Anterior'), 'prev', page > 0, () => (hud.dexPage = page - 1))}
        <Label textWrap="nowrap" value={t(`Page ${page + 1} of ${pages}`, `Página ${page + 1} de ${pages}`)} fontSize={f(16)} color={INK} uiTransform={{ width: f(130), height: navH }} />
        {navBtn(t('Next', 'Próxima'), 'next', page < pages - 1, () => (hud.dexPage = page + 1))}
      </UiEntity>
    </UiEntity>
  )
}

/** A fresh stamp: pops up for a few seconds after a match sticks. */
const StampToast = () => {
  const st = hud.stamp
  if (!st) return null
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: '50%', top: f(150) },
        margin: { left: -f(460) / 2 },
        width: f(460),
        height: f(136),
        flexDirection: 'row',
        alignItems: 'center',
        padding: 10,
        borderRadius: f(26),
        borderWidth: 4,
        borderColor: Color4.fromHexString('#FF8FAB')
      }}
      uiBackground={{ color: Color4.fromHexString('#FFF8ECF5') }}
    >
      <UiEntity uiTransform={{ width: f(100), height: f(100) }} uiBackground={{ textureMode: 'stretch', texture: { src: `assets/dex/${st.id}.png` } }} />
      <UiEntity uiTransform={{ flexDirection: 'column', margin: { left: 12 }, width: f(320) }}>
        <Label textWrap="nowrap" value={st.isNew ? t('New Doggidex stamp!', 'Carimbo novo no Doggidex!') : t('Doggidex stamp', 'Carimbo no Doggidex')} fontSize={f(24)} color={PINK} textAlign="middle-left" uiTransform={{ height: f(32) }} />
        <Label textWrap="nowrap" value={st.breed} fontSize={f(20)} color={INK} textAlign="middle-left" uiTransform={{ height: f(28) }} />
        <Label textWrap="nowrap" value={st.isNew ? t(`${stampedCount()} of ${PUPS.length} breeds`, `${stampedCount()} de ${PUPS.length} raças`) : t(`${st.count} homed so far`, `${st.count} com lar até agora`)} fontSize={f(16)} color={INK} textAlign="middle-left" uiTransform={{ height: f(22) }} />
        {st.rating > 0 ? (
          <Label textWrap="nowrap" value={st.rating >= 0.5 ? t('Centre rating +half a star', 'Nota do centro +meia estrela') : t('Centre rating +a quarter star', 'Nota do centro +um quarto de estrela')} fontSize={f(15)} color={Color4.fromHexString('#E0962A')} textAlign="middle-left" uiTransform={{ height: f(20) }} />
        ) : null}
      </UiEntity>
    </UiEntity>
  )
}

/** Another player's pup would like a play-date with yours. */
const PlayAsk = () => {
  const a = parkHud.ask
  if (!a) return null
  const btn = (label: string, yes: boolean, col: string) => (
    <UiEntity
      key={label}
      uiTransform={{ width: f(150), height: f(L.m ? 50 : 42), borderRadius: f(L.m ? 25 : 21), margin: { left: 8, right: 8 }, justifyContent: 'center', alignItems: 'center' }}
      uiBackground={{ color: Color4.fromHexString(col) }}
      onMouseDown={() => {
        markUiPress()
        answerPlaydate(yes)
      }}
    >
      <Label textWrap="nowrap" value={label} fontSize={f(20)} color={INK} />
    </UiEntity>
  )
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: '50%', top: f(150) },
        margin: { left: -f(480) / 2 },
        width: f(480),
        flexDirection: 'column',
        alignItems: 'center',
        padding: 14,
        borderRadius: 26,
        borderWidth: 4,
        borderColor: Color4.fromHexString('#A8E6CF')
      }}
      uiBackground={{ color: Color4.fromHexString('#F4FFF8F5') }}
      onMouseDown={() => markUiPress()}
    >
      <Label textWrap="nowrap" value={t('Play-date?', 'Encontro no parque?')} fontSize={f(26)} color={INK} uiTransform={{ height: f(34) }} />
      <Label value={t(`${a.fromName}'s pup ${a.pup} wants to play with ${a.theirPup}!`, `${a.pup}, de ${a.fromName}, quer brincar com ${a.theirPup}!`)} fontSize={f(17)} color={PINK} textWrap="wrap" uiTransform={{ width: f(440), height: f(48) }} />
      <UiEntity uiTransform={{ flexDirection: 'row', margin: { top: 6 } }}>
        {btn(t('Yes!', 'Sim!'), true, '#A8E6CF')}
        {btn(t('Not now', 'Agora não'), false, '#FFFFFF')}
      </UiEntity>
    </UiEntity>
  )
}

/** The selected pup's happiness, shown along the bottom once you click a pup. */
const Happiness = () => (
  <UiEntity
    uiTransform={{
      // along the bottom (phones too, where it's easy to read at a glance); tap it for the pup's profile
      flexDirection: 'row',
      alignItems: 'center',
      padding: { top: 8, bottom: 8, left: f(28), right: f(28) },
      borderRadius: f(30),
      borderWidth: 4,
      borderColor: Color4.fromHexString('#FFB3C6')
    }}
    uiBackground={{ color: SOFT }}
    onMouseDown={() => {
      markUiPress()
      openProfile(focusedPupIndex())
    }}
  >
    <UiEntity uiTransform={{ flexDirection: 'column', margin: { right: 14 } }}>
      <Label
        value={hud.name ? t(`${hud.name} the ${hud.breed}`, `${hud.name}, ${hud.breed}`) : hud.breed || t('Happiness', 'Felicidade')}
        fontSize={f(24)}
        color={INK}
        uiTransform={{ height: f(30) }}
      />
      {hud.traits ? <Label textWrap="nowrap" value={hud.traits} fontSize={f(17)} color={PINK} uiTransform={{ height: f(22) }} /> : null}
    </UiEntity>
    {Array.from({ length: MAX_HAPPY }, (_, i) => (
      <Heart key={'h' + i} full={i < hud.happy} />
    ))}
  </UiEntity>
)

/** The Match panel's scale this frame (its cards shrink together to fit a small screen). */
let mq = 1
const q = (n: number) => Math.round(n * mq)

/** One stat bar on an owner card. */
/**
 * One thing about their home, as five pips filled in their colour. What they're really into (four
 * or five) reads in bold ink, what they can do without (none or one) fades back.
 */
const StatBar = (props: { key: string; label: string; value: number; accent: Color4 }) => {
  const n = Math.max(0, Math.min(5, Math.round(props.value / 20)))
  const strong = n >= 4
  const weak = n <= 1
  return (
    <UiEntity key={props.key} uiTransform={{ width: q(156), height: q(24), flexDirection: 'row', alignItems: 'center' }}>
      <Label textWrap="nowrap" value={props.label} fontSize={q(strong ? 15 : 14)} color={weak ? Color4.fromHexString('#B9A8B9') : INK} textAlign="middle-left" uiTransform={{ width: q(66), height: q(22) }} />
      {[0, 1, 2, 3, 4].map((i) => (
        <UiEntity
          key={'p' + i}
          uiTransform={{ width: q(14), height: q(14), borderRadius: q(7), margin: { left: q(2), right: q(1) }, borderWidth: 2, borderColor: i < n ? props.accent : Color4.fromHexString('#EADCE5') }}
          uiBackground={{ color: i < n ? props.accent : Color4.White() }}
        />
      ))}
    </UiEntity>
  )
}

type CardOwner = ReturnType<typeof getMatch>['owners'][number]

/** One would-be owner on the Match panel, drawn as a little trading card. */
const OwnerCard = (props: { i: number; key: string; o: CardOwner }) => {
  const o = props.o
  const accent = Color4.fromHexString(o.accent)
  return (
    <UiEntity
      key={props.key}
      uiTransform={{ width: q(344), height: q(400), margin: { left: q(10), right: q(10) }, flexDirection: 'column', alignItems: 'center', padding: q(10), borderRadius: q(24), borderWidth: 4, borderColor: accent }}
      uiBackground={{ color: Color4.White() }}
    >
      {/* portrait and who they are */}
      <UiEntity uiTransform={{ width: '100%', height: q(130), flexDirection: 'row' }}>
        <UiEntity
          uiTransform={{ width: q(150), height: q(130), borderRadius: q(16), overflow: 'hidden' }}
          uiBackground={{ color: Color4.fromHexString('#FFE3EC') }}
        >
          <UiEntity
            uiTransform={{ width: q(150), height: q(130) }}
            uiBackground={{ textureMode: 'stretch', texture: { src: o.portrait } }}
          />
        </UiEntity>
        <UiEntity uiTransform={{ width: q(160), height: q(130), flexDirection: 'column', margin: { left: q(10) } }}>
          <Label textWrap="nowrap" value={o.name} fontSize={q(o.name.length > 9 ? 19 : 24)} color={INK} textAlign="middle-left" uiTransform={{ width: q(160), height: q(32) }} />
          <UiEntity uiTransform={{ height: q(22), padding: { left: q(8), right: q(8) }, borderRadius: q(11), alignSelf: 'flex-start', justifyContent: 'center' }} uiBackground={{ color: accent }}>
            <Label textWrap="nowrap" value={o.kind} fontSize={q(13)} color={INK} />
          </UiEntity>
          <Label value={o.home} fontSize={q(14)} color={PINK} textAlign="top-left" textWrap="wrap" uiTransform={{ width: q(160), height: q(66), margin: { top: q(6) } }} />
        </UiEntity>
      </UiEntity>
      {/* what home is like: what they love doing, and what they don't */}
      <Label textWrap="nowrap" value={t('Life at home', 'Como é a casa')} fontSize={q(13)} color={PINK} uiTransform={{ height: q(18), margin: { top: q(6) } }} />
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between' }}>
        <UiEntity uiTransform={{ flexDirection: 'column' }}>
          {o.stats.slice(0, 3).map((st, k) => <StatBar key={'l' + k} label={st.label} value={st.value} accent={accent} />)}
        </UiEntity>
        <UiEntity uiTransform={{ flexDirection: 'column' }}>
          {o.stats.slice(3).map((st, k) => <StatBar key={'r' + k} label={st.label} value={st.value} accent={accent} />)}
        </UiEntity>
      </UiEntity>
      <Label value={`"${o.wish}"`} fontSize={q(16)} color={INK} textWrap="wrap" uiTransform={{ width: q(316), height: q(44), margin: { top: q(4) } }} />
      {/* the one kind of pup that won't work for them, where you can't miss it */}
      <UiEntity
        uiTransform={{ width: q(316), height: q(40), flexDirection: 'row', alignItems: 'center', padding: { left: q(10), right: q(10) }, borderRadius: q(12), margin: { bottom: q(4) } }}
        uiBackground={{ color: Color4.fromHexString('#FFE8EB') }}
      >
        <UiEntity uiTransform={{ width: q(18), height: q(18), margin: { right: q(8) } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/cross.png' } }} />
        <Label value={t(`Not for: ${o.notFor}`, `Não combina: ${o.notFor}`)} fontSize={q(14)} color={Color4.fromHexString('#B23A4B')} textAlign="middle-left" textWrap="wrap" uiTransform={{ width: q(270), height: q(36) }} />
      </UiEntity>
      <UiEntity
        uiTransform={{ width: q(290), height: q(40), borderRadius: q(20), justifyContent: 'center', alignItems: 'center', margin: { top: q(4) } }}
        uiBackground={{ color: accent }}
        onMouseDown={() => {
          markUiPress()
          chooseOwner(props.i)
        }}
      >
        <Label textWrap="nowrap" value={t(`Choose ${o.name}`, `Escolher ${o.name}`)} fontSize={q(o.name.length > 10 ? 16 : 19)} color={INK} />
      </UiEntity>
    </UiEntity>
  )
}

/** Choosing a home: three would-be owners, and a "Not yet". */
/** Your own card: your avatar, and the choice to keep the pup yourself. */
const YouCard = (props: { pup: string; userId: string }) => (
  <UiEntity
    uiTransform={{ width: q(230), height: q(400), margin: { left: q(10), right: q(10) }, flexDirection: 'column', alignItems: 'center', padding: q(10), borderRadius: q(24), borderWidth: 4, borderColor: Color4.fromHexString('#FFD166') }}
    uiBackground={{ color: Color4.fromHexString('#FFFBEF') }}
  >
    <UiEntity uiTransform={{ width: q(170), height: q(170), borderRadius: q(16) }} uiBackground={{ color: Color4.fromHexString('#FFF1C9') }}>
      {props.userId ? (
        <UiEntity uiTransform={{ width: q(170), height: q(170) }} uiBackground={{ textureMode: 'stretch', avatarTexture: { userId: props.userId } }} />
      ) : null}
    </UiEntity>
    <Label textWrap="nowrap" value={t('You!', 'Você!')} fontSize={q(26)} color={INK} uiTransform={{ height: q(34), margin: { top: q(6) } }} />
    <Label value={t(`Keep ${props.pup} as your own pup. They'll follow you everywhere, and be here next time you visit.`, `Fique com ${props.pup} para você. Vai te seguir para todo lado e estará aqui na próxima visita.`)} fontSize={q(14)} color={INK} textWrap="wrap" uiTransform={{ width: q(206), height: q(84) }} />
    <UiEntity
      uiTransform={{ width: q(190), height: q(40), borderRadius: q(20), justifyContent: 'center', alignItems: 'center', margin: { top: q(6) } }}
      uiBackground={{ color: Color4.fromHexString('#FFD166') }}
      onMouseDown={() => {
        markUiPress()
        keepPup()
      }}
    >
      <Label textWrap="nowrap" value={t(`Keep ${props.pup}`, `Ficar com ${props.pup}`)} fontSize={q(19)} color={INK} />
    </UiEntity>
  </UiEntity>
)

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
  const cardH = H - 190
  const o = phoneCard < m.owners.length ? m.owners[phoneCard] : null
  const accent = Color4.fromHexString(o ? o.accent : '#FFD166')
  const arrow = (dir: -1 | 1) => {
    const on = phoneCard + dir >= 0 && phoneCard + dir < pages
    return (
      <UiEntity
        key={'arrow' + dir}
        uiTransform={{ width: 64, height: 120, margin: { left: 10, right: 10 }, borderRadius: 32, justifyContent: 'center', alignItems: 'center' }}
        uiBackground={{ color: Color4.fromHexString(on ? '#FFB3C6' : '#F4ECF0') }}
        onMouseDown={() => {
          markUiPress()
          if (on) phoneCard += dir
        }}
      >
        <Label textWrap="nowrap" value={dir < 0 ? '<' : '>'} fontSize={44} color={on ? INK : Color4.fromHexString('#D9C8D3')} />
      </UiEntity>
    )
  }
  const stat = (st: { label: string; value: number }, k: number) => {
    const n = Math.max(0, Math.min(5, Math.round(st.value / 20)))
    return (
      <UiEntity key={'s' + k} uiTransform={{ width: 380, height: 44, flexDirection: 'row', alignItems: 'center' }}>
        <Label textWrap="nowrap" value={st.label} fontSize={24} color={n <= 1 ? Color4.fromHexString('#B9A8B9') : INK} textAlign="middle-left" uiTransform={{ width: 160, height: 40 }} />
        {[0, 1, 2, 3, 4].map((i) => (
          <UiEntity
            key={'p' + i}
            uiTransform={{ width: 28, height: 28, borderRadius: 14, margin: { left: 4, right: 4 }, borderWidth: 3, borderColor: i < n ? accent : Color4.fromHexString('#EADCE5') }}
            uiBackground={{ color: i < n ? accent : Color4.White() }}
          />
        ))}
      </UiEntity>
    )
  }
  const bigButton = (label: string, w: number, bg: string, go: () => void, key: string, border?: string, ink = INK) => (
    <UiEntity
      key={key}
      uiTransform={{ width: w, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', margin: { left: 8, right: 8 }, ...(border ? { borderWidth: 3, borderColor: Color4.fromHexString(border) } : {}) }}
      uiBackground={{ color: Color4.fromHexString(bg) }}
      onMouseDown={() => {
        markUiPress()
        go()
      }}
    >
      <Label textWrap="nowrap" value={label} fontSize={26} color={ink} />
    </UiEntity>
  )
  const colW = (cardW - 100) / 3
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}>
      <UiEntity
        uiTransform={{ width: W, height: H, flexDirection: 'column', alignItems: 'center', padding: { top: 10, bottom: 10 }, borderRadius: 34, borderWidth: 4, borderColor: Color4.fromHexString('#FFB3C6') }}
        uiBackground={{ color: SOFT }}
        onMouseDown={() => markUiPress()}
      >
        {/* who's going home, and what they're like */}
        <UiEntity uiTransform={{ height: 56, flexDirection: 'row', alignItems: 'center' }}>
          <Label textWrap="nowrap" value={t(`Who should take ${m.pup} home?`, `Quem vai levar ${m.pup} para casa?`)} fontSize={32} color={INK} uiTransform={{ height: 48, margin: { right: 16 } }} />
          {m.traitList.map((x, k) => (
            <UiEntity key={'t' + k} uiTransform={{ height: 44, padding: { left: 16, right: 16 }, margin: { left: 4, right: 4 }, borderRadius: 22, justifyContent: 'center', alignItems: 'center' }} uiBackground={{ color: Color4.fromHexString('#FFB3C6') }}>
              <Label textWrap="nowrap" value={x} fontSize={24} color={INK} />
            </UiEntity>
          ))}
        </UiEntity>
        {/* one card at a time, with arrows */}
        <UiEntity uiTransform={{ width: '100%', height: cardH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', margin: { top: 6 } }}>
          {arrow(-1)}
          {o ? (
            <UiEntity uiTransform={{ width: cardW, height: cardH, flexDirection: 'row', padding: 16, borderRadius: 28, borderWidth: 4, borderColor: accent }} uiBackground={{ color: Color4.White() }}>
              {/* who they are */}
              <UiEntity uiTransform={{ width: colW, height: '100%', flexDirection: 'column', alignItems: 'center' }}>
                <UiEntity uiTransform={{ width: Math.min(colW - 20, 230), height: Math.min(cardH - 190, 200), borderRadius: 18, overflow: 'hidden' }} uiBackground={{ color: Color4.fromHexString('#FFE3EC') }}>
                  <UiEntity uiTransform={{ width: '100%', height: '100%' }} uiBackground={{ textureMode: 'stretch', texture: { src: o.portrait } }} />
                </UiEntity>
                <Label textWrap="nowrap" value={o.name} fontSize={34} color={INK} uiTransform={{ height: 44, margin: { top: 6 } }} />
                <UiEntity uiTransform={{ height: 34, padding: { left: 14, right: 14 }, borderRadius: 17, justifyContent: 'center' }} uiBackground={{ color: accent }}>
                  <Label textWrap="nowrap" value={o.kind} fontSize={21} color={INK} />
                </UiEntity>
                <Label value={o.home} fontSize={21} color={PINK} textWrap="wrap" uiTransform={{ width: colW - 10, height: 60, margin: { top: 6 } }} />
              </UiEntity>
              {/* what home is like */}
              <UiEntity uiTransform={{ width: colW + 20, height: '100%', flexDirection: 'column', alignItems: 'center', margin: { left: 10, right: 10 } }}>
                <Label textWrap="nowrap" value={t('Life at home', 'Como é a casa')} fontSize={22} color={PINK} uiTransform={{ height: 34 }} />
                {o.stats.map((st, k) => stat(st, k))}
              </UiEntity>
              {/* what they're hoping for, the pup they're not right for, and the choice */}
              <UiEntity uiTransform={{ width: colW, height: '100%', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between' }}>
                <Label value={`"${o.wish}"`} fontSize={24} color={INK} textWrap="wrap" uiTransform={{ width: colW - 10, height: 120 }} />
                <UiEntity uiTransform={{ width: colW - 10, minHeight: 90, flexDirection: 'row', alignItems: 'center', padding: { left: 14, right: 14, top: 8, bottom: 8 }, borderRadius: 16 }} uiBackground={{ color: Color4.fromHexString('#FFE8EB') }}>
                  <UiEntity uiTransform={{ width: 28, height: 28, margin: { right: 10 } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/ui/cross.png' } }} />
                  <Label value={t(`Not for: ${o.notFor}`, `Não combina: ${o.notFor}`)} fontSize={21} color={Color4.fromHexString('#B23A4B')} textAlign="middle-left" textWrap="wrap" uiTransform={{ width: colW - 70, height: 74 }} />
                </UiEntity>
                {bigButton(t(`Choose ${o.name}`, `Escolher ${o.name}`), colW - 10, o.accent, () => chooseOwner(phoneCard), 'choose')}
              </UiEntity>
            </UiEntity>
          ) : (
            <UiEntity uiTransform={{ width: cardW, height: cardH, flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 28, borderWidth: 4, borderColor: accent }} uiBackground={{ color: Color4.fromHexString('#FFFBEF') }}>
              <UiEntity uiTransform={{ width: Math.min(cardH - 40, 300), height: Math.min(cardH - 40, 300), borderRadius: 18, margin: { left: 20, right: 30 } }} uiBackground={{ color: Color4.fromHexString('#FFF1C9') }}>
                {m.keep.userId ? <UiEntity uiTransform={{ width: '100%', height: '100%' }} uiBackground={{ textureMode: 'stretch', avatarTexture: { userId: m.keep.userId } }} /> : null}
              </UiEntity>
              <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'flex-start', width: cardW - Math.min(cardH - 40, 300) - 100 }}>
                <Label textWrap="nowrap" value={t('You!', 'Você!')} fontSize={40} color={INK} uiTransform={{ height: 52 }} />
                <Label value={t(`Keep ${m.pup} as your own pup. They'll follow you everywhere, and be here next time you visit.`, `Fique com ${m.pup} para você. Vai te seguir para todo lado e estará aqui na próxima visita.`)} fontSize={26} color={INK} textAlign="top-left" textWrap="wrap" uiTransform={{ width: cardW - Math.min(cardH - 40, 300) - 110, height: 110 }} />
                {bigButton(t(`Keep ${m.pup}`, `Ficar com ${m.pup}`), 340, '#FFD166', () => keepPup(), 'keep')}
              </UiEntity>
            </UiEntity>
          )}
          {arrow(1)}
        </UiEntity>
        {/* where you are in the cards: a dot each (tap one to jump to it) */}
        <UiEntity uiTransform={{ height: 34, flexDirection: 'row', alignItems: 'center', margin: { top: 8 } }}>
          {Array.from({ length: pages }, (_, i) => (
            <UiEntity
              key={'d' + i}
              uiTransform={{ width: i === phoneCard ? 40 : 22, height: 22, borderRadius: 11, margin: { left: 6, right: 6 } }}
              uiBackground={{ color: Color4.fromHexString(i === phoneCard ? '#FF8FAB' : '#F2D6E0') }}
              onMouseDown={() => {
                markUiPress()
                phoneCard = i
              }}
            />
          ))}
        </UiEntity>
        <UiEntity uiTransform={{ flexDirection: 'row', justifyContent: 'center', margin: { top: 8 } }}>
          {bigButton(t('No suitable adopter', 'Nenhum adotante ideal'), 380, '#FFE8EB', noSuitableAdopter, 'nosuit', '#E25562', Color4.fromHexString('#B23A4B'))}
          {bigButton(t('Not yet', 'Ainda não'), 220, '#FFFFFF', closeMatch, 'notyet')}
        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}

const MatchPanel = () => {
  if (L.m) return <PhoneMatch />
  const m = getMatch()
  // the cards keep their layout and scale together to fit the free area (a touch bigger on phones)
  mq = Math.max(0.5, Math.min(L.m ? 1.1 : 1, (L.aw - 24) / (m.keep.can ? 1390 : 1140), (L.ah - 30) / 580))
  // Centred on the screen (not just our part of it), unless that would tuck it under the explorer's
  // own panels on the left; and centred top to bottom. The holder lets taps through round it.
  const pw = q(m.keep.can ? 1390 : 1140)
  const left = Math.max(12, L.w / 2 - L.il - pw / 2)
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start' }}>
    <UiEntity
      uiTransform={{
        margin: { left },
        width: pw,
        flexDirection: 'column',
        alignItems: 'center',
        padding: { top: q(10), bottom: q(12) },
        borderRadius: q(30),
        borderWidth: 4,
        borderColor: Color4.fromHexString('#FFB3C6')
      }}
      uiBackground={{ color: SOFT }}
    >
      <Label textWrap="nowrap" value={t(`Who should take ${m.pup} home?`, `Quem vai levar ${m.pup} para casa?`)} fontSize={q(28)} color={INK} uiTransform={{ height: q(36) }} />
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { bottom: q(6) } }}>
        <Label textWrap="nowrap" value={t(`${m.pup} the ${m.breed} is`, `${m.pup}, ${m.breed}:`)} fontSize={q(20)} color={PINK} uiTransform={{ height: q(30), margin: { right: q(6) } }} />
        {m.traitList.map((x, k) => (
          <UiEntity key={'t' + k} uiTransform={{ height: q(30), padding: { left: q(12), right: q(12) }, margin: { left: q(3), right: q(3) }, borderRadius: q(15), justifyContent: 'center', alignItems: 'center' }} uiBackground={{ color: Color4.fromHexString('#FFB3C6') }}>
            <Label textWrap="nowrap" value={x} fontSize={q(17)} color={INK} uiTransform={{ height: q(24) }} />
          </UiEntity>
        ))}
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'row' }}>
        {m.owners.map((o, i) => (
          <OwnerCard key={'o' + i} i={i} o={o} />
        ))}
        {m.keep.can ? <YouCard pup={m.pup} userId={m.keep.userId} /> : null}
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'row', justifyContent: 'center', margin: { top: q(10) } }}>
        {/* none of them is right: new families come in their place */}
        <UiEntity
          uiTransform={{ width: q(250), height: q(36), borderRadius: q(18), justifyContent: 'center', alignItems: 'center', margin: { left: q(6), right: q(6) }, borderWidth: 2, borderColor: Color4.fromHexString('#E25562') }}
          uiBackground={{ color: Color4.fromHexString('#FFE8EB') }}
          onMouseDown={() => {
            markUiPress()
            noSuitableAdopter()
          }}
        >
          <Label textWrap="nowrap" value={t('No suitable adopter', 'Nenhum adotante ideal')} fontSize={q(17)} color={Color4.fromHexString('#B23A4B')} uiTransform={{ width: q(240), height: q(30) }} />
        </UiEntity>
        <UiEntity
          uiTransform={{ width: q(160), height: q(36), borderRadius: q(18), justifyContent: 'center', alignItems: 'center', margin: { left: q(6), right: q(6) } }}
          uiBackground={{ color: Color4.White() }}
          onMouseDown={() => {
            markUiPress()
            closeMatch()
          }}
        >
          <Label textWrap="nowrap" value={t('Not yet', 'Ainda não')} fontSize={q(19)} color={INK} />
        </UiEntity>
      </UiEntity>
    </UiEntity>
    </UiEntity>
  )
}

/** In a mini game (bath, lesson, cooking): only its own panel shows, the rest of the HUD steps aside. */
const inMiniGame = () => !!hud.mini || isFirstPerson()

/** The HUD, inside the part of the screen the explorer's own UI leaves free. */
export const uiMenu = () => {
  measure()
  // tapping a pup while the phone panel is open: its menu takes over
  if (hud.menu && panelOpen) panelOpen = false
  const mini = inMiniGame()
  if (mini) burgerOpen = false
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
      {mini ? null : <Counters />}
      {mini || hud.dex || hud.board || hud.match || bioOf() >= 0 || meetHud.intro || (L.m && panelOpen) ? null : <MapPad />}
      {mini || hud.dex || hud.board || burgerOpen || (L.m && panelOpen) ? null : <TipBanner />}
      {hud.selected && !hud.match && !hud.dex && !hud.board && bioOf() < 0 && !mini ? <Happiness /> : null}
      {hud.match ? <MatchPanel /> : null}
      <MiniPanel />
      {mini ? null : <ZoomWheel />}
      <StampToast />
      {mini ? null : <PlayAsk />}
      {mini ? null : <MeetAsk />}
      {mini ? null : <IntroPanel />}
      {hud.dex ? <DexBook /> : null}
      {hud.board && !hud.dex ? <BoardPanel /> : null}
      {!mini && !hud.match && !hud.dex && !hud.board ? <ProfilePanel /> : null}%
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