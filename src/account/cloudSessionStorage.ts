import { isTauri } from '@tauri-apps/api/core'
import { invokeCommand } from '../lib/native'

export type LocalLogin = { email: string; password: string }

export type CloudSessionStorage = {
  read: (origin: string) => Promise<string | null>
  write: (origin: string, token: string | null, login?: LocalLogin | null) => Promise<void>
}

export const supportsRememberedSession = () => isTauri() && /Mac|Win/.test(navigator.platform)

export const supportsLocalPassword = () => isTauri() && /Mac/.test(navigator.platform)

export const readLocalPassword = (origin: string) => supportsLocalPassword()
  ? invokeCommand<LocalLogin | null>('cloud_session_credentials', { origin })
  : Promise.resolve(null)

export const nativeCloudSessionStorage: CloudSessionStorage = {
  read: origin => supportsRememberedSession() ? invokeCommand('cloud_session_read', { origin }) : Promise.resolve(null),
  write: (origin, token, login) => supportsRememberedSession() ? invokeCommand('cloud_session_write', {
    origin, token, replaceLogin: login !== undefined, email: login?.email, password: login?.password,
  }) : Promise.resolve(),
}
