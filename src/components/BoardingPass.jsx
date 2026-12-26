import { useState } from "react";
import { isCustom } from "../data/customChallenges";
import { CODE_LENGTH, isUnlockCode } from "../utils/unlock";

export const DIFF_COLOR = { easy: "#7cf7c9", medium: "#ffd083", hard: "#ff8f7a" };

export function LockIcon() {
  return (
    <svg className="challenge-lock" width="12" height="14" viewBox="0 0 12 14" fill="none" role="img" aria-label="Locked">
      <rect x="1" y="6" width="10" height="7" rx="1.5" fill="currentColor" />
      <path d="M3.500 6V4a2.500 2.500 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.400" />
    </svg>
  );
}

function Endpoint({ url }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="challenge-endpoint">
      <code>{url}</code>
      <button type="button" onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => {})}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

// Six-box code entry, shown after pressing Unlock
function UnlockCode({ onUnlock }) {
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);

  function change(e) {
    const next = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH);
    setCode(next);
    setWrong(false);
    if (next.length < CODE_LENGTH) return;
    if (isUnlockCode(next)) onUnlock();
    else { setWrong(true); setCode(""); }
  }

  return (
    <div className="unlock">
      <p id="unlock-hint">Enter your {CODE_LENGTH}-character code to open every locked challenge</p>
      {/* One real input lies over the boxes, so typing, paste and delete all just work */}
      <div className={`unlock-code${wrong ? " is-wrong" : ""}`}>
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <span key={i} className={i === code.length ? "is-next" : ""}>{code[i]}</span>
        ))}
        <input aria-label="Unlock code" aria-describedby="unlock-hint" autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} value={code} onChange={change} />
      </div>
      <p className="unlock-error" role="alert">{wrong && "That code doesn't work. Try again."}</p>
    </div>
  );
}

// Same shape, different letters: the real text can't be read by inspecting the blur
const scramble = (text) => text.replace(/[a-z]/gi, (c, i) => "etaoinshrdlu"[(c.charCodeAt(0) * 7 + i * 5) % 12]);

function Requirements({ items }) {
  return (
    <ol className="challenge-req-list">
      {items.map((r, i) => (
        <li key={i} style={{ "--i": i }}>{r}</li>
      ))}
    </ol>
  );
}

// The selected challenge, drawn as a boarding pass. While locked it shows only a
// one-sentence summary, not the requirements or endpoint. Without onStart it is
// only a preview, as in the "New challenge" form.
export default function BoardingPass({ challenge, number, locked = false, onStart, onRemove, onUnlock }) {
  const [entering, setEntering] = useState(false);
  const [summary] = challenge.description.split(/(?<=\.)\s(?=[A-Z])/); // first sentence

  return (
    <article className={`pass${locked ? " is-locked" : ""}`} style={{ "--level": DIFF_COLOR[challenge.difficulty] }}>
      <header className="pass-band">
        <span>{number ? `Challenge ${number}` : "Preview"}</span>
        <span>{challenge.tag}</span>
      </header>

      <div className="pass-body">
        <h3 className="challenge-detail-title">{challenge.title}</h3>
        <p className="challenge-detail-desc">{locked ? summary : challenge.description}</p>

        {locked ? (
          <div className="pass-locked">
            <div className="pass-blur" aria-hidden="true"><Requirements items={challenge.requirements.map(scramble)} /></div>
            <div className="pass-overlay">
              {entering ? <UnlockCode onUnlock={onUnlock} /> : (
                <>
                  <p>Unlock to see what to build</p>
                  <button type="button" className="challenge-start-btn" onClick={() => setEntering(true)}><LockIcon />Unlock</button>
                </>
              )}
            </div>
          </div>
        ) : (
          <>
            {challenge.endpoint && <Endpoint url={challenge.endpoint} />}
            <Requirements items={challenge.requirements} />
          </>
        )}
      </div>

      <footer className="pass-stub">
        <dl>
          <div><dt>Level</dt><dd className="pass-level">{challenge.difficulty}</dd></div>
          <div><dt>Time</dt><dd>{challenge.timeLimit} min</dd></div>
          <div><dt>Tests</dt><dd>{challenge.testCases.length}</dd></div>
        </dl>
        {onStart && isCustom(challenge) && (
          <button
            type="button"
            className="pass-delete"
            onClick={() => { if (window.confirm(`Delete "${challenge.title}"? This can't be undone.`)) onRemove(challenge.id); }}
          >
            Delete
          </button>
        )}
        {onStart && !locked && <button type="button" className="challenge-start-btn" onClick={() => onStart(challenge)}>Start challenge</button>}
      </footer>
    </article>
  );
}
