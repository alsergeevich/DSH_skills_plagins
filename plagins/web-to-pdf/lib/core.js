import { spawn } from 'node:child_process'
import { constants as fsConstants } from 'node:fs'
import { access, mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

const DEFAULT_MAX_PAGES = 200
const DEFAULT_CONCURRENCY = 3
const DEFAULT_TIMEOUT_MS = 120_000
const DEFAULT_VIRTUAL_TIME_MS = 15_000
const FETCH_TIMEOUT_MS = 30_000
const MAX_BUFFER = 64 * 1024

export function runProcess(command, args, { signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  return new Promise((resolve, reject) => {
    let child
    try {
      child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) {
      reject(error)
      return
    }
    let stdout = ''
    let stderr = ''
    let settled = false
    let timer
    let onAbort
    const cleanup = () => {
      if (timer) clearTimeout(timer)
      if (signal && onAbort) signal.removeEventListener('abort', onAbort)
    }
    const finish = (fn, value) => {
      if (settled) return
      settled = true
      cleanup()
      fn(value)
    }
    onAbort = () => {
      try {
        child.kill('SIGKILL')
      } catch {
        // The process may already have exited.
      }
      const reason = signal?.reason
      finish(
        reject,
        reason instanceof Error ? reason : new Error('Operation aborted.'),
      )
    }
    if (signal?.aborted) {
      onAbort()
      return
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        try {
          child.kill('SIGKILL')
        } catch {
          // The process may already have exited.
        }
        finish(
          reject,
          new Error(`${path.basename(command)} timed out after ${timeoutMs}ms.`),
        )
      }, timeoutMs)
    }
    child.stdout?.on('data', (chunk) => {
      if (stdout.length < MAX_BUFFER) stdout += chunk.toString()
    })
    child.stderr?.on('data', (chunk) => {
      if (stderr.length < MAX_BUFFER) stderr += chunk.toString()
    })
    child.on('error', (error) => finish(reject, error))
    child.on('close', (code, termSignal) => {
      if (settled) return
      if (code === 0) {
        finish(resolve, { stdout, stderr })
        return
      }
      const tail = stderr.trim().split('\n').slice(-8).join('\n')
      const error = new Error(
        `${path.basename(command)} exited with ${code === null ? `signal ${termSignal}` : `code ${code}`}` +
          (tail ? `\n${tail}` : ''),
      )
      finish(reject, error)
    })
  })
}

async function isExecutable(file) {
  try {
    await access(file, fsConstants.X_OK)
    return true
  } catch {
    return false
  }
}

async function findOnPath(name, envPath = '') {
  for (const dir of envPath.split(path.delimiter)) {
    if (!dir) continue
    const candidate = path.join(dir, name)
    if (await isExecutable(candidate)) return candidate
  }
  return undefined
}

export async function resolveChrome(env = process.env) {
  const explicit = env.DSH_WEB2PDF_CHROME || env.CHROME_PATH || env.CHROME_BIN
  if (explicit) {
    if (await isExecutable(explicit)) return explicit
    throw new Error(
      `Chrome executable is missing or not executable: ${explicit}`,
    )
  }
  const absoluteCandidates = [
    '/opt/google/chrome/google-chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ]
  for (const candidate of absoluteCandidates) {
    if (await isExecutable(candidate)) return candidate
  }
  for (const name of [
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
    'chrome',
  ]) {
    const found = await findOnPath(name, env.PATH)
    if (found) return found
  }
  throw new Error(
    'Chrome or Chromium was not found. Install a browser or set DSH_WEB2PDF_CHROME to its executable path.',
  )
}

export function normalizeHttpUrl(input) {
  if (typeof input !== 'string' || input.trim() === '') {
    throw new Error('URL must be a non-empty string.')
  }
  const raw = input.trim()
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw)
    ? raw
    : `https://${raw}`
  let url
  try {
    url = new URL(candidate)
  } catch {
    throw new Error(`Invalid URL: ${input}`)
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`Only http(s) URLs are supported: ${input}`)
  }
  url.hash = ''
  return url.href
}

