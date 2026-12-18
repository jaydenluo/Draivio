import { isTauri } from '@tauri-apps/api/core'
import type { ReactNode } from 'react'
import { AppVersionLabel, WindowControls, shouldRenderWindowControls } from './WindowControls'

export function AppTitleBar({ children }: { children?: ReactNode }) {
  const desktop = isTauri() && typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
  const nativeMacControls = desktop && !shouldRenderWindowControls(desktop, navigator.userAgent)

  return <header className={`topbar app-titlebar${nativeMacControls ? ' app-titlebar-macos' : ''}`}
    data-tauri-drag-region={desktop ? 'deep' : undefined}>
    <div className="brand app-titlebar-brand">
      <span className="brand-mark app-titlebar-mark" aria-hidden="true" />
      <span className="app-titlebar-wordmark">Draivio</span>
      <AppVersionLabel isDesktopRuntime={desktop} />
    </div>
    {children}
    <WindowControls />
  </header>
}
