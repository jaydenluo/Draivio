import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent, type CSSProperties } from 'react'
import { COMPOSER_BOTTOM_GAP, constrainComposerPosition, type ComposerPosition } from './composerPosition'

type WindowSize = { width: number; height: number }
type ResizeStart = WindowSize & { left: number; top: number; availableWidth: number; availableHeight: number }
export const composerResizeEdges = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const
type ResizeEdge = typeof composerResizeEdges[number]
const sizeKey = (floating: boolean) => `draivio-chat-size-${floating ? 'floating' : 'docked'}`

export function useComposerDrag(floating: boolean, visible = true) {
  const enabled = floating && visible
  const [size, setSize] = useState<WindowSize | null>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(sizeKey(floating)) ?? 'null')
      return stored && Number.isFinite(stored.width) && stored.width > 0 &&
        Number.isFinite(stored.height) && stored.height > 0 ? stored : null
    } catch { return null }
  })
  const resizing = useRef<(ResizeStart & { edge: ResizeEdge; pointerId: number; x: number; y: number; originalSize: WindowSize | null; originalPosition: ComposerPosition | null }) | null>(null)
  const ref = useRef<HTMLElement>(null)
  const [position, setPosition] = useState<ComposerPosition | null>(null)
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ pointerId: number; x: number; y: number; left: number; top: number; original: ComposerPosition | null } | null>(null)
  const constrain = (x: number, y: number, snap = true) => {
    const box = ref.current, parent = box?.parentElement
    if (!box || !parent) return null
    const reservedWidth = Number.parseFloat(getComputedStyle(parent).getPropertyValue('--composer-right-reserve')) || 0
    return constrainComposerPosition({ x, y }, { width: parent.clientWidth - reservedWidth, height: parent.clientHeight }, { width: box.offsetWidth, height: box.offsetHeight }, snap)
  }
  useEffect(() => {
    const box = ref.current, parent = box?.parentElement
    if (!enabled || !box || !parent) return
    const resize = () => setPosition(previous => previous && !resizing.current ? constrain(previous.x, previous.snapped ? Number.MAX_SAFE_INTEGER : previous.y, previous.snapped) : previous)
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', resize)
      return () => window.removeEventListener('resize', resize)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(parent); observer.observe(box)
    return () => observer.disconnect()
  }, [enabled])
  const onPointerDown = (event: PointerEvent) => {
    if (!enabled || resizing.current || event.button !== 0 || (event.target as HTMLElement).closest('button, input, textarea, select, a')) return
    const box = ref.current, parent = box?.parentElement
    if (!box || !parent) return
    const bounds = box.getBoundingClientRect(), container = parent.getBoundingClientRect()
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: bounds.left - container.left, top: bounds.top - container.top, original: position }
    event.currentTarget.setPointerCapture?.(event.pointerId)
    event.preventDefault(); event.stopPropagation(); setDragging(true)
  }
  const onPointerMove = (event: PointerEvent) => {
    const start = drag.current
    if (!start || start.pointerId !== event.pointerId) return
    setPosition(constrain(start.left + event.clientX - start.x, start.top + event.clientY - start.y))
    event.stopPropagation()
  }
  const onPointerUp = () => { drag.current = null; setDragging(false) }
  const onPointerCancel = () => { if (drag.current) setPosition(drag.current.original); onPointerUp() }
  const measureResize = (): ResizeStart | null => {
    const box = ref.current, parent = box?.parentElement
    if (!box || !parent) return null
    const bounds = box.getBoundingClientRect(), container = parent.getBoundingClientRect()
    const reserve = Number.parseFloat(getComputedStyle(parent).getPropertyValue('--composer-right-reserve')) || 0
    return {
      left: Math.max(12, bounds.left - container.left), top: Math.max(12, bounds.top - container.top),
      width: bounds.width, height: bounds.height,
      availableWidth: parent.clientWidth - reserve, availableHeight: floating ? parent.clientHeight : window.innerHeight,
    }
  }
  const resize = (start: ResizeStart, edge: ResizeEdge, dx: number, dy: number) => {
    const fromLeft = edge.includes('w'), fromTop = edge.includes('n')
    const right = start.left + start.width, bottom = start.top + start.height
    const maxWidth = Math.max(1, fromLeft ? right - 12 : start.availableWidth - start.left - 12)
    const maxHeight = Math.max(1, floating
      ? Math.min(start.availableHeight - COMPOSER_BOTTOM_GAP - 12, fromTop ? bottom - 12 : start.availableHeight - start.top - 12)
      : start.availableHeight - 120)
    const next = {
      width: floating && (fromLeft || edge.includes('e')) ? Math.min(maxWidth, Math.max(280, start.width + (fromLeft ? -dx : dx))) : start.width,
      height: fromTop || edge.includes('s') ? Math.min(maxHeight, Math.max(200, start.height + (fromTop ? -dy : dy))) : start.height,
    }
    setSize(next)
    if (floating) setPosition({ x: fromLeft ? right - next.width : start.left, y: fromTop ? bottom - next.height : start.top, snapped: false })
    return next
  }
  const saveSize = (next: WindowSize | null) => {
    if (!next) return
    try { localStorage.setItem(sizeKey(floating), JSON.stringify(next)) }
    catch { /* The current window can still be resized without storage. */ }
  }
  const cancelResize = (event: PointerEvent<HTMLButtonElement>) => {
    const start = resizing.current
    if (!start || start.pointerId !== event.pointerId) return
    resizing.current = null
    setSize(start.originalSize)
    setPosition(start.originalPosition)
  }
  const resizeHandlers = (edge: ResizeEdge) => ({
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (event.button !== 0 || resizing.current || drag.current) return
      const start = measureResize()
      if (!start) return
      resizing.current = { ...start, edge, pointerId: event.pointerId, x: event.clientX, y: event.clientY, originalSize: size, originalPosition: position }
      event.currentTarget.setPointerCapture?.(event.pointerId)
      event.preventDefault()
      event.stopPropagation()
    },
    onPointerMove(event: PointerEvent<HTMLButtonElement>) {
      const start = resizing.current
      if (!start || start.pointerId !== event.pointerId) return
      resize(start, start.edge, event.clientX - start.x, event.clientY - start.y)
    },
    onPointerUp(event: PointerEvent<HTMLButtonElement>) {
      const start = resizing.current
      if (!start || start.pointerId !== event.pointerId) return
      resizing.current = null
      if (event.clientX !== start.x || event.clientY !== start.y) {
        saveSize(resize(start, start.edge, event.clientX - start.x, event.clientY - start.y))
      } else {
        setSize(start.originalSize)
        setPosition(start.originalPosition)
      }
    },
    onPointerCancel: cancelResize,
    onLostPointerCapture: cancelResize,
    onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
      const step = 16
      const dx = floating ? event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0 : 0
      const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0
      if (!dx && !dy) return
      const start = measureResize()
      if (!start) return
      event.preventDefault()
      event.stopPropagation()
      saveSize(resize(start, edge, dx, floating ? dy : -dy))
    },
  })
  const style: CSSProperties = {
    ...(size && { width: floating ? size.width : undefined, height: size.height }),
    ...(enabled && position && { left: position.x, top: position.y, bottom: 'auto', transform: 'none' }),
  }
  return { ref, style, dragging, resized: size !== null, resizeHandlers, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onLostPointerCapture: onPointerUp } }
}
