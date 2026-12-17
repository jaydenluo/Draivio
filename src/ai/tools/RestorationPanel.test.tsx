import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { RestorationPanel } from './RestorationPanel'
import { EditorProvider, initialEditorState, useEditor } from '../../state/editor'
import { MessageHost } from '../../components/MessageHost'

function Harness() {
  const { dispatch } = useEditor()
  return <>
    <button onClick={() => dispatch({
      type: 'restore-project',
      document: {
        layers: [{ ...initialEditorState.layers[0], locked: true }],
      },
    })}>锁定图层</button>
    <RestorationPanel />
    <MessageHost />
  </>
}

it('blocks document upscale before inference when a layer is locked', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch')
  try {
    render(<EditorProvider><Harness /></EditorProvider>)
    fireEvent.click(screen.getByText('锁定图层'))
    fireEvent.click(screen.getByText('执行超分'))
    expect(await screen.findByText(/请先解锁文档中的图层/)).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  } finally {
    fetch.mockRestore()
  }
})
