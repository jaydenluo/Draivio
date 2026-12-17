import { appDataDir, homeDir, join } from '@tauri-apps/api/path'
import { useCallback, useEffect, useState } from 'react'
import { SettingsDialog } from '../components/SettingsDialog'
import { DialogTitlebar } from '../ui/DialogTitlebar'
import { message } from '../ui/message'
import { modelApi, supportsLocalModels } from './modelApi'
import { MODEL_CATALOG, formatBytes, modelsForKind, type ModelId, type ModelKind } from './modelCatalog'
import { initialModelState, MODEL_INSTALLATION_CHANGED, type ModelState } from './modelManager'
import './model-manager.css'
import '../styles/thin-scrollbar.css'

type Props = { open: boolean; initialKind?: ModelKind; onClose: () => void; onInstalled?: (modelId: ModelId) => void }
type ModelPaths = { models: Record<string, string>; espcn: string }

const MODEL_CONDITIONS = {
  cutout: 'CPU 即可运行，无需独立显卡。',
  upscale: 'CPU 即可运行，无需独立显卡。Intel Mac 的高级超分取决于本机可用的运行环境。',
}

const ESPCN_WEIGHTS = [
  { name: 'ESPCN_x2.pb', size: '86 KB' },
  { name: 'ESPCN_x4.pb', size: '100 KB' },
]

