import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Plugin } from 'vite'

type Connection = { endpoint: string; token: string }
type Runtime = { worker?: ChildProcess; startup?: Promise<Connection> }
const loopback = new Set(['localhost', '127.0.0.1', '[::1]', '::1', '::ffff:127.0.0.1'])

export function restorationServicePlugin(): Plugin {
  return { name: 'draivio-restoration-service', apply: 'serve', configureServer(server) {
    const runtimes = { lightweight: {} as Runtime, torch: {} as Runtime }
    let closed = false
    server.httpServer?.once('close', () => {
      closed = true
      for (const runtime of Object.values(runtimes)) {
        runtime.worker?.stdin?.end()
        runtime.worker?.kill()
      }
    })

    async function start(runtime: Runtime, requiresTorch: boolean): Promise<Connection> {
      const temp = await mkdtemp(join(tmpdir(), 'draivio-restoration-'))
      const ready = join(temp, 'ready.json')
      const root = server.config.root
      const script = join(root, 'scripts/restoration/gateway.py')
      const args = [script, '--ready-file', ready]
      const torchDependencies = requiresTorch ? ['--with', 'torch>=2.6,<3', '--with', 'spandrel>=0.4,<0.5'] : []
      if (requiresTorch) args.push('--requires-torch')
      const windows = process.platform === 'win32'
      const runtimes = [
        [join(root, '.venv-restoration', windows ? 'Scripts/python.exe' : 'bin/python'), ...args],
        [windows ? 'python.exe' : 'python3', ...args],
        ['uv', 'run', '--no-project', '--python', '3.12', '--with-requirements', join(root, 'scripts/restoration/requirements.txt'), ...torchDependencies, 'python', ...args],
      ]
      try {
        for (const [program, ...commandArgs] of runtimes) {
          if (closed) break
          const child = spawn(program, commandArgs, { stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true })
          runtime.worker = child
          let stopped = false
          let readyToServe = false
          child.stdin?.on('error', () => {})
          child.once('error', () => { stopped = true })
          child.once('exit', () => {
            stopped = true
            if (runtime.worker === child) {
              runtime.worker = undefined
              if (readyToServe) runtime.startup = undefined
            }
          })
          const deadline = Date.now() + 90_000
          while (!closed && !stopped && Date.now() < deadline) {
            const data = await readFile(ready, 'utf8').catch(() => undefined)
            if (data && !stopped && !closed) {
              const connection = JSON.parse(data) as Connection
              readyToServe = true
              return connection
            }
            await new Promise(resolve => setTimeout(resolve, 80))
          }
          child.stdin?.end()
          child.kill()
          if (runtime.worker === child) runtime.worker = undefined
          await rm(ready, { force: true })
        }
        throw new Error('无法启动超分运行环境，请安装 uv，或按本机超分文档配置 Python 环境')
      } finally {
        await rm(temp, { recursive: true, force: true })
      }
    }

    server.middlewares.use((req, res, next) => {
      const requiresTorch = req.url === '/__draivio/restoration/start?runtime=torch'
      if (!requiresTorch && req.url !== '/__draivio/restoration/start') return next()
      const runtime = requiresTorch ? runtimes.torch : runtimes.lightweight
      const reply = (status: number, data: object) => {
        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        res.end(JSON.stringify(data))
      }
      let host: string
      try { host = new URL(`http://${req.headers.host}`).hostname } catch { return reply(403, {}) }
      if (!loopback.has(host) || !loopback.has(req.socket.remoteAddress ?? '') || req.headers['sec-fetch-site'] !== 'same-origin') return reply(403, {})
      if (req.method !== 'POST') return reply(405, {})
      runtime.startup ??= start(runtime, requiresTorch).catch(error => { runtime.startup = undefined; throw error })
      void runtime.startup.then(connection => reply(200, connection), (error: Error) => reply(503, { error: error.message }))
    })
  } }
}
