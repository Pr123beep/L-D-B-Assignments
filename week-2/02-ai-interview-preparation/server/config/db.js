import mongoose from "mongoose";

// Connect to MongoDB. The database name is kept separate from the URI so the
// automated tests can use their own database (week2_interview_prep_test).
export async function connectDB(dbName = process.env.MONGODB_DB || "week2_interview_prep") {
  if (!process.env.MONGODB_URI) throw new Error("Set MONGODB_URI in .env");
  await mongoose.connect(process.env.MONGODB_URI, { dbName, serverSelectionTimeoutMS: 5000 });
  console.log("MongoDB connected:", mongoose.connection.name);
}
