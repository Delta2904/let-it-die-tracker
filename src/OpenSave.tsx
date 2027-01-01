import { Fragment, useEffect, useRef, useState } from 'react'
import { DropFrame } from './DropFrame'
import { countCleared } from './quests'
import { readProgress, type Progress } from './readProgress'
import { SaveError, type SaveProblem } from './readSave'

type Problem = SaveProblem | 'backup' | 'several-files' | 'unreadable'

const NEEDS_UPDATE =
  'The game may have changed. This app needs an update to read this save.'

/** Every notice says what happened and what to do. */
const NOTICES: Record<Problem, string> = {
  backup: 'That is the backup, brggame.bak. Pick brggame.sav, in the same folder.',
  'not-a-save': 'That is not a Let It Die save. Pick brggame.sav.',
  incomplete:
    'This save is incomplete. The game may still be saving: wait a moment and pick it again.',
  'invalid-text':
    "This save has damaged text, so it can't be opened. Let the game save again, then pick it.",
  'unsupported-version': NEEDS_UPDATE,
  'unexpected-content': NEEDS_UPDATE,
  unreadable: 'The file could not be read. Pick it again.',
  'several-files': 'Drop one file at a time.',
}

const SAVE_PATH = [
  '...',
  'steamapps',
  'common',
  'LET IT DIE',
  'Savedata',
  '<your 17-digit Steam ID>',
  'brggame.sav',
]

export function OpenSave() {
  const [progress, setProgress] = useState<Progress | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  async function open(files: File[]) {
    // Nothing was picked, or something that is not a file was dropped.
    if (files.length === 0) return

    try {
      setProgress(await readOne(files))
      setProblem(null)
    } catch (error) {
      // The figures already on the page stay.
      setProblem(getProblem(error))
    }
  }

  // The whole window takes the file. Without this, the browser would open it.
  useEffect(() => {
    function enter(event: DragEvent) {
      // Dragged text and links have no files.
      if (event.dataTransfer?.types.includes('Files')) setDragging(true)
    }
    function leave(event: DragEvent) {
      // Without a next element, the file left the window.
      if (event.relatedTarget === null) setDragging(false)
    }
    function allowDrop(event: DragEvent) {
      event.preventDefault()
    }
    function drop(event: DragEvent) {
      event.preventDefault()
      setDragging(false)
      void open(Array.from(event.dataTransfer?.files ?? []))
    }

    window.addEventListener('dragenter', enter)
    window.addEventListener('dragleave', leave)
    window.addEventListener('dragover', allowDrop)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('dragover', allowDrop)
      window.removeEventListener('drop', drop)
    }
  }, [])

  function pick(input: HTMLInputElement) {
    const files = Array.from(input.files ?? [])
    // Lets the browser report the same file again after the player plays.
    input.value = ''
    void open(files)
  }

  return (
    <main>
      <h1>Open your save</h1>
      <ol>
        <li>
          In Steam, right-click LET IT DIE, choose Manage, then Browse local
          files.
        </li>
        <li>Open Savedata, then the folder named with your 17-digit Steam ID.</li>
        <li>Drag brggame.sav onto this page, or choose it with the button.</li>
      </ol>

      <section className="file">
        <div>
          <h2>brggame.sav</h2>
          <p>Your progress. Pick it again after you play.</p>
          <p className="path">
            {SAVE_PATH.map((name, index) => (
              <Fragment key={name}>
                {index > 0 && (
                  <>
                    \<wbr />
                  </>
                )}
                {name}
              </Fragment>
            ))}
          </p>
          {problem && (
            <p className="notice" role="alert">
              {NOTICES[problem]}
            </p>
          )}
          {progress && <Summary progress={progress} />}
        </div>
        <button type="button" onClick={() => fileInput.current?.click()}>
          Choose your save
        </button>
        <input
          ref={fileInput}
          type="file"
          hidden
          onChange={(event) => pick(event.currentTarget)}
        />
      </section>

      <p className="privacy">
        Your save stays on your computer. This page can't change it.
      </p>

      {dragging && <DropFrame />}
    </main>
  )
}

/** Provisional: the Quests and Stamps pages will take its place. */
function Summary({ progress }: { progress: Progress }) {
  const savedAt = new Date(progress.savedAt).toLocaleString('en-US', {
    dateStyle: 'long',
    timeStyle: 'short',
  })

  return (
    <p className="summary" role="status">
      {countCleared(progress.unlockedQuests)} cleared,{' '}
      {progress.activeQuests.length} active, {progress.stamps.length} stamps.
      Save from {savedAt}.
    </p>
  )
}

class PickError extends Error {
  readonly problem: Problem

  constructor(problem: Problem) {
    super(problem)
    this.problem = problem
  }
}

async function readOne(files: File[]): Promise<Progress> {
  if (files.length > 1) throw new PickError('several-files')
  if (files[0].name.toLowerCase().endsWith('.bak')) throw new PickError('backup')
  return readProgress(files[0])
}

function getProblem(error: unknown): Problem {
  if (error instanceof SaveError || error instanceof PickError) {
    return error.problem
  }
  // The browser could not read the file: it was moved, deleted or is a folder.
  return 'unreadable'
}
