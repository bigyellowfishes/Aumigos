import { boardAddHome, forgetBoard } from './leaderboard'
import { freecamStep, isFreecam } from './freecam'
import {
  engine,
  Entity,
  InputAction,
  InputModifier,
  inputSystem,
  PointerEventType,
  PointerLock,
  TouchScreenControls,
  PrimaryPointerInfo,
  Transform,
  UiCanvasInformation,
  VisibilityComponent
} from '@dcl/sdk/ecs'
import { Quaternion } from '@dcl/sdk/math'
import { onPhone as isMobile, onPhone, tapGrow } from './phone'
import {
  flyToPark,
  flyToRoom,
  getCameraPosition,
  isTurning,
  PARK_FLY_SECONDS,
  rotateView,
  turnToNeighbour,
  turnRooms,
  worldDirToRoomFrame,
  firstPersonView,
  flingView,
  zoomView,
  zoomBy,
  isFirstPerson,
  isParkFirstPerson,
  setFirstPerson
} from './camera'
import { getParkRoot, PARK_ARRIVE, PARK_Y, parkBirdbath, showPark } from './park'
import { clearStationFaces, setTutorialPointer, dropNeedIcon, faceUnderRay, needIconIds, needIconUnderRay, setNeedIcon, setStationFaces, Station, StationKind, stationOf, stationRoom, STATIONS, stationUnderRay, toyBasket } from './stations'
import { buildTouchables, poke, touchUnderRay } from './touch'
import { buildDog, buildVet, dressAsPlayer, setAvatarVisible, DogModel, playerLook, tintVetAsPlayer, EYE_SCALE_VET, playBark, playPupClip, setPupBreed, VetModel } from './characters'
import { bowlDistance, Pup, PUPS, randomPup, shownHeight } from './pups'
import { getPlayer } from '@dcl/sdk/players'
import { bi, Bi, Lang, setLang, t as tl, tr } from './lang'
import { addCoins, book, changeRating, countHomed, spendCoins, stampedCount, countReturned, isProfileLoaded, markDirty, onProfileLoaded, Pet, profile, saveSystem, SavedPup, stampBreed, resetProfile, countToday, todayStats } from './save'
import { addStar, FOLLOW_MARKS, LESSON_SPOT, showMarks, TEACHER_SPOT } from './school'
import { COURSE_LENGTH, COURSE_START, courseAt, courseHeight, setRunTimes } from './agility'
import { fit, Owner, perfectOwner, pickOwners } from './owners'
import { fetchOn, startTutorialFetch } from './parkmeet'
import { NeedKind, needText, pickName, pickTraits, Trait, TRAITS } from './needs'
import {
  CLICK_MAX_PIXELS,
  CLICK_MAX_PIXELS_TOUCH,
  DRAG_SENSITIVITY,
  ROTATE_KEY_SPEED,
  ROTATE_STEP,
  ZOOM_DRAG_PIXELS,
  DOG_SPEED,
  DOG_TROT_SPEED,
  AVATAR_SCALE,
  USE_PLAYER_AVATAR,
  FLOOR_Y,
  ROOM_MIN,
  MAX_HAPPY,
  PET_DISTANCE,
  PET_TIME,
  VET_SPEED
} from './config'
import {
  bubbleAt,
  needsAt,
  say as sayAnywhere,
  showNeeds,
  setDogSpace,
  setPlayerSpace,
  showMarker,
  spawnCoins,
  spawnHeart as heartAnywhere,
  makeVoice,
  useVoice,
  Voice
} from './effects'
import { followShadow, furnitureShadows } from './shadows'
import { sfx } from './sfx'
import { group, model, part, setPos, setRot, setScale, turnTowards, yawTo } from './parts'
import { BEG_SPOT, BOARD, boardItem, carryItem, CARER_AT_BOWL, CARER_AT_HOB, chopItem, COOK_LOOK, dropIngredient, kitchenWaypoint, overBoard, overPot, POT, stirSpoon, WORKTOP_Y, FOOD_BOWL, resetKitchen, setFoodBowl, SPARE_FOOD_BOWL, SPARE_WATER_BOWL, stirPot, WATER_BOWL } from './kitchen'
import { bathDuck, BATH_FRONT, BATH_POOL, blowAir, CARER_AT_DRYER, CARER_AT_TUB, DRY, DRY_FRONT, handSpray, holdTool, setHood, soapBubbles } from './bath'
import { adoptions, arrivals, bounceBalloons } from './kennels'
import { extraBeds, groundAt, NAP_BEDS, NAP_TOP, napWaypoint, onNapPlatform, showPlaces } from './mainroom'
import {
  EXITS,
  getCurrentRoom,
  hideRooms,
  isFree,
  nearestFree,
  neighbour,
  PARK_SPACE,
  ROOM_AGILITY,
  ROOM_BATH,
  ROOM_MAIN,
  ROOM_SCHOOL,
  ROOMS,
  showRoom
} from './room'

/** Read by the UI. */
export const hud = {
  pets: 0,
  happy: 1,
  arrived: 0,
  adopted: 0,
  /** True once the player has clicked the pup; shows its happiness. */
  selected: false,
  /** True while the Match panel (choosing a home) is open. */
  match: false,
  /** Pups who came back from a home that wasn't right. */
  returned: 0,
  /** True while the action menu is floating over the pup. */
  menu: false,
  /** The current pup's breed. */
  breed: '',
  /** The current pup's name, e.g. "Pipoca". */
  name: '',
  /** The current pup's traits, e.g. "Greedy · Digger". */
  traits: '',
  /** Name of the room the vet is in. */
  room: 'Sala Principal',
  /** The Doggidex book is open, and which page. */
  dex: false,
  /** The daily leaderboard is open. */
  board: false,
  dexPage: 0,
  /** A fresh Doggidex stamp to show off for a few seconds (t counts down). */
  stamp: null as null | { id: string; breed: string; isNew: boolean; count: number; rating: number; t: number },
  /** The welcome tutorial's tip for what to do now ('' when there isn't one): a few words. */
  tip: '',
  /** ...and its picture. */
  tipIcon: 'assets/ui/needs/Walk.png',
  /** The tutorial's arrow pointing at a button: Go to Park / Go home ('park'), or nothing. */
  tutPoint: '' as '' | 'park' | 'mini' | 'match',
  /** The tutorial's opening question: which language? (the two flags, before anything else) */
  langPick: false,
  /** The bath mini game's panel: a title, what to do, and progress. */
  mini: null as null | { title: string; hint: string; done: number; total: number; buttons?: string[]; recipe?: { name: string; done: boolean }[] },
  /** A mini game's first-person view: on, stepped out of ('off'), or none to offer. */
  fp: null as null | 'on' | 'off',
  message: 'Tap things to use them  ·  Tap a pup for its story  ·  Drag sideways to spin  ·  Drag up/down to zoom'
}

type P = { x: number; z: number }
type P3 = { x: number; y: number; z: number }
const VET_R = 0.12
const DOG_R = 0.13

let vet: VetModel
/** The player's avatar copy standing in for the carer (once the profile has loaded). */
let carer: Entity | null = null
let carerDressed = false
/** The player's look as last seen, and how long it's stayed the same (phones dress the copy once it settles). */
let carerWaitLook = ''
let carerSteady = 0
/** On a phone: whether the carer avatar is shown (hidden in first person). */
let carerVisible: boolean | null = null
let carerLook = ''
let carerTinted = false
let carerLookTimer = 0
let dog: DogModel
let time = 0

// The vet (the player).
const vetPos: P = { x: 7.3, z: 7.1 }
let vetYaw = 45
let vetTarget: P | null = null
let vetMoving = false
let wantsToPet = false
/** The pup you're walking over to pet, or petting (not necessarily the one you're looking at now). */
let petSlot: Slot | null = null
let petTimer = -1
let heartTimer = 0
let handReach = 0 // 0 = hand at side, 1 = hand on the pup's head
let vetBlink = 2

// The pup.
// away   = tucked inside the arrivals kennel, waiting to come in
// arrive = trotting out of the arrivals kennel
// leave  = heading into the adoptions kennel to meet a new family
// listen = sitting and looking up while the action menu is open
// sit / eat / drink / play / wash = doing what the player picked from the menu
type DogState =
  | 'idle'
  | 'walk'
  | 'wait'
  | 'petted'
  | 'happy'
  | 'nap'
  | 'away'
  | 'arrive'
  | 'leave'
  | 'listen'
  | 'sit'
  | 'eat'
  | 'drink'
  | 'play'
  | 'wash'
  | 'follow'
  | 'learn'
  | 'agility'
  | 'ready'
  | 'carried'
  | 'playdate'
  | 'bedtime'
  | 'dinner'
  | 'introduce'

/** The actions in the pup's menu. */
export type DogAction = 'Pet' | 'Sit' | 'Follow' | 'Wash' | 'Eat' | 'Drink' | 'Play' | 'Sleep' | 'Learn' | 'Agility'
// Pups follow you everywhere once they're trained, so there's no Follow button. An untrained pup
// stays put: its "Learn" button reads "Pick up", and you carry it to Puppy School.
export const DOG_ACTIONS: DogAction[] = ['Pet', 'Sit', 'Wash', 'Eat', 'Drink', 'Play', 'Sleep', 'Learn', 'Agility']
/** Up in the Park it's a walk: a cuddle, a sit and a game of ball, and the rest waits till you're back. */
const PARK_ACTIONS: DogAction[] = ['Pet', 'Sit', 'Play']

/** The actions the pup's menu offers right now. */
export function menuActions(): DogAction[] {
  return inPark ? PARK_ACTIONS : DOG_ACTIONS
}
let dogPos: P = { x: 8.3, z: 8.2 }
let dogYaw = 200
let dogState: DogState = 'away'
let dogTimer = 1.2
let dogTarget: P | null = null
let dogSpeed = DOG_SPEED
let dogMoving = false
let barkTimer = 0 // seconds left of a bark clip
let goingToBed = false
let doorPhase: 'walk' | 'door' | 'through' = 'walk'
let dogY = FLOOR_Y // raised while hopping into and splashing in the pool
let dogRoom = ROOM_MAIN // which room the pup is in
let vetExitDir = 0 // +1 / -1 while the vet walks to the right / left exit to change rooms

// Up in the park.
let inPark = false
let parkReturnRoom = ROOM_MAIN // the room to go back down to
let parkTimer = 0 // counts down while the camera glides; then the space left behind is hidden

/** Where the vet's walking checks happen: the current room, or the park. */
function vetSpace() {
  return inPark ? PARK_SPACE : getCurrentRoom()
}

/** Step on the arrow tile: glide up to the park. */
function goUpToPark() {
  stopPetting()
  closeMenu()
  hud.selected = false
  vetExitDir = 0
  parkReturnRoom = getCurrentRoom()
  inPark = true
  showPark(true)
  flyToPark()
  parkTimer = PARK_FLY_SECONDS
  vetPos.x = PARK_ARRIVE.x
  vetPos.z = PARK_ARRIVE.z
  vetTarget = { x: PARK_ARRIVE.x - 0.4, z: PARK_ARRIVE.z - 0.4 }
  vetYaw = 225
  hud.room = tl('Park', 'Parque')
  // Following pups ride up too.
  for (const sl of slots)
    withPup(sl, () => {
      if (dogState === 'follow' && dogRoom === parkReturnRoom) {
        dogParkFrom = parkReturnRoom
        dogRoom = PARK_SPACE
        dogPos.x = PARK_ARRIVE.x + 0.3 + slotIndex() * 0.15
        dogPos.z = PARK_ARRIVE.z + 0.3
        dogY = PARK_Y
        dogYaw = 225
        walkNeedTimer = WALK_SECS
      }
    })
}

/** Step on the little house in the park: glide back down to the room you came from. */
function goDownToRoom() {
  inPark = false
  showRoom(parkReturnRoom)
  flyToRoom()
  parkTimer = PARK_FLY_SECONDS
  vetPos.x = ROOM_MIN + 0.65
  vetPos.z = ROOM_MIN + 0.65
  vetTarget = { x: ROOM_MIN + 0.9, z: ROOM_MIN + 0.9 }
  vetYaw = 45
  hud.room = ROOMS[parkReturnRoom].name
  // ...and back down again.
  for (const sl of slots)
    withPup(sl, () => {
      if (dogState === 'follow' && dogRoom === PARK_SPACE) {
        dogRoom = parkReturnRoom
        dogPos.x = ROOM_MIN + 0.45 + slotIndex() * 0.15
        dogPos.z = ROOM_MIN + 0.95
        dogY = FLOOR_Y
        dogYaw = 45
      }
    })
}

let walkNeedTimer = -1 // counts down once a following pup reaches the Park
/** How long a pup has to be out in the park before its walk counts. */
const WALK_SECS = 10
let dogParkFrom = ROOM_MAIN // the room the pup came up to the park from

/** The floor height wherever the pup is. */
function dogFloor() {
  return groundIn(dogRoom, dogPos.x, dogPos.z)
}

/** Ground height at (x, z) in a room or the park (the main room has its raised nap area). */
function groundIn(space: number, x: number, z: number) {
  if (space === PARK_SPACE) return PARK_Y
  if (space === ROOM_MAIN) return groundAt(x, z)
  return FLOOR_Y
}

let vetY = FLOOR_Y // eased towards the ground height, so steps are climbed smoothly

/** The root entity of a room, or of the park. */
function spaceRoot(space: number) {
  return space === PARK_SPACE ? getParkRoot() : ROOMS[space].root
}
const activeProps: Entity[] = [] // bowls / ball currently out

/** Speech bubble over the pup, only if you're in the same room to see it. */
function say(text: string, seconds?: number) {
  if (dogRoom === vetSpace()) sayAnywhere(text, seconds)
  // a woof, arf or yip comes with a bark (heard only if you're in the same room)
  if (/woof|arf|yip/i.test(text)) {
    barkTimer = 0.7
    if (dogRoom === vetSpace() && dogState !== 'away') playBark(dog)
  }
}

/** How tall the current pup stands, in metres. */
function dogTop() {
  return shownHeight(dog.pup)
}

function spawnHeart(x: number, y: number, z: number) {
  if (dogRoom === vetSpace()) heartAnywhere(x, y, z)
}

/** Keeps an entity hanging off a room's root, so it shows (and moves) with that room. */
function setRoomParent(e: Entity, room: number) {
  const t = Transform.getMutable(e)
  const root = spaceRoot(room)
  if (t.parent !== root) t.parent = root
}

/**
 * Walks the pup out of its room towards another room, one neighbour at a time, going out by the
 * left or right exit (whichever is the shorter way round). Returns true once it is in toRoom.
 */
function dogGoThroughDoor(toRoom: number, dt: number): boolean {
  if (dogRoom === toRoom) return true
  if (dogRoom === PARK_SPACE) {
    // Up in the park: trot to where you come up, and hop back down to the room it came up from.
    const home = { x: PARK_ARRIVE.x, z: PARK_ARRIVE.z }
    const moved = stepTowards(dogPos, home, DOG_TROT_SPEED * dt, DOG_R, true)
    dogSpeed = DOG_TROT_SPEED
    if (moved > 0) {
      dogMoving = true
      dogYaw = turnTowards(dogYaw, yawTo(home.x - dogPos.x, home.z - dogPos.z), dt * 8)
    }
    if ((home.x - dogPos.x) ** 2 + (home.z - dogPos.z) ** 2 < 0.01 || moved === 0) {
      dogRoom = dogParkFrom
      dogPos.x = ROOM_MIN + 0.45
      dogPos.z = ROOM_MIN + 0.45
      dogY = FLOOR_Y
    }
    return dogRoom === toRoom
  }
  const ahead = (toRoom - dogRoom + ROOMS.length) % ROOMS.length
  const dir = ahead === ROOMS.length - 1 ? -1 : 1
  const exit = dir > 0 ? EXITS.right : EXITS.left
  const moved = stepTowards(dogPos, exit, DOG_TROT_SPEED * dt, DOG_R, true)
  dogSpeed = DOG_TROT_SPEED
  if (moved > 0) {
    dogMoving = true
    dogYaw = turnTowards(dogYaw, yawTo(exit.x - dogPos.x, exit.z - dogPos.z), dt * 8)
  }
  const close = (exit.x - dogPos.x) ** 2 + (exit.z - dogPos.z) ** 2 < 0.0004
  if (close || moved === 0) {
    // Step across into the neighbour, arriving at its opposite exit and facing into the room.
    dogRoom = neighbour(dogRoom, dir)
    const entry = dir > 0 ? EXITS.left : EXITS.right
    dogPos.x = entry.x
    dogPos.z = entry.z
    dogYaw = dir > 0 ? 90 : 0
  }
  return dogRoom === toRoom
}
/** Trots to a spot in the pup's room (straight there if furniture is in the way). True on arrival. */
function trotTo(p: P, dt: number): boolean {
  const step = DOG_TROT_SPEED * dt
  let moved = stepTowards(dogPos, p, step, DOG_R, true)
  if (moved === 0) {
    const dx = p.x - dogPos.x
    const dz = p.z - dogPos.z
    const d = Math.hypot(dx, dz)
    moved = Math.min(step, d)
    if (d > 0) {
      dogPos.x += (dx / d) * moved
      dogPos.z += (dz / d) * moved
    }
  }
  dogSpeed = DOG_TROT_SPEED
  if (moved > 0) {
    dogMoving = true
    dogYaw = turnTowards(dogYaw, yawTo(p.x - dogPos.x, p.z - dogPos.z), dt * 8)
  }
  return (p.x - dogPos.x) ** 2 + (p.z - dogPos.z) ** 2 < 0.0004
}

let shake = 0 // side-to-side wiggle (degrees) for splashing
// Puppy School lesson
// Lesson 1, Sit: say "Sit!", then give a treat while the pup is actually sitting (three times).
// Lesson 2, Follow: walk to the three marks on the floor with the pup at your heels, calling
// "Come!" when it gets distracted. Then it's trained, and follows you everywhere.
let lessonPhase: 'go' | 'hop' | 'sit' | 'follow' = 'go'
type SitStep = 'wait' | 'think' | 'sitting' | 'distracted' | 'stand'
let sitStep: SitStep = 'wait'
let sitTimer = 0
let lessonDone = 0
let hopFrom = { x: 0, z: 0, y: 0 }
let followStuck = false
/** Following: on its way to its place behind you (it settles once there and you've stopped). */
let trailing = false
/** Being eased aside by another pup: plays the walk for a moment (see separatePups). */
let shuffleT = 0
let shuffleYaw = 0
let stuckTimer = 0
/** How fast the pup is really getting across the ground (smoothed), and how long it has been trying to walk without getting anywhere. */
let realSpeed = 0
let noProgress = 0
const LESSON_GOAL = 3
/** Sits (and paw marks) a lesson needs: just one sit in the tutorial, which ends the lesson. */
const lessonGoal = () => (inTutorial() ? 1 : LESSON_GOAL)
// Agility run
let agPhase: 'go' | 'ready' | 'run' = 'go'
let agS = 0 // metres along the course
let agTime = 0
let agBest = 0
let agY = 0 // height above the floor (jumps, the A-frame)
let agPitch = 0 // nose up/down on the A-frame and over jumps
let agHidden = false // inside the tunnel
let agCall = '' // the last obstacle called out
let sitQuiet = false // a short sit while saying "no thanks" (no need met)
let careAfterNap = false // a nap picked from the menu counts as care

// Props that pop up for menu actions.
let foodBowl: Entity
let waterBowl: Entity
let ball: Entity
let throwsLeft = 0
const ballFrom = { x: 0, z: 0 }
const ballTo = { x: 0, z: 0 }
let ballT = 1 // 0..1 while flying, 1 = landed
// Bath time is a little mini game: hop in, tap the mud to lather it up, tap the suds to rinse them
// off with the hand shower, hop out, up onto the grooming table, and blow-dry until fluffy. Each step is
// hands-on: hold and rub with the sponge, hold and aim the shower, hold the dryer over the wet bits.
type WashPhase = 'walk' | 'in' | 'scrub' | 'rinse' | 'out' | 'todry' | 'up' | 'dry' | 'shakeoff' | 'down'
let washPhase: WashPhase = 'walk'
/** Where each spot sits on the pup, as fractions of its height (y, side) and nose distance (forward). */
const SPOT_AT = [
  { s: 0, y: 0.82, f: -0.05 },
  { s: -0.2, y: 0.6, f: 0.1 },
  { s: 0.2, y: 0.58, f: -0.35 },
  { s: 0, y: 0.98, f: 0.62 },
  { s: 0, y: 0.68, f: -0.55 }
]
/** A patch on the pup: how muddy (dirt), how soapy (suds) and how wet it is, each 0..1. */
type Spot = { mud: Entity; foam: Entity; drip: Entity; state: 'mud' | 'foam' | 'clean'; pop: number; dirt: number; suds: number; wet: number }
let spots: Spot[] = []
/** How many of the spots this bath uses (all of them, or two in the tutorial). */
let washSpots = 0
let fluff = 0 // 0..1 while blow-drying: the fur puffs up
let washWaiting = false
// Dinner: cooking in the kitchen, then serving it up in the bowl
type CookPhase = 'go' | 'cook' | 'chop' | 'carry' | 'stir' | 'serve'
let cookPhase: CookPhase = 'go'
let recipe: string[] = []
let cookOffer: string[] = []
let cookGot: string[] = []
let cookStirs = 0
/** The food being prepared (chopped, then carried to the pot), and how far round you've stirred (degrees). */
let cookItem = ''
let stirTurn = 0
let serveTimer = 0
/** At the bowl yet (eating or drinking)? */
let atBowl = false
/** This pup is using a spare bowl (a second pup eating or drinking at the same time as another). */
let spareBowl = false
/** Seconds a pup heading somewhere has been blocked (it only gives up after a while). */
let stuckFor = 0
let hopT = 0
// a play-date in the park: where, how long, and with whom
let playTimer = 0
let playAt = { x: 8, z: 8 }
let playFriend = ''


// ---------------------------------------------------------------- several pups
// The centre can look after several pups at once (and you can keep one of your own). Every pup is a
// "slot" holding its own copy of the pup state above. The game swaps one slot's state in, runs the
// usual pup code, and swaps it back out, so each pup behaves exactly as a lone pup always has.
// Outside that loop the state of the focused pup (the last one you tapped) is swapped in, which is
// the one the menu, the happiness card and the Match panel are about.

export type Slot = { id: number; pet: boolean; voice: Voice; s: Record<string, any>; h: Record<string, any> }
const slots: Slot[] = []
let cur: Slot
let nextSlotId = 0

function storePup(sl: Slot) {
  sl.s.dog = dog
  sl.s.dogPos = dogPos
  sl.s.dogYaw = dogYaw
  sl.s.dogState = dogState
  sl.s.dogTimer = dogTimer
  sl.s.dogTarget = dogTarget
  sl.s.dogSpeed = dogSpeed
  sl.s.dogMoving = dogMoving
  sl.s.barkTimer = barkTimer
  sl.s.goingToBed = goingToBed
  sl.s.doorPhase = doorPhase
  sl.s.dogY = dogY
  sl.s.dogRoom = dogRoom
  sl.s.walkNeedTimer = walkNeedTimer
  sl.s.dogParkFrom = dogParkFrom
  sl.s.shake = shake
  sl.s.lessonPhase = lessonPhase
  sl.s.sitStep = sitStep
  sl.s.sitTimer = sitTimer
  sl.s.lessonDone = lessonDone
  sl.s.hopFrom = hopFrom
  sl.s.followStuck = followStuck
  sl.s.trailing = trailing
  sl.s.shuffleT = shuffleT
  sl.s.shuffleYaw = shuffleYaw
  sl.s.stuckTimer = stuckTimer
  sl.s.realSpeed = realSpeed
  sl.s.noProgress = noProgress
  sl.s.agPhase = agPhase
  sl.s.agS = agS
  sl.s.agTime = agTime
  sl.s.agY = agY
  sl.s.agPitch = agPitch
  sl.s.agHidden = agHidden
  sl.s.agCall = agCall
  sl.s.sitQuiet = sitQuiet
  sl.s.careAfterNap = careAfterNap
  sl.s.washPhase = washPhase
  sl.s.fluff = fluff
  sl.s.washWaiting = washWaiting
  sl.s.hopT = hopT
  sl.s.traits = traits
  sl.s.openNeeds = openNeeds
  sl.s.matchOwners = matchOwners
  sl.s.chosen = chosen
  sl.s.triedHomes = triedHomes
  sl.s.returning = returning
  sl.s.printNext = printNext
  sl.s.printSide = printSide
  sl.s.printTravel = printTravel
  sl.s.heartTimer = heartTimer
  sl.s.spots = spots
  sl.s.washSpots = washSpots
  sl.s.playTimer = playTimer
  sl.s.playAt = playAt
  sl.s.playFriend = playFriend
  sl.s.cookPhase = cookPhase
  sl.s.recipe = recipe
  sl.s.cookOffer = cookOffer
  sl.s.cookGot = cookGot
  sl.s.cookStirs = cookStirs
  sl.s.cookItem = cookItem
  sl.s.stirTurn = stirTurn
  sl.s.serveTimer = serveTimer
  sl.s.atBowl = atBowl
  sl.s.spareBowl = spareBowl
  sl.s.stuckFor = stuckFor
  sl.h.happy = hud.happy
  sl.h.name = hud.name
  sl.h.breed = hud.breed
  sl.h.traits = hud.traits
  sl.h.pets = hud.pets
}

function loadPup(sl: Slot) {
  dog = sl.s.dog
  dogPos = sl.s.dogPos
  dogYaw = sl.s.dogYaw
  dogState = sl.s.dogState
  dogTimer = sl.s.dogTimer
  dogTarget = sl.s.dogTarget
  dogSpeed = sl.s.dogSpeed
  dogMoving = sl.s.dogMoving
  barkTimer = sl.s.barkTimer
  goingToBed = sl.s.goingToBed
  doorPhase = sl.s.doorPhase
  dogY = sl.s.dogY
  dogRoom = sl.s.dogRoom
  walkNeedTimer = sl.s.walkNeedTimer
  dogParkFrom = sl.s.dogParkFrom
  shake = sl.s.shake
  lessonPhase = sl.s.lessonPhase
  sitStep = sl.s.sitStep
  sitTimer = sl.s.sitTimer
  lessonDone = sl.s.lessonDone
  hopFrom = sl.s.hopFrom
  followStuck = sl.s.followStuck
  trailing = sl.s.trailing ?? false
  shuffleT = sl.s.shuffleT ?? 0
  shuffleYaw = sl.s.shuffleYaw ?? 0
  stuckTimer = sl.s.stuckTimer
  realSpeed = sl.s.realSpeed ?? 0
  noProgress = sl.s.noProgress ?? 0
  agPhase = sl.s.agPhase
  agS = sl.s.agS
  agTime = sl.s.agTime
  agY = sl.s.agY
  agPitch = sl.s.agPitch
  agHidden = sl.s.agHidden
  agCall = sl.s.agCall
  sitQuiet = sl.s.sitQuiet
  careAfterNap = sl.s.careAfterNap
  washPhase = sl.s.washPhase
  fluff = sl.s.fluff
  washWaiting = sl.s.washWaiting
  hopT = sl.s.hopT
  traits = sl.s.traits
  openNeeds = sl.s.openNeeds
  matchOwners = sl.s.matchOwners
  chosen = sl.s.chosen
  triedHomes = sl.s.triedHomes
  returning = sl.s.returning
  printNext = sl.s.printNext
  printSide = sl.s.printSide
  printTravel = sl.s.printTravel
  heartTimer = sl.s.heartTimer
  spots = sl.s.spots
  washSpots = sl.s.washSpots ?? spots.length
  playTimer = sl.s.playTimer
  playAt = sl.s.playAt
  playFriend = sl.s.playFriend
  cookPhase = sl.s.cookPhase ?? 'go'
  recipe = sl.s.recipe ?? []
  cookOffer = sl.s.cookOffer ?? []
  cookGot = sl.s.cookGot ?? []
  cookStirs = sl.s.cookStirs ?? 0
  cookItem = sl.s.cookItem ?? ''
  stirTurn = sl.s.stirTurn ?? 0
  serveTimer = sl.s.serveTimer ?? 0
  atBowl = sl.s.atBowl ?? false
  spareBowl = sl.s.spareBowl ?? false
  stuckFor = sl.s.stuckFor ?? 0
  hud.happy = sl.h.happy
  hud.name = sl.h.name
  hud.breed = sl.h.breed
  hud.traits = sl.h.traits
  hud.pets = sl.h.pets
  useVoice(sl.voice)
  cur = sl
}

/** Runs f with this pup's state swapped in (and the focused pup's back afterwards). */
function withPup<T>(sl: Slot, f: () => T): T {
  if (sl === cur) return f()
  const prev = cur
  storePup(prev)
  loadPup(sl)
  try {
    return f()
  } finally {
    storePup(sl)
    loadPup(prev)
  }
}

/** Makes a pup the focused one (the one the menu and cards are about). */
function focusPup(sl: Slot) {
  if (sl === cur) return
  storePup(cur)
  loadPup(sl)
}

/** A pup's current state (live for the focused pup, saved for the rest). */
function stateOf(sl: Slot): DogState {
  return sl === cur ? dogState : sl.s.dogState
}

/** The other pups' saved state (for checking who's using the bath, the doors and so on). */
function otherPups() {
  return slots.filter((sl) => sl !== cur)
}

/** A fresh pup tucked away in the arrivals kennel, with its own model, bubbles and bath spots. */
function addSlot(pet = false): Slot {
  const sl: Slot = { id: nextSlotId++, pet, voice: makeVoice(), s: {}, h: {} }
  const prev = slots.length ? cur : null
  if (prev) storePup(prev)
  dogPos = { x: arrivals.inside.x, z: arrivals.inside.z }
  dogYaw = 200
  dogState = 'away'
  dogTimer = 1.2 + slots.length * 2.5
  dogTarget = null
  dogSpeed = DOG_SPEED
  dogMoving = false
  barkTimer = 0
  goingToBed = false
  doorPhase = 'walk'
  dogY = FLOOR_Y
  dogRoom = ROOM_MAIN
  walkNeedTimer = -1
  dogParkFrom = ROOM_MAIN
  shake = 0
  lessonPhase = 'go'
  sitStep = 'wait'
  sitTimer = 0
  lessonDone = 0
  hopFrom = { x: 0, z: 0, y: 0 }
  followStuck = false
  trailing = false
  shuffleT = 0
  stuckTimer = 0
  realSpeed = 0
  noProgress = 0
  agPhase = 'go'
  agS = 0
  agTime = 0
  agY = 0
  agPitch = 0
  agHidden = false
  agCall = ''
  sitQuiet = false
  careAfterNap = false
  washPhase = 'walk'
  fluff = 0
  washWaiting = false
  cookPhase = 'go'
  recipe = []
  cookOffer = []
  cookGot = []
  cookStirs = 0
  serveTimer = 0
  atBowl = false
  spareBowl = false
  stuckFor = 0
  hopT = 0
  traits = []
  openNeeds = []
  matchOwners = []
  chosen = null
  triedHomes = []
  returning = null
  printNext = 0
  printSide = 1
  printTravel = 0
  heartTimer = 0
  playTimer = 0
  playAt = { x: 8, z: 8 }
  playFriend = ''
  dog = buildDog(dogPos.x, dogPos.z, randomPup())
  spots = []
  washSpots = SPOT_AT.length
  for (let i = 0; i < SPOT_AT.length; i++) {
    const mud = model(dog.bob, 'mud.glb', [0, 0, 0])
    const foam = model(dog.bob, 'foam.glb', [0, 0, 0])
    // a wet, glossy patch (with a drip) while the pup needs drying
    const drip = part(dog.bob, 'sphere', [0, 0, 0], [0.04, 0.03, 0.04], '#9ED8F5', [0, 0, 0], 0.55)
    setScale(mud, 0, 0, 0)
    setScale(foam, 0, 0, 0)
    setScale(drip, 0, 0, 0)
    spots.push({ mud, foam, drip, state: 'clean', pop: 0, dirt: 0, suds: 0, wet: 0 })
  }
  hud.happy = 1
  hud.name = ''
  hud.breed = dog.pup.name
  hud.traits = ''
  hud.pets = 0
  useVoice(sl.voice)
  cur = sl
  storePup(sl)
  slots.push(sl)
  if (prev) loadPup(prev)
  return sl
}

// ---------------------------------------------------------------- kennels
// The centre's star rating decides how many pups it can look after at once: one kennel to start,
// another at 2, 3, 4 and 5 stars. Your own pup doesn't take a kennel. If the rating dips, nobody is
// turned away; an empty kennel just isn't refilled until the stars come back.

export const MAX_KENNELS = 5
/** Coins for each care job done (a bath, a meal, a lesson...). */
const COINS_PER_JOB = 5
/** Coins for a home that sticks, and for a perfect match. */
const COINS_HOME = 30
const COINS_PERFECT_HOME = 50

// How many pups at once: up to what your stars allow AND the pup places (bed and bowls) you have.
// Two places come with the centre; more are bought with coins. Within that, you choose.

/** Pups at once the centre's star rating allows. */
export function starLimit() {
  // by the best rating you've reached: a home going wrong doesn't take a pup place away again
  return Math.max(1, Math.min(MAX_KENNELS, Math.floor(Math.max(profile.rating, profile.bestRating ?? 0))))
}

/** Pup places (a bed and bowls each) you have: two to start with. */
export function ownedPlaces() {
  return Math.max(2, Math.min(MAX_KENNELS, profile.places ?? 2))
}

/** The most pups you could have at once right now. */
export function maxPups() {
  return Math.min(ownedPlaces(), starLimit())
}

/** How many pups the centre looks after at once: your choice, within what's allowed. */
export function kennels() {
  if (inTutorial()) return 1
  return Math.max(1, Math.min(profile.wantPups ?? maxPups(), maxPups()))
}

/** Cost of the next pup place (bed and bowls), or 0 if you have them all. */
export function placePrice() {
  const owned = ownedPlaces()
  return owned >= MAX_KENNELS ? 0 : PLACE_PRICES[owned - 2]
}
const PLACE_PRICES = [60, 120, 200]

