import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { readings, stageOf, story } from './book.js'
import { Entry } from './Entry.jsx'
import { Log } from './Log.jsx'
import morning from './plates/morning.webp?inline'
import night from './plates/night.webp?inline'
import { Bells, Story } from './Story.jsx'

const KEY = 'benito-cereno'
const GROUND = { first: '#cdd0cb', second: '#10171c' }
const GAP = 12 // clear space left between the bar and whatever is brought under it

const recall = () => {
  try {
    const { watch, paragraph } = JSON.parse(localStorage.getItem(KEY)) ?? {}
    return {
      watch: watch === 'second' ? 'second' : 'first',
      paragraph: Number.isInteger(paragraph) && story[paragraph] ? paragraph : 0,
    }
  } catch {
    return { watch: 'first', paragraph: 0 }
  }
}

const barHeight = () => document.querySelector('.bar').offsetHeight
const element = (paragraph) => document.querySelector(`[data-p="${paragraph}"]`)

/** The first paragraph still showing under the bar, or undefined above the story. */
function showing() {
  if ((element(0)?.getBoundingClientRect().top ?? 0) > window.innerHeight / 2) return undefined
  const line = barHeight() + GAP + 4
  let low = 0
  let high = story.length - 1
  while (low < high) {
    const middle = (low + high) >> 1
    if (element(middle).getBoundingClientRect().bottom > line) high = middle
    else low = middle + 1
  }
  return low
}

/** Brings something to the upper part of what the bar and the entry leave clear. */
function bring(target, { share = 0.25 } = {}) {
  if (!target) return
  const entry = document.querySelector('.entry')?.getBoundingClientRect()
  const { top, bottom, right } = target.getBoundingClientRect()
  const floor = entry && entry.left < right ? entry.top : window.innerHeight
  const bar = barHeight()
  if (share && top > bar + GAP && bottom < floor - 24) return
  const by = top - bar - Math.max(GAP, (floor - bar) * share)
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  window.scrollBy({ top: by, behavior: calm || Math.abs(by) > window.innerHeight * 2 ? 'instant' : 'smooth' })
}

function focus(target) {
  target.tabIndex = -1
  target.focus({ preventScroll: true })
}

