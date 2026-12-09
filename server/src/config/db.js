import mongoose from 'mongoose'

/**
 * Connect to MongoDB. Kept separate from the HTTP server so tests can
 * point it at an ephemeral instance.
 */
export async function connectDatabase(uri) {
  mongoose.set('strictQuery', true)
  const connection = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  })
  // eslint-disable-next-line no-console
  console.log(`MongoDB connected: ${connection.connection.host}/${connection.connection.name}`)
  return connection
}

export async function disconnectDatabase() {
  await mongoose.connection.close()
}
