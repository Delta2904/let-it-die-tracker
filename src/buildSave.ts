// Builds invented saves. Only the tests use it.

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
