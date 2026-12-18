import { z } from 'zod'
import { models } from '../pricing'
import { tasks, type Model } from '../pricing/types'

export const quality = ['Must stay frontier','Good enough is fine','Cheapest that works'] as const
const percent=z.int().min(0).max(100)
export const lineSchema=z.strictObject({
 name:z.string().trim().min(1).max(70).regex(/^[^<>]+$/),
 model:z.string(),
 requests:z.int().min(0).max(1_000_000_000),
 input:z.int().min(0).max(5_000_000),
 output:z.int().min(0).max(5_000_000),
 task:z.enum(tasks),
 quality:z.enum(quality),
 prefix:percent,
 delay:percent,
}).superRefine((line,ctx)=>{
 const model=models.find(m=>m.id===line.model)
 if(!model || !fits(line,model)) ctx.addIssue({code:'custom',message:model?'Token counts exceed this model’s limits. Check input, output and combined context.':'Choose a listed model.',path:['model']})
})
export type Workload=z.infer<typeof lineSchema>
export const workloadSchema=z.array(lineSchema).min(1).max(20)

export function fits(line:Pick<Workload,'output'|'input'>, model:Model){
 return line.output<=model.maxOutput && line.input<=(model.maxInput??model.context) && line.input+line.output<=model.context
}