export function App() {
  const [kept] = useState(recall)
  const [watch, setWatch] = useState(kept.watch)
  const [place, setPlace] = useState(kept.paragraph) // where the reading has got to
  const [current, setCurrent] = useState() // the paragraph now showing
  const [open, setOpen] = useState() // the id of the open entry
  const [source, setSource] = useState() // which of its answers is being read in place
  const [turn, setTurn] = useState(0) // counts requests, so that asking twice for one entry works twice
  const [log, setLog] = useState(false)
  const anchor = useRef(null)
  const opener = useRef(null)
  const strayed = useRef(false)
  const second = watch === 'second'
  const reading = readings.find((r) => r.id === open)

  const marks = useMemo(() => {
    const map = new Map()
    if (second) for (const r of readings) map.set(r.seen.paragraph, [...(map.get(r.seen.paragraph) ?? []), r])
    return map
  }, [second])

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ watch, paragraph: place }))
    } catch {
      // Private windows may refuse; the page works without it.
    }
  }, [watch, place])

  // Following an answer is a glance ahead, so it does not move the reader's place.
  const away = source !== undefined
  // Nor does passing through on the way elsewhere: a place counts after a second's stay.
  useEffect(() => {
    let frame
    let stay
    const look = () => {
      frame = undefined
      const at = showing()
      setCurrent(at)
      clearTimeout(stay)
      if (at !== undefined && !away) stay = setTimeout(() => setPlace(at), 1000)
    }
    const queue = () => (frame ??= requestAnimationFrame(look))
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(stay)
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
    }
  }, [away])

  const change = (to) => {
    const at = away ? reading.seen.paragraph : showing()
    anchor.current = at === undefined ? null : { at, top: away ? barHeight() + GAP : element(at).getBoundingClientRect().top }
    setOpen(undefined)
    setSource(undefined)
    setWatch(to)
  }

  // The same line stays under the reader's eye when the watch changes.
  useLayoutEffect(() => {
    document.documentElement.dataset.watch = watch
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', GROUND[watch])
    if (!anchor.current) return
    const { at, top } = anchor.current
    anchor.current = null
    window.scrollBy({ top: element(at).getBoundingClientRect().top - top, behavior: 'instant' })
  }, [watch])

  const show = useCallback((id) => {
    opener.current = id
    setSource(undefined)
    setOpen(id)
    setTurn((n) => n + 1)
  }, [])

  const close = useCallback(() => {
    strayed.current = away
    setOpen(undefined)
    setSource(undefined)
  }, [away])

  // When an entry opens, moves or points elsewhere, bring its passage into view.
  useLayoutEffect(() => {
    if (open) bring(document.getElementById(away ? 'source' : `mark-${open}`))
  }, [open, source, away, turn])

  // When it closes, give the keyboard back to the phrase that opened it.
  useEffect(() => {
    if (open || !opener.current) return
    const mark = document.getElementById(`mark-${opener.current}`)
    if (strayed.current) bring(mark)
    mark?.focus({ preventScroll: true })
    opener.current = null
    strayed.current = false
  }, [open])

  useEffect(() => {
    if (!open || log) return undefined
    const key = (event) => event.key === 'Escape' && close()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open, log, close])

  const goTo = (paragraph) => {
    close()
    opener.current = null
    const target = element(paragraph)
    const opening = !target.previousElementSibling
    bring(opening ? target.closest('.stage') : target, { share: 0 })
    focus(opening ? target.closest('.stage').querySelector('h2') : target)
  }

  const again = () => {
    change('second')
    anchor.current = null
    setPlace(0)
    window.scrollTo({ top: 0, behavior: 'instant' })
    focus(document.querySelector('h1'))
  }

  const stage = current === undefined ? undefined : stageOf(current)
  const picker = (
    <div className="picker" role="group" aria-label="Watch">
      <button aria-pressed={!second} onClick={() => second && change('first')}>First<span> watch</span></button>
      <button aria-pressed={second} onClick={() => !second && change('second')}>Second<span> watch</span></button>
    </div>
  )

  return (
    <>
      <div className="bar" data-shown={stage !== undefined} inert={stage === undefined}>
        <button className="now" onClick={() => setLog(true)} aria-label={`${second ? 'Open the log' : 'See the hours'}. Now: ${stage?.hour ?? ''}`}>
          <b>{second ? 'The log' : 'The hours'}</b>
          <span>{stage?.hour}</span>
          <Bells count={stage?.bells} />
        </button>
        {picker}
      </div>

      <main className={reading ? 'reading' : undefined}>
        <header className="title">
          <div className="plate" role="img" aria-label={second
            ? 'Engraving: the same bow by moonlight. The canvas is gone, and a human skeleton is riveted there, one arm stretched over the water.'
            : 'Engraving: the bow of a weathered ship, the San Dominick, on a gray morning. Something at the bow is wrapped in canvas, over the words “Seguid vuestro jefe”.'}
          >
            <i style={{ '--plate': `url(${morning})` }} data-on={!second} />
            <i style={{ '--plate': `url(${night})` }} data-on={second} />
          </div>
          <h1>Benito Cereno</h1>
          <p className="by">by Herman Melville</p>
          <p className="twice">to be read twice</p>
          <div className="watches" role="group" aria-label="Choose a watch">
            <button aria-pressed={!second} onClick={() => second && change('first')}>
              <b>The first watch</b>
              <span>The story as it was printed, with nothing pointed out. Start here if you don’t know how it ends.</span>
            </button>
            <button aria-pressed={second} onClick={() => !second && change('second')}>
              <b>The second watch</b>
              <span>The same words, with the hidden meaning of the day marked. It gives away everything.</span>
            </button>
          </div>
          <p className="aboard">
            <button className="go" onClick={() => goTo(place)}>
              {place > 0 ? `Go on from ${stageOf(place).hour === 'Lima' ? 'Lima' : stageOf(place).hour.toLowerCase()}` : 'Go aboard'}
            </button>
            {place > 0 && <button className="over" onClick={() => goTo(0)}>Start from the beginning</button>}
          </p>
          <p className="caution">First printed in 1855. Its language about race is of that time, and is kept as printed. The hours in the margin are added.</p>
        </header>

        <Story marks={marks} open={open} source={away ? reading?.so[source] : undefined} onOpen={show} />

        <footer className="end">
          {second ? (
            <>
              <h2>What the log leaves out</h2>
              <p>Everything set against the marks rests on Don Benito’s oath, Don Benito’s talk, or the teller of the tale. One account is missing. Of Babo, who led the revolt and wrote every part in the play, the story says:</p>
              <blockquote>Seeing all was over, he uttered no sound, and could not be forced to.</blockquote>
              <p>The court took no statement from him that the book lets us read. This second reading is still only one side’s.</p>
              <button className="go" onClick={() => setLog(true)}>Open the log</button>
            </>
          ) : (
            <>
              <h2>Now go aboard again</h2>
              <p>You know what Captain Delano didn’t. The second watch is the same story, word for word, with the places marked where the truth was in front of him.</p>
              <button className="go" onClick={again}>Stand the second watch</button>
            </>
          )}
        </footer>
      </main>

      {reading && (
        <Entry
          reading={reading}
          turn={turn}
          source={source}
          onGo={show}
          onSource={setSource}
          onBack={() => setSource(undefined)}
          onClose={close}
        />
      )}
      {log && (
        <Log
          second={second}
          onClose={() => setLog(false)}
          onStage={(s) => {
            flushSync(() => setLog(false)) // nothing behind an open dialog can take the keyboard
            goTo(s.start)
          }}
          onReading={(id) => {
            setLog(false)
            show(id)
          }}
        />
      )}
    </>
  )
}
