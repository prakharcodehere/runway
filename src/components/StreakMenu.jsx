import { useEffect, useRef, useState } from "react";
import { streakStats } from "../utils/streak";

const days = (n) => `${n} day${n === 1 ? "" : "s"}`;

function Flame({ size }) {
  return (
    <svg width={size * 0.86} height={size} viewBox="0 0 12 14" aria-hidden="true">
      <path d="M6.4 0c.4 2.6-1 3.7-2.300 5.200C2.900 6.600 1.500 7.900 1.500 9.700 1.500 12.200 3.500 14 6 14s4.500-1.800 4.500-4.400c0-1.700-.8-3.100-1.700-4.200-.2 1-.7 1.700-1.400 2C7.900 4.700 8 1.900 6.400 0z" fill="currentColor" />
    </svg>
  );
}

export default function StreakMenu({ streak, onSetReminders, onOpenChallenges }) {
  const [open, setOpen] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const wrapRef = useRef(null);
  const { current, best, doneToday, week } = streakStats(streak.days);

  // Close on Escape, or when focus or a click lands outside
  useEffect(() => {
    if (!open) return;
    const onPointer = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function toggleReminders(e) {
    const wanted = e.target.checked;
    setBlocked(false);
    if (wanted) {
      const permission = "Notification" in window ? await Notification.requestPermission() : "denied";
      if (permission !== "granted") { setBlocked(true); return; }
    }
    onSetReminders(wanted);
  }

  const message = doneToday ? "Done for today. See you tomorrow."
    : current ? "Solve a challenge today to keep it going."
    : "Solve a challenge to start a streak.";

  return (
    <div className="streak" ref={wrapRef}>
      <button
        type="button"
        className={`topbar-btn streak-btn${doneToday ? " is-done" : ""}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Streak: ${days(current)}`}
      >
        <Flame size={14} />
        {current}
      </button>

      {open && (
        <div className="streak-menu">
          <div className={`streak-head${current ? " is-lit" : ""}`}>
            <Flame size={40} />
            <div>
              <div className="streak-count">{current ? `${days(current)} in a row` : "No streak yet"}</div>
              <div className="streak-message">{message}</div>
            </div>
          </div>

          <div className="streak-week">
            {week.map((d, i) => (
              <div
                key={d.key}
                className={`streak-day${d.done ? " is-done" : ""}${i === week.length - 1 ? " is-today" : ""}`}
                title={`${d.key}: ${d.done ? "done" : "not done"}`}
              >
                {d.label}
                <span>{d.done && "✓"}</span>
              </div>
            ))}
          </div>

          {best > current && <p className="streak-best">Your best is {days(best)}</p>}

          {!doneToday && (
            <button type="button" className="streak-cta" onClick={() => { setOpen(false); onOpenChallenges(); }}>
              Pick a challenge
            </button>
          )}

          <label className="streak-reminder">
            <span>
              Remind me at 7 pm
              <small>
                {blocked ? "Notifications are blocked. Allow them for this site in your browser settings." : "Works while Runway is open in a tab"}
              </small>
            </span>
            <input type="checkbox" role="switch" checked={streak.reminders} onChange={toggleReminders} />
          </label>
        </div>
      )}
    </div>
  );
}