function resolveHttpUrl(href, baseUrl) {
  if (!href) return undefined
  const trimmed = href.trim()
  if (
    trimmed === '' ||
    trimmed.startsWith('#') ||
    /^(javascript|mailto|tel|data|blob):/i.test(trimmed) ||
    trimmed.startsWith('//') === false && trimmed.startsWith('/') && false
  ) {
    return undefined
  }
  try {
    const url = new URL(trimmed, baseUrl)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
    url.hash = ''
    return url.href
  } catch {
    return undefined
  }
}

function decodeEntities(text) {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16))
      } catch {
        return ''
      }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        return String.fromCodePoint(Number(dec))
      } catch {
        return ''
      }
    })
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

function parseAttrs(attrs) {
  const out = {}
  const re =
    /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
  let match
  while ((match = re.exec(attrs)) !== null) {
    out[match[1].toLowerCase()] = decodeEntities(
      match[2] ?? match[3] ?? match[4] ?? '',
    )
  }
  return out
}

function findTags(html, tagName) {
  const re = new RegExp(`<${tagName}\\b([^>]*)>`, 'gi')
  const tags = []
  let match
  while ((match = re.exec(html)) !== null) tags.push(parseAttrs(match[1]))
  return tags
}

function basenameFromUrl(url) {
  try {
    const parsed = new URL(url)
    const segments = parsed.pathname.split('/').filter(Boolean)
    const last = segments.length > 0 ? decodeURIComponent(segments[segments.length - 1]) : ''
    return (
      last
        .replace(/\.(html?|xhtml|php|aspx?|md)$/i, '')
        .replace(/[^a-zA-Z0-9._-]+/g, '-')
        .replace(/^-+|-+$/g, '') || parsed.hostname
    )
  } catch {
    return 'page'
  }
}

function extractTitle(html) {
  const match = html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)
  return match ? stripTags(match[1]) : ''
}

export function extractMdBookTocUrl(html, pageUrl) {
  const navMatch = html.match(
    /<nav\b[^>]*\bid\s*=\s*["']mdbook-sidebar["'][^>]*>([\s\S]*?)<\/nav>/i,
  )
  const scope = navMatch ? navMatch[1] : html
  for (const attrs of findTags(scope, 'iframe')) {
    if (!attrs.src) continue
    const url = resolveHttpUrl(attrs.src, pageUrl)
    if (url) return url
  }
  if (/mdbook/i.test(html)) {
    try {
      const candidate = new URL('toc.html', pageUrl).href
      if (candidate !== pageUrl) return candidate
    } catch {
      // Ignore malformed page URLs.
    }
  }
  return undefined
}

export function parseTocChapters(html, tocUrl, { sameOriginOnly = true } = {}) {
  const tocOrigin = new URL(tocUrl).origin
  const seen = new Set()
  const chapters = []
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi
  let match
  while ((match = re.exec(html)) !== null) {
    const attrs = parseAttrs(match[1])
    if (!attrs.href) continue
    const url = resolveHttpUrl(attrs.href, tocUrl)
    if (!url) continue
    if (sameOriginOnly && new URL(url).origin !== tocOrigin) continue
    if (seen.has(url)) continue
    seen.add(url)
    chapters.push({ url, title: stripTags(match[2]) || basenameFromUrl(url) })
  }
  return chapters
}

export function extractNextUrl(html, pageUrl) {
  for (const tagName of ['link', 'a']) {
    for (const attrs of findTags(html, tagName)) {
      const rel = (attrs.rel || '').toLowerCase().split(/\s+/)
      if (!rel.includes('next') || !attrs.href) continue
      const url = resolveHttpUrl(attrs.href, pageUrl)
      if (url) return url
    }
  }
  return undefined
}

export async function fetchHtml(
  url,
  { signal, timeoutMs = FETCH_TIMEOUT_MS, fetchImpl = fetch } = {},
) {
  const controller = new AbortController()
  const timer = setTimeout(() => {
    controller.abort(new Error(`Timed out fetching ${url} after ${timeoutMs}ms.`))
  }, timeoutMs)
  const onAbort = () => controller.abort(signal.reason)
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason)
    else signal.addEventListener('abort', onAbort, { once: true })
  }
  try {
    const response = await fetchImpl(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'user-agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36 dsh-web-to-pdf',
        accept: 'text/html,application/xhtml+xml',
      },
    })
    if (!response.ok) {
      throw new Error(
        `Fetching ${url} failed with HTTP ${response.status} ${response.statusText}`,
      )
    }
    return await response.text()
  } finally {
    clearTimeout(timer)
    if (signal) signal.removeEventListener('abort', onAbort)
  }
}

