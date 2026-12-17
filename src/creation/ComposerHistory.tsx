import { useLayoutEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useEditor } from '../state/editor'
import { GenerationProgress, useImageGeneration, type GenerationRecord, type SmartRecord } from './ImageGeneration'
import './composerHistory.css'
import {useResultDelivery} from './ResultDelivery'

function ConversationTurn({record, label, pendingStatus, children}: {
  record: GenerationRecord | SmartRecord
  label: string
  pendingStatus?: ReactNode
  children: ReactNode
}) {
  const {dispatch} = useEditor()
  const {prompt, attachment, createdAt} = record
  return <article className="composer-history-turn" aria-label={label}>
    <div className="composer-history-user" role="group" aria-label="用户消息">
      <div className="composer-history-bubble">
        <p className="composer-history-prompt">{prompt || '无提示词'}</p>
        {attachment ? <figure className="composer-history-reference">
          <img src={attachment.source} alt={`参考图 ${attachment.name}`}/>
          <figcaption title={attachment.name}>{attachment.name}</figcaption>
        </figure> : null}
      </div>
      <div className="composer-history-meta">
        <time dateTime={createdAt}>{new Date(createdAt).toLocaleTimeString('zh-CN', {hour:'2-digit', minute:'2-digit'})}</time>
        {prompt ? <button type="button" className="composer-history-reuse" onClick={()=>dispatch({type:'set-prompt', prompt})}>复用提示词</button> : null}
      </div>
    </div>
    <div className="composer-history-task" role="group" aria-label="AI 处理结果">
      {pendingStatus ? <span className="composer-history-shimmer" role="status">{pendingStatus}</span> : children}
    </div>
  </article>
}

export function ComposerHistory({children, activeSmartId, pendingStatus}: {children?: ReactNode; activeSmartId?: string; pendingStatus?: ReactNode}) {
  const {records, smartRecords} = useImageGeneration()
  const delivery=useResultDelivery()
  const {state} = useEditor()
  const entries: Array<{kind:'image';record:GenerationRecord}|{kind:'smart';record:SmartRecord}> = [...records.map(record=>({kind:'image' as const,record})),...smartRecords.map(record=>({kind:'smart' as const,record}))].sort((a,b)=>a.record.createdAt.localeCompare(b.record.createdAt))
  const [collapsed, setCollapsed] = useState(false)
  const listId = useId()
  const scroll = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  const newest = entries.at(-1)?.record.id ?? ''
  useLayoutEffect(() => { pinned.current=true; setCollapsed(false) }, [newest, activeSmartId])
  useLayoutEffect(() => {
    const list = scroll.current
    if (list && !collapsed && pinned.current) list.scrollTop = list.scrollHeight
  }, [records, smartRecords, children, collapsed, pendingStatus])
  if ((!entries.length && !children) || state.composerMinimized) return null
  return <section className="composer-history" aria-label="AI 聊天记录">
    <button type="button" className="composer-history-toggle" aria-label={collapsed?'展开聊天记录':'收起聊天记录'} aria-expanded={!collapsed} aria-controls={listId} onClick={()=>{pinned.current=true;setCollapsed(value=>!value)}}>
      <span>聊天记录{entries.length ? ` · ${entries.length}` : ''}</span><span aria-hidden="true">{collapsed?'⌄':'⌃'}</span>
    </button>
    {!collapsed ? <div ref={scroll} id={listId} className="composer-history-scroll" onScroll={event=>{const node=event.currentTarget;pinned.current=node.scrollHeight-node.scrollTop-node.clientHeight<24}}>
      {entries.map(entry=>{
        if(entry.kind==='smart'){
          const record=entry.record
          const activeResponse = record.id===activeSmartId ? children : null
          return <ConversationTurn key={record.id} record={record} label="智能操作记录" pendingStatus={record.id===activeSmartId ? pendingStatus : undefined}>
            {activeResponse || (record.error
              ? <p className="generation-error" role="alert">{record.error}</p>
              : record.status === '已取消' && record.summary
                ? <details><summary>已取消 · 查看计划反馈</summary><p style={{whiteSpace:'pre-wrap'}}>{record.summary}</p></details>
                : <p>{record.summary || record.status}</p>)}
          </ConversationTurn>
        }
        const record=entry.record
        const results = state.aiResults.filter(result=>result.request?.generationJob?.batchId===record.id).slice().reverse()
        const operation = record.mode==='edit' ? '修改图片' : '生成图片'
        return <ConversationTurn key={record.id} record={record} label={`${operation}：${record.prompt || '无提示词'}`}>
          <GenerationProgress record={record}/>
          {results.length ? <div className="composer-history-results">{results.map((result,index)=><button type="button" key={result.id} title="在画布中预览" aria-label={`预览生成图片 ${index+1}`} onClick={()=>delivery.open(result.id,results.map(item=>item.id))}><img src={result.thumbnail||result.source} alt={`生成结果 ${index+1}`}/></button>)}</div> : null}
        </ConversationTurn>
      })}
      {!activeSmartId ? children : null}
    </div> : null}
  </section>
}
