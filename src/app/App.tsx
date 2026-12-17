import { isTauri } from '@tauri-apps/api/core'
import { AppShell } from './AppShell'
import { AppTitleBar } from '../components/AppTitleBar'
import { MessageHost } from '../components/MessageHost'
import { ProjectFileControl } from '../document/ProjectFileControl'
import { EditorProvider } from '../state/editor'
import { UpdateManager } from '../update/UpdateManager'
import '../styles/theme.css'

export function App() {
  const emptyState = isTauri() ? <div className="app-shell app-shell-empty">
    <AppTitleBar />
    <main className="empty-workspace" aria-label="空白工作区">
      <ProjectFileControl />
    </main>
    <MessageHost />
  </div> : undefined

  return <>
    <EditorProvider emptyState={emptyState}><AppShell /></EditorProvider>
    <UpdateManager />
  </>
}
