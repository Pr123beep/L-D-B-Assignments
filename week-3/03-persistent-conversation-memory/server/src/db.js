import mongoose from "mongoose";
import { Message } from "./models/Message.js";

// Do not queue queries while MongoDB is unreachable: fail fast instead,
// so the API can answer with a controlled HTTP 500.
mongoose.set("bufferCommands", false);

export async function connectToDatabase(uri, dbName) {
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 3000 });
  await Message.createIndexes(); // make sure the compound index exists
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

export function disconnectFromDatabase() {
  return mongoose.disconnect();
}
