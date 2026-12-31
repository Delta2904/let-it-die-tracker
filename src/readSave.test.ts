// @vitest-environment node
import { expect, test } from 'vitest'
import { readSave, SaveError } from './readSave'

// Every save in this file is invented.
const content = { player: 'Invented Senpai', quests: [{ qid: 1, clrcnt: 2 }] }

test('reads a save split into several blocks', async () => {
  const text = encode(JSON.stringify(content))
  const save = await buildSave([text.slice(0, 20), text.slice(20)])

  expect(await readSave(save)).toEqual(content)
})

test('keeps a letter that was split between two blocks', async () => {
  const text = encode('{"name":"ñ"}')
  const middleOfLetter = text.indexOf(0xc3) + 1
  const save = await buildSave([
    text.slice(0, middleOfLetter),
    text.slice(middleOfLetter),
  ])

  expect(await readSave(save)).toEqual({ name: 'ñ' })
})

test('leaves the bytes of the file as they were', async () => {
  const save = await validSave()
  const before = save.slice(0)

  await readSave(save)

  expect(new Uint8Array(save)).toEqual(new Uint8Array(before))
})

test('rejects a file that is not a save', async () => {
  await expectProblem(encode('SQLite format 3\0 and more').buffer, 'not-a-save')
  await expectProblem(new ArrayBuffer(0), 'not-a-save')
})

test('rejects a version it does not know', async () => {
  const save = await validSave()
  new DataView(save).setUint32(4, 3, true)

  await expectProblem(save, 'unsupported-version')
})

test('rejects a save cut at any point', async () => {
  const save = await validSave()

  for (let size = 4; size < save.byteLength; size++) {
    await expectProblem(save.slice(0, size), 'incomplete')
  }
})

test('rejects a save whose total size does not match', async () => {
  const save = await validSave()
  const view = new DataView(save)
  view.setUint32(8, view.getUint32(8, true) + 1, true)

  await expectProblem(save, 'incomplete')
})

test('rejects a block whose size does not match', async () => {
  const save = await validSave()
  const view = new DataView(save)
  // Both sizes change together, so only the check of the block can notice.
  view.setUint32(8, view.getUint32(8, true) + 1, true)
  view.setUint32(16, view.getUint32(16, true) + 1, true)

  await expectProblem(save, 'incomplete')
})

test('rejects a block with damaged data', async () => {
  const save = await validSave()
  const bytes = new Uint8Array(save)
  // The last byte of the block belongs to the checksum of its data.
  bytes[bytes.length - 5] ^= 0xff

  await expectProblem(save, 'incomplete')
})

test('rejects a save without its end mark', async () => {
  const save = await validSave()
  const view = new DataView(save)
  view.setUint32(save.byteLength - 4, 1, true)

  await expectProblem(save, 'incomplete')
})

test('rejects text with invalid characters', async () => {
  const notUtf8 = Uint8Array.of(0x22, 0xff, 0x22)
  const controlCharacter = encode('{"name":"a\u0001b"}')

  await expectProblem(await buildSave([notUtf8]), 'invalid-text')
  await expectProblem(await buildSave([controlCharacter]), 'invalid-text')
})

test('does not repeat the content of the save in the error', async () => {
  const save = await buildSave([encode('{"name":"Invented Senpai"')])

  const error = await readSave(save).catch((reason: unknown) => reason)

  expect(error).toBeInstanceOf(SaveError)
  expect(String(error)).not.toContain('Senpai')
  expect((error as SaveError).cause).toBeUndefined()
})

async function expectProblem(file: ArrayBuffer, problem: string) {
  await expect(readSave(file)).rejects.toMatchObject({
    name: 'SaveError',
    problem,
  })
}

function encode(text: string) {
  return new TextEncoder().encode(text)
}

function validSave() {
  return buildSave([encode(JSON.stringify(content))])
}

/** Builds a file with the same layout as a save, one block per piece. */
async function buildSave(pieces: Uint8Array<ArrayBuffer>[]) {
  const totalSize = pieces.reduce((sum, piece) => sum + piece.length, 0)
  const parts: BlobPart[] = [
    'BRG\0',
    numberBytes(2),
    numberBytes(totalSize),
    'ZLIB',
  ]
  for (const piece of pieces) {
    const data = await compress(piece)
    parts.push(numberBytes(piece.length), numberBytes(data.byteLength), data)
  }
  parts.push(numberBytes(0))
  return new Blob(parts).arrayBuffer()
}

function numberBytes(value: number) {
  const bytes = new ArrayBuffer(4)
  new DataView(bytes).setUint32(0, value, true)
  return bytes
}

function compress(data: Uint8Array<ArrayBuffer>) {
  const stream = new Blob([data])
    .stream()
    .pipeThrough(new CompressionStream('deflate'))
  return new Response(stream).arrayBuffer()
}
