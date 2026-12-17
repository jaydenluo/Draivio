import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { readComposerImage, type ComposerImage } from './composerImage'
import type { ImageEditTarget } from './imageEditTarget'

const ComposerDraftContext = createContext<{
  reference: ComposerImage | null
  imageError: string
  readingImage: boolean
  editTarget: ImageEditTarget
  setEditTarget: (target:ImageEditTarget)=>void
  addImage: (file?: File) => Promise<void>
  removeImage: () => void
  useResultImage: (image:ComposerImage)=>void
} | null>(null)

// Keep transient input outside the two composer mount points, and out of project
// files, autosave and undo history. Docking must not discard an attachment.
export function ComposerDraftProvider({ documentId, children }: { documentId: string; children: ReactNode }) {
  const [reference, setReference] = useState<ComposerImage | null>(null)
  const [imageError, setImageError] = useState('')
  const [readingImage, setReadingImage] = useState(false)
  const [editTarget,setEditTarget]=useState<ImageEditTarget>('auto')
  const epoch = useRef(0)
  const removeImage = useCallback(() => {
    epoch.current++
    setReference(null)
    setImageError('')
    setReadingImage(false)
    setEditTarget(target=>target==='upload'?'auto':target)
  }, [])
  useEffect(() => {
    removeImage()
    setEditTarget('auto')
    return () => { epoch.current++ }
  }, [documentId, removeImage])
  const addImage = async (file?: File) => {
    if (!file) return
    const ticket = ++epoch.current
    setImageError('')
    setReadingImage(true)
    try {
      const image = await readComposerImage(file)
      if (epoch.current === ticket) setReference(image)
    } catch (error) {
      if (epoch.current === ticket) setImageError(error instanceof Error ? error.message : '图片读取失败')
    } finally {
      if (epoch.current === ticket) setReadingImage(false)
    }
  }
  const useResultImage=(image:ComposerImage)=>{epoch.current++;setReference(image);setImageError('');setReadingImage(false);setEditTarget('upload')}
  return <ComposerDraftContext.Provider value={{ reference, imageError, readingImage, editTarget,setEditTarget, addImage, removeImage,useResultImage }}>{children}</ComposerDraftContext.Provider>
}

export function useComposerDraft() {
  const draft = useContext(ComposerDraftContext)
  if (!draft) throw new Error('ComposerDraftProvider is required')
  return draft
}
