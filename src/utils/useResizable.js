import { useRef, useState } from "react";

const KEY_STEP = 24;

// For each edge you can drag: the axis, and the direction that makes the panel bigger
const EDGES = {
  top: { axis: "y", grow: -1, keys: { ArrowUp: 1, ArrowDown: -1 } },
  left: { axis: "x", grow: -1, keys: { ArrowLeft: 1, ArrowRight: -1 } },
  right: { axis: "x", grow: 1, keys: { ArrowRight: 1, ArrowLeft: -1 } },
};

function load(key) {
  try { return Number(localStorage.getItem(key)) || null; } catch { return null; }
}

/**
 * A panel resized by dragging one edge, or with the arrow keys. Double-click resets it.
 * `size` is null until the user changes it, so the default can stay in the stylesheet.
 *
 * storageKey    remembers the size
 * edge          "top", "left" or "right"
 * min, max      limits in px; max is a function, as it depends on the window
 * collapseBelow optional: dragging smaller than this collapses the panel
 * getPanel      finds the panel element from the handle element
 */
export function useResizable({ storageKey, edge, label, min, max, collapseBelow = 0, getPanel }) {
  const { axis, grow, keys } = EDGES[edge];
  const [size, setSize] = useState(() => load(storageKey));
  const [collapsed, setCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const start = useRef(null);

  const at = (e) => (axis === "x" ? e.clientX : e.clientY);
  const measure = (e) => getPanel(e.currentTarget)[axis === "x" ? "offsetWidth" : "offsetHeight"];
  const clamp = (n) => Math.round(Math.max(min, Math.min(max(), n)));

  function save(next) {
    setSize(next);
    try {
      if (next) localStorage.setItem(storageKey, String(next));
      else localStorage.removeItem(storageKey);
    } catch { /* storage unavailable: lasts until reload */ }
  }

  const handleProps = {
    role: "separator",
    "aria-orientation": axis === "x" ? "vertical" : "horizontal",
    "aria-label": label,
    title: "Drag to resize, double-click to reset",
    tabIndex: 0,
    onMouseDown(e) { e.preventDefault(); }, // no text selection
    onPointerDown(e) {
      if (e.button) return;
      e.currentTarget.setPointerCapture(e.pointerId); // keeps the drag alive over the preview
      start.current = { at: at(e), size: measure(e), next: size };
      setDragging(true);
    },
    onPointerMove(e) {
      if (!start.current) return;
      const wanted = start.current.size + (at(e) - start.current.at) * grow;
      const collapse = wanted < collapseBelow;
      setCollapsed(collapse);
      if (!collapse) setSize((start.current.next = clamp(wanted)));
    },
    onLostPointerCapture() {
      if (!start.current) return;
      save(start.current.next);
      start.current = null;
      setDragging(false);
    },
    onDoubleClick() { setCollapsed(false); save(null); },
    onKeyDown(e) {
      if (!keys[e.key]) return;
      e.preventDefault();
      setCollapsed(false);
      save(clamp(measure(e) + keys[e.key] * KEY_STEP));
    },
  };

  return { size, collapsed, setCollapsed, dragging, handleProps };
}
