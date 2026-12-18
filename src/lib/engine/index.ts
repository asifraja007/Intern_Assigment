import { getModel, models } from '../pricing'
import { tasks, type Model, type Rates, type Tier } from '../pricing/types'
import { fits, quality, workloadSchema, type Workload } from './workload'

export const levers=['Model change','Prompt caching','Batch','Routing','Commitment'] as const
export type Lever=typeof levers[number]
export const tiers:Record<Tier,string>={F:'Frontier',G:'General',E:'Economy','—':'Unrated'}
const rank:Tier[]=['F','G','E']
export const easyShare = {
 'Chat':0.30,'Classification & extraction':0.60,'Summarisation':0.40,
 'Code generation':0.15,'RAG & Q&A':0.25,'Agentic & multi-step':0.10
}
export function rates(model:Model,input:number):Rates{
 return model.long && input>model.long.above ? model.long : model
}
export function listCost(line:Workload,price:Pick<Rates,'input'|'output'>){
 return line.requests*(line.input*price.input+line.output*price.output)/1_000_000
}

export function cacheEstimate(line: Workload, price:Rates){
 const cache=price.cache
 if(!cache || line.requests<2) return null
 const step=cache.step??1
 const prefix=Math.floor(line.input*line.prefix/100/step)*step
 if(!prefix || prefix<cache.minPrefix) return null
 // A cold first write and at most 80% reads across the whole run.
 const hits=Math.floor(line.requests*.8)
 const writes=line.requests-hits
 const saved=prefix*(line.requests*price.input-hits*cache.read-writes*cache.write)/1_000_000
 return {prefix,hits,writes,saved}
}
export function batchSavings(line:Workload,price:Rates){
 if(!price.batch) return null
 const eligible=Math.floor(line.requests*line.delay/100)
 return listCost({...line,requests:eligible},price)-listCost({...line,requests:eligible},price.batch)
}
export function tierFor(line:Workload,m:Model){return m.tiers[tasks.indexOf(line.task)]}
export function eligible(line:Workload,m:Model){
 const level=rank.indexOf(tierFor(line,m))
 return fits(line,m) && level>=0 && level<=quality.indexOf(line.quality)
}
type Contributions=Record<Lever,number>
const empty=():Contributions=>({'Model change':0,'Prompt caching':0,Batch:0,Routing:0,Commitment:0})

function quote(line:Workload,model:Model,commit:boolean){
 const price=rates(model,line.input)
 const list=listCost(line,price)
 const cache=cacheEstimate(line,price)
 const batch=batchSavings(line,price)
 const commitment=list*.2
 const reductions = empty()
 // These discounts each touch list price. Only take the best one on this model.
 const best=Math.max(0,cache?.saved??0,batch??0,commit?commitment:0)
 if(best>0){
   if(best===cache?.saved) reductions['Prompt caching']=best
   else if(best===batch) reductions.Batch=best
   else reductions.Commitment=best
 }
 return {model,list,cache,batch,commitment,reductions,cost:list-best,tier:tierFor(line,model)}
}

export function analyseLine(line:Workload,commit:boolean){
 const current=quote(line,getModel(line.model),commit)
 const candidates=models.filter(m=>eligible(line,m)).map(m=>quote(line,m,commit))
 const byList=[...candidates].sort((a,b)=>a.list-b.list)
 // Keep today's spend as the fallback even if we cannot certify today's quality.
 const baseline=current.list
 const meetsGoal=eligible(line,current.model)
 const options=candidates.filter(q=>q.list<=baseline).sort((a,b)=>a.cost-b.cost)
 const best=options[0]
 const selected=best && best.cost<baseline && (!meetsGoal || best.cost<current.cost) ? best :
   meetsGoal ? current : {...current,cost:baseline,reductions:empty()}
 const contributions={...selected.reductions,'Model change':baseline-selected.list}
 // Routing is an alternative pilot. A full switch to the same qualified model
 // always saves at least as much at constant token volume.
 const target=byList.find(q=>q.list<baseline)
 const fraction=easyShare[line.task]
 const count=Math.floor(line.requests*fraction)
 const routing=meetsGoal && target && count>0 && line.quality!==quality[0] ?
 {model:target.model,count,fraction,saved:(baseline-target.list)*(count/line.requests)} : null
 return {line,current,meetsGoal,selected,contributions,routing,
 options:byList.slice(0,3), saved:baseline-selected.cost}
}

export function analyse(input:unknown,commit=false){
 const rows=workloadSchema.parse(input).map(line=>analyseLine(line,commit))
 const contributions=empty()
 let current=0,optimal=0
 for(const row of rows){
   current+=row.current.list
   optimal+=row.selected.cost
   for(const key of levers) contributions[key]+=row.contributions[key]
 }
 const saved=current-optimal
 return {rows,current,optimal,saved,annual:saved*12,percent:current?100*saved/current:0,contributions,commit}
}
export type Report=ReturnType<typeof analyse>
