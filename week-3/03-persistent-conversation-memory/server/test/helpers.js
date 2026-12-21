// Shared test setup: a separate test database that is emptied before each test.
import { connectToDatabase } from "../src/db.js";
import { Conversation } from "../src/models/Conversation.js";
import { Message } from "../src/models/Message.js";

export const TEST_DB = "week3_conversations_test";
export const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017";

export function connectTestDatabase() {
  return connectToDatabase(MONGODB_URI, TEST_DB);
}

export async function clearTestDatabase() {
  await Promise.all([Conversation.deleteMany({}), Message.deleteMany({})]);
}
