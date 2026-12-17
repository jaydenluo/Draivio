const EDGE = 8
type AnchorRect = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
type MenuSize = { width: number; height: number }

export function dropdownPosition(
  anchor: AnchorRect,
  menu: MenuSize,
  { preferAbove = false, alignRight = false, gap = 4, edge = EDGE } = {},
) {
  const below = Math.max(0, window.innerHeight - edge - anchor.bottom - gap)
  const above = Math.max(0, anchor.top - gap - edge)
  const preferred = preferAbove ? above : below
  const other = preferAbove ? below : above
  const opensAbove = preferred >= menu.height || preferred >= other ? preferAbove : !preferAbove
  const maxWidth = Math.max(0, window.innerWidth - 2 * edge)
  const width = Math.min(menu.width, maxWidth)
  const left = alignRight ? anchor.right - width : anchor.left
  return {
    left: Math.max(edge, Math.min(left, window.innerWidth - width - edge)),
    top: opensAbove ? undefined : anchor.bottom + gap,
    bottom: opensAbove ? window.innerHeight - anchor.top + gap : undefined,
    maxWidth,
    maxHeight: opensAbove ? above : below,
    side: opensAbove ? 'top' as const : 'bottom' as const,
  }
}

export function sideMenuPosition(anchor: AnchorRect, menu: MenuSize, gap = 4) {
  const right = window.innerWidth - EDGE - anchor.right - gap
  const left = anchor.left - EDGE - gap
  if (right < menu.width && left < menu.width) return dropdownPosition(anchor, menu, { gap })
  const maxHeight = Math.max(0, window.innerHeight - 2 * EDGE)
  return {
    left: right >= menu.width ? anchor.right + gap : anchor.left - menu.width - gap,
    top: Math.max(EDGE, Math.min(anchor.top, window.innerHeight - EDGE - Math.min(menu.height, maxHeight))),
    bottom: undefined,
    maxWidth: window.innerWidth - 2 * EDGE,
    maxHeight,
    side: right >= menu.width ? 'right' as const : 'left' as const,
  }
}

export function isDropdownMenuTarget(target: EventTarget | null) {
  return target instanceof Element && !!target.closest('.dropdown-field-menu')
}

export function isInAnchoredDropdown(surface: HTMLElement | null, target: Node) {
  const menuId = (target instanceof Element ? target : target.parentElement)?.closest('.dropdown-field-menu')?.id
  if (!surface || !menuId) return false
  return Array.from(surface.querySelectorAll('[aria-controls]')).some(trigger => trigger.getAttribute('aria-controls') === menuId)
}
