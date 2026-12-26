import { useState } from "react";
import BoardingPass, { DIFF_COLOR } from "./BoardingPass";

const EMPTY = { title: "", description: "", difficulty: "medium", timeLimit: "45", tag: "", endpoint: "", requirements: "" };
const EMPTY_TEST = { label: "", pattern: "", points: "20" };

const TIMER_EXAMPLE = {
  title: "Countdown Timer",
  description: "Build a countdown timer that can be started, paused and reset.",
  difficulty: "easy",
  timeLimit: "25",
  tag: "Timer · State",
  endpoint: "",
  requirements: "Show the time left as minutes and seconds\nStart, Pause and Reset buttons\nStop at 00:00 and show a message\nClear the timer when the screen closes",
};
const TIMER_TESTS = [
  { label: "Timer runs with setInterval or setTimeout", pattern: "setInterval|setTimeout", points: 30 },
  { label: "Timer is cleared", pattern: "clearInterval|clearTimeout", points: 30 },
  { label: "Can be paused", pattern: "pause", points: 15 },
  { label: "Can be reset", pattern: "reset", points: 15 },
  { label: "Time shown with two digits", pattern: "padStart|< *10", points: 10 },
];

function patternError(pattern) {
  try { new RegExp(pattern); return null; } catch { return "This pattern isn't valid. Check the brackets and slashes."; }
}

export default function CreateChallengeForm({ onSave, onCancel, onClose }) {
  const [form, setForm] = useState(EMPTY);
  const [tests, setTests] = useState([]);
  const [test, setTest] = useState(EMPTY_TEST);

  const field = (name) => ({ className: "cform-input", value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const testField = (name) => ({ className: "cform-input", value: test[name], onChange: (e) => setTest({ ...test, [name]: e.target.value }), onKeyDown });
  // Enter adds the check instead of saving the whole challenge
  const onKeyDown = (e) => { if (e.key === "Enter") { e.preventDefault(); addTest(); } };

  const badPattern = patternError(test.pattern);
  const testStarted = Boolean(test.label.trim() || test.pattern.trim());
  const testReady = test.label.trim() && test.pattern.trim() && !badPattern;
  const asTest = () => ({ label: test.label.trim(), pattern: test.pattern.trim(), points: parseInt(test.points) || 10 });

  function addTest() {
    if (!testReady) return;
    setTests([...tests, asTest()]);
    setTest(EMPTY_TEST);
  }

  const allTests = testReady ? [...tests, asTest()] : tests; // include one that was typed but not added
  const challenge = {
    id: "custom-new",
    title: form.title.trim(),
    difficulty: form.difficulty,
    timeLimit: parseInt(form.timeLimit) || 45,
    tag: form.tag.trim() || "Custom",
    description: form.description.trim(),
    endpoint: form.endpoint.trim(),
    requirements: form.requirements.split("\n").map((r) => r.trim()).filter(Boolean),
    testCases: allTests.map((t, i) => ({ id: `t${i + 1}`, ...t })),
  };
  const preview = {
    ...challenge,
    title: challenge.title || "Your challenge",
    description: challenge.description || "The description appears here.",
    requirements: challenge.requirements.length ? challenge.requirements : ["Each line of \u201cWhat to build\u201d becomes a step"],
  };

  function submit(e) {
    e.preventDefault();
    onSave({ ...challenge, id: `custom-${Date.now()}` });
  }

  return (
    <form className="challenge-create-form" onSubmit={submit}>
      <header className="challenge-header">
        <button type="button" className="challenge-new-btn" onClick={onCancel}>← Back</button>
        <h2 id="challenges-title">New challenge</h2>
        <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>✕</button>
      </header>

      <div className="challenge-modal-layout">
        <div className="challenge-form-col">
          <button type="button" className="cform-example" onClick={() => { setForm(TIMER_EXAMPLE); setTests(TIMER_TESTS); setTest(EMPTY_TEST); }}>
            Not sure what to write? <strong>Fill in a timer example</strong>
          </button>

          <label>Title<input {...field("title")} required placeholder="Countdown Timer" /></label>
          <label>Description<textarea {...field("description")} rows={2} placeholder="Build a countdown timer that can be started, paused and reset." /></label>

          <div className="cform-row">
            <fieldset className="cform-levels">
              <legend>Level</legend>
              <div>
                {Object.keys(DIFF_COLOR).map((level) => (
                  <label key={level} style={{ "--level": DIFF_COLOR[level] }}>
                    <input type="radio" name="level" checked={form.difficulty === level} onChange={() => setForm({ ...form, difficulty: level })} />
                    <span>{level}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="cform-minutes">Minutes<input {...field("timeLimit")} type="number" min="1" /></label>
          </div>

          <label>
            What to build
            <small>One step per line</small>
            <textarea {...field("requirements")} rows={5} placeholder={"Start, Pause and Reset buttons\nStop at 00:00"} />
          </label>

          <fieldset>
            <legend>Code checks</legend>
            <small>Each one looks for words in the candidate's code. Put | between alternatives.</small>
            {tests.map((t, i) => (
              <div key={i} className="cform-chip">
                <span>{t.label}<code>{t.pattern}</code></span>
                <span>{t.points} pts</span>
                <button type="button" aria-label={`Remove ${t.label}`} onClick={() => setTests(tests.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
            <div className="cform-new-check">
              <label>What it checks<input {...testField("label")} placeholder="Timer is cleared" /></label>
              <label>Code must contain<input {...testField("pattern")} aria-invalid={Boolean(badPattern)} placeholder="clearInterval|clearTimeout" spellCheck={false} /></label>
              {badPattern && <small className="cform-error" role="alert">{badPattern}</small>}
              <div className="cform-row">
                <label className="cform-minutes">Points<input {...testField("points")} type="number" min="1" /></label>
                <button type="button" className="cform-add-btn" onClick={addTest} disabled={!testReady}>Add check</button>
              </div>
            </div>
          </fieldset>

          <div className="cform-row">
            <label>Topics<input {...field("tag")} placeholder="Timer · State" /></label>
            <label>API address (optional)<input {...field("endpoint")} type="url" placeholder="https://…" /></label>
          </div>
        </div>

        <div className="challenge-detail-col">
          <BoardingPass challenge={preview} />
        </div>
      </div>

      <footer className="cform-footer">
        <span>{testStarted && !testReady ? "Finish or clear the check you started" : "Saved in this browser"}</span>
        <button type="submit" className="challenge-start-btn" disabled={!form.title.trim() || (testStarted && !testReady)}>Save challenge</button>
      </footer>
    </form>
  );
}
