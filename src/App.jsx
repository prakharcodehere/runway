import { useState, useEffect, useCallback, useRef, useMemo, lazy, Suspense } from "react";
import BootOverlay from "./components/BootOverlay";
import IdeShell from "./components/IdeShell";
import { FILES, BLANK_FILES, LOG_TEMPLATES } from "./data";
import { CHALLENGES, stripComments } from "./data/challenges";
import { generateSrcdoc, detectPackages, isFromPreview, isTestFile, loadCompiler } from "./utils/livePreview";
import { countResults, newTestFile, runJest, starterTest } from "./utils/jest";
import { addCustomChallenge, loadCustomChallenges, removeCustomChallenge } from "./data/customChallenges";
import { loadStreak, recordToday, remindIfDue, updateStreak } from "./utils/streak";

// Loaded only when opened
const ShareModal = lazy(() => import("./components/ShareModal"));
const ChallengeModal = lazy(() => import("./components/ChallengeModal"));

const BOOT_MS = 1600; // shortest time the loading screen shows; matches boot-fill in styles.css

const STORAGE_KEY = "runway:workspace";

function loadPersisted() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.fileContents) return null;
    return parsed;
  } catch {
    return null;
  }
}

const contentsOf = (files) => Object.fromEntries(files.map((f) => [f.name, f.code]));

const persisted = loadPersisted();
const allChallenges = [...CHALLENGES, ...loadCustomChallenges()];

const testFile = (code) => ({ name: "App.test.tsx", label: "tests", accent: "cobalt", previewTitle: "Tests", previewCopy: "", code });

