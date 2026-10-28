import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { groups } from './definitions.mjs'
import { technique } from './technique.mjs'

const root = new URL('../../', import.meta.url)
const sourcesFile = new URL('./sources.json', import.meta.url)
const mediaFile = new URL('./media.json', import.meta.url)
const repository = 'https://github.com/DaYZ316/Ji'
export const uuid = (key) => {
  const hex = createHash('sha256').update('ji.exercise.v1:' + key).digest('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}
const knownAliases = {
  杠铃卧推: ['平板杠铃卧推', '平板卧推'], 哑铃卧推: ['平板哑铃卧推'], 上斜杠铃卧推: ['上斜卧推'],
  坐姿器械推胸: ['坐姿推胸', '器械推胸'], 蝴蝶机夹胸: ['蝴蝶机飞鸟', '器械夹胸'],
  高位绳索夹胸: ['龙门架高位夹胸'], 中位绳索夹胸: ['龙门架平位夹胸'], 低位绳索夹胸: ['龙门架低位夹胸'],
  标准俯卧撑: ['俯卧撑', '俯卧推撑'], 阿诺德推举: ['阿诺德推肩'], 坐姿哑铃推举: ['坐姿哑铃推肩'],
  站姿杠铃推举: ['杠铃肩上推举', '杠铃实力推'], 哑铃前平举: ['哑铃前举'],
  站姿哑铃侧平举: ['哑铃侧平举'], 单臂绳索侧平举: ['绳索侧平举'],
  俯身哑铃反向飞鸟: ['哑铃俯身飞鸟', '哑铃后束飞鸟'], 蝴蝶机反向飞鸟: ['器械反向飞鸟', '器械后束飞鸟'],
  杠铃俯身划船: ['杠铃划船'], 单臂哑铃划船: ['单手哑铃划船'], 潘德雷划船: ['彭德雷划船'],
  宽握高位下拉: ['高位下拉', '坐姿下拉', '宽握下拉'], V把高位下拉: ['V杆下拉'],
  正握引体向上: ['引体向上'], 反握引体向上: ['反手引体向上'], 坐姿绳索划船: ['坐姿划船', '低位划船'],
  反向划船: ['澳式引体', '水平引体向上'], 站姿绳索面拉: ['绳索面拉', '面拉'],
  杠铃弯举: ['杠铃二头弯举'], 曲杆弯举: ['EZ杆弯举'], 哑铃锤式弯举: ['锤式弯举'],
  曲杆牧师凳弯举: ['曲杆斜托弯举'], 哑铃集中弯举: ['哑铃专注弯举'],
  直杆绳索下压: ['直杆下压'], 绳把绳索下压: ['绳索下压', '绳索三头下压'],
  仰卧曲杆臂屈伸: ['碎颅者', '曲杆仰卧臂屈伸'], 杠铃高杠深蹲: ['高杠深蹲'], 杠铃低杠深蹲: ['低杠深蹲'],
  高脚杯深蹲: ['哑铃高脚杯深蹲', '酒杯深蹲'], 保加利亚分腿蹲: ['哑铃保加利亚分腿蹲', '后脚抬高分腿蹲'],
  四十五度腿举: ['45度腿举', '斜板腿举'], 坐姿腿屈伸: ['坐姿腿伸展', '腿屈伸'],
  水平腿举: ['坐姿器械蹬腿', '坐姿腿举'],
  传统杠铃硬拉: ['传统硬拉', '杠铃硬拉'], 杠铃罗马尼亚硬拉: ['罗马尼亚硬拉', 'RDL'],
  六角杠硬拉: ['陷阱杠硬拉'], 杠铃早安式: ['杠铃体前屈'], 绳索拉穿: ['绳索胯下拉'],
  杠铃臀推: ['杠铃臀冲', '臀推'], 徒手臀桥: ['臀桥'], 俯卧腿弯举: ['俯卧腿屈曲'],
  坐姿器械髋外展: ['坐姿髋外展', '髋外展机'], 坐姿器械髋内收: ['坐姿髋内收', '髋内收机'],
  罗马椅挺身: ['山羊挺身', '背部伸展'], 前臂平板支撑: ['平板支撑'], 仰卧卷腹: ['卷腹'],
  站姿帕洛夫推: ['帕洛夫推', '抗旋转推'], 双手壶铃摆荡: ['双手壶铃摆动', '俄罗斯壶铃摆荡'],
  土耳其起立: ['土耳其起身'], 哑铃农夫行走: ['哑铃农夫走'], 悬垂举腿: ['悬吊举腿'],
}
export const coreNames = new Set([
  ...groups.flatMap((g) => g.rows.slice(0, 2).map((r) => r.name)), '高脚杯深蹲', '单臂哑铃划船',
])

function specifics(group, row) {
  const cues = []
  if (row.note) cues.push(row.note)
  if (row.name.includes('上斜') && row.equipment.includes('BENCH')) cues.push('训练凳设置为稳定的上斜角度；角度不应迫使肩部耸起或腰部过伸。')
  if (row.name.includes('下斜') && row.equipment.includes('BENCH')) cues.push('先固定双腿并确认上下凳方式，结束时安全回收负重。')
  if (row.name.includes('单臂') || row.name.includes('单腿')) cues.push('一侧完成后换另一侧，保持两侧相同的姿势与可控制幅度。')
  if (row.equipment.includes('SMITH')) cues.push('先调好安全限位，空杆确认站位或凳位与固定轨迹相符。')
  if (row.equipment.includes('BAND')) cues.push('先检查弹力带及固定点；起始位置保留适当张力，避免回程突然松脱。')
  if (row.equipment.includes('MACHINE')) cues.push('按器械说明调节座椅、转轴和限位，先轻负重确认关节与轨迹匹配。')
  if (row.equipment.includes('CABLE')) cues.push('先调整滑轮高度并扣好把手或绑带，回程不让配重片撞击。')
  return [...new Set(cues)]
}
function targetMuscles(group, name) {
  if (!['stretch', 'mobility', 'warmup'].includes(group.key)) return group.primary
  const rules = [
    [/前臂|腕部/, ['FOREARMS']], [/肱三头/, ['TRICEPS']], [/肱二头/, ['BICEPS']],
    [/胸肌|胸肩/, ['CHEST']], [/胸椎|背部|背阔|肩胛引体/, ['BACK']], [/肩|斜方|颈后|提肩胛|YWT|雪天使/, ['SHOULDERS']],
    [/腘绳|前屈|早安/, ['HAMSTRINGS']], [/股四头|沙发/, ['QUADRICEPS']], [/内收|蛙式|蝴蝶/, ['ADDUCTORS']],
    [/臀|四字|鸽式|髋飞机/, ['GLUTES']], [/小腿|踝|脚背|比目鱼/, ['CALVES']],
    [/胫骨/, ['CALVES']], [/髋屈|抱膝|九十度|髋部/, ['GLUTES']], [/体侧|躯干旋转|猫牛|手走/, ['CORE']],
  ]
  return rules.find(([regex]) => regex.test(name))?.[1] || group.primary
}
function recording(group, row) {
  if (/辅助引体|辅助双杠/.test(row.name)) return 'ASSISTED_REPS'
  if (group.key === 'carry') return 'WEIGHT_DURATION'
  if (group.key === 'plank' || row.name === '哥本哈根支撑') return row.name.includes('负重') ? 'WEIGHT_DURATION' : 'DURATION'
  if (group.key === 'warmup' || group.key === 'stretch' || row.name.startsWith('战绳')) return 'DURATION'
  if (row.name.includes('负重')) return 'WEIGHT_REPS'
  if (['STRENGTH', 'MOBILITY'].includes(group.category)) {
    const loaded = row.equipment.some((e) => ['BARBELL', 'DUMBBELL', 'KETTLEBELL', 'MACHINE', 'CABLE', 'SMITH', 'PLATE', 'LANDMINE', 'TRAP_BAR', 'BAND', 'MEDICINE_BALL'].includes(e))
    return loaded ? 'WEIGHT_REPS' : 'BODYWEIGHT_REPS'
  }
  return group.recordType
}
function specializedInstructions(group, row) {
  const n = row.name
  if (technique[n]) return technique[n]
  if (group.key === 'rotation' && n.includes('侧屈')) return '站稳并保持骨盆稳定，握住身体侧面的负重。\n躯干在可控制范围内向一侧弯曲，避免前后旋转。\n主动回到直立位置，两侧分别完成。'
  if (group.key === 'adduction' && n === '哥本哈根支撑') return '侧卧，用前臂支撑上半身，上侧腿放在稳定凳面。\n先用屈膝短杠杆版本抬起骨盆，使身体形成稳定侧向支撑。\n保持自然呼吸，不能稳定骨盆时缓慢落地。'
  if (group.key === 'hip-thrust' && /地板|徒手臀桥|单腿臀桥|弹力带臀桥|蛙式/.test(n)) return '仰卧在地面，双脚稳定支撑，收紧腹部，负重版本先把负重垫稳在髋部。\n脚掌推地、伸髋抬起骨盆，直到躯干与大腿接近直线。\n控制回落，不通过腰部后折追求高度。'
  if (n.includes('农夫保持') || n.includes('捏握保持')) return '安全提起并握住负重，稳定站立。\n保持躯干和肩部稳定，自然呼吸；握持开始松脱前结束。\n控制放下负重，避免砸到双脚。'
  if (n === '毛巾悬垂保持') return '把结实毛巾可靠搭在固定单杠上，双手握稳两端。\n建立肩部主动支撑后离地保持，自然呼吸。\n握力或肩部控制下降时，先稳妥落脚再松手。'
  if (group.key === 'plank' && /悬垂|反握引体|单杠悬垂/.test(n)) return '握稳固定单杠，先建立肩部控制。\n在指定位置保持稳定：提膝时屈膝抬向身体，引体保持时屈肘拉近横杆，悬垂时双臂自然伸展。\n持续呼吸，不摆动身体，结束时控制落地。'
  if (n === '土耳其起立') return '仰卧并稳定单臂举起壶铃，同侧屈膝，另一侧手臂支撑。\n依次支肘、支手、抬髋穿腿、半跪、站立，每一步都先保持平衡。\n按相反顺序缓慢回到地面，眼睛与注意力持续跟随负重，另一侧重复。'
  if (n.startsWith('战绳')) return '握住已固定战绳的两端，双脚站稳并轻屈髋膝。\n交替波浪时双臂交替上下摆动，双臂波浪与砸绳时两臂协调同向发力。\n保持躯干稳定，逐渐减速后放下绳端。'
  return group.instructions
}

export function buildCatalog() {
  const sources = JSON.parse(readFileSync(sourcesFile, 'utf8')).matched
  const processedMedia = existsSync(mediaFile) ? JSON.parse(readFileSync(mediaFile, 'utf8')) : {}
  return groups.flatMap((g) => g.rows.map((r) => {
    const source = sources[r.name]
    const primaryMuscles = targetMuscles(g, r.name)
    const additional = specifics(g, r)
    const credit = source?.credit || { sourceName: '迹动作库', sourceUrl: repository + '/blob/main/scripts/exercises/definitions.mjs', author: '迹项目贡献者', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', changes: '独立整理中文名称、分类及动作模式说明；英文名称用于检索' }
    return {
      id: uuid(r.englishName), name: r.name, englishName: r.englishName,
      aliases: [...new Set([...(knownAliases[r.name] || []), ...(source?.englishName && source.englishName !== r.englishName ? [source.englishName] : [])])],
      primaryMuscles, secondaryMuscles: g.secondary.filter((m) => !primaryMuscles.includes(m)), equipment: r.equipment,
      category: g.category, recordType: recording(g, r),
      instructions: [...additional, specializedInstructions(g, r)].join('\n'), tips: g.tips, mistakes: g.mistakes,
      credit, media: (source?.images || []).flatMap((m) => processedMedia[m.id] ? [{ path: processedMedia[m.id].path, caption: r.name + ' · 动作示意', credit: { ...m.credit, changes: '缩放并转换为 WebP；透明背景合成白底；未修改动作姿势' } }] : []),
      pattern: g.key, core: coreNames.has(r.name), referenceId: source?.id || null,
    }
  }))
}
const quote = (value) => value === null ? 'null' : "'" + String(value).replaceAll("'", "''") + "'"
function insert(table, columns, rows) {
  return rows.length ? `insert into ${table} (${columns.join(', ')}) values\n${rows.map((row) => '(' + row.map(quote).join(', ') + ')').join(',\n')};\n\n` : ''
}
export function seedSql(catalog) {
  const now = '2026-10-27T00:00:00Z'
  const main = [], alias = [], muscle = [], devices = [], images = []
  for (const e of catalog) {
    const c = e.credit
    main.push([e.id, e.name, e.englishName, e.name.toLowerCase(), e.englishName.toLowerCase(), 'SYSTEM', 'ACTIVE', e.category, e.recordType, e.instructions, e.tips, e.mistakes, c.sourceName, c.sourceUrl, c.author, c.license, c.licenseUrl, c.changes, now, now])
    for (const name of e.aliases) alias.push([uuid(e.id + ':alias:' + name), e.id, name, name.toLowerCase()])
    for (const m of e.primaryMuscles) muscle.push([uuid(e.id + ':muscle:' + m), e.id, m, 'true'])
    for (const m of e.secondaryMuscles) muscle.push([uuid(e.id + ':muscle:' + m), e.id, m, 'false'])
    for (const d of e.equipment) devices.push([uuid(e.id + ':device:' + d), e.id, d])
    e.media.forEach((m, position) => { const c = m.credit; images.push([uuid(e.id + ':media:' + position), e.id, position, m.path, m.caption, c.sourceName, c.sourceUrl, c.author, c.license, c.licenseUrl, c.changes]) })
  }
  return '-- 迹动作库初始内容；由 scripts/exercises/catalog.mjs --write 生成。\n-- 一次性 Flyway 数据迁移，应用启动不覆盖后台修订。已执行后不得改写。\n\n' +
    insert('exercise', ['id','name','english_name','normalized_name','normalized_english_name','origin','status','category','record_type','instructions','tips','mistakes','source_name','source_url','author','license','license_url','changes','created_at','updated_at'], main) +
    insert('exercise_alias', ['id','exercise_id','name','normalized_name'], alias) +
    insert('exercise_muscle', ['id','exercise_id','muscle','is_primary'], muscle) +
    insert('exercise_equipment', ['id','exercise_id','equipment'], devices) +
    insert('exercise_media', ['id','exercise_id','position','path','caption','source_name','source_url','author','license','license_url','changes'], images)
}
export function validateCatalog(catalog) {
  const errors = [], names = new Set(), ids = new Set()
  for (const e of catalog) {
    if (ids.has(e.id) || names.has(e.name)) errors.push('重复动作：' + e.name)
    ids.add(e.id); names.add(e.name)
    for (const field of ['name','englishName','instructions','tips','mistakes']) if (!e[field]?.trim()) errors.push(`${e.name} 缺少 ${field}`)
    if (!e.equipment.length || e.equipment.some((d) => !d)) errors.push('缺少器械：' + e.name)
    if (!e.primaryMuscles.length || e.secondaryMuscles.some((m) => e.primaryMuscles.includes(m))) errors.push('肌群错误：' + e.name)
    for (const c of [e.credit, ...e.media.map((m) => m.credit)]) for (const field of ['sourceName','sourceUrl','author','license','licenseUrl']) if (!c[field]?.trim()) errors.push(`${e.name} 缺少署名 ${field}`)
    for (const m of e.media) if (!existsSync(new URL('frontend/public' + m.path, root))) errors.push('素材不存在：' + m.path)
  }
  return errors
}
export function coverage(catalog) {
  const count = (values) => Object.fromEntries([...new Set(values.flat())].sort().map((key) => [key, values.filter((row) => row.includes(key)).length]))
  return { total: catalog.length, core: catalog.filter((e) => e.core).length,
    withReference: catalog.filter((e) => e.referenceId).length, withMedia: catalog.filter((e) => e.media.length).length,
    coreWithMedia: catalog.filter((e) => e.core && e.media.length).length,
    primaryMuscles: count(catalog.map((e) => e.primaryMuscles)), equipment: count(catalog.map((e) => e.equipment)),
    categories: count(catalog.map((e) => [e.category])), patterns: count(catalog.map((e) => [e.pattern])),
    pendingCoreMedia: catalog.filter((e) => e.core && !e.media.length).map((e) => e.name) }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const catalog = buildCatalog(), errors = validateCatalog(catalog)
  if (errors.length) throw new Error(errors.join('\n'))
  const target = new URL('backend/src/main/resources/db/migration/V7__exercise_catalog.sql', root)
  if (process.argv.includes('--write')) {
    writeFileSync(target, seedSql(catalog))
    mkdirSync(new URL('backend/src/main/resources/exercises/', root), { recursive: true })
    writeFileSync(new URL('backend/src/main/resources/exercises/media-paths.txt', root), [...new Set(catalog.flatMap((e) => e.media.map((m) => m.path)))].sort().join('\n') + '\n')
    writeFileSync(new URL('scripts/exercises/coverage.json', root), JSON.stringify(coverage(catalog), null, 2) + '\n')
  }
  if (process.argv.includes('--verify') && readFileSync(target, 'utf8') !== seedSql(catalog)) throw new Error('动作迁移与审核清单不一致')
  console.log(JSON.stringify(coverage(catalog), null, 2))
}
