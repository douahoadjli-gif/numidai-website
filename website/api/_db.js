/* Shared MongoDB connection, cached across warm serverless invocations.

   The URI is read lazily (not at import time) so a missing variable produces
   a clean JSON error from the calling route instead of crashing the whole
   function. A failed connection is NOT cached: the next request retries, so
   fixing MONGODB_URI in Vercel takes effect without waiting for a cold start. */
import { MongoClient } from 'mongodb';

const DB_NAME = process.env.MONGODB_DB || 'numidai';

export class DbConfigError extends Error {}

export async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new DbConfigError('MONGODB_URI is not set');
  }

  if (!globalThis.__numidaiMongoPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 5,
      // Fail fast (well inside Vercel's function timeout) when the cluster
      // is unreachable or the credentials are wrong.
      serverSelectionTimeoutMS: 8000
    });
    globalThis.__numidaiMongoPromise = client.connect().catch((err) => {
      globalThis.__numidaiMongoPromise = null;
      client.close().catch(() => {});
      throw err;
    });
  }

  const client = await globalThis.__numidaiMongoPromise;
  return client.db(DB_NAME);
}

/** Maps a database error to a safe client-facing response (no secrets/details). */
export function dbErrorResponse(res, err, context) {
  // Strip any credentials from the message before logging, in case a driver
  // error echoes the connection string.
  const message = String(err?.message || err).replace(/\/\/[^@/\s]*@/g, '//***@');
  console.error(`${context}: database error [${err?.name || 'Error'}${err?.code ? ` ${err.code}` : ''}] ${message}`);
  if (err instanceof DbConfigError) {
    res.status(500).json({ error: 'Server misconfigured: database not configured' });
    return;
  }
  res.status(503).json({ error: 'Database unavailable, please try again shortly' });
}
