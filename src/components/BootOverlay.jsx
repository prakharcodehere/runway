const CAPABILITIES = ["Instant preview", "Expo handoff", "Session telemetry", "Share-ready links"];

// Loading screen: a takeoff roll that speeds up, then lifts away into the editor.
// All motion is CSS (see "Boot overlay" in styles.css), so loading work can't make it stutter.
export default function BootOverlay() {
  return (
    <section className="boot-overlay" role="status" aria-label="Loading Runway">
      <div className="boot-backdrop" />

      <div className="boot-runway-scene">
        <div className="boot-runway-plane">
          <div className="boot-runway-markings" />
        </div>
      </div>
      <div className="boot-horizon" />

      <div className="boot-panel">
        <div className="boot-badge">
          <span className="boot-badge-dot" />
          Cleared for takeoff
        </div>
        <h1 className="boot-title">Runway</h1>
        <p className="boot-copy">Write React Native in your browser. See it live.</p>
        <div className="boot-progress-track">
          <div className="boot-progress-bar" />
        </div>
        <div className="boot-capabilities">
          {CAPABILITIES.map((name) => <span key={name}>{name}</span>)}
        </div>
      </div>
    </section>
  );
}
