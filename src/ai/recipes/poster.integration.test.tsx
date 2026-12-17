import {it,expect} from 'vitest'
import {render,screen,fireEvent} from '@testing-library/react'
import {EditorProvider} from '../../state/editor'
import {CreativeTools} from '../../components/CreativeTools'
it('exposes the poster recipe from the production creative tools',()=>{render(<EditorProvider><CreativeTools onClose={()=>{}}/></EditorProvider>);fireEvent.click(screen.getByRole('button',{name:'海报排版'}));expect(screen.getByRole('dialog',{name:'创作工具'})).toContainElement(screen.getByRole('region',{name:'海报排版工作区'}));expect(screen.getByLabelText('海报标题')).toBeInTheDocument()})
