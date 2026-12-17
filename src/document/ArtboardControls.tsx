import { SelectField } from '../ui/SelectField'
import { useMemo, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { CanvasScene } from '../canvas/CanvasScene'
import { artboardExportTargets } from '../canvas/artboards'
import { editorReducer, useEditor, type EditorState } from '../state/editor'
import { exportSvgImage } from '../render/exportImage'
import { ToolWorkspaceContent } from '../components/ToolWorkspace'
import { NumericScrubber } from '../components/NumericScrubber'
import { assertRegionRasterCapability } from '../render/regionScene'

export function ArtboardControls({ onClose }: { onClose?: () => void } = {}) {
  const { state, dispatch } = useEditor()
  const active = state.artboards.find(board => board.id === state.activeArtboardId) ?? state.artboards[0]
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [width, setWidth] = useState(1080), [height, setHeight] = useState(1080)
  const [format, setFormat] = useState<'png'|'svg'>('png')
  const [exporting, setExporting] = useState(false)
  const [mode, setMode] = useState<'scale'|'crop'>('scale')
  const valid = Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0 && width <= 16384 && height <= 16384
  const preview = useMemo(() => !open || !valid || !active ? null : editorReducer(state, { type: 'duplicate-artboard', sourceId: active.id, id: 'board-preview', name: '复制预览', width, height, mode }), [open, valid, active, state, width, height, mode])
  const download = async (all: boolean) => {
    setExporting(true)
    try {
    const boards = artboardExportTargets(all ? state.artboards : active ? [active] : [])
    for (const board of boards) {
      const model = state.artboards.find(item => item.id === board.id)!
      const local: EditorState = { ...state, activeArtboardId: model.id, documentWidth: model.width, documentHeight: model.height, documentBackground: model.background }
      for (const layer of local.layers) if (layer.rasterRef) assertRegionRasterCapability({ width: layer.contentWidth ?? model.width, height: layer.contentHeight ?? model.height, rasterRef: layer.rasterRef, nativeTiles: false }, 'export')
      const source = renderToStaticMarkup(<CanvasScene state={local} thumbnail />)
      const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
      doc.documentElement.setAttribute('width', String(model.width)); doc.documentElement.setAttribute('height', String(model.height))
      const serialized = new XMLSerializer().serializeToString(doc.documentElement)
      const blob = format === 'svg' ? new Blob([serialized], { type: 'image/svg+xml' }) : await exportSvgImage(serialized, { format: 'png', width: model.width, height: model.height, profile: state.colorManagement.profile, renderingIntent: state.colorManagement.renderingIntent })
      const url = URL.createObjectURL(blob), link = document.createElement('a')
      link.href = url; link.download = `${board.name}.${format}`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
    dispatch({ type: 'set-notice', message: `已导出 ${boards.length} 个 ${format.toUpperCase()} 画板` })
    } catch (error) { dispatch({ type: 'set-notice', message: `画板导出失败：${error instanceof Error ? error.message : '未知错误'}` }) } finally { setExporting(false) }
  }
  const closeCopy = () => setOpen(false)
  return <div className="tool-workspace-row" role="group" aria-label="画板管理" onKeyDown={event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();if(open)closeCopy();else onClose?.()}
  }}>
    {onClose ? <button type="button" onClick={onClose}>完成</button> : null}
    {open ? <>
      <div className="tool-workspace-row" role="group" aria-label="画板规格复制">
        <button type="button" onClick={closeCopy}>取消复制</button>
        <button type="button" className="tool-workspace-apply" disabled={!valid || !active} onClick={() => {
          if (active) dispatch({ type:'duplicate-artboard',sourceId:active.id,id:crypto.randomUUID(),name:`${active.name} ${width}×${height}`,width,height,mode })
          closeCopy()
        }}>确认复制</button>
        <NumericScrubber label="宽度" ariaLabel="复制画板宽度" value={width} min={1} max={16384} unit="px" onChange={setWidth} />
        <NumericScrubber label="高度" ariaLabel="复制画板高度" value={height} min={1} max={16384} unit="px" onChange={setHeight} />
        <label>复制模式<SelectField aria-label="复制画板模式" value={mode} onValueChange={value => setMode(value as typeof mode)}>
          <option value="scale">等比缩放并居中</option><option value="crop">保持对象尺寸并裁切</option>
        </SelectField></label>
      </div>
      {preview ? <ToolWorkspaceContent target="preview"><div className="artboard-copy-preview" aria-label="画板复制视觉预览"><CanvasScene state={preview} thumbnail /></div></ToolWorkspaceContent> : null}
    </> : <><SelectField aria-label="当前画板" value={state.activeArtboardId ?? ''} onValueChange={value => dispatch({ type: 'set-active-artboard', id: value })}>{state.artboards.map(board => <option key={board.id} value={board.id}>{board.name}（{board.width}×{board.height}）</option>)}</SelectField><button className="top-button" onClick={() => dispatch({ type: 'add-artboard', board: { id: crypto.randomUUID(), name: `画板 ${state.artboards.length+1}`, x: (active?.x ?? 0)+(active?.width ?? 500)+32, y: active?.y ?? 0, width: active?.width ?? 500, height: active?.height ?? 625, background: 'transparent', layerIds: [] } })}>新建画板</button><button className="top-button" onClick={() => setOpen(true)}>复制规格</button><button type="button" aria-expanded={editing} onClick={()=>setEditing(!editing)}>画板属性</button><button className="top-button" disabled={state.artboards.length <= 1} onClick={() => active && dispatch({ type: 'remove-artboard', id: active.id })}>删除画板</button><SelectField aria-label="画板导出格式" value={format} onValueChange={value => setFormat(value as typeof format)}><option value="png">PNG</option><option value="svg">SVG</option></SelectField><button className="top-button" disabled={exporting} onClick={() => void download(false)}>导出当前画板</button><button className="top-button" disabled={exporting} onClick={() => void download(true)}>导出全部画板</button>{editing && active ? <ArtboardProperties key={`${active.id}:${active.name}:${active.x}:${active.y}`} board={active} /> : null}</>}
  </div>
}

function ArtboardProperties({ board }: { board: EditorState['artboards'][number] }) {
  const { dispatch } = useEditor()
  const [name, setName] = useState(board.name)
  const [x, setX] = useState(board.x)
  const [y, setY] = useState(board.y)
  return <form className="tool-workspace-row" onSubmit={event => {
    event.preventDefault()
    dispatch({ type: 'update-artboard', id: board.id, name, x, y })
  }}>
    <label>名称<input aria-label="画板名称" value={name} onChange={event => setName(event.currentTarget.value)} /></label>
    <NumericScrubber label="X" ariaLabel="画板位置X" value={x} min={-1e9} max={1e9} unit="px" onChange={setX} />
    <NumericScrubber label="Y" ariaLabel="画板位置Y" value={y} min={-1e9} max={1e9} unit="px" onChange={setY} />
    <button type="submit">更新画板</button>
    <button type="button" onClick={() => dispatch({ type: 'reorder-artboard', id: board.id, direction: 'up' })}>画板前移</button>
    <button type="button" onClick={() => dispatch({ type: 'reorder-artboard', id: board.id, direction: 'down' })}>画板后移</button>
  </form>
}
