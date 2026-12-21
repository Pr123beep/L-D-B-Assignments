// Fictional university data from the assignment brief.
// This is the ONLY source of university facts. Edit it and the answers change,
// without retraining Gemini.
export const universityInformation = [
  { topic: "attendance", information: "Students must maintain a minimum attendance of 75%." },
  { topic: "examination", information: "End-term examinations begin on December 15." },
  { topic: "fees", information: "The semester fee payment deadline is December 5." },
  { topic: "library", information: "The library is open from 8 AM to 10 PM." },
  { topic: "assignments", information: "Late submissions carry a penalty of 10% per day." },
  { topic: "scholarship", information: "Students with a CGPA above 9 are eligible to apply for a merit scholarship." },
];

export const availableTopics = universityInformation.map((entry) => entry.topic);

// A few common alternative spellings, so "exam" or "fee" still find the policy.
const topicAliases = {
  exam: "examination",
  exams: "examination",
  examinations: "examination",
  fee: "fees",
  assignment: "assignments",
  scholarships: "scholarship",
};

// Normal JavaScript lookup: no AI involved.
// "  Library " -> "library"; unknown topics return a not-found result.
export function getUniversityInformation(topic) {
  const normalized = topic.trim().toLowerCase().replace(/\s+/g, " ");
  const canonical = topicAliases[normalized] ?? normalized;
  const entry = universityInformation.find((item) => item.topic === canonical);

  if (!entry) {
    return {
      found: false,
      requestedTopic: topic,
      message: "No information about this topic exists in the university helpdesk records.",
      availableTopics,
    };
  }
  return { found: true, topic: entry.topic, information: entry.information };
}
