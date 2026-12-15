import assert from 'node:assert/strict'
import { buildPdf, discoverBook } from '../lib/core.js'

const BOOK_URL = 'https://rust-for-backend-developers.github.io/preface.html'

const discovered = await discoverBook(BOOK_URL, { maxPages: 3 })
console.log('discovery:', JSON.stringify({
  source: discovered.source,
  total: discovered.total,
  truncated: discovered.truncated,
  chapters: discovered.chapters,
}, null, 2))
assert.equal(discovered.source, 'mdbook-toc')
assert.ok(discovered.total >= 80, `expected whole book TOC, got ${discovered.total}`)
assert.equal(discovered.chapters.length, 3)
assert.equal(discovered.chapters[0].url, BOOK_URL)

const single = await buildPdf({
  pages: [{ url: BOOK_URL }],
  kind: 'single',
})
assert.equal(Buffer.from(single.bytes.subarray(0, 5)).toString('latin1'), '%PDF-')
assert.equal(single.pageCount, 1)
assert.equal(single.mergeTool, 'none')
console.log(`single: ${single.bytes.length} bytes, chrome=${single.chrome}`)

const series = await buildPdf({
  pages: discovered.chapters.slice(0, 2),
  kind: 'series',
  totalChapters: discovered.total,
})
assert.equal(Buffer.from(series.bytes.subarray(0, 5)).toString('latin1'), '%PDF-')
assert.equal(series.pageCount, 2)
assert.notEqual(series.mergeTool, 'none')
console.log(`series: ${series.bytes.length} bytes, merge=${series.mergeTool}`)
console.log('ok')
