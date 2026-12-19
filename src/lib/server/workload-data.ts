import type { Workload } from '@/lib/engine/workload'
import type { WorkloadDocument } from '@/lib/server/models/workload'

export function workloadToDocument(userId: string, line: Workload) {
  return {
    userId,
    workloadName: line.name,
    selectedModel: line.model,
    monthlyRequests: line.requests,
    inputTokensPerRequest: line.input,
    outputTokensPerRequest: line.output,
    cacheableInputPercent: line.prefix,
    taskType: line.task,
    qualityRequirement: line.quality,
    batchProcessingPercent: line.delay,
  }
}

export function workloadFromDocument(document: WorkloadDocument) {
  return {
    id: document._id.toString(),
    line: {
      name: document.workloadName,
      model: document.selectedModel,
      requests: document.monthlyRequests,
      input: document.inputTokensPerRequest,
      output: document.outputTokensPerRequest,
      prefix: document.cacheableInputPercent,
      task: document.taskType,
      quality: document.qualityRequirement,
      delay: document.batchProcessingPercent,
    } satisfies Workload,
  }
}
