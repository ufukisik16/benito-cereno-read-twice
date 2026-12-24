import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import { locate } from '../src/locate.js'

const read = (path) => readFileSync(new URL(`../data/${path}`, import.meta.url), 'utf8')
const { readings, problems } = locate(JSON.parse(read('story.json')), parse(read('readings.yaml')))
if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\n${problems.length} to fix.`)
  process.exit(1)
}
const stated = readings.filter((r) => r.basis === 'stated').length
console.log(`${readings.length} readings, every quotation found: ${stated} stated, ${readings.length - stated} inferred.`)
