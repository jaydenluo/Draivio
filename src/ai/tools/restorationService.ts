import { isTauri } from '@tauri-apps/api/core'
import { invokeCommand } from '../../lib/native'
import { requestJson } from '../../lib/request'

type RestorationConnection = { endpoint: string; token?: string }
const manualEndpoint = 'http://127.0.0.1:8767/restore'

export async function startRestorationService(signal: AbortSignal, requiresTorch: boolean): Promise<RestorationConnection> {
  const native = isTauri()
  const localDev = import.meta.env.DEV && import.meta.env.MODE !== 'test' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  if (!native && !localDev) return { endpoint: manualEndpoint }

  let connection: RestorationConnection
  if (native) {
    connection = await invokeCommand<RestorationConnection>('restoration_start', { requiresTorch })
  } else {
    const response = await requestJson(requiresTorch ? '/__draivio/restoration/start?runtime=torch' : '/__draivio/restoration/start', { method: 'POST', signal, timeoutMs: 280_000 })
    const body = response.body as (Partial<RestorationConnection> & { error?: string }) | null
    if (response.status !== 200 || !body?.endpoint) throw new Error(body?.error || '无法启动本机增强服务')
    connection = { endpoint: body.endpoint, token: body.token }
  }
  signal.throwIfAborted()
  if (!/^http:\/\/127\.0\.0\.1:\d{1,5}\/restore$/.test(connection.endpoint) || !connection.token) {
    throw new Error('本机增强服务返回了无效的连接信息')
  }
  return connection
}
