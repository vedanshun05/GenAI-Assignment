import { mkdir } from "node:fs/promises";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";

// A real, single-member replica set supports multi-document transactions.
// Only the classroom server uses a persistent directory. Tests use temporary data.
export async function connect(uri, { temporary = false } = {}) {
  let local;
  if (!uri) {
    if (!temporary) await mkdir(".data", { recursive: true });
    local = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: "wiredTiger" },
      instanceOpts: temporary ? [] : [{ dbPath: ".data", port: 27103 }]
    });
    uri = local.getUri("tutor");
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000, bufferCommands: false });
    await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  } catch {
    await local?.stop();
    throw new Error("MongoDB connection failed. Check the replica set and URI.");
  }
  return async () => {
    await mongoose.disconnect();
    await local?.stop();
  };
}