/** One more (+1) or one fewer (-1) pup at once. Pups already here stay until they're adopted. */
export function changeWantPups(d: number) {
  const n = Math.max(1, Math.min(maxPups(), kennels() + d))
  profile.wantPups = n
  markDirty()
  kennelCheck = 0
}

/** Buys the next bed and bowls with coins. True if bought. */
export function buyPlace(): boolean {
  const price = placePrice()
  if (!price || !spendCoins(price)) return false
  const wasMax = kennels() >= maxPups()
  profile.places = ownedPlaces() + 1
  showPlaces(ownedPlaces() - 2, ROOMS[ROOM_MAIN].obstacles, (rects) => furnitureShadows(ROOMS[ROOM_MAIN].root, rects))
  // you were already at your limit: the new bed means room for one more
  if (wasMax && starLimit() >= ownedPlaces()) profile.wantPups = kennels() + 1
  markDirty()
  sfx('chime')
  kennelCheck = 0
  return true
}

/**
 * Earns coins, with a little green "+n" floating up in the world: over the current pup if it earned
 * them (overPup) and you're there to see it, otherwise over your carer.
 */
function earnCoins(n: number, overPup = false) {
  addCoins(n)
  const here = vetSpace()
  // (over the pup it starts above its speech bubble, as it says thank you at the same moment)
  if (overPup && dogRoom === here) spawnCoins(n, spaceRoot(here), dogPos.x, dogY + dogTop() + 0.45, dogPos.z)
  else spawnCoins(n, spaceRoot(here), vetPos.x, vetY + 0.85, vetPos.z)
}

/** A centre pup waiting for a kennel to open up again (adopted, and over the limit). */
function dormant(sl: Slot) {
  return stateOf(sl) === 'away' && (sl === cur ? dogTimer : sl.s.dogTimer) === Infinity
}

let kennelsShown = 1
let kennelCheck = 0

/** Fills kennels up to what the rating allows (waking an empty one, or opening a new one). */
function checkKennels() {
  const centre = slots.filter((sl) => !sl.pet)
  const active = centre.filter((sl) => !dormant(sl))
  const cap = kennels()
  // over the limit (fewer pups wanted, or a save that came in late): anyone still waiting behind the
  // arrivals door stays there; pups already in the centre stay until they find homes
  if (active.length > cap) {
    for (const sl of active.slice().reverse()) {
      if (active.filter((x) => !dormant(x)).length <= cap) break
      if (stateOf(sl) !== 'away') continue
      withPup(sl, () => {
        dogTimer = Infinity
      })
    }
  }
  if (active.length < cap) {
    const wake = centre.find(dormant)
    if (wake)
      withPup(wake, () => {
        dogTimer = 1.5
      })
    else addSlot()
  }
  if (starLimit() > kennelsShown) {
    hud.message =
      starLimit() > ownedPlaces()
        ? tl('Your stars allow another pup! Buy a bed and bowls for them.', 'Suas estrelas permitem mais um filhote! Compre uma caminha e tigelas.')
        : tl('Your stars allow another pup!', 'Suas estrelas permitem mais um filhote!')
    kennelsShown = starLimit()
  }
}

/** Which slot this is among the pups (used to spread followers out behind you). */
function slotIndex() {
  return Math.max(0, slots.indexOf(cur))
}

/** Dev/tests: one more pup in the centre (it comes in through the arrivals door). */
export function devAddPup() {
  // make room for it, so the kennel limit doesn't hold it behind the door
  const n = slots.filter((sl) => !sl.pet).length + 1
  profile.bestRating = Math.max(profile.bestRating ?? 0, n)
  profile.places = Math.max(profile.places ?? 2, n)
  profile.wantPups = Math.max(profile.wantPups ?? 1, n)
  addSlot()
  return slots.length
}

/** Dev/tests: focus pup number i, and how many there are. */
export function devFocus(i: number) {
  if (slots[i]) focusPup(slots[i])
  return slots.length
}

/** Dev/tests: a line about every pup. */
export function devAllPups() {
  return slots.map((sl) => withPup(sl, () => `${hud.name || '-'} (${dogState}, room ${dogRoom})`)).join(' | ')
}

/** Dev/tests: every need met and hearts full (ready for a home, in the main room). */
export function devMakeReady() {
  openNeeds = []
  hud.happy = MAX_HAPPY
}

/** Dev/tests: bring in a saved pet as if the profile had just loaded. */
export function devSpawnPet(pet: Pet) {
  profile.pet = pet
  if (!slots.some((sl) => sl.pet)) spawnPet(pet)
}

/** Switches the language (and remembers it with your profile). */
export function chooseLang(l: Lang) {
  langPicked = true
  setLang(l)
  profile.lang = l
  markDirty()
  hud.room = inPark ? tl('Park', 'Parque') : ROOMS[vetSpace()]?.name ?? hud.room
  // each pup's card line is built from words, so build them again
  for (const sl of slots)
    withPup(sl, () => {
      hud.traits = cur.pet ? petLine() : traits.map((x) => x.label).join('  ·  ')
    })
}

// ---------------------------------------------------------------- park play-dates (game side)
// The park module (parkfriends.ts) handles Caramelo, the resident park dog, and other players' pups.
// These are the hooks it uses into your pups.

/** Extra click handlers for the park (Caramelo, other players' pups). True = handled. */
export const parkTapHandlers: ((cam: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }) => boolean)[] = []

export function isInPark() {
  return inPark
}

/** Your carer in the park: where, and which way it faces. */
export function carerPose() {
  return { x: vetPos.x, z: vetPos.z, yaw: vetYaw }
}

/** Your pups that are up in the park with you (for sharing with other players). */
export function parkPups() {
  const out: { id: number; breed: string; name: string; x: number; z: number; yaw: number; moving: boolean; playing: boolean }[] = []
  for (const sl of slots)
    withPup(sl, () => {
      if (dogRoom !== PARK_SPACE || dogState === 'away') return
      out.push({ id: sl.id, breed: dog.pup.id, name: hud.name, x: dogPos.x, z: dogPos.z, yaw: dogYaw, moving: dogMoving, playing: dogState === 'playdate' })
    })
  return out
}

/**
 * Starts a play-date for one of your pups in the park (the one with this name, or the focused one,
 * or any free one). Returns the pup's name, or '' if none of your pups can play right now.
 */
export function startPlaydate(at: { x: number; z: number }, friend: string, pupName?: string, seconds = 8): string {
  const free = slots.filter((sl) =>
    withPup(sl, () => dogRoom === PARK_SPACE && (dogState === 'follow' || dogState === 'idle' || dogState === 'walk' || dogState === 'listen'))
  )
  const pick = free.find((sl) => withPup(sl, () => hud.name === pupName)) ?? (free.includes(cur) ? cur : free[0])
  if (!pick) return ''
  return withPup(pick, () => {
    dogState = 'playdate'
    playTimer = seconds
    playAt = { x: at.x, z: at.z }
    playFriend = friend
    heartTimer = 0.6
    hud.menu = false
    say(tl('Play time!', 'Hora de brincar!'), 1.2)
    return hud.name
  })
}

/** Dev/tests: hop up to the park. */
export function devGoPark() {
  goUpToPark()
}

// ---------------------------------------------------------------- dev menu

/** Dev: bring a pup in through the arrivals door now (if there isn't one already). */
export function devSpawnDog() {
  if (dogState !== 'away') {
    hud.message = 'Dev: there is already a pup here.'
    return
  }
  dogTimer = 0
}

/** Dev: make the pup vanish on the spot. It stays gone until spawned again. */
export function devDespawnDog() {
  if (dogState === 'away') {
    hud.message = 'Dev: no pup to despawn.'
    return
  }
  stopPetting()
  vetTarget = null
  arrivals.setOpen(false)
  adoptions.setOpen(false)
  hideProps()
  dogY = FLOOR_Y
  dogRoom = ROOM_MAIN
  dogState = 'away'
  dogTimer = Infinity
  hud.selected = false
  hud.menu = false
  hud.message = 'Dev: pup despawned.'
}

/** Dev: send the pup straight to the adoptions door. */
export function devAdoptDog() {
  closeMatch()
  if (!dogInRoom()) {
    hud.message = 'Dev: the pup needs to be in the room first.'
    return
  }
  stopPetting()
  hideProps()
  dogState = 'leave'
  hud.selected = false
  hud.menu = false
  doorPhase = 'walk'
  hud.message = 'Dev: off to meet a new family...'
}

/** True while the pup is in the room and can be clicked and petted. */
function dogInRoom() {
  return dogState !== 'away' && dogState !== 'arrive' && dogState !== 'leave' && dogState !== 'wash'
}

/** Visible only once it has come through a door (it's tucked away inside a kennel otherwise). */
function dogVisible() {
  if (dogState === 'agility' && agPhase === 'run' && agHidden) return false
  return dogState !== 'away' && dogRoom === vetSpace()
}

/** Moves straight towards a point, ignoring furniture (for walking through kennel doors). */
function walkStraight(p: P, target: P, distance: number): boolean {
  const dx = target.x - p.x
  const dz = target.z - p.z
  const len = Math.sqrt(dx * dx + dz * dz)
  if (len <= distance) {
    p.x = target.x
    p.z = target.z
    return true
  }
  p.x += (dx / len) * distance
  p.z += (dz / len) * distance
  return false
}

let wasDown = false

export function setupGame() {
  // On phones: this game is all taps and drags (you're walked by tapping, and the camera is ours), so
  // the explorer's joystick, gamepad buttons and crosshair would only clutter the screen. (Desktop
  // ignores this.)
  TouchScreenControls.createOrReplace(engine.RootEntity, {
    touchInputs: [
      InputAction.IA_POINTER,
      InputAction.IA_PRIMARY,
      InputAction.IA_SECONDARY,
      InputAction.IA_JUMP,
      InputAction.IA_ACTION_3,
      InputAction.IA_ACTION_4,
      InputAction.IA_ACTION_5,
      InputAction.IA_ACTION_6
    ].map((inputAction) => ({ inputAction, hide: true })),
    hideJoystick: true,
    hideCrosshair: true
  })
  // The real avatar stays put (hidden under the backdrop); the vet moves by clicking. Everything is
  // switched off by name as well as "all", emotes included (some explorers let emotes through
  // disableAll), and put back if the explorer ever drops it.
  lockPlayer()
  engine.addSystem(function keepPlayerLocked() {
    if (!InputModifier.has(engine.PlayerEntity)) lockPlayer()
  })
  vet = buildVet(vetPos.x, vetPos.z)
  // (the copy of the player's avatar, the carer, is made once their look has arrived: see vetSystem)
  loadPup(addSlot())
  // your own pup, if you kept one on an earlier visit, is waiting by your side
  onProfileLoaded(() => {
    if (profile.lang) setLang(profile.lang)
    kennelsShown = starLimit()
    showPlaces(ownedPlaces() - 2, ROOMS[ROOM_MAIN].obstacles, (rects) => furnitureShadows(ROOMS[ROOM_MAIN].root, rects))
    if (profile.pet && !slots.some((sl) => sl.pet)) spawnPet(profile.pet)
    restorePups(profile.pups ?? [])
    // a brand new player gets the welcome tutorial; anyone who's played before skips it
    if (profile.tutorial === undefined) {
      const played = profile.homed > 0 || stampedCount() > 0 || !!profile.pet || (profile.pups ?? []).length > 0
      profile.tutorial = played ? TUT_DONE : TUT_START
      markDirty()
      // (a slow save: a pup may already have come in, so it becomes the first tutorial pup)
      const early = slots.find((x) => !x.pet && stateOf(x) !== 'away')
      if (!played && early) withPup(early, tutorialPup)
    }
  })
  buildProps()
  buildPawPrints()
  // things to tap around the rooms and the park, just for fun
  buildTouchables({ duck: bathDuck(), basket: toyBasket(), birdbath: parkBirdbath(), bounceBalloons })
  engine.addSystem(inputSystemUpdate)
  engine.addSystem(vetSystem)
  engine.addSystem(dogSystem)
  engine.addSystem(firstPersonSystem)
  engine.addSystem(saveSystem)
  // the counters along the top: today's, kept between visits, starting again at midnight
  engine.addSystem(() => {
    const d = todayStats()
    hud.arrived = d.arrived
    hud.adopted = d.adopted
    hud.returned = d.returned
  })
  engine.addSystem(rememberPupsSystem)
  engine.addSystem(tutorialSystem)
}

// ---------------------------------------------------------------- input

let dragPixels = 0
/** Spinning the room by dragging: whether this press has, and how fast (degrees/second). */
let spun = false
let spinSpeed = 0
let zoomDrag = 0
let uiPressed = false
/** When the last on-screen button was pressed (game time). */
let uiPressAt = 0
/** Pressing on the zoom wheel: sliding up and down then zooms, until you let go. */
let wheelHeld = false

/** The zoom wheel was pressed (sliding the finger or mouse up/down now zooms). */
export function grabZoomWheel() {
  uiPressed = true
  uiPressAt = time
  wheelHeld = true
  zoomDrag = 0
}

/** Called by the on-screen camera buttons, so the same press doesn't also walk the vet. */
export function markUiPress() {
  uiPressed = true
  uiPressAt = time
}

/**
 * How far a press can move and still be a tap. On a phone it's a share of the screen, not a fixed
 * count: phone screens have so many pixels that a finger's natural wobble on a tap ran past a fixed
 * 18 and spun the room instead (trying to tap a pup for a cuddle sent the room round and round).
 */
function clickMax(): number {
  if (!isMobile()) return CLICK_MAX_PIXELS
  const c = UiCanvasInformation.getOrNull(engine.RootEntity)
  return Math.max(CLICK_MAX_PIXELS_TOUCH, (c?.width ?? 0) * 0.035)
}

/**
 * Mouse: drag sideways to orbit the room; a press that barely moves is a click (walk or pet).
 * Keys: A/D or E/F orbit, W/S zoom. The on-screen buttons do both too.
 */
function inputSystemUpdate(dt: number) {
  trackPointer()
  // Keep the cursor free so it can point into the room.
  if (PointerLock.getOrNull(engine.CameraEntity)?.isPointerLocked) {
    PointerLock.createOrReplace(engine.CameraEntity, { isPointerLocked: false })
  }

  const down = inputSystem.isPressed(InputAction.IA_POINTER)
  // Admin's freecam has the keys and the drag: no taps, spins or zooms for the game meanwhile
  if (isFreecam()) {
    freecamStep(dt, uiPressed)
    if (!down && wasDown) uiPressed = false
    wasDown = down
    return
  }
  // On a phone, a tap on an on-screen button may never show up as a pointer press here, so there's
  // no release to clear the "that was a button" mark, and every touch after it would be ignored
  // (the mini games just stop). Let the mark go once the finger isn't down.
  if (uiPressed && !down && !wasDown && time - uiPressAt > 0.3) {
    uiPressed = false
    wheelHeld = false
  }
  if (down && !wasDown) {
    dragPixels = 0
    zoomDrag = 0
  }
  if (down) {
    const delta = PrimaryPointerInfo.getOrNull(engine.RootEntity)?.screenDelta
    if (delta) {
      dragPixels += Math.abs(delta.x) + Math.abs(delta.y)
      if (wheelHeld) {
        // sliding on the zoom wheel: up is closer, down is further out, smoothly as you slide
        zoomBy(delta.y / (isMobile() ? ZOOM_DRAG_PIXELS * 0.6 : ZOOM_DRAG_PIXELS * 0.8))
      } else if (dragPixels > clickMax() && !uiPressed) {
        // Sideways spins the room. With a mouse, up/down also zooms (drag up = closer), the
        // nearest thing to a scroll wheel, which Decentraland doesn't pass to scenes. On a
        // phone one finger only spins (a wobbly thumb kept zooming by accident): the zoom
        // wheel does the zooming there.
        // on a phone a swipe right across the screen is about two-thirds of a turn, whatever its
        // pixel count (phones have far more pixels per finger-width than a desktop has per mouse move)
        const c = isMobile() ? UiCanvasInformation.getOrNull(engine.RootEntity) : null
        const deg = -delta.x * (c && c.width > 0 ? 240 / c.width : DRAG_SENSITIVITY)
        rotateView(deg)
        if (dt > 0) spinSpeed += (deg / dt - spinSpeed) * 0.5
        spun = true
        if (!isMobile()) zoomBy(delta.y / ZOOM_DRAG_PIXELS)
      }
    }
  }
  // a finger that's stopped moving lets the spin's speed die away
  if (down && spun && !(PrimaryPointerInfo.getOrNull(engine.RootEntity)?.screenDelta?.x)) spinSpeed *= Math.exp(-dt * 12)
  if (!down && wasDown) {
    // a swipe that's still moving when you let go keeps spinning a little (phones)
    // (only a real swipe: a short nudge that only just became a spin doesn't carry on)
    if (spun && isMobile() && dragPixels > clickMax() * 3) flingView(spinSpeed)
    spun = false
    spinSpeed = 0
    if (dragPixels <= clickMax() && !uiPressed) handleClick()
    uiPressed = false
    wheelHeld = false
  }
  wasDown = down

  if (inputSystem.isPressed(InputAction.IA_LEFT)) rotateView(ROTATE_KEY_SPEED * dt)
  if (inputSystem.isPressed(InputAction.IA_RIGHT)) rotateView(-ROTATE_KEY_SPEED * dt)
  if (inputSystem.isTriggered(InputAction.IA_FORWARD, PointerEventType.PET_DOWN)) zoomView(-1)
  if (inputSystem.isTriggered(InputAction.IA_BACKWARD, PointerEventType.PET_DOWN)) zoomView(1)
  if (inputSystem.isTriggered(InputAction.IA_PRIMARY, PointerEventType.PET_DOWN)) rotateView(ROTATE_STEP)
  if (inputSystem.isTriggered(InputAction.IA_SECONDARY, PointerEventType.PET_DOWN)) rotateView(-ROTATE_STEP)
}

let devTapDir: P3 | null = null
let devTapFrom: P3 | null = null
/** Dev/tests: a tap on the floor at (x, z) in the current room's frame, through the real tap code. */
export function devTapAt(x: number, z: number, y = FLOOR_Y) {
  const cam = getCameraPosition()
  const v = { x: x - cam.x, y: y - cam.y, z: z - cam.z }
  const L = Math.hypot(v.x, v.y, v.z)
  devTapDir = { x: v.x / L, y: v.y / L, z: v.z / L }
  handleClick()
  devTapDir = null
}

/** Dev/tests: a tap straight down onto a point (x, y, z) from just above it. */
export function devTapPoint(x: number, y: number, z: number) {
  devTapFrom = { x, y: y + 1.5, z }
  devTapDir = { x: 0, y: -1, z: 0 }
  handleClick()
  devTapDir = null
  devTapFrom = null
}

/** How close a tap has to come to the pup's middle to count as on it (bigger on a phone). */
function pupTapR() {
  return Math.max(0.2, dogTop() * 0.7) * tapGrow('pup')
}

function handleClick() {
  const worldDir = devTapDir ? { x: 0, y: -1, z: 0 } : PrimaryPointerInfo.getOrNull(engine.RootEntity)?.worldRayDirection
  if (!worldDir || isTurning()) return
  // Work in the room frame, like everything else.
  const dir = devTapDir ?? worldDirToRoomFrame(worldDir)
  const cam = devTapFrom ?? getCameraPosition()
  const ray = { cam, dir }
  const here = vetSpace()

  // Up in the park, Caramelo, the people and their dogs take taps first.
  if (inPark) for (const h of parkTapHandlers) if (h(cam, dir)) return
  // A bath in progress takes taps on its pup's spots, whichever pup you were looking at.
  const washing = slots.find((sl) => stateOf(sl) === 'wash')
  if (washing) focusPup(washing)
  // A cuddle or sit bubble over a pup's head: do it.
  const icon = !washing && !isFirstPerson() ? needIconUnderRay(ray, here) : null
  if (icon) {
    const i = slots.findIndex((sl) => sl.id === icon.id)
    if (i >= 0) {
      if (inPark) bioAction(i, icon.kind)
      else useStation(icon.kind, i)
      return
    }
  }
  // A pup's face over a thing: off you both go to it.
  const face = !inPark && !washing && !isFirstPerson() ? faceUnderRay(ray, here) : null
  if (face) {
    const door = (face.kind as string) === 'exit-1' ? -1 : (face.kind as string) === 'exit1' ? 1 : 0
    const f = door ? exitFaces[door][face.k] : null
    const i = door ? f?.i : shownFaces[face.kind]?.[face.k]
    if (i !== undefined) {
      if (f && (f.kind as string) === 'Tour') goToRoom(neighbour(getCurrentRoom(), door))
      else useStation(f ? f.kind : face.kind, i)
      return
    }
  }
  // Otherwise, which pup did the click land on? (The nearest one along the ray.)
  if (!washing) {
    // (on a phone the circles round the pups are much bigger and can overlap: the pup whose
    // middle is nearest the finger, for its size, wins)
    let best: Slot | null = null
    let bestScore = Infinity
    for (const sl of slots) {
      const score = withPup(sl, () => {
        if (!dogVisible()) return -1
        const hx = dogPos.x - cam.x
        const hy = dogY + dogTop() * 0.5 - cam.y
        const hz = dogPos.z - cam.z
        const l = Math.hypot(dir.x, dir.y, dir.z) || 1
        const a = (hx * dir.x + hy * dir.y + hz * dir.z) / l
        if (a <= 0) return -1
        const d2 = hx * hx + hy * hy + hz * hz - a * a
        const r = pupTapR()
        return d2 < r * r ? d2 / (r * r) : -1
      })
      if (score >= 0 && score < bestScore) {
        best = sl
        bestScore = score
      }
    }
    if (best) focusPup(best)
  }

  // Did the click land on the pup? (A sphere around its body and head.)
  const cx = dogPos.x - cam.x
  const cy = dogY + dogTop() * 0.5 - cam.y
  const cz = dogPos.z - cam.z
  const len = Math.sqrt(dir.x * dir.x + dir.y * dir.y + dir.z * dir.z) || 1
  const along = (cx * dir.x + cy * dir.y + cz * dir.z) / len
  if (along > 0) {
    const px = cx - (dir.x / len) * along
    const py = cy - (dir.y / len) * along
    const pz = cz - (dir.z / len) * along
    const r = pupTapR()
    const onPup = dogVisible() && px * px + py * py + pz * pz < r * r
    if (dogState === 'wash') {
      const want = washPhase === 'scrub' ? 'mud' : washPhase === 'rinse' ? 'foam' : null
      const spot = want ? spotUnderRay({ x: cam.x, y: cam.y, z: cam.z }, dir, want) : -1
      if (washTap(spot, onPup)) return
    }
    if (onPup && dogState !== 'carried') {
      if (!dogInRoom()) return
      // your own pup tucked up in bed: a tap wakes it, and it follows you again
      if (cur.pet && dogState === 'nap' && dogTimer > BEDTIME / 2) {
        dogState = 'follow'
        dogTimer = 0
        say(tl('*yawn* Morning!', '*bocejo* Bom dia!'), 1.4)
        hud.message = tl(`${hud.name} is awake and ready to go!`, `${hud.name} acordou e está pronto para ir!`)
        return
      }
      // mid-lesson, the pup is busy listening to you (lure it with the treat)
      if (dogState === 'learn' && lessonPhase !== 'go') return
      // having dinner made (use the cooking buttons), or eating it
      if (dogState === 'dinner' || dogState === 'eat') return
      if (dogState === 'ready') openMatch()
      // its profile: its life story, a cuddle, a sit
      else openMenu()
      return
    }
  }

  // in first person you're busy at the mini game
  if (isFirstPerson()) return
  // nor while holding a treat out for the Sit lesson (a tap there gives the treat)
  if (treatAt && time - lureSeen < 0.25) return

  // One of the things in the room. With faces over it: the first pup's job. Otherwise just for fun.
  const item = !inPark ? stationUnderRay(ray, here) : null
  const fun = touchUnderRay(ray, here)
  if (item && !(fun?.tc.small && fun.along < item.along + 0.3)) {
    const waiting = shownFaces[item.st.kind] ?? []
    if (waiting.length) {
      useStation(item.st.kind, waiting[0])
      return
    }
  }
  if (fun) {
    poke(fun.tc)
    if (inPark) parkHold = 1.5
    return
  }

  if (dir.y >= -0.001) return
  // Up in the park you walk wherever you tap on the lawn (your pups come along).
  if (inPark) {
    if (introducing || parkTimer > 0) return
    const tp = (PARK_Y - cam.y) / dir.y
    const at = nearestFree(cam.x + dir.x * tp, cam.z + dir.z * tp, VET_R, PARK_SPACE)
    stopPetting()
    vetPath = [at]
    vetTarget = at
    showMarker(at.x, at.z, PARK_Y)
    return
  }
  // An arrow on the floor at a doorway: through to the room next door.
  const t = (FLOOR_Y - cam.y) / dir.y
  const fx = cam.x + dir.x * t
  const fz = cam.z + dir.z * t
  // In the Follow lesson: a glowing paw mark, to walk to (your student at your heels).
  if (here === ROOM_SCHOOL && slots.some((sl) => stateOf(sl) === 'learn' && withPup(sl, () => lessonPhase === 'follow'))) {
    const m = FOLLOW_MARKS.find((p) => (fx - p.x) ** 2 + (fz - p.z) ** 2 < 0.4 * 0.4)
    if (m) {
      walkTo(m, true)
      showMarker(m.x, m.z)
      return
    }
  }
  for (const [exit, d] of [
    [EXITS.left, -1],
    [EXITS.right, 1]
  ] as [{ x: number; z: number }, number][]) {
    if ((fx - exit.x) ** 2 + (fz - exit.z) ** 2 < EXITS.reach * EXITS.reach) {
      if (busyWithJob()) return
      goToRoom(neighbour(getCurrentRoom(), d))
      return
    }
  }
  // (just the floor: nothing to do there. You go where things are, not where you click.)
}

// ---------------------------------------------------------------- going along with the pup
// When you send a pup off to do something (a nap, a drink, a bath, dinner, an agility run), you go
// with it: following a little behind, through the rooms, until it gets there. Tap anywhere to stop
// following and go your own way.

let escort: Slot | null = null

/** Go along with the focused pup on its way to the job it's just been given. */
function escortPup() {
  if (cur.pet && dogState === 'follow') return
  escort = cur
}

/** True while the pup is still on its way (not yet at its bed, bowl, tub, course or kitchen). */
function onItsWay() {
  switch (dogState) {
    case 'bedtime':
      return true
    case 'drink':
      return !atBowl
    case 'eat':
      return spareBowl && !atBowl
    case 'wash':
      return washPhase === 'walk'
    case 'agility':
      return agPhase === 'go'
    case 'dinner':
      return !atBowl
    default:
      return false
  }
}

// ---------------------------------------------------------------- pups keep their own space
// Pups walk straight through one another when they need to (no bumping or getting stuck on each
// other on the way somewhere). Only once two have stopped, overlapping, do they gently shuffle
// apart. A pup that's busy with something in its spot (napping, in the bath, at a lesson, eating,
// waiting for a family) holds its ground and the other one steps aside.

/** States where a pup stays exactly where it is (the other pup gives way). */
const HOLDS_GROUND: DogState[] = ['nap', 'wash', 'learn', 'eat', 'dinner', 'ready', 'agility', 'leave', 'arrive', 'petted', 'wait', 'playdate', 'introduce']

function separatePups(dt: number) {
  const list = slots.map((sl) =>
    withPup(sl, () => ({
      sl,
      room: dogRoom,
      x: dogPos.x,
      z: dogPos.z,
      // about half its length: pups are longer than they are wide
      r: dogTop() * 0.45 + 0.04,
      fixed: (HOLDS_GROUND.includes(dogState) && !(dogState === 'eat' && !atBowl)) || (dogState === 'drink' && atBowl),
      // (on its way somewhere: it passes through, nobody gets pushed)
      skip: dogState === 'away' || dogState === 'carried' || !dogVisible() || dogY > groundIn(dogRoom, dogPos.x, dogPos.z) + 0.12 || (dogMoving && shuffleT <= 0)
    }))
  )
  // gently: a little shuffle apart, never a shove
  const ease = Math.min(1, dt * 2.5)
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i]
      const b = list[j]
      if (a.skip || b.skip || a.room !== b.room) continue
      let dx = b.x - a.x
      let dz = b.z - a.z
      let d = Math.hypot(dx, dz)
      const want = a.r + b.r
      if (d >= want) continue
      if (d < 1e-4) {
        // exactly on top of each other: part them sideways (a different way for each pair)
        const ang = (a.sl.id * 2.4 + b.sl.id * 1.3) % (Math.PI * 2)
        dx = Math.cos(ang)
        dz = Math.sin(ang)
        d = 1
      }
      const push = (want - d) * ease
      // a busy pup holds its ground and the other steps round it; two busy pups share the shuffle
      const wa = a.fixed && !b.fixed ? 0 : b.fixed && !a.fixed ? 1 : 0.5
      const wb = 1 - wa
      const nudge = (p: typeof a, k: number, sign: number) => {
        if (k <= 0) return
        const nx = p.x + sign * (dx / d) * push * k
        const nz = p.z + sign * (dz / d) * push * k
        if (!isFree(nx, nz, DOG_R, true, p.room)) return
        p.x = nx
        p.z = nz
        withPup(p.sl, () => {
          dogPos.x = nx
          dogPos.z = nz
          // a standing pup that gets eased aside steps aside (walks), rather than gliding
          if (push * k > 0.0004) {
            shuffleT = 0.25
            shuffleYaw = yawTo(sign * dx, sign * dz)
          }
        })
      }
      nudge(a, wa, -1)
      nudge(b, wb, 1)
    }
}

/** Dev/tests: how close the closest two pups in the same room are, against how far apart they should be. */
export function devPupGap() {
  let worst = Infinity
  for (let i = 0; i < slots.length; i++)
    for (let j = i + 1; j < slots.length; j++) {
      const a = withPup(slots[i], () => ({ room: dogRoom, x: dogPos.x, z: dogPos.z, r: dogTop() * 0.45 + 0.04, on: dogState !== 'away' && dogVisible() }))
      const b = withPup(slots[j], () => ({ room: dogRoom, x: dogPos.x, z: dogPos.z, r: dogTop() * 0.45 + 0.04, on: dogState !== 'away' && dogVisible() }))
      if (!a.on || !b.on || a.room !== b.room) continue
      worst = Math.min(worst, Math.hypot(a.x - b.x, a.z - b.z) / (a.r + b.r))
    }
  return worst
}

// ---------------------------------------------------------------- welcome tutorial
// A new player's first pup shows them round, in about a minute and a half:
//   a tour of the whole centre (the pup at your heels: Main Room, Bathroom, Puppy School, Agility
//   Course, through the arrows on the floor), then up to the park for its walk, back home for a
//   cuddle (the last heart always comes from a cuddle), and off to its new family.
// One pup at a time until it's done. Steps (saved, so a reload carries on):
//   10 waiting for the pup · 11 the tour · 12 off to the park · 13 the walk · 14 home for a cuddle
//   15 find it a home · 16 well done (a few seconds) · 99 done.
// (Older saves used 0 to 5: a 0 starts this tutorial; anything later counts as done.)

const TUT_DONE = 99
const TUT_START = 10
let tutTimer = 0
/** The rooms seen on the tour so far. */
const toured = new Set<number>()

/** True while the welcome tutorial is running. */
let tutForced = false
/** A language chosen this visit (the tutorial opens by asking, see needsLangPick). */
let langPicked = false

/**
 * The tutorial opens with a choice of language, before the first pup comes in: asked at its start
 * (a new player, or the tutorial started again), and of anyone part-way through it who has never
 * picked one. Arrivals and the tutorial wait until it's answered.
 */
function needsLangPick() {
  return inTutorial() && !langPicked && (tutStep() === TUT_START || !profile.lang)
}
export function inTutorial() {
  return (isProfileLoaded() || tutForced) && profile.tutorial !== undefined && profile.tutorial < TUT_DONE
}

/** The tutorial's step (an old save's 0 is the start). */
function tutStep() {
  const s = profile.tutorial ?? TUT_DONE
  return s === 0 ? TUT_START : s
}

function setTutorial(step: number) {
  if (profile.tutorial === step) return
  profile.tutorial = step
  markDirty()
}

/** A new arrival during the tutorial: the pup that shows you round. */
function tutorialPup() {
  // (only the first pup: later arrivals, while the last tip shows, are ordinary pups)
  if (!inTutorial() || tutStep() !== TUT_START) return
  // always a vira-lata caramelo: Brazil's own dog, and the first pup every new player meets
  const caramelo = PUPS.find((p) => p.id === 'caramelo')
  if (caramelo && dog.pup.id !== caramelo.id) {
    setPupBreed(dog, caramelo)
    hud.breed = dog.pup.name
  }
  const byId = (id: string) => TRAITS.find((t) => t.id === id)!
  // muddy, sporty and restless (a perfect match for the Farmer); its needs come one at a time,
  // round the whole centre (see TUT_STEPS)
  traits = [byId('digger'), byId('sporty'), byId('restless')]
  openNeeds = [byId(TUT_STEPS[0].trait)]
  hud.traits = traits.map((t) => t.label).join('  ·  ')
  hud.happy = 0
  toured.clear()
  setTutorial(TUT_STEPS[0].step)
}

/** The tutorial's pup (the one centre pup there is) and how it's doing. */
function tutorialPupNow() {
  const sl = slots.find((x) => !x.pet && stateOf(x) !== 'away')
  if (!sl) return null
  return withPup(sl, () => ({ sl, name: hud.name, state: dogState, happy: hud.happy, room: dogRoom, needs: openNeeds.map((t) => t.need) }))
}

/** The tour pup's face over the arrow to the next room (step 11). */
function tourNext(): number {
  return neighbour(getCurrentRoom(), 1)
}

