import { useEffect, useRef } from 'react'
import { useEditor, type Tool } from '../state/editor'
import { commands, matchesShortcut, toolCommandForKey } from '../commands/shortcuts'
import { executeEditorCommand } from '../commands/editorCommands'

/** Emitted when Escape cancels an in-progress canvas gesture. */
export const TOOL_CANCEL_EVENT = 'draivio:cancel'
export const CANVAS_FIT_EVENT = 'draivio:fit-canvas'

function isEditingText(target: EventTarget | null) {
  if (!(target instanceof Element)) return false
  let node: Element | null = target
  while (node) {
    const element = node as HTMLElement
    if (node.matches('input, textarea, select, [role="combobox"], [role="listbox"], [role="textbox"]')) return true
    // JSDOM may not reflect `element.contentEditable = "true"` as an
    // attribute, so inspect both the property and each ancestor explicitly.
    if (element.isContentEditable || element.contentEditable === 'true') return true
    if (node.hasAttribute('contenteditable') && node.getAttribute('contenteditable') !== 'false') return true
    node = node.parentElement
  }
  return false
}

export function useToolShortcuts() {
  const { state, dispatch } = useEditor()
  const heldSpaceTool = useRef<Tool | null>(null)
  const composing = useRef(false)
  const keyboardButton = useRef<EventTarget | null>(null)

  // Capture the focus origin. Space itself can turn on :focus-visible for a mouse-clicked button.
  useEffect(() => {
    const onFocus = (event: FocusEvent) => {
      const target = event.target
      keyboardButton.current = target instanceof Element && target.matches('button:focus-visible, [role="button"]:focus-visible, [role="tab"]:focus-visible') ? target : null
    }
    const onPointer = () => { keyboardButton.current = null }
    window.addEventListener('focusin', onFocus, true)
    window.addEventListener('pointerdown', onPointer, true)
    return () => {
      window.removeEventListener('focusin', onFocus, true)
      window.removeEventListener('pointerdown', onPointer, true)
    }
  }, [])

  // The active shell unmounts on a tab change, before it can receive keyup.
  useEffect(() => () => {
    if (heldSpaceTool.current !== null) {
      dispatch({ type: 'set-temporary-tool', tool: heldSpaceTool.current })
      heldSpaceTool.current = null
    }
  }, [dispatch])

  useEffect(() => {
    if (state.activeTool !== 'pan') heldSpaceTool.current = null
    const restoreTool = () => {
      if (heldSpaceTool.current === null) return
      dispatch({ type: 'set-temporary-tool', tool: heldSpaceTool.current })
      heldSpaceTool.current = null
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (composing.current || event.isComposing || event.keyCode === 229) return
      const key = event.key.toLowerCase()
      if (isEditingText(event.target) || isEditingText(document.activeElement)) return

      if (event.defaultPrevented || document.querySelector('.result-stage') || document.querySelector('[role="dialog"][aria-modal="true"]')) return
      if (heldSpaceTool.current !== null && key !== 'escape') return
      if (event.target instanceof Element && event.target.closest('[role="menu"]')) return
      if ((key === ' ' || key === 'spacebar') && event.target === keyboardButton.current) return
      if (!event.ctrlKey && !event.metaKey && !event.altKey && ['brush','gradient-brush','pencil','soft-brush','brush-line','eraser','smudge','clone-stamp','healing','mask','dodge','burn'].includes(state.activeTool)) {
        const sign = ['[','{'].includes(key) ? -1 : [']','}'].includes(key) ? 1 : 0
        const size = Number(state.toolOptions.size ?? 20)
        if (sign || /^[0-9]$/.test(key)) {
          event.preventDefault()
          const options = !sign ? { opacity: Number(key) * 10 || 100 }
            : event.shiftKey ? { hardness: Math.min(100, Math.max(0, Number(state.toolOptions.hardness ?? 80) + 25 * sign)) }
            : { size: Math.max(1, Math.min(500, size + sign * (size < 10 ? 1 : size < 100 ? 5 : 10))) }
          dispatch({ type: 'set-tool-options', options })
          return
        }
      }
      if (event.repeat && key !== ' ') return
      if ((state.selectionVisible || state.activeToolGroup === 'selection') &&
          (key === 'delete' || key === 'backspace') && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
        event.preventDefault()
        executeEditorCommand('deleteSelection', state, dispatch)
        return
      }
      const command = commands.find(command => matchesShortcut(event, command.id))
      if (command?.id === 'paste' || (command?.id === 'copy' && window.getSelection()?.toString())) return
      if (command && executeEditorCommand(toolCommandForKey(command.id, state.activeTool, event), state, dispatch)) {
        event.preventDefault()
        return
      }
      if (event.metaKey || event.ctrlKey) return

      if (event.altKey && key !== 'escape') return
      if (key === ' ' || key === 'spacebar') {
        if (heldSpaceTool.current !== null) return
        event.preventDefault()
        heldSpaceTool.current = state.activeTool
        dispatch({ type: 'set-temporary-tool', tool: 'pan' })
        return
      }
      if (key === 'escape') {
        const cancelled = !window.dispatchEvent(new CustomEvent(TOOL_CANCEL_EVENT, { cancelable: true }))
        if (!cancelled && !event.defaultPrevented && state.selectionVisible) dispatch({ type: 'clear-selection' })
        return
      }
      if (heldSpaceTool.current !== null || event.repeat) return

    }

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === ' ' || event.key.toLowerCase() === 'spacebar') restoreTool()
    }

    const onCompositionStart = () => { composing.current = true }
    const onCompositionEnd = () => { composing.current = false }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    const reset = () => { composing.current = false; restoreTool() }
    window.addEventListener('blur', reset)
    window.addEventListener('compositionstart', onCompositionStart)
    window.addEventListener('compositionend', onCompositionEnd)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', reset)
      window.removeEventListener('compositionstart', onCompositionStart)
      window.removeEventListener('compositionend', onCompositionEnd)
    }
  }, [dispatch, state])
}
