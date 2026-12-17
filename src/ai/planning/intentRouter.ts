export type IntentLayer = {
  id: string
  name: string
  className?: string
  visible?: boolean
  locked?: boolean
}

export type IntentContext = {
  selectionVisible: boolean
  hasImageTarget?: boolean
  selectedLayerId: string
  selectedLayerIds: string[]
  layers: readonly IntentLayer[]
}

export type AIIntentKind = 'generate' | 'image-edit' | 'smart-plan'
export type AIIntentConfidence = 'high' | 'medium' | 'low'
export type AIIntent = {
  kind: AIIntentKind
  confidence: AIIntentConfidence
  scopeIds: string[]
  reason: string
  mixed?: boolean
  imageTarget?: 'selection' | 'document' | 'upload'
}

const imageEditWords = /改成|改为|更改为|换成|变成|翻译(?:成|为)|替换|重绘|生成式?填充|去掉|移除|抠图|修复|换背景|扩展画布|补全|重新生成|润色|修改|擦除|去除|\b(?:replace|remove|retouch|repaint|edit)\b/i
const imageGenerationWords = /^(?:(?:请(?:帮我)?|帮我|给我|再)\s*)?(?:生成(?!式?填充|的)|画(?!布|面|板|笔|风|质)|创作|绘制|(?:制作|做)(?=一?[张幅]|海报)|来(?=一[张幅]))|^文生图|^(?:please\s+)?(?:new|create|generate|draw)\s+(?:an?\s+)?(?:image|picture|illustration|poster)/i
const layoutWords = /移动|移到|移至|挪到|向左|向右|向上|向下|旋转|缩放|缩小|放大字体|对齐|居中|分组|重命名|改名|透明度|排序|锁定|解锁|复制|删除(?:当前|图层|文字|标题)|隐藏|显示|\b(?:move|align|rotate|rename|center|resize)\b/i
const visualObjectWords = /天空|背景|人物|主体|画面|图片|图像|照片|颜色|色调|风格|光线|细节|选区|上传|原图|附件|\b(?:background|sky|subject|image|picture|photo)\b/i
const deterministicEditWords = /高光|阴影|曝光|饱和度|亮度|对比度|色阶|曲线|色温|暖一点|冷一点|锐化|降噪|模糊/
const planRequest = /(?:规划|拟定|建立|制定|设计).*(?:方案|计划)|^撤销(?:刚才|上次|本次编辑)/
const selectedAreaWords = /这里|这儿|这段|这块|这部分|这个区域|选中(?:的)?(?:区域|地方|部分|文字)/
const wholeDocumentWords = /整个文档|整个画布|全图|所有图层|全部图层|所有对象|全部对象/

function selectedScope(context: IntentContext): string[] {
  const selected = context.selectedLayerIds.filter(id => context.layers.some(layer => layer.id === id))
  if (selected.length) return [...new Set(selected)]
  return context.selectedLayerId && context.layers.some(layer => layer.id === context.selectedLayerId) ? [context.selectedLayerId] : []
}

function mentionedScope(input: string, context: IntentContext): string[] {
  if (wholeDocumentWords.test(input)) return context.layers.map(layer => layer.id)
  const matches = context.layers.filter(layer => input.includes(layer.name) || input.includes(layer.id))
  if (matches.length) return [...new Set(matches.map(layer => layer.id))]
  return selectedScope(context)
}

export function inferAIIntent(input: string, context: IntentContext): AIIntent {
  const intent = classifyIntent(input, context)
  const parts = input.split(/[，,；;。\n]|并且?|然后|同时|再(?=把|将|生成|移动|调整)|\band then\b/i)
  if (parts.length > 1) {
    const kinds = new Set(parts.map(part => classifyIntent(part, context)).filter(part => part.confidence !== 'low').map(part => part.kind))
    if (kinds.size > 1) return { ...intent, confidence: 'low', mixed: true, reason: '请先说明要执行哪一步，再单独发送其他操作。' }
  }
  return intent
}

function classifyIntent(input: string, context: IntentContext): AIIntent {
  const prompt = input.trim()
  const scopeIds = mentionedScope(prompt, context)
  const hasVisualEdit = imageEditWords.test(prompt) && (visualObjectWords.test(prompt) || context.hasImageTarget || context.selectionVisible || /重绘|抠图|换背景/.test(prompt))
  const hasLayoutInstruction = layoutWords.test(prompt)
  const hasDeterministicEdit = deterministicEditWords.test(prompt)
  const asksToGenerate = imageGenerationWords.test(prompt) || (/^(?:一张|一幅|一个)/.test(prompt) && !/改成|改为|换成|修改|重绘|编辑/.test(prompt))

  if (!asksToGenerate && (hasLayoutInstruction || planRequest.test(prompt) || hasDeterministicEdit && !hasVisualEdit)) {
    return {
      kind: 'smart-plan',
      confidence: context.selectionVisible || scopeIds.length > 0 ? 'high' : 'medium',
      scopeIds: scopeIds.length ? scopeIds : context.layers.map(layer => layer.id),
      reason: context.selectionVisible ? '根据当前选区执行确定性调整' : '根据当前图层执行确定性调整',
    }
  }

  if (hasVisualEdit && !asksToGenerate) {
    const imageTarget = /仅.*选区|只.*选区|(?:在|把|将|修改)\s*(?:当前)?选区/.test(prompt) ? 'selection'
      : /(?:把|将|修改|重绘)\s*(?:我)?(?:上传的?(?:图片|原图|照片)|附件)/.test(prompt) ? 'upload'
      : wholeDocumentWords.test(prompt) ? 'document' : context.selectionVisible && selectedAreaWords.test(prompt) ? 'selection' : undefined
    return {
      kind: 'image-edit',
      confidence: context.selectionVisible || scopeIds.length > 0 ? 'high' : 'medium',
      scopeIds,
      imageTarget,
      reason: context.selectionVisible ? '根据当前选区修改画面' : scopeIds.length ? '根据当前图层修改画面' : '根据输入判断为图片修改',
    }
  }

  if (asksToGenerate) {
    return { kind: 'generate', confidence: 'high', scopeIds: [], reason: '根据输入判断为生成新图片' }
  }

  return {
    kind: 'smart-plan',
    confidence: 'low',
    scopeIds: context.layers.map(layer => layer.id),
    reason: '无法确定要执行的操作，请明确要生成什么、修改哪里，或怎样调整画布。',
  }
}
