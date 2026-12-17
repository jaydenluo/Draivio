import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { EditorProvider } from '../state/editor'
import { AppShell } from '../app/AppShell'
import { createDocumentSession } from './documentWorkspace'
import { createRecoveryStore } from './recoveryStore'
import { decodeProject, encodeNativeRecoveryProject, encodeProject } from './projectFormat'
import { clearBrowserWorkspace, encodeWorkspace, readBrowserWorkspace, writeBrowserWorkspace, WORKSPACE_RECOVERY_KEY } from './workspaceRecovery'

beforeEach(()=>{localStorage.removeItem(WORKSPACE_RECOVERY_KEY);localStorage.removeItem('draivio-recovery-snapshots')})

test('native recovery deduplicates large inline images and omits temporary floating pixels', async () => {
  const document = createDocumentSession('选区移动')
  const source = `data:image/png;base64,${'A'.repeat(400_000)}`
  const layer = document.state.layers[0]
  document.state.layers[0] = { ...layer, source, thumbnail: source }
  document.state.floatingSelection = {
    layerId: layer.id, origin: { source, selection: document.state.selection }, remaining: source, lifted: source, extent: { left: 0, top: 0, right: 1, bottom: 1 }, offset: { x: 1, y: 0 },
  }
  const text = await encodeNativeRecoveryProject(document.state, document.metadata)
  const file = JSON.parse(text)
  expect(Object.values(file.assets)).toEqual([source])
  expect(file.document).not.toHaveProperty('floatingSelection')
  expect(decodeProject(text, true).document.layers[0]).toMatchObject({ source, thumbnail: source })
})

test('stores a browser recovery copy above the localStorage quota and clears both generations', async () => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  try {
    localStorage.setItem(WORKSPACE_RECOVERY_KEY, 'legacy workspace')
    expect(await readBrowserWorkspace()).toBe('legacy workspace')
    const large = 'x'.repeat(6 * 1024 * 1024)
    await writeBrowserWorkspace(large)
    expect(localStorage.getItem(WORKSPACE_RECOVERY_KEY)).toBeNull()
    expect(await readBrowserWorkspace()).toBe(large)
    await clearBrowserWorkspace()
    expect(await readBrowserWorkspace()).toBeNull()
  } finally { vi.unstubAllGlobals() }
})
test('real editor startup and view initialization do not recreate a discarded snapshot',async()=>{
 const old=createDocumentSession('仅测试恢复副本',{width:640,height:480})
 localStorage.setItem(WORKSPACE_RECOVERY_KEY,await encodeWorkspace({documents:[old],activeId:old.id}))
 const legacy=createRecoveryStore()
 await legacy.save({documentId:'draivio-default-document',savedAt:Date.now(),projectVersion:1,payload:await encodeProject(old.state,old.metadata)})
 const view=render(<EditorProvider><AppShell/></EditorProvider>)
 await screen.findByRole('dialog',{name:'恢复编辑'})
 vi.useFakeTimers()
 try{
  fireEvent.click(screen.getByRole('button',{name:'丢弃'}))
  await act(async()=>{await vi.advanceTimersByTimeAsync(3000)})
  expect(screen.queryByRole('dialog',{name:'恢复编辑'})).not.toBeInTheDocument()
  expect(localStorage.getItem(WORKSPACE_RECOVERY_KEY)).toBeNull()
  expect(await legacy.list('draivio-default-document')).toEqual([])
  view.unmount()
  render(<EditorProvider><AppShell/></EditorProvider>)
  await act(async()=>{await vi.advanceTimersByTimeAsync(3000)})
  expect(screen.queryByRole('dialog',{name:'恢复编辑'})).not.toBeInTheDocument()
  expect(localStorage.getItem(WORKSPACE_RECOVERY_KEY)).toBeNull()
 }finally{vi.useRealTimers()}
})
