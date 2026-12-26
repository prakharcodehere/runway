import { memo, useRef, useState, useEffect, useCallback } from "react";
import Editor from "@monaco-editor/react";
import { setupHints, loadPackageHints } from "../editor/hints";

const LANG_MAP = { tsx: "typescript", ts: "typescript", js: "javascript", jsx: "javascript", json: "json" };
const getLang = (name) => LANG_MAP[name.split(".").at(-1)] ?? "plaintext";

function setupTheme(monaco) {
  monaco.editor.defineTheme("runway", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword",   foreground: "8ea5ff", fontStyle: "bold" },
      { token: "string",    foreground: "7cf7c9" },
      { token: "comment",   foreground: "5c6f81", fontStyle: "italic" },
      { token: "type",      foreground: "ff9b71" },
      { token: "number",    foreground: "ffd083" },
      { token: "tag",       foreground: "8ea5ff" },
    ],
    colors: {
      "editor.background":                   "#0d1117",
      "editor.foreground":                   "#e6edf3",
      "editorLineNumber.foreground":         "#3d4450",
      "editorLineNumber.activeForeground":   "#8b949e",
      "editor.lineHighlightBackground":      "#161b22",
      "editor.lineHighlightBorder":          "#00000000",
      "editorCursor.foreground":             "#7cf7c9",
      "editor.selectionBackground":          "#1d3244",
      "editor.inactiveSelectionBackground":  "#1d324499",
      "editorIndentGuide.background1":       "#21262d",
      "editorIndentGuide.activeBackground1": "#3d444d",
      "editorWidget.background":             "#1c2128",
      "editorWidget.border":                 "#30363d",
      "editorSuggestWidget.background":      "#1c2128",
      "editorSuggestWidget.border":          "#30363d",
      "editorSuggestWidget.selectedBackground": "#1d3244",
      "input.background":                    "#0d1117",
      "input.border":                        "#30363d",
      "focusBorder":                         "#7cf7c9",
      "scrollbarSlider.background":          "#30363d55",
      "scrollbarSlider.hoverBackground":     "#30363d99",
    },
  });
}

const pathOf = (name) => `file:///${name}`;
const nameOf = (model) => model?.uri.path.slice(1);

// Runs before the editor is created, so files from a previous workspace can't leak in
function prepareMonaco(monaco) {
  monaco.editor.getModels().forEach((model) => model.dispose());
  setupTheme(monaco);
  setupHints(monaco);
}

function IdeEditor({ files, activeFile, fileContents, packages, onFileSelect, onFileChange, onSave }) {
  const editorRef = useRef(null);
  const [monaco, setMonaco] = useState(null);

  // Latest callbacks, for editor listeners that are only attached once
  const callbacks = useRef({});
  useEffect(() => { callbacks.current = { onFileChange, onSave }; });

  // Typing is reported once it pauses, rather than on every key
  const pending = useRef(null); // { name, value, timer }
  const flushChange = useCallback(() => {
    if (!pending.current) return;
    const { name, value, timer } = pending.current;
    clearTimeout(timer);
    pending.current = null;
    callbacks.current.onFileChange(name, value);
  }, []);
  useEffect(() => () => clearTimeout(pending.current?.timer), []);

  const handleMount = useCallback((editor, monacoApi) => {
    editorRef.current = editor;

    // Give every file a model, so imports between files resolve and get hints
    files.forEach((f) => {
      const uri = monacoApi.Uri.parse(pathOf(f.name));
      if (!monacoApi.editor.getModel(uri)) monacoApi.editor.createModel(fileContents[f.name] ?? f.code, getLang(f.name), uri);
    });

    editor.onDidChangeModelContent(() => {
      clearTimeout(pending.current?.timer);
      pending.current = { name: nameOf(editor.getModel()), value: editor.getValue(), timer: setTimeout(flushChange, 150) };
    });
    editor.onDidChangeModel(flushChange); // don't lose the last edit when switching files

    editor.addCommand(monacoApi.KeyMod.CtrlCmd | monacoApi.KeyCode.KeyS, () => {
      flushChange();
      setTimeout(() => callbacks.current.onSave()); // after React has the flushed edit
    });

    setMonaco(monacoApi);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps — runs once per mount

  useEffect(() => { editorRef.current?.focus(); }, [activeFile]);

  // Forget files that were renamed or removed
  useEffect(() => {
    if (!monaco) return;
    const names = new Set(files.map((f) => f.name));
    monaco.editor.getModels().forEach((model) => { if (!names.has(nameOf(model))) model.dispose(); });
  }, [monaco, files]);

  const packageList = packages.join(" ");
  useEffect(() => {
    if (monaco && packageList) loadPackageHints(monaco, packageList.split(" "));
  }, [monaco, packageList]);

  return (
    <div className="ide-center">
      <div className="ide-tabs">
        {files.map((f) => (
          <button
            key={f.name}
            type="button"
            className={`ide-tab${f.name === activeFile ? " is-active" : ""}`}
            onClick={() => onFileSelect(f.name)}
          >
            <span className={`tab-dot ${f.accent}`} />
            {f.name.split("/").at(-1)}
          </button>
        ))}
      </div>

      <div className="ide-editor-wrap">
        <div className="ide-editor-body">
          {/* No key prop — editor stays mounted, only the model switches */}
          <Editor
            path={pathOf(activeFile)}
            defaultValue={fileContents[activeFile] ?? ""}
            language={getLang(activeFile)}
            theme="runway"
            beforeMount={prepareMonaco}
            onMount={handleMount}
            loading={
              <div className="editor-loading">
                <div className="editor-loading-dot" />
                <div className="editor-loading-dot" />
                <div className="editor-loading-dot" />
              </div>
            }
            options={{
              fontSize: 13,
              fontFamily: '"IBM Plex Mono", "Fira Code", "Cascadia Code", monospace',
              lineHeight: 22,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              padding: { top: 16, bottom: 16 },
              renderLineHighlight: "gutter",
              smoothScrolling: true,
              cursorBlinking: "smooth",
              cursorSmoothCaretAnimation: "on",
              fontLigatures: true,
              wordWrap: "on",
              bracketPairColorization: { enabled: true },
              overviewRulerBorder: false,
              hideCursorInOverviewRuler: true,
              scrollbar: { verticalScrollbarSize: 5, horizontalScrollbarSize: 5 },
              glyphMargin: false,
              folding: true,
              renderWhitespace: "none",
              quickSuggestions: { other: true, comments: false, strings: true },
              parameterHints: { enabled: true },
              autoClosingBrackets: "languageDefined",
              autoClosingQuotes: "languageDefined",
              tabSize: 2,
              // Performance
              renderValidationDecorations: "on",
              formatOnPaste: false,
              formatOnType: false,
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default memo(IdeEditor);
