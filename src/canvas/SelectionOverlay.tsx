import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react'
import { TOOL_CANCEL_EVENT } from '../tools/useToolShortcuts'
import { resizeSelection, type Selection, type SelectionPath, type SelectionPoint, type SelectionRect } from './selectionGeometry'

type Props = {
  selection: Selection
  clientPoint: (x: number, y: number) => SelectionPoint
  onPreview: (selection: Selection) => void
  onCommit: (selection: Selection) => void
  onCancel: () => void
  interactive?: boolean
  screenWidth: number
  screenHeight: number
}

const documentBounds = { x: 0, y: 0, width: 100, height: 100 }

function enclosingBounds(points: SelectionPoint[]): SelectionRect {
  const x = Math.min(...points.map(point => point.x)), y = Math.min(...points.map(point => point.y))
  return { x, y, width: Math.max(0.01, Math.max(...points.map(point => point.x)) - x), height: Math.max(0.01, Math.max(...points.map(point => point.y)) - y) }
}

function corners({ x, y, width, height }: SelectionRect) {
  return [{ x, y }, { x: x + width, y }, { x, y: y + height }, { x: x + width, y: y + height }]
}

/** Each expression node gets a luminance mask. Boolean operations never flatten to bounds. */
export function maskDefinitions(path: SelectionPath, id: string): ReactNode {
  return buildMask(path, id).node
}

function buildMask(path: SelectionPath, id: string): { node: ReactNode; bounds: SelectionRect } {
  let body: ReactNode
  let children: ReactNode = null
  let bounds = documentBounds
  const full = (fill: string, mask?: string, area = bounds) => <rect {...area} fill={fill} mask={mask ? `url(#${mask})` : undefined} />
  if (path.type === 'shape') {
    const r = path.rect
    bounds = enclosingBounds(corners(r))
    body = path.kind === 'ellipse' ? <ellipse cx={r.x + r.width / 2} cy={r.y + r.height / 2} rx={r.width / 2} ry={r.height / 2} fill="white" /> : <rect {...r} fill="white" />
  } else if (path.type === 'raster' && path.alpha) {
    const width=path.alphaWidth??path.rows[0].length,height=path.alphaHeight??path.rows.length
    const runs:ReactNode[]=[]
    for(let y=0;y<height;y++)for(let x=0;x<width;){
      const value=path.alpha[y*width+x]??0,start=x
      while(x<width&&(path.alpha[y*width+x]??0)===value)x++
      if(value)runs.push(<rect key={`${y}-${start}`} x={start/width*100} y={y/height*100} width={(x-start)/width*100} height={100/height} fill={`rgb(${value},${value},${value})`}/>)
    }
    body=<g shapeRendering="crispEdges">{runs}</g>
  } else if (path.type === 'raster' || path.type === 'path') {
    if (path.type === 'path' && path.points.length) bounds = enclosingBounds(path.points)
    body = <path d={path.d} fill="white" />
  } else if (path.type === 'boolean') {
    const left = buildMask(path.left, `${id}-l`), right = buildMask(path.right, `${id}-r`)
    children = <>{left.node}{right.node}</>
    bounds = enclosingBounds([...corners(left.bounds), ...corners(right.bounds)])
    body = path.mode === 'intersect' ? <g mask={`url(#${id}-l)`}>{full('white', `${id}-r`)}</g> : <>{full('white', `${id}-l`)}{full(path.mode === 'subtract' ? 'black' : 'white', `${id}-r`)}</>
  } else {
    const source = buildMask(path.source, `${id}-s`)
    children = source.node
    if (path.type === 'inverse') body = <>{full('white')}{full('black', `${id}-s`)}</>
    else {
      const sx = path.type === 'transform' ? path.to.width / path.from.width : 0
      const sy = path.type === 'transform' ? path.to.height / path.from.height : 0
      const matrix = path.type === 'affine' ? path.matrix : [sx, 0, 0, sy, path.to.x - path.from.x * sx, path.to.y - path.from.y * sy]
      const [a, b, c, d, e, f] = matrix
      bounds = enclosingBounds(corners(source.bounds).map(({ x, y }) => ({ x: a * x + c * y + e, y: b * x + d * y + f })))
      body = <g transform={`matrix(${matrix.join(' ')})`}>{full('white', `${id}-s`, source.bounds)}</g>
    }
  }
  return { bounds, node: <>{children}<mask id={id} maskUnits="userSpaceOnUse" {...bounds} style={{ maskType: 'luminance' }}>{full('black')}{body}</mask></> }
}

