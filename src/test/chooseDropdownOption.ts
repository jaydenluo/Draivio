import { fireEvent, screen, within } from '@testing-library/react'

export function chooseDropdownOption(trigger: HTMLElement, value: string) {
  fireEvent.click(trigger)
  const list = screen.getByRole('listbox')
  const option = within(list).getAllByRole<HTMLButtonElement>('option').find(item => item.value === value)
  if (!option || option.disabled) throw new Error(`Cannot select option "${value}"`)
  fireEvent.click(option)
}
