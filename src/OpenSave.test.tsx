import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { buildSave, buildSaveFile, encode, inventedContent } from './buildSave.testHelper'
import { OpenSave } from './OpenSave'

// jsdom's files cannot be read as a stream, as browsers do. Node's can.
const node = await vi.importActual<Pick<typeof globalThis, 'Blob' | 'File'>>(
  'node:buffer',
)
vi.stubGlobal('Blob', node.Blob)
vi.stubGlobal('File', node.File)

// Every save in this file is invented.
const summary =
  '1 cleared, 1 active, 1 stamps. Save from January 2, 2026 at 3:04 AM.'
const frameText = 'Drop it anywhere on this page'

beforeEach(() => {
  render(<OpenSave />)
})
afterEach(cleanup)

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

  expect(await screen.findByText(/^2 cleared, 0 active, 1 stamps/)).toBeTruthy()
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
