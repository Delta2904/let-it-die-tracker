// Takes from a save only the data the app needs. Everything else, including
// account identifiers and other players' data, is left behind here.

import { readSave, SaveError } from './readSave'

/** The only data from a save that the rest of the app can see. */
export interface Progress {
  /** When the game saved, in milliseconds since 1970. */
  savedAt: number
  unlockedQuests: UnlockedQuest[]
  activeQuests: ActiveQuest[]
  stamps: Stamp[]
}

export interface UnlockedQuest {
  id: string
  timesCleared: number
}

export interface ActiveQuest {
  id: string
  progress: number
  goal: number
}

export interface Stamp {
  floor: number
  /** Distance from a perfect stamp: 0 is perfect. */
  offset: number
  /** In milliseconds since 1970. */
  stampedAt: number
}

/** Reads a save and returns only the player's progress, or throws a SaveError. */
export async function readProgress(file: File): Promise<Progress> {
  const save = await readSave(await file.arrayBuffer())
  const quests = getField(getField(save, 'soul'), 'quest')
  const stamps = getField(getField(save, 'floor'), 'stamp')

  // Each field is copied by name, so a new field in the save never gets in.
  return {
    // The save's own time. The file's date changes if it is downloaded.
    savedAt: getNumber(getField(save, 'user'), 'modified') * 1000,
    unlockedQuests: getList(quests, 'user').map((quest) => ({
      id: getQuestId(quest),
      timesCleared: getNumber(quest, 'clrcnt'),
    })),
    activeQuests: getList(quests, 'ord').map((quest) => ({
      id: getQuestId(quest),
      progress: getNumber(quest, 'prgnow'),
      goal: getNumber(quest, 'prgmax'),
    })),
    stamps: getList(stamps, 'stamps').map((stamp) => ({
      floor: getNumber(stamp, 'idx') + 1,
      offset: getNumber(stamp, 'offset'),
      stampedAt: getNumber(stamp, 'created') * 1000,
    })),
  }
}

function getField(value: unknown, name: string): unknown {
  if (typeof value !== 'object' || value === null || !Object.hasOwn(value, name)) {
    throw new SaveError('unexpected-content')
  }
  return (value as Record<string, unknown>)[name]
}

/** The game writes some lists as an object with numbers as keys. */
function getList(value: unknown, name: string): unknown[] {
  const list = getField(value, name)
  if (typeof list !== 'object' || list === null) {
    throw new SaveError('unexpected-content')
  }
  return Object.values(list)
}

function getNumber(value: unknown, name: string): number {
  const number = getField(value, name)
  if (!Number.isSafeInteger(number)) throw new SaveError('unexpected-content')
  return number as number
}

function getQuestId(quest: unknown): string {
  const id = getField(quest, 'qid')
  // It is the only text kept, so it must look like the ids of the game.
  if (typeof id !== 'string' || !/^[A-Z0-9_]{1,64}$/.test(id)) {
    throw new SaveError('unexpected-content')
  }
  return id
}
