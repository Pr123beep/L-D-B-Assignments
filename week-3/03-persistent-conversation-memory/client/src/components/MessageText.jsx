// Shows message text, rendering ```code fences``` as code blocks.
export default function MessageText({ text }) {
  const parts = text.split("```");
  return parts.map((part, index) => {
    if (index % 2 === 0) {
      return part.trim() ? <p key={index}>{part.trim()}</p> : null;
    }
    const code = part.replace(/^[a-zA-Z]*\n/, ""); // drop the language label line
    return (
      <pre key={index}>
        <code>{code.trimEnd()}</code>
      </pre>
    );
  });
}
