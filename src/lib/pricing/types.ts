// Each rate is USD per million text tokens. Optional fields require published evidence.
export const tasks = ['Chat','Classification & extraction','Summarisation','Code generation','RAG & Q&A','Agentic & multi-step'] as const
export type Task = typeof tasks[number]
export type Tier = 'F'|'G'|'E'|'—'
export type Rates = {
 input: number
 output: number
 cache?: {read:number; write:number; minPrefix:number; step?:number; note:string}
 batch?: {input:number;output:number}
}
export type Model = Rates & {
 id:string
 name:string
 provider:'OpenAI'|'Anthropic'|'Google'|'Mistral'|'DeepSeek'|'Groq'
 context:number
 maxOutput:number
 maxInput?:number
 long?: Rates & {above:number}
 tiers:[Tier,Tier,Tier,Tier,Tier,Tier]
 source:string
 evidence:string
 checked:string
 note:string
}
