import { version } from '../package.json'
import { OpenSave } from './OpenSave'

export function App() {
  return (
    <>
      <header>
        {/* Dragging a picture would look like dragging a file. */}
        <img src="/logo.svg" alt="" draggable={false} />
        <span>Let It Die Tracker</span>
      </header>
      <OpenSave />
      <footer>
        <span>Unofficial fan project by MangoFI</span>
        <span>Version {version}</span>
      </footer>
    </>
  )
}