/** In the tour, the cuddle at the end: a heart over its head. */
function tutorialWantsCuddle() {
  return inTutorial() && tutStep() === T_CUDDLE && wantsCuddle()
}

/**
 * Every need met, but a heart short: the last heart always comes from a cuddle, so the pup wants
 * one (a heart over its head says so).
 */
function wantsCuddle() {
  return !cur.pet && !openNeeds.length && hud.happy < MAX_HAPPY && !['ready', 'leave', 'arrive', 'away'].includes(dogState) && (!inTutorial() || tutStep() >= T_CUDDLE)
}

/** The needs met wherever the pup is (a cuddle, a sit): they show over its head. */
function bodyNeeds(): ('Pet' | 'Sit')[] {
  const out = needsToShow()
    .map((t) => t.need)
    .filter((n) => n === 'Pet' || n === 'Sit') as ('Pet' | 'Sit')[]
  if (wantsCuddle() && !out.includes('Pet')) out.unshift('Pet')
  return out
}

/** Each room's name, and its picture for the tip. */
const TOUR_ROOM = [bi('Main Room', 'Sala Principal'), bi('Bathroom', 'Banheiro'), bi('Puppy School', 'Escolinha'), bi('Agility Course', 'Agility')]
const TOUR_ICON = ['Eat', 'Wash', 'Learn', 'Agility']

const icon = (n: string) => `assets/ui/needs/${n}.png`

/**
 * The tutorial's jobs, in order. You go along to each one by yourself (the pup's next need comes
 * up as the last is done); the player does the hands-on part: kibble and one stir, two muddy
 * patches to wash and dry, one Sit!, then watch the agility run and a quick nap, a quick game of
 * fetch in the park, home, a cuddle, and the one family that's a perfect match.
 */
const T_CUDDLE = 26
const T_HOME = 27
const T_WELL_DONE = 28
const TUT_STEPS: { step: number; trait: string; need: NeedKind; tip: Bi }[] = [
  { step: 20, trait: 'greedy', need: 'Eat', tip: bi('Dinner time!', 'Hora do jantar!') },
  { step: 21, trait: 'digger', need: 'Wash', tip: bi('Bath time!', 'Hora do banho!') },
  { step: 22, trait: 'clever', need: 'Learn', tip: bi('School time!', 'Hora da escola!') },
  { step: 23, trait: 'sporty', need: 'Agility', tip: bi('Zoomies!', 'Energia!') },
  { step: 24, trait: 'sleepy', need: 'Sleep', tip: bi('Nap time', 'Hora da soneca') },
  { step: 25, trait: 'restless', need: 'Walk', tip: bi('Walkies!', 'Passeio!') }
]
/** The tutorial's fetch in the park: not yet, on, or over. */
let tutFetch: '' | 'on' | 'over' = ''
/** States a pup can be set off on its next job from. */
const TUT_FREE = ['idle', 'walk', 'follow', 'sit', 'listen', 'wait']

/**
 * The tutorial can be played without reading a word: you go along to each job by yourself, a big
 * arrow bobs over the button or thing to tap, and the tip is a picture and a few words.
 */
function tutorialSystem(dt: number) {
  hud.tutPoint = ''
  hud.langPick = needsLangPick()
  if (!inTutorial() || hud.langPick) {
    hud.tip = ''
    setTutorialPointer(undefined, 0, 0, 0, dt)
    return
  }
  const p = tutorialPupNow()
  const step = tutStep()
  // where the arrow points this frame (in the room's or park's frame)
  let point: { space: number; x: number; y: number; z: number } | null = null
  const job = TUT_STEPS.findIndex((x) => x.step === step)
  if (step === TUT_START) {
    hud.tip = tl('Your first pup is coming!', 'Seu primeiro filhote está chegando!')
    hud.tipIcon = icon('Pet')
    // (a reload: the pup's already here)
    if (p && p.state !== 'arrive') withPup(p.sl, tutorialPup)
  } else if (job >= 0) {
    const J = TUT_STEPS[job]
    hud.tip = tl(J.tip.en, J.tip.pt)
    hud.tipIcon = icon(J.need)
    if (!p) {
      setTutorial(TUT_DONE)
      return
    }
    const done = !p.needs.includes(J.need)
    if (J.need === 'Walk') tutorialPark(dt, p, done)
    else if (done) {
      // the job's done: once the pup's said thank you, on to the next one
      if (TUT_FREE.includes(p.state) || p.state === 'happy') {
        tutTimer -= dt
        if (tutTimer <= 0 && p.state !== 'happy') tutNext(job, p)
      }
    } else if (!busyWithJob() && TUT_FREE.includes(p.state) && !travel && !hud.mini && !isTurning() && !inPark) {
      // off you go to the next job, by yourself
      tutTimer -= dt
      if (tutTimer <= 0) {
        tutTimer = 1
        useStation(J.need, slots.indexOf(p.sl))
      }
    } else tutTimer = Math.max(tutTimer, 0.6)
    // the button to tap in a mini game: the kibble
    withPup(p.sl, () => {
      if (dogState === 'dinner' && cookPhase === 'cook') hud.tutPoint = 'mini'
    })
  } else if (step === T_CUDDLE) {
    if (!p) return setTutorial(TUT_DONE)
    if (p.state === 'ready') {
      setTutorial(T_HOME)
      return
    }
    hud.tipIcon = icon('Pet')
    hud.tip = tl(`Give ${p.name} a cuddle`, `Faça um carinho em ${p.name}`)
    // over the heart over its head
    const at = withPup(p.sl, () => ({ room: dogRoom, x: dogPos.x, y: dogY + dogTop() + 0.4, z: dogPos.z }))
    if (at.room === vetSpace() && p.state !== 'petted' && !wantsToPet) point = { space: at.room, x: at.x, y: at.y, z: at.z }
  } else if (step === T_HOME) {
    if (!p || p.state === 'leave') {
      setTutorial(T_WELL_DONE)
      tutTimer = 6
      sfx('chime')
      return
    }
    hud.tipIcon = icon('Pet')
    hud.tip = hud.match ? tl(`The perfect family for ${p.name}!`, `A família perfeita para ${p.name}!`) : tl(`${p.name} is ready for a home!`, `${p.name} está pronto para um lar!`)
    if (hud.match) hud.tutPoint = 'match'
    // over its face on the Adoptions door
    else if (p.room === ROOM_MAIN && getCurrentRoom() === ROOM_MAIN && !inPark) {
      const st = stationOf('Home')
      if (st) point = { space: ROOM_MAIN, x: st.face.x, y: st.face.y + 0.22, z: st.face.z }
    }
  } else if (step === T_WELL_DONE) {
    hud.tip = tl('Well done!', 'Muito bem!')
    hud.tipIcon = icon('Pet')
    tutTimer -= dt
    if (tutTimer <= 0) setTutorial(TUT_DONE)
  } else {
    // (an old save part-way through an older tutorial: it's done)
    setTutorial(TUT_DONE)
  }
  const busy = isFirstPerson() || !!hud.mini || hud.menu || isTurning()
  if (point && !busy) setTutorialPointer(spaceRoot(point.space), point.x, point.y, point.z, dt)
  else setTutorialPointer(undefined, 0, 0, 0, dt)
}

/** On to the tutorial's next job: the pup's next need comes up (or, after the park, the cuddle). */
function tutNext(job: number, p: NonNullable<ReturnType<typeof tutorialPupNow>>) {
  const next = TUT_STEPS[job + 1]
  tutTimer = 0.8
  sfx('chime')
  if (!next) {
    setTutorial(T_CUDDLE)
    return
  }
  withPup(p.sl, () => {
    const t = TRAITS.find((x) => x.id === next.trait)
    if (t && !openNeeds.includes(t)) openNeeds.push(t)
    say(tl(next.tip.en, next.tip.pt), 1.4)
  })
  setTutorial(next.step)
}

/** The tutorial's walk: up to the park, a quick game of fetch, and home again by yourself. */
function tutorialPark(dt: number, p: NonNullable<ReturnType<typeof tutorialPupNow>>, done: boolean) {
  if (!inPark) {
    if (done) {
      // home again: on to the cuddle
      tutFetch = ''
      tutNext(TUT_STEPS.length - 1, p)
      return
    }
    // the arrow on the Go to Park button: you take the pup up yourself
    tutFetch = ''
    if (!busyWithJob() && TUT_FREE.includes(p.state) && !hud.mini && !isTurning()) hud.tutPoint = 'park'
    return
  }
  if (parkTimer > 0) return
  const on = fetchOn()
  if (tutFetch === '' && !on) {
    // a quick game of fetch with the nearest walker
    if (p.state === 'follow' || p.state === 'idle' || p.state === 'walk') {
      tutTimer -= dt
      if (tutTimer <= 0 && startTutorialFetch()) tutFetch = 'on'
    }
    return
  }
  if (tutFetch === 'on' && !on) {
    tutFetch = 'over'
    tutTimer = 1.4
  }
  if (tutFetch !== 'over') return
  // after the game: the walk counts, and the arrow's on the Go home button
  if (p.state === 'playdate' || p.state === 'introduce') return
  withPup(p.sl, () => {
    if (meetNeed('Walk')) dogState = 'follow'
  })
  tutTimer -= dt
  if (tutTimer <= 0) {
    withPup(p.sl, () => {
      if (dogState === 'happy') {
        dogState = 'follow'
        dogTimer = 0
      }
    })
    hud.tutPoint = 'park'
    hud.tip = tl('Home time!', 'Hora de voltar!')
  }
}

/** Dev/tests: start the tutorial as a new player would (or skip it). */
export function devTutorial(step: number | undefined) {
  profile.tutorial = step
  tutForced = true
}

// ---------------------------------------------------------------- needs at a glance
// A card for every pup that needs something: its face and an icon per need. Tap an icon and that job
// starts, wherever the pup is: you go along to it first if it's in another room.

let pendingNeed: { sl: Slot; need: NeedKind } | null = null

/** The need the pup is being looked after for right now (so it doesn't ask for it meanwhile). */
function needNow(): NeedKind | null {
  switch (dogState) {
    case 'dinner':
    case 'eat':
      return 'Eat'
    case 'drink':
      return 'Drink'
    case 'wash':
      return 'Wash'
    case 'learn':
    case 'carried':
      return 'Learn'
    case 'play':
      return 'Play'
    case 'agility':
      return 'Agility'
    case 'bedtime':
    case 'nap':
      return 'Sleep'
    case 'petted':
      return 'Pet'
    default:
      return dogRoom === PARK_SPACE ? 'Walk' : null
  }
}

/** Its open needs, less the one it's busy with. */
function needsToShow(): Trait[] {
  const now = needNow()
  return now ? openNeeds.filter((t) => t.need !== now) : openNeeds
}

// ---------------------------------------------------------------- faces over the things
// Each pup that needs something shows its face over the thing that does it: the kitchen, the water
// bowl, the beds, the toy basket, the bath, the Puppy School mat, the Agility Course (and the
// Adoptions door once it's ready for a home). Tap a face, or the thing, and you and the pup head
// over and get on with it. The map shows the faces in the other rooms, and the Go to Park button
// the pups who'd like a walk.

/** Busy with a job, or not around: its face doesn't show. */
const ON_A_JOB: DogState[] = ['away', 'arrive', 'leave', 'carried', 'wash', 'learn', 'agility', 'dinner', 'eat', 'drink', 'bedtime', 'nap', 'play', 'playdate', 'introduce', 'petted']

/** Every face waiting over a thing: whose (slot index and breed) and which thing. */
export function waitingFaces(): { i: number; id: string; name: string; kind: StationKind }[] {
  const out: { i: number; id: string; name: string; kind: StationKind }[] = []
  slots.forEach((sl, i) =>
    withPup(sl, () => {
      if (!dog.pup) return
      if (dogState === 'ready') {
        if (dogRoom === ROOM_MAIN) out.push({ i, id: dog.pup.id, name: hud.name, kind: 'Home' })
        return
      }
      if (ON_A_JOB.includes(dogState)) return
      for (const t of needsToShow()) if (t.need !== 'Pet' && t.need !== 'Sit') out.push({ i, id: dog.pup.id, name: hud.name, kind: t.need })
    })
  )
  return out
}

/** The faces shown over each thing this frame, as slot indexes (to know whose face was tapped). */
const shownFaces: Partial<Record<StationKind, number[]>> = {}
/** The faces over the doorway arrows (-1 left, 1 right): whose, and what for. */
const exitFaces: Record<number, { i: number; kind: StationKind }[]> = { [-1]: [], [1]: [] }

function stationFacesStep() {
  for (const k of Object.keys(shownFaces)) delete shownFaces[k as StationKind]
  exitFaces[-1] = []
  exitFaces[1] = []
  if (inPark || isFirstPerson() || hud.mini || hud.match) {
    clearStationFaces()
    return
  }
  const here = getCurrentRoom()
  const all = waitingFaces()
  for (const st of STATIONS) {
    const mine = st.room === here ? all.filter((f) => f.kind === st.kind) : []
    shownFaces[st.kind] = mine.map((f) => f.i)
    setStationFaces(
      st.kind,
      mine.map((f) => f.id)
    )
  }
  // Jobs in other rooms: the pup's face over the arrow on the floor that way (the shorter way
  // round), and a cuddle or a sit for a pup in another room too. Tap it and off you go.
  const away: { i: number; id: string; kind: StationKind; room: number }[] = all.filter((f) => f.kind !== 'Walk' && stationRoom(f.kind) >= 0 && stationRoom(f.kind) !== here).map((f) => ({ ...f, room: stationRoom(f.kind) }))
  slots.forEach((sl, i) =>
    withPup(sl, () => {
      if (!dog.pup || ON_A_JOB.includes(dogState) || dogState === 'ready' || dogRoom === here || dogRoom === PARK_SPACE) return
      for (const n of bodyNeeds()) away.push({ i, id: dog.pup.id, kind: n, room: dogRoom })
    })
  )
  const ids: Record<number, string[]> = { [-1]: [], [1]: [] }
  for (const f of away) {
    const ahead = (f.room - here + ROOMS.length) % ROOMS.length
    const dir = ahead === ROOMS.length - 1 ? -1 : 1
    exitFaces[dir].push({ i: f.i, kind: f.kind })
    ids[dir].push(f.id)
  }
  // On the tutorial's tour: the pup's face over the arrow to the next room.
  if (inTutorial() && tutStep() === 11 && !inPark) {
    const t = tutorialPupNow()
    if (t && t.state === 'follow') {
      exitFaces[1].unshift({ i: slots.indexOf(t.sl), kind: 'Tour' as StationKind })
      ids[1].unshift(withPup(t.sl, () => dog.pup.id))
    }
  }
  // (each room has its own pair of doorway rows: only this room's show)
  for (const d of [-1, 1]) setStationFaces((d < 0 ? 'exit-1' : 'exit1') as StationKind, ids[d], here)
}

/** A job in progress needs you (a bath, cooking, the Sit lesson): you can't wander off to another. */
function busyWithJob() {
  const t = taskSpot()
  if (!t) return false
  const who = slots.find((sl) => ['wash', 'dinner', 'learn'].includes(stateOf(sl)))
  if (who) hud.message = withPup(who, () => tl(`Let's finish with ${hud.name} first!`, `Vamos terminar com ${hud.name} primeiro!`))
  return true
}

/**
 * You tapped a pup's face over a thing (or the thing itself, or a need on its profile): you and the
 * pup go there and get on with it. The pup heads over by itself for the bowls, the beds, the bath and
 * the agility course, and you walk along the room's set path (through the rooms if need be). For a
 * lesson you fetch it and carry it to Puppy School; for a game of ball you meet at the toy basket.
 */
export function useStation(kind: StationKind, i: number) {
  const sl = slots[i]
  if (!sl || isFirstPerson() || hud.mini || hud.match) return
  if (kind === 'Walk') {
    goToPark()
    return
  }
  if (inPark) return
  if (busyWithJob()) return
  focusPup(sl)
  closeMenu()
  hud.selected = true
  escort = null
  pendingNeed = null
  approach = null
  const st = stationOf(kind)
  if (kind === 'Home') {
    if (dogState !== 'ready') return
    sfx('tap')
    if (st) travelTo(st.room, st.carer)
    // from another room you walk back to the main room first, and the families come in once
    // you're there (matchStep); already in it, they come straight away
    if (travel) matchFor = cur
    else openMatch()
    return
  }
  if (!dogInRoom() || dogState === 'carried') return
  sfx('tap')
  const need = kind as NeedKind
  // a cuddle needs you there: in another room, you go to it first
  if (need === 'Pet' && dogRoom !== vetSpace()) {
    approach = { sl, kind: 'Pet', t: 0 }
    return
  }
  // a sit or a game of ball starts straight away, wherever the pup is (you head to its room)
  if (need === 'Sit' || need === 'Play' || need === 'Pet') {
    const room = dogRoom
    doAction(need as DogAction)
    escort = null
    if (room !== vetSpace() && room !== PARK_SPACE) travelTo(room, null)
    return
  }
  // the rest (a lesson included): it heads over by itself, and the job starts as soon as it's
  // there; you go along
  doAction(need as DogAction)
  // (you walk to the thing along your own path, rather than trailing behind the pup)
  escort = null
  if (needNow() !== need) return // a polite no (it doesn't need it), or someone's using it
  if (st) travelTo(st.room, st.carer)
}

// ---------------------------------------------------------------- set paths
// You don't walk wherever you click: you go where things are, along each room's set path. Routes go
// straight from thing to thing, or through the middle of the room (its hub) when furniture is in the
// way, and through the open doorways from room to room.

const HUBS: P[] = [
  { x: 7.05, z: 7.05 },
  { x: 8.3, z: 8.2 },
  { x: 7.4, z: 7.35 },
  { x: 7.75, z: 8.05 }
]
let vetPath: P[] = []
/** On your way to another room (and where to stand once you're there). */
let travel: { room: number; then: P | null } | null = null
/** Going over to a pup to do something with it (a cuddle, a sit, scooping it up for a lesson). */
let approach: { sl: Slot; kind: DogAction; t: number } | null = null
/** Waiting at the toy basket for a pup to come and play. */
let ballCall: { sl: Slot; t: number } | null = null

function segmentClear(a: P, b: P, space: number) {
  const d = Math.hypot(b.x - a.x, b.z - a.z)
  const n = Math.ceil(d / 0.1)
  for (let i = 1; i < n; i++) {
    const k = i / n
    if (!isFree(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, VET_R, false, space)) return false
  }
  return true
}

/** Walks you to a spot along the set path (exact: to that very spot, e.g. a doorway). */
function walkTo(goal: P, exact = false) {
  const space = vetSpace()
  const g = exact ? { x: goal.x, z: goal.z } : nearestFree(goal.x, goal.z, VET_R, space)
  vetPath = []
  if (space !== PARK_SPACE) {
    const hub = HUBS[space]
    const viaHub = !segmentClear(vetPos, g, space) && Math.hypot(vetPos.x - hub.x, vetPos.z - hub.z) > 0.3 && Math.hypot(g.x - hub.x, g.z - hub.z) > 0.3
    if (viaHub) vetPath.push({ x: hub.x, z: hub.z })
  }
  vetPath.push(g)
  vetTarget = vetPath[0]
}

/** Where your walk ends (the last spot on the path), or null. */
function walkGoal(): P | null {
  return vetPath.length ? vetPath[vetPath.length - 1] : vetTarget
}

/** Heads for another room through the doorways (the shorter way round), then to a spot there. */
function travelTo(room: number, then: P | null) {
  if (inPark) return
  stopPetting()
  // (off somewhere new: any families waiting for you in the main room can wait for another time)
  matchFor = null
  if (room === getCurrentRoom()) {
    travel = null
    if (then) walkTo(then)
    return
  }
  travel = { room, then: then ? { x: then.x, z: then.z } : null }
  if (vetExitDir !== 0) {
    // already heading out: carry on the way you were going if it's still the shorter way
    vetExitDir = 0
    vetTarget = null
    vetPath = []
  }
}

/** The pup whose families come in once you're back in the main room ("Meet the families" from elsewhere). */
let matchFor: Slot | null = null

/**
 * Every frame: on your way back to the main room to meet a pup's families, the cards open as soon
 * as you've stepped in. Off to the park, wandering off elsewhere, or the pup no longer ready to go:
 * no families after all.
 */
function matchStep() {
  const sl = matchFor
  if (!sl) return
  if (inPark || hud.match || !slots.includes(sl) || stateOf(sl) !== 'ready') {
    matchFor = null
    return
  }
  if (isTurning() || vetExitDir !== 0) return
  if (getCurrentRoom() !== ROOM_MAIN) {
    // stopped somewhere else (you went another way): forget it
    if (!travel) matchFor = null
    return
  }
  if (travel) return
  matchFor = null
  focusPup(sl)
  hud.selected = true
  openMatch()
}

/** Every frame: on your way through the rooms. */
function travelStep() {
  if (!travel) return
  if (inPark) {
    travel = null
    return
  }
  if (isTurning() || vetExitDir !== 0) return
  const here = getCurrentRoom()
  if (here === travel.room) {
    // through the doorway: once you've stepped in, on to the spot
    if (vetTarget) return
    const then = travel.then
    travel = null
    if (then) walkTo(then)
    return
  }
  if (vetTarget && !vetPath.length) return // still stepping in from the last doorway
  const ahead = (travel.room - here + ROOMS.length) % ROOMS.length
  const dir = ahead === ROOMS.length - 1 ? -1 : 1
  walkTo(dir > 0 ? EXITS.right : EXITS.left, true)
  vetExitDir = dir
}

/** Every frame: going over to a pup to do something with it. */
function approachStep(dt: number) {
  if (!approach) return
  const a = approach
  if (!slots.includes(a.sl) || inPark || taskSpot()) {
    approach = null
    return
  }
  const p = withPup(a.sl, () => ({ room: dogRoom, x: dogPos.x, z: dogPos.z, ok: dogInRoom() && dogState !== 'carried' }))
  if (!p.ok) {
    approach = null
    return
  }
  a.t += dt
  if (a.t > 20) {
    approach = null
    return
  }
  if (isTurning()) return
  const here = vetSpace()
  if (p.room !== here) {
    if (!travel || travel.room !== p.room) travelTo(p.room, null)
    return
  }
  if (travel) return
  const d = Math.hypot(vetPos.x - p.x, vetPos.z - p.z)
  if (d > 0.6) {
    const k = 0.42 / (d || 1)
    const goal = { x: p.x + (vetPos.x - p.x) * k, z: p.z + (vetPos.z - p.z) * k }
    const g = walkGoal()
    if (!g || Math.hypot(g.x - goal.x, g.z - goal.z) > 0.3) walkTo(goal)
    return
  }
  approach = null
  vetTarget = null
  vetPath = []
  focusPup(a.sl)
  doAction(a.kind)
  // scooped up for a lesson: off to Puppy School with it in your arms
  if (a.kind === 'Learn' && dogState === 'carried') {
    hud.message = tl(`Off to Puppy School with ${hud.name}!`, `Vamos para a Escolinha com ${hud.name}!`)
    travelTo(ROOM_SCHOOL, TEACHER_SPOT)
  } else if (a.kind === 'Learn' && dogState === 'learn') travelTo(ROOM_SCHOOL, TEACHER_SPOT)
}

/** Every frame: at the toy basket, waiting for the pup to come and play. */
function ballCallStep(dt: number) {
  if (!ballCall) return
  const b = ballCall
  ballCall.t += dt
  const p = slots.includes(b.sl) ? withPup(b.sl, () => ({ room: dogRoom, x: dogPos.x, z: dogPos.z, st: dogState })) : null
  if (!p || p.st !== 'follow' || inPark || b.t > 15) {
    ballCall = null
    return
  }
  if (travel || vetTarget || isTurning() || p.room !== vetSpace()) return
  if (Math.hypot(vetPos.x - p.x, vetPos.z - p.z) > 1.1 && b.t < 6) return
  ballCall = null
  focusPup(b.sl)
  doAction('Play')
}

/** Taps a pup's face or a thing would start: on hold while you're coming through a doorway. */
function routeBusy() {
  return isTurning() || parkTimer > 0
}

/** Up to the park (from the Go to Park button), with any pups who'd like a walk. */
export function goToPark() {
  if (inPark || routeBusy() || isFirstPerson() || hud.mini || hud.match) return
  if (busyWithJob()) return
  travel = null
  approach = null
  ballCall = null
  escort = null
  pendingNeed = null
  vetPath = []
  vetTarget = null
  vetExitDir = 0
  const here = getCurrentRoom()
  let k = 0
  for (const sl of slots)
    withPup(sl, () => {
      if (!dog.pup || dogState === 'follow' || !needs('Walk')) return
      if (!['idle', 'walk', 'listen', 'sit', 'happy', 'wait'].includes(dogState)) return
      dogState = 'follow'
      dogTimer = 0
      if (dogRoom !== here) {
        // (from another room: it trots over and catches up)
        dogRoom = here
        const at = nearestFree(vetPos.x - 0.4 - (k % 2) * 0.3, vetPos.z - 0.4 - Math.floor(k / 2) * 0.3, DOG_R, here)
        dogPos.x = at.x
        dogPos.z = at.z
        dogY = groundIn(here, at.x, at.z)
        k++
      }
      say(tl('Walkies!', 'Passeio!'), 1.2)
    })
  sfx('whoosh')
  goUpToPark()
}

/** Back down from the park (the Go home button, or a room on the map). */
export function goHome(room = parkReturnRoom) {
  if (!inPark || parkTimer > 0) return
  endIntroduce()
  vetPath = []
  vetTarget = null
  parkReturnRoom = room
  sfx('whoosh')
  goDownToRoom()
}

/** Somewhere on the map: walk there through the rooms (or, from the park, go home to it). */
export function goToRoom(room: number) {
  if (inPark) {
    goHome(room)
    return
  }
  if (routeBusy() || isFirstPerson() || hud.mini || hud.match) return
  if (busyWithJob()) return
  approach = null
  ballCall = null
  escort = null
  pendingNeed = null
  closeMenu()
  if (room === getCurrentRoom()) return
  sfx('tap')
  travelTo(room, { x: HUBS[room].x, z: HUBS[room].z })
}

// A stroll in the park: once you're up there you wander round the plaza on the park's path, your
// pups at your heels, until you stop to do something.
const STROLL: P[] = [
  { x: 7.15, z: 7.0 },
  { x: 8.15, z: 6.75 },
  { x: 9.05, z: 7.2 },
  { x: 8.85, z: 8.15 },
  { x: 8.3, z: 9.4 },
  { x: 7.3, z: 9.25 },
  { x: 6.95, z: 8.25 }
]
let strollK = 0
let strollWait = 2
const STROLLING = false

function strollStep(dt: number) {
  // (off: up in the park you walk about yourself, tapping the lawn)
  if (!STROLLING || !inPark || parkTimer > 0) return
  const stopped = vetTarget || wantsToPet || petTimer >= 0 || hud.menu || introducing || parkHold > 0 || slots.some((sl) => stateOf(sl) === 'playdate')
  if (parkHold > 0) parkHold -= dt
  if (stopped) {
    strollWait = Math.max(strollWait, 2.5)
    return
  }
  strollWait -= dt
  if (strollWait > 0) return
  // on to the nearest point ahead on the loop
  let best = 0
  let bestD = Infinity
  STROLL.forEach((p, k) => {
    const d = Math.hypot(p.x - vetPos.x, p.z - vetPos.z)
    if (d < bestD) {
      bestD = d
      best = k
    }
  })
  strollK = bestD < 0.3 ? (best + 1) % STROLL.length : best
  walkTo(STROLL[strollK])
  strollWait = 0.8 + Math.random() * 2.2
}

/** Up in the park: something's caught your eye, so you stand still a moment. */
let parkHold = 0

/** A button on a pup's profile: a cuddle, a sit, a game of ball (in the park), or meeting families. */
export function bioAction(i: number, what: 'Pet' | 'Sit' | 'Play' | 'Home' | 'Rehome') {
  const sl = slots[i]
  if (!sl) return
  if (what === 'Rehome') return findPetHome(i)
  focusPup(sl)
  if (what === 'Home') {
    useStation('Home', i)
    return
  }
  if (inPark || dogRoom === vetSpace()) {
    if (what === 'Pet' && !inPark) {
      useStation('Pet', i)
      return
    }
    doAction(what)
    return
  }
  useStation(what, i)
}

/** What the map shows: the room you're in (-1 up in the park), and the faces waiting in each room. */
export function mapInfo() {
  const faces = waitingFaces()
  // a cuddle or a sit happens wherever the pup is: those show in its room
  const here: { i: number; id: string; name: string; kind: StationKind; room: number }[] = []
  slots.forEach((sl, i) =>
    withPup(sl, () => {
      if (!dog.pup || ON_A_JOB.includes(dogState) || dogState === 'ready' || dogRoom === PARK_SPACE) return
      for (const n of bodyNeeds()) here.push({ i, id: dog.pup.id, name: hud.name, kind: n, room: dogRoom })
    })
  )
  return {
    here: inPark ? -1 : getCurrentRoom(),
    going: travel ? travel.room : -1,
    rooms: ROOMS.map((r, k) => ({ room: k, faces: [...faces.filter((f) => stationRoom(f.kind) === k), ...here.filter((f) => f.room === k)] })),
    walks: faces.filter((f) => f.kind === 'Walk'),
    busy: !!taskSpot()
  }
}

/** Dev/tests: where you're heading (path, doorway trip). */
export function devRoute() {
  return { path: vetPath.map((p) => ({ ...p })), target: vetTarget, travel: travel ? { ...travel } : null, approach: approach ? approach.kind : null, ball: !!ballCall, exit: vetExitDir }
}

// ---------------------------------------------------------------- introductions at the park
// A play-date with a stranger's dog starts with an introduction: the two pups are led closer a step
// at a time while you read their body language. Step closer while they're relaxed and they become
// friends; rush it and they squabble. The game itself is in parkmeet.ts; this is the pup's side.

let introducing = false
const introAt = new Map<number, { x: number; z: number; fx: number; fz: number; mood: 'calm' | 'unsure' | 'stiff' | 'fight'; fast: boolean }>()

/** Picks one of your pups up here for an introduction (the one you've got selected, if free). */
export function claimIntroPup(): { id: number; name: string; breed: string; shy: boolean } | null {
  if (!inPark) return null
  const free = slots.filter((sl) => withPup(sl, () => dogRoom === PARK_SPACE && ['follow', 'idle', 'walk', 'listen', 'sit', 'happy'].includes(dogState)))
  const pick = free.includes(cur) ? cur : free[0]
  if (!pick) return null
  introducing = true
  closeMenu()
  return withPup(pick, () => {
    dogState = 'introduce'
    dogTarget = null
    return { id: pick.id, name: hud.name, breed: dog.pup.id, shy: traits.some((t) => t.id === 'shy') }
  })
}

/** Where the pup stands (and faces) during the introduction, and how it's feeling. */
export function setIntroPup(id: number, x: number, z: number, fx: number, fz: number, mood: 'calm' | 'unsure' | 'stiff' | 'fight', fast = false) {
  introAt.set(id, { x, z, fx, fz, mood, fast })
}

/** Something the pup says during the introduction. */
export function introSay(id: number, text: string) {
  const sl = slots.find((x) => x.id === id)
  if (sl) withPup(sl, () => say(text, 1.4))
}

/** Where you stand during the introduction. */
export function introCarer(x: number, z: number) {
  const g = walkGoal()
  if (!g || Math.hypot(g.x - x, g.z - z) > 0.08) walkTo({ x, z })
}

/** Where your pup is right now (by its id). */
export function introPupPos(id: number) {
  const sl = slots.find((x) => x.id === id)
  return sl ? withPup(sl, () => ({ x: dogPos.x, z: dogPos.z })) : null
}

/** The introduction's over: friends (on to a play-date), a squabble, or called off. */
export function finishIntro(id: number, outcome: 'friends' | 'fight' | 'cancel', friend: string, at: P) {
  introducing = false
  introAt.delete(id)
  const sl = slots.find((x) => x.id === id)
  if (!sl) return
  withPup(sl, () => {
    if (dogState !== 'introduce') return
    if (outcome === 'friends') {
      dogState = 'playdate'
      playTimer = inTutorial() ? 2.5 : 8
      playAt = { x: at.x, z: at.z }
      playFriend = friend
      heartTimer = 0.4
      say(tl('Friends!', 'Amigos!'), 1.4)
      return
    }
    dogState = 'follow'
    dogTimer = 0
    if (outcome === 'fight') say(tl('Hmph!', 'Hunf!'), 1.4)
  })
}

function endIntroduce() {
  for (const id of introAt.keys()) finishIntro(id, 'cancel', '', { x: 8, z: 8 })
  introducing = false
}

/** Dev/tests: is an introduction on? */
export function devIntroducing() {
  return introducing
}

/** The pups with open needs, for the cards on screen. */
export function needCards() {
  const out: { i: number; id: string; name: string; needs: NeedKind[]; busy: boolean }[] = []
  slots.forEach((sl, i) =>
    withPup(sl, () => {
      const cuddle = tutorialWantsCuddle()
      if (!dog.pup || (!openNeeds.length && !cuddle)) return
      if (dogState === 'away' || dogState === 'arrive' || dogState === 'leave' || dogState === 'carried') return
      const needs = cuddle ? ['Pet' as NeedKind] : needsToShow().map((t) => t.need)
      if (!needs.length) return
      out.push({
        i,
        id: dog.pup.id,
        name: hud.name,
        needs,
        busy: dogState === 'wash' || dogState === 'learn' || dogState === 'agility' || dogState === 'dinner' || dogState === 'bedtime' || dogState === 'drink'
      })
    })
  )
  return out
}

/** Starts the job for one of a pup's needs (from its profile): the same as tapping its face over the thing. */
export function startNeed(i: number, need: NeedKind) {
  useStation(need, i)
}

