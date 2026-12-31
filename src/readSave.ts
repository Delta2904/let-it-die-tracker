// Opens a Let It Die save. It only reads: nothing here can write to a file.
//
// Layout of the file, where every number takes 4 bytes, lowest byte first:
//   "BRG\0" | version | size of all the text | "ZLIB"
//   blocks: size once decompressed | size in the file | compressed data
//   0, which marks the end
// The decompressed blocks, joined in order, are one JSON text in UTF-8.

const SAVE_MARK = 'BRG\0'
const COMPRESSION_MARK = 'ZLIB'
const SUPPORTED_VERSION = 2
const HEADER_SIZE = 16
const BLOCK_HEADER_SIZE = 8
const END_SIZE = 4

export type SaveProblem =
  | 'not-a-save'
  | 'unsupported-version'
  | 'incomplete'
  | 'invalid-text'
  | 'unexpected-content'

/** Says only what kind of problem it was, because a save holds personal data. */
export class SaveError extends Error {
  readonly problem: SaveProblem

  constructor(problem: SaveProblem) {
    super(`The save could not be read: ${problem}`)
    this.name = 'SaveError'
    this.problem = problem
  }
}

/** Returns everything inside the save, or throws a SaveError. */
export async function readSave(file: ArrayBuffer): Promise<unknown> {
  const view = new DataView(file)

  if (!hasMark(file, 0, SAVE_MARK)) throw new SaveError('not-a-save')
  if (file.byteLength < HEADER_SIZE + END_SIZE) throw new SaveError('incomplete')
  if (view.getUint32(4, true) !== SUPPORTED_VERSION) {
    throw new SaveError('unsupported-version')
  }
  if (!hasMark(file, 12, COMPRESSION_MARK)) throw new SaveError('incomplete')

  const expectedSize = view.getUint32(8, true)
  const blocks: ArrayBuffer[] = []
  const end = file.byteLength - END_SIZE
  let position = HEADER_SIZE
  let totalSize = 0

  while (position < end) {
    const dataStart = position + BLOCK_HEADER_SIZE
    if (dataStart > end) throw new SaveError('incomplete')

    const blockSize = view.getUint32(position, true)
    const dataEnd = dataStart + view.getUint32(position + 4, true)
    if (dataEnd > end) throw new SaveError('incomplete')

    const block = await decompress(file.slice(dataStart, dataEnd))
    if (block.byteLength !== blockSize) throw new SaveError('incomplete')

    blocks.push(block)
    totalSize += blockSize
    position = dataEnd
  }

  if (view.getUint32(end, true) !== 0 || totalSize !== expectedSize) {
    throw new SaveError('incomplete')
  }

  return parseText(await new Blob(blocks).arrayBuffer())
}

function hasMark(file: ArrayBuffer, start: number, mark: string): boolean {
  const bytes = new Uint8Array(file).subarray(start, start + mark.length)
  return String.fromCharCode(...bytes) === mark
}

async function decompress(data: ArrayBuffer): Promise<ArrayBuffer> {
  try {
    const stream = new Blob([data])
      .stream()
      .pipeThrough(new DecompressionStream('deflate'))
    return await new Response(stream).arrayBuffer()
  } catch {
    throw new SaveError('incomplete')
  }
}

function parseText(bytes: ArrayBuffer): unknown {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    return JSON.parse(text)
  } catch {
    // The original error is left out on purpose: it can quote part of the save.
    throw new SaveError('invalid-text')
  }
}
