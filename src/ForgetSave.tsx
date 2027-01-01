import { useState } from 'react'
import { forgetSave } from './rememberedSave'

/** A button that deletes the remembered save, with a warning first. */
export function ForgetSave({ onForgotten }: { onForgotten: () => void }) {
  const [asking, setAsking] = useState(false)
  const [answered, setAnswered] = useState(false)
  const [failed, setFailed] = useState(false)

  async function forget() {
    try {
      await forgetSave()
    } catch {
      setFailed(true)
      return
    }
    onForgotten()
  }

  function keep() {
    setAsking(false)
    setAnswered(true)
    setFailed(false)
  }

  // Each button that takes the place of another also takes the keyboard focus.
  if (!asking) {
    return (
      <button
        type="button"
        className="secondary"
        autoFocus={answered}
        onClick={() => setAsking(true)}
      >
        Forget my save
      </button>
    )
  }

  return (
    <div className="forget">
      <p role="alert">
        Forget your save? You will have to choose it again. The game's own files
        stay as they are.
      </p>
      <div>
        <button type="button" className="secondary" onClick={() => void forget()}>
          Forget my save
        </button>
        <button type="button" autoFocus onClick={keep}>
          Keep my save
        </button>
      </div>
      {failed && (
        <p className="notice" role="alert">
          Your save could not be forgotten. Try again.
        </p>
      )}
    </div>
  )
}
