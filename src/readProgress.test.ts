// @vitest-environment node
import { expect, test } from 'vitest'
import { buildSave, encode } from './buildSave'
import { readProgress } from './readProgress'

// Every save in this file is invented.
const savedAt = Date.UTC(2026, 0, 2, 3, 4, 5)

const progress = {
  savedAt,
  unlockedQuests: [
    { id: 'KILL_TEST_001', timesCleared: 2 },
    { id: 'KILL_TEST_002', timesCleared: 0 },
  ],
  activeQuests: [{ id: 'KILL_TEST_002', progress: 3, goal: 10 }],
  stamps: [{ floor: 1, offset: 4, stampedAt: 1_700_000_000_000 }],
}

test('keeps the quests, the stamps and the date of the file', async () => {
  expect(await readProgress(await saveFile(invented()))).toEqual(progress)
})

test('drops everything that is not on the list, wherever it is', async () => {
  const save = invented()
  const secret = 'PRIVATE'
  Object.assign(save, { user: { nm: secret, uuid: secret }, diedchara: [secret] })
  Object.assign(save.soul, { owner: secret })
  Object.assign(save.soul.quest, { owner: secret })
  Object.assign(save.soul.quest.user[0], { owner: secret })
  Object.assign(save.soul.quest.ord[0], { owner: secret })
  Object.assign(save.floor.stamp, { owner: secret })
  Object.assign(save.floor.stamp.stamps[0], { owner: secret })

  // Exactly the same result as a save without any of that data.
  expect(await readProgress(await saveFile(save))).toEqual(progress)
})

test('accepts lists written as objects, even when empty', async () => {
  const save = invented()
  const file = await saveFile({
    soul: { quest: { user: { ...save.soul.quest.user }, ord: {} } },
    floor: { stamp: { stamps: {} } },
  })

  expect(await readProgress(file)).toEqual({
    ...progress,
    activeQuests: [],
    stamps: [],
  })
})

test('rejects a save where something it needs is missing', async () => {
  const withoutQuests = { ...invented(), soul: {} }
  const withoutStamps = { ...invented(), floor: {} }
  const withoutTimesCleared = invented()
  Reflect.deleteProperty(withoutTimesCleared.soul.quest.user[0], 'clrcnt')

  await expectUnexpected(withoutQuests)
  await expectUnexpected(withoutStamps)
  await expectUnexpected(withoutTimesCleared)
  await expectUnexpected(null)
})

test('rejects text where it expects a number or a quest id', async () => {
  const textAsNumber = invented()
  Object.assign(textAsNumber.floor.stamp.stamps[0], { offset: 'Senpai' })
  const nameAsId = invented()
  nameAsId.soul.quest.ord[0].qid = 'Invented Senpai'

  await expectUnexpected(textAsNumber)
  await expectUnexpected(nameAsId)
})

test('passes on the problem of a file that is not a save', async () => {
  const file = new File(['not a save'], 'photo.png')

  await expect(readProgress(file)).rejects.toMatchObject({
    problem: 'not-a-save',
  })
})

/** The part of a save that the app reads, in the game's own words. */
function invented() {
  return {
    soul: {
      quest: {
        user: [
          { qid: 'KILL_TEST_001', ordcnt: 2, clrcnt: 2 },
          { qid: 'KILL_TEST_002', ordcnt: 1, clrcnt: 0 },
        ],
        ord: [{ qid: 'KILL_TEST_002', prgnow: 3, prgmax: 10 }],
      },
    },
    floor: { stamp: { stamps: [{ idx: 0, offset: 4, created: 1_700_000_000 }] } },
  }
}

async function saveFile(content: unknown) {
  const save = await buildSave([encode(JSON.stringify(content))])
  return new File([save], 'brggame.sav', { lastModified: savedAt })
}

async function expectUnexpected(content: unknown) {
  await expect(readProgress(await saveFile(content))).rejects.toMatchObject({
    name: 'SaveError',
    problem: 'unexpected-content',
  })
}
