import { Children, Fragment, isValidElement, useState, type FocusEventHandler, type ReactNode, type Ref } from 'react'
import { DropdownField } from './DropdownField'

type Choice = { id: string; name: string; disabled?: boolean; group?: string }
type ChoiceProps = { value?: string | number; label?: string; disabled?: boolean; children?: ReactNode }

function collectChoices(children: ReactNode, group?: string, disabled = false): Choice[] {
  return Children.toArray(children).flatMap(node => {
    if (!isValidElement<ChoiceProps>(node)) return []
    const props = node.props
    if (node.type === Fragment) return collectChoices(props.children, group, disabled)
    if (node.type === 'optgroup') return collectChoices(props.children, props.label, disabled || props.disabled)
    if (node.type !== 'option') return []
    const text = Children.toArray(props.children).join('').trim().replace(/\s+/g, ' ')
    return [{ id: String(props.value ?? text), name: props.label ?? text, group, disabled: disabled || props.disabled }]
  })
}

export function SelectField({ children, value, defaultValue, onValueChange, disabled, className, triggerRef, onFocus, onBlur, displayValue, onExpandedChange, 'aria-label': label }: {
  children: ReactNode
  value?: string | number
  defaultValue?: string | number
  onValueChange?: (value: string, trigger: HTMLButtonElement) => void
  disabled?: boolean
  className?: string
  triggerRef?: Ref<HTMLButtonElement>
  onFocus?: FocusEventHandler<HTMLButtonElement>
  onBlur?: FocusEventHandler<HTMLButtonElement>
  displayValue?: string
  onExpandedChange?: (expanded: boolean) => void
  'aria-label'?: string
}) {
  const choices = collectChoices(children)
  const [uncontrolled, setUncontrolled] = useState(defaultValue === undefined ? undefined : String(defaultValue))
  const requested = String(value ?? uncontrolled ?? '')
  const selected = choices.some(choice => choice.id === requested) ? requested : choices.find(choice => !choice.disabled)?.id ?? ''
  return <DropdownField label={label ?? ''} options={choices} value={selected} disabled={disabled} className={className}
    selectProps={{ ariaLabel: label, triggerRef, onFocus, onBlur, displayValue, onExpandedChange }}
    onChange={(next, trigger) => {
      if (value === undefined) setUncontrolled(next)
      onValueChange?.(next, trigger)
    }} />
}
