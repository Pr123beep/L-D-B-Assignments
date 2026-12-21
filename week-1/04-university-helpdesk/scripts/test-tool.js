// Tests the lookup function and the LangChain tool directly, without any AI.
// Run: npm run test:tool   (no API key needed)
import { getUniversityInformation } from "../src/universityData.js";
import { universityInfoTool } from "../src/tools.js";

let failures = 0;
function check(label, condition, detail) {
  console.log(`${condition ? "PASS" : "FAIL"}  ${label}${detail ? `  ->  ${detail}` : ""}`);
  if (!condition) failures += 1;
}

console.log("1) Plain JavaScript lookup");
check("existing topic 'fees'", getUniversityInformation("fees").information === "The semester fee payment deadline is December 5.", JSON.stringify(getUniversityInformation("fees")));
check("extra spaces and capitals '  Library '", getUniversityInformation("  Library ").found === true, JSON.stringify(getUniversityInformation("  Library ")));
check("alias 'EXAM' -> examination", getUniversityInformation("EXAM").topic === "examination", JSON.stringify(getUniversityInformation("EXAM")));
check("unknown topic 'hostel wifi'", getUniversityInformation("hostel wifi").found === false, JSON.stringify(getUniversityInformation("hostel wifi")));

console.log("\n2) The LangChain tool (tool.invoke)");
const valid = await universityInfoTool.invoke({ topic: "attendance" });
check("valid argument object", JSON.parse(valid).found === true, valid);

const unknown = await universityInfoTool.invoke({ topic: "parking" });
check("unknown topic gives the not-found result", JSON.parse(unknown).found === false, unknown);

for (const [label, badInput] of [
  ["topic is a number", { topic: 123 }],
  ["topic missing", {}],
  ["topic is blank", { topic: "   " }],
]) {
  try {
    await universityInfoTool.invoke(badInput);
    check(`invalid input rejected by Zod (${label})`, false, "no error thrown");
  } catch (error) {
    check(`invalid input rejected by Zod (${label})`, true, error.message.split("\n")[0]);
  }
}

console.log(failures === 0 ? "\nAll tool checks passed." : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
