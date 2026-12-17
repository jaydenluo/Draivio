import { inferAIIntent } from '../ai/planning/intentRouter'
import type { SemanticIntent, understandIntent } from '../ai/planning/semanticIntent'

/** Provide a model for UI tests that exercise downstream behavior without network inference. */
export function installComposerIntentFixture() {
  const key = 'draivio-service-connections-v1'
  const connections = JSON.parse(localStorage.getItem(key) ?? '[]')
  localStorage.setItem(key, JSON.stringify([...connections.filter((item: {id:string}) => item.id !== 'fixture-reasoning'), {
    id: 'fixture-reasoning', name: '测试推理来源', provider: 'OpenAI', baseUrl: 'https://reasoning.test/v1',
    protocol: 'openai_compatible', apiKey: 'fixture-key', enabled: true, models: ['gpt-6.1-fixture'],
  }]))
}

export const fixtureUnderstandIntent: typeof understandIntent = async (_connection, _model, prompt, context) => {
  const intent = inferAIIntent(prompt, context)
  const base = {targetIds:[], summary:'测试模型回复', question:''}
  const reply = (kind: SemanticIntent['kind'], target: SemanticIntent['target'] = 'auto', question = '', targetIds: string[] = []): SemanticIntent => ({ ...base, kind, target, question, targetIds })
  if (/^撤销/.test(prompt)) return reply('undo')
  if (intent.confidence === 'low') {
    return reply('clarify','auto',intent.reason)
  }
  if (/光影层次方案/.test(prompt)) throw new Error('测试模型无法分析光影层次方案')
  if (intent.kind === 'image-edit') {
    const target = intent.imageTarget ?? (context.selectionVisible ? 'selection' : context.selectedLayerIds.length ? 'object' : 'document')
    return reply(intent.kind,target,'',target === 'object' ? context.selectedLayerIds : [])
  }
  return reply(intent.kind,'document')
}