export async function discoverBook(
  startUrl,
  { maxPages = DEFAULT_MAX_PAGES, signal, fetchHtml: fetchPage = fetchHtml, timeoutMs } = {},
) {
  const start = normalizeHttpUrl(startUrl)
  const startHtml = await fetchPage(start, { signal, timeoutMs })
  const tocUrl = extractMdBookTocUrl(startHtml, start)
  if (tocUrl) {
    try {
      const tocHtml = await fetchPage(tocUrl, { signal, timeoutMs })
      const all = parseTocChapters(tocHtml, tocUrl)
      if (all.length > 0) {
        return {
          source: 'mdbook-toc',
          total: all.length,
          truncated: all.length > maxPages,
          chapters: all.slice(0, maxPages),
        }
      }
    } catch (error) {
      if (signal?.aborted) throw error
      // Fall through to rel="next" discovery.
    }
  }
  const chapters = [
    { url: start, title: extractTitle(startHtml) || basenameFromUrl(start) },
  ]
  const visited = new Set([start])
  let currentHtml = startHtml
  let current = start
  while (chapters.length < maxPages) {
    const next = extractNextUrl(currentHtml, current)
    if (!next || visited.has(next)) break
    visited.add(next)
    current = next
    currentHtml = await fetchPage(current, { signal, timeoutMs })
    chapters.push({
      url: current,
      title: extractTitle(currentHtml) || basenameFromUrl(current),
    })
  }
  let truncated = false
  if (chapters.length >= maxPages) {
    const next = extractNextUrl(currentHtml, current)
    truncated = Boolean(next && !visited.has(next))
  }
  return {
    source: chapters.length > 1 ? 'rel-next' : 'single',
    total: chapters.length,
    truncated,
    chapters,
  }
}

export async function renderPageToPdf(
  chromePath,
  url,
  outputPdf,
  {
    signal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    virtualTimeMs = DEFAULT_VIRTUAL_TIME_MS,
    profileDir,
    noSandbox = false,
  } = {},
) {
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-default-apps',
    '--disable-dev-shm-usage',
    '--no-pdf-header-footer',
    '--run-all-compositor-stages-before-draw',
    `--virtual-time-budget=${virtualTimeMs}`,
    `--print-to-pdf=${outputPdf}`,
  ]
  if (profileDir) args.push(`--user-data-dir=${profileDir}`)
  if (noSandbox) args.push('--no-sandbox')
  args.push(url)
  try {
    await runProcess(chromePath, args, { signal, timeoutMs })
  } catch (error) {
    throw new Error(`Chrome failed for ${url}: ${error.message}`)
  }
  let info
  try {
    info = await stat(outputPdf)
  } catch {
    throw new Error(`Chrome did not create a PDF for ${url}.`)
  }
  if (!info.isFile() || info.size === 0) {
    throw new Error(`Chrome created an empty PDF for ${url}.`)
  }
  return info.size
}

export async function mergePdfs(
  files,
  outputPdf,
  { signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {},
) {
  if (files.length === 1) return 'none'
  let pdfuniteError
  try {
    await runProcess('pdfunite', [...files, outputPdf], { signal, timeoutMs })
    const info = await stat(outputPdf)
    if (info.size > 0) return 'pdfunite'
    pdfuniteError = new Error('pdfunite produced an empty file')
  } catch (error) {
    if (signal?.aborted) throw error
    pdfuniteError = error
  }
  const script =
    'import sys\n' +
    'from pypdf import PdfWriter\n' +
    'w = PdfWriter()\n' +
    'for f in sys.argv[1:-1]:\n' +
    '    w.append(f)\n' +
    'with open(sys.argv[-1], "wb") as out:\n' +
    '    w.write(out)\n'
  try {
    await runProcess('python3', ['-c', script, ...files, outputPdf], {
      signal,
      timeoutMs,
    })
    const info = await stat(outputPdf)
    if (info.size > 0) return 'pypdf'
    throw new Error('pypdf produced an empty file')
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error(
      `Merging PDFs failed. pdfunite: ${pdfuniteError?.message ?? 'unavailable'}; pypdf: ${error.message}`,
    )
  }
}

async function runPool(items, limit, worker, signal) {
  const results = new Array(items.length)
  let nextIndex = 0
  let firstError
  const controller = new AbortController()
  const onAbort = () => controller.abort(signal.reason)
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason)
    else signal.addEventListener('abort', onAbort, { once: true })
  }
  const workerCount = Math.max(1, Math.min(limit, items.length))
  const workers = Array.from({ length: workerCount }, async () => {
    while (true) {
      if (controller.signal.aborted) return
      const index = nextIndex++
      if (index >= items.length) return
      try {
        results[index] = await worker(items[index], index, controller.signal)
      } catch (error) {
        if (!firstError) {
          firstError = error
          controller.abort(error)
        }
        return
      }
    }
  })
  try {
    await Promise.all(workers)
  } finally {
    if (signal) signal.removeEventListener('abort', onAbort)
  }
  if (firstError) throw firstError
  if (signal?.aborted) {
    throw signal.reason instanceof Error
      ? signal.reason
      : new Error('Operation aborted.')
  }
  return results
}

