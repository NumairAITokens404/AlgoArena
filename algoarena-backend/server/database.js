import mongoose from 'mongoose';
import { mkdir } from 'node:fs/promises';
import { config } from './config.js';

let localMongo;
export async function connectDatabase() {
  let uri = config.mongoUri;
  if (!uri) {
    if (config.production) throw new Error('Set MONGODB_URI in production.');
    const { MongoMemoryServer } = await import('mongodb-memory-server-core');
    await mkdir(config.dataPath, { recursive: true });
    console.log('Starting local MongoDB (the first run downloads MongoDB)…');
    localMongo = await MongoMemoryServer.create({
      binary: { downloadDir: config.mongoCachePath },
      instance: { dbPath: config.dataPath, storageEngine: 'wiredTiger', ip: '127.0.0.1' },
    });
    uri = localMongo.getUri('algoarena');
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log(`MongoDB connected (${config.mongoUri ? 'configured server' : 'persistent local database'}).`);
}
export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (localMongo) await localMongo.stop({ doCleanup: false });
}
