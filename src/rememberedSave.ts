// Keeps the last save in this browser, in IndexedDB. It stores only what
// readProgress returns, never the file or anything else from it.

import type { Progress } from './readProgress'

const DATABASE = 'let-it-die-tracker'
const STORE = 'remembered'
const LAST_SAVE = 'last-save'

/** Change it when Progress changes, so older data is not read as if it were new. */
const FORMAT = 1

/** Something is stored, but this version of the app can't read it. */
export class UnreadableError extends Error {}

/** Replaces the save that was remembered before. */
export async function rememberSave(progress: Progress): Promise<void> {
  await withStore('readwrite', (store) =>
    store.put({ format: FORMAT, progress }, LAST_SAVE),
  )
}

/** Returns null if there is nothing stored, or throws an UnreadableError. */
export async function readRememberedSave(): Promise<Progress | null> {
  let stored: unknown
  try {
    stored = await withStore('readonly', (store) => store.get(LAST_SAVE))
  } catch (error) {
    if (error instanceof BlockedError) return null
    throw new UnreadableError()
  }

  if (stored === undefined) return null
  if (
    !isRecord(stored) ||
    stored.format !== FORMAT ||
    !isProgress(stored.progress)
  ) {
    throw new UnreadableError()
  }
  return stored.progress
}

export async function forgetSave(): Promise<void> {
  await withStore('readwrite', (store) => store.delete(LAST_SAVE))
}

/** The browser gives this page no storage, so nothing could be stored before. */
class BlockedError extends Error {}

/** Runs one action and waits until the browser has finished it for good. */
async function withStore<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode)
      const request = action(transaction.objectStore(STORE))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    database.close()
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest
    try {
      request = indexedDB.open(DATABASE, 1)
    } catch {
      reject(new BlockedError())
      return
    }
    // Runs only the first time, when the database does not exist yet.
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(toOpenError(request.error))
  })
}

/** Only a newer version of the app leaves a database that can't be opened. */
function toOpenError(error: DOMException | null): Error {
  return error?.name === 'VersionError' ? error : new BlockedError()
}

function isProgress(value: unknown): value is Progress {
  return (
    isRecord(value) &&
    Number.isSafeInteger(value.savedAt) &&
    isListOf(value.unlockedQuests, ['timesCleared'], ['id']) &&
    isListOf(value.activeQuests, ['progress', 'goal'], ['id']) &&
    isListOf(value.stamps, ['floor', 'offset', 'stampedAt'])
  )
}

function isListOf(value: unknown, numbers: string[], texts: string[] = []) {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        isRecord(item) &&
        numbers.every((name) => Number.isSafeInteger(item[name])) &&
        texts.every((name) => typeof item[name] === 'string'),
    )
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