/** The old way (still used for a pup's need when it's in another room and nothing else fits). */
export function startNeedOld(i: number, need: NeedKind) {
  const sl = slots[i]
  if (!sl || inPark || isFirstPerson() || hud.mini) return
  focusPup(sl)
  if (!dogInRoom() || dogState === 'carried') return
  sfx('tap')
  if (need === 'Walk') {
    // a walk: it tags along with you, and you head up to the Park together
    dogState = 'follow'
    say(tl('Walkies!', 'Passeio!'), 1.2)
    hud.message = tl(`Take ${hud.name} up to the Park for a walk.`, `Leve ${hud.name} até o Parque para passear.`)
    if (dogRoom !== vetSpace()) escort = sl
    return
  }
  if (dogRoom === vetSpace()) {
    pendingNeed = null
    doAction(need)
    return
  }
  // over in another room: you go there first, then it starts
  pendingNeed = { sl, need }
  escort = sl
}

/** Every frame: walks the carer after the pup it's going along with. */
function escortStep() {
  if (!escort) return
  if (!slots.includes(escort) || inPark) {
    escort = null
    return
  }
  const sl = escort
  const p = withPup(sl, () => ({ room: dogRoom, x: dogPos.x, z: dogPos.z, going: onItsWay() }))
  if (p.room === PARK_SPACE) {
    escort = null
    return
  }
  const here = vetSpace()
  // a job you picked from its card: start it as soon as you're in the room
  if (pendingNeed && pendingNeed.sl === sl && p.room === here) {
    if (isTurning()) return // still coming through the door
    const need = pendingNeed.need
    pendingNeed = null
    escort = null
    focusPup(sl)
    if (need !== 'Walk' && dogInRoom()) doAction(need)
    return
  }
  if (p.room !== here) {
    // straight to the pup's room, a step away from it
    if (isTurning()) return
    if (vetExitDir !== 0 && !vetTarget) vetExitDir = 0
    if (vetExitDir !== 0) return
    const c = ROOM_MIN + 1.6
    const dx = c - p.x
    const dz = c - p.z
    const d = Math.hypot(dx, dz) || 1
    jumpToRoom(p.room, nearestFree(p.x + (dx / d) * 0.8, p.z + (dz / d) * 0.8, VET_R, p.room))
    return
  }
  if (!p.going) {
    // it's there (and so are you): the job takes it from here
    escort = null
    return
  }
  // Walk along behind it at a comfortable distance, at its pace: set off once it's ESCORT_FAR away,
  // ease up as you close to ESCORT_NEAR, and stop there (so you don't stop-start on its heels).
  const dx = vetPos.x - p.x
  const dz = vetPos.z - p.z
  const d = Math.hypot(dx, dz)
  if (d > ESCORT_FAR || (vetTarget && d > ESCORT_NEAR)) {
    vetPace = Math.max(0.5, Math.min(1.1, 0.55 + (d - ESCORT_NEAR) * 1.6))
    const spot = nearestFree(p.x + (dx / d) * ESCORT_NEAR, p.z + (dz / d) * ESCORT_NEAR, VET_R)
    if (!vetTarget || Math.hypot(vetTarget.x - spot.x, vetTarget.z - spot.z) > 0.05) vetTarget = spot
  } else if (vetTarget && d <= ESCORT_NEAR) vetTarget = null
}

// ---------------------------------------------------------------- jobs take you to them
// Once a job that needs your hands has started (a bath, cooking, the Sit lesson), you're walked to
// your place for it, through the doors if need be, and taps on the floor don't walk you off.

/** Where you need to be for a job in progress, or null. */
function taskSpot(): { room: number; x: number; z: number; urgent: boolean } | null {
  for (const sl of slots) {
    const st = stateOf(sl)
    if (st === 'wash') {
      const ph = withPup(sl, () => washPhase)
      if (ph === 'walk' || ph === 'in' || ph === 'scrub' || ph === 'rinse') return { room: ROOM_BATH, x: CARER_AT_TUB.x, z: CARER_AT_TUB.z, urgent: ph !== 'walk' }
      if (ph === 'out' || ph === 'todry' || ph === 'up' || ph === 'dry') return { room: ROOM_BATH, x: CARER_AT_DRYER.x, z: CARER_AT_DRYER.z, urgent: true }
    } else if (st === 'dinner') {
      const ph = withPup(sl, () => cookPhase)
      return ph === 'serve' ? { room: ROOM_MAIN, ...CARER_AT_BOWL, urgent: true } : { room: ROOM_MAIN, ...CARER_AT_HOB, urgent: ph !== 'go' }
    } else if (st === 'learn' && withPup(sl, () => lessonPhase) === 'sit') return { room: ROOM_SCHOOL, x: TEACHER_SPOT.x, z: TEACHER_SPOT.z, urgent: true }
  }
  return null
}

/** Walks you to the job in progress (if any), by the shorter way round when it's in another room. */
function goToTask() {
  const t = taskSpot()
  if (!t || inPark) return
  escort = null
  pendingNeed = null
  if (wantsToPet) {
    wantsToPet = false
    stopPetting()
  }
  const here = vetSpace()
  approach = null
  ballCall = null
  // (a walk to a door that was stopped short: forget it)
  if (vetExitDir !== 0 && !vetTarget) vetExitDir = 0
  if (here !== t.room) {
    // in another room: you walk over through the doorways while the pup gets there, but once the
    // job really needs your hands you're straight there
    if (isTurning()) return
    if (travel && travel.room === t.room && !t.urgent) {
      travel.then = { x: t.x, z: t.z }
      return
    }
    if (!t.urgent && !travel && vetExitDir === 0) {
      travelTo(t.room, { x: t.x, z: t.z })
      return
    }
    travel = null
    vetPath = []
    jumpToRoom(t.room, { x: t.x, z: t.z })
    return
  }
  if (vetExitDir !== 0) return
  if (travel) travel = null
  const away = Math.hypot(vetPos.x - t.x, vetPos.z - t.z)
  const g = walkGoal()
  const aimed = g ? Math.hypot(g.x - t.x, g.z - t.z) < 0.05 : false
  if (away > 0.05 && !aimed) walkTo({ x: t.x, z: t.z }, true)
}

/** Going along with a pup: how far behind it you walk (see escortStep). */
const ESCORT_NEAR = 0.8
const ESCORT_FAR = 1.05
/** Your walking pace while going along with a pup (1 = your usual speed). */
let vetPace = 1

/** Left in a room you've gone from, and not one to follow you there: it should head home. */
function strandedPup() {
  return !cur.pet && !trained() && dogRoom !== ROOM_MAIN && dogRoom !== PARK_SPACE && dogRoom !== vetSpace()
}

/** Walk over to the pup and give it pets. */
function goPet() {
  if (!dogInRoom()) {
    wantsToPet = false
    return
  }
  // Pick a free spot next to the pup, preferring the side the vet is already on.
  const base = Math.atan2(vetPos.z - dogPos.z, vetPos.x - dogPos.x)
  for (const off of [0, 35, -35, 70, -70, 105, -105, 140, -140, 180]) {
    const a = base + (off * Math.PI) / 180
    const spot = { x: dogPos.x + Math.cos(a) * PET_DISTANCE, z: dogPos.z + Math.sin(a) * PET_DISTANCE }
    if (isFree(spot.x, spot.z, VET_R)) {
      // (a pup you were on your way to before stops waiting for you)
      if (petSlot && petSlot !== cur && slots.includes(petSlot)) withPup(petSlot, settleAfterPetting)
      wantsToPet = true
      petSlot = cur
      vetTarget = spot
      if (dogState !== 'petted') {
        dogState = 'wait'
        dogTarget = null
        goingToBed = false
      }
      showMarker(spot.x, spot.z)
      return
    }
  }
  hud.message = tl('The pup is tucked away. Try again in a moment!', 'O filhote está guardadinho. Tente de novo daqui a pouco!')
}

function stopPetting() {
  wantsToPet = false
  // the pup being petted (or waiting for you), whichever pup you're looking at now
  const sl = petSlot && slots.includes(petSlot) ? petSlot : cur
  petSlot = null
  withPup(sl, settleAfterPetting)
  petTimer = -1
}

/** A pup that was waiting for a fuss, or having one, gets up and carries on. */
function settleAfterPetting() {
  if (dogState === 'petted') {
    dogState = 'happy'
    dogTimer = 0.9
  } else if (dogState === 'wait') {
    dogState = 'idle'
    dogTimer = 1
  }
}

// ---------------------------------------------------------------- action menu

/** True while the pup is following the vet (the menu then offers "Unfollow"). */
export function isDogFollowing() {
  return dogState === 'follow'
}

/** True while the pup is in view in the room you're in (the menu only shows then). */
export function isDogShown() {
  return dogVisible()
}

/** Where the menu floats: just above the pup's ears. */
export function menuAnchor() {
  return { x: dogPos.x, y: dogY + 0.62, z: dogPos.z }
}

/** Opens the pup's profile (its life story, and Cuddle and Sit). */
function openMenu() {
  hud.selected = true
  hud.menu = true
  // Sit and look up attentively while the player chooses.
  if (dogState === 'idle' || dogState === 'walk' || dogState === 'nap') {
    dogState = 'listen'
    dogTarget = null
    goingToBed = false
  }
}

/** Closes the pup's profile (from the UI). */
export function closeBio() {
  closeMenu()
}

function closeMenu() {
  hud.menu = false
  if (dogState === 'listen') {
    dogState = 'idle'
    dogTimer = 1
  }
}

// ---------------------------------------------------------------- traits and needs
// Each pup arrives with two or three traits, and every trait is a need. Meeting a real need earns a
// heart; once every need is met, a cuddle fills the last hearts. Care the pup doesn't need gets a
// polite "no thanks" and no heart, so you have to read the pup.

let traits: Trait[] = []
let openNeeds: Trait[] = []

// ---------------------------------------------------------------- match
// A pup with every need met and a cuddle is ready for a home. Tap it and three would-be owners come
// to meet it; pick one. The pup trots off to the adoptions door with them. A good fit is adopted; a
// poor fit brings the pup back as the next arrival, a little nervous, to try again with new people.

let matchOwners: Owner[] = []
let chosen: Owner | null = null
/** Kinds of home this pup has already come back from (they won't be offered again). */
let triedHomes: string[] = []
/** A pup on its way back from a home that wasn't right. */
let returning: { pup: Pup; name: string; traits: Trait[]; from: Owner; tried: string[] } | null = null

/** Below this real ground speed (m/s) a pup counts as standing still and plays idle. */
const STILL_SPEED = 0.08

/**
 * A bed on the nap platform. Your own pup has the purple one; other pups take whichever bed
 * nobody else is lying in or heading for (the purple one only if the pet isn't using it).
 */
/** A bed for a centre pup's nap: the spare one first (your own pup's bed only if you have none). */
function spareBed(): P {
  const hasPet = slots.some((sl) => sl.pet)
  const claims: P[] = []
  for (const sl of slots) {
    if (sl === cur) continue
    withPup(sl, () => {
      if (dogRoom !== ROOM_MAIN && dogState !== 'bedtime') return
      if (sl.pet && (dogState === 'bedtime' || dogState === 'nap')) claims.push(NAP_BEDS[0])
      else if ((dogState === 'bedtime' || goingToBed) && dogTarget) claims.push({ x: dogTarget.x, z: dogTarget.z })
      else if (dogState === 'nap') claims.push({ x: dogPos.x, z: dogPos.z })
    })
  }
  const order = hasPet ? [NAP_BEDS[1], ...extraBeds()] : [NAP_BEDS[1], ...extraBeds(), NAP_BEDS[0]]
  const open = order.find((b) => !claims.some((c) => Math.hypot(c.x - b.x, c.z - b.z) < 0.15))
  // both taken: a snooze on the rug in front of the beds
  return open ? { ...open } : nearestFree((NAP_BEDS[0].x + NAP_BEDS[1].x) / 2 - 0.5, (NAP_BEDS[0].z + NAP_BEDS[1].z) / 2 - 0.5, DOG_R)
}

function freeBed(isPet: boolean): P {
  if (isPet) return { ...NAP_BEDS[0] }
  const here = { x: dogPos.x, z: dogPos.z }
  // away from the main room a sleepy pup just curls up where it is
  if (dogRoom !== ROOM_MAIN) return here
  const me = cur
  // where every other pup is sleeping, or heading to sleep
  const claims: P[] = []
  for (const sl of slots) {
    if (sl === me) continue
    withPup(sl, () => {
      if (dogRoom !== ROOM_MAIN) return
      if (sl.pet && (dogState === 'bedtime' || dogState === 'nap')) claims.push(NAP_BEDS[0])
      else if ((goingToBed || dogState === 'bedtime') && dogTarget) claims.push({ x: dogTarget.x, z: dogTarget.z })
      else if (dogState === 'nap') claims.push({ x: dogPos.x, z: dogPos.z })
    })
  }
  const open = [...NAP_BEDS, ...extraBeds()].filter((b) => !claims.some((c) => Math.hypot(c.x - b.x, c.z - b.z) < 0.15))
  return open.length ? { ...open[Math.floor(Math.random() * open.length)] } : here
}

/** A bedtime nap: long enough that it lasts until you wake the pup. */
const BEDTIME = 1e6

/** Remembers a park friend (saved with your profile). */
function addFriend(name: string) {
  if (!name) return
  profile.friends = profile.friends ?? []
  if (!profile.friends.includes(name)) {
    profile.friends.push(name)
    if (profile.friends.length > 60) profile.friends.shift()
    markDirty()
  }
}

/** Every heart full and in the main room: sit by the adoptions door and wait to meet a family. */
/** Where a pup ready for a home waits: by the Adoptions door. */
const READY_SPOT = { x: 9.5, z: 7.85 }

function becomeReady() {
  dogState = 'ready'
  atBowl = false
  dogTarget = null
  goingToBed = false
  hud.menu = false
  hud.message = tl(`${hud.name} is ready for a new home! Tap ${hud.name} to choose a family.`, `${hud.name} já pode ir para um novo lar! Toque em ${hud.name} para escolher uma família.`)
}

/** Opens the Match panel: three families, as cards. Only ever in the main room. */
export function openMatch() {
  if (dogRoom !== ROOM_MAIN) return
  if (matchOwners.length === 0) matchOwners = inTutorial() ? [perfectOwner(openNeedsTraits())] : pickOwners(openNeedsTraits(), triedHomes)
  hud.menu = false
  hud.selected = true
  hud.match = true
}

/** The traits used for matching (the pup's own traits, not its open needs). */
function openNeedsTraits(): Trait[] {
  return traits
}

/**
 * "No suitable adopter": none of these families is right, so they go and three new ones come in
 * their place (different kinds of home where there are enough left, and always at least one that
 * could suit the pup if any kind of home can).
 */
export function noSuitableAdopter() {
  const shown = matchOwners.map((o) => o.kindId)
  const fresh = pickOwners(openNeedsTraits(), [...triedHomes, ...shown])
  const anyGood = fresh.some((o) => fit(o, openNeedsTraits()) >= 1)
  matchOwners = fresh.length >= 3 && anyGood ? fresh : pickOwners(openNeedsTraits(), triedHomes)
  sfx('pop')
  say(tl('Hmm, someone else?', 'Hmm, outra pessoa?'), 1.2)
}

/** "Not yet": the owners say goodbye for now; they'll be back when you tap the pup again. */
export function closeMatch() {
  hud.match = false
  // (your own pup stays yours after all)
  if (cur.pet) matchOwners = []
}

/**
 * Your own pup's profile: find it the perfect home. One family turns up who's an exact match for
 * it; choose them and it goes home with them (and the centre has a place for a new pup).
 */
export function findPetHome(i: number) {
  const sl = slots[i]
  if (!sl || !sl.pet || inPark) return
  focusPup(sl)
  matchOwners = [perfectOwner(traits)]
  closeMenu()
  hud.selected = true
  hud.match = true
  sfx('tap')
}

/** Read by the Match panel. */
export function getMatch() {
  return {
    pup: hud.name,
    breed: hud.breed,
    traits: hud.traits,
    /** Your own card: keep the pup yourself (only if you don't already have one). */
    /** One family, and nothing else to pick: the tutorial, or finding your own pup a home. */
    tutorial: inTutorial() || cur.pet,
    keep: { can: !profile.pet && !cur.pet && !inTutorial(), userId: getPlayer()?.userId ?? '', petName: profile.pet?.name ?? '' },
    owners: matchOwners.map((o) => ({
      name: o.name,
      kind: o.kind,
      home: o.home,
      wish: o.wish,
      notFor: o.notFor,
      accent: o.accent,
      portrait: o.portrait,
      stats: o.stats
    })),
    /** The pup's traits, one by one. */
    traitList: traits.map((x) => x.label)
  }
}

/** For tests: walk the carer through the open side into the next room (a following pup comes too). */
export function devCross(dir: number) {
  crossToNeighbour(dir)
}

/** For tests: the people currently offered. */
export function devMatchOwners() {
  return matchOwners
}

/** The player picks a home. */
export function chooseOwner(i: number) {
  const o = matchOwners[i]
  if (!o) return
  chosen = o
  hud.match = false
  stopPetting()
  dogState = 'leave'
  hud.selected = false
  hud.menu = false
  doorPhase = 'walk'
  hud.message = tl(`${hud.name} is going home with ${o.name}!`, `${hud.name} vai para casa com ${o.name}!`)
  say(tl('Woof!', 'Au!'), 1.2)
}

// ---------------------------------------------------------------- your pup's daily wish
// Once a day your own pup wishes for something. Granting it earns hearts and lifts the centre's
// rating; then it's content until tomorrow, when there's a new wish.

const WISHES: { need: NeedKind; line: Bi }[] = [
  { need: 'Walk', line: bi('a walk in the park', 'um passeio no parque') },
  { need: 'Play', line: bi('a game of fetch', 'brincar de buscar a bolinha') },
  { need: 'Wash', line: bi('a bubble bath', 'um banho de espuma') },
  { need: 'Eat', line: bi('a tasty dinner', 'um jantar gostoso') },
  { need: 'Agility', line: bi('a run on the agility course', 'uma corrida na pista de agility') }
]
const wishLine = (need: string) => {
  const w = WISHES.find((x) => x.need === need)
  return w ? tr(w.line) : ''
}

/** Agility shouts in Portuguese. */
const OBSTACLE_PT: Record<string, string> = { 'Hup!': 'Hop!', 'Tyre!': 'Pneu!', 'Climb!': 'Sobe!', 'Weave!': 'Zigue-zague!' }
const today = () => new Date().toISOString().slice(0, 10)
/** Pups that have come in this visit (the very first one is always the same easy pair of traits). */
let sessionArrivals = 0
let wishCheck = 0

/** Your pup's card line: who it is, and today's wish. */
function petLine() {
  const w = profile.wish
  const tail =
    !w || w.day !== today()
      ? ''
      : w.done
        ? tl('  ·  Wish granted! New wish tomorrow', '  ·  Desejo realizado! Novo desejo amanhã')
        : tl(`  ·  Wish: ${wishLine(w.need)}`, `  ·  Desejo: ${wishLine(w.need)}`)
  return `${tl('Your pup', 'Seu filhote')}  ·  ${traits.map((x) => x.label).join('  ·  ')}${tail}`
}

/** Gives your pup today's wish if it hasn't had one yet (run with the pet's state swapped in). */
function applyWish() {
  if (!cur.pet) return
  if (!profile.wish || profile.wish.day !== today()) {
    const last = profile.wish?.need
    const pool = WISHES.filter((w) => w.need !== last)
    profile.wish = { day: today(), need: pool[Math.floor(Math.random() * pool.length)].need, done: false }
    markDirty()
  }
  const w = profile.wish
  if (!w.done && !openNeeds.some((t) => t.need === w.need)) {
    const t = TRAITS.find((x) => x.need === w.need)
    if (t) openNeeds = [t]
    hud.message = tl(`${hud.name} has a wish today: ${wishLine(w.need)}!`, `${hud.name} tem um desejo hoje: ${wishLine(w.need)}!`)
  }
  hud.traits = petLine()
}

/** You granted the wish: hearts, a little star, and see you tomorrow. */
function grantWish(t: Trait) {
  if (profile.wish) profile.wish.done = true
  markDirty()
  const lift = changeRating(0.25)
  hud.traits = petLine()
  say(t.thanks, 1.4)
  for (let k = 0; k < 3; k++) spawnHeart(dogPos.x, dogY + dogTop() + 0.09, dogPos.z)
  hud.message = tl(
    `Wish granted! ${hud.name} is over the moon${lift > 0 ? ', and the centre gains a quarter star' : ''}. Come back tomorrow for the next wish.`,
    `Desejo realizado! ${hud.name} está nas nuvens${lift > 0 ? ', e o centro ganha um quarto de estrela' : ''}. Volte amanhã para o próximo desejo.`
  )
}

/** You pick your own card: the pup becomes yours, and a new pup comes to the centre. */
export function keepPup() {
  if (profile.pet || cur.pet) return
  cur.pet = true
  profile.pet = { breed: dog.pup.id, name: hud.name, traits: traits.map((t) => t.id) }
  // the first wish comes tomorrow
  profile.wish = { day: today(), need: 'Walk', done: true }
  markDirty()
  hud.match = false
  matchOwners = []
  countToday('adopted')
  countHomed()
  boardAddHome()
  const isNew = stampBreed(dog.pup.id)
  const lift = changeRating(0.25)
  hud.stamp = { id: dog.pup.id, breed: dog.pup.name, isNew, count: book[dog.pup.id], rating: lift, t: 5 }
  openNeeds = []
  hud.happy = MAX_HAPPY
  hud.traits = `${tl('Your pup', 'Seu filhote')}  ·  ${traits.map((x) => x.label).join('  ·  ')}`
  dogState = 'happy'
  dogTimer = 1.2
  say(tl('Woof woof!', 'Au au!'), 1.4)
  spawnHeart(dogPos.x, dogY + dogTop() + 0.09, dogPos.z)
  hud.message = tl(
    `${hud.name} is your pup now! ${hud.name} will follow you everywhere, and will have a wish for you tomorrow.`,
    `Agora ${hud.name} é seu! ${hud.name} vai te seguir para todo lado, e amanhã terá um desejo para você.`
  )
  // the centre takes in a new pup in its place
  addSlot()
}

/** Brings your saved pet in beside you. */
function spawnPet(pet: Pet) {
  const sl = addSlot(true)
  withPup(sl, () => {
    setPupBreed(dog, PUPS.find((p) => p.id === pet.breed) ?? randomPup())
    hud.breed = dog.pup.name
    hud.name = pet.name
    traits = TRAITS.filter((t) => pet.traits.includes(t.id))
    openNeeds = []
    hud.traits = `${tl('Your pup', 'Seu filhote')}  ·  ${traits.map((x) => x.label).join('  ·  ')}`
    hud.happy = MAX_HAPPY
    dogRoom = vetSpace()
    dogPos = { x: vetPos.x + 0.3, z: vetPos.z + 0.25 }
    dogY = groundIn(dogRoom, dogPos.x, dogPos.z)
    dogState = 'follow'
    say(tl('Woof!', 'Au!'), 1.2)
    hud.message = tl(`${pet.name} is happy to see you!`, `${pet.name} está feliz em te ver!`)
    applyWish()
  })
}

// ---------------------------------------------------------------- the same pups next visit
// The pups staying at the centre are saved with your profile (who they are, what they still need,
// how happy they are). Come back and they're waiting for you in the Main Room.

let pupsRestored = false
/** How long arrivals wait for your save before carrying on without it (seconds since start). */
const ARRIVALS_WAIT = 4
/** Where returning pups wait in the Main Room (spread out by kennel). */
const HOME_SPOTS = [
  { x: 8.7, z: 7.75 },
  { x: 9.25, z: 7.95 },
  { x: 8.55, z: 8.3 },
  { x: 9.0, z: 8.55 },
  { x: 8.45, z: 8.8 }
]

/** Puts the saved pups back: in the kennels' slots, standing in the Main Room. */
function restorePups(saved: SavedPup[]) {
  pupsRestored = true
  // never more than the centre has places for
  saved = saved.slice(0, maxPups())
  const centre = slots.filter((sl) => !sl.pet)
  const used = new Set<Slot>()
  saved.forEach((sp, i) => {
    const pup = PUPS.find((p) => p.id === sp.breed)
    if (!pup) return
    // only pups still waiting behind the door can be swapped for a saved one
    let sl = centre.find((x) => stateOf(x) === 'away' && !used.has(x))
    if (!sl) sl = addSlot()
    withPup(sl, () => {
      setPupBreed(dog, pup)
      hud.breed = dog.pup.name
      hud.name = sp.name
      traits = TRAITS.filter((t) => sp.traits.includes(t.id))
      openNeeds = TRAITS.filter((t) => sp.needs.includes(t.id))
      triedHomes = sp.tried ?? []
      hud.traits = traits.map((t) => t.label).join('  ·  ')
      hud.happy = Math.max(1, Math.min(MAX_HAPPY, sp.happy))
      spots.forEach((p) => (p.state = 'clean'))
      const at = HOME_SPOTS[i % HOME_SPOTS.length]
      dogRoom = ROOM_MAIN
      dogPos = { x: at.x, z: at.z }
      dogY = groundIn(dogRoom, dogPos.x, dogPos.z)
      dogYaw = yawTo(vetPos.x - dogPos.x, vetPos.z - dogPos.z)
      dogState = 'idle'
      dogTimer = 1 + i
      doorPhase = 'door'
    })
    used.add(sl)
  })
  if (saved.length) hud.message = saved.length === 1 ? tl(`${saved[0].name} is still here, waiting for you!`, `${saved[0].name} ainda está aqui esperando você!`) : tl('Your pups are still here, waiting for you!', 'Seus filhotes ainda estão aqui esperando você!')
}

/** The centre's pups as they are now, for the save. */
function pupsNow(): SavedPup[] {
  const out: SavedPup[] = []
  for (const sl of slots) {
    if (sl.pet) continue
    withPup(sl, () => {
      // through the arrivals door and not on the way to a new home
      if (dogState === 'away' || dogState === 'leave' || !dog.pup) return
      out.push({ breed: dog.pup.id, name: hud.name, traits: traits.map((t) => t.id), needs: openNeeds.map((t) => t.id), happy: hud.happy, tried: triedHomes.length ? triedHomes.slice() : undefined })
    })
  }
  return out
}

let rememberTimer = 0
let rememberedJson = ''
/** Every couple of seconds, saves the centre's pups if anything about them changed. */
function rememberPupsSystem(dt: number) {
  if (!pupsRestored || !isProfileLoaded()) return
  rememberTimer -= dt
  if (rememberTimer > 0) return
  rememberTimer = 2
  const now = pupsNow()
  const json = JSON.stringify(now)
  if (json === rememberedJson) return
  rememberedJson = json
  profile.pups = now
  markDirty()
}

/** No walking, running, jumping, gliding or emotes for the real avatar: you play as the carer. */
function lockPlayer() {
  InputModifier.createOrReplace(engine.PlayerEntity, {
    mode: InputModifier.Mode.Standard({
      disableAll: true,
      disableWalk: true,
      disableJog: true,
      disableRun: true,
      disableJump: true,
      disableEmote: true,
      disableDoubleJump: true,
      disableGliding: true
    })
  })
}

/** Dev/tests: what would be saved about the centre's pups, and putting saved pups back. */
export function devSavedPups() {
  return pupsNow()
}
export function devRestorePups(saved: SavedPup[]) {
  pupsRestored = false
  restorePups(saved)
}

/** The pup (and its new owner) have gone through the adoptions door. */
function finishLeaving() {
  const o = chosen
  chosen = null
  matchOwners = []
  if (cur.pet) {
    // your own pup has a new home: it's not yours any more, and its place takes a new pup
    cur.pet = false
    profile.pet = null
    profile.wish = null
    markDirty()
  }
  if (!o || fit(o, traits) >= 1 || inTutorial()) {
    countToday('adopted')
    hud.message = o
      ? tl(`${hud.name} has found a forever home with ${o.name}!`, `${hud.name} encontrou um lar para sempre com ${o.name}!`)
      : tl('Adopted! Another pup found their forever home.', 'Adotado! Mais um filhote encontrou um lar para sempre.')
    triedHomes = []
    // A match that sticks earns a Doggidex stamp for the breed.
    const isNew = stampBreed(dog.pup.id)
    countHomed()
    boardAddHome()
    // ...and lifts the centre's star rating: a quarter star, or half for a perfect fit.
    const lift = changeRating(o && fit(o, traits) >= 2 ? 0.5 : 0.25)
    hud.stamp = { id: dog.pup.id, breed: dog.pup.name, isNew, count: book[dog.pup.id], rating: lift, t: 5 }
    // a home that sticks pays the centre, a perfect match a bit more
    earnCoins(o && fit(o, traits) >= 2 ? COINS_PERFECT_HOME : COINS_HOME)
  } else {
    // Not the right fit. The pup will come back as the next arrival.
    returning = { pup: dog.pup, name: hud.name, traits, from: o, tried: [...triedHomes, o.kindId] }
    hud.message = tl(`${hud.name} has gone home with ${o.name}. Fingers crossed!`, `${hud.name} foi para casa com ${o.name}. Dedos cruzados!`)
  }
}

/** A new pup walks in: a fresh name, traits and needs. */
function newPersonality() {
  spots.forEach((p) => (p.state = 'clean'))
  hud.name = pickName()
  traits = pickTraits(sessionArrivals)
  openNeeds = traits.slice()
  hud.traits = traits.map((t) => t.label).join('  ·  ')
  hud.happy = 1
  triedHomes = []
  clearPawPrints()
}

/** The menu actions that would meet one of the pup's open needs (a walk shows on Follow). */
export function neededActions(): DogAction[] {
  // a walk has no button: you just take the pup somewhere (the park counts)
  return openNeeds.filter((t) => t.need !== 'Walk').map((t) => t.need as DogAction)
}

/** True while the pup has this need open. */
function needs(kind: NeedKind) {
  return openNeeds.some((t) => t.need === kind)
}

/** Bath steps after the rinse: the mud's gone, even though the pup isn't dried yet. */
const WASHED: WashPhase[] = ['out', 'todry', 'up', 'dry', 'shakeoff', 'down']

function isMuddy() {
  if (dogState === 'wash' && WASHED.includes(washPhase)) return false
  return openNeeds.some((t) => t.id === 'digger')
}

/** A gentle nudge towards the next open need. */
function needHint() {
  if (openNeeds.length === 0) return tl(`${hud.name} is all sorted! Time for a cuddle.`, `${hud.name} está tudo certo! Hora de um carinho.`)
  return tl(`${hud.name} still looks ${openNeeds[0].looks}...`, `${hud.name} ainda está ${openNeeds[0].looks}...`)
}

/** A pup that still needs training stays put; a trained one follows you everywhere. */
function trained() {
  return !openNeeds.some((t) => t.need === 'Learn')
}

/** The menu label for an action (Learn reads "Pick up" for a pup you need to carry to school). */
export function actionLabel(a: DogAction): string {
  if (a === 'Sleep' && cur.pet && !needs('Sleep')) return tl('Bed', 'Caminha')
  if (a === 'Learn') return !trained() && dogRoom !== ROOM_SCHOOL ? tl('Pick up', 'Pegar no colo') : tl('Train', 'Treinar')
  return tl(a, ACTION_PT[a] ?? a)
}

/** Meets a need if the pup has it: a heart, a thank-you and the happy spin. */
function meetNeed(kind: NeedKind): boolean {
  const i = openNeeds.findIndex((t) => t.need === kind)
  if (i < 0) return false
  const t = openNeeds.splice(i, 1)[0]
  if (cur.pet) {
    grantWish(t)
    dogState = 'happy'
    dogTimer = 0.9
    return true
  }
  // the last heart always comes from the cuddle
  hud.happy = Math.min(MAX_HAPPY - 1, hud.happy + 1)
  earnCoins(COINS_PER_JOB, true)
  hud.message = needHint()
  say(t.thanks, 1.4)
  dogState = 'happy'
  dogTimer = 0.9
  return true
}

/** What the pup says when offered care it doesn't need. */
const NO_THANKS: Partial<Record<NeedKind, Bi>> = {
  Eat: bi('Not hungry!', 'Tô sem fome!'),
  Drink: bi('Not thirsty!', 'Tô sem sede!'),
  Wash: bi('Already clean!', 'Já tô limpinho!'),
  Play: bi('Maybe later!', 'Mais tarde!'),
  Sleep: bi('Not sleepy!', 'Tô sem sono!'),
  Learn: bi('I know my manners!', 'Já sei me comportar!')
}

/** The menu's action names in Portuguese. */
const ACTION_PT: Partial<Record<DogAction, string>> = {
  Pet: 'Carinho',
  Sit: 'Senta',
  Follow: 'Seguir',
  Wash: 'Banho',
  Eat: 'Comer',
  Drink: 'Beber',
  Play: 'Brincar',
  Sleep: 'Dormir',
  Learn: 'Treinar',
  Agility: 'Agility'
}

/** Finishes an action: a heart if it met a need, otherwise a contented little nod. */
function finishAction(kind: NeedKind, line: string) {
  hideProps()
  if (meetNeed(kind)) return
  dogState = 'idle'
  dogTimer = 1.2
  say(line, 1.2)
}

// Muddy paws: a pup with the Digger trait leaves little brown paw prints until it has a bath.
type Print = { e: Entity; t: number }
const prints: Print[] = []
let printNext = 0
let printSide = 1
let printTravel = 0
const PRINT_LIFE = 7

function buildPawPrints() {
  for (let i = 0; i < 16; i++) {
    const e = model(undefined, 'paw_print.glb', [8, -5, 8])
    setScale(e, 0, 0, 0)
    prints.push({ e, t: -1 })
  }
}

function clearPawPrints() {
  for (const p of prints) {
    p.t = -1
    setScale(p.e, 0, 0, 0)
  }
}

