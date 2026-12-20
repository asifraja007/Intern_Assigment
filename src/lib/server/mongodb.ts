import 'server-only'
import mongoose from 'mongoose'
import { HttpError } from './http'
import { CalculationHistory } from './models/calculation-history'
import { User } from './models/user'
import { WorkloadModel } from './models/workload'
import { ReportModel } from './models/report'
import { LeadModel } from './models/lead'
import { ConsultationRequestModel } from './models/consultation-request'
import { PriceAlertModel } from './models/price-alert'
import { AIUsageModel } from './models/ai-usage'
import { DailyAIBudgetModel } from './models/daily-ai-budget'
import { RateLimitModel } from './models/rate-limit'

type MongoGlobals = typeof globalThis & {
  mongoConnection?: Promise<typeof mongoose>
}

const globalMongo = globalThis as MongoGlobals

export function connectionFailure(error: unknown) {
  const name = error instanceof Error ? error.name : ''
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined
  const codeName = typeof error === 'object' && error !== null && 'codeName' in error ? error.codeName : undefined
  const details = error instanceof Error ? error.message : ''
  if (name === 'MongoParseError') return 'MongoDB URI is invalid. Check the MONGODB_URI value in the project environment.'
  if (
    code === 18
    || codeName === 'AuthenticationFailed'
    || /bad auth|authentication failed|authentication error|invalid credentials?/i.test(details)
  ) {
    return 'MongoDB authentication failed. Check the database user credentials in Atlas.'
  }
  if (name === 'MongooseServerSelectionError') return 'Could not reach MongoDB. Check Atlas network access and the connection URI.'
  return 'MongoDB is unavailable. Check the backend configuration and try again.'
}

export function mongoUri() {
  return process.env.MONGODB_URI?.trim() || process.env.STORAGE_MONGODB_URI?.trim() || undefined
}

export async function connectToMongo() {
  const uri = mongoUri()
  if (!uri) {
    throw new HttpError(503, 'MongoDB is not configured. Set MONGODB_URI (or STORAGE_MONGODB_URI) in the project environment.')
  }
  if (!globalMongo.mongoConnection) {
    const connection = mongoose.connection.readyState === 1
      ? Promise.resolve(mongoose)
      : mongoose.connect(uri, {
        dbName: 'model_meterline',
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10_000,
      })
    globalMongo.mongoConnection = connection
      .then(async (connection) => {
        await Promise.all([
          User.createIndexes(),
          WorkloadModel.createIndexes(),
          CalculationHistory.createIndexes(),
          ReportModel.createIndexes(),
          LeadModel.createIndexes(),
          ConsultationRequestModel.createIndexes(),
          PriceAlertModel.createIndexes(),
          AIUsageModel.createIndexes(),
          DailyAIBudgetModel.createIndexes(),
          RateLimitModel.createIndexes(),
        ])
        console.info('[mongodb] Connected to model_meterline; required indexes are ready.')
        return connection
      })
      .catch((error: unknown) => {
        globalMongo.mongoConnection = undefined
        const message = connectionFailure(error)
        console.error(`[mongodb] ${message}`)
        throw new HttpError(503, message)
      })
  }
  return globalMongo.mongoConnection
}
