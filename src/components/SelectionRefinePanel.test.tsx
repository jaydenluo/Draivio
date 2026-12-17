import { chooseDropdownOption } from '../test/chooseDropdownOption'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createSelection } from '../canvas/selectionGeometry'
import { SelectionRefinePanel, type SelectionRefinePreviewMode } from './SelectionRefinePanel'

const selection = createSelection('rectangle', { x: 20, y: 20, width: 40, height: 35 })

function renderPanel(overrides: Partial<React.ComponentProps<typeof SelectionRefinePanel>> = {}) {
  const props: React.ComponentProps<typeof SelectionRefinePanel> = {
    selection,
    previewMode: 'overlay',
    brushMode: 'add',
    brushSize: 80,
    onSelectionChange: vi.fn(),
    onPreviewModeChange: vi.fn(),
    onBrushModeChange: vi.fn(),
    onBrushSizeChange: vi.fn(),
    onApply: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  }
  return { ...render(<SelectionRefinePanel {...props} />), props }
}

describe('SelectionRefinePanel', () => {
  it('switches preview mode without closing the refine workspace', () => {
    const onPreviewModeChange = vi.fn<(mode: SelectionRefinePreviewMode) => void>()
    renderPanel({ onPreviewModeChange })

    chooseDropdownOption(screen.getByLabelText('预览模式'), 'black')

    expect(onPreviewModeChange).toHaveBeenCalledWith('black')
    chooseDropdownOption(screen.getByLabelText('预览模式'), 'mask')
    expect(onPreviewModeChange).toHaveBeenLastCalledWith('mask')
    chooseDropdownOption(screen.getByLabelText('预览模式'), 'original')
    expect(onPreviewModeChange).toHaveBeenLastCalledWith('original')
    expect(screen.getByRole('group', { name: '选择并遮住工作区' })).toBeInTheDocument()
  })

  it('applies the refined selection as a layer mask', () => {
    const onApply = vi.fn()
    renderPanel({ onApply })

    chooseDropdownOption(screen.getByLabelText('输出'), 'mask')
    fireEvent.click(screen.getByRole('button', { name: '应用' }))

    expect(onApply).toHaveBeenCalledWith(selection, 'mask', expect.objectContaining({ contrast: 0 }))
  })

  it('changes brush mode and size for edge refinement', () => {
    const onBrushModeChange = vi.fn()
    const onBrushSizeChange = vi.fn()
    renderPanel({ onBrushModeChange, onBrushSizeChange })

    fireEvent.click(screen.getByRole('button', { name: '减去选区' }))
    fireEvent.change(screen.getByRole('spinbutton', { name: '画笔大小' }), { target: { value: '140' } })

    expect(onBrushModeChange).toHaveBeenCalledWith('subtract')
    expect(onBrushSizeChange).toHaveBeenCalledWith(140)
  })

  it('cancels without applying the draft', () => {
    const onCancel = vi.fn()
    const onApply = vi.fn()
    renderPanel({ onCancel, onApply })

    fireEvent.click(screen.getByRole('button', { name: '取消' }))

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onApply).not.toHaveBeenCalled()
  })
})

it('keeps advanced options collapsed and sends their draft changes for preview', () => {
 const onParametersChange = vi.fn()
 renderPanel({ onParametersChange })
 expect(screen.queryByRole('spinbutton', { name: '平滑' })).toBeNull()
 fireEvent.click(screen.getByRole('button', { name: '边缘参数' }))
 fireEvent.change(screen.getByRole('spinbutton', { name: '平滑' }), { target: { value: '5' } })
 expect(onParametersChange).toHaveBeenLastCalledWith(expect.objectContaining({ smooth: 5 }))
})