export default function App() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [activeFile, setActiveFile] = useState(persisted?.activeFile ?? FILES[0].name);
  const [files, setFiles] = useState(persisted?.files ?? FILES);
  const [fileContents, setFileContents] = useState(
    () => persisted?.fileContents ?? contentsOf(FILES)
  );
  const [logs, setLogs] = useState([]);
  const [srcdoc, setSrcdoc] = useState("");
  const [showShare, setShowShare] = useState(false);
  const [extraPackages, setExtraPackages] = useState(persisted?.extraPackages ?? []);
  const [projectName, setProjectName] = useState(persisted?.projectName ?? "runway-project");
  const [showChallenges, setShowChallenges] = useState(false);
  const [challenges, setChallenges] = useState(allChallenges);
  const [activeChallenge, setActiveChallenge] = useState(
    () => allChallenges.find((c) => c.id === persisted?.activeChallengeId) ?? null
  );
  const [testResults, setTestResults] = useState(persisted?.testResults ?? null);
  const [jest, setJest] = useState(null); // { running } | { files, ms } | { error }
  const [streak, setStreak] = useState(loadStreak);
  const [editorKey, setEditorKey] = useState(0);
  const rootRef = useRef(null);
  const rafRef = useRef(null);
  const buildRef = useRef(0);
  // Untouched starting files. Anything else counts as work to confirm before clearing.
  const pristineRef = useRef(JSON.stringify(contentsOf(FILES)));

  const addLog = useCallback((message, tone = "system") => {
    setLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random()}`,
        message,
        tone,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
      ...prev.slice(0, 24),
    ]);
  }, []);

  // Cursor spotlight via rAF
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onMove = (e) => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        el.style.setProperty("--cx", `${e.clientX}px`);
        el.style.setProperty("--cy", `${e.clientY}px`);
      });
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Leave the loading screen once the compiler is ready (or failed to load)
  useEffect(() => {
    const minimum = new Promise((resolve) => setTimeout(resolve, BOOT_MS));
    let cancelled = false;
    Promise.all([minimum, loadCompiler().catch(() => {})]).then(() => {
      if (cancelled) return;
      setIsLoaded(true);
      addLog("workspace: ready", "system");
    });
    return () => { cancelled = true; };
  }, [addLog]);

  // Streak reminder: check now and every minute while the page is open
  useEffect(() => {
    const check = () => {
      const updated = remindIfDue();
      if (updated) setStreak(updated);
    };
    check();
    const timer = setInterval(check, 60_000);
    return () => clearInterval(timer);
  }, []);

  const handleSetReminders = useCallback((reminders) => setStreak(updateStreak(() => ({ reminders }))), []);

  // Random telemetry
  useEffect(() => {
    if (!isLoaded) return;
    const timer = setInterval(() => {
      addLog(LOG_TEMPLATES[Math.floor(Math.random() * LOG_TEMPLATES.length)], "trace");
    }, 5000);
    return () => clearInterval(timer);
  }, [isLoaded, addLog]);

  // Listen for package load/error messages from the preview iframe
  useEffect(() => {
    const handler = (e) => {
      // Only the preview iframe may use the storage relay, not other windows
      if (!isFromPreview(e)) return;
      if (e.data?.type === "runway-pkg") {
        if (e.data.status === "loaded") addLog(`packages: loaded ${e.data.name}`, "system");
        if (e.data.status === "error") addLog(`packages: failed to load ${e.data.name} — ${e.data.error}`, "trace");
      }
      if (e.data?.type === "runway-runtime-error") {
        addLog(`preview: runtime error — ${e.data.message}`, "trace");
      }
      if (e.data?.type === "runway-storage-req") {
        // The preview iframe is sandboxed without allow-same-origin, so its own
        // localStorage throws — relay AsyncStorage calls to this window's real
        // storage instead, namespaced so it can't collide with app state.
        const { id, op, args } = e.data;
        const prefix = "runway:asyncstorage:";
        let value = null;
        try {
          if (op === "getItem") value = localStorage.getItem(prefix + args[0]);
          else if (op === "setItem") localStorage.setItem(prefix + args[0], args[1]);
          else if (op === "removeItem") localStorage.removeItem(prefix + args[0]);
          else if (op === "clear") {
            Object.keys(localStorage).filter((k) => k.startsWith(prefix)).forEach((k) => localStorage.removeItem(k));
          } else if (op === "getAllKeys") {
            value = Object.keys(localStorage).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));
          } else if (op === "multiGet") {
            value = args[0].map((k) => [k, localStorage.getItem(prefix + k)]);
          } else if (op === "multiSet") {
            args[0].forEach(([k, v]) => localStorage.setItem(prefix + k, v));
          } else if (op === "multiRemove") {
            args[0].forEach((k) => localStorage.removeItem(prefix + k));
          }
        } catch {
          value = null;
        }
        e.source?.postMessage({ type: "runway-storage-res", id, value }, "*");
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [addLog]);

  // Autosave workspace to localStorage 400ms after any change
  useEffect(() => {
    if (!isLoaded) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          files,
          fileContents,
          activeFile,
          projectName,
          extraPackages,
          activeChallengeId: activeChallenge?.id ?? null,
          testResults,
        }));
      } catch {
        // storage full or unavailable — nothing we can do, skip this save
      }
    }, 400);
    return () => clearTimeout(t);
  }, [files, fileContents, activeFile, projectName, extraPackages, activeChallenge, testResults, isLoaded]);

  // Warn before closing/refreshing so in-progress work isn't lost by accident
  useEffect(() => {
    if (!isLoaded) return;
    const handler = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isLoaded]);

  const buildPreview = useCallback(async () => {
    const build = ++buildRef.current;
    const started = performance.now();
    try {
      const html = await generateSrcdoc(files, fileContents, extraPackages);
      if (build !== buildRef.current) return null; // a newer edit is already building
      // The build number makes every document unique, so refreshing unchanged code reloads it
      setSrcdoc(`${html}<!-- build ${build} -->`);
      return Math.round(performance.now() - started);
    } catch (e) {
      addLog(`preview: could not build — ${e.message}`, "trace");
      return null;
    }
  }, [files, fileContents, extraPackages, addLog]);

  // Live preview: rebuild shortly after any change
  useEffect(() => {
    const t = setTimeout(buildPreview, 300);
    return () => clearTimeout(t);
  }, [buildPreview]);

  const handleFileChange = useCallback((name, value) => {
    setFileContents((prev) => ({ ...prev, [name]: value }));
  }, []);

  const handleFileSelect = useCallback((name) => setActiveFile(name), []);

  const handleNewFile = useCallback((name) => {
    if (!name.trim()) return;
    const isPlaceholder = name.endsWith("/.gitkeep");
    const ext = name.split(".").at(-1);
    const accent =
      ext === "tsx" || ext === "jsx" ? "aurora"
      : ext === "ts"  || ext === "js"  ? "cobalt"
      : "mint";
    const isTsx = ext === "tsx" || ext === "jsx";
    const isTs  = ext === "ts" || ext === "tsx";
    const compName = name.split("/").at(-1).replace(/\.(tsx?|jsx?)$/, "");
    const code = isPlaceholder ? ""
      : isTestFile(name) ? newTestFile(name)
      : isTsx ? `import { View, Text } from "react-native";\n\nexport function ${compName}() {\n  return (\n    <View>\n      <Text>${compName}</Text>\n    </View>\n  );\n}\n`
      : isTs  ? `export function ${compName}() {\n  // TODO\n}\n`
      : `// ${name}\n`;
    const newFile = { name, label: isPlaceholder ? "folder" : "new", accent, code, previewTitle: name, previewCopy: "" };
    setFiles((prev) => [...prev, newFile]);
    setFileContents((prev) => ({ ...prev, [name]: code }));
    if (!isPlaceholder) setActiveFile(name);
    addLog(`editor: created ${name.replace("/.gitkeep", "/")}`, "editor");
  }, [addLog]);

  const handleAddPackage = useCallback((name) => {
    const pkg = name.trim().toLowerCase();
    if (!pkg) return;
    setExtraPackages((prev) => prev.includes(pkg) ? prev : [...prev, pkg]);
    addLog(`packages: added ${pkg}`, "system");
  }, [addLog]);

  // Replaces everything in the editor with the given files
  const replaceWorkspace = useCallback((newFiles, { name, challenge = null }) => {
    const contents = contentsOf(newFiles);
    setFiles(newFiles);
    setFileContents(contents);
    pristineRef.current = JSON.stringify(contents);
    setActiveFile(newFiles[0].name);
    setExtraPackages([]);
    setProjectName(name);
    setActiveChallenge(challenge);
    setTestResults(null);
    setJest(null);
    setEditorKey((k) => k + 1); // remount the editor so it drops the old files
  }, []);

  const confirmDiscard = useCallback((action) => {
    if (JSON.stringify(fileContents) === pristineRef.current) return true;
    return window.confirm(`${action} will clear your current files and packages. This can't be undone. Continue?`);
  }, [fileContents]);

  const handleStartChallenge = useCallback((challenge) => {
    if (!confirmDiscard(`Starting "${challenge.title}"`)) return;
    replaceWorkspace([...BLANK_FILES, testFile(starterTest(challenge.title, challenge.requirements))], { name: challenge.title.toLowerCase().replace(/\s+/g, "-"), challenge });
    setShowChallenges(false);
    addLog(`challenge: started "${challenge.title}" — workspace cleared`, "system");
  }, [confirmDiscard, replaceWorkspace, addLog]);

  const handleBlank = useCallback(() => {
    if (!confirmDiscard("Starting from an empty slate")) return;
    replaceWorkspace(BLANK_FILES, { name: "my-app" });
    addLog("workspace: empty slate", "system");
  }, [confirmDiscard, replaceWorkspace, addLog]);

  // The challenge's code checks: patterns looked for in the candidate's code
  const runCodeChecks = useCallback(() => {
    const code = files.filter((f) => !isTestFile(f.name)).map((f) => fileContents[f.name] ?? "").join("\n");
    const allCode = stripComments(code);
    const { testCases } = activeChallenge;
    const results = {};
    for (const tc of testCases) {
      let pass = false;
      try { pass = tc.check(allCode); } catch { /* a broken check counts as failed */ }
      results[tc.id] = pass ? "pass" : "fail";
    }
    setTestResults(results);

    const passed = testCases.filter((t) => results[t.id] === "pass");
    const points = (list) => list.reduce((sum, t) => sum + t.points, 0);
    addLog(`checks: ${passed.length}/${testCases.length} passed — ${points(passed)}/${points(testCases)} pts`, passed.length === testCases.length ? "preview" : "trace");

    // Best practices are a bonus; the core checks decide whether it's solved
    const core = testCases.filter((t) => t.group !== "practice");
    if (core.length > 0 && core.every((t) => results[t.id] === "pass")) {
      setStreak(recordToday());
      addLog("streak: challenge solved, today counts", "preview");
    }
  }, [activeChallenge, files, fileContents, addLog]);

  const handleRunTests = useCallback(async () => {
    if (activeChallenge) runCodeChecks();
    if (!files.some((f) => isTestFile(f.name))) return;
    setJest({ running: true });
    let result;
    try {
      result = await runJest(files, fileContents, extraPackages);
    } catch (e) {
      result = { error: `Couldn't run the tests: ${e.message}` };
    }
    if (!result) return; // replaced by a newer run
    setJest(result);
    const { pass, fail } = countResults(result);
    addLog(result.error ?? `jest: ${pass} passed, ${fail} failed`, result.error || fail ? "trace" : "preview");
  }, [activeChallenge, runCodeChecks, files, fileContents, extraPackages, addLog]);

  const handleAddTestFile = useCallback(() => {
    const file = testFile(starterTest(activeChallenge?.title ?? "App", activeChallenge?.requirements));
    setFiles((prev) => [...prev, file]);
    setFileContents((prev) => ({ ...prev, [file.name]: file.code }));
    setActiveFile(file.name);
  }, [activeChallenge]);

  const handleAddChallenge = useCallback((challenge) => {
    const added = addCustomChallenge(challenge); // outside the updater, which React may run twice
    setChallenges((prev) => [...prev, added]);
  }, []);

  const handleRemoveChallenge = useCallback((id) => {
    removeCustomChallenge(id);
    setChallenges((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const handleRenameFile = useCallback((oldName, newName) => {
    if (!newName.trim() || oldName === newName) return;
    setFiles((prev) => prev.map((f) => f.name === oldName ? { ...f, name: newName } : f));
    setFileContents((prev) => {
      const next = { ...prev };
      next[newName] = next[oldName];
      delete next[oldName];
      return next;
    });
    setActiveFile((prev) => prev === oldName ? newName : prev);
    addLog(`editor: renamed ${oldName} → ${newName}`, "editor");
  }, [addLog]);

  const handleRemovePackage = useCallback((name) => {
    setExtraPackages((prev) => prev.filter((p) => p !== name));
    addLog(`packages: removed ${name}`, "trace");
  }, [addLog]);

  // Run button, refresh button and Cmd+S: rebuild now, without waiting
  const handleRun = useCallback(async () => {
    addLog("metro: compiling workspace bundle…", "system");
    const ms = await buildPreview();
    if (ms !== null) addLog(`metro: compiled in ${ms} ms — preview refreshed`, "preview");
  }, [buildPreview, addLog]);

  const handleReset = useCallback(() => {
    const ok = window.confirm("Reset the whole workspace? This clears all files, packages, and challenge progress — it can't be undone.");
    if (!ok) return;

    try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage unavailable, nothing to clear */ }

    replaceWorkspace(FILES, { name: "runway-project" });
    addLog("workspace: reset to defaults", "system");
  }, [replaceWorkspace, addLog]);

  const handleAction = useCallback((action) => {
    if (action === "share") { setShowShare(true); return; }
    const msgs = {
      expo: "device: Expo handoff sent to attached phones",
    };
    addLog(msgs[action] ?? action, action);
  }, [addLog]);

  const handleClearLogs = useCallback(() => setLogs([]), []);

  const activeFileData = useMemo(
    () => files.find((f) => f.name === activeFile) ?? files[0],
    [files, activeFile]
  );

  const detectedPackages = useMemo(
    () => detectPackages(fileContents),
    [fileContents]
  );

  return (
    <div ref={rootRef} className={`root-shell${isLoaded ? " is-loaded" : ""}`}>
      <div className="cursor-spotlight" />
      <BootOverlay />
      <Suspense fallback={null}>
      {showChallenges && (
        <ChallengeModal
          challenges={challenges}
          onStart={handleStartChallenge}
          onClose={() => setShowChallenges(false)}
          onAddChallenge={handleAddChallenge}
          onRemoveChallenge={handleRemoveChallenge}
        />
      )}
      {showShare && (
        <ShareModal
          files={files}
          fileContents={fileContents}
          onClose={() => setShowShare(false)}
          projectName={projectName}
          onRenameProject={setProjectName}
        />
      )}
      </Suspense>
      <IdeShell
        files={files}
        activeFile={activeFile}
        activeFileData={activeFileData}
        fileContents={fileContents}
        srcdoc={srcdoc}
        logs={logs}
        detectedPackages={detectedPackages}
        extraPackages={extraPackages}
        onFileSelect={handleFileSelect}
        onFileChange={handleFileChange}
        onNewFile={handleNewFile}
        onRun={handleRun}
        onReset={handleReset}
        onBlank={handleBlank}
        onAction={handleAction}
        onClearLogs={handleClearLogs}
        onSave={handleRun}
        onAddPackage={handleAddPackage}
        onRemovePackage={handleRemovePackage}
        projectName={projectName}
        onRenameProject={setProjectName}
        onRenameFile={handleRenameFile}
        activeChallenge={activeChallenge}
        testResults={testResults}
        onOpenChallenges={() => setShowChallenges(true)}
        onRunTests={handleRunTests}
        jest={jest}
        onAddTestFile={handleAddTestFile}
        editorKey={editorKey}
        streak={streak}
        onSetReminders={handleSetReminders}
      />
    </div>
  );
}