function pawPrintSystem(dt: number, moved: number) {
  const size = Math.max(0.7, Math.min(1.3, dogTop() / 0.34))
  if (isMuddy() && dogVisible() && moved > 0 && dogY < FLOOR_Y + 0.05) {
    printTravel += moved
    if (printTravel > 0.13 * size) {
      printTravel = 0
      const p = prints[printNext]
      printNext = (printNext + 1) % prints.length
      printSide = -printSide
      const a = (dogYaw * Math.PI) / 180
      setRoomParent(p.e, dogRoom)
      // 12 mm up: clear of the bathroom tiles (8 mm) and the rugs (1 cm), so the prints are never buried
      setPos(p.e, dogPos.x + Math.cos(a) * 0.035 * size * printSide, dogY + 0.012, dogPos.z - Math.sin(a) * 0.035 * size * printSide)
      setRot(p.e, 0, dogYaw, 0)
      p.t = 0
    }
  }
  for (const p of prints) {
    if (p.t < 0) continue
    p.t += dt
    const k = p.t / PRINT_LIFE
    if (k >= 1) {
      p.t = -1
      setScale(p.e, 0, 0, 0)
      continue
    }
    const s = size * (k < 0.8 ? 1 : (1 - k) / 0.2)
    setScale(p.e, s, 1, s)
  }
}

/** Called by the menu buttons. */
export function doAction(action: DogAction) {
  hud.menu = false
  if (!dogInRoom()) return
  // Follow is a toggle: picking it again (shown as "Unfollow") lets the pup potter about again.
  if (action === 'Follow' && dogState === 'follow') {
    dogState = 'idle'
    dogTimer = 1.5
    say(tl('Okay!', 'Tá bom!'), 1.2)
    return
  }
  if (inPark && !PARK_ACTIONS.includes(action)) {
    say(tl('Back at the centre!', 'Lá no centro!'), 1.2)
    hud.message = tl("That's for back at the centre. Up here it's walks, sits and games of ball!", 'Isso é lá no centro. Aqui em cima é passeio, senta e bolinha!')
    return
  }
  stopPetting()
  hideProps()
  careAfterNap = false
  dogTarget = null
  goingToBed = false
  // Care the pup doesn't need: a polite no, and a nudge towards what it does need.
  const noThanks = NO_THANKS[action] ? tr(NO_THANKS[action]!) : undefined
  if (noThanks && !needs(action) && !(cur.pet && action === 'Sleep')) {
    dogState = 'sit'
    dogTimer = 1.6
    sitQuiet = true
    say(noThanks, 1.5)
    hud.message = needHint()
    return
  }
  // The bath, the classroom, the agility course, the bowls and the ball take one pup at a time.
  const station: Partial<Record<DogAction, DogState[]>> = {
    Wash: ['wash'],
    Learn: ['learn', 'carried'],
    Agility: ['agility'],
    Eat: ['dinner', 'eat'],
    Play: ['play']
  }
  const taken = station[action]
  let busyPup = taken ? otherPups().find((o) => taken.includes(o.s.dogState)) : undefined
  // Two can drink at once: a second pup gets a spare water bowl (a third waits its turn).
  spareBowl = false
  if (action === 'Drink') {
    const drinkers = otherPups().filter((o) => o.s.dogState === 'drink')
    if (drinkers.some((o) => !o.s.spareBowl)) {
      if (drinkers.some((o) => o.s.spareBowl)) busyPup = drinkers[0]
      else spareBowl = true
    }
  }
  if (busyPup) {
    dogState = 'sit'
    dogTimer = 1.4
    sitQuiet = true
    say(tl('My turn next!', 'Depois sou eu!'), 1.4)
    hud.message = tl(`${busyPup.h.name} is using that right now. Try again in a moment!`, `${busyPup.h.name} está usando isso agora. Tente daqui a pouco!`)
    return
  }
  switch (action) {
    case 'Pet':
      dogState = 'idle'
      goPet()
      break
    case 'Sit':
      dogState = 'sit'
      sitQuiet = false
      dogTimer = 4
      say(tl('*sits*', '*senta*'), 1.4)
      break
    case 'Eat':
      // dinner is cooked fresh in the kitchen, then served in the food bowl
      startDinner()
      break
    case 'Drink':
      // off to the water bowl in the main room
      dogState = 'drink'
      atBowl = false
      dogTimer = 3
      say(tl('Thirsty!', 'Que sede!'), 1.2)
      if (dogRoom !== ROOM_MAIN) hud.message = tl(`${hud.name} is off to the water bowl in the Main Room.`, `${hud.name} foi até a tigela de água na Sala Principal.`)
      break
    case 'Play':
      throwsLeft = 3
      throwBall()
      dogState = 'play'
      say(tl('Ball!!', 'Bolinha!!'), 1.2)
      break
    case 'Wash':
      dogState = 'wash'
      washPhase = 'walk'
      break
    case 'Follow':
      dogState = 'follow'
      say(tl('Coming!', 'Tô indo!'), 1.3)
      break
    case 'Learn':
      // off to the classroom by itself (from whichever room), and on to the mat
      dogState = 'learn'
      lessonPhase = 'go'
      say(tl('School time!', 'Hora da escola!'), 1.3)
      if (dogRoom !== ROOM_SCHOOL) hud.message = tl(`${hud.name} is off to Puppy School for a lesson!`, `${hud.name} foi para a Escolinha para uma aula!`)
      break
    case 'Agility':
      // off to the Agility Course for a timed run
      dogState = 'agility'
      agPhase = 'go'
      say(tl('Zoomies!', 'Energia!'), 1.3)
      if (dogRoom !== ROOM_AGILITY) hud.message = tl(`${hud.name} is off to the Agility Course. Follow along!`, `${hud.name} foi para a Pista de Agility. Vai junto!`)
      break
    case 'Sleep':
      if (cur.pet && !needs('Sleep')) {
        // Your own pup: off to its bed in the main room, and it stays there until you wake it.
        dogState = 'bedtime'
        say(tl('Bedtime!', 'Hora da caminha!'), 1.3)
        hud.message = tl(`${hud.name} is off to bed. Tap ${hud.name} to wake them up.`, `${hud.name} foi para a caminha. Toque em ${hud.name} para acordar.`)
        break
      }
      // a centre pup: off to the spare bed in the main room for a nap
      dogState = 'bedtime'
      dogTarget = null
      goingToBed = false
      careAfterNap = true
      say(tl('Sleepy...', 'Soninho...'), 1.3)
      if (dogRoom !== ROOM_MAIN) hud.message = tl(`${hud.name} is off to the spare bed in the Main Room.`, `${hud.name} foi para a caminha da Sala Principal.`)
      break
  }
  // whatever you set the pup off to do, you go along with it
  escortPup()
}

function buildProps() {
  // Modelled props (assets/props): a pink bowl of kibble, a water bowl and a ball.
  foodBowl = model(undefined, 'bowl_food.glb', [8, -5, 8])
  waterBowl = model(undefined, 'bowl_water.glb', [8, -5, 8])
  ball = model(undefined, 'ball.glb', [8, -5, 8])
  hideProps()
  // the spare bowls by the kitchen, popped in while a second pup eats or drinks
  for (const [file, at] of [
    ['bowl_food.glb', SPARE_FOOD_BOWL],
    ['bowl_water.glb', SPARE_WATER_BOWL]
  ] as const) {
    const e = model(undefined, file, [at.x, FLOOR_Y, at.z])
    setRoomParent(e, ROOM_MAIN)
    setScale(e, 0, 0, 0)
    spareBowls.push({ e, kind: file === 'bowl_food.glb' ? 'eat' : 'drink', k: 0 })
  }
  engine.addSystem(spareBowlSystem)
}

// ---------------------------------------------------------------- spare bowls
// The kitchen has one food bowl and one water bowl. When a second pup eats or drinks at the same
// time, a spare bowl pops up beside them for it, and pops away again once it's done.
const spareBowls: { e: Entity; kind: DogState; k: number }[] = []

function spareBowlSystem(dt: number) {
  for (const b of spareBowls) {
    const wanted = slots.some((sl) => stateOf(sl) === b.kind && (sl === cur ? spareBowl : sl.s.spareBowl))
    const to = wanted ? 1 : 0
    if (b.k === to) continue
    b.k = to ? Math.min(1, b.k + dt * 3) : Math.max(0, b.k - dt * 4)
    // a springy pop in (overshoots a little, then settles), a quick shrink away
    const u = b.k - 1
    const s = to ? 1 + 2.70158 * u * u * u + 1.70158 * u * u : b.k
    setScale(b.e, s, s, s)
  }
}

/**
 * Dinner's served: cook enough for two. Another hungry pup that isn't busy with something else
 * comes over to a spare bowl and eats too (one spare bowl, so one extra pup per dinner).
 */
function shareDinner() {
  if (spareBowls.length === 0) return
  const free: DogState[] = ['idle', 'walk', 'sit', 'happy', 'follow']
  const sharing = otherPups().some((o) => o.s.dogState === 'eat' && o.s.spareBowl)
  if (sharing) return
  const sl = otherPups().find((o) => free.includes(o.s.dogState) && (o.s.openNeeds ?? []).some((t: Trait) => t.need === 'Eat'))
  if (!sl) return
  const name = withPup(sl, () => {
    dogState = 'eat'
    spareBowl = true
    atBowl = false
    dogTimer = 3.5
    dogTarget = null
    goingToBed = false
    say(tl('Me too!', 'Eu também!'), 1.4)
    return hud.name
  })
  hud.message = tl(`There's enough for ${name} too!`, `Tem comida para ${name} também!`)
}

/** The pup whose bowl or ball is out (the others leave them alone). */
let propsOwner: Slot | null = null

function hideProps() {
  if (propsOwner && propsOwner !== cur) return
  propsOwner = null
  activeProps.length = 0
  for (const e of [foodBowl, waterBowl, ball]) {
    if (e === undefined) continue
    setPos(e, 8, -5, 8)
    setScale(e, 0, 0, 0)
  }
}

/** Props are only visible while you're in the same room as the pup. */
function showActiveProps() {
  if (propsOwner !== cur) return
  for (const e of activeProps) {
    setRoomParent(e, dogRoom)
    setScale(e, 1, 1, 1)
  }
}

/** Puts a bowl on the floor just in front of the pup's nose (it lies down to eat and drink). */
function placeInFront(e: Entity) {
  const a = (dogYaw * Math.PI) / 180
  const d = bowlDistance(dog.pup)
  setPos(e, dogPos.x + Math.sin(a) * d, dogFloor(), dogPos.z + Math.cos(a) * d)
  activeProps.push(e)
  propsOwner = cur
}

/** Tosses the ball to a fresh spot somewhere in the room. */
function throwBall() {
  ballFrom.x = dogPos.x
  ballFrom.z = dogPos.z
  ballTo.x = dogPos.x
  ballTo.z = dogPos.z
  for (let i = 0; i < 20; i++) {
    const a = Math.random() * Math.PI * 2
    const d = 0.6 + Math.random() * 0.6
    const x = dogPos.x + Math.cos(a) * d
    const z = dogPos.z + Math.sin(a) * d
    if (isFree(x, z, 0.12, true, dogRoom)) {
      ballTo.x = x
      ballTo.z = z
      break
    }
  }
  ballT = 0
  if (activeProps.indexOf(ball) < 0) activeProps.push(ball)
  propsOwner = cur
}

// ---------------------------------------------------------------- movement

/** Steps from p towards target, sliding along furniture. Returns how far it actually moved. */
function stepTowards(p: P, goal: P, distance: number, r: number, isDog: boolean): number {
  const space = isDog ? dogRoom : vetSpace()
  // In the main room, getting on or off the nap platform means going via its stairs.
  // in the main room: up or down the nap platform's stairs, and round the kitchen island
  let target = space === ROOM_MAIN ? kitchenWaypoint(p, napWaypoint(p, goal)) : goal
  // a pup goes round you, never into you
  if (isDog && space === vetSpace()) target = roundTheCarer(p, target)
  const dx = target.x - p.x
  const dz = target.z - p.z
  const len = Math.sqrt(dx * dx + dz * dz)
  if (len < 1e-4) return 0
  const m = Math.min(distance, len)
  const nx = p.x + (dx / len) * m
  const nz = p.z + (dz / len) * m
  const tries: P[] = [
    { x: nx, z: nz },
    { x: nx, z: p.z },
    { x: p.x, z: nz }
  ]
  for (const t of tries) {
    if (isFree(t.x, t.z, r, isDog, space)) {
      // a pup doesn't creep along a wall or into a corner without getting any closer (that's
      // stuck, and whoever's moving it takes the other way round, or hops through)
      if (isDog && t !== tries[0] && len - Math.hypot(target.x - t.x, target.z - t.z) < m * 0.2) continue
      const moved = Math.abs(t.x - p.x) + Math.abs(t.z - p.z)
      p.x = t.x
      p.z = t.z
      return moved
    }
  }
  return 0
}

/** How far a pup keeps from the middle of you (a little more than your body). */
const CARER_CLEAR = 0.3

/**
 * A pup's next waypoint, so it walks round you rather than into you: if you're in the way of
 * where it's going, it heads for a point just beside you first (on whichever side it's already on).
 * Going to you, or to a spot right by you, it comes straight over.
 */
function roundTheCarer(p: P, t: P): P {
  const cx = vetPos.x
  const cz = vetPos.z
  if (Math.hypot(t.x - cx, t.z - cz) < CARER_CLEAR + 0.08) return t
  const dx = t.x - p.x
  const dz = t.z - p.z
  const L = Math.hypot(dx, dz)
  if (L < 1e-4) return t
  const ux = dx / L
  const uz = dz / L
  // how far along the way you are, and how far to the side
  const s = (cx - p.x) * ux + (cz - p.z) * uz
  if (s <= 0 || s >= L) return t
  const qx = p.x + ux * s
  const qz = p.z + uz * s
  let nx = qx - cx
  let nz = qz - cz
  const h = Math.hypot(nx, nz)
  if (h >= CARER_CLEAR) return t
  if (h < 1e-3) {
    // dead ahead: go round on the left
    nx = -uz
    nz = ux
  } else {
    nx /= h
    nz /= h
  }
  // beside you, and a little further on, so it keeps going rather than stopping at your side
  const R = CARER_CLEAR + 0.06
  const w = { x: cx + nx * R + ux * 0.12, z: cz + nz * R + uz * 0.12 }
  return isFree(w.x, w.z, DOG_R, true, dogRoom) ? w : t
}

/** A pup standing about in you (you walked into it) eases out to one side, unless it's with you on purpose. */
function clearOfCarer(dt: number) {
  if (dogRoom !== vetSpace() || dogMoving) return
  if (!['idle', 'follow', 'sit', 'happy', 'listen', 'walk'].includes(dogState)) return
  if (cur === focusedSlot && (wantsToPet || petTimer >= 0)) return
  let dx = dogPos.x - vetPos.x
  let dz = dogPos.z - vetPos.z
  const d = Math.hypot(dx, dz)
  if (d >= CARER_CLEAR - 0.04) return
  if (d < 1e-3) {
    const a = (dogYaw * Math.PI) / 180
    dx = -Math.sin(a)
    dz = -Math.cos(a)
  } else {
    dx /= d
    dz /= d
  }
  const k = Math.min(1, dt * 3) * (CARER_CLEAR - d)
  const nx = dogPos.x + dx * k
  const nz = dogPos.z + dz * k
  if (isFree(nx, nz, DOG_R, true, dogRoom)) {
    dogPos.x = nx
    dogPos.z = nz
  }
}

// ---------------------------------------------------------------- vet

function vetSystem(dt: number) {
  time += dt
  vetMoving = false

  if (vetTarget) {
    const fromX = vetPos.x
    const fromZ = vetPos.z
    const moved = stepTowards(vetPos, vetTarget, VET_SPEED * (escort ? vetPace : 1) * dt, VET_R, false)
    const dx = vetTarget.x - vetPos.x
    const dz = vetTarget.z - vetPos.z
    if (moved > 0) {
      vetMoving = true
      // face the way you're really going (round the island or up the stairs, not at the goal)
      vetYaw = turnTowards(vetYaw, yawTo(vetPos.x - fromX, vetPos.z - fromZ), dt * 12)
    }
    if (dx * dx + dz * dz < 0.0004 || moved === 0) {
      const reached = vetTarget
      vetTarget = null
      // on along the set path, if there's more of it
      if (vetPath.length && vetPath[0] === reached) {
        vetPath.shift()
        if (vetPath.length) vetTarget = vetPath[0]
      } else vetPath = []
      if (!vetTarget) {
        if (wantsToPet) withPup(petSlot && slots.includes(petSlot) ? petSlot : cur, arrivedAtDog)
        if (vetExitDir !== 0) crossToNeighbour(vetExitDir)
      }
    }
  }

  // cooking: face the pot (and the room)
  if (!vetTarget && vetSpace() === ROOM_MAIN && Math.hypot(vetPos.x - CARER_AT_HOB.x, vetPos.z - CARER_AT_HOB.z) < 0.3 && slots.some((sl) => stateOf(sl) === 'dinner')) {
    vetYaw = turnTowards(vetYaw, yawTo(POT.x - vetPos.x, POT.z - vetPos.z), dt * 8)
  }

  if (petTimer >= 0) {
    petTimer -= dt
    // (the pup being petted, even if you've tapped another one meanwhile)
    withPup(petSlot && slots.includes(petSlot) ? petSlot : cur, () => {
      vetYaw = turnTowards(vetYaw, yawTo(dogPos.x - vetPos.x, dogPos.z - vetPos.z), dt * 10)
      heartTimer -= dt
      if (heartTimer <= 0) {
        heartTimer = 0.26
        spawnHeart(dogPos.x, dogY + dogTop() + 0.12, dogPos.z)
      }
      if (petTimer < 0) {
        wantsToPet = false
        dogState = 'happy'
        dogTimer = 0.9
        say(tl('Arf! <3', 'Au! <3'), 1.1)
      }
    })
    if (petTimer < 0) petSlot = null
  }

  // Pose: bouncy walk, gentle breathing when still, lean in to pet.
  const petting = petTimer >= 0
  handReach += ((petting ? 1 : 0) - handReach) * Math.min(1, dt * 8)
  const walk = vetMoving ? time * 13 : 0
  const bounce = vetMoving ? Math.abs(Math.sin(walk)) * 0.03 : 0
  const breathe = 1 + Math.sin(time * 2.2) * 0.015
  const vetRootParent = inPark ? getParkRoot() : ROOMS[getCurrentRoom()].root
  if (Transform.get(vet.root).parent !== vetRootParent) Transform.getMutable(vet.root).parent = vetRootParent
  setPlayerSpace(vetRootParent)
  const vetGround = groundIn(vetSpace(), vetPos.x, vetPos.z)
  // Snap when changing level a long way (park trips); otherwise ease up and down steps.
  vetY = Math.abs(vetGround - vetY) > 0.5 ? vetGround : vetY + (vetGround - vetY) * Math.min(1, dt * 14)
  setPos(vet.root, vetPos.x, vetY, vetPos.z)

  // Once the glide has finished, hide whatever was left behind.
  if (parkTimer > 0) {
    parkTimer -= dt
    if (parkTimer <= 0) {
      if (inPark) hideRooms()
      else showPark(false)
    }
  }

  setRot(vet.root, 0, vetYaw, 0)
  const phone = onPhone()
  if (USE_PLAYER_AVATAR) {
    // dress the copy as soon as the player's profile is in (on phones too), then hide the chibi
    // carer. Until then the little carer stands in, wearing the player's own skin and hair colours.
    if (!carerDressed && !carerTinted) carerTinted = tintVetAsPlayer(vet)
    // On a phone the avatar is built once, after the player's look has stayed the same for a few
    // seconds: the phone explorer can leave an avatar invisible for good if it's rebuilt while
    // still building (a phone gets the player's wearables in stages).
    const lookNow = playerLook()
    if (lookNow !== carerWaitLook) {
      carerWaitLook = lookNow
      carerSteady = 0
    } else carerSteady += dt
    if (!carerDressed && (!phone || carerSteady > 3) && lookNow) {
      // made at its real size, where you are (never at a zero scale: see below)
      if (!carer) {
        carer = engine.addEntity()
        Transform.create(carer, { parent: vetRootParent, position: { x: vetPos.x, y: vetY, z: vetPos.z }, scale: { x: AVATAR_SCALE, y: AVATAR_SCALE, z: AVATAR_SCALE } })
      }
    }
    if (!carerDressed && carer && dressAsPlayer(carer)) {
      carerDressed = true
      carerLook = playerLook()
    }
    // the player changed outfit (or the rest of their avatar arrived): dress the copy again
    // (not on a phone, for the reason above)
    carerLookTimer -= dt
    if (carer && carerDressed && !phone && carerLookTimer <= 0) {
      carerLookTimer = 2
      const look = playerLook()
      if (look && look !== carerLook && dressAsPlayer(carer!)) carerLook = look
    }
    if (carer && carerDressed) {
      const t = Transform.getMutable(carer)
      if (t.parent !== vetRootParent) t.parent = vetRootParent
      t.position = { x: vetPos.x, y: vetY, z: vetPos.z }
      t.rotation = Quaternion.fromEulerDegrees(0, vetYaw, 0)
      t.scale = { x: AVATAR_SCALE, y: AVATAR_SCALE, z: AVATAR_SCALE }
      setScale(vet.root, 0, 0, 0)
    }
  }
  // first person: you're looking out of the carer's eyes, so the carer itself isn't drawn
  // (on a phone the avatar is hidden rather than shrunk to nothing: a zero scale can break it there)
  const fpNow = isFirstPerson() || isParkFirstPerson()
  if (carer && carerDressed) {
    if (phone && carerVisible !== !fpNow) {
      carerVisible = !fpNow
      setAvatarVisible(carer, carerVisible)
    }
    else if (fpNow) Transform.getMutable(carer).scale = { x: 0, y: 0, z: 0 }
  }
  if (fpNow) setScale(vet.root, 0, 0, 0)
  else if (!carerDressed) setScale(vet.root, 1, 1, 1)
  const carerShown = !fpNow && (carerDressed ? !!carer && Transform.get(carer).scale.x > 0 : Transform.get(vet.root).scale.x > 0)
  followShadow(vet.root, vetRootParent, vetPos.x, vetGround, vetPos.z, carerShown ? 0.62 : 0, vetY - vetGround)
  setPos(vet.body, 0, bounce, 0)
  setRot(vet.body, handReach * 10, 0, vetMoving ? Math.sin(walk) * 6 : 0)
  setScale(vet.body, 1, breathe, 1)
  setPos(vet.footL, -0.045, 0.022 + (vetMoving ? Math.max(0, Math.sin(walk)) * 0.03 : 0), 0.01 + (vetMoving ? Math.sin(walk) * 0.03 : 0))
  setPos(vet.footR, 0.045, 0.022 + (vetMoving ? Math.max(0, -Math.sin(walk)) * 0.03 : 0), 0.01 - (vetMoving ? Math.sin(walk) * 0.03 : 0))
  const swing = vetMoving ? Math.sin(walk) * 0.025 : 0
  const rub = Math.sin(time * 14) * 0.035
  setPos(
    vet.handR,
    0.108 + (0.0 + rub - 0.108) * handReach,
    0.095 + (0.37 - 0.095) * handReach,
    0.015 - swing + (0.2 - 0.015) * handReach
  )
  setPos(vet.handL, -0.108, 0.095 + Math.max(0, Math.sin(time * 2.2)) * 0.004, 0.015 + swing)

  // Blink now and then; happy squint while petting.
  vetBlink -= dt
  if (vetBlink < -0.12) vetBlink = 2 + Math.random() * 3
  const closed = vetBlink < 0 || petting
  for (const e of vet.eyes) setScale(e, EYE_SCALE_VET.x * (closed ? 1.25 : 1), closed ? 0.012 : EYE_SCALE_VET.y, EYE_SCALE_VET.z)
}

/**
 * Step across the open edge into the neighbouring room while the camera swings round the building
 * to it. Both rooms show during the swing; afterwards only the new one does.
 */
/**
 * Takes you straight to another room (the camera swings round to it) and puts you at a spot there,
 * with the pups following you. Used to start a job in another room: no walking through the rooms
 * in between.
 */
function jumpToRoom(room: number, at: P) {
  const from = getCurrentRoom()
  if (from === room || inPark) return
  let steps = 0
  for (let r = from; r !== room && steps < 4; r = neighbour(r, 1)) steps++
  const dir = steps <= 2 ? 1 : -1
  const n = steps <= 2 ? steps : 4 - steps
  const passing: number[] = [from]
  for (let i = 0, r = from; i < n - 1; i++) passing.push((r = neighbour(r, dir)))
  vetExitDir = 0
  stopPetting()
  hud.menu = false
  hud.selected = false
  showRoom(room, passing)
  hud.room = ROOMS[room].name
  vetPos.x = at.x
  vetPos.z = at.z
  vetTarget = null
  vetPath = []
  travel = null
  turnRooms(dir * n, () => showRoom(room))
  // pups following you, and the pup the job's for (on its way there), come too
  const coming: DogState[] = ['follow', 'dinner', 'wash', 'drink', 'eat']
  let followers = 0
  for (const sl of slots)
    withPup(sl, () => {
      if (coming.includes(dogState) && dogRoom === from && !(dogState === 'wash' && washPhase !== 'walk')) {
        dogRoom = room
        const k = followers++
        const spot = nearestFree(at.x - 0.5 - (k % 2) * 0.3, at.z - 0.5 - Math.floor(k / 2) * 0.3, DOG_R, room)
        dogPos.x = spot.x
        dogPos.z = spot.z
        dogY = groundIn(room, dogPos.x, dogPos.z)
      }
    })
}

function crossToNeighbour(dir: number) {
  vetExitDir = 0
  stopPetting()
  hud.menu = false
  hud.selected = false
  const from = getCurrentRoom()
  const next = neighbour(from, dir)
  showRoom(next, [from])
  hud.room = ROOMS[next].name
  // Arrive at the new room's opposite exit and walk a little way in.
  const entry = dir > 0 ? EXITS.left : EXITS.right
  vetPos.x = entry.x
  vetPos.z = entry.z
  vetYaw = dir > 0 ? 90 : 0
  vetTarget = dir > 0 ? { x: entry.x + 0.45, z: entry.z } : { x: entry.x, z: entry.z + 0.45 }
  turnToNeighbour(dir, () => showRoom(next))
  let followers = 0
  for (const sl of slots)
    withPup(sl, () => {
      if (dogState === 'follow' && dogRoom === from) {
        dogRoom = next
        // side by side along the edge, not all on the same spot
        const n = followers++
        const off = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.34
        const at = dir > 0 ? { x: entry.x, z: entry.z + off } : { x: entry.x + off, z: entry.z }
        const ok = isFree(at.x, at.z, DOG_R, true, next)
        dogPos.x = ok ? at.x : entry.x
        dogPos.z = ok ? at.z : entry.z
        dogYaw = vetYaw
      }
      if (dogState === 'listen') {
        dogState = 'idle'
        dogTimer = 1
      }
    })
}

function arrivedAtDog() {
  const dx = dogPos.x - vetPos.x
  const dz = dogPos.z - vetPos.z
  if (dx * dx + dz * dz > (PET_DISTANCE + 0.15) * (PET_DISTANCE + 0.15)) {
    // Couldn't quite reach. Try again from here.
    goPet()
    return
  }
  petTimer = PET_TIME
  heartTimer = 0
  dogState = 'petted'
  hud.pets += 1
  if (openNeeds.length === 0) {
    // every need met: the cuddle fills the last hearts
    hud.happy = MAX_HAPPY
    hud.message = tl(`${hud.name} is the happiest pup in the whole clinic!`, `${hud.name} é o filhote mais feliz do centro todo!`)
  } else hud.message = tl(`${hud.name} loves a fuss, but still looks ${openNeeds[0].looks}...`, `${hud.name} adora um carinho, mas ainda está ${openNeeds[0].looks}...`)
  say(hud.pets % 3 === 0 ? tl('Yip yip!', 'Au au!') : tl('Woof!', 'Au!'), 1.3)
}

// ---------------------------------------------------------------- pup

function pickWanderTarget(): P {
  // Sometimes trot over to say hi to the vet, otherwise sniff around somewhere nearby.
  if (dogRoom === vetSpace() && Math.random() < 0.3) {
    const a = Math.random() * Math.PI * 2
    const p = { x: vetPos.x + Math.cos(a) * 0.8, z: vetPos.z + Math.sin(a) * 0.8 }
    if (isFree(p.x, p.z, DOG_R, true, dogRoom)) return p
  }
  for (let i = 0; i < 12; i++) {
    const p = { x: dogPos.x + (Math.random() - 0.5) * 2.2, z: dogPos.z + (Math.random() - 0.5) * 2.2 }
    if (isFree(p.x, p.z, DOG_R, true, dogRoom)) return p
  }
  return { x: dogPos.x, z: dogPos.z }
}

/** One step of trotting along behind the carer (or waiting, facing them, when close). */
/** Another pup is in Puppy School for a lesson, or being carried there. */
function otherInLesson() {
  return slots.some((sl) => sl !== cur && (stateOf(sl) === 'learn' || stateOf(sl) === 'carried'))
}

/** Waiting spots in the Main Room, out of the kitchen and clear of the beds: fanned by slot. */
const WAIT_SPOTS = [
  { x: 8.7, z: 7.75 },
  { x: 9.25, z: 7.95 },
  { x: 8.55, z: 8.3 },
  { x: 9.0, z: 8.55 },
  { x: 8.45, z: 8.8 }
]

/** Trot to a waiting spot in the Main Room and sit there looking towards Puppy School. */
function waitInMainRoom(dt: number) {
  const to = WAIT_SPOTS[slotIndex() % WAIT_SPOTS.length]
  if (Math.hypot(to.x - dogPos.x, to.z - dogPos.z) > 0.06) {
    const moved = stepTowards(dogPos, to, DOG_SPEED * dt, DOG_R, true)
    dogSpeed = DOG_SPEED
    if (moved > 0) {
      dogMoving = true
      dogYaw = turnTowards(dogYaw, yawTo(to.x - dogPos.x, to.z - dogPos.z), dt * 8)
      return
    }
  }
  dogYaw = turnTowards(dogYaw, yawTo(vetPos.x - dogPos.x, vetPos.z - dogPos.z) + Math.sin(time * 0.7 + slotIndex()) * 25, dt * 3)
}

// How far behind you following pups keep: the nearest at FOLLOW_GAP, the rest fanned out further
// back. Once a pup is somewhere comfortable (between FOLLOW_NEAR and its spot plus FOLLOW_SLACK)
// and you've stopped, it stays put instead of shuffling to the exact spot.
const FOLLOW_GAP = 0.75
const FOLLOW_ROW = 0.3
const FOLLOW_NEAR = 0.5
const FOLLOW_SLACK = 0.4
/** At heel, in the Follow lesson (close enough to count at each paw mark). */
const HEEL_GAP = 0.42

/** gap: how far behind you the nearest follower walks (closer, at heel, in the Follow lesson). */
function followStep(dt: number, gap = FOLLOW_GAP) {
  // several followers fan out behind you instead of piling up (at heel there's just the one)
  const k = gap === FOLLOW_GAP ? slotIndex() : 0
  const back = ((vetYaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 40) * Math.PI) / 180
  const dist = gap + Math.ceil(k / 2) * FOLLOW_ROW
  const near = Math.min(FOLLOW_NEAR, gap - 0.15)
  // (pulled onto open floor when it would be off the edge or in the furniture)
  const spot = nearestFree(vetPos.x - Math.sin(back) * dist, vetPos.z - Math.cos(back) * dist, DOG_R, dogRoom)
  const toSpot = Math.hypot(spot.x - dogPos.x, spot.z - dogPos.z)
  const toVet = Math.hypot(vetPos.x - dogPos.x, vetPos.z - dogPos.z)
  // set off when you walk away (or come too close); settle once there and you've stopped
  if (!trailing && (toVet > dist + FOLLOW_SLACK || toVet < near) && toSpot > 0.2) trailing = true
  if (trailing && !vetMoving && (toSpot < 0.06 || (toVet >= near + 0.1 && toVet <= dist + 0.15))) trailing = false
  if (trailing) {
    // ease off as it closes in, so it keeps pace with you rather than dashing and stopping
    const speed = Math.min(DOG_TROT_SPEED * 1.2, Math.max(DOG_SPEED * 0.55, toSpot * 2.4))
    let moved = stepTowards(dogPos, spot, speed * dt, DOG_R, true)
    dogSpeed = speed
    // (no turning here: a walking pup turns to face the way it really goes, in stepPup)
    if (moved > 0) dogMoving = true
    else trailing = false
  } else dogYaw = turnTowards(dogYaw, yawTo(vetPos.x - dogPos.x, vetPos.z - dogPos.z), dt * 6)
}

/**
 * A pup that isn't busy with you keeps out from under your feet: if you come within
 * PERSONAL_SPACE it walks (not slides) a few steps away. True if it stepped aside this frame.
 */
const PERSONAL_SPACE = 0.5
function stepAside(dt: number, vetDist: number): boolean {
  if (vetDist >= PERSONAL_SPACE || dogRoom !== vetSpace()) return false
  // (a follower keeps its own distance behind you: see followStep)
  if (dogState !== 'idle' && dogState !== 'walk') return false
  if (cur === focusedSlot && (wantsToPet || petTimer >= 0)) return false
  const ax = vetDist > 0.01 ? (dogPos.x - vetPos.x) / vetDist : Math.sin((dogYaw * Math.PI) / 180)
  const az = vetDist > 0.01 ? (dogPos.z - vetPos.z) / vetDist : Math.cos((dogYaw * Math.PI) / 180)
  const away = { x: vetPos.x + ax * (PERSONAL_SPACE + 0.25), z: vetPos.z + az * (PERSONAL_SPACE + 0.25) }
  const moved = stepTowards(dogPos, away, DOG_TROT_SPEED * dt, DOG_R, true)
  if (moved <= 0) return false
  dogMoving = true
  dogSpeed = DOG_TROT_SPEED
  dogYaw = turnTowards(dogYaw, yawTo(ax, az), dt * 8)
  return true
}

