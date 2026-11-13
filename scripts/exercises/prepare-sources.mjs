// 显式离线整理命令，不在构建、迁移或应用启动时联网。
// node scripts/exercises/prepare-sources.mjs <wger.json> <licenses.json> <临时下载目录>
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {groups} from './definitions.mjs'

const [snapshot, licensesFile, downloads] = process.argv.slice(2)
if (!snapshot || !licensesFile || !downloads) throw new Error('需要 wger 快照、授权字典及临时下载目录')
const source = JSON.parse(readFileSync(snapshot, 'utf8').replace(/^\uFEFF/, '')).results
const licenses = JSON.parse(readFileSync(licensesFile, 'utf8').replace(/^\uFEFF/, '')).results
const licenseMap = new Map(licenses.map((l) => [l.id, {
  license: l.short_name,
  licenseUrl: l.url.replace(/^http:/, 'https:')
}]))
const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
const matched = {}
const rows = groups.flatMap((g) => g.rows)
mkdirSync(downloads, {recursive: true})
for (const row of rows) {
  const item = row.sourceId ? source.find((s) => s.id === row.sourceId) : source.find((s) => s.translations.some((t) => t.language === 2 && normalize(t.name) === normalize(row.englishName)))
  if (!item) continue
  const en = item.translations.find((t) => t.language === 2)
  const licensing = licenseMap.get(en.license)
  if (!licensing || ![1, 2, 3, 4].includes(en.license)) continue
  const images = item.images.filter((m) => !m.is_ai_generated && [1, 2, 3, 4].includes(m.license) && m.license_author?.trim())
    .sort((a, b) => Number(b.is_main) - Number(a.is_main) || Number(a.style) - Number(b.style) || a.id - b.id)
    .slice(0, 2).map((m) => ({
      id: m.id, url: m.image,
      credit: {
        sourceName: 'wger / ' + (m.license_title || en.name),
        sourceUrl: m.image,
        author: [...new Set([m.license_author, ...m.author_history].filter(Boolean))].join(', '), ...licenseMap.get(m.license),
        changes: '缩放并转换为 WebP；未修改动作姿势'
      }
    }))
  matched[row.name] = {
    id: item.id, englishName: en.name, credit: {
      sourceName: 'wger / ' + en.name, sourceUrl: `https://wger.de/api/v2/exerciseinfo/${item.id}/`,
      author: [...new Set([en.license_author, ...en.author_history].filter(Boolean))].join(', ') || 'wger contributors',
      ...licensing, changes: '参考原始动作名称；中文名称、分类及动作模式说明由迹整理，未逐字翻译原始教程',
    }, images
  }
}
// 所有网络请求只取已经匹配到的、具备逐文件作者与授权的素材。
const unique = [...new Map(Object.values(matched).flatMap((m) => m.images).map((m) => [m.id, m])).values()]
let cursor = 0, completed = 0
await Promise.all(Array.from({length: 3}, async () => {
  while (cursor < unique.length) {
    const image = unique[cursor++]
    try {
      const response = await fetch(image.url, {signal: AbortSignal.timeout(30000)})
      if (!response.ok) throw new Error('HTTP ' + response.status)
      writeFileSync(join(downloads, String(image.id)), new Uint8Array(await response.arrayBuffer()))
      image.downloaded = true
    } catch (error) {
      console.error('素材未下载', image.id, String(error))
    }
    completed++
    if (completed % 25 === 0) console.log(`已下载 ${completed}/${unique.length}`)
  }
}))
const downloaded = new Set(unique.filter((m) => m.downloaded).map((m) => m.id))
for (const item of Object.values(matched)) item.images = item.images.filter((m) => downloaded.has(m.id))
writeFileSync(new URL('./sources.json', import.meta.url), JSON.stringify({
  snapshotDate: '2026-10-27',
  endpoint: 'https://wger.de/api/v2/exerciseinfo/',
  sourceCount: source.length,
  matched
}, null, 2) + '\n')
console.log(JSON.stringify({matched: Object.keys(matched).length, images: downloaded.size, downloadedTo: downloads}))
