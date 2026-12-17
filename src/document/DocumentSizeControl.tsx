import { SelectField } from '../ui/SelectField'
import { useCallback, useState, type FormEvent } from 'react'
import { useCommandHandler } from '../commands/useCommandHandler'
import { defaultProfile, makeProfile, type IccProfile, type ColorProfileId, type RenderingIntent } from '../color/iccPipeline'
import { SettingsDialog } from '../components/SettingsDialog'
import { NumericScrubber } from '../components/NumericScrubber'
import { DialogTitlebar } from '../ui/DialogTitlebar'
import { useEditor } from '../state/editor'
import { useDocumentWorkspace } from './DocumentWorkspaceProvider'
import { dimensionError, type DocumentAnchor } from './documentGeometry'
import './documentSize.css'
import '../styles/thin-scrollbar.css'

const modes = { canvas: '画布大小', image: '图像大小', new: '新建文档' }
type SizeMode = keyof typeof modes
const anchors: Array<[DocumentAnchor, string, string]> = [
  ['top-left', '左上', '↖'], ['top', '上', '↑'], ['top-right', '右上', '↗'],
  ['left', '左', '←'], ['center', '居中', '•'], ['right', '右', '→'],
  ['bottom-left', '左下', '↙'], ['bottom', '下', '↓'], ['bottom-right', '右下', '↘'],
]
const presets = [
  [1024, 1024, '正方形'], [1080, 1350, '4:5'], [1920, 1080, '16:9'],
  [1080, 1920, '9:16'], [1200, 800, '3:2'],
] as const

export function DocumentSizeControl() {
  const { state } = useEditor()
  const [mode, setMode] = useState<SizeMode | null>(null)
  const close = useCallback(() => setMode(null), [])
  useCommandHandler('size', () => setMode('image'))
  useCommandHandler('canvasSize', () => setMode('canvas'))
  return <>
    <button type="button" className="document-size-trigger" aria-label="文档尺寸" onClick={() => setMode('canvas')}>
      {state.documentWidth} × {state.documentHeight} px
    </button>
    {mode && <DocumentSizeDialog initialMode={mode} onClose={close} />}
  </>
}

