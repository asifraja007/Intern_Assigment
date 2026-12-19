import { z } from 'zod'
import { lineSchema } from '@/lib/engine/workload'
import { assertAllowedOrigin, noStoreJson, readJson, withApiErrors } from '@/lib/server/http'
import { requireUser } from '@/lib/server/auth'
import { connectToMongo } from '@/lib/server/mongodb'
import { WorkloadModel } from '@/lib/server/models/workload'
import { workloadFromDocument, workloadToDocument } from '@/lib/server/workload-data'

const createSchema = z.strictObject({ line: lineSchema })

export const GET = withApiErrors(async (request) => {
  const user = await requireUser(request)
  await connectToMongo()
  const workloads = await WorkloadModel.find({ userId: user.id }).sort({ updatedAt: -1 }).lean()
  return noStoreJson({ workloads: workloads.map(workloadFromDocument) })
})

export const POST = withApiErrors(async (request) => {
  assertAllowedOrigin(request)
  const user = await requireUser(request)
  const { line } = createSchema.parse(await readJson(request))
  await connectToMongo()
  const workload = await WorkloadModel.create(workloadToDocument(user.id, line))
  return noStoreJson({ workload: workloadFromDocument(workload) }, { status: 201 })
})
