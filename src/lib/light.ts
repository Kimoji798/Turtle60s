import type { Joke } from '../types'

export type LightCategoryKey =
  | 'dad-joke'
  | 'answer'
  | 'luck'
  | 'kfc'
  | 'fabing'
  | 'changya'
  | 'color'
  | 'chemical'

export interface LightCategoryDef {
  key: LightCategoryKey
  label: string
  batchSize: number
}

export const LIGHT_CATEGORIES: LightCategoryDef[] = [
  { key: 'dad-joke', label: '冷笑话', batchSize: 10 },
  { key: 'answer', label: '答案之书', batchSize: 10 },
  { key: 'luck', label: '运势', batchSize: 10 },
  { key: 'kfc', label: '疯狂星期四', batchSize: 10 },
  { key: 'fabing', label: '发病文学', batchSize: 10 },
  { key: 'changya', label: '听一首', batchSize: 5 },
  { key: 'color', label: '颜色', batchSize: 10 },
  { key: 'chemical', label: '化学', batchSize: 10 },
]

export interface LightSwatch {
  hex: string
  name: string
}

export interface LightItem {
  category: LightCategoryKey
  title: string
  body: string
  meta?: string
  extra?: string
  link?: string
  linkLabel?: string
  image?: string
  audioUrl?: string
  swatches?: LightSwatch[]
}

export interface LightPoolMap {
  duanzi: Joke[]
  'dad-joke': LightItem[]
  answer: LightItem[]
  luck: LightItem[]
  kfc: LightItem[]
  fabing: LightItem[]
  changya: LightItem[]
  color: LightItem[]
  chemical: LightItem[]
}

export interface LightPools {
  date: string
  generatedAt: string
  pools: LightPoolMap
}
