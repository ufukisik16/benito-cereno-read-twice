/**
 * Cuts a paragraph into runs of plain, italic and marked text.
 * Marks must not overlap each other; italics may cross them.
 */
export function pieces({ text, italics = [] }, marks = []) {
  const runs = (start, end) => {
    const cuts = new Set([start, end])
    for (const at of italics.flat()) if (at > start && at < end) cuts.add(at)
    const points = [...cuts].sort((a, b) => a - b)
    return points.slice(1).map((to, i) => ({
      text: text.slice(points[i], to),
      italic: italics.some(([a, b]) => a <= points[i] && to <= b),
    }))
  }
  const out = []
  let at = 0
  for (const mark of [...marks].sort((a, b) => a.start - b.start)) {
    if (mark.start > at) out.push({ runs: runs(at, mark.start) })
    out.push({ mark, runs: runs(mark.start, mark.end) })
    at = mark.end
  }
  if (at < text.length) out.push({ runs: runs(at, text.length) })
  return out
}
