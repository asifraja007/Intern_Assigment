import mongoose from 'mongoose'
import { z } from 'zod'
import { lineSchema } from '@/lib/engine/workload'
import { assertAllowedOrigin, HttpError, noStoreJson, readJson, withApiErrors } from '@/lib/server/http'
import { requireUser } from '@/lib/server/auth'
import { connectToMongo } from '@/lib/server/mongodb'
import { WorkloadModel } from '@/lib/server/models/workload'
import { workloadFromDocument, workloadToDocument } from '@/lib/server/workload-data'

const updateSchema = z.strictObject({ line: lineSchema })

function routeId(request: Request) {
  const id = new URL(request.url).pathname.split('/').pop()
  if (!id || !mongoose.isValidObjectId(id)) throw new HttpError(400, 'The workload ID is invalid.')
  return id
}

export const PATCH = withApiErrors(async (request) => {
  assertAllowedOrigin(request)
  const user = await requireUser(request)
  const id = routeId(request)
  const { line } = updateSchema.parse(await readJson(request))
  await connectToMongo()
  const workload = await WorkloadModel.findOneAndUpdate(
    { _id: id, userId: user.id },
    { $set: workloadToDocument(user.id, line) },
    { new: true, runValidators: true },
  )
  if (!workload) throw new HttpError(404, 'Saved workload not found.')
  return noStoreJson({ workload: workloadFromDocument(workload) })
})

export const DELETE = withApiErrors(async (request) => {
  assertAllowedOrigin(request)
  const user = await requireUser(request)
  const id = routeId(request)
  await connectToMongo()
  const result = await WorkloadModel.deleteOne({ _id: id, userId: user.id })
  if (!result.deletedCount) throw new HttpError(404, 'Saved workload not found.')
  return noStoreJson({ ok: true })
})
