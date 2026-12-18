import { groupA } from './group-a'
import { groupB } from './group-b'
import type { Model } from './types'

// Research draft only: limits, cache eligibility, and task tiers require
// verification before this catalogue can power user-facing calculations.
export const catalogReadyForProduction = false
export const models:Model[] = [...groupA,...groupB]
export const providers = Array.from(new Set(models.map(m=>m.provider)))
export function getModel(id:string) {
 const model=models.find(m=>m.id===id)
 if (!model) throw new Error("Select an available model.")
 return model
}
