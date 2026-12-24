import { useEffect, useRef } from 'react'
import { readings, stageOf } from './book.js'

const TOLD = { himself: 'How he took it', others: 'He was told', story: 'The story suggests' }
const WITNESS = {
  oath: 'Don Benito, under oath',
  after: 'Don Benito, afterwards',
  narrator: 'The story itself',
}
const BASIS = {
  stated: 'The book itself joins these two passages.',
  inferred: 'An inference: the book gives both passages, but leaves you to join them.',
}

const cased = (words) => words.replace(/^[“‘]?[a-z]/, (s) => s.toUpperCase())

/** One line of the log: what was seen, how it was explained, what was so, and who says it. */
export function Entry({ reading, turn, source, onGo, onSource, onBack, onClose }) {
  const heading = useRef(null)
  const page = useRef(null)
  const index = readings.indexOf(reading)
  useEffect(() => {
    heading.current.focus({ preventScroll: true })
    page.current.scrollTop = 0
  }, [reading, turn])

  const step = (by) => readings[index + by] && onGo(readings[index + by].id)
  return (
    <aside className="entry" ref={page} role="dialog" aria-labelledby="entry-title">
      <header>
        <p className="when">
          {stageOf(reading.seen.paragraph).hour} <span>{index + 1} of {readings.length}</span>
        </p>
        <button className="close" onClick={onClose} aria-label="Close the entry">×</button>
        <h2 id="entry-title" tabIndex={-1} ref={heading}>{reading.title}</h2>
      </header>
      <dl>
        <div>
          <dt>He saw</dt>
          <dd>{cased(reading.seen.quote)}</dd>
        </div>
        {reading.told && (
          <div>
            <dt>{TOLD[reading.told_as]}</dt>
            <dd>{cased(reading.told.quote)}</dd>
          </div>
        )}
        <div className="so">
          <dt>It was so</dt>
          <dd>
            {reading.so.map((place, i) => (
              <div key={i} className="answer">
                <p>{cased(place.quote)}</p>
                {source === i ? (
                  <button onClick={onBack}>Back to the moment</button>
                ) : (
                  <button onClick={() => onSource(i)}>
                    Read it in its place<span className="sr">: {place.quote}</span>
                  </button>
                )}
              </div>
            ))}
          </dd>
        </div>
        <div>
          <dt>On whose word</dt>
          <dd>{WITNESS[reading.witness]}</dd>
        </div>
      </dl>
      <p className="note">{reading.note}</p>
      <p className="basis">{BASIS[reading.basis]}</p>
      <footer>
        <button onClick={() => step(-1)} disabled={index === 0}>Earlier</button>
        <button onClick={() => step(1)} disabled={index === readings.length - 1}>Later</button>
      </footer>
    </aside>
  )
}
