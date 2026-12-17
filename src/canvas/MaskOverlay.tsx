import { useId } from 'react'
import { strokeSvgPath, type BrushStroke } from './BrushEngine'
import type { LayerMask } from './documentTypes'
import type { SelectionRect } from './selectionGeometry'
import { maskDefinitions } from './SelectionOverlay'

function MaskStroke({ stroke, id, width, height }: { stroke: BrushStroke; id: string; width: number; height: number }) {
  const first = stroke.points[0]
  if (!first) return null
  const blur = (100 - stroke.hardness) / 100 * stroke.size / 5
  const padding = stroke.size / 2 + blur * 3
  let minX = first.x * width / 100, maxX = minX, minY = first.y * height / 100, maxY = minY
  for (const point of stroke.points) {
    minX = Math.min(minX, point.x * width / 100); maxX = Math.max(maxX, point.x * width / 100)
    minY = Math.min(minY, point.y * height / 100); maxY = Math.max(maxY, point.y * height / 100)
  }
  return <g data-mask-stroke={stroke.id} opacity={stroke.opacity / 100 * stroke.flow / 100}>
    <defs><filter id={id} filterUnits="userSpaceOnUse" x={minX - padding} y={minY - padding} width={maxX - minX + padding * 2} height={maxY - minY + padding * 2}><feGaussianBlur stdDeviation={blur} /></filter></defs>
    <g filter={stroke.hardness < 100 ? `url(#${id})` : undefined}>
      {stroke.points.length === 1 ? <circle cx={first.x * width / 100} cy={first.y * height / 100} r={stroke.size / 2} fill="black" /> : <path d={strokeSvgPath(stroke, width, height)} stroke="black" strokeWidth={stroke.size} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
    </g>
  </g>
}

/** White retains pixels. Brush marks and the gradient's end hide them. */
export function MaskDefinitions(mask: LayerMask, id: string, width = 500, height = 625, extent: SelectionRect = { x: 0, y: 0, width: 100, height: 100 }) {
  const selectionId = `${id}-selection`
  const selectionPixelsId = `${id}-selection-pixels`
  const rawId = `${id}-raw`
  const gradientId = `${id}-gradient`
  const featherId = `${id}-feather`
  const refineBlurId = `${id}-refine-blur`
  const refineMorphId = `${id}-refine-morph`
  const refinement = mask.refinement?.alphaBaked ? undefined : mask.refinement
  const smoothAmount = refinement?.smooth ?? 0
  const featherAmount = refinement?.feather ?? 0
  const bounds = { x: extent.x * width / 100, y: extent.y * height / 100, width: extent.width * width / 100, height: extent.height * height / 100 }
  return <>
    {mask.selection ? <>
      {maskDefinitions(mask.selection.path, selectionId)}
      {(mask.selection.feather || featherAmount) > 0 ? <filter id={featherId} filterUnits="userSpaceOnUse" {...bounds}><feGaussianBlur stdDeviation={mask.selection.feather + featherAmount} /></filter> : null}
      {smoothAmount > 0 ? <filter id={refineBlurId} filterUnits="userSpaceOnUse" {...bounds}><feGaussianBlur stdDeviation={smoothAmount} /></filter> : null}
      {refinement?.shift ? <filter id={refineMorphId} filterUnits="userSpaceOnUse" {...bounds}><feMorphology operator={refinement.shift > 0 ? 'dilate' : 'erode'} radius={Math.abs(refinement.shift)} /></filter> : null}
      <mask id={selectionPixelsId} data-refinement-density={refinement?.density ?? 100} data-refinement-order="smooth-shift-feather-density" maskUnits="userSpaceOnUse" {...bounds} style={{ maskType: 'luminance' }}>
        <rect {...bounds} fill="black" />
        <g opacity={Math.max(0, Math.min(2, (refinement?.density ?? 100) / 100))} filter={featherAmount || mask.selection.feather ? `url(#${featherId})` : undefined}><g filter={refinement?.shift ? `url(#${refineMorphId})` : undefined} transform={`scale(${width / 100} ${height / 100})`}><g filter={smoothAmount ? `url(#${refineBlurId})` : undefined}><rect {...extent} fill="white" mask={`url(#${selectionId})`} /></g></g></g>
      </mask>
    </> : null}
    {mask.gradient ? <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={mask.gradient.from.x * width / 100} y1={mask.gradient.from.y * height / 100} x2={mask.gradient.to.x * width / 100} y2={mask.gradient.to.y * height / 100}><stop stopColor="white" /><stop offset="1" stopColor="black" /></linearGradient> : null}
    <mask id={rawId} maskUnits="userSpaceOnUse" {...bounds} style={{ maskType: 'luminance' }}>
      <rect {...bounds} fill="black" />
      <rect {...bounds} fill={mask.gradient ? `url(#${gradientId})` : 'white'} mask={mask.selection ? `url(#${selectionPixelsId})` : undefined} />
      {mask.strokes.map((stroke, index) => <MaskStroke key={stroke.id} stroke={stroke} id={`${id}-stroke-${index}`} width={width} height={height} />)}
    </mask>
    <mask id={id} data-inverted={mask.inverted} maskUnits="userSpaceOnUse" {...bounds} style={{ maskType: 'luminance' }}>
      <rect {...bounds} fill={mask.inverted ? 'white' : 'black'} />
      <rect {...bounds} fill={mask.inverted ? 'black' : 'white'} mask={`url(#${rawId})`} />
    </mask>
  </>
}

/** Editor-only overlay; kept outside .canvas-art so export never includes red. */
export function MaskOverlay({ mask, transform, width = 500, height = 625, contentWidth = width, contentHeight = height }: { mask: LayerMask; transform?: string; width?: number; height?: number; contentWidth?: number; contentHeight?: number }) {
  const id = `mask-preview-${useId().replaceAll(':', '')}`
  if (mask.applied) return null
  return <svg className="mask-preview" aria-label="蒙版红色预览" data-editor-overlay="true" viewBox={`0 0 ${width} ${height}`} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
    <defs>{MaskDefinitions({ ...mask, inverted: !mask.inverted }, id, contentWidth, contentHeight)}</defs>
    <g data-mask-preview-transform="true" transform={transform}><rect data-mask-red="true" width={contentWidth} height={contentHeight} fill="#ff4d5b" opacity="0.4" mask={`url(#${id})`} /></g>
  </svg>
}
