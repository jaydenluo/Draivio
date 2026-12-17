import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import { TOOL_GROUPS } from '../tools/toolRegistry'
import { ToolIcon } from './ToolIcon'

test('provides a visible SVG icon for every registered tool', () => {
  const tools = TOOL_GROUPS.flatMap((group) => group.tools)
  render(<div>{tools.map((tool) => <ToolIcon key={tool.id} toolId={tool.id} />)}</div>)

  expect(document.querySelectorAll('.tool-icon')).toHaveLength(tools.length)
})

test('uses a dedicated subject-selection glyph instead of the generic add glyph', () => {
  const { container } = render(<ToolIcon toolId="subject-select" />)
  expect(container.querySelector('path[d="M12 8v8M8 12h8"]')).toBeNull()
  expect(container.querySelector('circle[cx="12"][cy="8"]')).toBeInTheDocument()
})
