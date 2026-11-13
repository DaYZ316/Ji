import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {revision} from './import-free-exercise-db.mjs'

export function translationBatches(snapshot, translations = {}, maxEntries = 20, maxCharacters = 12000) {
  const entries = snapshot.map((item) => ({
    sourceId: item.id,
    nameEn: item.name,
    instructionsEn: item.instructions,
    context: {
      primaryMuscles: item.primaryMuscles, secondaryMuscles: item.secondaryMuscles,
      equipment: item.equipment, category: item.category, level: item.level, force: item.force, mechanic: item.mechanic
    },
    needsTranslation: {
      name: !translations[item.id]?.name?.trim(),
      instructions: item.instructions.length > 0 && !translations[item.id]?.instructions?.trim()
    },
  })).filter((item) => item.needsTranslation.name || item.needsTranslation.instructions)
  if (new Set(entries.map((item) => item.sourceId)).size !== entries.length) throw new Error('Duplicate source identities')
  const batches = []
  let batch = [], characters = 0
  for (const entry of entries) {
    const size = JSON.stringify(entry).length
    if (batch.length && (batch.length >= maxEntries || characters + size > maxCharacters)) {
      batches.push(batch)
      batch = [];
      characters = 0
    }
    batch.push(entry);
    characters += size
  }
  if (batch.length) batches.push(batch)
  return {entries, batches}
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const output = resolve(process.argv[2] || 'work/exercise-translation')
  if (existsSync(output)) throw new Error('Choose a new output directory to preserve existing translation results')
  const snapshotText = readFileSync(new URL('free-exercise-db.json', import.meta.url), 'utf8')
  const snapshot = JSON.parse(snapshotText)
  const translations = JSON.parse(readFileSync(new URL('free-exercise-translations.json', import.meta.url), 'utf8'))
  const {entries, batches} = translationBatches(snapshot, translations)
  const common = {source: 'free-exercise-db', revision}
  mkdirSync(resolve(output, 'batches'), {recursive: true})
  const saveJson = (name, value) => writeFileSync(resolve(output, name), JSON.stringify(value, null, 2) + '\n')
  saveJson('全部待翻译动作.json', {...common, count: entries.length, exercises: entries})
  const csv = (value) => '"' + String(value).replaceAll('"', '""') + '"'
  writeFileSync(resolve(output, '动作名称索引.csv'), '\uFEFF' + ['序号,sourceId,英文名称,原始步骤数', ...entries.map((item, index) => [index + 1, item.sourceId, item.nameEn, item.instructionsEn.length].map(csv).join(','))].join('\r\n') + '\r\n')
  const files = batches.map((exercises, index) => {
    const batch = index + 1, file = `batches/batch-${String(batch).padStart(3, '0')}.input.json`
    saveJson(file, {...common, batch, count: exercises.length, exercises})
    return {file, count: exercises.length, sourceIds: exercises.map((item) => item.sourceId)}
  })
  const missingSteps = entries.filter((item) => item.instructionsEn.length === 0).map((item) => item.sourceId)
  saveJson('清单校验信息.json', {
    ...common, snapshotSha256: createHash('sha256').update(snapshotText).digest('hex'), count: entries.length,
    namesToTranslate: entries.filter((item) => item.needsTranslation.name).length,
    exercisesWithInstructionsToTranslate: entries.filter((item) => item.needsTranslation.instructions).length,
    stepsToTranslate: entries.filter((item) => item.needsTranslation.instructions).reduce((total, item) => total + item.instructionsEn.length, 0),
    missingSourceInstructions: missingSteps, batches: files
  })
  writeFileSync(resolve(output, '豆包翻译提示词.md'), readFileSync(new URL('translation-prompt.md', import.meta.url)))
  writeFileSync(resolve(output, '使用说明.txt'), `Ji 动作库中文翻译包\n\n共 ${entries.length} 条动作，${batches.length} 批。\n1. 先打开“豆包翻译提示词.md”，复制其中提示词。\n2. 上传一个 batches/batch-XXX.input.json；需要术语上下文时可同时上传完整清单。\n3. 保存豆包生成的 batch-XXX.zh-CN.json 和 batch-XXX.review.json。\n4. 一批完成后再处理下一批；若输出截断，拆小该批，不拼接不完整 JSON。\n5. 将所有结果一起交回进行校验、合并和新迁移；不要直接修改数据库或已发布的 SQL。\n\n原始无步骤 ${missingSteps.length} 条，中文步骤必须留空：\n${missingSteps.join('\n')}\n\n“动作名称索引.csv”只用于查找，完整步骤位于 JSON。\n当前所有翻译均为待审稿，不能把模型自查等同专业审校。\n`)
  console.log(JSON.stringify({
    output,
    exercises: entries.length,
    batches: batches.length,
    steps: entries.reduce((total, item) => total + item.instructionsEn.length, 0),
    missingSourceInstructions: missingSteps.length
  }, null, 2))
}
