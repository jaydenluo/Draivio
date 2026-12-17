import { MaskDefinitions } from './MaskOverlay'
import { Fragment, useId, type ReactNode } from 'react'
import type { RasterBounds } from './selectionPixelMove'
import { brushGradientAxis, strokeSvgPath, type BrushStroke } from './BrushEngine'

function Stroke({ stroke, erase = false, width, height }: { stroke: BrushStroke; erase?: boolean; width: number; height: number }) {
  const id = `soft-${useId().replaceAll(':', '')}`
  const gradientId = `${id}-gradient`
  const axis = erase ? null : brushGradientAxis(stroke, width, height)
  const paint = axis ? `url(#${gradientId})` : erase ? 'black' : stroke.color
  const first = stroke.points[0]
  if (!first) return null
  const blur = (100 - stroke.hardness) / 100 * stroke.size / 5
  const padding = stroke.size / 2 + blur * 3
  let minX = first.x * width / 100, maxX = minX, minY = first.y * height / 100, maxY = minY
  for (const point of stroke.points) {
    minX = Math.min(minX, point.x * width / 100); maxX = Math.max(maxX, point.x * width / 100)
    minY = Math.min(minY, point.y * height / 100); maxY = Math.max(maxY, point.y * height / 100)
  }
  const maskId = id + '-selection'
  return <g mask={stroke.selection ? `url(#${maskId})` : undefined} className="brush-stroke"  data-stroke={stroke.id} opacity={stroke.opacity / 100 * stroke.flow / 100}>
    <defs>
      {stroke.selection && MaskDefinitions({ selection: stroke.selection, strokes: [], inverted: false, applied: true }, maskId, width, height, stroke.selection.rect)}
      {axis?<linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={axis.from.x} y1={axis.from.y} x2={axis.to.x} y2={axis.to.y} colorInterpolation="sRGB"><stop offset="0" stopColor={stroke.color}/><stop offset="1" stopColor={stroke.endColor}/></linearGradient>:null}<filter id={id} filterUnits="userSpaceOnUse" x={minX - padding} y={minY - padding} width={maxX - minX + padding * 2} height={maxY - minY + padding * 2}><feGaussianBlur stdDeviation={blur} /></filter></defs>
    <g filter={stroke.hardness < 100 ? `url(#${id})` : undefined}>
      {stroke.points.length === 1 ? <circle cx={first.x * width / 100} cy={first.y * height / 100} r={stroke.size / 2} fill={paint} /> : <path d={strokeSvgPath(stroke, width, height)} fill="none" stroke={paint} strokeWidth={stroke.size} strokeLinecap="round" strokeLinejoin="round" />}
    </g>
  </g>
}

export function BrushScene({ strokes, baseByLayer = {}, objectsByLayer = {}, order = [], width = 500, height = 625, coverage = { x: 0, y: 0, width, height } }: { strokes: BrushStroke[]; baseByLayer?: Record<string, ReactNode>; objectsByLayer?: Record<string, { id: string; node: ReactNode }[]>; order?: string[]; width?: number; height?: number; coverage?: RasterBounds }) {
  const prefix = `brush-${useId().replaceAll(':', '')}`
  const layers = Array.from(new Set([...Object.keys(baseByLayer), ...Object.keys(objectsByLayer), ...strokes.map((stroke) => stroke.layerId)]))
  const positions = new Map(order.map((id, index) => [id, index]))
  return <>{layers.map((layer) => {
    let content: ReactNode = baseByLayer[layer] ?? null
    const entries = [
      ...(objectsByLayer[layer] ?? []).map((object) => ({ id: object.id, node: object.node, stroke: null as BrushStroke | null })),
      ...strokes.filter((value) => value.layerId === layer).map((stroke) => ({ id: stroke.id, node: null as ReactNode, stroke })),
    ].sort((a, b) => (positions.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (positions.get(b.id) ?? Number.MAX_SAFE_INTEGER))
    for (const entry of entries) {
      const stroke = entry.stroke
      if (!stroke) { content = <Fragment key={entry.id}>{content}{entry.node}</Fragment>; continue }
      if (stroke.mode === 'erase') {
        const maskId = `${prefix}-${stroke.id}`
        content = <Fragment key={stroke.id}><defs><mask id={maskId} data-eraser={stroke.id} maskUnits="userSpaceOnUse" {...coverage} style={{ maskType: 'luminance' }}><rect {...coverage} fill="white" /><Stroke stroke={stroke} erase width={width} height={height} /></mask></defs><g mask={`url(#${maskId})`}>{content}</g></Fragment>
      } else if (stroke.mode === 'paint') content = <Fragment key={stroke.id}>{content}<Stroke stroke={stroke} width={width} height={height} /></Fragment>
    }
    return <g key={layer} data-layer={layer}>{content}</g>
  })}</>
}
