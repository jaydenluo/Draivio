import { createContext, useContext, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type Target = 'controls' | 'preview'
type Targets = Record<Target, HTMLDivElement | null>
type Workspace = { targets: Targets; setControls: (node: HTMLDivElement | null) => void; setPreview: (node: HTMLDivElement | null) => void }
const Context = createContext<Workspace | null>(null)

export function ToolWorkspaceProvider({ children }: { children: ReactNode }) {
  const [controls, setControls] = useState<HTMLDivElement | null>(null)
  const [preview, setPreview] = useState<HTMLDivElement | null>(null)
  return <Context.Provider value={{ targets: { controls, preview }, setControls, setPreview }}>{children}</Context.Provider>
}

export function ToolWorkspaceSlot({ target }: { target: Target }) {
  const workspace = useContext(Context)
  return <div ref={target === 'controls' ? workspace?.setControls : workspace?.setPreview}
    className={target === 'controls' ? 'tool-workspace-controls' : 'tool-workspace-preview'} />
}

export function ToolWorkspaceContent({ target = 'controls', children }: { target?: Target; children: ReactNode }) {
  const workspace = useContext(Context)
  const node = workspace?.targets[target]
  if (!node) return children
  return createPortal(<div className={target === 'controls' ? 'tool-workspace-ported-controls' : 'tool-workspace-ported-preview'}
    onPointerDown={event => event.stopPropagation()} onPointerMove={event => event.stopPropagation()}
    onPointerUp={event => event.stopPropagation()} onPointerCancel={event => event.stopPropagation()}>{children}</div>, node)
}
