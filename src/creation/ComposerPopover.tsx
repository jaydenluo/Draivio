import { useDraggableDialog } from '../ui/useDraggableDialog'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { dropdownPosition, isInAnchoredDropdown } from '../ui/dropdownPosition'

export function ComposerPopover({ anchor, width, fixedHeight, preferBelow, onClose, children }: {
  anchor: HTMLElement
  width: number
  fixedHeight?: number
  preferBelow: boolean
  onClose: () => void
  children: ReactNode
}) {
  const root = useRef<HTMLDivElement>(null)
  const draggable = useDraggableDialog(root, true, true)
  const [position, setPosition] = useState({ left: 12, top: 12, width, maxHeight: 440, height: fixedHeight, side: 'top' })

  useLayoutEffect(() => {
    const update = () => {
      const rect = anchor.getBoundingClientRect()
      const popupWidth = Math.min(width, Math.max(0, window.innerWidth - 24))
      const height = fixedHeight ?? Math.min(root.current?.scrollHeight || 440, 440)
      const placement = dropdownPosition(rect, { width: popupWidth, height }, { preferAbove: !preferBelow, gap: 8, edge: 12 })
      const maxHeight = Math.min(height, placement.maxHeight)
      const next = {
        left: placement.left,
        top: placement.top ?? rect.top - 8 - maxHeight,
        width: popupWidth,
        maxHeight,
        height: fixedHeight === undefined ? undefined : maxHeight,
        side: placement.side,
      }
      setPosition((previous) => Object.keys(next).every((key) => previous[key as keyof typeof next] === next[key as keyof typeof next]) ? previous : next)
    }
    update()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    if (root.current) observer?.observe(root.current)
    observer?.observe(anchor)
    const composer = anchor.closest('.ai-composer')
    if (composer) observer?.observe(composer)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [anchor, width, fixedHeight, preferBelow, children])

  useLayoutEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target) && !anchor.contains(event.target) && !isInAnchoredDropdown(root.current, event.target)) onClose()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || (event.target instanceof Node && isInAnchoredDropdown(root.current, event.target))) return
      event.preventDefault()
      event.stopPropagation()
      onClose()
      anchor.focus()
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape, true)
    }
  }, [anchor, onClose])

  const { side, ...style } = position
  return createPortal(<div ref={root} className="composer-anchored-popover" onPointerDown={draggable.onPointerDown} data-side={side} style={{ ...style, ...draggable.style, position: 'fixed' }}>{children}</div>, document.body)
}
