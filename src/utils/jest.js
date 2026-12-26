// Runs the workspace's Jest test files in a hidden sandboxed iframe.
import { generateSrcdoc } from "./livePreview";

const RUN_TIMEOUT = 90_000;
const FRAME_CLASS = "runway-test-frame";

let stopCurrent = null; // a new run replaces one still in progress

export function isFromTests(event) {
  const frame = document.querySelector(`.${FRAME_CLASS}`);
  return !!frame && event.source === frame.contentWindow;
}

// Resolves to { files, ms } or { error }, or null if a newer run replaced this one
export async function runJest(files, fileContents, packages) {
  stopCurrent?.();
  let replaced = false;
  stopCurrent = () => { replaced = true; };
  const html = await generateSrcdoc(files, fileContents, packages, { runTests: true });
  if (replaced) return null;

  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.className = FRAME_CLASS;
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;

    const finish = (result) => {
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      frame.remove();
      stopCurrent = null;
      resolve(result);
    };
    const onMessage = (e) => { if (e.data?.type === "runway-tests" && e.source === frame.contentWindow) finish(e.data); };
    const timer = setTimeout(() => finish({ error: "The tests took too long and were stopped." }), RUN_TIMEOUT);
    stopCurrent = () => finish(null);

    window.addEventListener("message", onMessage);
    frame.srcdoc = html;
    document.body.append(frame);
  });
}

export function countResults(result) {
  const counts = { pass: 0, fail: 0, todo: 0, skipped: 0 };
  for (const file of result?.files ?? []) {
    if (file.error) counts.fail++;
    for (const t of file.tests) counts[t.status]++;
  }
  return counts;
}

// Code for a new, empty test file such as "__tests__/cart.test.tsx"
export function newTestFile(name) {
  const subject = name.split("/").at(-1).replace(/(\.(test|spec))?\.[tj]sx?$/, "");
  if (/\.[tj]sx$/.test(name)) return starterTest(subject, [], `${"../".repeat(name.split("/").length - 1) || "./"}App`);
  return `describe(${JSON.stringify(subject)}, () => {\n  it("adds numbers", () => {\n    expect(1 + 2).toBe(3);\n  });\n});\n`; // .ts and .js can't hold JSX
}

// First test file for a workspace: one real test, and a to-do per requirement
export function starterTest(title, requirements = [], appPath = "./App") {
  const text = (s) => JSON.stringify(s);
  const todos = requirements.map((r) => `  it.todo(${text(r)});\n`).join("");
  return `import { fireEvent, render, screen } from "@testing-library/react-native";
import App from "${appPath}";

describe(${text(title)}, () => {
  it("renders without crashing", () => {
    render(<App />);
    expect(screen.root).toBeOnTheScreen();
  });

  // Turn each to-do into a test, for example:
  //
  // it("adds an item", () => {
  //   render(<App />);
  //   fireEvent.changeText(screen.getByPlaceholderText("New item"), "Milk");
  //   fireEvent.press(screen.getByText("Add"));
  //   expect(screen.getByText("Milk")).toBeOnTheScreen();
  // });
${todos ? `\n${todos}` : ""}});
`;
}
