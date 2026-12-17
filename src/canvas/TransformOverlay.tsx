import { ToolWorkspaceContent } from '../components/ToolWorkspace'
import { useRef } from 'react'
import type { SelectionRect, SelectionPoint } from './selectionGeometry'
import { resizeTransformRect } from './transformGeometry'
import { NumericScrubber } from '../components/NumericScrubber'
import type { SnapHits } from '../document/snapping'

export type TransformDraft = { kind: 'crop' | 'transform'; rect: SelectionRect; rotation: number; flipX: boolean; flipY: boolean; affine?: [number, number, number, number, number, number] }
type Props = { handlesOnly?: boolean; onActivate?:()=>void; draft: TransformDraft; outerTransform?: string; interactive?: boolean; onChange: (draft: TransformDraft) => void; onCommit: () => void; onCancel: () => void; toPoint: (x: number, y: number) => SelectionPoint; artboardRatio?: number; onGestureEnd?: () => void; snapDraft?: (draft: TransformDraft, handle: string, altKey: boolean, previous?: SnapHits) => { draft: TransformDraft; hits: SnapHits } }

export function TransformOverlay({ handlesOnly,onActivate,draft, outerTransform, interactive = true, onChange, onCommit, onCancel, toPoint, artboardRatio = .8, snapDraft, onGestureEnd }: Props) {
  const drag = useRef<{ handle: string; start: SelectionPoint; draft: TransformDraft; hits?: SnapHits } | null>(null)
  const down = (handle: string) => (event: React.PointerEvent<HTMLButtonElement | HTMLDivElement>) => {
    event.preventDefault(); event.stopPropagation(); event.currentTarget.setPointerCapture?.(event.pointerId)
    if (handlesOnly) onActivate?.()
    drag.current = { handle, start: toPoint(event.clientX, event.clientY), draft }
  }
  const move = (event: React.PointerEvent) => {
    const start = drag.current
    if (!start) return
    const point = toPoint(event.clientX, event.clientY)
    const delta = { x: point.x - start.start.x, y: point.y - start.start.y }
    if (start.handle === 'rotate') {
      const r = start.draft.rect
      const angle = (p: SelectionPoint) => Math.atan2(p.y-r.y-r.height/2, (p.x-r.x-r.width/2)*artboardRatio)
      const degrees = start.draft.rotation + (angle(point)-angle(start.start))*180/Math.PI
      const rotation = ((degrees+540)%360)-180
      onChange({...start.draft, rotation:event.shiftKey ? Math.round(rotation/15)*15 : rotation})
      return
    }
    const rect = start.handle === 'move'
      ? { ...start.draft.rect, x: start.draft.rect.x + delta.x, y: start.draft.rect.y + delta.y }
      : resizeTransformRect(start.draft.rect, start.handle, delta, start.draft.rotation, draft.kind==='crop' ? event.shiftKey : !event.shiftKey, artboardRatio, false, event.altKey)
    if (snapDraft && start.draft.kind !== 'crop' && (start.handle==='move' || event.shiftKey && !event.altKey)) { const result = snapDraft({ ...start.draft, rect }, start.handle, event.altKey, start.hits); start.hits = result.hits; onChange(result.draft); return }
    onChange({ ...start.draft, rect })
  }
  const up = () => { drag.current = null; onGestureEnd?.() }
  const rect = draft.rect
  const controls = (
    <div className="transform-actions" role="group" aria-label="变换操作">
      <div className="transform-control-row">
      {(['x','y','width','height'] as const).map(key => <NumericScrubber key={key} className="transform-number-field"
        label={{x:'X',y:'Y',width:'宽',height:'高'}[key]} min={key==='x'||key==='y'?-10000:.2} max={10000} step={.1} unit="%" value={rect[key]}
        onChange={value=>onChange({...draft,rect:{...rect,[key]:value}})}/>)}
      <NumericScrubber className="transform-number-field" label="旋转" ariaLabel="变换旋转角度" value={draft.rotation} min={-180} max={180} unit="°" onChange={(rotation) => onChange({ ...draft, rotation })} />
      <button type="button" aria-label="水平翻转" aria-pressed={draft.flipX} title="水平翻转" onClick={() => onChange({ ...draft, flipX: !draft.flipX })}>↔</button>
      <button type="button" aria-label="垂直翻转" aria-pressed={draft.flipY} title="垂直翻转" onClick={() => onChange({ ...draft, flipY: !draft.flipY })}>↕</button>
      </div><div className="transform-decision-row">
      <button type="button" className="tool-workspace-apply" aria-label="确认变换" onClick={onCommit}>确认 ↵</button>
      <button type="button" aria-label="取消变换" onClick={onCancel}>取消 Esc</button>
      </div>
    </div>
  )
  return <>
    <div className={`transform-overlay ${draft.kind}`} aria-label={draft.kind === 'crop' ? '裁剪边框' : '自由变换边框'} style={{ left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.width}%`, height: `${rect.height}%`, transform: `${outerTransform ? `${outerTransform} ` : draft.affine ? `matrix(${draft.affine.join(', ')}) ` : ''}rotate(${draft.rotation}deg)` }}>
      {interactive || handlesOnly ? <>{!handlesOnly && <div onDoubleClick={onCommit} className="transform-move" aria-label="移动变换区域" onPointerDown={down('move')} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />}
      {draft.kind==='transform' ? <button type="button" aria-label="旋转变换" style={{position:'absolute',left:'50%',top:-32,transform:'translateX(-50%)',cursor:'grab',pointerEvents:'auto',touchAction:'none'}} onPointerDown={down('rotate')} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>↻</button> : null}
      {['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((handle) => <button type="button" key={handle} className={`selection-handle handle-${handle}`} aria-label={`变换控制点${handle}`} onPointerDown={down(handle)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />)}</> : null}
    </div>
    {interactive ? <ToolWorkspaceContent>{controls}</ToolWorkspaceContent> : null}
  </>
}
