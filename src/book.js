import rawReadings from '../data/readings.yaml'
import story from '../data/story.json'
import { locate } from './locate.js'

const { readings, problems } = locate(story, rawReadings)
if (problems.length) throw new Error(problems.join('\n'))

/** The stages of the day, by the words that open them. No label may give the plot away. */
const STAGES = [
  ['In the year 1799', 'Dawn', 'A strange sail'],
  ['Climbing the side,', 'Morning', 'On board'],
  ['At this moment, with a dreary', 'Ten o’clock', 'The man in chains', 4],
  ['Left to himself, the American', 'Late morning', 'Among the sailors'],
  ['It was now about noon', 'Noon', 'Waiting for wind', 8],
  ['“Master,” said the servant, discontinuing', 'Half past twelve', 'Shaving-time', 1],
  ['He accosted Don Benito, and they', 'Early afternoon', 'At table'],
  ['Presently the ship’s bell sounded two', 'Two o’clock', 'The breeze', 4],
  ['Before returning to his own vessel', 'Toward six', 'The leave-taking'],
  ['Upon reaching the sealer', 'Nightfall', 'The boats'],
  ['The following extracts, translated', 'Lima', 'The papers'],
  ['If the Deposition have', 'Afterwards', 'The voyage to Lima'],
]

export const stages = STAGES.map(([words, hour, label, bells]) => {
  const start = story.findIndex((p) => p.text.startsWith(words))
  if (start < 0) throw new Error(`The story has no paragraph that begins "${words}"`)
  return { start, hour, label, bells }
})

export const stageOf = (paragraph) => stages.findLast((s) => s.start <= paragraph) ?? stages[0]

export { readings, story }
