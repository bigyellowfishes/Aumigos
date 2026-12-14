import { isServer, setupSaveClient, setupSaveServer } from './save'
import { clearBoard, setupBoardClient, setupBoardServer } from './leaderboard'
import { setupAdminClient, setupAdminServer } from './admin'
import { restartCentre } from './game'
import { setupParkFriends, setupParkServer } from './parkfriends'
import { setupParkMeet } from './parkmeet'
import { setupCamera } from './camera'
import { setupEffects } from './effects'
import { setupGame } from './game'
import { buildPark } from './park'
import { setupRoom } from './room'
import { setupUi } from './ui'
import { startMusic } from './music'
import { setupPhoneLook } from './phone'

export function main() {
  // The scene's server (it runs this same code, headless) only keeps everyone's Doggidex.
  if (isServer()) {
    setupSaveServer()
    setupBoardServer()
    setupAdminServer(clearBoard)
    setupParkServer()
    return
  }
  setupSaveClient()
  setupBoardClient()
  setupAdminClient(() => restartCentre('fresh'))
  setupRoom()
  buildPark()
  setupCamera()
  setupEffects()
  setupGame()
  setupParkFriends()
  setupParkMeet()
  startMusic()
  setupUi()
  setupPhoneLook()
}
