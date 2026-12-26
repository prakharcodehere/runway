import { useState, useEffect, useRef } from "react";
import ConsolePanel, { useConsole } from "./ConsolePanel";
import TestsPanel from "./TestsPanel";
import { countResults } from "../utils/jest";
import { useResizable } from "../utils/useResizable";

const BASE = { latency: 184, bundle: 1.8 };
const TABS = ["Console", "Output", "Terminal", "Problems", "Tests"];

const RESIZE = {
  storageKey: "runway:panel-height",
  edge: "top",
  label: "Resize bottom panel",
  min: 100,
  max: () => window.innerHeight - 200, // same as max-height in styles.css
  collapseBelow: 60,
  getPanel: (handle) => handle.parentElement,
};

export default function IdeBottom({ logs, onClearLogs, activeChallenge, testResults, onRunTests, jest, hasTestFile, onAddTestFile }) {
  const [activeTab, setActiveTab] = useState("Console");
  const { size: height, collapsed, setCollapsed, dragging, handleProps } = useResizable(RESIZE);
  const [consoleLines, clearConsole] = useConsole();
  const consoleErrors = consoleLines.filter((l) => l.level === "error").length;
  const [latency, setLatency] = useState(BASE.latency);
  const contentRef = useRef(null);

  useEffect(() => {
    const t = setInterval(() => {
      setLatency(BASE.latency + Math.round((Math.random() - 0.5) * 20));
    }, 2000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!collapsed && activeTab === "Output") contentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [logs.length, collapsed, activeTab]);

  useEffect(() => {
    if (activeChallenge) { setActiveTab("Tests"); setCollapsed(false); }
  }, [activeChallenge?.id]);

  const passed = testResults ? Object.values(testResults).filter((s) => s === "pass").length : 0;
  const total = activeChallenge?.testCases?.length ?? 0;
  const jestFailed = countResults(jest).fail;

  return (
    <div
      className={`ide-bottom${collapsed ? " is-collapsed" : ""}${dragging ? " is-dragging" : ""}`}
      style={collapsed || !height ? undefined : { height }}
    >
      <div className="bottom-resize" {...handleProps} />
      <div className="bottom-tabs">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            className={`bottom-tab${activeTab === tab ? " is-active" : ""}`}
            onClick={() => { setActiveTab(tab); if (collapsed) setCollapsed(false); }}
          >
            {tab}
            {tab === "Console" && consoleLines.length > 0 && (
              <span className={`bottom-tab-count${consoleErrors ? " tab-count-error" : ""}`}>{consoleErrors || consoleLines.length}</span>
            )}
            {tab === "Output" && logs.length > 0 && (
              <span className="bottom-tab-count">{logs.length}</span>
            )}
            {tab === "Tests" && total > 0 && testResults && (
              <span className={`bottom-tab-count${jestFailed ? " tab-count-error" : passed === total ? " tab-count-pass" : ""}`}>
                {jestFailed ? `${jestFailed} failed` : `${passed}/${total}`}
              </span>
            )}
          </button>
        ))}

        <div className="bottom-spacer" />

        {!collapsed && activeTab === "Tests" && (
          <button type="button" className="bottom-action-btn test-run-btn" onClick={onRunTests} disabled={jest?.running}>
            ▶ Run Tests
          </button>
        )}

        {!collapsed && activeTab !== "Tests" && (
          <>
            {activeTab !== "Console" && <div className="bottom-metrics">
              <span className="metric-chip"><span className="metric-dot" />{latency}ms</span>
              <span className="metric-chip">{BASE.bundle.toFixed(1)} MB</span>
              <span className="metric-chip" style={{ color: "var(--cyan)" }}>stable</span>
            </div>}
            <button type="button" className="bottom-action-btn" onClick={activeTab === "Console" ? clearConsole : onClearLogs}>Clear</button>
          </>
        )}

        <button type="button" className="bottom-toggle" onClick={() => setCollapsed((c) => !c)} title={collapsed ? "Expand panel" : "Collapse panel"}>
          {collapsed ? "▲" : "▼"}
        </button>
      </div>

      <div className="bottom-content-wrap">
        {activeTab === "Console" && <ConsolePanel lines={consoleLines} />}

        {activeTab === "Output" && (
          <div className="bottom-content" ref={contentRef}>
            {logs.length === 0 ? (
              <span className="bottom-empty">No output yet — press Run to compile.</span>
            ) : (
              logs.map((entry) => (
                <div key={entry.id} className={`log-entry tone-${entry.tone}`}>
                  <span className="log-time">{entry.time}</span>
                  <span className="log-kind">{entry.tone}</span>
                  <span className="log-msg">{entry.message}</span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "Terminal" && (
          <div className="bottom-content bottom-terminal" ref={contentRef}>
            <div>
              <span className="term-user">runway</span>
              <span className="term-dir"> ~/project </span>
              <span className="term-branch">⎇ main</span>
            </div>
            <div className="term-line">$ npx expo start --web</div>
            <div className="term-line" style={{ color: "var(--cyan)" }}>
              › Metro waiting on exp://192.168.1.1:8081
            </div>
            <div className="term-line term-dim">› Scan the QR code with Expo Go (Android) or Camera (iOS)</div>
            <div className="term-line term-dim">› Web preview available at http://localhost:8081</div>
            <div className="term-cursor"><span>$</span><span className="cursor-blink" /></div>
          </div>
        )}

        {activeTab === "Problems" && (
          <div className="bottom-content" ref={contentRef}>
            <span className="bottom-empty">✓ No problems detected</span>
          </div>
        )}

        {activeTab === "Tests" && (
          <TestsPanel challenge={activeChallenge} testResults={testResults} jest={jest} hasTestFile={hasTestFile} onAddTestFile={onAddTestFile} />
        )}
      </div>
    </div>
  );
}
