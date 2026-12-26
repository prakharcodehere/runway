// Gate for challenges marked `locked`. The rule ships to the browser, so anyone
// can read it: this is a fun lock, not protection for paid or private content.

export const CODE_LENGTH = 6;
const UNLOCK_KEY = "runway:unlocked";

// Six letters or digits that include both a P and a D, e.g. P78D00
export function isUnlockCode(input) {
  const code = input.trim().toUpperCase();
  return code.length === CODE_LENGTH && /^[A-Z0-9]+$/.test(code) && code.includes("P") && code.includes("D");
}

export function loadUnlocked() {
  try { return localStorage.getItem(UNLOCK_KEY) === "true"; } catch { return false; }
}

export function saveUnlocked() {
  try { localStorage.setItem(UNLOCK_KEY, "true"); } catch { /* storage unavailable: lasts until reload */ }
}
