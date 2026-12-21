// Turns the model's "1. ...\n2. ..." text into an array of question strings.
// Lines before the first number are ignored; unnumbered lines continue the previous question.
export function parseQuestions(text) {
  const questions = [];
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\*\*/g, "").trim(); // drop stray Markdown bold
    if (!line) continue;
    const match = line.match(/^(?:Q\s*)?\d{1,2}\s*[.):-]\s*(.+)$/i);
    if (match) questions.push(match[1].trim());
    else if (questions.length) questions[questions.length - 1] += ` ${line}`;
  }
  return questions;
}