/** Updates the lesson panel (and its buttons) for the current step. */
function setMini(lesson: 'Sit' | 'Follow', hint: string) {
  hud.mini = {
    title: lesson === 'Sit' ? tl('Lesson 1: Sit', 'Aula 1: Senta') : tl('Lesson 2: Follow', 'Aula 2: Junto'),
    hint,
    done: lessonDone,
    total: lessonGoal(),
    buttons: lesson === 'Sit' ? undefined : ['Come!']
  }
}

function startSitLesson() {
  lessonPhase = 'sit'
  sitStep = 'wait'
  sitTimer = 0
  lessonDone = 0
  if (vetSpace() === ROOM_SCHOOL) vetTarget = { x: TEACHER_SPOT.x, z: TEACHER_SPOT.z }
  lureInterest = 0
  lureSit = 0
  setMini('Sit', tl(`Hold the treat to ${hud.name}'s nose, then lift it slowly up over their head`, `Leve o petisco ao focinho de ${hud.name} e suba devagar por cima da cabeça`))
}

function startFollowLesson() {
  // the treat goes back in your pocket
  treatAt = null
  showTreat(null)
  lessonPhase = 'follow'
  lessonDone = 0
  followStuck = false
  stuckTimer = 2.5 + Math.random() * 2
  say(tl('Lead the way!', 'Vai na frente!'), 1.3)
  setMini('Follow', tl(`Tap the glowing paw marks to walk to them. ${hud.name} follows you`, `Toque nas patinhas brilhantes para andar até elas. ${hud.name} vai atrás de você`))
}

function finishLesson() {
  sfx('chime')
  hud.mini = null
  lessonPhase = 'go'
  addStar()
  finishAction('Learn', 'Good pup!')
  hud.message = tl(`${hud.name} is trained, and will follow you everywhere now!`, `${hud.name} aprendeu tudo e agora vai te seguir para todo lado!`)
}

/** A button on the lesson panel. */
// ---------------------------------------------------------------- first person mini games
// Once you're at your spot for a mini game, the camera swoops down to your eyes, looking at the job:
// into the tub, down at the grooming table, across the worktop, down at the pup on its mat. The
// Follow lesson stays in the room view (you walk between the marks). "Room view" opts out until
// that mini game is over.

/** Eye height above the floor: just over the carer's head, so the pup isn't hidden behind things. */
const FP_EYE = 0.8
let fpOptOut = false

function fpView(): { eye: { x: number; y: number; z: number }; look: { x: number; y: number; z: number } } | null {
  if (inPark) return null
  const here = vetSpace()
  const near = (p: { x: number; z: number }) => Math.hypot(vetPos.x - p.x, vetPos.z - p.z) < 0.3 && !vetTarget
  // lean: how far the eye leans in from the carer's spot towards the job (the tub is a reach away)
  const view = (at: { x: number; z: number }, look: { x: number; z: number }, lookY: number, lean = 0) => ({
    eye: { x: at.x + (look.x - at.x) * lean, y: FLOOR_Y + FP_EYE, z: at.z + (look.z - at.z) * lean },
    look: { x: look.x, y: lookY, z: look.z }
  })
  for (const sl of slots) {
    const st = stateOf(sl)
    if (st === 'wash' && here === ROOM_BATH) {
      const phase = withPup(sl, () => washPhase)
      if ((phase === 'scrub' || phase === 'rinse') && near(CARER_AT_TUB)) return view(CARER_AT_TUB, BATH_POOL, BATH_POOL.y + 0.12, 0.3)
      // from the tub straight on to the drying table's view (one smooth move, not out to the room
      // and back in), and it stays there while the pup hops out, trots over and hops up
      if (phase === 'dry' || phase === 'out' || phase === 'todry' || phase === 'up') return view(CARER_AT_DRYER, DRY, DRY.top + 0.1)
    }
    if (st === 'dinner' && here === ROOM_MAIN) {
      const phase = withPup(sl, () => cookPhase)
      if ((phase === 'cook' || phase === 'chop' || phase === 'carry' || phase === 'stir') && near(CARER_AT_HOB)) return view(CARER_AT_HOB, COOK_LOOK, COOK_LOOK.y)
    }
    if (st === 'learn' && here === ROOM_SCHOOL) {
      const phase = withPup(sl, () => lessonPhase)
      if (phase === 'sit' && near(TEACHER_SPOT)) return view(TEACHER_SPOT, LESSON_SPOT, FLOOR_Y + 0.2)
    }
  }
  return null
}

/** Picks the camera for this frame: first person at a mini game, otherwise the room view. */
function firstPersonSystem() {
  const v = fpView()
  if (!v) fpOptOut = false // the mini game's over: next time, first person again
  hud.fp = v ? (fpOptOut ? 'off' : 'on') : null
  setFirstPerson(v && !fpOptOut ? v : null)
}

/** The panel's view button: step back to the room view, or back into first person. */
export function toggleFirstPerson() {
  fpOptOut = !fpOptOut
  firstPersonSystem()
}

// ---------------------------------------------------------------- dinner (the kitchen mini game)
// A hungry pup trots to the kitchen and begs. Its favourite recipe shows on the panel: tap its three
// ingredients into the pot (one food on offer is never for dogs, and one just isn't today's), give it
// three good stirs, and serve it up in the food bowl.

/** What you can cook with: English name (the button id), Portuguese name, and colour in the pot. */
const FOODS: Record<string, { pt: string; hex: string; bad?: boolean; chops?: number }> = {
  Kibble: { pt: 'Ração', hex: '#C98B5B' },
  Chicken: { pt: 'Frango', hex: '#FFE7C2', chops: 4 },
  Carrot: { pt: 'Cenoura', hex: '#FF9A3D', chops: 4 },
  Rice: { pt: 'Arroz', hex: '#FFFFFF' },
  Pumpkin: { pt: 'Abóbora', hex: '#FFB347', chops: 5 },
  Salmon: { pt: 'Salmão', hex: '#FF9A8A', chops: 3 },
  Peas: { pt: 'Ervilha', hex: '#9ED67E' },
  Egg: { pt: 'Ovo', hex: '#FFE29A', chops: 1 },
  Chocolate: { pt: 'Chocolate', hex: '#6B3E26', bad: true },
  Grapes: { pt: 'Uvas', hex: '#8E5CC2', bad: true },
  Onion: { pt: 'Cebola', hex: '#F3E3C3', bad: true }
}
/** Portuguese names for the cooking buttons (the panel shows them in the chosen language). */
export const FOOD_PT: Record<string, string> = Object.fromEntries(Object.entries(FOODS).map(([k, v]) => [k, v.pt]))
/** Taps to stir the dinner. */
const STIRS = 5
/** Stirs this dinner needs (three in the tutorial). */
const stirsNeeded = () => (inTutorial() ? 3 : STIRS)

function foodName(id: string) {
  return tl(id, FOODS[id]?.pt ?? id)
}
function listNames(ids: string[]) {
  const names = ids.map(foodName)
  return names.slice(0, -1).join(', ') + tl(' and ', ' e ') + names[names.length - 1]
}

/** Every pup has its own favourite: kibble and two more, picked from its name. */
function recipeFor(name: string) {
  const extras = Object.keys(FOODS).filter((k) => k !== 'Kibble' && !FOODS[k].bad)
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const a = extras[h % extras.length]
  const rest = extras.filter((k) => k !== a)
  return ['Kibble', a, rest[(h >>> 4) % rest.length]]
}

function startDinner() {
  dogState = 'dinner'
  cookPhase = 'go'
  atBowl = false
  // (the tutorial's first dinner is just kibble)
  recipe = inTutorial() ? ['Kibble'] : recipeFor(hud.name)
  cookGot = []
  cookStirs = 0
  cookItem = ''
  stirTurn = 0
  // the buttons: the recipe, one food it doesn't fancy today, and one that's never for dogs
  const goods = Object.keys(FOODS).filter((k) => !FOODS[k].bad && !recipe.includes(k))
  const bads = Object.keys(FOODS).filter((k) => FOODS[k].bad)
  cookOffer = inTutorial() ? ['Kibble'] : [...recipe, goods[Math.floor(Math.random() * goods.length)], bads[Math.floor(Math.random() * bads.length)]]
  for (let i = cookOffer.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[cookOffer[i], cookOffer[j]] = [cookOffer[j], cookOffer[i]]
  }
  resetKitchen()
  setFoodBowl(false)
  say(tl('Dinner?!', 'Comida?!'), 1.3)
  hud.message = tl(`${hud.name} is hungry! Let's cook dinner in the Main Room kitchen.`, `${hud.name} está com fome! Vamos cozinhar na cozinha da Sala Principal.`)
  if (vetSpace() === ROOM_MAIN) vetTarget = { x: CARER_AT_HOB.x, z: CARER_AT_HOB.z }
}

function cookPanel(hint: string) {
  hud.mini = {
    title: tl(`${hud.name}'s dinner`, `Jantar de ${hud.name}`),
    // the recipe has its own line, so it isn't repeated; each food leaves the list (and the buttons)
    // once it's in the pot, so what's left is what's still to add
    hint: hint === recipeHint() ? '' : hint,
    done: cookGot.length + cookStirs,
    total: recipe.length + stirsNeeded(),
    buttons: cookPhase === 'cook' ? cookOffer.filter((r) => !cookGot.includes(r)) : undefined,
    recipe: cookPhase === 'serve' || recipe.every((r) => cookGot.includes(r)) ? undefined : recipe.filter((r) => !cookGot.includes(r)).map((r) => ({ name: foodName(r), done: false }))
  }
}

function recipeHint() {
  return tl(`Favourite: ${listNames(recipe)}`, `Favorito: ${listNames(recipe)}`)
}

/** A cooking button: an ingredient into the pot, or a stir. */
function cookButton(label: string) {
  if (vetSpace() !== ROOM_MAIN) return
  // pop back behind the hob if you've wandered off
  if (Math.hypot(vetPos.x - CARER_AT_HOB.x, vetPos.z - CARER_AT_HOB.z) > 0.3) vetTarget = { x: CARER_AT_HOB.x, z: CARER_AT_HOB.z }
  if (cookPhase === 'cook') {
    const f = FOODS[label]
    if (!f) return
    if (f.bad) {
      say(tl('Not that!', 'Isso não!'), 1.1)
      cookPanel(tl(`No ${foodName(label).toLowerCase()}! It's bad for dogs.`, `${foodName(label)} não! Faz mal para cachorros.`))
      return
    }
    if (cookGot.includes(label)) {
      cookPanel(tl(`The ${foodName(label).toLowerCase()} is already in. ${recipeHint()}`, `${foodName(label)} já está na panela. ${recipeHint()}`))
      return
    }
    if (!recipe.includes(label)) {
      say(tl('Hmm...', 'Hmm...'), 0.9)
      cookPanel(tl(`${hud.name} doesn't fancy ${foodName(label).toLowerCase()} today. ${recipeHint()}`, `${hud.name} não quer ${foodName(label).toLowerCase()} hoje. ${recipeHint()}`))
      return
    }
    // onto the chopping board: chop it (if it needs it), then carry it to the pot
    cookItem = label
    say(tl('Yes!', 'Isso!'), 0.8)
    boardItem(label, f.chops ?? 0)
    if (f.chops) {
      cookPhase = 'chop'
      cookPanel(tl(`Tap the board to chop the ${foodName(label).toLowerCase()}`, `Toque na tábua para picar: ${foodName(label).toLowerCase()}`))
    } else {
      cookPhase = 'carry'
      cookPanel(carryHint())
    }
  }
}

function carryHint() {
  return isMobile()
    ? tl(`Tap the ${foodName(cookItem).toLowerCase()} to tip it into the pot`, `Toque em ${foodName(cookItem).toLowerCase()} para jogar na panela`)
    : tl(`Drag the ${foodName(cookItem).toLowerCase()} into the pot (or just click it)`, `Arraste ${foodName(cookItem).toLowerCase()} para a panela (ou só clique)`)
}

/** A chop of the knife on the board. */
function cookChop() {
  if (cookPhase !== 'chop') return
  sfx('chop', 0, 0.9 + Math.random() * 0.2)
  if (chopItem()) {
    cookPhase = 'carry'
    cookPanel(carryHint())
    say(tl('Chop chop!', 'Pica pica!'), 0.8)
  }
}

/** The prepared food goes in the pot (dropped from where your hand let go). */
function cookIntoPot(from?: P3) {
  if (cookPhase !== 'carry') return
  const f = FOODS[cookItem]
  dropIngredient(cookItem, from)
  sfx('plop')
  boardItem(null)
  cookGot.push(cookItem)
  cookItem = ''
  say(tl('Plop!', 'Ploft!'), 0.8)
  if (cookGot.length < recipe.length) {
    cookPhase = 'cook'
    cookPanel(recipeHint())
  } else {
    cookPhase = 'stir'
    stirTurn = 0
    cookPanel(tl('All in! Tap to stir', 'Tudo na panela! Toque para mexer'))
  }
}

/** Another full turn of the spoon. */
function cookStirTurn() {
  cookStirs++
  stirPot()
  sfx('stir')
  if (cookStirs < stirsNeeded()) {
    cookPanel(cookStirs === stirsNeeded() - 1 ? tl('Smells amazing! One more stir', 'Que cheiro bom! Mais uma mexida') : tl('Keep tapping to stir!', 'Continue tocando para mexer!'))
  } else {
    // done: off to the food bowl to serve it up
    stirSpoon(null)
    cookPhase = 'serve'
    serveTimer = 4
    atBowl = false // (it was at the kitchen; now off to the bowl)
    cookPanel(tl('Dinner is ready! Serving it up...', 'O jantar está pronto! Servindo...'))
    sfx('chime')
    say(tl('Yay!!', 'Eba!!'), 1.2)
    vetTarget = { x: CARER_AT_BOWL.x, z: CARER_AT_BOWL.z }
  }
}

let kitHeld = false
let carrying = false
/** When and where you picked the food up (a quick tap tips it straight into the pot). */
let carryAt = 0
let carryFrom = { x: 0, z: 0 }
let lastStirA: number | null = null

/**
 * The hands-on kitchen, every frame: tap the board to chop, drag the food into the pot, and tap to
 * stir (each tap whirls the spoon round once).
 */
function kitchenHands(dt: number) {
  if (vetSpace() !== ROOM_MAIN || !(cookPhase === 'chop' || cookPhase === 'carry' || cookPhase === 'stir')) {
    kitHeld = false
    carrying = false
    lastStirA = null
    return
  }
  const ray = pointerRay()
  const held = devPtr ? devPtr.held : inputSystem.isPressed(InputAction.IA_POINTER) && !uiPressed
  const press = held && !kitHeld
  const release = !held && kitHeld
  kitHeld = held
  // stir: every tap is a stir (the spoon whirls round the pot)
  if (cookPhase === 'stir') {
    stirSpoon(null)
    if (press) cookStirTurn()
    return
  }
  if (!ray || ray.dir.y > -0.02) return
  // where the pointer meets the worktop
  const k = (WORKTOP_Y - ray.cam.y) / ray.dir.y
  const p = { x: ray.cam.x + ray.dir.x * k, y: WORKTOP_Y, z: ray.cam.z + ray.dir.z * k }

  if (cookPhase === 'chop') {
    if (press && overBoard(p)) cookChop()
    return
  }
  if (cookPhase === 'carry') {
    // drag it into the pot, or just tap it and in it goes
    if (press && overBoard(p)) {
      carrying = true
      carryAt = time
      carryFrom = { x: p.x, z: p.z }
    }
    if (carrying && held) carryItem({ x: p.x, y: WORKTOP_Y + 0.07, z: p.z })
    if (carrying && release) {
      carrying = false
      const tapped = time - carryAt < 0.45 && Math.hypot(p.x - carryFrom.x, p.z - carryFrom.z) < 0.08
      if (overPot(p) || tapped) cookIntoPot({ x: p.x, y: WORKTOP_Y + 0.07, z: p.z })
      else carryItem(null) // dragged off somewhere else: back on the board
    }
    return
  }
}

/** Where a pup stands to eat or drink from a bowl (nose over it, facing the wall). */
function bowlSpot(bowl: { x: number; z: number }) {
  return { x: bowl.x, z: bowl.z - bowlDistance(dog.pup) }
}

/** Trots to a spot; true once there. */
function trotToSpot(to: { x: number; z: number }, dt: number) {
  const moved = stepTowards(dogPos, to, DOG_TROT_SPEED * dt, DOG_R, true)
  dogSpeed = DOG_TROT_SPEED
  if (moved > 0) {
    dogMoving = true
    dogYaw = turnTowards(dogYaw, yawTo(to.x - dogPos.x, to.z - dogPos.z), dt * 8)
  }
  return arrivedOrStuck(to, moved, dt)
}

/** There (within 3 cm), or properly stuck for a second (a single blocked step isn't giving up). */
function arrivedOrStuck(to: { x: number; z: number }, moved: number, dt: number) {
  stuckFor = moved === 0 ? stuckFor + dt : 0
  if ((to.x - dogPos.x) ** 2 + (to.z - dogPos.z) ** 2 < 0.0009 || stuckFor > 1) {
    stuckFor = 0
    return true
  }
  return false
}

function dinnerStep(dt: number) {
  if (dogRoom !== ROOM_MAIN) {
    dogGoThroughDoor(ROOM_MAIN, dt)
    return
  }
  kitchenHands(dt)
  if (cookPhase === 'serve') {
    // trot to the bowl; dinner goes in once you get there (or after a moment)
    if (!atBowl) atBowl = trotToSpot(bowlSpot(FOOD_BOWL), dt)
    serveTimer -= dt
    const carerThere = Math.hypot(vetPos.x - CARER_AT_BOWL.x, vetPos.z - CARER_AT_BOWL.z) < 0.25
    if (atBowl) dogYaw = turnTowards(dogYaw, 0, dt * 8)
    if (atBowl && (carerThere || serveTimer <= 0)) {
      setFoodBowl(true)
      resetKitchen()
      hud.mini = null
      dogState = 'eat'
      dogTimer = 3.5
      say(tl('Nom nom!', 'Nham nham!'), 1.5)
      shareDinner()
    }
    return
  }
  // beg by the kitchen while you cook, watching the pot
  if (!atBowl) atBowl = trotToSpot(BEG_SPOT, dt)
  if (atBowl) {
    dogYaw = turnTowards(dogYaw, yawTo(vetPos.x - dogPos.x, vetPos.z - dogPos.z), dt * 5)
    if (cookPhase === 'go') {
      cookPhase = 'cook'
      atBowl = true
      cookPanel(recipeHint())
      if (vetSpace() === ROOM_MAIN) vetTarget = { x: CARER_AT_HOB.x, z: CARER_AT_HOB.z }
    }
  }
  if (cookPhase !== 'go' && vetSpace() !== ROOM_MAIN && !washWaiting) {
    washWaiting = true
    hud.message = tl(`${hud.name} is waiting in the kitchen. Pop over to the Main Room!`, `${hud.name} está esperando na cozinha. Dá um pulinho na Sala Principal!`)
  } else if (vetSpace() === ROOM_MAIN) {
    // just got here: round to the hob
    if (washWaiting && cookPhase !== 'go') vetTarget = { x: CARER_AT_HOB.x, z: CARER_AT_HOB.z }
    washWaiting = false
  }
}

/** Off to the water bowl, then a good long drink. */
function drinkStep(dt: number) {
  if (dogRoom !== ROOM_MAIN) {
    dogGoThroughDoor(ROOM_MAIN, dt)
    return
  }
  if (!atBowl) {
    atBowl = trotToSpot(bowlSpot(spareBowl ? SPARE_WATER_BOWL : WATER_BOWL), dt)
    if (atBowl) say(tl('Slurp!', 'Slurp!'), 1.4)
    return
  }
  dogYaw = turnTowards(dogYaw, 0, dt * 8)
  dogTimer -= dt
  if (dogTimer <= 0) finishAction('Drink', tl('Ahh!', 'Ahh!'))
}

/** Dev/tests: does the current hands-on cooking step (a chop, carrying the food in, a stir). */
export function devCookStep() {
  const sl = slots.find((x) => stateOf(x) === 'dinner')
  if (!sl) return
  withPup(sl, () => {
    if (cookPhase === 'chop') cookChop()
    else if (cookPhase === 'carry') cookIntoPot()
    else if (cookPhase === 'stir') cookStirTurn()
  })
}

/** Dev/tests: the kitchen's board and pot (room frame) for pointing at. */
export function devKitchenSpots() {
  return { board: { ...BOARD, y: WORKTOP_Y }, pot: { ...POT, y: WORKTOP_Y }, cam: getCameraPosition() }
}

/** Dev/tests: give the focused pup exactly these needs (trait ids such as 'greedy'). */
export function devNeeds(ids: string[]) {
  openNeeds = TRAITS.filter((t) => ids.includes(t.id))
}

/** Dev/tests: the pup that's having dinner, and its recipe. */
export function devDinner() {
  const sl = slots.find((x) => stateOf(x) === 'dinner' || stateOf(x) === 'eat')
  return sl ? withPup(sl, () => ({ state: dogState, phase: cookPhase, recipe: recipe.slice(), offer: cookOffer.slice(), got: cookGot.slice(), stirs: cookStirs, x: dogPos.x, z: dogPos.z })) : null
}

// ---------------------------------------------------------------- hands-on Sit lesson
// The treat is in your hand and follows the pointer. Hold it to the pup's nose so it's interested,
// then lift it slowly up and back over its head: the nose follows it up, the bottom goes down, and
// it sits. Then tap to give the treat. Lift it too high and the pup jumps for it instead.

let treatEnt: Entity | null = null
let treatAt: P3 | null = null
let lureSeen = -1 // when the Sit lesson last had the treat out (time), so stale treats don't block taps
let treatGone = 0 // seconds the treat is away (just eaten), before the next one is in your hand
let lureHeld = false
let lureInterest = 0 // 0..1: how keen the pup is on the treat
let lureSit = 0 // seconds the treat has been held just over its head

/** The pup's nose and the top of its head (room frame). */
function pupFace() {
  const H = dogTop()
  const a = (dogYaw * Math.PI) / 180
  const f = { x: Math.sin(a), z: Math.cos(a) }
  const nose = { x: dogPos.x + f.x * H * 0.55, y: dogY + H * 0.72, z: dogPos.z + f.z * H * 0.55 }
  const head = { x: dogPos.x + f.x * H * 0.2, y: dogY + H * 1.02, z: dogPos.z + f.z * H * 0.2 }
  return { nose, head, H }
}

function showTreat(p: P3 | null) {
  if (!treatEnt) {
    treatEnt = model(ROOMS[ROOM_SCHOOL].root, 'treat.glb', [0, 0, 0])
    setScale(treatEnt, 0, 0, 0)
  }
  if (!p) {
    setScale(treatEnt, 0, 0, 0)
    return
  }
  setPos(treatEnt, p.x, p.y, p.z)
  setRot(treatEnt, 0, vetYaw + 90, 12)
  setScale(treatEnt, 1, 1, 1)
}

function lureHands(dt: number) {
  const here = dogState === 'learn' && lessonPhase === 'sit' && dogRoom === ROOM_SCHOOL && vetSpace() === ROOM_SCHOOL && !vetTarget
  if (!here) {
    showTreat(null)
    treatAt = null
    lureHeld = false
    return
  }
  const held = devPtr ? devPtr.held : inputSystem.isPressed(InputAction.IA_POINTER) && !uiPressed
  const press = held && !lureHeld
  lureHeld = held
  const { nose, head, H } = pupFace()
  if (treatGone > 0) {
    treatGone -= dt
    showTreat(null)
    return
  }
  // Where the pointer meets an upright sheet through the pup's nose, facing the camera.
  const ray = pointerRay()
  if (ray) {
    let nx = ray.cam.x - nose.x
    let nz = ray.cam.z - nose.z
    const nl = Math.hypot(nx, nz) || 1
    nx /= nl
    nz /= nl
    const den = ray.dir.x * nx + ray.dir.z * nz
    if (den < -0.05) {
      const t = ((nose.x - ray.cam.x) * nx + (nose.z - ray.cam.z) * nz) / den
      let p = { x: ray.cam.x + ray.dir.x * t, y: ray.cam.y + ray.dir.y * t, z: ray.cam.z + ray.dir.z * t }
      // keep it within arm's reach of the pup
      const side = { x: -nz, z: nx }
      const along = Math.max(-0.35, Math.min(0.35, (p.x - nose.x) * side.x + (p.z - nose.z) * side.z))
      p = { x: nose.x + side.x * along, y: Math.max(FLOOR_Y + 0.04, Math.min(nose.y + H * 0.3 + 0.5, p.y)), z: nose.z + side.z * along }
      // a touch towards you, so it's in front of the nose rather than inside it
      p.x += nx * 0.03
      p.z += nz * 0.03
      treatAt = treatAt ? { x: treatAt.x + (p.x - treatAt.x) * Math.min(1, dt * 18), y: treatAt.y + (p.y - treatAt.y) * Math.min(1, dt * 18), z: treatAt.z + (p.z - treatAt.z) * Math.min(1, dt * 18) } : p
    }
  }
  if (!treatAt) return
  showTreat(treatAt)
  lureSeen = time

  const easy = lessonDone * 0.02 // it gets the idea: a little more forgiving each time
  const dNose = Math.hypot(treatAt.x - nose.x, treatAt.y - nose.y, treatAt.z - nose.z)
  const overHead = Math.hypot(treatAt.x - head.x, treatAt.z - head.z) < H * 0.5 + 0.06 + easy
  const lift = treatAt.y - nose.y

  if (sitStep === 'wait') {
    // sniffing the treat makes it keen; wave it about far away and it loses interest
    if (dNose < 0.07 + H * 0.25 + easy) {
      if (lureInterest < 0.5 && lureInterest + dt * 2.5 >= 0.5) say(tl('*sniff sniff*', '*fareja*'), 0.8)
      lureInterest = Math.min(1, lureInterest + dt * 2.5)
    } else if (!(overHead && lift > 0)) lureInterest = Math.max(0, lureInterest - dt * 0.6)
    if (lureInterest > 0.4 && overHead && lift > 0.03 && lift < H * 0.3 + 0.2 + easy) {
      lureSit += dt
      if (lureSit > 0.45) {
        sitStep = 'sitting'
        sitTimer = 2.6
        lureSit = 0
        say(tl('*sits*', '*senta*'), 1.2)
        sfx('sparkle')
        setMini('Sit', tl('Good! Tap to give the treat', 'Isso! Toque para dar o petisco'))
      }
    } else lureSit = Math.max(0, lureSit - dt * 2)
    if (lureInterest > 0.4 && lift > H * 0.3 + 0.34 + easy) {
      // too high: up it jumps for it
      sitStep = 'distracted'
      sitTimer = 1.1
      lureInterest = 0
      lureSit = 0
      say(tl('Boing! Boing!', 'Pula! Pula!'), 1.1)
      sfx('boing')
      setMini('Sit', tl(`Too high, ${hud.name} jumped for it! Keep it just over their head`, `Alto demais, ${hud.name} pulou! Deixe logo acima da cabeça`))
    }
    return
  }
  if (sitStep === 'sitting') {
    if (press) {
      // into the mouth it goes
      lessonDone++
      sitStep = 'stand'
      sitTimer = 0.9
      treatGone = 1.1
      lureInterest = 0.3
      sfx('crunch')
      spawnHeart(dogPos.x, dogY + dogTop() + 0.09, dogPos.z)
      say(tl('Yum! Good me!', 'Nham! Muito bem!'), 1.1)
      setMini('Sit', lessonDone < lessonGoal() ? tl('Good! Again: nose, then up over the head', 'Isso! De novo: focinho, depois por cima da cabeça') : tl('Sit learned!', 'Aprendeu a sentar!'))
    } else if (lift > H * 0.3 + 0.36 + easy) {
      sitStep = 'distracted'
      sitTimer = 1.1
      lureInterest = 0
      say(tl('Boing!', 'Pula!'), 1.0)
      sfx('boing')
      setMini('Sit', tl('Too high! Keep it just over their head', 'Alto demais! Deixe logo acima da cabeça'))
    }
  }
}

/** Dev/tests: the pup's nose and head (room frame) and the treat, for steering the pointer. */
export function devLure() {
  const sl = slots.find((x) => stateOf(x) === 'learn')
  if (!sl) return null
  return withPup(sl, () => ({ ...pupFace(), treat: treatAt, step: sitStep, interest: lureInterest, done: lessonDone, cam: getCameraPosition() }))
}

export function miniButton(label: string): void {
  const cook = slots.find((sl) => stateOf(sl) === 'dinner')
  if (cook && (FOODS[label] || label === 'Stir!')) return withPup(cook, () => cookButton(label))
  const learner = slots.find((sl) => stateOf(sl) === 'learn')
  if (learner && learner !== cur) return withPup(learner, () => miniButton(label))
  if (dogState !== 'learn' || dogRoom !== vetSpace()) return
  if (lessonPhase === 'sit') {
    if (label === 'Sit!' && sitStep === 'wait') {
      sitStep = 'think'
      sitTimer = 0.5 + Math.random() * 0.6
      say('...?', 0.6)
    } else if (label === 'Treat') {
      if (sitStep === 'sitting') {
        lessonDone++
        sitStep = 'stand'
        sitTimer = 0.9
        spawnHeart(dogPos.x, dogY + dogTop() + 0.09, dogPos.z)
        say(tl('Yum! Good me!', 'Nham! Muito bem!'), 1.1)
        setMini('Sit', lessonDone < lessonGoal() ? tl('Good! Again: Sit!, then a treat', 'Isso! De novo: Senta! e um petisco') : tl('Sit learned!', 'Aprendeu a sentar!'))
      } else if (sitStep !== 'think') {
        say(tl('Treat? Treat!', 'Petisco? Petisco!'), 1.0)
        setMini('Sit', tl(`Only treat while ${hud.name} is sitting`, `Só dê o petisco quando ${hud.name} estiver sentado`))
      }
    }
  } else if (lessonPhase === 'follow' && label === 'Come!' && followStuck) {
    followStuck = false
    say(tl('Coming!', 'Tô indo!'), 1.0)
    setMini('Follow', tl('Tap the glowing paw marks to walk to them', 'Toque nas patinhas brilhantes para andar até elas'))
  }
}

/** Puts a carried pup down in front of you; it stays there until trained. */
function putDown() {
  const a = (vetYaw * Math.PI) / 180
  const x = vetPos.x + Math.sin(a) * 0.3
  const z = vetPos.z + Math.cos(a) * 0.3
  if (isFree(x, z, DOG_R)) {
    dogPos.x = x
    dogPos.z = z
  }
  dogState = 'idle'
  dogTimer = 2
  say(tl('Down I go!', 'Pro chão!'), 1.1)
  hud.message = tl(`${hud.name} still needs training. Tap ${hud.name}'s face over the Puppy School mat when you're ready.`, `${hud.name} ainda precisa de treino. Toque no rostinho de ${hud.name} no tapete da Escolinha quando quiser.`)
}

/** Dev/tests: tap the pup while carrying it. */
export function devPutDown() {
  if (dogState === 'carried') putDown()
}

/** Dev/tests (the UI previewer): open the focused pup's menu. */
export function openMenuForTest() {
  openMenu()
}

/** Dev/tests: walk the carer to a spot in the room. */
export function devVetTo(x: number, z: number) {
  vetTarget = { x, z }
}

/** In the tub: mud on the pup, ready to lather. */
function startScrub() {
  washPhase = 'scrub'
  // (just two muddy patches in the tutorial)
  washSpots = inTutorial() ? Math.min(2, spots.length) : spots.length
  spots.forEach((p, i) => {
    const muddy = i < washSpots
    p.state = muddy ? 'mud' : 'clean'
    p.pop = 0
    p.dirt = muddy ? 1 : 0
    p.suds = 0
    p.wet = 0
  })
  washWaiting = false
  say(tl('Splish splash!', 'Tchibum!'), 1.4)
  hud.mini = { title: tl('Bath time!', 'Hora do banho!'), hint: isMobile() ? tl('Hold your finger on each muddy patch', 'Segure o dedo em cada mancha de lama') : tl('Hold and rub the mud with the sponge', 'Segure e esfregue a lama com a esponja'), done: 0, total: washSpots }
  if (vetSpace() === ROOM_BATH) vetTarget = { x: CARER_AT_TUB.x, z: CARER_AT_TUB.z }
}

/** On the grooming table: the hood comes down. */
function startDrying() {
  washPhase = 'dry'
  fluff = 0
  washWaiting = false
  dogY = DRY.top
  spots.forEach((p, i) => (p.wet = i < washSpots ? 1 : 0))
  say(tl('Brrr!', 'Brrr!'), 1.2)
  hud.mini = { title: tl('Fluff time!', 'Hora de secar!'), hint: tl('Hold the dryer over the wet patches', 'Segure o secador sobre as partes molhadas'), done: 0, total: washSpots }
  if (vetSpace() === ROOM_BATH) vetTarget = { x: CARER_AT_DRYER.x, z: CARER_AT_DRYER.z }
}

/** If you've wandered off, the pup waits for you (and says so once). */
function waitForCarer(where: string) {
  if (vetSpace() === ROOM_BATH) {
    // just got here: over to the tub (or the drying station)
    if (washWaiting) vetTarget = washPhase === 'dry' ? { x: CARER_AT_DRYER.x, z: CARER_AT_DRYER.z } : { x: CARER_AT_TUB.x, z: CARER_AT_TUB.z }
    washWaiting = false
    return
  }
  if (!washWaiting) {
    washWaiting = true
    hud.message = tl(`${hud.name} is waiting at the ${where}. Pop over to the bathroom!`, `${hud.name} está esperando no banheiro. Dá um pulinho lá!`)
  }
}

/** Where spot i sits on the pup, in the pup's own frame (metres). */
function spotLocal(i: number) {
  const t = dogTop()
  const n = bowlDistance(dog.pup) - 0.03
  const a = SPOT_AT[i]
  return { x: a.s * t, y: a.y * t, z: a.f * n }
}