function DocumentSizeDialog({ initialMode, onClose }: { initialMode: SizeMode; onClose: () => void }) {
  const { state, dispatch } = useEditor()
  const { newDocument } = useDocumentWorkspace()
  const currentWidth = state.documentWidth
  const currentHeight = state.documentHeight
  const [mode, setMode] = useState(initialMode)
  const [width, setWidth] = useState(String(currentWidth))
  const [height, setHeight] = useState(String(currentHeight))
  const [anchor, setAnchor] = useState<DocumentAnchor>('center')
  const [background, setBackground] = useState(state.documentBackground)
  const [profileId, setProfileId] = useState<ColorProfileId>(state.colorManagement.profile.id)
  const [pixelFormat, setPixelFormat] = useState(state.pixelFormat)
  const [customProfile, setCustomProfile] = useState<IccProfile | null>(
    state.colorManagement.profile.id === 'custom' ? state.colorManagement.profile : null,
  )
  const [intent, setIntent] = useState(state.colorManagement.renderingIntent)
  const [error, setError] = useState<string | null>(null)
  const [iccError, setIccError] = useState<string | null>(null)
  const [loadingIcc, setLoadingIcc] = useState(false)
  const ratio = currentWidth / currentHeight
  const nextWidth = Number(width)
  const nextHeight = Number(height)
  const dimensionProblem = dimensionError(nextWidth, nextHeight)
  const shrinking = nextWidth < currentWidth || nextHeight < currentHeight
  const sizeChanged = nextWidth !== currentWidth || nextHeight !== currentHeight
  const preset = presets.find(([w, h]) => w === nextWidth && h === nextHeight)
  const canvasHint = dimensionProblem || !sizeChanged ? '锚点决定原内容对齐到新画布的位置。'
    : shrinking ? '超出新画布边缘的内容会被裁切。' : '扩展画布，保留图层的像素大小。'
  const setDimension = (dimension: 'width' | 'height', value: string) => {
    setError(null)
    const number = Number(value)
    if (dimension === 'width') {
      setWidth(value)
      if (mode === 'image') setHeight(number > 0 ? String(Math.max(1, Math.round(number / ratio))) : '')
    } else {
      setHeight(value)
      if (mode === 'image') setWidth(number > 0 ? String(Math.max(1, Math.round(number * ratio))) : '')
    }
  }
  const changeMode = (nextMode: SizeMode) => {
    setMode(nextMode)
    setError(null)
    if (nextMode === 'image' && nextWidth > 0) setHeight(String(Math.max(1, Math.round(nextWidth / ratio))))
  }
  const loadProfile = async (file: File) => {
    setIccError(null)
    setLoadingIcc(true)
    try {
      if (file.size > 4 * 1024 * 1024) throw new Error('ICC 配置文件过大（最大 4MB）')
      const profile = makeProfile('custom', new Uint8Array(await file.arrayBuffer()), 'user')
      setCustomProfile({ ...profile, name: file.name })
      setProfileId('custom')
    } catch (cause) {
      setIccError(cause instanceof Error ? cause.message : 'ICC 读取失败')
    } finally {
      setLoadingIcc(false)
    }
  }
  const apply = (event: FormEvent) => {
    event.preventDefault()
    if (loadingIcc) return
    if (dimensionProblem) { setError(dimensionProblem); return }
    if (mode === 'image' && Math.abs(nextWidth / currentWidth - nextHeight / currentHeight) > Math.max(1 / currentWidth, 1 / currentHeight)) {
      setError('图像大小须保持原比例')
      return
    }
    const profile = profileId === 'custom' ? customProfile ?? state.colorManagement.profile
      : profileId === state.colorManagement.profile.id ? state.colorManagement.profile : defaultProfile(profileId)
    const colorManagement = { profile, renderingIntent: intent }
    if (mode === 'new') {
      newDocument({ width: nextWidth, height: nextHeight, background, colorManagement, pixelFormat })
    } else {
      if (sizeChanged || background !== state.documentBackground) {
        dispatch({ type: 'resize-document', width: nextWidth, height: nextHeight, mode, anchor, background })
      }
      if (profile !== state.colorManagement.profile || intent !== state.colorManagement.renderingIntent) {
        dispatch({ type: 'set-color-management', settings: colorManagement })
      }
      if (pixelFormat !== state.pixelFormat) dispatch({ type: 'set-pixel-format', format: pixelFormat })
    }
    onClose()
  }

  return <SettingsDialog label="文档尺寸设置" onClose={onClose} className="document-size-dialog">
    <DialogTitlebar title="文档尺寸" closeLabel="关闭文档尺寸设置" onClose={onClose} />
    <form onSubmit={apply} noValidate>
      <div className="document-size-modes" role="group" aria-label="尺寸操作">
        {(Object.keys(modes) as SizeMode[]).map(option =>
          <button key={option} type="button" aria-pressed={mode === option} onClick={() => changeMode(option)}>{modes[option]}</button>)}
      </div>
      <div className="document-size-body thin-scrollbar">
        {mode === 'new' && <label>常用尺寸<SelectField aria-label="常用文档尺寸" value={preset ? `${preset[0]}x${preset[1]}` : 'custom'} onValueChange={value => {
          if (value === 'custom') return
          const [presetWidth, presetHeight] = value.split('x')
          setWidth(presetWidth)
          setHeight(presetHeight)
          setError(null)
        }}>
          <option value="custom">自定义</option>
          {presets.map(([w, h, label]) => <option key={label} value={`${w}x${h}`}>{label} · {w} × {h}</option>)}
        </SelectField></label>}
        <div className="document-size-fields">
          <NumericScrubber label="宽度" ariaLabel="文档宽度" unit="px" min={1} max={16384}
            value={nextWidth || null} draftValue={width} onDraftChange={value => setDimension('width', value)}
            onChange={value => setDimension('width', String(value))} />
          <NumericScrubber label="高度" ariaLabel="文档高度" unit="px" min={1} max={16384}
            value={nextHeight || null} draftValue={height} onDraftChange={value => setDimension('height', value)}
            onChange={value => setDimension('height', String(value))} />
        </div>
        {mode === 'canvas' && <div className="document-size-anchor">
          <fieldset><legend>内容锚点</legend><div className="document-anchor-grid">
            {anchors.map(([value, name, symbol]) => <button key={value} type="button" aria-label={`锚点${name}`} title={name}
              aria-pressed={anchor === value} onClick={() => setAnchor(value)}>{symbol}</button>)}
          </div></fieldset>
          <p className={shrinking && !dimensionProblem ? 'document-size-crop' : undefined}>{canvasHint}</p>
        </div>}
        {mode === 'image' && <p>保持原比例，缩放图层、文字、笔画和蒙版。</p>}
        <label>背景<SelectField aria-label="文档背景" value={background} onValueChange={value => setBackground(value)}>
          <option value="transparent">透明</option><option value="#ffffff">白色</option><option value="#000000">黑色</option>
          {!['transparent', '#ffffff', '#000000'].includes(background) && <option value={background}>自定义（{background}）</option>}
        </SelectField></label>
        <details className="document-size-advanced">
          <summary>色彩与位深</summary>
          <label>色彩空间<SelectField aria-label="文档色彩空间" value={profileId} onValueChange={value => setProfileId(value as ColorProfileId)}>
            <option value="srgb">sRGB</option><option value="display-p3">Display P3</option>
            {customProfile && <option value="custom">{customProfile.name}</option>}
          </SelectField></label>
          <label>RGB ICC<input aria-label="加载 RGB ICC" type="file" accept=".icc,.icm" disabled={loadingIcc} onChange={event => {
            const file = event.currentTarget.files?.[0]
            if (file) void loadProfile(file)
            event.currentTarget.value = ''
          }} /></label>
          {iccError && <p role="alert">{iccError}</p>}
          <label>渲染意图<SelectField aria-label="渲染意图" value={intent} onValueChange={value => setIntent(value as RenderingIntent)}>
            <option value="relative-colorimetric">相对比色</option><option value="perceptual">感知</option>
            <option value="saturation">饱和度</option><option value="absolute-colorimetric">绝对比色</option>
          </SelectField></label>
          <label>位深<SelectField aria-label="文档位深" value={pixelFormat} onValueChange={value => setPixelFormat(value as typeof pixelFormat)}>
            <option value="rgba8">8 位 RGBA</option><option value="rgba16">16 位 RGBA</option><option value="rgba32f">32 位浮点 RGBA</option>
          </SelectField></label>
          {pixelFormat !== 'rgba8' && <p>当前浏览器导出不可用，源数据保留。{pixelFormat === 'rgba16' ? '导出需桌面编解码器。' : '导出需 OpenEXR 编解码器。'}</p>}
          <p>自定义 RGB ICC 和绝对比色转换需要桌面原生色彩引擎。</p>
        </details>
      </div>
      {error && <p className="document-size-error" role="alert">{error}</p>}
      <footer className="document-size-actions">
        <div className="document-size-summary">
          {mode !== 'new' && <span>{currentWidth} × {currentHeight} <span aria-hidden="true">→</span> </span>}
          <output aria-label="调整后尺寸">{dimensionProblem ? '—' : `${nextWidth} × ${nextHeight} px`}</output>
        </div>
        <button type="button" onClick={onClose}>取消</button>
        <button type="submit" disabled={loadingIcc}>{mode === 'new' ? '创建文档' : '应用尺寸'}</button>
      </footer>
    </form>
  </SettingsDialog>
}
