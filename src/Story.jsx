import { Fragment, memo } from 'react'
import { stages, story } from './book.js'
import { pieces } from './pieces.js'

const NONE = []

/** Strokes of the bell, struck in pairs. */
export function Bells({ count }) {
  if (!count) return null
  return (
    <span className="bells" role="img" aria-label={count === 1 ? 'one bell' : `${count} bells`}>
      {Array.from({ length: Math.ceil(count / 2) }, (_, i) => (
        <span key={i}>{i * 2 + 1 < count ? '●●' : '●'}</span>
      ))}
    </span>
  )
}

const Runs = ({ runs }) =>
  runs.map((run, i) => (run.italic ? <em key={i}>{run.text}</em> : <Fragment key={i}>{run.text}</Fragment>))

const Paragraph = memo(function Paragraph({ index, marks, open, source, onOpen }) {
  const all = source ? [...marks.map((r) => ({ ...r.seen, reading: r })), source] : marks.map((r) => ({ ...r.seen, reading: r }))
  return (
    <p data-p={index}>
      {pieces(story[index], all).map(({ mark, runs }, i) => {
        if (!mark) return <Runs key={i} runs={runs} />
        if (!mark.reading) {
          return (
            <mark key={i} id="source">
              <Runs runs={runs} />
            </mark>
          )
        }
        const { id } = mark.reading
        // A span, because a real button cannot break across lines.
        return (
          <span
            key={i}
            id={`mark-${id}`}
            className="moment"
            role="button"
            tabIndex={0}
            aria-expanded={open === id}
            onClick={() => onOpen(id)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              onOpen(id)
            }}
          >
            <Runs runs={runs} />
          </span>
        )
      })}
    </p>
  )
})

/** `marks` is a map from paragraph to its readings; empty on the first watch. */
export function Story({ marks, open, source, onOpen }) {
  return stages.map((stage, n) => {
    const end = stages[n + 1]?.start ?? story.length
    return (
      <section key={stage.start} className="stage" aria-label={`${stage.hour}: ${stage.label}`}>
        <div className="hour">
          <h2>{stage.hour}</h2>
          <p>{stage.label}</p>
          <Bells count={stage.bells} />
        </div>
        <div className="text">
          {story.slice(stage.start, end).map((_, i) => {
            const index = stage.start + i
            const here = marks.get(index) ?? NONE
            return (
              <Paragraph
                key={index}
                index={index}
                marks={here}
                open={here.some((r) => r.id === open) ? open : undefined}
                source={source?.paragraph === index ? source : undefined}
                onOpen={onOpen}
              />
            )
          })}
        </div>
      </section>
    )
  })
}
