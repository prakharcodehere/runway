// Challenges made with the "New challenge" form, kept in this browser.
// Functions can't be saved, so each test keeps its pattern and gets its check back on load.

const CUSTOM_KEY = "runway:custom-challenges";

export const isCustom = (challenge) => challenge.id.startsWith("custom-");

const withChecks = (challenge) => ({
  ...challenge,
  testCases: challenge.testCases.map((t) => ({ ...t, check: (code) => new RegExp(t.pattern, "i").test(code) })),
});

export function loadCustomChallenges() {
  try {
    return (JSON.parse(localStorage.getItem(CUSTOM_KEY)) ?? []).map(withChecks);
  } catch {
    return [];
  }
}

function save(list) {
  try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(list)); } catch { /* storage unavailable: lasts until reload */ }
}

// Both read what is saved now, so two open tabs don't undo each other
export function addCustomChallenge(challenge) {
  save([...loadCustomChallenges(), challenge]);
  return withChecks(challenge);
}

export function removeCustomChallenge(id) {
  save(loadCustomChallenges().filter((ch) => ch.id !== id));
}