export function SelectionOverlay({ selection, clientPoint, onPreview, onCommit, onCancel, interactive = true, screenWidth, screenHeight }: Props) {
  const id = `selection-${useId().replace(/:/g, '')}`
  const gesture = useRef<{ handle: string; point: SelectionPoint; selection: Selection; draft: Selection; moved: boolean; target: HTMLElement; pointerId: number } | null>(null)
  useEffect(() => {
    const cancel = (event: Event) => {
      if (!gesture.current) return
      const current = gesture.current
      gesture.current = null
      current.target.releasePointerCapture?.(current.pointerId)
      event.preventDefault()
      onCancel()
    }
    window.addEventListener(TOOL_CANCEL_EVENT, cancel)
    return () => window.removeEventListener(TOOL_CANCEL_EVENT, cancel)
  }, [onCancel])
  const down = (handle: string) => (event: React.PointerEvent<HTMLElement>) => {
    if (!interactive || (event.button !== 0 && event.button !== undefined)) return
    const point = clientPoint(event.clientX, event.clientY)
    event.stopPropagation()
    event.currentTarget.focus()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    gesture.current = { handle, point, selection, draft: selection, moved: false, target: event.currentTarget, pointerId: event.pointerId }
  }
  const move = (event: React.PointerEvent<HTMLElement>) => {
    if (!gesture.current) return
    event.stopPropagation()
    const start = gesture.current
    const point = clientPoint(event.clientX, event.clientY)
    const delta = { x: point.x - start.point.x, y: point.y - start.point.y }
    start.moved = Math.abs(delta.x) + Math.abs(delta.y) > .01
    start.draft = resizeSelection(start.selection, start.handle, delta)
    onPreview(start.draft)
  }
  const up = (event: React.PointerEvent<HTMLElement>) => {
    if (!gesture.current) return
    event.stopPropagation()
    const start = gesture.current
    gesture.current = null
    event.currentTarget.releasePointerCapture?.(event.pointerId)
    if (start.moved) onCommit(start.draft)
    else onCancel()
  }
  const pointerProps = { onPointerMove: move, onPointerUp: up, onPointerCancel: () => { gesture.current = null; onCancel() } }
  const r = selection.rect
  const primitive = selection.path.type === 'shape' ? selection.path : null
  let outline: ReactNode
  if (primitive) {
    const x = primitive.rect.x * screenWidth / 100, y = primitive.rect.y * screenHeight / 100
    const width = primitive.rect.width * screenWidth / 100, height = primitive.rect.height * screenHeight / 100
    const props = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 }
    const contour = primitive.kind === 'ellipse'
      ? <ellipse cx={x + width / 2} cy={y + height / 2} rx={width / 2} ry={height / 2} {...props} />
      : <rect x={x} y={y} width={width} height={height} {...props} />
    outline = <><g color="#16181d">{contour}</g><g color="white" className="selection-marching-stroke">{contour}</g></>
  }
  if (selection.path.type === 'path') {
    const contour = <path d={selection.path.d} transform={`scale(${screenWidth / 100} ${screenHeight / 100})`} fill="none" stroke="currentColor" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    outline = <><g color="#16181d">{contour}</g><g color="white" className="selection-marching-stroke">{contour}</g></>
  }
  return <>
    <svg className="selection-geometry" aria-hidden="true" viewBox={`0 0 ${screenWidth} ${screenHeight}`} preserveAspectRatio="none">
      {outline ?? <>
      <defs>
        {maskDefinitions(selection.path, id)}
        <filter id={`${id}-outline`} filterUnits="userSpaceOnUse" x={r.x * screenWidth / 100 - 2} y={r.y * screenHeight / 100 - 2} width={r.width * screenWidth / 100 + 4} height={r.height * screenHeight / 100 + 4}>
          <feMorphology in="SourceAlpha" operator="erode" radius="1.5" result="interior" />
          <feComposite in="SourceGraphic" in2="interior" operator="out" />
        </filter>
        <linearGradient id={`${id}-stripes`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="4" y2="4" gradientTransform={`scale(${100 / screenWidth} ${100 / screenHeight})`} spreadMethod="repeat">
          <stop offset="0" stopColor="#16181d" />
          <stop offset=".5" stopColor="#16181d" />
          <stop offset=".5" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
      </defs>
      <g filter={`url(#${id}-outline)`}>
        <g transform={`scale(${screenWidth / 100} ${screenHeight / 100})`}>
          <g mask={`url(#${id})`}>
            <rect className="selection-marching-stripes" x={r.x} y={r.y} width={r.width + 800 / screenWidth} height={r.height} fill={`url(#${id}-stripes)`} style={{ '--selection-stripe-shift': `${-800 / screenWidth}px` } as CSSProperties} />
          </g>
        </g>
      </g>
      </>}
    </svg>
    <div className="selection-overlay" aria-label="局部选区" tabIndex={interactive ? 0 : -1} data-selection-kind={selection.kind} style={{ left: `${r.x}%`, top: `${r.y}%`, width: `${r.width}%`, height: `${r.height}%` }}>
      {interactive && r.width > 0 && r.height > 0 ? <>
        {['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((handle) => <button key={handle} type="button" className={`selection-handle handle-${handle}`} aria-label={`调整选区${handle}`} onPointerDown={down(handle)} {...pointerProps} />)}
      </> : null}
    </div>
  </>
}
