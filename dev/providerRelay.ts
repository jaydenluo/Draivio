import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { RequestError, requestJson } from '../src/lib/http.ts'

const loopback = (host: string) => ['localhost', '127.0.0.1', '[::1]', '::1', '::ffff:127.0.0.1'].includes(host)

// Development-only, same-origin loopback endpoint. Never forwards cookies or redirects.
export async function providerRelay(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const path = new URL(req.url ?? '/', 'http://localhost')
  const edit = path.pathname === '/__draivio/images/edits'
  const generation = edit || path.pathname === '/__draivio/images/generations'
  const chat = path.pathname === '/__draivio/chat/completions'
  const post = generation || chat
  if (!post && path.pathname !== '/__draivio/models') return next()
  const reply = (status: number, body: unknown) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(body))
  }
  let host: string
  try { host = new URL(`http://${req.headers.host}`).hostname } catch { return reply(403, {}) }
  if (!loopback(req.socket.remoteAddress ?? '') || !loopback(host) || req.headers['sec-fetch-site'] !== 'same-origin') return reply(403, {})
  if (req.method !== (post ? 'POST' : 'GET')) return reply(405, {})
  let base: URL
  try { base = new URL(path.searchParams.get('baseUrl') ?? '') } catch { return reply(400, {}) }
  if (!['https:', 'http:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) return reply(400, {})
  const protocol = path.searchParams.get('protocol')
  if (!['openai_compatible', 'volcengine', 'gemini'].includes(protocol ?? '')) return reply(400, {})
  const gemini = protocol === 'gemini'
  if (post && gemini) return reply(400, {})
  const auth = req.headers[gemini ? 'x-goog-api-key' : 'authorization']
  if (typeof auth !== 'string' || !auth.trim()) return reply(400, {})
  const upstreamPath = path.pathname.slice('/__draivio/'.length)
  const url = new URL(`${base.toString().replace(/\/+$/, '')}/${upstreamPath}`)
  const cursorName = gemini ? 'pageToken' : 'after'
  const cursor = path.searchParams.get(cursorName)
  if (cursor && !post) url.searchParams.set(cursorName, cursor)
  let payload: unknown
  if (post) {
    // Bound body size before submitting a potentially billable upstream request.
    let size = 0
    const chunks: Buffer[] = []
    try {
      for await (const chunk of req) {
        const bytes = Buffer.from(chunk); size += bytes.length
        if (size > (edit ? 64 : chat ? 24 : 1) * 1024 * 1024) return reply(413, {})
        chunks.push(bytes)
      }
      const body=Buffer.concat(chunks)
      payload = edit && req.headers['content-type']?.startsWith('multipart/form-data') ? await new Response(body, {headers:{'Content-Type':req.headers['content-type']}}).formData() : JSON.parse(body.toString('utf8'))
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return reply(400, {})
    } catch { return reply(400, {}) }
  }
  const credential = auth.replace(/^Bearer\s+/i, '').trim()
  const safeValue = (value: unknown) => typeof value === 'string' &&
    /^[\w.:/-]{1,128}$/.test(value) && !value.includes(credential) ? value : undefined
  const logChatFailure = (status: number, body?: unknown, relayError?: string) => {
    const error = body as { code?: unknown; error?: { code?: unknown; type?: unknown } } | null
    const endpoint = url.origin + url.pathname
    console.warn('[Draivio 推理转发失败]', {
      endpoint: endpoint.includes(credential) || endpoint.includes(encodeURIComponent(credential)) ? '[REDACTED]' : endpoint,
      model: safeValue((payload as { model?: unknown } | undefined)?.model),
      status,
      code: safeValue(error?.error?.code ?? error?.code ?? error?.error?.type),
      ...(relayError ? { relayError } : {}),
    })
  }
  const controller = chat ? new AbortController() : undefined
  const cancel = () => controller?.abort()
  if (controller) res.once('close', cancel)
  try {
    const response = await requestJson(url.toString(), {
      method: post ? 'POST' : 'GET', headers: gemini ? { 'x-goog-api-key': auth } : { Authorization: auth },
      body: payload, timeoutMs: generation ? 180000 : chat ? 120000 : 10000, signal: controller?.signal,
    })
    if (chat && (response.status < 200 || response.status >= 300)) logChatFailure(response.status, response.body)
    res.setHeader('Retry-After', String(response.retryAfter / 1000))
    reply(response.status, response.body)
  } catch (reason) {
    if (res.destroyed) return
    const kind = reason instanceof RequestError && reason.kind === 'timeout' ? 'timeout' : 'network'
    if (chat) logChatFailure(502, undefined, kind)
    res.setHeader('x-draivio-relay-error', kind)
    reply(502, { relayError: kind })
  } finally {
    if (controller) res.removeListener('close', cancel)
  }
}

export function providerRelayPlugin(): Plugin {
  return { name: 'draivio-local-provider-relay', apply: 'serve', configureServer(server) {
    server.middlewares.use((req, res, next) => { void providerRelay(req, res, next) })
  } }
}
