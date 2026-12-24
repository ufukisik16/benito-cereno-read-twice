// Writes data/story.json: Benito Cereno as ordered paragraphs, from Project Gutenberg #15859.
import { writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const SOURCE = 'https://www.gutenberg.org/cache/epub/15859/pg15859.txt'
const FINGERPRINT = 'f6fb2d4cc786caf7fa46297b650a16d53379215aab375fab1ef2a4e1b09483e7'

// Slips in the transcription. Everything else is left as Gutenberg has it.
const CORRECTIONS = [['dark-lantern in had', 'dark-lantern in hand']]

const response = await fetch(SOURCE)
if (!response.ok) throw new Error(`Gutenberg answered ${response.status}. Nothing was written.`)
const book = (await response.text()).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')

const from = book.indexOf('In the year 1799, Captain Amasa Delano')
const to = book.indexOf('THE LIGHTNING-ROD MAN.', from)
if (from < 0 || to < 0) throw new Error('The story was not found in the download. Nothing was written.')
let story = book.slice(from, to).trim()

for (const [wrong, right] of CORRECTIONS) {
  if (story.split(wrong).length !== 2) throw new Error(`Expected "${wrong}" once. Nothing was written.`)
  story = story.replace(wrong, right)
}

const paragraphs = story.split(/\n\s*\n/).map((block) => {
  const marked = block.trim().replace(/\s+/g, ' ')
  let text = ''
  let open = -1
  const italics = []
  for (const letter of marked) {
    if (letter !== '_') text += letter
    else if (open < 0) open = text.length
    else {
      italics.push([open, text.length])
      open = -1
    }
  }
  if (open >= 0) throw new Error(`Unclosed italics in: ${marked.slice(0, 60)}`)
  return italics.length ? { text, italics } : { text }
})

const json = `[\n${paragraphs.map((p) => JSON.stringify(p)).join(',\n')}\n]\n`
const fingerprint = createHash('sha256').update(json).digest('hex')
if (process.argv.includes('--fingerprint')) console.log(fingerprint)
else if (fingerprint !== FINGERPRINT) {
  throw new Error('This is not the text the readings were made on. Nothing was written.')
} else {
  writeFileSync(new URL('../data/story.json', import.meta.url), json)
  console.log(`Wrote ${paragraphs.length} paragraphs to data/story.json`)
}
