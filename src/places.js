// Where a version 3 career plays each stage, and in what mood. The layout says what the air is like;
// the place is dealt on its own, so a run never shows the same one twice. Places are rooms (ids of
// ROOM_NAMES) and, for the life-size stages, men's rooms (looks, see bossroom.js).
export const LOOK_COUNT = 14
export const SPACE_ROOMS = new Set([13, 19, 34, 36]) // star fields: low gravity only
const FROZEN_ROOMS = new Set([6, 14, 24, 35, 39, 56]) // ice chamber, cave, cable station, cold store, polar station, mammoth camp

// The seeded layout pool below has five low-gravity slots but only four space rooms.
// Keep its draws stable and resolve the actual climate once the room is known.
export function roomWeather(room, weather) {
  if (FROZEN_ROOMS.has(room)) return weather === 'snow' ? 'snow' : 'cold'
  if (weather === 'lowgrav' && !SPACE_ROOMS.has(room)) return room === 3 ? 'humid' : 'calm'
  return weather
}

// The rooms each climate looks right in. The three offices (20, 25, 26) belong to the men's rooms.
export const PLACES_FOR = {
  calm: [0, 3, 9, 10, 11, 12, 17, 18, 21, 22, 23, 27, 28, 30, 33, 35, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 52, 53, 54],
  wind: [2, 4, 5, 8, 9, 11, 12, 16, 21, 28, 30, 31, 32, 40, 43, 44, 49],
  rain: [1, 2, 3, 11, 15, 16, 28, 29, 31, 37, 40, 41, 43, 49, 50, 52],
  fog: [1, 3, 5, 6, 14, 15, 18, 21, 22, 24, 30, 32, 42, 46, 47, 50],
  heat: [0, 4, 7, 10, 17, 18, 22, 23, 33, 38, 40, 45, 46, 48, 49, 51, 53, 54],
  cold: [5, 6, 12, 14, 24, 28, 30, 33, 35, 39, 44, 48, 50],
  snow: [1, 2, 5, 6, 8, 14, 24, 30, 39, 41, 43, 44],
  sandstorm: [4, 7, 8, 11, 18, 22, 30, 31, 32, 43, 46, 49],
  storm: [1, 8, 11, 16, 21, 28, 29, 31, 32, 43, 44, 50],
  humid: [0, 3, 7, 10, 15, 17, 23, 27, 29, 37, 38, 40, 42, 49, 50, 52, 54],
  lowgrav: [3, 13, 14, 19, 34, 36],
}
// Where a tightrope makes sense: tents, towers, gorges, rigging, rafters, high halls and high dives.
export const ROPE_PLACES = new Set([0, 1, 2, 4, 5, 6, 8, 10, 11, 15, 16, 18, 21, 22, 24, 27, 28, 29, 30, 31, 32, 33, 37, 38, 40, 42, 43, 45, 46, 47, 49, 50, 54, 55, 57, 61, 62, 64, 65, 66, 67, 68])
export const PLACES = [...new Set(Object.values(PLACES_FOR).flat())].sort((a, b) => a - b)

// ---- Old times ------------------------------------------------------------------------------------
// Rooms 55-68, dealt from order version 5 only: nothing modern is ever seen or used in one of them.
// Dinosaur Swamp, Mammoth Camp, Painted Cave, River House, Brick Town, Ancient Baths, Viking Village,
// Castle, Edo Townhouse, Lagoon Village, Chinese Courtyard, Jungle City, Baroque Palace, Gaslit Street.
export const OLD_PLACES_FOR = {
  calm: [55, 57, 58, 59, 60, 62, 63, 64, 65, 66, 67, 68],
  wind: [58, 59, 61, 65, 68],
  rain: [55, 61, 62, 63, 64, 66, 68],
  fog: [55, 57, 61, 62, 63, 64, 65, 66, 67, 68],
  heat: [55, 58, 59, 60, 64, 67],
  cold: [56, 57, 61, 62, 65, 67, 68],
  snow: [56, 61, 63, 65, 68],
  sandstorm: [58, 59],
  storm: [61, 62, 66, 68],
  humid: [55, 57, 58, 60, 64, 66],
  lowgrav: [],
}
export const OLD_PLACES = [...new Set(Object.values(OLD_PLACES_FOR).flat())].sort((a, b) => a - b)
export const isOldPlace = (room) => OLD_PLACES.includes(room)
// What version 5 deals from.
export const ERA_PLACES_FOR = Object.fromEntries(
  Object.entries(PLACES_FOR).map(([weather, rooms]) => [weather, [...rooms, ...OLD_PLACES_FOR[weather]]]))
export const ERA_PLACES = [...PLACES, ...OLD_PLACES]

export const placesFor = (weather, roped, eras) => {
  const rooms = (eras ? ERA_PLACES_FOR : PLACES_FOR)[weather]
  return roped ? rooms.filter((r) => ROPE_PLACES.has(r)) : rooms
}

// ---- The office --------------------------------------------------------------------------------------
// Rooms 69-78 (office.js), dealt from order version 6 only, to some of the men's-room stages: Pantry,
// Copier Corner, Meeting Room, Open-Plan Desks, Fire Stairs, Lift Lobby, Basement Car Park, Canteen, Server
// Room, The Boss's Office. Indoor air only.
export const OFFICE_AIRS = ['calm', 'heat', 'cold', 'humid']

// ---- Moods ---------------------------------------------------------------------------------------
export const MOODS = ['comic', 'calm', 'sad', 'horror']
// The moods each room can carry, by their letters: c comic, q calm, s sad, h horror.
const ROOM_MOODS = (
  '0:cqs 1:qsh 2:sqc 3:qch 4:csh 5:qsh 6:qsh 7:cqh 8:csh 9:csq 10:cqh 11:qsh 12:hsc 13:hqc 14:hsq 15:hqc ' +
  '16:hsc 17:cqh 18:chs 19:qsh 21:qsc 22:qsh 23:qch 24:qsh 27:hsc 28:qsh 29:sqh 30:sqc 31:shc 32:qsc ' +
  '33:hqs 34:qsc 35:hsc 36:chq 37:qcs 38:hsc 39:shq 40:sqc 41:qsh 42:hs 43:cqs 44:qsc 45:qsh 46:hsc ' +
  '47:sch 48:cqh 49:cqs 50:chs 51:cqs 52:hsq 53:cqh 54:cqs 55:cqh 56:csq 57:qhs 58:cqs 59:cqs 60:cqs ' +
  '61:csh 62:shc 63:qsh 64:cqs 65:qsh 66:qhc 67:csh 68:shq ' +
  '69:cqs 70:cqs 71:cqs 72:cqsh 73:cqsh 74:cqs 75:cqsh 76:cqs 77:cqsh 78:cqs 79:cq 80:cq 81:cq'
).split(' ')
const LOOK_MOODS = ['cqs', 'qsh', 'cqh', 'csh']
const named = (letters) => [...letters].map((l) => MOODS['cqsh'.indexOf(l)])
const byRoom = new Map(ROOM_MOODS.map((entry) => entry.split(':')).map(([room, letters]) => [+room, named(letters)]))
export const roomMoods = (room) => byRoom.get(room)
export const lookMoods = (look) => named(LOOK_MOODS[look % LOOK_MOODS.length])

// How a place is remembered: 'r12' is a room, 'w5' a men's room.
export const placeKey = (level) => (level.boss ? 'w' + (level.boss.look ?? level.boss.variant % 3) : 'r' + level.room)
