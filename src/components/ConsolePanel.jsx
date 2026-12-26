import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { isFromTests } from "../utils/jest";
import { isFromPreview } from "../utils/livePreview";

const MAX_LINES = 500;
let nextId = 0;

// Adds new lines; the same message several times in a row becomes one line with a count
function append(lines, entries) {
  const next = [...lines];
  for (const { level, text } of entries) {
    const last = next.at(-1);
    if (last?.level === level && last.text === text) next[next.length - 1] = { ...last, count: last.count + 1 };
    else next.push({ id: nextId++, level, text, count: 1, time: new Date().toLocaleTimeString([], { hour12: false }) });
  }
  return next.slice(-MAX_LINES);
}

// console.log and errors from the app running in the preview
export function useConsole() {
  const [lines, setLines] = useState([]);
  useEffect(() => {
    const onMessage = (e) => {
      if (e.data?.type !== "runway-console") return;
      const fromApp = isFromPreview(e);
      if (!fromApp && !isFromTests(e)) return;
      // Only the app starting again clears the list, not a test run
      setLines((prev) => append(fromApp && e.data.reset ? [] : prev, e.data.entries));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return [lines, () => setLines([])];
}

export default function ConsolePanel({ lines }) {
  const ref = useRef(null);
  const atEnd = useRef(true);

  // Follow new lines, unless the user has scrolled up to read
  useLayoutEffect(() => {
    if (atEnd.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [lines]);

  return (
    <div
      className="bottom-content"
      ref={ref}
      onScroll={({ currentTarget: el }) => { atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24; }}
    >
      {lines.length === 0 && <span className="bottom-empty">console.log output from your app appears here.</span>}
      {lines.map((line) => (
        <div key={line.id} className={`console-line is-${line.level}`}>
          <span className="log-time">{line.time}</span>
          <span className="console-text">{line.text}</span>
          {line.count > 1 && <span className="console-count">{line.count}</span>}
        </div>
      ))}
    </div>
  );
}
