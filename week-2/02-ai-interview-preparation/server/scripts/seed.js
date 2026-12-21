// Seeds synthetic interview profiles. Run: npm run seed
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import InterviewProfile from "../models/InterviewProfile.js";

const profiles = [
  // Spec example profile
  { role: "Frontend Developer", experienceLevel: "Intermediate", topics: ["JavaScript", "React", "Browser APIs"] },
  // Same role and topics at two other levels, to compare question difficulty
  { role: "Frontend Developer", experienceLevel: "Beginner", topics: ["JavaScript", "React"] },
  { role: "Frontend Developer", experienceLevel: "Advanced", topics: ["JavaScript", "React"] },
];

await connectDB();
for (const p of profiles) {
  // Upsert so re-running the seed does not create duplicates.
  await InterviewProfile.findOneAndUpdate({ role: p.role, experienceLevel: p.experienceLevel }, p, {
    upsert: true,
    runValidators: true,
  });
  console.log(`Seeded profile: ${p.role} (${p.experienceLevel})`);
}
await mongoose.disconnect();
