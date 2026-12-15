import path from 'node:path'
import { defineTool } from '@deepseek-ai/dsh-tools'
import {
  buildPdf,
  deriveOutputName,
  discoverBook,
  normalizeHttpUrl,
} from './lib/core.js'

export const inject = ['tools', 'workingDirectory', 'fs']

function envPositiveInt(name) {
  const raw = process.env[name]
  if (!raw) return undefined
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : undefined
}

function formatBytes(value) {
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / (1024 * 1024)).toFixed(1)} MB`
}

export function createTool(ctx) {
  return defineTool({
  name: 'web_to_pdf',
  description:
    'Convert web pages into PDF files using headless Chrome. Supports a single page, an explicit ordered series of URLs merged into one PDF, or automatic discovery of all chapters of an online book (mdBook table of contents or a rel="next" chain) starting from a page.',
  host: 'independent',
  parameters: {
    url: {
      type: 'string',
      description:
        'Single page URL, or the first page of a book when discoverBook is true.',
    },
    urls: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Explicit ordered list of page URLs to convert and merge into one PDF. When non-empty, overrides url and discoverBook.',
    },
    discoverBook: {
      type: 'boolean',
      description:
        'When true, discover the whole book from url (mdBook table of contents, then rel="next" links) and merge the chapters into one PDF. Defaults to false.',
    },
    output: {
      type: 'string',
      description:
        'Output PDF path, relative to the session working directory. Defaults to a name derived from the first URL. If it names an existing directory, the default filename is used inside it.',
    },
    maxPages: {
      type: 'integer',
      description:
        'Maximum number of chapters to include when discoverBook is true (default 200, max 1000).',
    },
  },
  output: {
    schema: {
      type: 'object',
      properties: {
        output: { type: 'string', required: true },
        bytes: { type: 'integer', required: true },
        pageCount: { type: 'integer', required: true },
        kind: { type: 'string', required: true },
        pages: { type: 'array', items: { type: 'string' }, required: true },
        titles: { type: 'array', items: { type: 'string' }, required: true },
        discoveredChapters: { type: 'integer', required: true },
        truncated: { type: 'boolean', required: true },
        mergeTool: { type: 'string', required: true },
      },
      additionalProperties: false,
    },
    render: (_args, value) => {
      const lines = [
        `Saved PDF: ${value.output}`,
        `${value.pageCount} page(s), ${formatBytes(value.bytes)}, mode: ${value.kind}` +
          (value.mergeTool === 'none' ? '' : `, merged with ${value.mergeTool}`),
      ]
      if (value.truncated) {
        lines.push(
          `Truncated to ${value.pageCount} of ${value.discoveredChapters} discovered chapters.`,
        )
      }
      return [{ type: 'text', text: lines.join('\n') }]
    },
  },
  async execute(args, exec) {
    const signal = exec.signal
    const cwd = exec.agent
      ? await ctx.workingDirectory.ensure(exec.agent, signal)
      : (exec.host?.cwd ?? ctx.workingDirectory.defaultDirectory)

    let chapters
    let kind
    let totalChapters
    let truncated = false
    let firstUrl

    const explicit = Array.isArray(args.urls) ? args.urls : []
    if (explicit.length > 0) {
      if (explicit.length > 500) {
        throw new Error('Too many URLs (max 500 per call).')
      }
      chapters = explicit.map((url) => ({
        url: normalizeHttpUrl(url),
        title: '',
      }))
      kind = chapters.length > 1 ? 'series' : 'single'
      totalChapters = chapters.length
      firstUrl = chapters[0].url
    } else if (args.url) {
      firstUrl = normalizeHttpUrl(args.url)
      if (args.discoverBook) {
        const maxPages =
          Number.isInteger(args.maxPages) && args.maxPages > 0
            ? Math.min(args.maxPages, 1000)
            : 200
        const discovered = await discoverBook(firstUrl, { maxPages, signal })
        chapters = discovered.chapters
        kind =
          discovered.source === 'mdbook-toc' || discovered.source === 'rel-next'
            ? 'book'
            : 'single'
        totalChapters = discovered.total
        truncated = discovered.truncated
      } else {
        chapters = [{ url: firstUrl, title: '' }]
        kind = 'single'
        totalChapters = 1
      }
    } else {
      throw new Error(
        'Provide `url` (a page or a book start page) or a non-empty `urls` array.',
      )
    }

    const defaultName = deriveOutputName(firstUrl, chapters.length > 1 || kind === 'book')
    let outputPath
    const requested = typeof args.output === 'string' ? args.output.trim() : ''
    if (requested) {
      const resolved = path.isAbsolute(requested)
        ? requested
        : path.resolve(cwd, requested)
      let isDirectory =
        requested.endsWith('/') ||
        (path.sep === '\\' && requested.endsWith('\\'))
      if (!isDirectory) {
        try {
          const target = await ctx.fs.resolve(resolved, { cwd, signal })
          const info = await ctx.fs.stat(target, signal)
          if (info?.type === 'directory') isDirectory = true
        } catch {
          // Treat an unresolvable path as a file path.
        }
      }
      outputPath = isDirectory ? path.join(resolved, defaultName) : resolved
    } else {
      outputPath = path.resolve(cwd, defaultName)
    }

    const concurrency = envPositiveInt('DSH_WEB2PDF_CONCURRENCY')
    const result = await buildPdf({
      pages: chapters,
      kind,
      totalChapters,
      truncated,
      signal,
      concurrency,
      timeoutMs: envPositiveInt('DSH_WEB2PDF_TIMEOUT_MS'),
      virtualTimeMs: envPositiveInt('DSH_WEB2PDF_VIRTUAL_TIME_MS'),
      noSandbox:
        process.env.DSH_WEB2PDF_NO_SANDBOX === '1' ||
        process.env.DSH_WEB2PDF_NO_SANDBOX === 'true' ||
        (typeof process.getuid === 'function' && process.getuid() === 0),
    })

    const target = await ctx.fs.resolve(outputPath, { cwd, signal })
    await ctx.fs.writeBytes(target, result.bytes, undefined, signal)

    return {
      output: outputPath,
      bytes: result.bytes.length,
      pageCount: result.pageCount,
      kind: result.kind,
      pages: result.pages,
      titles: result.titles,
      discoveredChapters: result.discoveredChapters,
      truncated: result.truncated,
      mergeTool: result.mergeTool,
    }
  },
  })
}

export function apply(ctx) {
  const tool = createTool(ctx)
  ctx.effect(() => ctx.tools.register(tool))
}
