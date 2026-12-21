import ReactEcs, { UiEntity, Label, UiTransformProps } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { GLYPHS, GlyphTier } from './glyphs'
import { onPhone } from './phone'

// ---------------------------------------------------------------- the game's text, in Fredoka
// Every line of text in the UI goes through Txt, which takes the same settings as a Label.
//
// Desktop draws real text in Fredoka (the .ttf files in assets/fonts). The phone app does not load
// a scene's own font files, and its built-in font sizes and spaces text differently, so on phones
// every character is instead cut from a white picture of the alphabet (assets/ui/glyphs, baked by
// tools/ui_atlas.py) and tinted. The text then looks and measures the same on every device. The
// same trick runs in Boss Fight (Within-Arms-Reach).
//
// 'display' is Fredoka SemiBold (titles, buttons, names, numbers), 'body' is Fredoka Medium
// (paragraphs). Unless told, a wrapped paragraph is body and anything else is display.
// A string with a character the pictures lack (an unusual player name) falls back to real text.

export type Face = 'display' | 'body'
type TextAlign =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'middle-center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'

export type TxtProps = {
  value: string
  fontSize?: number
  color?: Color4
  textAlign?: TextAlign
  textWrap?: 'wrap' | 'nowrap'
  uiTransform?: UiTransformProps
  face?: Face
  key?: string | number
}

const FONT_FILE: Record<Face, string> = {
  display: 'assets/fonts/Fredoka-SemiBold.ttf',
  body: 'assets/fonts/Fredoka-Medium.ttf'
}

/** Admin switch: draw the pictures on desktop too, to check how phones see the text. */
let forced = false
export function setGlyphText(on: boolean) {
  forced = on
}
export function glyphTextOn() {
  return forced || onPhone()
}

/** How much bigger than its virtual size text ends up on a phone's screen (about 1.5x). */
const PHONE_PX = 1.4

/** The baked size to draw `size` from: the smallest that is at least as big on screen. */
function tierFor(face: Face, size: number): GlyphTier {
  const tiers = GLYPHS[face]
  for (const t of tiers) if (t.px >= size * PHONE_PX) return t
  return tiers[tiers.length - 1]
}

function bakeable(face: Face, value: string) {
  const g = GLYPHS[face][0].g
  for (const ch of value) if (ch !== ' ' && ch !== '\n' && !g[ch]) return false
  return true
}

function runWidth(t: GlyphTier, value: string, size: number) {
  let x = 0
  for (const ch of value) x += ch === ' ' ? t.space : t.g[ch][6]
  return x * size
}

type Layout = { t: GlyphTier; lines: { s: string; w: number }[]; w: number; step: number }

// Line breaking is the costly part and the UI is redrawn every frame, so layouts are kept
const cache = new Map<string, Layout>()

function layout(face: Face, value: string, size: number, wrapW: number | null): Layout {
  const key = `${face}|${size}|${wrapW ?? '-'}|${value}`
  const hit = cache.get(key)
  if (hit) return hit
  const t = tierFor(face, size)
  const lines: { s: string; w: number }[] = []
  for (const para of value.split('\n')) {
    if (wrapW === null) {
      lines.push({ s: para, w: runWidth(t, para, size) })
      continue
    }
    let cur = ''
    for (const word of para.split(' ')) {
      if (!word) continue
      const next = cur ? `${cur} ${word}` : word
      if (cur && runWidth(t, next, size) > wrapW) {
        lines.push({ s: cur, w: runWidth(t, cur, size) })
        cur = word
      } else cur = next
    }
    lines.push({ s: cur, w: runWidth(t, cur, size) })
  }
  const out = { t, lines, w: Math.max(0, ...lines.map((l) => l.w)), step: t.line * size }
  if (cache.size > 600) cache.clear()
  cache.set(key, out)
  return out
}

/** One line of glyphs in a box exactly its own size. */
function line(t: GlyphTier, s: string, w: number, h: number, size: number, color: Color4, key: string) {
  const kids: ReactEcs.JSX.Element[] = []
  let x = 0
  let i = 0
  for (const ch of s) {
    if (ch === ' ') {
      x += t.space
      continue
    }
    const g = t.g[ch]
    kids.push(
      <UiEntity
        key={i++}
        uiTransform={{
          positionType: 'absolute',
          position: { left: (x + g[4]) * size, top: t.top * size },
          width: g[5] * size,
          height: t.cell * size
        }}
        uiBackground={{ texture: { src: t.src }, textureMode: 'stretch', uvs: [g[0], g[1], g[0], g[3], g[2], g[3], g[2], g[1]], color }}
      />
    )
    x += g[6]
  }
  return (
    <UiEntity key={key} uiTransform={{ width: w, height: h, flexShrink: 0 }}>
      {kids}
    </UiEntity>
  )
}

const JUSTIFY = { top: 'flex-start', middle: 'center', bottom: 'flex-end' } as const
const ALIGN = { left: 'flex-start', center: 'center', right: 'flex-end' } as const

/** Text in Fredoka: real text on desktop, pictures of the letters on phones. Same props as Label. */
export function Txt(props: TxtProps) {
  const size = props.fontSize ?? 10
  const color = props.color ?? Color4.White()
  const align = props.textAlign ?? 'middle-center'
  const tf = props.uiTransform ?? {}
  const wrap = props.textWrap !== 'nowrap' && typeof tf.width === 'number'
  const face: Face = props.face ?? (props.textWrap === 'wrap' ? 'body' : 'display')
  const value = props.value ?? ''

  if (!glyphTextOn() || !bakeable(face, value)) {
    return (
      <Label
        value={value}
        fontSize={size}
        color={color}
        textAlign={align}
        textWrap={props.textWrap}
        uiTransform={tf}
        fontSrc={glyphTextOn() ? 'Fredoka' : FONT_FILE[face]}
      />
    )
  }

  const lay = layout(face, value, size, wrap ? (tf.width as number) : null)
  const [v, h] = align.split('-') as ['top' | 'middle' | 'bottom', 'left' | 'center' | 'right']
  const lines = lay.lines.map((l, n) => line(lay.t, l.s, l.w, lay.step, size, color, `l${n}`))
  return (
    <UiEntity
      uiTransform={{
        ...tf,
        width: tf.width ?? lay.w,
        height: tf.height ?? Math.max(lay.lines.length * lay.step, typeof tf.minHeight === 'number' ? tf.minHeight : 0),
        flexDirection: 'column',
        justifyContent: JUSTIFY[v],
        alignItems: ALIGN[h]
      }}
    >
      {lines}
    </UiEntity>
  )
}
