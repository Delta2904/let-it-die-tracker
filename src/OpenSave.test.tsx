import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  buildSave,
  buildSaveFile,
  encode,
  inventedContent,
  savedAt,
} from './buildSave.testHelper'
import { OpenSave } from './OpenSave'
import { readRememberedSave } from './rememberedSave'

// jsdom's files cannot be read as a stream, as browsers do. Node's can.
const node = await vi.importActual<Pick<typeof globalThis, 'Blob' | 'File'>>(
  'node:buffer',
)
vi.stubGlobal('Blob', node.Blob)
vi.stubGlobal('File', node.File)

// Every save in this file is invented.
const summary =
  '1 quests cleared, 1 active, 1 stamps. Save from January 2, 2026 at 3:04 AM.'
const figures = '1 quests cleared, 1 active, 1 stamps.'
const welcome = 'Your last save, from January 2, 2026 at 3:04 AM, is still here.'
const warning =
  "Forget your save? You will have to choose it again. The game's own files stay as they are."
const frameText = 'Drop it anywhere on this page'

beforeEach(() => {
  // Each test starts in a browser with nothing stored.
  vi.stubGlobal('indexedDB', new IDBFactory())
  render(<OpenSave />)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

test('shows the figures and the time of a save picked with the button', async () => {
  pick(await validSave())

  expect(await screen.findByText(summary)).toBeTruthy()
})

test('shows the same for a save dropped on the page', async () => {
  drop(await validSave())

  expect(await screen.findByText(summary)).toBeTruthy()
})

test('asks for brggame.sav when it gets the backup', async () => {
  // A backup has the same layout as a save, so only its name gives it away.
  pick(new File([await validSave()], 'brggame.bak'))

  await expectNotice(
    'That is the backup, brggame.bak. Pick brggame.sav, in the same folder.',
  )
})

test('says when a file is not a save', async () => {
  pick(new File(['an invented photo'], 'photo.png'))

  await expectNotice('That is not a Let It Die save. Pick brggame.sav.')
})

test('says when a save is incomplete', async () => {
  const save = await validSave()
  pick(new File([save.slice(0, save.size - 10)], 'brggame.sav'))

  await expectNotice(
    'This save is incomplete. The game may still be saving: wait a moment and pick it again.',
  )
})

test('says when a save has damaged text', async () => {
  const save = await buildSave([encode('{"name":"a\u0001b"}')])
  pick(new File([save], 'brggame.sav'))

  await expectNotice(
    "This save has damaged text, so it can't be opened. Let the game save again, then pick it.",
  )
})

test('says when the app needs an update to read a save', async () => {
  const needsUpdate =
    'The game may have changed. This app needs an update to read this save.'

  const bytes = await (await validSave()).arrayBuffer()
  new DataView(bytes).setUint32(4, 3, true)
  pick(new File([bytes], 'brggame.sav'))
  await expectNotice(needsUpdate)

  // A good save clears the notice, so the next one can only be new.
  pick(await validSave())
  await screen.findByText(summary)
  pick(await buildSaveFile({ soul: {} }))
  await expectNotice(needsUpdate)
})

test('says when the browser cannot read the file', async () => {
  const moved = await validSave()
  moved.arrayBuffer = () => Promise.reject(new DOMException('', 'NotFoundError'))
  pick(moved)

  await expectNotice('The file could not be read. Pick it again.')
})

test('keeps the figures when the next file is wrong', async () => {
  pick(await validSave())
  await screen.findByText(summary)

  pick(new File(['an invented photo'], 'photo.png'))

  await expectNotice('That is not a Let It Die save. Pick brggame.sav.')
  expect(screen.getByText(summary)).toBeTruthy()
})

test('replaces the notice and the figures when the next file is right', async () => {
  pick(await validSave())
  await screen.findByText(summary)
  pick(new File(['an invented photo'], 'photo.png'))
  await screen.findByRole('alert')

  const later = inventedContent()
  later.soul.quest.user[1].clrcnt = 1
  later.soul.quest.ord = []
  pick(await buildSaveFile(later))

  expect(await screen.findByText(/^2 quests cleared, 0 active, 1 stamps/)).toBeTruthy()
  expect(screen.queryByText(summary)).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('asks for one file when several are dropped', async () => {
  drop(await validSave(), await validSave())

  await expectNotice('Drop one file at a time.')
})

test('shows the frame while a file is over the page', async () => {
  dragFileIn()
  expect(screen.getByText(frameText)).toBeTruthy()

  // Moving over something else on the page is not leaving it.
  dragFileTo(screen.getByRole('main'))
  expect(screen.getByText(frameText)).toBeTruthy()

  dragFileTo(null)
  expect(screen.queryByText(frameText)).toBeNull()

  dragFileIn()
  drop(await validSave())
  expect(screen.queryByText(frameText)).toBeNull()
  expect(await screen.findByText(summary)).toBeTruthy()
})

test('shows no frame when text or a link is dragged', () => {
  fireEvent.dragEnter(document.body, { dataTransfer: { types: ['text/plain'] } })
  expect(screen.queryByText(frameText)).toBeNull()

  fireEvent.dragEnter(document.body, {
    dataTransfer: { types: ['text/uri-list', 'text/html'] },
  })
  expect(screen.queryByText(frameText)).toBeNull()
})

test('shows the steps and nothing to forget when nothing is stored', async () => {
  await expectFirstVisit()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('keeps the steps when a save has just been opened', async () => {
  await openAndRemember(await validSave())

  expect(screen.getByText(summary)).toBeTruthy()
  expect(screen.getByRole('list')).toBeTruthy()
  expect(screen.queryByText(welcome)).toBeNull()
})

test('still has the save after a reload', async () => {
  await openAndRemember(await validSave())
  reload()

  expect(await screen.findByText(welcome)).toBeTruthy()
  // The whole text, so the date is not repeated.
  expect(screen.getByRole('status').textContent).toBe(figures)
  expect(screen.queryByRole('list')).toBeNull()
  expect(forgetButton()).toBeTruthy()
})

test('remembers only the last save opened', async () => {
  await openAndRemember(await validSave())
  const later = inventedContent()
  later.soul.quest.user[1].clrcnt = 1
  pick(await buildSaveFile(later))
  await screen.findByText(/^2 quests cleared/)
  await vi.waitFor(async () => {
    expect((await readRememberedSave())?.unlockedQuests[1].timesCleared).toBe(1)
  })
  reload()

  expect(await screen.findByText(/^2 quests cleared/)).toBeTruthy()
  expect(await readEverythingStored()).toHaveLength(1)
})

test('keeps the last good save after a wrong file', async () => {
  await openAndRemember(await validSave())
  pick(new File(['an invented photo'], 'photo.png'))
  await screen.findByRole('alert')
  reload()

  expect(await screen.findByText(welcome)).toBeTruthy()
  expect(screen.getByText(figures)).toBeTruthy()
})

test('stores nothing but the quests, the stamps and the time', async () => {
  const save = inventedContent()
  const secret = 'PRIVATE'
  Object.assign(save, { diedchara: [secret] })
  Object.assign(save.user, { nm: secret, uuid: secret })
  Object.assign(save.soul.quest.user[0], { owner: secret })
  Object.assign(save.floor.stamp.stamps[0], { owner: secret })
  await openAndRemember(await buildSaveFile(save))

  expect(await readEverythingStored()).toEqual([
    {
      format: 1,
      progress: {
        savedAt,
        unlockedQuests: [
          { id: 'KILL_TEST_001', timesCleared: 2 },
          { id: 'KILL_TEST_002', timesCleared: 0 },
        ],
        activeQuests: [{ id: 'KILL_TEST_002', progress: 3, goal: 10 }],
        stamps: [{ floor: 1, offset: 4, stampedAt: 1_700_000_000_000 }],
      },
    },
  ])
})

test('warns before forgetting the save', async () => {
  await openAndRemember(await validSave())
  fireEvent.click(forgetButton()!)

  expect(screen.getByText(warning)).toBeTruthy()
  expect(screen.getByText(summary)).toBeTruthy()
  expect(await readEverythingStored()).toHaveLength(1)
})

test('changes nothing when the player keeps the save', async () => {
  await openAndRemember(await validSave())
  fireEvent.click(forgetButton()!)
  fireEvent.click(screen.getByRole('button', { name: 'Keep my save' }))

  expect(screen.queryByText(warning)).toBeNull()
  expect(screen.getByText(summary)).toBeTruthy()
  expect(await readEverythingStored()).toHaveLength(1)
})

test('forgets the save once the player confirms', async () => {
  await openAndRemember(await validSave())
  fireEvent.click(forgetButton()!)
  fireEvent.click(forgetButton()!)

  await vi.waitFor(() => expect(screen.queryByText(summary)).toBeNull())
  expect(await readEverythingStored()).toEqual([])
  reload()
  await expectFirstVisit()
})

test('says when the browser cannot remember the save', async () => {
  const cannotRemember =
    "This browser can't remember your save. You will have to choose it again next time."

  // No room left.
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
    throw new DOMException('', 'QuotaExceededError')
  })
  pick(await validSave())
  await expectNotice(cannotRemember)
  expect(screen.getByText(summary)).toBeTruthy()
  expect(forgetButton()).toBeNull()

  // No storage at all.
  vi.stubGlobal('indexedDB', undefined)
  reload()
  await expectFirstVisit()
  expect(screen.queryByRole('alert')).toBeNull()
  pick(await validSave())
  await expectNotice(cannotRemember)
  expect(screen.getByText(summary)).toBeTruthy()
})

test('says when what it remembered cannot be read', async () => {
  await openAndRemember(await validSave())
  const [good] = (await readEverythingStored()) as [{ progress: object }]

  const unreadable = [
    'not a save',
    { ...good, format: 0 },
    { ...good, progress: { ...good.progress, savedAt: 'yesterday' } },
    { ...good, progress: { ...good.progress, stamps: [{ floor: 1 }] } },
  ]
  for (const stored of unreadable) {
    await replaceStored(stored)
    reload()

    await expectNotice(
      "The save this browser remembered can't be read. Choose your save again.",
    )
    await expectFirstVisit()
  }
})

test('says when the browser cannot forget the save', async () => {
  await openAndRemember(await validSave())
  vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementation(() => {
    throw new DOMException('', 'UnknownError')
  })
  fireEvent.click(forgetButton()!)
  fireEvent.click(forgetButton()!)

  expect(
    await screen.findByText('Your save could not be forgotten. Try again.'),
  ).toBeTruthy()
  expect(screen.getByText(summary)).toBeTruthy()
  reload()
  expect(await screen.findByText(welcome)).toBeTruthy()
})

/** Opens a save and waits until the browser has stored it. */
async function openAndRemember(file: File) {
  pick(file)
  await screen.findByRole('button', { name: 'Forget my save' })
}

/** The page starts again, with what the browser has stored. */
function reload() {
  cleanup()
  render(<OpenSave />)
}

function forgetButton() {
  return screen.queryByRole('button', { name: 'Forget my save' })
}

async function expectFirstVisit() {
  expect(await screen.findByRole('list')).toBeTruthy()
  expect(screen.queryByRole('status')).toBeNull()
  expect(forgetButton()).toBeNull()
}

function readEverythingStored(): Promise<unknown[]> {
  return withStored((store) => store.getAll())
}

async function replaceStored(value: unknown) {
  await withStored((store) => store.put(value, 'last-save'))
}

function withStored<T>(action: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const opening = indexedDB.open('let-it-die-tracker')
    opening.onerror = () => reject(opening.error)
    opening.onsuccess = () => {
      const database = opening.result
      const transaction = database.transaction('remembered', 'readwrite')
      const request = action(transaction.objectStore('remembered'))
      transaction.oncomplete = () => {
        database.close()
        resolve(request.result)
      }
    }
  })
}

function validSave() {
  return buildSaveFile(inventedContent())
}

function pick(file: File) {
  const input = document.querySelector('input[type="file"]')!
  fireEvent.change(input, { target: { files: [file] } })
}

function dragFileIn() {
  fireEvent.dragEnter(document.body, { dataTransfer: { types: ['Files'] } })
}

/** Leaves the body for another element, or for outside the window. */
function dragFileTo(next: Element | null) {
  // fireEvent.dragLeave would lose the next element: jsdom has no DragEvent.
  fireEvent(
    document.body,
    new MouseEvent('dragleave', { bubbles: true, relatedTarget: next }),
  )
}

function drop(...files: File[]) {
  fireEvent.drop(document.body, { dataTransfer: { files } })
}

async function expectNotice(text: string) {
  expect((await screen.findByRole('alert')).textContent).toBe(text)
}
