import { toolInstructions } from '../tools/toolHelp'
import { shortcutFor, formatShortcut, useShortcutVersion } from '../commands/shortcuts'
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ToolGroupDefinition, ToolId } from '../tools/toolTypes'
import { ToolIcon } from './ToolIcon'
import { sideMenuPosition } from '../ui/dropdownPosition'

type ToolFlyoutProps = { group: ToolGroupDefinition; selectedToolId: ToolId; anchor: HTMLElement | null; onSelect: (toolId: ToolId) => void; onClose: () => void; recentColors?: string[]; onColorSelect?: (color: string) => void }

export function ToolFlyout({ group, selectedToolId, anchor, onSelect, onClose, recentColors = [], onColorSelect }: ToolFlyoutProps) {
  useShortcutVersion()
  const flyoutRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [placement, setPlacement] = useState('right')
  const [position, setPosition] = useState<React.CSSProperties>({})
  useLayoutEffect(() => {
    if (!anchor) return
    const align = () => {
      const anchorRect = (anchor.closest('.tool-group-entry') ?? anchor).getBoundingClientRect()
      const surface = flyoutRef.current
      const width = surface?.offsetWidth || 190
      const height = surface?.scrollHeight ? surface.scrollHeight + 2 : group.tools.length * 38 + 20
      const { side, ...placement } = sideMenuPosition(anchorRect, { width, height }, 8)
      setPlacement(side)
      setPosition(placement)
    }
    const onScroll = (event: Event) => { if (event.target !== flyoutRef.current) align() }
    align()
    window.addEventListener('resize', align)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      window.removeEventListener('resize', align)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [anchor, group.tools.length, recentColors.length])
  useLayoutEffect(() => { itemRefs.current[group.tools.findIndex((tool) => tool.id === selectedToolId)]?.focus() }, [group, selectedToolId])
  const handleKeyDown = (event: React.KeyboardEvent) => {
    const items = itemRefs.current
    const currentIndex = items.findIndex((item) => item === document.activeElement)
    let nextIndex: number
    switch (event.key) {
      case 'ArrowDown': nextIndex = (currentIndex + 1) % items.length; break
      case 'ArrowUp': nextIndex = (currentIndex - 1 + items.length) % items.length; break
      case 'Home': nextIndex = 0; break
      case 'End': nextIndex = items.length - 1; break
      default: return
    }
    event.preventDefault()
    items[nextIndex]?.focus()
  }
  return createPortal(<div ref={flyoutRef} className={`tool-flyout tool-flyout-${placement}`} role="menu" aria-label={`${group.label}工具`} style={position} onPointerDown={(event) => event.stopPropagation()} onKeyDown={handleKeyDown}>
    <div className="tool-flyout-heading">{group.label}</div>
    {group.tools.map((definition, index) => <button key={definition.id} ref={(node) => { itemRefs.current[index] = node }} type="button" role="menuitem" className={`tool-flyout-item ${definition.id === selectedToolId ? 'active' : ''}`} aria-label={`${definition.label}${shortcutFor(`tool:${definition.id}`) ? ` (${formatShortcut(shortcutFor(`tool:${definition.id}`))})` : ''}`} aria-pressed={definition.id === selectedToolId} title={toolInstructions[definition.id]} onClick={() => { onSelect(definition.id); onClose() }}>
      <ToolIcon toolId={definition.id} /><span>{definition.label}</span>{shortcutFor(`tool:${definition.id}`) ? <kbd>{formatShortcut(shortcutFor(`tool:${definition.id}`))}</kbd> : null}
    </button>)}
    {group.id === 'color-fill' ? <div className="recent-color-palette" role="group" aria-label="最近取色"><span>最近取色</span>{recentColors.length ? <div className="recent-color-swatches">{recentColors.map((color) => <button key={color} type="button" aria-label={`最近颜色 ${color}`} title={color} style={{ backgroundColor: color }} onClick={() => { onColorSelect?.(color); onClose() }} />)}</div> : <small>取色后会保留最近 20 个颜色</small>}</div> : null}
  </div>, document.body)
}
