import { useImageGeneration } from './ImageGeneration'
import './generationCanvas.css'

export function GenerationCanvasProgress({ zoom }: { zoom: number }) {
  const { generationCanvas, canvasRecord } = useImageGeneration()
  if (!generationCanvas) return null

  const slots = generationCanvas.slots.flatMap((rect, index) => {
    const item = canvasRecord?.snapshot?.items[index]
    if (item?.status === 'succeeded') return []
    const loading = !canvasRecord || canvasRecord.preparing || item?.status === 'queued' || item?.status === 'running'
    const status = loading ? '生成中…' : item?.status === 'cancelled' ? '已取消'
      : item?.status === 'unknown' ? '结果待确认' : item?.status === 'missing' ? '未返回图片'
      : canvasRecord?.error?.startsWith('已取消') ? '已取消' : '生成失败'
    return [{ rect, index, loading, status }]
  })
  if (!slots.length) return null

  return <div className="generation-canvas-progress" role="region" aria-label="生图画布进度" data-export-hidden="true" data-editor-overlay="true">
    {slots.map(({ rect, index, loading, status }) =>
      <div key={index} className="generation-canvas-slot" style={{
        left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.width}%`, height: `${rect.height}%`,
      }}>
        <span className="generation-canvas-status" role="status" aria-label={`第 ${index + 1} 张图片`} style={{ scale: 100 / zoom }}>
          {loading ? <span className="generation-canvas-spinner" aria-hidden="true" /> : null}
          {status}
        </span>
      </div>)}
  </div>
}
