// API tests for preview/confirm against a real MongoDB test database.
// Gemini is replaced by a stub, so these tests are fast, free and repeatable.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

process.env.GEMINI_API_KEY ||= "test-key-not-used";
process.env.GEMINI_MODEL ||= "test-model";
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017";

const { default: mongoose } = await import("mongoose");
const { app } = await import("../app.js");
const { llm } = await import("../services/llm.service.js");
const { default: StudyGoal } = await import("../models/StudyGoal.js");
const { default: StudyPlan } = await import("../models/StudyPlan.js");

const SAMPLE_PLAN = "Day 1 (date) - Hooks - 90 min\n- 45 min: useState\n- 30 min: practice\n- 15 min: revise";

// Stubbed model: records every call and returns whatever `modelReply` gives.
let modelCalls = [];
let modelReply;
llm.invoke = async (messages) => {
  modelCalls.push(messages);
  return modelReply();
};

let server;
let base;
const DAY = 24 * 60 * 60 * 1000;
const todayUtc = new Date(new Date().toISOString().slice(0, 10));

async function api(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : body && JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const makeGoal = (daysAfterToday, extra = {}) =>
  StudyGoal.create({
    subject: "React",
    topics: ["Hooks", "Routing", "Redux"],
    deadline: new Date(todayUtc.getTime() + daysAfterToday * DAY),
    hoursPerDay: 1.5,
    proficiency: "Beginner",
    ...extra,
  });

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI, { dbName: "week2_study_plan_test" });
  await mongoose.connection.dropDatabase();
  await StudyPlan.init(); // build the unique previewId index
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  server.close();
});

beforeEach(async () => {
  modelCalls = [];
  modelReply = () => ({ text: SAMPLE_PLAN, response_metadata: { finishReason: "STOP" } });
  await StudyGoal.deleteMany({});
  await StudyPlan.deleteMany({});
});

test("preview: goal 4 days after today -> 5 days, 7.5 h, nothing saved", async () => {
  const goal = await makeGoal(4);
  const res = await api("POST", "/plans/preview", { goalId: goal.id });
  assert.equal(res.status, 200);
  assert.equal(res.body.days, 5);
  assert.equal(res.body.availableHours, 7.5);
  assert.equal(res.body.goalVersion, goal.updatedAt.toISOString());
  assert.equal(res.body.generatedPlan, SAMPLE_PLAN);
  assert.equal(modelCalls.length, 1);
  assert.equal(await StudyPlan.countDocuments(), 0);
});

test("preview: prompt uses database values, not client-supplied hours", async () => {
  const goal = await makeGoal(4);
  await api("POST", "/plans/preview", { goalId: goal.id, hoursPerDay: 10, deadline: "2030-01-01" });
  const userPrompt = modelCalls[0][1].content;
  assert.match(userPrompt, /Topics: Hooks, Routing, Redux/);
  assert.match(userPrompt, /Daily time limit: 1.5 hours \(90 minutes\)/);
  assert.match(userPrompt, /Total study time available: 7.5 hours/);
  assert.match(userPrompt, /Proficiency: Beginner/);
  assert.doesNotMatch(userPrompt, /2030/);
});

test("preview: deadline today -> one-day plan", async () => {
  const goal = await makeGoal(0);
  const res = await api("POST", "/plans/preview", { goalId: goal.id });
  assert.equal(res.status, 200);
  assert.equal(res.body.days, 1);
  assert.equal(res.body.availableHours, 1.5);
});

test("preview: past deadline or over 30 days -> 400 with no model call", async () => {
  const past = await makeGoal(-1);
  const far = await makeGoal(30); // 31 inclusive days
  assert.equal((await api("POST", "/plans/preview", { goalId: past.id })).status, 400);
  assert.equal((await api("POST", "/plans/preview", { goalId: far.id })).status, 400);
  assert.equal(modelCalls.length, 0);
});

test("preview: invalid id -> 400, unknown id -> 404, no model call", async () => {
  assert.equal((await api("POST", "/plans/preview", { goalId: "abc" })).status, 400);
  assert.equal((await api("POST", "/plans/preview", {})).status, 400);
  assert.equal((await api("POST", "/plans/preview", "{bad json")).status, 400);
  const unknown = new mongoose.Types.ObjectId().toString();
  assert.equal((await api("POST", "/plans/preview", { goalId: unknown })).status, 404);
  assert.equal(modelCalls.length, 0);
});

