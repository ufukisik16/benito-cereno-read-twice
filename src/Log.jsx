import { useEffect, useRef } from 'react'
import { readings, stageOf, stages } from './book.js'
import { Bells } from './Story.jsx'

/** The day by its hours. On the second watch, every reading is entered under its hour. */
export function Log({ second, onStage, onReading, onClose }) {
  const dialog = useRef(null)
  // Closing it as a dialog gives the keyboard back to whatever opened it.
  const close = () => (dialog.current.close ? dialog.current.close() : onClose())
  useEffect(() => {
    dialog.current.showModal?.()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="log"
      open={typeof HTMLDialogElement.prototype.showModal === 'function' ? undefined : true}
      aria-labelledby="log-title"
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && close()}
    >
      <div className="leaf">
        <header>
          <h2 id="log-title">{second ? 'Remarks on board' : 'The hours'}</h2>
          <button className="close" onClick={close} aria-label="Close">×</button>
        </header>
        <table>
          <caption className="sr">{second ? 'Every marked moment, by the hour' : 'The parts of the story, by the hour'}</caption>
          <tbody>
            {stages.map((stage) => (
              <tr key={stage.start}>
                <th scope="row">
                  {stage.hour}
                  <Bells count={stage.bells} />
                </th>
                <td>
                  <button className="part" onClick={() => onStage(stage)}>{stage.label}</button>
                  {second && (
                    <ul>
                      {readings.filter((r) => stageOf(r.seen.paragraph) === stage).map((r) => (
                        <li key={r.id}>
                          <button onClick={() => onReading(r.id)}>{r.title}</button>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </dialog>
  )
}
