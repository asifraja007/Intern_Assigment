import { groupA } from './group-a'
import { groupB } from './group-b'
import type { Model } from './types'

// The catalogue is versioned with its official-source check date. Deployments
// should update this snapshot before release rather than silently using newer
// provider prices with reports saved under an older pricing version.
export const catalogReadyForProduction = true
export const models:Model[] = [...groupA,...groupB]
export const providers = Array.from(new Set(models.map(m=>m.provider)))
export function getModel(id:string) {
 const model=models.find(m=>m.id===id)
 if (!model) throw new Error("Select an available model.")
 return model
}