test("preview + regenerate never create StudyPlan documents", async () => {
  const goal = await makeGoal(4);
  const first = await api("POST", "/plans/preview", { goalId: goal.id });
  const second = await api("POST", "/plans/preview", { goalId: goal.id });
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.notEqual(first.body.previewId, second.body.previewId);
  assert.equal(modelCalls.length, 2);
  assert.equal(await StudyPlan.countDocuments(), 0);
});

test("confirm: saves exactly one ai plan with the right goalId, no extra model call", async () => {
  const goal = await makeGoal(4);
  const preview = (await api("POST", "/plans/preview", { goalId: goal.id })).body;
  const edited = preview.generatedPlan + "\n- note: added by student";
  const res = await api("POST", "/plans/confirm", {
    goalId: goal.id, goalVersion: preview.goalVersion, generatedPlan: edited, previewId: preview.previewId,
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.goalId, goal.id);
  assert.equal(res.body.source, "ai");
  assert.equal(res.body.generatedPlan, edited);
  assert.equal(modelCalls.length, 1); // only the preview called the model
  assert.equal(await StudyPlan.countDocuments({ goalId: goal._id }), 1);
});

test("confirm: the same preview twice -> 409 (bonus duplicate guard)", async () => {
  const goal = await makeGoal(4);
  const preview = (await api("POST", "/plans/preview", { goalId: goal.id })).body;
  const body = { goalId: goal.id, goalVersion: preview.goalVersion, generatedPlan: preview.generatedPlan, previewId: preview.previewId };
  assert.equal((await api("POST", "/plans/confirm", body)).status, 201);
  assert.equal((await api("POST", "/plans/confirm", body)).status, 409);
  assert.equal(await StudyPlan.countDocuments(), 1);
});

test("confirm: goal edited after preview -> 409, nothing saved", async () => {
  const goal = await makeGoal(4);
  const preview = (await api("POST", "/plans/preview", { goalId: goal.id })).body;
  assert.equal((await api("PATCH", `/goals/${goal.id}`, { hoursPerDay: 2 })).status, 200);
  const res = await api("POST", "/plans/confirm", {
    goalId: goal.id, goalVersion: preview.goalVersion, generatedPlan: preview.generatedPlan,
  });
  assert.equal(res.status, 409);
  assert.equal(await StudyPlan.countDocuments(), 0);
});

test("confirm: blank, oversized or malformed input -> 400", async () => {
  const goal = await makeGoal(4);
  const goalVersion = goal.updatedAt.toISOString();
  const send = (extra) => api("POST", "/plans/confirm", { goalId: goal.id, goalVersion, generatedPlan: "ok", ...extra });
  assert.equal((await send({ generatedPlan: "   " })).status, 400);
  assert.equal((await send({ generatedPlan: "x".repeat(50001) })).status, 400);
  assert.equal((await send({ goalVersion: "yesterday" })).status, 400);
  assert.equal((await send({ goalId: "123" })).status, 400);
  assert.equal((await send({ previewId: "not-a-uuid" })).status, 400);
  assert.equal(await StudyPlan.countDocuments(), 0);
});

test("confirm: unknown goal -> 404", async () => {
  const res = await api("POST", "/plans/confirm", {
    goalId: new mongoose.Types.ObjectId().toString(), goalVersion: new Date().toISOString(), generatedPlan: "Day 1",
  });
  assert.equal(res.status, 404);
});

test("empty model answer -> 502 and no plan", async () => {
  const goal = await makeGoal(4);
  modelReply = () => ({ text: "   ", response_metadata: { finishReason: "STOP" } });
  assert.equal((await api("POST", "/plans/preview", { goalId: goal.id })).status, 502);
  assert.equal(await StudyPlan.countDocuments(), 0);
});

test("provider error or cut-off answer -> 502 and no plan", async () => {
  const goal = await makeGoal(4);
  modelReply = () => { throw new Error("503 from provider"); };
  assert.equal((await api("POST", "/plans/preview", { goalId: goal.id })).status, 502);
  modelReply = () => ({ text: "Day 1 ...", response_metadata: { finishReason: "MAX_TOKENS" } });
  assert.equal((await api("POST", "/plans/preview", { goalId: goal.id })).status, 502);
  assert.equal(await StudyPlan.countDocuments(), 0);
});

test("database error while saving -> 500", async () => {
  const goal = await makeGoal(4);
  const original = StudyPlan.create;
  StudyPlan.create = async () => {
    throw Object.assign(new Error("simulated outage"), { name: "MongoNetworkError" });
  };
  try {
    const res = await api("POST", "/plans/confirm", {
      goalId: goal.id, goalVersion: goal.updatedAt.toISOString(), generatedPlan: "Day 1",
    });
    assert.equal(res.status, 500);
  } finally {
    StudyPlan.create = original;
  }
});
