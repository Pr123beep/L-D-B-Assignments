// Seeds synthetic study goals. Run: npm run seed
// Deadlines are relative to today (UTC), so re-run the seed on another day to refresh them.
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import StudyGoal from "../models/StudyGoal.js";

const DAY = 24 * 60 * 60 * 1000;
const todayUtc = new Date(new Date().toISOString().slice(0, 10)); // midnight UTC today
const daysFromToday = (n) => new Date(todayUtc.getTime() + n * DAY);

const goals = [
  // Spec starter goal: 4 days after today -> 5 inclusive days, 7.5 hours
  { subject: "React", topics: ["Hooks", "Routing", "Redux"], deadline: daysFromToday(4), hoursPerDay: 1.5, proficiency: "Beginner" },
  // Deadline today -> one-day plan
  { subject: "Git basics", topics: ["Branching", "Merging"], deadline: daysFromToday(0), hoursPerDay: 1, proficiency: "Beginner" },
  // Negative cases: past deadline and a 45-day window (over the 30-day limit)
  { subject: "Node.js streams", topics: ["Readable", "Writable", "Pipelines"], deadline: daysFromToday(-2), hoursPerDay: 2, proficiency: "Intermediate" },
  { subject: "System design", topics: ["Caching", "Queues", "Sharding"], deadline: daysFromToday(44), hoursPerDay: 2, proficiency: "Advanced" },
];

await connectDB();
for (const goal of goals) {
  // Upsert by subject so re-running the seed does not create duplicates.
  await StudyGoal.findOneAndUpdate({ subject: goal.subject }, goal, { upsert: true, runValidators: true });
  console.log(`Seeded goal: ${goal.subject} (deadline ${goal.deadline.toISOString().slice(0, 10)})`);
}
await mongoose.disconnect();
