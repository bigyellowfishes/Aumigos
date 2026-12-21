import { Schemas } from '@dcl/sdk/ecs'
import { registerMessages } from '@dcl/sdk/network'
import { getPlayer } from '@dcl/sdk/players'
import { bumpEpoch, currentEpoch } from './epoch'

// Admin tools, the same way as Pixel Golf's: the ADMIN list below says who gets the Admin button.
// Anything that touches everyone (resetting the server, clearing the leaderboard) is done by the
// scene's server, which checks the sender's wallet against ADMIN.wallets first. Names only decide
// whether the button is drawn (a name can be copied; a wallet can't).
//
// The panel (ui.tsx) has:
//   - Play the tutorial again: just you, from the first pup; everything else you have stays.
//   - Reset my progress: just you, back to a brand new player (tutorial and all).
//   - Reset the server: everyone back to brand new players, and today's leaderboard emptied.
//     Tap twice to confirm. Everyone in the scene starts again straight away.
//   - Clear today's leaderboard.
//   - +500 coins, +1 star: for testing what comes later.

/**
 * Who gets the admin tools: wallets (checked by the server, so this is what really counts) and
 * display names (only used to show the button). Case doesn't matter, and the #tag on an
 * unclaimed name is ignored. The same list as Pixel Golf's.
 */
export const ADMIN = {
  wallets: ['0xbe21e2cbac649134e1b113e613f0dad15c91a9e2', '0x87b1a311980ed517a26b3cb2111dcaebdf584662', '0x191aaa857c8ce4c76f582336101ae2dc55e4a2fa', '0x86b926bf29ea9ccd98e8a30e6ffef33a741dbc61'] as string[],
  names: ['thepixelarcade', 'JoelC'] as string[]
}

/** What the scene must send with a server reset, so a stray message can't wipe everyone. */
const RESET_CONFIRM = 'reset-everyone'

export function isAdminWallet(address: string): boolean {
  const a = (address || '').toLowerCase()
  return a !== '' && ADMIN.wallets.some((w) => w.toLowerCase() === a)
}

export function isAdminName(name: string): boolean {
  const n = (name || '').split('#')[0].trim().toLowerCase()
  return n !== '' && ADMIN.names.some((x) => x.toLowerCase() === n)
}

const Messages = {
  /** admin -> server: reset everyone (confirm must be RESET_CONFIRM) */
  adminReset: Schemas.Map({ confirm: Schemas.String }),
  /** admin -> server: empty today's leaderboard */
  adminClearBoard: Schemas.Map({ v: Schemas.Number }),
  /** server -> everyone: the server was reset (by whom); start again as a new player */
  serverReset: Schemas.Map({ by: Schemas.String, epoch: Schemas.Number }),
  /** server -> one player: what they asked for wasn't allowed or didn't work */
  adminRefused: Schemas.Map({ reason: Schemas.String })
}
const room = registerMessages(Messages)

// ---------------------------------------------------------------- server side

/** Runs on the scene's server only. clearBoard empties today's leaderboard (leaderboard.ts). */
export function setupAdminServer(clearBoard: () => Promise<void>) {
  let resetting = false
  room.onMessage('adminReset', async (data, ctx) => {
    const address = ctx?.from
    if (!address) return
    if (!isAdminWallet(address)) {
      console.log(`[reset] refused for ${address}: not in ADMIN.wallets`)
      void room.send('adminRefused', { reason: 'Only admins can reset the server. Your wallet is not on the admin list.' }, { to: [address] })
      return
    }
    if (data.confirm !== RESET_CONFIRM || resetting) return
    resetting = true
    try {
      if (!(await bumpEpoch())) {
        void room.send('adminRefused', { reason: 'The reset could not be saved. Nothing was changed, try again.' }, { to: [address] })
        return
      }
      await clearBoard()
      console.log(`[reset] server reset by ${address}, now epoch ${currentEpoch()}`)
      void room.send('serverReset', { by: address, epoch: currentEpoch() })
    } finally {
      resetting = false
    }
  })
  room.onMessage('adminClearBoard', async (_data, ctx) => {
    const address = ctx?.from
    if (!address) return
    if (!isAdminWallet(address)) {
      void room.send('adminRefused', { reason: 'Only admins can clear the leaderboard.' }, { to: [address] })
      return
    }
    await clearBoard()
    console.log(`[reset] leaderboard cleared by ${address}`)
  })
}

// ---------------------------------------------------------------- client side

/** Whether to show this player the Admin button (by wallet or by name). */
export function amIAdmin(): boolean {
  if (adminPreview.on) return true
  const me = getPlayer()
  return !!me && (isAdminWallet(me.userId) || isAdminName(me.name))
}

/** Previews only: show the admin tools without being signed in. */
export const adminPreview = { on: false }

/** The last message from the server about an admin action (shown on the panel). */
export const adminNote = { text: '' }

/** onReset: what the scene does when the server's been reset (start again as a new player). */
export function setupAdminClient(onReset: () => void) {
  room.onMessage('serverReset', () => {
    adminNote.text = 'The server was reset.'
    onReset()
  })
  room.onMessage('adminRefused', (d) => {
    adminNote.text = d.reason
  })
}

export function sendServerReset() {
  adminNote.text = 'Resetting the server...'
  void room.send('adminReset', { confirm: RESET_CONFIRM })
}

export function sendClearBoard() {
  adminNote.text = "Today's leaderboard cleared."
  void room.send('adminClearBoard', { v: 1 })
}
