import { invoke, isTauri } from '@tauri-apps/api/core'
import { imageMime, readImportFile } from '../assets/imageImportSource'
import { imageHeaderSize } from '../batch/batchIO'
import { prepareImageProfile } from '../color/iccInput'
import { dimensionError } from '../document/documentGeometry'
import { clipboardImage } from '../creation/composerImage'
import { resultImageData } from '../creation/resultImage'
import type { EditorAction, EditorState } from '../state/editor'
import { readImageMetadata } from './documentIO'

type ClipboardContent = { image: File } | { text: string } | null

function clipboardPngFile(source: string) {
  return new File([resultImageData(source).bytes], '粘贴的图片.png', { type: 'image/png' })
}

export function clipboardEventContent(data: DataTransfer): ClipboardContent {
  const image = clipboardImage(data)
  if (image) return { image }
  const text = data.getData('text/plain')
  return text.trim() ? { text } : null
}

export async function readCanvasClipboard(): Promise<ClipboardContent> {
  if (isTauri()) {
    const content = await invoke<{ image?: string; text?: string }>('read_editor_clipboard')
      .catch(cause => { throw new Error(String(cause), { cause }) })
    if (content.image) {
      return { image: clipboardPngFile(content.image) }
    }
    return content.text?.trim() ? { text: content.text } : null
  }
  try {
    if (navigator.clipboard?.read) {
      const items = await navigator.clipboard.read()
      for (const item of items) {
        const type = item.types.find(type => type.startsWith('image/'))
        if (type) return { image: new File([await item.getType(type)], '粘贴的图片', { type }) }
      }
      const item = items.find(item => item.types.includes('text/plain'))
      const text = item ? await (await item.getType('text/plain')).text() : ''
      return text.trim() ? { text } : null
    }
    if (navigator.clipboard?.readText) {
      const text = await navigator.clipboard.readText()
      return text.trim() ? { text } : null
    }
  } catch (cause) {
    throw new Error('浏览器未能读取剪贴板，请按粘贴快捷键', { cause })
  }
  throw new Error('请使用粘贴快捷键读取剪贴板')
}

export async function writeCanvasClipboardPng(getSource: () => Promise<string>) {
  if (isTauri()) {
    const source = await getSource()
    await invoke('write_editor_clipboard_png', { source })
      .catch(cause => { throw new Error(String(cause), { cause }) })
    return { image: clipboardPngFile(source) }
  }
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    throw new Error('当前浏览器无法复制图片到剪贴板，可将选区复制到新图层')
  }
  // Safari requires starting the write in the menu click gesture.
  const png = getSource().then(clipboardPngFile)
  void png.catch(() => {}) // The browser may reject the write before consuming its data.
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
  return { image: await png }
}

export async function clipboardImageAction(file: File, state: EditorState, signal: AbortSignal): Promise<EditorAction> {
  const bytes = await readImportFile(file, signal)
  const mime = imageMime(bytes)
  const budget = 16 * 1024 * 1024 // Persisted rasterBounds area limit.
  const header = imageHeaderSize(bytes, budget)
  const problem = dimensionError(header.width, header.height)
  if (problem) throw new Error(problem)
  const prepared = await prepareImageProfile(bytes, mime, state.colorManagement.profile, 'preserve')
  const { width, height } = await readImageMetadata(prepared.source, signal)
  const error = dimensionError(width, height)
  if (error || width * height > budget) throw new Error(error ?? '粘贴图片超出当前图层的像素预算')
  const view = state.cropRect ?? { x: 0, y: 0, width: 100, height: 100 }
  return {
    type: 'import-image', id: crypto.randomUUID(), name: '粘贴的图片', source: prepared.source, width, height, clearSelection: true,
    rasterBounds: {
      x: Math.round((view.x + view.width / 2) * state.documentWidth / 100 - width / 2),
      y: Math.round((view.y + view.height / 2) * state.documentHeight / 100 - height / 2),
      width, height,
    },
    inputProfile: { bytes: Array.from(prepared.profile.bytes), checksum: prepared.profile.checksum, policy: 'preserve' },
  }
}
