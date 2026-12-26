// Daily practice streak, kept in this browser's localStorage.
// A day counts once a challenge has all its core tests passing.

const STREAK_KEY = "runway:streak";
const REMINDER_HOUR = 19; // remind from 7 pm local time

const EMPTY = { days: [], reminders: false, remindedOn: null };

// "2026-01-31" in local time (toISOString would use UTC and shift the day)
export function dayKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Goes through the calendar, not 24-hour steps, so clock changes can't skip a day
export function addDays(date, amount) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}

export function loadStreak() {
  try {
    const saved = JSON.parse(localStorage.getItem(STREAK_KEY));
    return Array.isArray(saved?.days) ? { ...EMPTY, ...saved } : EMPTY;
  } catch {
    return EMPTY;
  }
}

// Merges changes into what is saved now, so two open tabs don't undo each other
export function updateStreak(change) {
  const saved = loadStreak();
  const next = { ...saved, ...change(saved) };
  try { localStorage.setItem(STREAK_KEY, JSON.stringify(next)); } catch { /* storage unavailable: lasts until reload */ }
  return next;
}

export function recordToday(now = new Date()) {
  const today = dayKey(now);
  return updateStreak(({ days }) => (days.includes(today) ? {} : { days: [...days, today].sort() }));
}

function runEndingOn(days, date) {
  let length = 0;
  while (days.has(dayKey(addDays(date, -length)))) length++;
  return length;
}

export function streakStats(dayList, now = new Date()) {
  const days = new Set(dayList);
  const doneToday = days.has(dayKey(now));
  // Until today is over, a run that reached yesterday is still alive
  const current = runEndingOn(days, doneToday ? now : addDays(now, -1));
  const best = dayList.reduce((max, key) => Math.max(max, runEndingOn(days, new Date(`${key}T00:00`))), 0);
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(now, i - 6);
    return { key: dayKey(date), label: date.toLocaleDateString([], { weekday: "narrow" }), done: days.has(dayKey(date)) };
  });
  return { current, best, doneToday, week };
}

export function shouldRemind({ days, reminders, remindedOn }, now = new Date()) {
  const today = dayKey(now);
  return reminders && now.getHours() >= REMINDER_HOUR && remindedOn !== today && !days.includes(today);
}

// Shows the evening reminder if one is due. Browsers only allow this while a Runway tab is open.
export function remindIfDue() {
  const saved = loadStreak();
  if (!shouldRemind(saved) || !("Notification" in window) || Notification.permission !== "granted") return null;
  const { current } = streakStats(saved.days);
  try {
    const notification = new Notification(current ? `Keep your ${current}-day streak` : "Start a streak today", {
      body: "Solve one challenge in Runway before midnight.",
      icon: "/favicon.svg",
      tag: "runway-streak", // several open tabs show one notification, not several
    });
    notification.onclick = () => { window.focus(); notification.close(); };
  } catch {
    return null; // Chrome on Android doesn't allow page notifications
  }
  return updateStreak(() => ({ remindedOn: dayKey() }));
}
