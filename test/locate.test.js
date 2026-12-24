import { expect, test } from 'vitest'
import story from '../data/story.json'
import rawReadings from '../data/readings.yaml'
import { locate } from '../src/locate.js'

const broken = (change) => {
  const copy = structuredClone(rawReadings)
  change(copy)
  return locate(story, copy).problems
}

test('every quotation is in the story, exactly once', () => {
  const { readings, problems } = locate(story, rawReadings)
  expect(problems).toEqual([])
  for (const r of readings) {
    for (const at of [r.seen, r.told, ...r.so].filter(Boolean)) {
      expect(story[at.paragraph].text.slice(at.start, at.end)).toBe(at.quote)
    }
  }
})

test.each([
  ['a quotation that is not in the story', (r) => (r[0].seen = 'canvas wrapped around that part'), 'found 0 times'],
  ['a quotation that is there twice', (r) => (r[0].seen = 'Captain Delano'), 'not once'],
  ['an answer that is not in the story', (r) => (r[0].so[0] = 'he ordered tea'), 'so is found 0 times'],
  ['an answer missing', (r) => (r[0].so = []), 'so needs at least one'],
  ['the wrong witness', (r) => (r[0].witness = 'after'), 'witness does not match'],
  ['no basis', (r) => delete r[0].basis, 'basis must be'],
  ['readings out of order', (r) => r.reverse(), 'list it earlier'],
  ['an id used twice', (r) => (r[1].id = r[0].id), 'id is used twice'],
])('the check reports %s', (_, change, words) => {
  expect(broken(change).join('\n')).toContain(words)
})
