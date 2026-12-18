import { Resvg } from '@resvg/resvg-js'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { editorReducer, initialEditorState } from '../state/editor'
import { serializeExport } from '../render/serializeExport'
import { BrushScene } from './BrushScene'
import { createSelection } from './selectionGeometry'
import { resizeTransformRect } from './transformGeometry'

test('export a selection entirely beyond the right edge',()=>{
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 100 100')
  svg.innerHTML='<rect x="120" y="10" width="20" height="20" fill="red"/>'
  Object.defineProperty(svg,'viewBox',{value:{baseVal:{x:0,y:0,width:100,height:100}}})
  const source=serializeExport(svg,{range:'selection',selection:createSelection('rectangle',{x:120,y:10,width:20,height:20})})
  const image=new Resvg(source).render()
  expect(image.width).toBe(20)
  expect(Array.from(image.pixels.slice(4*210,4*211))).toEqual([255,0,0,255])
})

test('brush on a transparent layer is clipped to the selection and inherits opacity once',()=>{
  const selection=createSelection('rectangle',{x:0,y:0,width:50,height:100})
  const source=renderToStaticMarkup(<svg width="100" height="100" xmlns="http://www.w3.org/2000/svg"><g opacity={.5}>
    <BrushScene width={100} height={100} strokes={[{id:'s',layerId:'art',mode:'paint',color:'#ff0000',size:40,hardness:100,opacity:100,flow:100,smoothing:0,points:[{x:50,y:50}],selection}]}/>
  </g></svg>)
  const pixels=new Resvg(source).render().pixels
  expect(pixels[4*5040+3]).toBe(128)
  expect(pixels[4*5060+3]).toBe(0)
})

test('painting does not reset opacity or write to a hidden layer',()=>{
  const state={...initialEditorState,layers:[{...initialEditorState.layers[0],id:'image',visible:true,source:'before',opacity:50}]}
  const action={type:'paint-layer' as const,id:'image',source:'after'}
  expect(editorReducer(state,action).layers[0]).toMatchObject({opacity:50,source:'after'})
  const hidden={...state,layers:[{...state.layers[0],visible:false}]}
  expect(editorReducer(hidden,action)).toBe(hidden)
})

test('cut into new layer restores the original in one undo',()=>{
  const state=editorReducer(initialEditorState,{type:'import-image',id:'original-cut',name:'test',source:'before'})
  const result=editorReducer(state,{type:'import-image',id:'copied',name:'selection',source:'pixels',clearSelection:true,
    removal:{type:'delete-selection-pixels',id:'original-cut',source:'remaining'}})
  expect(result.layers[1].source).toBe('remaining')
  expect(result.selectedLayerId).toBe('copied')
  expect(editorReducer(result,{type:'undo'}).layers).toEqual(state.layers)
})

test('centered transform keeps the center and doubles handle travel',()=>{
  expect(resizeTransformRect({x:10,y:10,width:30,height:30},'se',{x:5,y:5},0,true,1,false,true))
    .toEqual({x:5,y:5,width:40,height:40})
})

test('changing brush settings leaves the active marquee and its history untouched',()=>{
  const selection=createSelection('rectangle',{x:1,y:2,width:40,height:50},{feather:4})
  const state={...initialEditorState,selection,selectionVisible:true,toolOptions:{feather:15}}
  const next=editorReducer(state,{type:'set-tool-options',options:{size:35}})
  expect(next.selection).toBe(selection)
  expect(next.undoStack).toBe(state.undoStack)
})

test('solo, undo and redo still allow restoring the original visibility',()=>{
  const state={...initialEditorState,layers:initialEditorState.layers.map(l=>({...l,visible:true,locked:false}))}
  const solo={type:'solo-layer' as const,id:state.layers[0].id}
  const isolated=editorReducer(state,solo)
  expect(isolated.layers.filter(l=>l.visible)).toHaveLength(1)
  const redone=editorReducer(editorReducer(isolated,{type:'undo'}),{type:'redo'})
  expect(editorReducer(redone,solo).layers).toEqual(state.layers)
})

test('undo and redo honor a reduced history limit without losing the next redo',()=>{
  const original=localStorage.getItem('draivio.historyLimit')
  try {
    localStorage.setItem('draivio.historyLimit','10')
    let state=initialEditorState
    for (const opacity of [90,80,70,60]) state=editorReducer(state,{type:'set-layer-opacity',id:'art',opacity})
    localStorage.setItem('draivio.historyLimit','2')
    for(let i=0;i<3;i++) state=editorReducer(state,{type:'undo'})
    expect(state.redoStack).toHaveLength(2)
    state=editorReducer(state,{type:'redo'})
    expect(state.layers[0].opacity).toBe(80)
    state=editorReducer(state,{type:'redo'})
    expect(state.layers[0].opacity).toBe(70)
    expect(state.undoStack).toHaveLength(2)
  } finally {
    if(original===null)localStorage.removeItem('draivio.historyLimit')
    else localStorage.setItem('draivio.historyLimit',original)
  }
})