export function deriveOutputName(url, isSeries) {
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    return isSeries ? 'book.pdf' : 'page.pdf'
  }
  const host =
    parsed.hostname.replace(/^www\./i, '').replace(/[^a-zA-Z0-9.-]+/g, '-') ||
    'page'
  const segments = parsed.pathname.split('/').filter(Boolean)
  const last = segments.length > 0 ? segments[segments.length - 1] : ''
  let decoded = last
  try {
    decoded = decodeURIComponent(last)
  } catch {
    // Keep the raw segment when it is not valid percent-encoding.
  }
  let stem = decoded
    .replace(/\.(html?|xhtml|php|aspx?|md)$/i, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (!stem) stem = 'index'
  const suffix = isSeries ? '-book' : ''
  return `${host}-${stem}${suffix}.pdf`.slice(0, 180)
}

export async function buildPdf({
  pages,
  kind = 'single',
  totalChapters,
  truncated = false,
  signal,
  chromePath,
  concurrency,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  virtualTimeMs = DEFAULT_VIRTUAL_TIME_MS,
  noSandbox = false,
  env = process.env,
  workDirRoot = tmpdir(),
} = {}) {
  const metadata = (pages || []).map((page) => ({
    url: normalizeHttpUrl(page.url),
    title: page.title || '',
  }))
  if (metadata.length === 0) throw new Error('No pages to convert.')
  const chrome = chromePath ?? (await resolveChrome(env))
  const tmpRoot = await mkdtemp(path.join(workDirRoot, 'dsh-web-to-pdf-'))
  try {
    const limit = Math.max(
      1,
      Math.min(8, Number(concurrency) > 0 ? Math.floor(Number(concurrency)) : DEFAULT_CONCURRENCY),
    )
    const pdfs = await runPool(
      metadata,
      limit,
      async (page, index, runSignal) => {
        const number = String(index + 1).padStart(4, '0')
        const pdfPath = path.join(tmpRoot, `page-${number}.pdf`)
        const profileDir = path.join(tmpRoot, `profile-${number}`)
        await renderPageToPdf(chrome, page.url, pdfPath, {
          signal: runSignal,
          timeoutMs,
          virtualTimeMs,
          profileDir,
          noSandbox,
        })
        return pdfPath
      },
      signal,
    )
    let bytes
    let mergeTool = 'none'
    if (pdfs.length === 1) {
      bytes = await readFile(pdfs[0])
    } else {
      const mergedPath = path.join(tmpRoot, 'merged.pdf')
      mergeTool = await mergePdfs(pdfs, mergedPath, { signal, timeoutMs })
      bytes = await readFile(mergedPath)
      if (bytes.length === 0) throw new Error('Merged PDF is empty.')
    }
    return {
      bytes,
      kind,
      chrome,
      pageCount: metadata.length,
      pages: metadata.map((page) => page.url),
      titles: metadata.map((page) => page.title),
      discoveredChapters: totalChapters ?? metadata.length,
      truncated: Boolean(truncated),
      mergeTool,
    }
  } finally {
    await rm(tmpRoot, { recursive: true, force: true }).catch(() => {})
  }
}
