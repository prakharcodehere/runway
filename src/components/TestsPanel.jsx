import { countResults } from "../utils/jest";

const ICONS = { pass: "✓", fail: "✕", todo: "✎", skipped: "○", idle: "○" };

function JestResults({ jest, hasTestFile, onAddTestFile }) {
  if (!hasTestFile) {
    return (
      <div className="jest-empty">
        <span>No Jest tests in this project yet.</span>
        <button type="button" className="bottom-action-btn" onClick={onAddTestFile}>Add App.test.tsx</button>
      </div>
    );
  }
  if (jest?.running) return <span className="bottom-empty">Running Jest…</span>;
  if (!jest) return <span className="bottom-empty">Press "Run Tests" to run your Jest tests.</span>;
  if (jest.error) return <span className="bottom-empty jest-error" role="alert">{jest.error}</span>;

  return jest.files.map((file) => (
    <div key={file.file} className="jest-file">
      <div className="jest-file-name">{file.file}</div>
      {file.error && <JestError error={file.error} />}
      {file.tests.map((t, i) => (
        <div key={i}>
          <div className={`test-case-row test-${t.status}`}>
            <span className="test-case-icon">{ICONS[t.status]}</span>
            <span className="test-case-label">
              {t.path.length > 0 && <span className="jest-path">{t.path.join(" › ")} › </span>}
              {t.name}
            </span>
            <span className="test-case-pts">{t.status === "todo" ? "to do" : t.status === "skipped" ? "skipped" : t.ms !== undefined && `${t.ms} ms`}</span>
          </div>
          {t.error && <JestError error={t.error} />}
        </div>
      ))}
    </div>
  ));
}

function JestError({ error }) {
  return <pre className="jest-error">{error.line && `Line ${error.line}: `}{error.message}</pre>;
}

function CodeChecks({ testCases, results }) {
  const score = testCases.filter((t) => results?.[t.id] === "pass").reduce((sum, t) => sum + t.points, 0);
  const max = testCases.reduce((sum, t) => sum + t.points, 0);
  if (!results) return <span className="bottom-empty">Press "Run Tests" to check your code.</span>;
  return (
    <>
      <div className="test-score-bar">
        <span className="test-score-val">{score} / {max} pts</span>
        <div className="test-score-track">
          <div className="test-score-fill" style={{ width: max ? `${(score / max) * 100}%` : "0%" }} />
        </div>
      </div>
      {testCases.map((t) => {
        const status = results[t.id] ?? "idle";
        return (
          <div key={t.id} className={`test-case-row test-${status}`}>
            <span className="test-case-icon">{ICONS[status]}</span>
            <span className="test-case-label">{t.label}</span>
            <span className="test-case-pts">{t.points} pts</span>
          </div>
        );
      })}
    </>
  );
}

export default function TestsPanel({ challenge, testResults, jest, hasTestFile, onAddTestFile }) {
  const counts = countResults(jest);
  const summary = jest?.files && [
    counts.fail && `${counts.fail} failed`,
    `${counts.pass} passed`,
    counts.todo && `${counts.todo} to do`,
    counts.skipped && `${counts.skipped} skipped`,
    `${(jest.ms / 1000).toFixed(1)} s`,
  ].filter(Boolean).join(", ");

  return (
    <div className="bottom-content test-panel">
      <section>
        <h3>Jest {summary && <span>{summary}</span>}</h3>
        <JestResults jest={jest} hasTestFile={hasTestFile} onAddTestFile={onAddTestFile} />
      </section>
      {challenge && (
        <section>
          <h3>Code checks</h3>
          <CodeChecks testCases={challenge.testCases} results={testResults} />
        </section>
      )}
    </div>
  );
}
