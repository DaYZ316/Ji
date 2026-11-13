import type { TFunction } from 'i18next'
import aiEn from './locales/ai.en'
import aiZh from './locales/ai.zh-CN'
import type { Connection, Preset } from './AiSettings'

// 后端预设 ID 与本地化文案键的对应关系；未知预设继续使用后端名称
const providerKeys = {
  openai: 'openai',
  anthropic: 'anthropic',
  deepseek: 'deepseek',
  bailian: 'bailian',
  'bailian-intl': 'bailianIntl',
  siliconflow: 'siliconflow',
  zhipu: 'zhipu',
  kimi: 'kimi',
  'kimi-intl': 'kimiIntl',
  minimax: 'minimax',
  'minimax-intl': 'minimaxIntl',
  openrouter: 'openrouter',
  'opencode-zen': 'opencodeZen',
  'opencode-go': 'opencodeGo',
} as const

export const normalizedBaseUrl = (value: string) => value.trim().replace(/\/+$/, '')

function providerKey(id: string) {
  return Object.hasOwn(providerKeys, id) ? providerKeys[id as keyof typeof providerKeys] : undefined
}

export function presetName(preset: Preset, t: TFunction<'ai'>) {
  const key = providerKey(preset.id)
  return key ? t(($) => $.providerNames[key]) : preset.name
}

/**
 * 连接名称仍是预设默认名称时随界面语言显示；用户改过的名称保持原样。
 * 默认名称可能是后端规范名称，也可能是此前按任一语言保存的名称。
 */
export function connectionName(connection: Connection, presets: Preset[], t: TFunction<'ai'>) {
  const preset = presets.find(
    (item) =>
      item.id !== 'custom' &&
      item.provider === connection.provider &&
      item.protocol === connection.protocol &&
      normalizedBaseUrl(item.baseUrl) === normalizedBaseUrl(connection.baseUrl),
  )
  const key = preset && providerKey(preset.id)
  if (!preset || !key) return connection.name
  const defaults = [preset.name, aiZh.providerNames[key], aiEn.providerNames[key]]
  return defaults.includes(connection.name) ? presetName(preset, t) : connection.name
}