/** Shows mud, suds or nothing on each spot, with a little pop when one changes. */
function updateSpots(dt: number) {
  const live = dogState === 'wash' && (washPhase === 'scrub' || washPhase === 'rinse')
  spots.forEach((p, i) => {
    p.pop = Math.max(0, p.pop - dt * 4)
    const l = spotLocal(i)
    const k = dogTop() / 0.3 // blobs sized to the pup
    const wob = 1 + Math.sin(time * 9 + i) * 0.05
    const popS = 1 + p.pop * 0.6
    setPos(p.mud, l.x, l.y, l.z)
    setPos(p.foam, l.x, l.y + 0.005, l.z)
    // the mud wears away as you scrub, and the suds build up in its place; rinsing washes them off
    const m = live && p.dirt > 0 ? k * (0.35 + 0.65 * p.dirt) : 0
    const f = live && p.suds > 0 ? k * wob * popS * (0.3 + 0.7 * p.suds) : p.pop > 0 && p.state === 'clean' ? k * p.pop * 1.5 : 0
    setScale(p.mud, m, m, m)
    setScale(p.foam, f, f, f)
    // wet patches glisten (and drip) until they're dried
    const drying = dogState === 'wash' && (washPhase === 'out' || washPhase === 'todry' || washPhase === 'up' || washPhase === 'dry')
    // a wet patch drips: drops roll off it and fall to the pup's feet, faster the wetter it is
    const w = drying && p.wet > 0 ? k * (0.5 + 0.5 * p.wet) : 0
    const fall = (time * (0.9 + p.wet * 0.9) + i * 0.37) % 1
    setPos(p.drip, l.x, l.y * (1 - fall), l.z)
    setScale(p.drip, w * 0.014, w * 0.022, w * 0.014)
  })
}

/** The spot under the pointer ray (room frame), or -1. */
function spotUnderRay(cam: P & { y: number }, dir: { x: number; y: number; z: number }, want: Spot['state']) {
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1
  const a = (dogYaw * Math.PI) / 180
  let best = -1
  let bestAlong = Infinity
  const R = Math.max(0.055, dogTop() * 0.2)
  spots.forEach((p, i) => {
    if (p.state !== want) return
    const l = spotLocal(i)
    const px = dogPos.x + l.x * Math.cos(a) + l.z * Math.sin(a) - cam.x
    const py = dogY + l.y - cam.y
    const pz = dogPos.z - l.x * Math.sin(a) + l.z * Math.cos(a) - cam.z
    const along = (px * dir.x + py * dir.y + pz * dir.z) / len
    if (along <= 0) return
    const d2 = px * px + py * py + pz * pz - along * along
    if (d2 < R * R && along < bestAlong) {
      best = i
      bestAlong = along
    }
  })
  return best
}

/** Where the pointer ray meets the pup's body (an ellipsoid round it), in the pup's frame and the room's. */
function pupUnderRay(cam: P & { y: number }, dir: { x: number; y: number; z: number }) {
  const a = (dogYaw * Math.PI) / 180
  const c = Math.cos(a)
  const sn = Math.sin(a)
  const t = dogTop()
  const n = bowlDistance(dog.pup)
  const C = { x: 0, y: 0.55 * t, z: 0.1 * n }
  const R = { x: Math.max(0.06, 0.34 * t), y: 0.48 * t, z: Math.max(0.1, 0.85 * n) }
  // the ray in the pup's frame, then squashed so the body is a unit sphere
  const ox = cam.x - dogPos.x
  const oz = cam.z - dogPos.z
  const O = { x: ox * c - oz * sn, y: cam.y - dogY, z: ox * sn + oz * c }
  const D = { x: dir.x * c - dir.z * sn, y: dir.y, z: dir.x * sn + dir.z * c }
  const o = { x: (O.x - C.x) / R.x, y: (O.y - C.y) / R.y, z: (O.z - C.z) / R.z }
  const d = { x: D.x / R.x, y: D.y / R.y, z: D.z / R.z }
  const A = d.x * d.x + d.y * d.y + d.z * d.z
  const Bq = 2 * (o.x * d.x + o.y * d.y + o.z * d.z)
  const Cq = o.x * o.x + o.y * o.y + o.z * o.z - 1
  const disc = Bq * Bq - 4 * A * Cq
  let q = { x: 0, y: 1, z: 0 }
  let hit = false
  if (disc >= 0) {
    const k = (-Bq - Math.sqrt(disc)) / (2 * A)
    if (k > 0) {
      q = { x: o.x + d.x * k, y: o.y + d.y * k, z: o.z + d.z * k }
      hit = true
    }
  }
  if (!hit) {
    // missed: the edge of the body nearest the ray, so the tool hugs the pup's outline
    const k = Math.max(0, -(o.x * d.x + o.y * d.y + o.z * d.z) / A)
    const m = { x: o.x + d.x * k, y: o.y + d.y * k, z: o.z + d.z * k }
    const L = Math.hypot(m.x, m.y, m.z) || 1
    q = { x: m.x / L, y: m.y / L, z: m.z / L }
  }
  const l = { x: C.x + q.x * R.x, y: C.y + q.y * R.y, z: C.z + q.z * R.z }
  const nl = { x: q.x / R.x, y: q.y / R.y, z: q.z / R.z }
  const nL = Math.hypot(nl.x, nl.y, nl.z) || 1
  const toRoom = (v: { x: number; z: number }) => ({ x: v.x * c + v.z * sn, z: -v.x * sn + v.z * c })
  const wl = toRoom(l)
  const wn = toRoom(nl)
  return {
    hit,
    local: l,
    world: { x: dogPos.x + wl.x, y: dogY + l.y, z: dogPos.z + wl.z },
    normal: { x: wn.x / nL, y: nl.y / nL, z: wn.z / nL }
  }
}

/** Dev/tests: a pretend pointer (room-frame ray direction, held or not), or null for the real one. */
let devPtr: { dir: P3; held: boolean } | null = null
export function devPointer(p: { dir: P3; held: boolean } | null) {
  devPtr = p
}
/** Dev/tests: where patch i is (room frame), how muddy/soapy/wet it is, and the camera. */
export function devPatches() {
  const washing = slots.find((sl) => stateOf(sl) === 'wash')
  if (!washing) return null
  return withPup(washing, () => {
    const a = (dogYaw * Math.PI) / 180
    const cam = getCameraPosition()
    return {
      phase: washPhase,
      cam: { x: cam.x, y: cam.y, z: cam.z },
      patches: spots.map((p, i) => {
        const l = spotLocal(i)
        return { x: dogPos.x + l.x * Math.cos(a) + l.z * Math.sin(a), y: dogY + l.y, z: dogPos.z - l.x * Math.sin(a) + l.z * Math.cos(a), dirt: p.dirt, suds: p.suds, wet: p.wet }
      })
    }
  })
}

/**
 * Which way the pup turns while you work: to show you a patch that still needs doing (the one it
 * can turn to soonest), the way a dog shuffles round in the bath. Facing you when all's done.
 */
function showPatchYaw() {
  const toVet = yawTo(vetPos.x - dogPos.x, vetPos.z - dogPos.z)
  const todo = (p: Spot) => (washPhase === 'scrub' ? p.dirt > 0 : washPhase === 'rinse' ? p.suds > 0 : washPhase === 'dry' ? p.wet > 0 : false)
  let best = toVet
  let bestTurn = Infinity
  spots.forEach((p, i) => {
    if (!todo(p)) return
    const a = SPOT_AT[i]
    // the patch's direction round the pup (0 = its nose); patches on top face up, so any way works
    const around = (Math.atan2(a.s, a.f) * 180) / Math.PI
    const want = toVet - around
    const turn = Math.abs(((want - dogYaw + 540) % 360) - 180)
    if (turn < bestTurn) {
      bestTurn = turn
      best = want
    }
  })
  return best
}

/** The pointer ray this frame (room frame), or null. */
function pointerRay() {
  if (devPtr) {
    const cam = getCameraPosition()
    return { cam: { x: cam.x, y: cam.y, z: cam.z }, dir: devPtr.dir }
  }
  if (!touch.dir || isTurning()) return null
  const cam = getCameraPosition()
  return { cam: { x: cam.x, y: cam.y, z: cam.z }, dir: touch.dir }
}

// ---------------------------------------------------------------- following a finger
// On a phone the explorer gives the pointer's 3D ray when a finger goes down, but (for now) not
// while it slides: only the slide itself, in screen pixels. So in first person (the hands-on mini
// games) the ray is worked out here: from where the finger went down, turned by how far it has
// slid, using the first-person camera's lens. How many pixels make how much turn, and which way is
// up, are learnt from the real rays at each new touch, so it matches the screen it's on. With a
// mouse the ray keeps updating and is used as it is.

const touch = {
  /** The ray this frame (room frame). */
  dir: null as { x: number; y: number; z: number } | null,
  /** Where the finger went down (or last had a real ray): its ray and screen point. */
  anchorDir: null as { x: number; y: number; z: number } | null,
  anchorAt: { x: 0, y: 0 },
  /** Where the finger is now, on the screen. */
  at: { x: 0, y: 0 },
  lastRaw: null as { x: number; y: number; z: number } | null,
  lastScreen: null as { x: number; y: number } | null,
  /** Lens turn per pixel across (kx) and down (ky): learnt, starting from a guess. */
  kx: 0,
  ky: 0,
  /** The first guess's size, to sanity-check what's learnt. */
  guess: 0
}

/** The first-person camera's axes (room frame). */
function fpAxes(v: { eye: { x: number; y: number; z: number }; look: { x: number; y: number; z: number } }) {
  const n = (a: { x: number; y: number; z: number }) => {
    const l = Math.hypot(a.x, a.y, a.z) || 1
    return { x: a.x / l, y: a.y / l, z: a.z / l }
  }
  const fwd = n({ x: v.look.x - v.eye.x, y: v.look.y - v.eye.y, z: v.look.z - v.eye.z })
  const right = n({ x: fwd.z, y: 0, z: -fwd.x })
  const up = { x: fwd.y * right.z - fwd.z * right.y, y: fwd.z * right.x - fwd.x * right.z, z: fwd.x * right.y - fwd.y * right.x }
  return { fwd, right, up }
}

/** Once a frame: the pointer's ray, following a sliding finger where the explorer doesn't. */
function trackPointer() {
  const info = PrimaryPointerInfo.getOrNull(engine.RootEntity)
  const raw = info?.worldRayDirection
  if (!raw) {
    touch.dir = null
    return
  }
  const dir = worldDirToRoomFrame(raw)
  const view = firstPersonView()
  const screen = info?.screenCoordinates ? { x: info.screenCoordinates.x, y: info.screenCoordinates.y } : null
  const rawMoved = !touch.lastRaw || Math.abs(raw.x - touch.lastRaw.x) + Math.abs(raw.y - touch.lastRaw.y) + Math.abs(raw.z - touch.lastRaw.z) > 1e-5
  const screenMoved = !!screen && (!touch.lastScreen || Math.abs(screen.x - touch.lastScreen.x) + Math.abs(screen.y - touch.lastScreen.y) > 0.01)
  touch.lastRaw = { x: raw.x, y: raw.y, z: raw.z }
  // where the finger is on the screen: its reported point if that moves, otherwise the slides added up
  if (screenMoved && screen) touch.at = screen
  else if (inputSystem.isPressed(InputAction.IA_POINTER) && info?.screenDelta) touch.at = { x: touch.at.x + info.screenDelta.x, y: touch.at.y + info.screenDelta.y }
  if (screen) touch.lastScreen = screen
  if (!view) {
    touch.dir = dir
    touch.anchorDir = null
    return
  }
  const ax = fpAxes(view)
  const tan = (d: { x: number; y: number; z: number }) => {
    const f = d.x * ax.fwd.x + d.y * ax.fwd.y + d.z * ax.fwd.z
    return f > 0.05 ? { u: (d.x * ax.right.x + d.y * ax.right.y + d.z * ax.right.z) / f, v: (d.x * ax.up.x + d.y * ax.up.y + d.z * ax.up.z) / f } : null
  }
  if (!touch.kx) {
    // a first guess: the lens's height spread over the screen's height, screen y counting down
    const c = UiCanvasInformation.getOrNull(engine.RootEntity)
    const k = (2 * Math.tan((view.fov * Math.PI) / 360)) / Math.max(200, c?.height ?? 1080)
    touch.kx = k
    touch.ky = -k
    touch.guess = k
  }
  if (rawMoved || !touch.anchorDir) {
    // a real ray: learn the pixels-to-turn from how far it moved against how far the finger did
    const a = touch.anchorDir ? tan(touch.anchorDir) : null
    const b = tan(dir)
    // (only when the screen point is reported, so both moves are measured the same way)
    if (a && b && screenMoved) {
      const dx = touch.at.x - touch.anchorAt.x
      const dy = touch.at.y - touch.anchorAt.y
      const learn = (k: number, dt: number, dp: number) => {
        if (Math.abs(dp) < 25 || Math.abs(dt) < 0.01) return k
        const seen = dt / dp
        if (Math.abs(seen) < touch.guess * 0.25 || Math.abs(seen) > touch.guess * 4) return k
        // the other way round from the guess (which way is up on this screen): take it as seen
        return Math.sign(seen) !== Math.sign(k) ? seen : k + (seen - k) * 0.5
      }
      touch.kx = learn(touch.kx, b.u - a.u, dx)
      touch.ky = learn(touch.ky, b.v - a.v, dy)
    }
    touch.anchorDir = dir
    touch.anchorAt = { ...touch.at }
    touch.dir = dir
    return
  }
  // no new ray: turn the finger-down ray by how far the finger has slid since
  const a = tan(touch.anchorDir)
  if (!a) {
    touch.dir = touch.anchorDir
    return
  }
  const u = a.u + (touch.at.x - touch.anchorAt.x) * touch.kx
  const v = a.v + (touch.at.y - touch.anchorAt.y) * touch.ky
  const d = { x: ax.fwd.x + ax.right.x * u + ax.up.x * v, y: ax.fwd.y + ax.right.y * u + ax.up.y * v, z: ax.fwd.z + ax.right.z * u + ax.up.z * v }
  const l = Math.hypot(d.x, d.y, d.z) || 1
  touch.dir = { x: d.x / l, y: d.y / l, z: d.z / l }
}

// How much work each move does: metres of rubbing to lift a patch of mud, seconds of spray to rinse
// one, seconds of warm air to dry one. A patch counts if the tool is within reach of it.
const RUB_METRES = 0.4
const RINSE_SECONDS = 0.8
const DRY_SECONDS = 1.1
let lastRub: P3 | null = null

/** The patches within reach of a point on the pup (its own frame). */
function patchesNear(l: P3, reach: number) {
  return spots.filter((p, i) => {
    const s = spotLocal(i)
    return Math.hypot(s.x - l.x, s.y - l.y, s.z - l.z) < reach
  })
}

/**
 * The hands-on bath, every frame: the tool follows your pointer over the pup, and while you hold
 * the button (or your finger) down it works on whatever patch it's over.
 */
function washHands(dt: number) {
  const phase = washPhase
  const working = phase === 'scrub' || phase === 'rinse' || phase === 'dry'
  if (!working || dogRoom !== vetSpace()) {
    lastRub = null
    return
  }
  const ray = pointerRay()
  if (!ray) return
  const on = pupUnderRay(ray.cam, ray.dir)
  const held = devPtr ? devPtr.held : inputSystem.isPressed(InputAction.IA_POINTER) && !uiPressed
  const reach = Math.max(0.07, dogTop() * 0.32)
  const k = dogTop() / 0.3

  if (phase === 'scrub') {
    // rub: only moving the sponge over the mud lifts it (holding still does nothing)
    let rubbed = 0
    if (held && on.hit) {
      if (lastRub) rubbed = Math.hypot(on.local.x - lastRub.x, on.local.y - lastRub.y, on.local.z - lastRub.z)
      if (rubbed > 0.06) rubbed = 0 // a jump, not a rub
      if (rubbed < 0.002) rubbed = 0 // the pup's own wriggle under a still sponge isn't rubbing
      // on a phone a finger held on the mud scrubs too (a drag can lose track of the finger)
      if (isMobile()) rubbed = Math.max(rubbed, dt * 0.28)
      lastRub = on.local
    } else lastRub = null
    holdTool('sponge', on.world, on.normal, dogYaw, Math.min(1, rubbed * 60))
    if (rubbed > 0) {
      sfx('scrub', 0.22)
      if (Math.random() < rubbed * 40) soapBubbles(on.world, 1)
      for (const p of patchesNear(on.local, reach)) {
        if (p.dirt <= 0) continue
        p.dirt = Math.max(0, p.dirt - rubbed / RUB_METRES)
        p.suds = 1 - p.dirt
        if (p.dirt === 0) {
          p.state = 'foam'
          p.pop = 1
          sfx('pop')
          soapBubbles(on.world, 3)
          const left = spots.filter((q) => q.dirt > 0).length
          if (hud.mini) hud.mini.done = washSpots - left
          say(left ? [tl('Bubbles!', 'Bolhas!'), tl('Hehe, tickles!', 'Hihi, cócegas!'), tl('Scrub scrub!', 'Esfrega!')][Math.floor(Math.random() * 3)] : tl('So soapy!', 'Que espuma!'), 0.9)
          if (!left) {
            washPhase = 'rinse'
            lastRub = null
            hud.mini = { title: tl('Rinse!', 'Enxágue!'), hint: tl('Hold to spray, and wash all the suds off', 'Segure para molhar e tire toda a espuma'), done: 0, total: washSpots }
          }
        }
      }
    }
    return
  }

  if (phase === 'rinse') {
    // the hand shower is held up and towards you, spraying down onto where you aim
    const tc = { x: ray.cam.x - on.world.x, z: ray.cam.z - on.world.z }
    const tcl = Math.hypot(tc.x, tc.z) || 1
    const from = { x: on.world.x + (tc.x / tcl) * (0.09 + 0.06 * k), y: on.world.y + 0.12 + 0.08 * k, z: on.world.z + (tc.z / tcl) * (0.09 + 0.06 * k) }
    holdTool('shower', on.world, from)
    handSpray(held, from, on.world)
    if (!held) return
    sfx('splash', 0.3)
    for (const p of patchesNear(on.local, reach * 1.3)) {
      if (p.suds <= 0) continue
      p.suds = Math.max(0, p.suds - dt / RINSE_SECONDS)
      if (p.suds === 0) {
        p.state = 'clean'
        p.pop = 1
        sfx('sparkle')
        spawnHeart(dogPos.x, dogY + dogTop() + 0.09, dogPos.z)
        const left = spots.filter((q) => q.suds > 0).length
        if (hud.mini) hud.mini.done = washSpots - left
        if (!left) {
          handSpray(false)
          holdTool(null)
          washPhase = 'out'
          clearPawPrints() // clean paws now: the muddy trail goes too
          hopT = 0
          spots.forEach((q) => (q.wet = 1))
          hud.mini = { title: tl('Squeaky clean!', 'Limpinho!'), hint: '', done: washSpots, total: washSpots }
          say(tl('Shake shake!', 'Chacoalha!'), 1.2)
        } else if (Math.random() < 0.5) say([tl('Splash!', 'Splash!'), tl('Wheee!', 'Uhuul!')][Math.floor(Math.random() * 2)], 0.7)
      }
    }
    return
  }

  // dry: the hairdryer, a little way off the pup, pointing at where you aim
  const toCam = { x: ray.cam.x - on.world.x, y: ray.cam.y - on.world.y, z: ray.cam.z - on.world.z }
  const tl2 = Math.hypot(toCam.x, toCam.y, toCam.z) || 1
  // held to one side of your view, so the pup stays in sight
  const off = 0.1 * k + 0.06
  const side = { x: toCam.z / tl2, z: -toCam.x / tl2 }
  const from = { x: on.world.x + (toCam.x / tl2) * off + side.x * 0.07, y: on.world.y + (toCam.y / tl2) * off + 0.02, z: on.world.z + (toCam.z / tl2) * off + side.z * 0.07 }
  holdTool('dryer', on.world, from)
  if (!held) return
  blowAir(from, on.world)
  sfx('whoosh', 0.4)
  for (const p of patchesNear(on.local, reach * 1.4)) {
    if (p.wet <= 0) continue
    p.wet = Math.max(0, p.wet - dt / DRY_SECONDS)
    if (p.wet === 0) {
      sfx('sparkle')
      const left = spots.filter((q) => q.wet > 0).length
      if (hud.mini) hud.mini.done = washSpots - left
      if (left && Math.random() < 0.6) say([tl('Whoosh!', 'Fuuu!'), tl('Warm!', 'Quentinho!'), tl('Fluffy!', 'Fofinho!')][Math.floor(Math.random() * 3)], 0.8)
    }
  }
  fluff = 1 - spots.reduce((a, p) => a + p.wet, 0) / Math.max(1, washSpots)
  if (spots.every((p) => p.wet <= 0)) {
    holdTool(null)
    washPhase = 'shakeoff'
    dogTimer = 1.4
    heartTimer = 0
    fluff = 1
    hud.mini = { title: tl('So fluffy!', 'Que fofura!'), hint: '', done: washSpots, total: washSpots }
    say(tl('So fluffy!', 'Que fofura!'), 1.4)
    sfx('chime')
  }
}

/** After a patch is finished by the dev helper: the same bookkeeping washHands does. */
function finishPatch() {
  if (washPhase === 'scrub') {
    const left = spots.filter((q) => q.dirt > 0).length
    spots.forEach((q) => q.dirt === 0 && q.state === 'mud' && ((q.state = 'foam'), (q.pop = 1)))
    if (hud.mini) hud.mini.done = washSpots - left
    if (!left) {
      washPhase = 'rinse'
      hud.mini = { title: tl('Rinse!', 'Enxágue!'), hint: tl('Hold to spray, and wash all the suds off', 'Segure para molhar e tire toda a espuma'), done: 0, total: washSpots }
    }
  } else if (washPhase === 'rinse') {
    const left = spots.filter((q) => q.suds > 0).length
    spots.forEach((q) => q.suds === 0 && q.state === 'foam' && ((q.state = 'clean'), (q.pop = 1)))
    if (hud.mini) hud.mini.done = washSpots - left
    if (!left) {
      handSpray(false)
      holdTool(null)
      washPhase = 'out'
      clearPawPrints() // clean paws now: the muddy trail goes too
      hopT = 0
      spots.forEach((q) => (q.wet = 1))
      hud.mini = { title: tl('Squeaky clean!', 'Limpinho!'), hint: '', done: washSpots, total: washSpots }
    }
  } else if (washPhase === 'dry') {
    const left = spots.filter((q) => q.wet > 0).length
    if (hud.mini) hud.mini.done = washSpots - left
    fluff = 1 - spots.reduce((a, p) => a + p.wet, 0) / Math.max(1, washSpots)
    if (!left) {
      holdTool(null)
      washPhase = 'shakeoff'
      dogTimer = 1.4
      heartTimer = 0
      fluff = 1
      hud.mini = { title: tl('So fluffy!', 'Que fofura!'), hint: '', done: washSpots, total: washSpots }
    }
  }
}

/** A tap during the bath: the work is done by holding, so a tap on the pup just does nothing else. */
function washTap(_spot: number, hitPup: boolean): boolean {
  if (dogState !== 'wash' || dogRoom !== vetSpace()) return false
  return (washPhase === 'scrub' || washPhase === 'rinse' || washPhase === 'dry') && hitPup
}

/** Dev/tests: finishes the next patch the bath wants (as if you'd rubbed, rinsed or dried it). */
export function devWashTap() {
  const washing = slots.find((sl) => stateOf(sl) === 'wash')
  if (!washing) return false
  return withPup(washing, () => {
    const i = spots.findIndex((p) => (washPhase === 'scrub' ? p.dirt > 0 : washPhase === 'rinse' ? p.suds > 0 : washPhase === 'dry' ? p.wet > 0 : false))
    if (i < 0) return false
    const p = spots[i]
    if (washPhase === 'scrub') {
      p.dirt = 0
      p.suds = 1
    } else if (washPhase === 'rinse') p.suds = 0
    else p.wet = 0
    finishPatch()
    return true
  })
}

/** The pup you're looking after (the one the menu and petting are for), while each pup takes its step. */
let focusedSlot: Slot | null = null

function dogSystem(dt: number) {
  if (hud.stamp) {
    hud.stamp.t -= dt
    if (hud.stamp.t <= 0) hud.stamp = null
  }
  focusedSlot = cur
  for (const sl of slots.slice())
    withPup(sl, () => {
      stepPup(dt)
      clearOfCarer(dt)
    })
  for (const id of needIconIds()) if (!slots.some((sl) => sl.id === id)) dropNeedIcon(id)
  separatePups(dt)
  // The Follow lesson's marks, for whichever pup is having that lesson (once, not per pup, or the
  // pups after it would hide them again)
  const trainee = slots.find((sl) => stateOf(sl) === 'learn' && withPup(sl, () => lessonPhase === 'follow'))
  const marksDone = trainee ? withPup(trainee, () => lessonDone) : 0
  showMarks(trainee ? marksDone : -1, marksDone, time)
  escortStep()
  travelStep()
  matchStep()
  approachStep(dt)
  ballCallStep(dt)
  goToTask()
  strollStep(dt)
  stationFacesStep()
  // nobody mid-bath (or you've left the bathroom): put the tools away
  const handsOn = slots.some((sl) => stateOf(sl) === 'wash' && withPup(sl, () => (washPhase === 'scrub' || washPhase === 'rinse' || washPhase === 'dry') && dogRoom === vetSpace()))
  if (!handsOn) {
    holdTool(null)
    handSpray(false)
  }
  kennelCheck -= dt
  if (kennelCheck <= 0) {
    kennelCheck = 1
    checkKennels()
  }
  // past midnight with the game open? your pup gets its new wish
  wishCheck -= dt
  if (wishCheck <= 0) {
    wishCheck = 60
    const pet = slots.find((sl) => sl.pet)
    if (pet) withPup(pet, applyWish)
  }
}

