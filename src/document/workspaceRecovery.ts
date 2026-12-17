import { MIN_CANVAS_ZOOM } from '../canvas/viewportFit'
import { decodeProject, encodeProject } from './projectFormat'
import { createDocumentSession, MAX_OPEN_DOCUMENTS, type DocumentWorkspace } from './documentWorkspace'
import { dimensionError } from './documentGeometry'

export const WORKSPACE_RECOVERY_KEY = 'draivio-document-workspace-v1'

async function recoveryTransaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('draivio-workspace-recovery', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('workspace')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction('workspace', mode)
      const request = run(transaction.objectStore('workspace'))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error ?? request.error ?? new Error('恢复副本存储已中断'))
    })
  } finally { db.close() }
}

export async function readBrowserWorkspace(): Promise<string | null> {
  if (typeof indexedDB !== 'undefined') {
    const stored = await recoveryTransaction('readonly', store => store.get(WORKSPACE_RECOVERY_KEY)).catch(() => undefined)
    if (typeof stored === 'string') return stored
  }
  return localStorage.getItem(WORKSPACE_RECOVERY_KEY)
}

export async function writeBrowserWorkspace(text: string) {
  if (typeof indexedDB === 'undefined') { localStorage.setItem(WORKSPACE_RECOVERY_KEY, text); return }
  await recoveryTransaction('readwrite', store => store.put(text, WORKSPACE_RECOVERY_KEY))
  localStorage.removeItem(WORKSPACE_RECOVERY_KEY)
}

export async function clearBrowserWorkspace() {
  if (typeof indexedDB !== 'undefined') await recoveryTransaction('readwrite', store => store.delete(WORKSPACE_RECOVERY_KEY))
  localStorage.removeItem(WORKSPACE_RECOVERY_KEY)
}

export async function pruneBrowserWorkspace(removedIds: ReadonlySet<string>) {
  const text = await readBrowserWorkspace()
  if (!text) return
  const snapshot = JSON.parse(text)
  if (snapshot.version !== 1 || !Array.isArray(snapshot.documents)) return
  const documents = snapshot.documents.filter((document: { id: string }) => !removedIds.has(document.id))
  if (documents.length === snapshot.documents.length) return
  if (!documents.length) { await clearBrowserWorkspace(); return }
  const activeId = removedIds.has(snapshot.activeId) ? documents[0].id : snapshot.activeId
  await writeBrowserWorkspace(JSON.stringify({ ...snapshot, documents, activeId }))
}

export async function encodeWorkspace(workspace: DocumentWorkspace): Promise<string> {
  const documents = await Promise.all(workspace.documents.map(async document => ({
    id: document.id,
    project: await encodeProject(document.state, document.metadata),
    view: { zoom: document.state.zoom, canvasOffset: document.state.canvasOffset, canvasRotation: document.state.canvasRotation },
  })))
  return JSON.stringify({ version: 1, activeId: workspace.activeId, documents })
}
export function decodeWorkspace(text: string): DocumentWorkspace {
  const raw = JSON.parse(text)
  if (raw.version !== 1 || !Array.isArray(raw.documents) || !raw.documents.length || raw.documents.length > MAX_OPEN_DOCUMENTS) throw new Error('工作区恢复数据无效')
  const ids = new Set<string>()
  const documents = raw.documents.map((item: { id: string; project: string; view?: { zoom?: number; canvasOffset?: { x: number; y: number }; canvasRotation?: number } }) => {
    if (typeof item.id !== 'string' || ids.has(item.id)) throw new Error('恢复文档标识无效')
    ids.add(item.id)
    const loaded = decodeProject(item.project)
    const error = dimensionError(loaded.document.documentWidth, loaded.document.documentHeight)
    if (error) throw new Error(error)
    const document = createDocumentSession(loaded.metadata.name, undefined, loaded)
    document.id = item.id
    document.state.conversationRuns = document.state.conversationRuns?.map(run => ({ ...run, documentId: item.id }))
    document.savedSignature = undefined
    document.location = undefined
    document.viewInitialized = true
    if (Number.isFinite(item.view?.zoom)) document.state.zoom = Math.min(400, Math.max(MIN_CANVAS_ZOOM, item.view!.zoom!))
    if (Number.isFinite(item.view?.canvasRotation)) document.state.canvasRotation = item.view!.canvasRotation!
    if (Number.isFinite(item.view?.canvasOffset?.x) && Number.isFinite(item.view?.canvasOffset?.y)) document.state.canvasOffset = item.view!.canvasOffset!
    return document
  })
  return { documents, activeId: ids.has(raw.activeId) ? raw.activeId : documents[0].id }
}
