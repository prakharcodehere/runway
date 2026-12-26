import { memo, useState, useMemo, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { PREVIEW_PRESETS } from "../data";

function roundedRectPath(x, y, w, h, r) {
  return `M${x + r},${y} H${x + w - r} A${r},${r} 0 0 1 ${x + w},${y + r} V${y + h - r} A${r},${r} 0 0 1 ${x + w - r},${y + h} H${x + r} A${r},${r} 0 0 1 ${x},${y + h - r} V${y + r} A${r},${r} 0 0 1 ${x + r},${y} Z`;
}

const SHELL_INSET = 2;
const RIM = 3; // metal edge
const SHELL_RING = 10; // metal edge + black bezel
const SCREEN_INSET = SHELL_INSET + SHELL_RING;
const PHONE_HEIGHT = 740;

function buildQrCells() {
  const size = 21;
  const cells = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder = (r < 7 && c < 7) || (r < 7 && c > 13) || (r > 13 && c < 7);
      cells.push(inFinder || (r * 7 + c * 11) % 5 === 0 || (r + c) % 9 === 0);
    }
  }
  return cells;
}

function IdePreviewPane({ fileData: file, srcdoc, onRun }) {
  const [activeTab, setActiveTab] = useState("preview");
  const [preset, setPreset] = useState("pro");
  const [closed, setClosed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState({ w: Infinity, h: Infinity });
  const qrCells = useMemo(buildQrCells, []);

  const device = PREVIEW_PRESETS.find((p) => p.id === preset);
  const isClosed = closed && Boolean(device.cover);
  const { w, h } = isClosed ? device.cover : device;
  const { r } = device;
  const fold = isClosed ? undefined : device.fold;
  const isIphone = preset === "mini" || preset === "pro";
  // Fitted against at least a full phone's height so Mini still looks smaller than Pro
  const scale = Math.min(1, stage.w / w, stage.h / Math.max(h, PHONE_HEIGHT));
  const outerPath = roundedRectPath(SHELL_INSET, SHELL_INSET, w - SHELL_INSET * 2, h - SHELL_INSET * 2, r);
  // Rings = outer rounded rect minus an inner cutout, combined via evenodd
  const ring = (inset) =>
    `${outerPath} ${roundedRectPath(inset, inset, w - inset * 2, h - inset * 2, r - inset + SHELL_INSET)}`;

  // Replay the opening animation on device change. A React key would do it too,
  // but would remount the iframe and reset the running app.
  const frameRef = useRef(null);
  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    delete el.dataset.opening;
    void el.offsetWidth; // flush styles so the animation restarts
    el.dataset.opening = "";
  }, [preset, isClosed]);

  // Callback ref, because the stage unmounts while the Expo tab is open
  const stageRef = useCallback((el) => {
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setStage({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The iframe is keyed by srcdoc, so each build loads in a fresh one
  useEffect(() => { if (srcdoc) setLoading(true); }, [srcdoc]);

  const handleRefresh = useCallback(() => {
    onRun(); // triggers regeneration in App.jsx
  }, [onRun]);

  return (
    <aside className="ide-preview">
      <div className="preview-tabs">
        <button
          type="button"
          className={`preview-tab${activeTab === "preview" ? " is-active" : ""}`}
          onClick={() => setActiveTab("preview")}
        >
          Preview
        </button>
        <button
          type="button"
          className={`preview-tab${activeTab === "expo" ? " is-active" : ""}`}
          onClick={() => setActiveTab("expo")}
        >
          Expo
        </button>
      </div>

      <div className="preview-body">
        {activeTab === "preview" && (
          <>
            {/* Preset + refresh controls */}
            <div className="preview-controls">
              <div className="preview-presets">
                {PREVIEW_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`preset-btn${p.id === preset ? " is-active" : ""}`}
                    onClick={() => setPreset(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
                {device.cover && (
                  <button
                    type="button"
                    className="preset-btn preset-fold-btn"
                    onClick={() => setClosed(!closed)}
                    title={closed ? "Open to the main screen" : "Close and run the app on the cover screen"}
                  >
                    {closed ? "Unfold" : "Close"}
                  </button>
                )}
              </div>
              <button
                type="button"
                className="refresh-btn"
                onClick={handleRefresh}
                title="Refresh preview"
              >
                ↺
              </button>
            </div>

            {/* Realistic phone frame — SVG titanium shell + HTML screen overlay */}
            <div className="device-stage" ref={stageRef}>
            <div
              ref={frameRef}
              className={`device-frame device-${preset}${fold ? ` fold-${fold}` : ""}`}
              style={{ width: w, height: h, "--scale": scale, "--r": `${r}px`, transform: `translate(-50%, -50%) scale(${scale})` }}
            >
              <svg
                className="device-shell-svg"
                viewBox={`0 0 ${w} ${h}`}
                aria-hidden="true"
              >
                <defs>
                  {/* Brushed metal, lit from above */}
                  <linearGradient id="shellBody" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#b4b6bc" />
                    <stop offset="12%" stopColor="#74767c" />
                    <stop offset="55%" stopColor="#55575d" />
                    <stop offset="100%" stopColor="#8a8c92" />
                  </linearGradient>
                  <linearGradient id="btnFill" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#0a0a0b" />
                    <stop offset="50%" stopColor="#4a4c51" />
                    <stop offset="100%" stopColor="#0a0a0b" />
                  </linearGradient>
                </defs>

                {/* Black bezel with a thin metal rim, concentric with the HTML screen */}
                <path d={ring(SCREEN_INSET)} fillRule="evenodd" fill="#050506" />
                <path d={ring(SHELL_INSET + RIM)} fillRule="evenodd" fill="url(#shellBody)" />

                {fold === "x" &&
                  // Hinge seams where the two halves meet
                  [SHELL_INSET, h - SHELL_INSET - RIM].map((y) => (
                    <g key={y}>
                      <rect x={w / 2 - 9} y={y} width="18" height={RIM} fill="#0b0b0c" />
                      <rect x={w / 2 - 7} y={y} width="6" height={RIM} fill="#5b5d63" />
                      <rect x={w / 2 + 1} y={y} width="6" height={RIM} fill="#5b5d63" />
                    </g>
                  ))}
                {fold === "y" &&
                  [SHELL_INSET, w - SHELL_INSET - RIM].map((x) => (
                    <g key={x}>
                      <rect x={x} y={h / 2 - 9} width={RIM} height="18" fill="#0b0b0c" />
                      <rect x={x} y={h / 2 - 7} width={RIM} height="6" fill="#5b5d63" />
                      <rect x={x} y={h / 2 + 1} width={RIM} height="6" fill="#5b5d63" />
                    </g>
                  ))}
                {!fold && (
                  <>
                    {/* Antenna cutlines, confined to the metal rim */}
                    <rect x={SHELL_INSET} y={h * 0.58} width={RIM} height="1" fill="rgba(0,0,0,0.5)" />
                    <rect x={w - SHELL_INSET - RIM} y={h * 0.58} width={RIM} height="1" fill="rgba(0,0,0,0.5)" />
                  </>
                )}

                {/* Buttons: iPhones have volume on the left, the rest on the right */}
                {isIphone ? (
                  <>
                    <rect x="-3" y="128" width="4" height="48" rx="1.5" fill="url(#btnFill)" />
                    <rect x="-3" y="192" width="4" height="48" rx="1.5" fill="url(#btnFill)" />
                  </>
                ) : (
                  <rect x={w - 1} y="232" width="4" height="56" rx="1.5" fill="url(#btnFill)" />
                )}
                <rect x={w - 1} y="150" width="4" height="68" rx="1.5" fill="url(#btnFill)" />
              </svg>

              {/* Screen overlay — status bar / island share the screen's own
                  background instead of a separate bezel-colored strip */}
              <div className="device-screen" style={{ inset: SCREEN_INSET, borderRadius: r - SHELL_RING }}>
                <div className="device-status-scrim" />
                <div className="device-status-bar">
                  <span className="device-time">9:41</span>
                  <div className="device-status-icons">
                    {/* Signal bars — 4 solid ascending bars, bottom-aligned */}
                    <svg width="15" height="11" viewBox="0 0 16 12" fill="none">
                      <rect x="0" y="5" width="3" height="7" rx="0.6" fill="currentColor"/>
                      <rect x="4.5" y="3" width="3" height="9" rx="0.6" fill="currentColor"/>
                      <rect x="9" y="1" width="3" height="11" rx="0.6" fill="currentColor"/>
                      <rect x="13.5" y="0" width="2.5" height="12" rx="0.6" fill="currentColor"/>
                    </svg>
                    {/* WiFi — 2 fan arcs + dot, all fully inside the viewBox
                        (the old dot overflowed its box and got clipped) */}
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1.42 9a16 16 0 0 1 21.16 0" />
                      <path d="M5 12.55a11 11 0 0 1 14.08 0" />
                      <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
                      <circle cx="12" cy="20" r="1" fill="currentColor" stroke="none" />
                    </svg>
                    {/* Battery */}
                    <div className="device-battery">
                      <div className="device-battery-fill" />
                      <div className="device-battery-tip" />
                    </div>
                  </div>
                </div>

                <div className="device-punch-hole">
                  <div className="device-camera-dot" />
                </div>

                {loading && (
                  <div className="screen-loader">
                    <div className="screen-loader-dot" />
                    <div className="screen-loader-dot" />
                    <div className="screen-loader-dot" />
                  </div>
                )}
                {srcdoc && (
                  <iframe
                    key={srcdoc}
                    srcDoc={srcdoc}
                    title="Live Preview"
                    sandbox="allow-scripts"
                    onLoad={() => setLoading(false)}
                    style={{ opacity: loading ? 0 : 1, transition: "opacity 300ms" }}
                  />
                )}

                {fold && <div className="device-crease" />}
                <div className="device-home-bar" />
              </div>

              {/* Half that swings open; only visible during the CSS animation */}
              {fold && (
                <div className="fold-flap" aria-hidden="true">
                  <div className="fold-flap-inner" />
                  <div className="fold-flap-cover">9:41</div>
                </div>
              )}
            </div>
            </div>
          </>
        )}

        {activeTab === "expo" && (
          <div className="expo-panel">
            <div className="expo-status">
              <span className="expo-live-dot" />
              <span className="expo-status-text">Expo Go · Online</span>
            </div>

            {/* Emulator note */}
            <div className="expo-emulator-note">
              <div className="expo-emulator-icon">📱</div>
              <p>
                To run in an Android/iOS emulator, install Expo CLI locally and
                run <code>npx expo start</code>. Runway will add cloud emulator
                support in a future update.
              </p>
            </div>

            {/* QR for Expo Go on a real phone */}
            <div className="expo-qr-section">
              <div className="expo-qr-label">Scan with Expo Go</div>
              <div className="qr-box">
                <div className="qr-grid">
                  {qrCells.map((dark, i) => (
                    <span key={i} className={dark ? "dark" : ""} />
                  ))}
                </div>
              </div>
              <p className="expo-qr-hint">
                Opens the live session on your real device. Reloads automatically when you save.
              </p>
            </div>

            <div className="expo-meta-list">
              {[
                ["Session", "flux-rn-2048"],
                ["Deep link", "runway://flux-rn-2048"],
                ["Reload", "~420 ms"],
                ["Devices", "2 attached"],
              ].map(([label, value]) => (
                <div key={label} className="expo-meta-row">
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>

            <button type="button" className="expo-push-btn" onClick={onRun}>
              Push Update to Device
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

// Skips re-rendering when only the logs change
export default memo(IdePreviewPane);
