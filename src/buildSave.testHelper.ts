// Builds invented saves. Only the tests use it.

/** When the invented save says the game saved. */
export const savedAt = new Date(2026, 0, 2, 3, 4).getTime()

/** The part of a save that the app reads, in the game's own words. */
export function inventedContent() {
  return {
    user: { modified: savedAt / 1000 },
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

export async function buildSaveFile(content: unknown, lastModified?: number) {
  const save = await buildSave([encode(JSON.stringify(content))])
  return new File([save], 'brggame.sav', { lastModified })
}

/** Builds a file with the same layout as a save, one block per piece. */
export async function buildSave(pieces: Uint8Array<ArrayBuffer>[]) {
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

export function encode(text: string) {
  return new TextEncoder().encode(text)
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