/** One frame of one pup (its state is swapped in). */
function stepPup(dt: number) {
  dogMoving = false
  shuffleT = Math.max(0, shuffleT - dt)
  const toVetX = vetPos.x - dogPos.x
  const toVetZ = vetPos.z - dogPos.z
  const vetDist = Math.sqrt(toVetX * toVetX + toVetZ * toVetZ)

  // A pup that followed you up to the Park gets its walk once it has been out for WALK_SECS (head
  // home sooner and it doesn't count; next time the clock starts again).
  if (walkNeedTimer > 0) {
    if (dogRoom !== PARK_SPACE) walkNeedTimer = -1
    else {
      walkNeedTimer -= dt
      if (walkNeedTimer <= 0) {
        // (busy playing fetch or on a play date: it counts as soon as that's over)
        if (!['follow', 'idle', 'walk', 'listen', 'sit', 'happy'].includes(dogState)) walkNeedTimer = 0.1
        // keep following, so the pup comes home with you
        else if (meetNeed('Walk')) dogState = 'follow'
      }
    }
  }
  // A pup with every heart full that finds itself in the main room settles down to meet families.
  if (
    !cur.pet &&
    hud.happy >= MAX_HAPPY &&
    dogRoom === ROOM_MAIN &&
    (dogState === 'idle' || dogState === 'walk' || dogState === 'follow' || dogState === 'nap')
  )
    becomeReady()
  // Trained pups trot after you whenever they aren't busy.
  if ((dogState === 'idle' || dogState === 'walk') && trained() && !careAfterNap) {
    dogState = 'follow'
    dogTarget = null
  }
  const pawFrom = { x: dogPos.x, z: dogPos.z }
  // Waiting for a fuss, or having one, that isn't happening (you went to another pup, or off
  // somewhere): get up and carry on, rather than sitting there for good.
  if ((dogState === 'petted' || dogState === 'wait') && (cur !== petSlot || (!wantsToPet && petTimer < 0))) settleAfterPetting()
  const steppedAside = stepAside(dt, vetDist)

  switch (dogState) {
    case 'idle':
      if (steppedAside) break
      // a pup that doesn't follow you yet (untrained), left behind in another room after a job:
      // it trots back to the Main Room by itself
      if (strandedPup()) {
        dogGoThroughDoor(ROOM_MAIN, dt)
        break
      }
      dogTimer -= dt
      if (vetDist < 0.8) dogYaw = turnTowards(dogYaw, yawTo(toVetX, toVetZ), dt * 5)
      if (dogTimer <= 0) {
        // a pup with needs stays up to show them; a sorted pup sometimes takes itself off to bed
        if (openNeeds.length === 0 && Math.random() < 0.18) {
          goingToBed = true
          dogTarget = freeBed(false)
          dogSpeed = DOG_SPEED
        } else {
          goingToBed = false
          dogTarget = pickWanderTarget()
          dogSpeed = Math.random() < 0.4 ? DOG_TROT_SPEED : DOG_SPEED
        }
        dogState = 'walk'
      }
      break
    case 'walk': {
      if (steppedAside) break
      if (!dogTarget) {
        dogState = 'idle'
        break
      }
      const moved = stepTowards(dogPos, dogTarget, dogSpeed * dt, DOG_R, true)
      const dx = dogTarget.x - dogPos.x
      const dz = dogTarget.z - dogPos.z
      if (moved > 0) {
        dogMoving = true
        dogYaw = turnTowards(dogYaw, yawTo(dx, dz), dt * 8)
      }
      if (dx * dx + dz * dz < 0.0004 || moved === 0) {
        dogTarget = null
        if (goingToBed) {
          dogState = 'nap'
          dogTimer = 7 + Math.random() * 5
          say('zzz', 2.5)
        } else {
          dogState = 'idle'
          dogTimer = 1.2 + Math.random() * 2.8
        }
        goingToBed = false
      }
      break
    }
    case 'nap':
      dogTimer -= dt
      if (Math.floor(dogTimer * 10) % 30 === 0 && dogTimer > 0.5) say('zzz', 2.5)
      if (dogTimer <= 0) {
        if (careAfterNap) {
          careAfterNap = false
          finishAction('Sleep', 'What a lovely nap!')
        } else {
          dogState = 'idle'
          dogTimer = 1
        }
      }
      break
    case 'wait':
      // Sit nicely and watch the vet come over.
      dogYaw = turnTowards(dogYaw, yawTo(toVetX, toVetZ), dt * 6)
      break
    case 'petted':
      dogYaw = turnTowards(dogYaw, yawTo(toVetX, toVetZ), dt * 6)
      break
    case 'happy':
      // A joyful little spin and hop.
      dogTimer -= dt
      dogYaw += dt * 420
      if (dogTimer <= 0) {
        if (hud.happy >= MAX_HAPPY) {
          // Every heart full: ready to meet a new family, but only by the adoptions door.
          // (Your own pup just carries on beside you.)
          if (cur.pet) dogState = 'follow'
          // (from another room, it trots back to the Main Room by itself)
          else becomeReady()
        } else {
          dogState = 'idle'
          dogTimer = 1.5 + Math.random() * 2
        }
      }
      break
    case 'follow': {
      // While another pup is having a lesson (or being carried to one), the rest wait in the Main
      // Room so the classroom is just you and your student.
      if (otherInLesson()) {
        if (dogGoThroughDoor(ROOM_MAIN, dt)) waitInMainRoom(dt)
        break
      }
      // Trot along a little behind the vet, through doors too; wait beside them when they stop.
      const here = vetSpace()
      if (dogRoom !== here) {
        if (here !== PARK_SPACE) dogGoThroughDoor(here, dt)
        break
      }
      if (!steppedAside) followStep(dt)
      break
    }
    case 'bedtime': {
      // Back to the main room (through doors, or down from the park), then into bed.
      if (!dogGoThroughDoor(ROOM_MAIN, dt)) break
      // your pup has its own bed; a centre pup picks the spare one (once, so it doesn't dither)
      if (!cur.pet && !dogTarget) dogTarget = spareBed()
      const to = cur.pet ? freeBed(true) : dogTarget!
      const moved = stepTowards(dogPos, to, DOG_SPEED * dt, DOG_R, true)
      dogSpeed = DOG_SPEED
      if (moved > 0) {
        dogMoving = true
        dogYaw = turnTowards(dogYaw, yawTo(to.x - dogPos.x, to.z - dogPos.z), dt * 8)
      }
      if (arrivedOrStuck(to, moved, dt)) {
        dogState = 'nap'
        // your pup sleeps until you wake it; a centre pup has a good nap and wakes up refreshed
        dogTimer = cur.pet ? BEDTIME : inTutorial() ? 3.5 : 8
        dogTarget = null
        dogYaw = yawTo(-1, -1) // curled up facing out into the room
        say('zzz', 2.5)
      }
      break
    }
    case 'playdate': {
      // Trot to the meeting point, then bounce round it with your new friend.
      playTimer -= dt
      const a = time * 2.4 + cur.id * 2.1
      const near = Math.hypot(playAt.x - dogPos.x, playAt.z - dogPos.z) < 0.4
      const to = near ? { x: playAt.x + Math.cos(a) * 0.2, z: playAt.z + Math.sin(a) * 0.2 } : playAt
      const moved = stepTowards(dogPos, to, DOG_TROT_SPEED * dt, DOG_R, true)
      dogSpeed = DOG_TROT_SPEED
      if (moved > 0) {
        dogMoving = true
        dogYaw = turnTowards(dogYaw, yawTo(to.x - dogPos.x, to.z - dogPos.z), dt * 8)
      }
      heartTimer -= dt
      if (near && heartTimer <= 0) {
        heartTimer = 0.7
        spawnHeart(dogPos.x, dogY + dogTop() + 0.09, dogPos.z)
      }
      if (playTimer <= 0) {
        dogState = 'follow'
        // a play-date counts as playtime
        if (!meetNeed('Play')) say(tl('Bye friend!', 'Tchau, amigo!'), 1.3)
        addFriend(playFriend)
        hud.message = tl(`${hud.name} and ${playFriend} are friends now!`, `${hud.name} e ${playFriend} agora são amigos!`)
      }
      break
    }
    case 'introduce': {
      // Being introduced to a new dog in the park: walked to its place a step at a time, facing it.
      const at = introAt.get(cur.id)
      if (!at) break
      const far = (at.x - dogPos.x) ** 2 + (at.z - dogPos.z) ** 2 > 0.0004
      // (walks there; straight there if something's in the way, as it's a short step)
      if (far && !trotTo(at, dt * (at.fast ? 1.25 : 0.55))) dogYaw = turnTowards(dogYaw, yawTo(at.x - dogPos.x, at.z - dogPos.z), dt * 8)
      else dogYaw = turnTowards(dogYaw, yawTo(at.fx - dogPos.x, at.fz - dogPos.z), dt * 6)
      // (a brisk trot after a ball: the legs keep up)
      if (at.fast) dogSpeed = DOG_TROT_SPEED * 1.25
      break
    }
    case 'carried': {
      // In your arms: rides along wherever you go, including through doors.
      dogRoom = vetSpace()
      const a = (vetYaw * Math.PI) / 180
      hopT = Math.min(1, hopT + dt * 3)
      const tx = vetPos.x + Math.sin(a) * 0.12
      const tz = vetPos.z + Math.cos(a) * 0.12
      const ty = vetY + 0.3 - dogTop() * 0.35
      const k = hopT >= 1 ? 1 : Math.min(1, dt * 10)
      dogPos.x += (tx - dogPos.x) * k
      dogPos.z += (tz - dogPos.z) * k
      dogY += (ty - dogY) * k
      dogYaw = turnTowards(dogYaw, vetYaw + 90, dt * 8)
      if (dogRoom === ROOM_SCHOOL && hopT >= 1) {
        // Into the classroom: popped down on the mat, lesson starts.
        dogState = 'learn'
        lessonPhase = 'hop'
        hopFrom = { x: dogPos.x, z: dogPos.z, y: dogY }
        hopT = 0
        vetTarget = { x: TEACHER_SPOT.x, z: TEACHER_SPOT.z }
        say(tl('School!', 'Escola!'), 1.2)
      }
      break
    }
    case 'learn': {
      if (lessonPhase === 'go') {
        if (!dogGoThroughDoor(ROOM_SCHOOL, dt)) break
        if (trotTo(LESSON_SPOT, dt)) startSitLesson()
        break
      }
      if (lessonPhase === 'hop') {
        hopT = Math.min(1, hopT + dt * 1.4)
        dogPos.x = hopFrom.x + (LESSON_SPOT.x - hopFrom.x) * hopT
        dogPos.z = hopFrom.z + (LESSON_SPOT.z - hopFrom.z) * hopT
        dogY = hopFrom.y + (FLOOR_Y - hopFrom.y) * hopT + Math.sin(hopT * Math.PI) * 0.18
        if (hopT >= 1) {
          dogY = FLOOR_Y
          startSitLesson()
        }
        break
      }
      if (lessonPhase === 'sit') {
        lureHands(dt)
        // face the treat when it's keen on it, else the carer if they're here, else the teacher's spot
        const look = treatAt && lureInterest > 0.2 && sitStep === 'wait' ? { x: treatAt.x, z: treatAt.z } : dogRoom === vetSpace() ? { x: vetPos.x, z: vetPos.z } : TEACHER_SPOT
        dogYaw = turnTowards(dogYaw, yawTo(look.x - dogPos.x, look.z - dogPos.z), dt * 6)
        sitTimer -= dt
        if (sitTimer > 0) break
        if (sitStep === 'think') {
          // Does it listen? More likely each time it gets it right.
          if (Math.random() < 0.6 + lessonDone * 0.12) {
            sitStep = 'sitting'
            sitTimer = 1.8
            say(tl('*sits*', '*senta*'), 1.2)
            setMini('Sit', tl('Quick, a treat!', 'Rápido, um petisco!'))
          } else {
            sitStep = 'distracted'
            sitTimer = 1.3
            say([tl('Squirrel?!', 'Um esquilo?!'), tl('Ooh, a smell!', 'Hmm, que cheiro!'), tl('Wheee!', 'Uhuuu!')][Math.floor(Math.random() * 3)], 1.2)
            setMini('Sit', tl(`${hud.name} got distracted. Try Sit! again`, `${hud.name} se distraiu. Tente Senta! de novo`))
          }
        } else if (sitStep === 'sitting') {
          sitStep = 'wait'
          say(tl('Hmm?', 'Hã?'), 0.9)
          lureInterest = 0.3
          setMini('Sit', tl(`Too slow, ${hud.name} got up! Nose, then up over the head again`, `Demorou, ${hud.name} levantou! Focinho, depois por cima da cabeça`))
        } else if (sitStep === 'distracted' || sitStep === 'stand') {
          sitStep = 'wait'
          if (lessonDone < lessonGoal()) setMini('Sit', tl(`Hold the treat to ${hud.name}'s nose, then lift it slowly up over their head`, `Leve o petisco ao focinho de ${hud.name} e suba devagar por cima da cabeça`))
          // (the tutorial's one sit is the whole lesson)
          if (sitStep === 'wait' && lessonDone >= lessonGoal()) {
            if (inTutorial()) finishLesson()
            else startFollowLesson()
          }
        }
        break
      }
      // lessonPhase === 'follow': walk to each mark with the pup at your heels
      if (dogRoom !== vetSpace()) {
        setMini('Follow', tl(`${hud.name} is waiting in Puppy School`, `${hud.name} está esperando na Escolinha`))
        break
      }
      if (followStuck) {
        // sniffing about until you call it
        dogYaw += Math.sin(time * 2) * dt * 60
        break
      }
      // a lesson is a job together: the pup walks at heel
      followStep(dt, HEEL_GAP)
      // now and then something smells too interesting
      if (vetMoving) stuckTimer -= dt
      if (stuckTimer <= 0 && lessonDone < lessonGoal()) {
        followStuck = true
        stuckTimer = 3 + Math.random() * 3
        say([tl('Sniff sniff...', 'Snif snif...'), tl('Ooh, a crumb!', 'Uma migalha!'), tl('A butterfly?', 'Uma borboleta?')][Math.floor(Math.random() * 3)], 1.3)
        setMini('Follow', tl(`${hud.name} got distracted. Call Come!`, `${hud.name} se distraiu. Chame: Vem!`))
        break
      }
      const m = FOLLOW_MARKS[lessonDone]
      if (m && (vetPos.x - m.x) ** 2 + (vetPos.z - m.z) ** 2 < 0.2 * 0.2 && vetDist < 0.65) {
        lessonDone++
        spawnHeart(dogPos.x, dogY + dogTop() + 0.09, dogPos.z)
        say(lessonDone < lessonGoal() ? tl('Right behind you!', 'Tô logo atrás!') : tl('I did it!', 'Consegui!'), 1.2)
        if (lessonDone >= lessonGoal()) finishLesson()
        else setMini('Follow', tl('Tap the next paw mark', 'Toque na próxima patinha'))
      }
      break
    }
    case 'agility': {
      if (agPhase === 'go') {
        if (!dogGoThroughDoor(ROOM_AGILITY, dt)) break
        if (trotTo(COURSE_START, dt)) {
          agPhase = 'ready'
          dogTimer = 1.1
          say(tl('Ready...', 'Preparar...'), 1)
        }
        break
      }
      if (agPhase === 'ready') {
        dogTimer -= dt
        dogYaw = turnTowards(dogYaw, 0, dt * 8)
        if (dogTimer <= 0) {
          agPhase = 'run'
          agS = 0
          agTime = 0
          agCall = ''
          say(tl('Go!', 'Já!'), 0.8)
        }
        break
      }
      // The run: bigger pups are a little quicker; weaving and climbing slow everyone down.
      const H = dogTop()
      const here = courseHeight(dogPos.x, dogPos.z, 0)
      const slow = here.obstacle === 'Weave!' ? 0.6 : here.obstacle === 'Climb!' ? 0.75 : 1
      const speed = 1.25 * Math.sqrt(H / 0.34) * slow * (0.95 + Math.random() * 0.1)
      agTime += dt
      agS += speed * dt
      const p = courseAt(agS)
      dogPos.x = p.x
      dogPos.z = p.z
      if (p.dx || p.dz) dogYaw = turnTowards(dogYaw, yawTo(p.dx, p.dz), dt * 14)
      const h = courseHeight(p.x, p.z, Math.max(0.12, H * 0.45))
      const climb = (h.y - agY) / Math.max(1e-4, speed * dt)
      agPitch += (-(Math.atan(climb) * 180) / Math.PI - agPitch) * Math.min(1, dt * 10)
      agY = h.y
      agHidden = h.hidden
      dogMoving = true
      dogSpeed = speed
      if (h.obstacle && h.obstacle !== agCall) {
        agCall = h.obstacle
        if (h.obstacle !== 'Tunnel!') say(tl(h.obstacle, OBSTACLE_PT[h.obstacle] ?? h.obstacle), 0.7)
      }
      if (agS >= COURSE_LENGTH) {
        agY = 0
        agHidden = false
        const record = agBest === 0 || agTime < agBest
        if (record) agBest = agTime
        setRunTimes(agTime, agBest)
        finishAction('Agility', record ? 'New record!' : 'Clear round!')
        hud.message = tl(
          `Clear round! ${hud.name} ran it in ${agTime.toFixed(1)}s${record ? ', a new best!' : '.'}`,
          `Percurso perfeito! ${hud.name} fez em ${agTime.toFixed(1)}s${record ? ', um novo recorde!' : '.'}`
        )
      }
      break
    }
    case 'ready':
      // Off to the Adoptions door (from whichever room it's in), then sitting proudly by it,
      // waiting to meet a family.
      if (dogRoom !== ROOM_MAIN) {
        dogGoThroughDoor(ROOM_MAIN, dt)
        break
      }
      if (!atBowl) {
        atBowl = trotTo(READY_SPOT, dt)
        break
      }
      dogYaw = turnTowards(dogYaw, yawTo(toVetX, toVetZ), dt * 5)
      break
    case 'listen':
      // Sitting nicely, looking up at the vet while the menu is open.
      dogYaw = turnTowards(dogYaw, yawTo(toVetX, toVetZ), dt * 6)
      break
    case 'sit':
      dogTimer -= dt
      dogYaw = turnTowards(dogYaw, yawTo(toVetX, toVetZ), dt * 6)
      if (dogTimer <= 0) {
        if (sitQuiet) {
          sitQuiet = false
          dogState = 'idle'
          dogTimer = 1
        } else finishAction('Sit', 'Good sit!')
      }
      break
    case 'dinner':
      dinnerStep(dt)
      break
    case 'eat':
      // a pup sharing someone else's dinner first trots over to the spare bowl
      if (spareBowl && !atBowl) {
        if (dogRoom !== ROOM_MAIN) {
          dogGoThroughDoor(ROOM_MAIN, dt)
          break
        }
        atBowl = trotToSpot(bowlSpot(SPARE_FOOD_BOWL), dt)
        if (atBowl) {
          dogTimer = 3.5
          say(tl('Nom nom!', 'Nham nham!'), 1.5)
        }
        break
      }
      // tucking in at the food bowl
      dogYaw = turnTowards(dogYaw, 0, dt * 8)
      dogTimer -= dt
      if (dogTimer <= 0) {
        if (!spareBowl) setFoodBowl(false)
        finishAction('Eat', tl('Yum!', 'Nham!'))
      }
      break
    case 'drink':
      drinkStep(dt)
      break
    case 'play': {
      if (ballT < 1) {
        // Ball in flight: a bouncy arc.
        ballT = Math.min(1, ballT + dt * 1.6)
        const bx = ballFrom.x + (ballTo.x - ballFrom.x) * ballT
        const bz = ballFrom.z + (ballTo.z - ballFrom.z) * ballT
        setPos(ball, bx, dogFloor() + 0.045 + Math.abs(Math.sin(ballT * Math.PI * 2)) * 0.25 * (1 - ballT * 0.6), bz)
      }
      // Chase wherever the ball is landing.
      const tx = ballTo.x
      const tz = ballTo.z
      const moved = stepTowards(dogPos, { x: tx, z: tz }, DOG_TROT_SPEED * 1.15 * dt, DOG_R, true)
      dogSpeed = DOG_TROT_SPEED
      if (moved > 0) {
        dogMoving = true
        dogYaw = turnTowards(dogYaw, yawTo(tx - dogPos.x, tz - dogPos.z), dt * 10)
      }
      const near = (tx - dogPos.x) ** 2 + (tz - dogPos.z) ** 2 < 0.14 * 0.14
      if (ballT >= 1 && (near || moved === 0)) {
        throwsLeft -= 1
        if (throwsLeft > 0) {
          say(throwsLeft === 1 ? tl('Again!', 'De novo!') : tl('Got it!', 'Peguei!'), 0.9)
          throwBall()
        } else {
          finishAction('Play', 'Best game ever!')
        }
      }
      break
    }
    case 'wash': {
      const pool = BATH_POOL
      if (washPhase === 'walk' && dogRoom !== ROOM_BATH) {
        // Off through the door to the bathroom first.
        dogGoThroughDoor(ROOM_BATH, dt)
      } else if (washPhase === 'walk' || washPhase === 'todry') {
        const to = washPhase === 'walk' ? BATH_FRONT : DRY_FRONT
        const moved = stepTowards(dogPos, to, DOG_TROT_SPEED * dt, DOG_R, true)
        dogSpeed = DOG_TROT_SPEED
        if (moved > 0) {
          dogMoving = true
          dogYaw = turnTowards(dogYaw, yawTo(to.x - dogPos.x, to.z - dogPos.z), dt * 8)
        }
        const close = (to.x - dogPos.x) ** 2 + (to.z - dogPos.z) ** 2 < 0.0004
        if (close || moved === 0) {
          hopT = 0
          dogPos.x = to.x
          dogPos.z = to.z
          if (washPhase === 'walk') {
            washPhase = 'in'
            say(tl('Splash time!', 'Hora do tchibum!'), 1.2)
          } else {
            washPhase = 'up'
            say(tl('Up I go!', 'Upa!'), 1.2)
          }
        }
      } else if (washPhase === 'in' || washPhase === 'out' || washPhase === 'up' || washPhase === 'down') {
        // A big happy hop: into the water, back out, up onto the grooming table, or down again.
        const hops = {
          in: [BATH_FRONT, pool, FLOOR_Y, pool.y],
          out: [pool, BATH_FRONT, pool.y, FLOOR_Y],
          up: [DRY_FRONT, DRY, FLOOR_Y, DRY.top],
          down: [DRY, DRY_FRONT, DRY.top, FLOOR_Y]
        } as const
        const [from, to, y0, y1] = hops[washPhase]
        hopT = Math.min(1, hopT + dt * 1.1)
        dogPos.x = from.x + (to.x - from.x) * hopT
        dogPos.z = from.z + (to.z - from.z) * hopT
        dogY = y0 + (y1 - y0) * hopT + Math.sin(hopT * Math.PI) * 0.3
        if (Math.hypot(to.x - from.x, to.z - from.z) > 0.01) dogYaw = yawTo(to.x - from.x, to.z - from.z)
        if (hopT >= 1) {
          if (washPhase === 'in') startScrub()
          else if (washPhase === 'out') {
            dogY = FLOOR_Y
            washPhase = 'todry'
            hud.mini = { title: tl('Bath time!', 'Hora do banho!'), hint: tl('Off to the drying station...', 'Agora, para a secagem...'), done: 0, total: 0 }
          } else if (washPhase === 'up') startDrying()
          else {
            dogY = FLOOR_Y
            fluff = 0
            hud.mini = null
            finishAction('Wash', 'So fluffy!')
          }
        }
      } else if (washPhase === 'scrub' || washPhase === 'rinse') {
        // Standing in the water, wriggling while you work.
        dogY = pool.y + Math.sin(time * 6) * 0.006
        dogYaw = turnTowards(dogYaw, showPatchYaw(), dt * 1.6)
        waitForCarer('bath')
        washHands(dt)
      } else if (washPhase === 'dry') {
        dogY = DRY.top
        dogYaw = turnTowards(dogYaw, showPatchYaw(), dt * 1.6)
        waitForCarer('drying station')
        washHands(dt)
      } else if (washPhase === 'shakeoff') {
        // A big happy shake, then hop down.
        dogTimer -= dt
        dogY = DRY.top
        heartTimer -= dt
        if (heartTimer <= 0) {
          heartTimer = 0.3
          spawnHeart(dogPos.x, dogY + dogTop() + 0.09, dogPos.z)
        }
        if (dogTimer <= 0) {
          setHood(false)
          washPhase = 'down'
          hopT = 0
        }
      }
      updateSpots(dt)
      break
    }
    case 'away':
      // Waiting behind the arrivals door. After a moment the door slides open. (Not before your save
      // has arrived, though: the pups you left here come back first.)
      if (!pupsRestored && time < ARRIVALS_WAIT) break
      // the tutorial's first question (which language?) still on screen: wait
      if (needsLangPick()) break
      // over the limit (see checkKennels): stay behind the door
      if (dogTimer === Infinity) break
      dogTimer -= dt
      // one pup through the arrivals door at a time
      if (dogTimer <= 0 && otherPups().some((o) => o.s.dogState === 'arrive')) dogTimer = 0.5
      if (dogTimer <= 0) {
        arrivals.setOpen(true)
        dogRoom = ROOM_MAIN
        dogState = 'arrive'
        if (returning) {
          // The pup that went to the wrong home comes back, a little less confident.
          setPupBreed(dog, returning.pup)
          hud.breed = dog.pup.name
          hud.name = returning.name
          traits = returning.traits
          triedHomes = returning.tried
          openNeeds = traits.slice()
          // lost confidence: needs a calm sit to feel braver, whatever its traits
          if (!openNeeds.some((t) => t.need === 'Sit')) openNeeds.push(TRAITS.find((t) => t.id === 'shy')!)
          hud.traits = traits.map((t) => t.label).join('  ·  ')
          hud.happy = 1
          clearPawPrints()
        } else {
          // every arrival is a new pup, and a new breed
          setPupBreed(dog, randomPup())
          hud.breed = dog.pup.name
          newPersonality()
          tutorialPup()
        }
        doorPhase = 'door'
        dogPos.x = arrivals.inside.x
        dogPos.z = arrivals.inside.z
        dogYaw = yawTo(arrivals.front.x - dogPos.x, arrivals.front.z - dogPos.z)
      }
      break
    case 'arrive':
      if (doorPhase === 'door') {
        if (arrivals.openness() > 0.95) doorPhase = 'through'
      } else {
        dogMoving = true
        dogSpeed = DOG_TROT_SPEED
        if (walkStraight(dogPos, arrivals.front, DOG_TROT_SPEED * dt)) {
          arrivals.setOpen(false)
          dogState = 'happy'
          dogTimer = 0.9
          countToday('arrived')
          sessionArrivals += 1
          if (returning) {
            hud.message = tl(
              `${hud.name} came back from ${returning.from.name}'s home. It wasn't the right fit, and ${hud.name} is a bit nervous now.`,
              `${hud.name} voltou da casa de ${returning.from.name}. Não era o lar certo, e ${hud.name} está com um pouco de medo agora.`
            )
            countToday('returned')
            returning = null
            // a pup coming back dents the centre's rating, just a little
            countReturned()
            changeRating(-0.25)
          } else
            hud.message = tl(
              `Meet ${hud.name} the ${dog.pup.name}! ${hud.name} looks ${openNeeds.map((n) => n.looks).join(' and ')}.`,
              `Conheça ${hud.name}, da raça ${dog.pup.name}! ${hud.name} está ${openNeeds.map((n) => n.looks).join(' e ')}.`
            )
          say(tl('Woof!', 'Au!'), 1.4)
        }
      }
      break
    case 'leave':
      if (doorPhase === 'walk' && dogRoom !== ROOM_MAIN) {
        // Head back to the main room first.
        dogGoThroughDoor(ROOM_MAIN, dt)
      } else if (doorPhase === 'walk') {
        // Trot over to the adoptions door, going round any furniture.
        dogSpeed = DOG_TROT_SPEED
        const t = adoptions.front
        const moved = stepTowards(dogPos, t, DOG_TROT_SPEED * dt, DOG_R, true)
        if (moved > 0) {
          dogMoving = true
          dogYaw = turnTowards(dogYaw, yawTo(t.x - dogPos.x, t.z - dogPos.z), dt * 8)
        }
        const dx = t.x - dogPos.x
        const dz = t.z - dogPos.z
        if (dx * dx + dz * dz < 0.0004 || moved === 0) {
          adoptions.setOpen(true)
          doorPhase = 'door'
        }
      } else if (doorPhase === 'door') {
        const ix = adoptions.inside.x - dogPos.x
        const iz = adoptions.inside.z - dogPos.z
        dogYaw = turnTowards(dogYaw, yawTo(ix, iz), dt * 8)
        if (adoptions.openness() > 0.95) doorPhase = 'through'
      } else {
        dogMoving = true
        if (walkStraight(dogPos, adoptions.inside, DOG_TROT_SPEED * dt)) {
          adoptions.setOpen(false)
          finishLeaving()
          dogState = 'away'
          dogTimer = 3
          // over the limit (the rating dipped)? this kennel waits until the stars come back
          // (a pup coming back from the wrong home always comes back, though)
          if (!returning && slots.filter((sl) => !sl.pet && !dormant(sl)).length > kennels()) dogTimer = Infinity
        }
      }
      break
  }

  const running = dogState === 'agility' && agPhase === 'run'
  if (running) dogY = FLOOR_Y + agY
  else if (!(dogState === 'wash' && washPhase !== 'walk' && washPhase !== 'todry') && dogState !== 'away' && dogState !== 'carried' && !(dogState === 'learn' && lessonPhase === 'hop')) {
    const g = groundIn(dogRoom, dogPos.x, dogPos.z)
    dogY = Math.abs(g - dogY) > 0.5 ? g : dogY + (g - dogY) * Math.min(1, dt * 14)
  }
  showActiveProps()
  const step = Math.hypot(dogPos.x - pawFrom.x, dogPos.z - pawFrom.z)
  // The rule: no real motion, no walk. Teleports (doors, hops) are ignored rather than counted.
  if (step < 0.5 && dt > 0) realSpeed += (step / dt - realSpeed) * Math.min(1, dt * 10)
  if (dogMoving && realSpeed < STILL_SPEED) {
    noProgress += dt
    // Trying to walk but going nowhere: give up on this target and stand still.
    if (noProgress > 0.6) {
      noProgress = 0
      if (dogState === 'walk') {
        dogTarget = null
        goingToBed = false
        dogState = 'idle'
        dogTimer = 1 + Math.random() * 2
      }
    }
  } else noProgress = 0
  if (realSpeed < STILL_SPEED) dogMoving = false
  // walking pups face the way they're really going (round furniture, not straight at the goal)
  if (dogMoving && step > 0.002 && step < 0.5 && dogState !== 'agility' && dogState !== 'carried') {
    dogYaw = turnTowards(dogYaw, yawTo(dogPos.x - pawFrom.x, dogPos.z - pawFrom.z), dt * 8)
  }
  pawPrintSystem(dt, step)
  animateDog(dt)
}

function animateDog(dt: number) {
  const H = dogTop()
  const sitting = (dogState === 'dinner' && atBowl && (cookPhase === 'cook' || cookPhase === 'chop' || cookPhase === 'carry')) || dogState === 'wait' || dogState === 'petted' || dogState === 'listen' || dogState === 'sit' || dogState === 'ready'
  const lying = dogState === 'nap'
  const joy = (dogState === 'dinner' && cookPhase === 'stir' && atBowl) || dogState === 'petted' || dogState === 'happy' || (dogState === 'wash' && (washPhase === 'scrub' || washPhase === 'rinse' || washPhase === 'shakeoff'))
  // bounces on top of the clips, sized to the pup
  const hop =
    (dogState === 'happy' || (dogState === 'learn' && sitStep === 'distracted') ? Math.abs(Math.sin(time * 10)) * 0.07 : dogState === 'petted' ? Math.abs(Math.sin(time * 7)) * 0.015 : 0) *
    (H / 0.34)

  setRoomParent(dog.root, dogRoom)
  setDogSpace(spaceRoot(dogRoom))
  setPos(dog.root, dogPos.x, dogY, dogPos.z)
  const shown = dogVisible() ? 1 : 0
  setScale(dog.root, shown, shown, shown)
  const floorHere = groundIn(dogRoom, dogPos.x, dogPos.z)
  followShadow(dog.root, spaceRoot(dogRoom), dogPos.x, floorHere, dogPos.z, shown * H * 1.7, dogY + hop - floorHere)
  // Splashing in the bath: a happy wiggle.
  shake =
    dogState === 'wash' && washPhase === 'shakeoff'
      ? Math.sin(time * 26) * 12
      : dogState === 'wash' && (washPhase === 'scrub' || washPhase === 'rinse')
        ? Math.sin(time * 5) * 3
        : 0
  // Blow-drying puffs the fur right up; it settles again once down off the table.
  if (!(dogState === 'wash' && (washPhase === 'dry' || washPhase === 'shakeoff' || washPhase === 'down'))) fluff = Math.max(0, fluff - dt * 2)
  setScale(dog.bob, 1 + fluff * 0.14, 1 + fluff * 0.08, 1 + fluff * 0.14)
  const running = dogState === 'agility' && agPhase === 'run'
  if (!running) agPitch += (0 - agPitch) * Math.min(1, dt * 10)
  setRot(dog.root, agPitch, dogYaw, shake)
  setPos(dog.bob, 0, hop, 0)

  // Pick the clip. The pup always walks (never runs); the walk plays at the speed that matches
  // the ground covered so paws don't slide: one cycle (0.72 s) covers about 1.15 heights.
  barkTimer -= dt
  let clip = 'idle'
  let speed = 1
  const sitLesson = dogState === 'learn' && lessonPhase === 'sit'
  if (lying) clip = 'sleep'
  else if (running) {
    // the one place the pup gallops
    clip = 'run'
    speed = Math.max(0.7, Math.min(1.8, (dogSpeed * 0.4) / (1.6 * H)))
  } else if (sitLesson && sitStep === 'distracted') clip = 'happy'
  else if ((sitLesson && sitStep === 'sitting') || dogState === 'carried' || (dogState === 'learn' && lessonPhase === 'follow' && followStuck)) clip = 'sit'
  else if (dogState === 'playdate' && !dogMoving) clip = 'happy'
  else if (dogState === 'introduce' && !dogMoving) {
    // body language: waggy when relaxed, still and watchful when unsure, barking when it's had enough
    const mood = introAt.get(cur.id)?.mood ?? 'unsure'
    clip = mood === 'calm' ? 'happy' : mood === 'unsure' ? 'idle' : 'bark'
  }
  else if (dogState === 'eat') clip = 'eat'
  else if (dogState === 'drink' && atBowl) clip = 'drink'
  else if (dogMoving) {
    clip = 'walk'
    // matched to the ground really covered, so paws don't slide
    speed = Math.max(0.6, Math.min(2.4, (Math.min(dogSpeed, realSpeed * 1.1) * 0.72) / (1.15 * H)))
  } else if (shuffleT > 0 && !lying && !HOLDS_GROUND.includes(dogState)) {
    // eased aside by another pup: a few side steps, turning a little the way it's going
    clip = 'walk'
    speed = 0.7
    dogYaw = turnTowards(dogYaw, shuffleYaw, dt * 3)
  } else if (barkTimer > 0) clip = 'bark'
  else if (sitting) clip = 'sit'
  else if (joy || dogState === 'play') clip = 'happy'
  playPupClip(dog, clip, speed)

  // (No needs text over the pup: its face shows over the things it needs instead. It still talks.)
  showNeeds('')
  // A cuddle or a sit happens wherever the pup is: a little bubble over its head shows it (a heart,
  // or a sitting pup). Tap it, or the pup.
  const headNeed = bodyNeeds()[0]
  const showIcon = !!headNeed && shown > 0.5 && dogRoom === vetSpace() && !ON_A_JOB.includes(dogState) && dogState !== 'ready' && !isFirstPerson() && !hud.mini
  setNeedIcon(cur.id, showIcon ? headNeed! : '', spaceRoot(dogRoom), dogRoom, dogPos.x, dogY + H + 0.13 + hop, dogPos.z, dt)
  // (talking over the top of it, when it's there)
  bubbleAt(dogPos.x, dogY + H + 0.28 + hop + (showIcon ? 0.2 : 0), dogPos.z)
}

/** Dev: every pup's motion this frame (for the stuck test). */
/** Dev/tests: the camera in use (fov, and whether it's first person). */
export function devCamera() {
  return { fp: isFirstPerson(), hud: hud.fp }
}

/** Dev: tap the view button. */
export function devToggleView() {
  toggleFirstPerson()
}

export function devPupMotion() {
  return slots.map((sl) => withPup(sl, () => ({ name: hud.name, state: dogState, moving: dogMoving, shuffle: shuffleT > 0, real: realSpeed, x: dogPos.x, z: dogPos.z, room: dogRoom })))
}

/** Dev: a snapshot of what the pup is doing (for tests). */
export function devDogInfo() {
  return { state: dogState, wash: washPhase, fluff, room: dogRoom, x: dogPos.x, z: dogPos.z, y: dogY, yaw: dogYaw, lesson: lessonPhase, sitStep, lessonDone, stuck: followStuck, run: agPhase, s: agS, hidden: agHidden, pitch: agPitch }
}

/** Dev/tests: who you're going along with, and the job waiting to start. */
export function devEscort() {
  return { escort: escort ? slots.indexOf(escort) : -1, pending: pendingNeed ? pendingNeed.need : null, exit: vetExitDir, target: vetTarget }
}

/** Dev/tests: how far each spare bowl has popped up (0 hidden, 1 out). */
export function devSpareBowls() {
  return spareBowls.map((b) => `${b.kind} ${b.k.toFixed(2)}`).join(', ')
}

/** Dev/renders: shows both spare bowls. */
export function devShowSpares() {
  for (const b of spareBowls) setScale(b.e, 1, 1, 1)
}

/** Dev/tests: where the carer is, and whether they're walking. */
export function devVet() {
  return { x: vetPos.x, z: vetPos.z, moving: vetMoving, room: vetSpace() }
}

/** Dev/tests: the pointer ray as followed this frame (room frame). */
export function devTouchDir() {
  return touch.dir
}

// ---------------------------------------------------------------- starting again (admin tools)

/**
 * Starts the centre again here and now: every pup goes back behind the arrivals door (and is
 * forgotten), jobs and panels close, and new pups start arriving.
 *  - 'tutorial': the welcome tutorial from its first pup. Your own pup and everything else stay.
 *  - 'fresh': a brand new player (a server reset, or Reset my progress): progress, your own pup,
 *    beds you bought and the Doggidex all go, and the tutorial starts.
 */
export function restartCentre(mode: 'tutorial' | 'fresh') {
  if (mode === 'fresh') {
    resetProfile(TUT_START)
    forgetBoard()
    sessionArrivals = 0
  } else {
    profile.tutorial = TUT_START
    markDirty()
  }
  toured.clear()
  tutForced = true
  // (the tutorial starts by asking which language again)
  langPicked = false
  // put away whatever's going on
  closeMatch()
  hud.menu = false
  hud.selected = false
  hud.mini = null
  hud.dex = false
  hud.board = false
  hud.tip = ''
  escort = null
  pendingNeed = null
  vetTarget = null
  vetExitDir = 0
  wantsToPet = false
  stopPetting()
  holdTool(null)
  handSpray(false)
  setHood(false)
  showTreat(null)
  treatAt = null
  carrying = false
  resetKitchen()
  setFoodBowl(false)
  clearPawPrints()
  arrivals.setOpen(false)
  adoptions.setOpen(false)
  // every pup (your own too, for a fresh start) back behind the door, to come in as a new pup
  for (const sl of slots) {
    if (sl.pet && mode === 'tutorial') continue
    sl.pet = false
    withPup(sl, () => {
      hideProps()
      returning = null
      openNeeds = []
      dogState = 'away'
      dogTimer = Infinity
      dogRoom = ROOM_MAIN
      dogPos = { x: arrivals.inside.x, z: arrivals.inside.z }
      dogY = FLOOR_Y
      dogTarget = null
      goingToBed = false
      careAfterNap = false
      lessonPhase = 'go'
      washPhase = 'walk'
      cookPhase = 'go'
      atBowl = false
      spareBowl = false
      hud.happy = 1
    })
  }
  // the first new pup comes in after a moment (the tutorial allows one at a time)
  const first = slots.find((sl) => !sl.pet)
  if (first)
    withPup(first, () => {
      dogTimer = 1.5
    })
  kennelCheck = 0.5
  hud.message = mode === 'fresh' ? tl('A fresh start! Here comes your first pup...', 'Um novo começo! Aí vem o seu primeiro filhote...') : tl('Tutorial time! Here comes your first pup...', 'Hora do tutorial! Aí vem o seu primeiro filhote...')
}

/** Admin: coins for testing. */
export function adminCoins(n: number) {
  earnCoins(n)
}

/** Admin: a star more (or less) for testing what the stars unlock. */
export function adminStar(d: number) {
  changeRating(d)
}

/** A pup's profile (tap its picture): who it is, its hearts, what it needs now. Null if it isn't here. */
export function pupProfile(i: number) {
  const sl = slots[i]
  if (!sl) return null
  return withPup(sl, () => {
    if (!dog.pup || dogState === 'away') return null
    return {
      i,
      id: dog.pup.id,
      breed: hud.breed,
      name: hud.name,
      pet: sl.pet,
      traitIds: traits.map((t) => t.id),
      traitLabels: traits.map((t) => t.label),
      happy: hud.happy,
      needs: [...needsToShow().map((t) => t.need), ...(wantsCuddle() ? ['Pet' as NeedKind] : [])],
      ready: dogState === 'ready'
    }
  })
}

/** Which pup you're looking at (its index, for its profile). */
export function focusedPupIndex() {
  return slots.indexOf(cur)
}

/** Dev/tests: forget the families on offer (the next Match panel picks new ones). */
export function devClearMatch() {
  matchOwners = []
}

/** Dev/tests: where every pup is. */
export function devPupPositions() {
  return slots.map((sl, i) => withPup(sl, () => ({ i, x: dogPos.x, z: dogPos.z, room: dogRoom, state: dogState as string, trailing, aside: false })))
}
