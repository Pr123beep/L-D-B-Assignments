// Wraps the plain lookup function as a LangChain tool the agent can call.
import { tool } from "langchain";
import * as z from "zod";
import { getUniversityInformation, availableTopics } from "./universityData.js";

export const universityInfoTool = tool(
  // The callback: LangChain runs this on OUR server when the model asks for it.
  async ({ topic }) => {
    const result = getUniversityInformation(topic);
    console.log(`  [tool executed] get_university_information(${JSON.stringify({ topic })}) -> ${result.found ? `found "${result.topic}"` : "not found"}`);
    return JSON.stringify(result);
  },
  {
    // The name and description are what the LLM sees when choosing a tool.
    name: "get_university_information",
    description: `Look up the official university policy for ONE topic from the helpdesk records.
Available topics: ${availableTopics.join(", ")}.
Call it once per topic. For a question about several topics, call it several times.
Returns {found: true, information} or {found: false} when the records have nothing on that topic.`,
    // Zod checks the arguments the model sends before the callback runs.
    schema: z.object({
      topic: z
        .string()
        .trim()
        .min(1)
        .max(50)
        .describe(`The policy topic to look up, e.g. one of: ${availableTopics.join(", ")}`),
    }),
  }
);
