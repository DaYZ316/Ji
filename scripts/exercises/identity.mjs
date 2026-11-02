import { createHash } from 'node:crypto'

export const uuid = (key) => {
  const hex = createHash('sha256').update('ji.exercise.v1:' + key).digest('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}
