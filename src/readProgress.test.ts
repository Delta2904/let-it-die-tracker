// @vitest-environment node
import { expect, test } from 'vitest'
import { buildSaveFile, inventedContent, savedAt } from './buildSave.testHelper'
import { readProgress } from './readProgress'

// Every save in this file is invented.
const progress = {
  savedAt,
  unlockedQuests: [
    { id: 'KILL_TEST_001', timesCleared: 2 },
    { id: 'KILL_TEST_002', timesCleared: 0 },
  ],
  activeQuests: [{ id: 'KILL_TEST_002', progress: 3, goal: 10 }],
  stamps: [{ floor: 1, offset: 4, stampedAt: 1_700_000_000_000 }],
}

test('keeps the quests, the stamps and the time of the save', async () => {
  expect(await readProgress(await buildSaveFile(inventedContent()))).toEqual(progress)
})

test('uses the time of the save, not the date of the file', async () => {
  const downloaded = await buildSaveFile(inventedContent(), savedAt + 86_400_000)

  expect((await readProgress(downloaded)).savedAt).toBe(savedAt)
})

test('drops everything that is not on the list, wherever it is', async () => {
  const save = inventedContent()
  const secret = 'PRIVATE'
  Object.assign(save, { diedchara: [secret] })
  // Next to the time of the save.
  Object.assign(save.user, { nm: secret, uuid: secret })
  Object.assign(save.soul, { owner: secret })
  Object.assign(save.soul.quest, { owner: secret })
  Object.assign(save.soul.quest.user[0], { owner: secret })
  Object.assign(save.soul.quest.ord[0], { owner: secret })
  Object.assign(save.floor.stamp, { owner: secret })
  Object.assign(save.floor.stamp.stamps[0], { owner: secret })

  // Exactly the same result as a save without any of that data.
  expect(await readProgress(await buildSaveFile(save))).toEqual(progress)
})

test('accepts lists written as objects, even when empty', async () => {
  const save = inventedContent()
  const file = await buildSaveFile({
    ...save,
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
  const withoutQuests = { ...inventedContent(), soul: {} }
  const withoutStamps = { ...inventedContent(), floor: {} }
  const withoutTime = { ...inventedContent(), user: {} }
  const withoutTimesCleared = inventedContent()
  Reflect.deleteProperty(withoutTimesCleared.soul.quest.user[0], 'clrcnt')

  await expectUnexpected(withoutQuests)
  await expectUnexpected(withoutStamps)
  await expectUnexpected(withoutTime)
  await expectUnexpected(withoutTimesCleared)
  await expectUnexpected(null)
})

test('rejects text where it expects a number or a quest id', async () => {
  const textAsNumber = inventedContent()
  Object.assign(textAsNumber.floor.stamp.stamps[0], { offset: 'Senpai' })
  const nameAsId = inventedContent()
  nameAsId.soul.quest.ord[0].qid = 'Invented Senpai'

  await expectUnexpected(textAsNumber)
  await expectUnexpected(nameAsId)
})

async function expectUnexpected(content: unknown) {
  await expect(readProgress(await buildSaveFile(content))).rejects.toMatchObject({
    name: 'SaveError',
    problem: 'unexpected-content',
  })
}