export function ModelManagerDialog({ open, initialKind = 'cutout', onClose, onInstalled }: Props) {
  const [kind, setKind] = useState<ModelKind>(initialKind)
  const [state, setState] = useState(initialModelState)
  const [paths, setPaths] = useState<ModelPaths>()
  const [checking, setChecking] = useState(false)

  const refresh = useCallback(async () => {
    const next = await modelApi.getState()
    setState(current => {
      const merged = { ...next }
      for (const { id } of MODEL_CATALOG) {
        const record = current[id]
        if (next[id]?.status === 'uninstalled' && ['queued', 'preparing', 'downloading', 'paused'].includes(record?.status)) {
          merged[id] = record
        }
      }
      return merged
    })
  }, [])

  useEffect(() => {
    if (!open) return
    setKind(initialKind)
    void refresh().catch(() => message.error('无法读取模型安装状态'))
    let active = true
    let stop: (() => void) | undefined
    void modelApi.onProgress(progress => {
      if (!active) return
      setState(current => ({
        ...current,
        [progress.modelId]: { ...progress, status: progress.status ?? 'downloading' },
      }))
    }).then(unlisten => {
      if (active) stop = unlisten
      else unlisten()
    }).catch(() => {})
    return () => { active = false; stop?.() }
  }, [open, initialKind, refresh])

  useEffect(() => {
    if (!open || !supportsLocalModels) return
    let active = true
    void Promise.all([appDataDir(), homeDir()]).then(async ([data, home]) => {
      const [entries, espcn] = await Promise.all([
        Promise.all(MODEL_CATALOG.map(async ({ id }) => [id, await join(data, 'models', id, 'model.bin')] as const)),
        join(home, '.cache', 'draivio', 'espcn'),
      ])
      if (active) setPaths({ models: Object.fromEntries(entries), espcn })
    }).catch(() => {})
    return () => { active = false }
  }, [open])

  if (!open) return null
  const models = modelsForKind(kind)
  const install = async (modelId: ModelId) => {
    setState(current => ({ ...current, [modelId]: { ...current[modelId], status: 'queued' } }))
    try {
      await modelApi.start(modelId)
      const next = await modelApi.getState()
      setState(current => ({ ...current, [modelId]: next[modelId] }))
      if (next[modelId]?.status === 'installed') {
        window.dispatchEvent(new Event(MODEL_INSTALLATION_CHANGED))
        onInstalled?.(modelId)
      }
    } catch (error) {
      const detail = typeof error === 'string' ? error : error instanceof Error ? error.message : ''
      setState(current => ({
        ...current,
        [modelId]: { ...current[modelId], status: 'failed', error: detail || '下载失败，请重试' },
      }))
    }
  }
  const remove = async (modelId: ModelId) => {
    try {
      await modelApi.remove(modelId)
      await refresh()
      window.dispatchEvent(new Event(MODEL_INSTALLATION_CHANGED))
    } catch {
      message.error('未能更新模型安装状态，请重试')
    }
  }
  const recheck = async () => {
    setChecking(true)
    try {
      await refresh()
      window.dispatchEvent(new Event(MODEL_INSTALLATION_CHANGED))
    } catch {
      message.error('未能检测模型文件，请重试')
    } finally {
      setChecking(false)
    }
  }
  const action = (modelId: ModelId, status: string, unavailableReason?: string) => {
    if (!supportsLocalModels) return <button type="button" disabled>网页版不可用</button>
    if (status === 'installed') return <button type="button" onClick={() => void remove(modelId)}>卸载</button>
    if (unavailableReason) return <button type="button" disabled>暂不可下载</button>
    if (status === 'preparing' || status === 'queued') return <button type="button" disabled>准备中</button>
    if (status === 'downloading') return <button type="button" disabled>下载中</button>
    if (status === 'paused') return <button type="button" onClick={() => void install(modelId)}>继续</button>
    if (status === 'failed') return <button type="button" onClick={() => void install(modelId)}>重试</button>
    return <button type="button" className="primary" onClick={() => void install(modelId)}>安装</button>
  }

  return <SettingsDialog label="模型管理" onClose={onClose} className="model-dialog">
    <DialogTitlebar title="模型管理" onClose={onClose} />
    <p>{supportsLocalModels
      ? '点「安装」会自动准备运行环境并下载权重。同类模型共用环境。也可手动下载，按卡片所示路径和文件名存放。目录不存在时可自行创建，放好后点「重新检测」。'
      : '在桌面版可自动安装或手动放置模型权重。'}</p>
    <div className="model-kind-tabs" role="group" aria-label="模型类型">
      <button type="button" aria-pressed={kind === 'cutout'} onClick={() => setKind('cutout')}>扣图</button>
      <button type="button" aria-pressed={kind === 'upscale'} onClick={() => setKind('upscale')}>超分</button>
    </div>
    <div className="model-list thin-scrollbar" role="region" aria-label="模型列表" tabIndex={0}>
      {models.map(descriptor => {
        const record = state[descriptor.id]
        const progress = record?.totalBytes ? Math.round(record.downloadedBytes / record.totalBytes * 100) : 0
        return <article className="model-card" key={descriptor.id}>
          <div className="model-card-main">
            <div>
              <h3>{descriptor.name}</h3>
              <p>{descriptor.description}</p>
            </div>
            {action(descriptor.id, record?.status ?? 'uninstalled', descriptor.unavailableReason)}
          </div>
          <dl className="model-details">
            <dt>大小</dt><dd>{formatBytes(descriptor.sizeBytes)} · 建议预留 {formatBytes(descriptor.requiredBytes)} 磁盘空间</dd>
            <dt>特点</dt><dd>{descriptor.features}</dd>
            <dt>使用条件</dt><dd>{descriptor.conditions ?? MODEL_CONDITIONS[descriptor.kind]}</dd>
            <dt>保存路径</dt><dd><code>{paths?.models[descriptor.id] ?? `应用数据目录/models/${descriptor.id}/model.bin`}</code>{descriptor.additionalWeight && <><br /><code>{paths?.models[descriptor.id]?.replace(/model\.bin$/, descriptor.additionalWeight.filename) ?? ('应用数据目录/models/' + descriptor.id + '/' + descriptor.additionalWeight.filename)}</code></>}</dd>
          </dl>
          {descriptor.unavailableReason && <p>{descriptor.unavailableReason}</p>}
          {(record?.status === 'downloading' || record?.status === 'queued' || record?.status === 'paused') && <>
            <div className="model-progress" role="progressbar" aria-label={descriptor.name + ' 下载进度'} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: progress + '%' }} />
            </div>
            <small className="model-progress-label">{progress}% · {record.status === 'paused' ? '已暂停' : '后台下载中'}</small>
          </>}
          {record?.status === 'preparing' && <p role="status">正在准备本机运行环境，首次使用需要联网。</p>}
          {record?.status === 'failed' && <p className="model-error">{record.error ?? '下载失败，请重试'}</p>}
          <div className="model-card-links">
            {descriptor.urls.map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer">{descriptor.additionalWeight ? '下载编码器' : index === 0 ? '手动下载' : '备用下载'}</a>)}
            {descriptor.additionalWeight && <a href={descriptor.additionalWeight.url} target="_blank" rel="noreferrer">下载解码器</a>}
            <a href={descriptor.licenseUrl} target="_blank" rel="noreferrer">查看许可证</a>
          </div>
        </article>
      })}
      {kind === 'upscale' && <article className="model-card">
        <h3>ESPCN</h3>
        <p>轻量照片超分，首次执行时自动准备环境并下载所选倍率权重。</p>
        <dl className="model-details">
          <dt>大小</dt><dd>2× 86 KB · 4× 100 KB</dd>
          <dt>特点</dt><dd>原生 2× 和 4×，支持目标分辨率。</dd>
          <dt>使用条件</dt><dd>CPU 即可运行，无需独立显卡。</dd>
          <dt>保存目录</dt><dd><code>{paths?.espcn ?? '~/.cache/draivio/espcn'}</code></dd>
        </dl>
        <p>手动下载的权重保留以下文件名，下次执行时会读取。</p>
        <div className="model-card-links">
          {ESPCN_WEIGHTS.map(({ name, size }) => <a key={name} href={`https://raw.githubusercontent.com/fannymonori/TF-ESPCN/master/export/${name}`} target="_blank" rel="noreferrer">{name} · {size}</a>)}
          <a href="https://github.com/fannymonori/TF-ESPCN/blob/master/LICENSE" target="_blank" rel="noreferrer">查看许可证</a>
        </div>
      </article>}
    </div>
    <footer>
      {supportsLocalModels && <button type="button" className="model-recheck" disabled={checking} onClick={() => void recheck()}>{checking ? '检测中…' : '重新检测'}</button>}
      <button type="button" onClick={onClose}>完成</button>
    </footer>
  </SettingsDialog>
}
