import { useEffect, useState } from "react";
import BoardingPass, { DIFF_COLOR, LockIcon } from "./BoardingPass";
import CreateChallengeForm from "./CreateChallengeForm";
import { loadUnlocked, saveUnlocked } from "../utils/unlock";


const LEVELS = ["easy", "medium", "hard"];
const FILTERS = ["all", ...LEVELS];
const byDifficulty = (a, b) => LEVELS.indexOf(a.difficulty) - LEVELS.indexOf(b.difficulty);

export default function ChallengeModal({ challenges: unsorted, onStart, onClose, onAddChallenge, onRemoveChallenge }) {
  const challenges = [...unsorted].sort(byDifficulty); // open ones come first
  const [selectedId, setSelectedId] = useState(challenges[0]?.id);
  const selected = challenges.find((ch) => ch.id === selectedId) ?? challenges[0];
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState("all");
  const [unlocked, setUnlocked] = useState(loadUnlocked);
  const isLocked = (ch) => Boolean(ch.locked) && !unlocked;

  const numberOf = (ch) => String(challenges.indexOf(ch) + 1).padStart(2, "0");

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !creating) onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [creating, onClose]);

  function changeFilter(next) {
    setFilter(next);
    // Keep the details on the right in step with the list
    if (next !== "all" && selected?.difficulty !== next) setSelectedId(challenges.find((ch) => ch.difficulty === next)?.id);
  }

  if (creating) {
    return (
      <div className="modal-overlay">
        <div className="challenge-modal-card challenge-browser" role="dialog" aria-modal="true" aria-labelledby="challenges-title">
          <CreateChallengeForm
            onSave={(ch) => { onAddChallenge(ch); setCreating(false); setFilter("all"); setSelectedId(ch.id); }}
            onCancel={() => setCreating(false)}
            onClose={onClose}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="challenge-modal-card challenge-browser" role="dialog" aria-modal="true" aria-labelledby="challenges-title">
        <header className="challenge-header">
          <h2 id="challenges-title">Challenges</h2>
          <div className="challenge-filters">
            {FILTERS.map((name) => (
              <button
                key={name}
                type="button"
                className={name === filter ? "is-active" : ""}
                aria-pressed={name === filter}
                onClick={() => changeFilter(name)}
              >
                {name}
                <span>{name === "all" ? challenges.length : challenges.filter((ch) => ch.difficulty === name).length}</span>
              </button>
            ))}
          </div>
          <button type="button" className="challenge-new-btn" onClick={() => setCreating(true)}>New challenge</button>
          <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>✕</button>
        </header>

        <div className="challenge-modal-layout">
          <nav className="challenge-list-col" aria-label="Challenges">
            {LEVELS.filter((level) => filter === "all" || filter === level).map((level) => (
              <section key={level} style={{ "--level": DIFF_COLOR[level] }}>
                <h3>{level}</h3>
                {challenges.filter((ch) => ch.difficulty === level).map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    className={`challenge-list-item${selected?.id === ch.id ? " is-active" : ""}`}
                    aria-current={selected?.id === ch.id}
                    onClick={() => setSelectedId(ch.id)}
                  >
                    <span className="challenge-item-number">{numberOf(ch)}</span>
                    <span className="challenge-item-title">{ch.title}</span>
                    {isLocked(ch) ? <LockIcon /> : <span className="challenge-item-time">{ch.timeLimit} min</span>}
                  </button>
                ))}
              </section>
            ))}
          </nav>

          <div className="challenge-detail-col">
            {selected && (
              // key: each challenge starts at the top, with its own code entry
              <BoardingPass
                key={selected.id}
                challenge={selected}
                number={numberOf(selected)}
                locked={isLocked(selected)}
                onStart={onStart}
                onRemove={onRemoveChallenge}
                onUnlock={() => { saveUnlocked(); setUnlocked(true); }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
