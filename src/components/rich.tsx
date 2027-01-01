import { memo } from "react";
import katex from "katex";

// Renders text with inline \( ... \) LaTeX through KaTeX. Everything else is escaped by React.
// Code goes between backticks: `x` inside a line, ```...``` for a block of lines.
// A dollar sign is always plain text, so prices like $20 show as written.
// Remembered, so a ticking clock on the page doesn't draw every formula again each second.
export const Rich = memo(function Rich({ text }: { text: string }) {
  const parts = text.split(/(\\\([\s\S]+?\\\)|```[\s\S]+?```|`[^`\n]+`)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.length > 4 && p.startsWith("\\(") && p.endsWith("\\)") ? (
          <span key={i} dangerouslySetInnerHTML={{ __html: katex.renderToString(p.slice(2, -2), { throwOnError: false }) }} />
        ) : p.length > 6 && p.startsWith("```") ? (
          <code key={i} className="codeblock">{p.slice(3, -3).trim()}</code>
        ) : p.length > 2 && p.startsWith("`") ? (
          <code key={i}>{p.slice(1, -1)}</code>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
});
