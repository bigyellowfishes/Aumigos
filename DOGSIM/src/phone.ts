import { getExplorerInformation } from '~system/Runtime'
import { isMobile } from '@dcl/sdk/platform'
import { engine } from '@dcl/sdk/ecs'
import { setGlowScale } from './parts'

// Is this a phone (or tablet)? The SDK's isMobile() only says yes when the explorer reports its
// platform as exactly "mobile"; some report "android" or "ios", so we ask too, and keep what it
// said (shown small in the stats panel, to check on a real device).

let raw = ''
void getExplorerInformation({})
  .then((r) => {
    raw = (r.platform ?? '').toLowerCase()
  })
  .catch(() => {})

/** What the explorer said it is (lower case), or '' until it answers. */
export function platformName() {
  return raw
}

export function onPhone() {
  return isMobile() || /mobile|android|ios|iphone|ipad/.test(raw)
}

/**
 * How much bigger things are to tap on a phone than with a mouse: a fingertip covers far more of a
 * small diorama than a pointer does, and the pup faces and bubbles kept being missed first time.
 * 'icon' for the faces and bubbles over things, 'pup' for the pups themselves, 'thing' for people
 * and the things round the rooms.
 */
export function tapGrow(kind: 'icon' | 'pup' | 'thing'): number {
  if (!onPhone()) return 1
  return kind === 'icon' ? 2 : kind === 'pup' ? 1.7 : 1.5
}

/** On phones, how much of the self-lit glow to keep (see setGlowScale). */
export const PHONE_GLOW = 0.55

/** Turns the glow down once the explorer has said it's a phone (it answers a moment after load). */
export function setupPhoneLook() {
  let waited = 0
  engine.addSystem(function phoneLookSystem(dt: number) {
    waited += dt
    if (onPhone()) setGlowScale(PHONE_GLOW)
    if (onPhone() || waited > 15) engine.removeSystem(phoneLookSystem)
  })
}
