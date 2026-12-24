import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../src/App.jsx'
import { readings, stages, story } from '../src/book.js'
import { pieces } from '../src/pieces.js'

beforeEach(() => {
  localStorage.clear()
  window.scrollBy = vi.fn()
  window.scrollTo = vi.fn()
})
afterEach(cleanup)

const page = () => {
  const view = render(<App />)
  return { ...view, user: userEvent.setup(), words: () => [...view.container.querySelectorAll('[data-p]')].map((p) => p.textContent) }
}
const secondWatch = (user) => user.click(screen.getByRole('button', { name: /The second watch/ }))

test('both watches print the story word for word', async () => {
  const { user, words } = page()
  const printed = story.map((p) => p.text)
  expect(words()).toEqual(printed)
  await secondWatch(user)
  expect(words()).toEqual(printed)
})

test('the first watch marks nothing and names no reading', async () => {
  const { container, user } = page()
  expect(container.querySelectorAll('.moment, mark')).toHaveLength(0)
  await user.click(container.querySelector('.now'))
  const log = container.querySelector('dialog')
  expect(within(log).getAllByRole('row', { hidden: true })).toHaveLength(stages.length)
  expect(log.querySelectorAll('li')).toHaveLength(0)
})

test('the second watch marks every reading, and each opens with its witness', async () => {
  const { container, user } = page()
  await secondWatch(user)
  expect(container.querySelectorAll('.moment')).toHaveLength(readings.length)
  await user.click(container.querySelector('#mark-canvas'))
  const entry = container.querySelector('.entry')
  for (const words of ['The covered bow', 'Canvas wrapped about that part', 'A skeleton, which had been', 'Don Benito, under oath']) {
    expect(entry.textContent).toContain(words)
  }
})

test('an answer can be read in its place, and the reader brought back', async () => {
  const { container, user } = page()
  await secondWatch(user)
  await user.click(container.querySelector('#mark-canvas'))
  await user.click(screen.getAllByRole('button', { name: /Read it in its place/ })[1])
  expect(container.querySelector('mark').textContent).toBe(readings[0].so[1].quote)
  await user.click(screen.getByRole('button', { name: 'Back to the moment' }))
  expect(container.querySelector('mark')).toBeNull()
  expect(container.querySelector('.entry')).not.toBeNull()
})

test('the keyboard opens an entry, and Escape returns to the phrase', async () => {
  const { container, user } = page()
  await secondWatch(user)
  const mark = container.querySelector('#mark-chalk')
  mark.focus()
  await user.keyboard('{Enter}')
  expect(document.activeElement.textContent).toBe('The chalked sentence')
  await user.keyboard('{Escape}')
  expect(container.querySelector('.entry')).toBeNull()
  expect(document.activeElement).toBe(mark)
})

test('the log lists every reading, and choosing one opens it', async () => {
  const { container, user } = page()
  await secondWatch(user)
  await user.click(container.querySelector('.now'))
  const log = container.querySelector('dialog')
  expect(log.querySelectorAll('li')).toHaveLength(readings.length)
  await user.click(within(log).getByRole('button', { name: 'The knot', hidden: true }))
  expect(container.querySelector('dialog')).toBeNull()
  expect(container.querySelector('.entry h2').textContent).toBe('The knot')
})

test('the watch is remembered, and spoiled storage is ignored', async () => {
  const { user, unmount } = page()
  await secondWatch(user)
  unmount()
  expect(page().container.querySelectorAll('.moment').length).toBeGreaterThan(0)
  cleanup()
  localStorage.setItem('benito-cereno', '{nonsense')
  expect(page().container.querySelectorAll('.moment')).toHaveLength(0)
})

test('italics that cross a mark are kept on both sides', () => {
  const out = pieces({ text: 'abcdef', italics: [[1, 4]] }, [{ start: 2, end: 5 }])
  expect(out.map((p) => p.runs.map((r) => (r.italic ? `_${r.text}_` : r.text)).join(''))).toEqual(['a_b_', '_cd_e', 'f'])
})
