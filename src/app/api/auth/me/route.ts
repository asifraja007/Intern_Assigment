import { noStoreJson, withApiErrors } from '@/lib/server/http'
import { optionalUser } from '@/lib/server/auth'

export const GET = withApiErrors(async (request) => {
  const user = await optionalUser(request)
  return noStoreJson({ user })
})
