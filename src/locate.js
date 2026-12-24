// Finds every quotation in the story, and says what is wrong with any that can't be found.

/** The story's own turning points, by the words that open them. */
const LANDMARKS = {
  unmasked: 'That moment, across the long-benighted mind of Captain Delano',
  oath: 'I, DON JOSE DE ABOS AND PADILLA',
  oathEnds: 'If the Deposition have served as the key',
}

const TOLD_AS = ['himself', 'others', 'story']
const WITNESSES = ['oath', 'after', 'narrator']
const BASES = ['stated', 'inferred']
const FIELDS = ['id', 'title', 'seen', 'told', 'told_as', 'so', 'witness', 'basis', 'note']

export function landmarks(story) {
  return Object.fromEntries(
    Object.entries(LANDMARKS).map(([name, words]) => {
      const at = story.findIndex((p) => p.text.startsWith(words))
      if (at < 0) throw new Error(`The story has no paragraph that begins "${words}"`)
      return [name, at]
    }),
  )
}

function places(story, quote) {
  const found = []
  story.forEach(({ text }, paragraph) => {
    for (let at = text.indexOf(quote); at >= 0; at = text.indexOf(quote, at + 1)) {
      found.push({ paragraph, start: at, end: at + quote.length, quote })
    }
  })
  return found
}

export function locate(story, readings) {
  const marks = landmarks(story)
  const problems = []
  const ids = new Set()

  const located = readings.map((reading, index) => {
    const name = reading.id ?? `entry ${index + 1}`
    const wrong = (what) => problems.push(`${name}: ${what}`)
    const find = (field, quote) => {
      if (typeof quote !== 'string' || !quote.trim()) return wrong(`${field} is blank`)
      const found = places(story, quote)
      if (found.length === 1) return found[0]
      return wrong(`${field} is found ${found.length} times, not once: "${quote}"`)
    }

    if (!reading.id) wrong('has no id')
    else if (ids.has(reading.id)) wrong('id is used twice')
    ids.add(reading.id)
    for (const key of Object.keys(reading)) if (!FIELDS.includes(key)) wrong(`unknown field "${key}"`)
    if (!reading.title) wrong('has no title')
    if (!reading.note) wrong('has no note')
    if (!BASES.includes(reading.basis)) wrong(`basis must be ${BASES.join(' or ')}`)
    if (!WITNESSES.includes(reading.witness)) wrong(`witness must be ${WITNESSES.join(', ')}`)
    if (Boolean(reading.told) !== Boolean(reading.told_as)) wrong('told and told_as go together')
    if (reading.told && !TOLD_AS.includes(reading.told_as)) wrong(`told_as must be ${TOLD_AS.join(', ')}`)

    const seen = find('seen', reading.seen)
    if (seen && seen.paragraph >= marks.unmasked) wrong('seen comes after the disguise has fallen')
    const told = reading.told ? find('told', reading.told) : undefined
    const answers = Array.isArray(reading.so) && reading.so.length ? reading.so : []
    if (!answers.length) wrong('so needs at least one quotation')
    const so = answers.map((quote) => find('so', quote))
    for (const place of so) {
      if (!place) continue
      const sworn = place.paragraph >= marks.oath && place.paragraph < marks.oathEnds
      if (place.paragraph < marks.unmasked) wrong('so must come after the disguise has fallen')
      if (sworn !== (reading.witness === 'oath')) wrong('witness does not match where so is found')
    }
    return { ...reading, seen, told, so }
  })

  const order = located.filter((r) => r.seen)
  order.forEach((reading, i) => {
    const before = order[i - 1]
    if (!before) return
    const a = before.seen
    const b = reading.seen
    if (b.paragraph < a.paragraph || (b.paragraph === a.paragraph && b.start < a.end)) {
      problems.push(`${reading.id}: comes before the end of ${before.id} in the story, so list it earlier`)
    }
  })
  return { readings: located, problems }
}
