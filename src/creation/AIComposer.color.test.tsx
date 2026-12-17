import { installComposerIntentFixture } from '../test/composerIntentFixture'
vi.mock('../ai/planning/semanticIntent', async () => ({understandIntent:(await import('../test/composerIntentFixture')).fixtureUnderstandIntent}))
import { fireEvent,render,screen,waitFor } from '@testing-library/react'
import { vi,beforeEach, expect,it } from 'vitest'
beforeEach(installComposerIntentFixture)
import { EditorProvider,useEditor,type EditorState } from '../state/editor'
import { AIComposer } from './AIComposer'
let latest:EditorState
function Observe(){const {state,dispatch}=useEditor();latest=state;return <button onClick={()=>dispatch({type:'set-selection-rect',rect:{x:20,y:20,width:30,height:30}})}>建立测试选区</button>}
it('confirms, cancels and applies local highlight control through actual Composer without global source mutation',async()=>{render(<EditorProvider><AIComposer/><Observe/></EditorProvider>);fireEvent.click(screen.getByRole('button',{name:'建立测试选区'}));const before=latest.layers;const execute=()=>{fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value:'在选区降低高光'}});fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))};execute();expect(latest.layers).toBe(before);fireEvent.click(await screen.findByRole('button',{name:'取消计划'}));expect(latest.layers).toBe(before);execute();fireEvent.click(await screen.findByRole('button',{name:'确认执行计划'}));await waitFor(()=>expect(latest.layers[0].smartFilters?.items[0].adjustments?.highlights).toBe(-10));expect(latest.layers[0].source).toBe(before[0].source);expect(latest.layers[0].adjustments).toEqual(before[0].adjustments);expect(latest.layers[0].smartFilters!.items[0].selection).toBeDefined()})
