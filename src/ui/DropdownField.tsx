import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEventHandler, type Ref } from 'react'
import { createPortal } from 'react-dom'
import '../styles/thin-scrollbar.css'
import './dropdown-field.css'
import { dropdownPosition } from './dropdownPosition'

type Option<Value> = { id: Value; name: string; reason?: string; disabled?: boolean; group?: string }

export function DropdownField<Value extends string | number>({ label, options, value, onChange, onOpen, disabled = false, minMenuWidth = 0, className = '', selectProps }: {
  label: string
  options: readonly Option<Value>[]
  value: Value
  onChange: (value: Value, trigger: HTMLButtonElement) => void
  onOpen?: () => void
  disabled?: boolean
  minMenuWidth?: number
  className?: string
  selectProps?: {
    ariaLabel?: string
    displayValue?: string
    triggerRef?: Ref<HTMLButtonElement>
    onFocus?: FocusEventHandler<HTMLButtonElement>
    onBlur?: FocusEventHandler<HTMLButtonElement>
    onExpandedChange?: (expanded: boolean) => void
  }
}) {
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const search = useRef({ text: '', time: 0 })
  const id = useId()
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<React.CSSProperties>({})
  const active = open && !disabled
  const selectedOption = options.find(option => option.id === value)
  useEffect(() => { selectProps?.onExpandedChange?.(active) }, [active, selectProps?.onExpandedChange])
  const close = (restoreFocus = false) => {
    setOpen(false)
    if (restoreFocus) trigger.current?.focus({ preventScroll: true })
  }
  const show = () => {
    search.current = { text: '', time: 0 }
    onOpen?.()
    setOpen(true)
  }

  useLayoutEffect(() => {
    if (!active) return
    const align = () => {
      const rect = trigger.current?.getBoundingClientRect()
      const list = menu.current
      if (!rect || !list) return
      const width = Math.max(0, Math.min(Math.max(rect.width, minMenuWidth), window.innerWidth - 16))
      const { side: _, maxWidth: _maxWidth, ...placement } = dropdownPosition(rect,
        { width: Math.max(width, list.getBoundingClientRect().width), height: list.scrollHeight + 2 })
      setPosition({ ...placement, '--dropdown-min-width': `${Math.max(rect.width, minMenuWidth)}px` } as React.CSSProperties)
    }
    align()
    const selected = menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]:not(:disabled), [aria-selected="true"]:not(:disabled)')
    const initialItem = selected ?? menu.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')
    initialItem?.focus({ preventScroll: true })
    const revealSelection = requestAnimationFrame(() => {
      if (!initialItem || !menu.current) return
      if (initialItem.offsetTop >= menu.current.clientHeight) menu.current.scrollTop = initialItem.offsetTop - 4
    })
    const onScroll = (event: Event) => { if (event.target !== menu.current) align() }
    window.addEventListener('resize', align)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      cancelAnimationFrame(revealSelection)
      window.removeEventListener('resize', align)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [active, minMenuWidth, options.length])

  useEffect(() => {
    if (!active) return
    const outside = (event: PointerEvent) => {
      const target = event.target as Node
      if (!trigger.current?.contains(target) && !menu.current?.contains(target)) setOpen(false)
    }
    const blur = () => setOpen(false)
    document.addEventListener('pointerdown', outside)
    window.addEventListener('blur', blur)
    return () => {
      document.removeEventListener('pointerdown', outside)
      window.removeEventListener('blur', blur)
    }
  }, [active])
  useEffect(() => { if (disabled) setOpen(false) }, [disabled])

  const triggerButton = <button type="button" ref={selectProps?.triggerRef ? node => {
      trigger.current = node
      if (typeof selectProps.triggerRef === 'function') selectProps.triggerRef(node)
      else if (selectProps.triggerRef) selectProps.triggerRef.current = node
    } : trigger}
      className={`dropdown-field-trigger ${selectProps ? `select-field-trigger ${className}` : ''}`.trim()}
      role={selectProps ? 'combobox' : undefined}
      value={value}
      aria-label={selectProps ? selectProps.ariaLabel : `${label}：${selectedOption?.name ?? value}`}
      aria-haspopup={selectProps ? 'listbox' : 'menu'} aria-expanded={active} aria-controls={active ? id : undefined}
      disabled={disabled} onFocus={selectProps?.onFocus} onBlur={selectProps?.onBlur}
      onClick={() => active ? close(true) : show()}
      onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          event.stopPropagation()
          show()
        }
      }}>
      <span className="dropdown-field-value">{selectProps?.displayValue ?? selectedOption?.name ?? value}</span><span aria-hidden="true">⌄</span>
    </button>
  const popup = active && createPortal(<div className="dropdown-field-menu thin-scrollbar" id={id} ref={menu} role={selectProps ? 'listbox' : 'menu'}
      aria-label={label ? `选择${label}` : undefined} style={position}
      onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onWheel={event => event.stopPropagation()} onKeyDown={event => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        close(true)
        return
      }
      if (event.key === 'Tab') { close(true); return }
      event.stopPropagation()
      const items = Array.from(menu.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
      const current = items.indexOf(document.activeElement as HTMLButtonElement)
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        if (event.key.length !== 1 || event.key === ' ' || event.metaKey || event.ctrlKey || event.altKey || event.nativeEvent.isComposing) return
        const letter = event.key.toLocaleLowerCase()
        const now = Date.now()
        const text = now - search.current.time < 500 ? search.current.text + letter : letter
        search.current = { text, time: now }
        const prefix = [...text].every(character => character === letter) ? letter : text
        const start = current + (prefix.length === 1 ? 1 : 0)
        const ordered = [...items.slice(start), ...items.slice(0, start)]
        ordered.find(item => item.dataset.optionName?.toLocaleLowerCase().startsWith(prefix))?.focus()
        event.preventDefault()
        return
      }
      event.preventDefault()
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
        (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      items[next]?.focus()
    }}>
      {options.map((option, index) => <div key={`${option.id}:${index}`} className="dropdown-field-option">
        {option.group && option.group !== options[index - 1]?.group && <div className="dropdown-field-group">{option.group}</div>}
        <button type="button" value={option.id} data-option-name={option.name} role={selectProps ? 'option' : 'menuitemradio'}
          aria-selected={selectProps ? value === option.id : undefined} aria-checked={selectProps ? undefined : value === option.id}
          disabled={!!option.reason || option.disabled} onClick={() => {
            const anchor = trigger.current
            close(true)
            if (anchor) onChange(option.id, anchor)
          }}>
        <span className="dropdown-field-check" aria-hidden="true">{value === option.id ? '✓' : ''}</span>
        <span>{option.name}</span>
        {option.reason && <small>{option.reason}</small>}
        </button></div>)}
    </div>, document.body)
  if (selectProps) return <>{triggerButton}{popup}</>
  return <div className={`tool-option-field ${className}`.trim()}><span>{label}</span>{triggerButton}{popup}</div>
}
