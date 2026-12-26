// Suggests components, hooks and APIs that aren't imported yet, and adds the
// import when one is picked. The editor's TypeScript doesn't do this by itself.

const REACT_VALUES = [
  "useState", "useEffect", "useRef", "useMemo", "useCallback", "useReducer", "useContext",
  "useLayoutEffect", "useId", "createContext", "forwardRef", "memo",
].map((name) => ({ name, module: "react" }));

// Reads what each `declare module "x"` block in our type files exports, so new
// types are suggested without keeping a second list
export function readExports(typeText) {
  const found = [];
  let module = null;
  let doc = "";
  for (const line of typeText.split("\n")) {
    const declared = line.match(/^declare module "(.+)"/);
    if (declared) module = declared[1];
    // Two spaces: directly in the module, not inside a namespace such as Animated
    if (module && /^ {2}export /.test(line)) {
      for (const [, name, rest] of line.matchAll(/export (?:const|function|namespace) (\w+)(.*?)(?=export |$)/g)) {
        const component = /^[A-Z]/.test(name) && /ComponentType|WithRef|SvgElement|: Icon|React\.ReactElement/.test(rest);
        found.push({ name, module, component, doc });
      }
      const asDefault = line.match(/^ {2}export default (\w+);/);
      if (asDefault) found.push({ name: asDefault[1], module, isDefault: true, doc });
    }
    doc = line.match(/^ {2}\/\*\* (.*) \*\/$/)?.[1] ?? "";
  }
  return found;
}

// Names the file already imports or declares
function namesInUse(code) {
  const names = new Set();
  for (const [, clause] of code.matchAll(/^import\s+([^"';]+?)\s+from\b/gm)) {
    for (const part of clause.replace(/[{}]/g, ",").split(",")) names.add(part.trim().split(/\s+/).at(-1));
  }
  for (const [, name] of code.matchAll(/\b(?:const|let|var|function|class)\s+(\w+)/g)) names.add(name);
  return names;
}

// Where to add the import, as { offset, text }
export function importEdit(code, { name, module, isDefault }) {
  if (!isDefault) {
    const existing = new RegExp(`^import\\s+(?!type\\b)(\\w+)?\\s*,?\\s*(\\{[^}]*\\})?\\s*from\\s*["']${module}["']`, "m").exec(code);
    if (existing?.[2]) {
      const open = existing.index + existing[0].indexOf("{");
      const inside = existing[2].slice(1, -1).trimEnd();
      const text = !inside.trim() ? ` ${name}` : inside.endsWith(",") ? ` ${name}` : `, ${name}`;
      return { offset: open + 1 + inside.length, text };
    }
    if (existing?.[1]) return { offset: existing.index + existing[0].indexOf(existing[1]) + existing[1].length, text: `, { ${name} }` };
  }
  const line = `import ${isDefault ? name : `{ ${name} }`} from "${module}";`;
  const last = [...code.matchAll(/^(?:import\b[^"';]*|\}\s*from\s*)["'][^"'\n]+["'];?/gm)].at(-1);
  return last ? { offset: last.index + last[0].length, text: `\n${line}` } : { offset: 0, text: `${line}\n` };
}

// "tag" after <, "value" in code, or null where suggestions would be wrong
export function contextOf(before) {
  if (/^\s*(import|export .*from)\b/.test(before) || /\/\//.test(before.replace(/:\/\//g, ""))) return null;
  if (((before.match(/["'`]/g) ?? []).length) % 2) return null; // inside a string
  if (/(^|[^\w\])])<\w*$/.test(before)) return "tag";
  return /(^|[^\w.</])\w+$/.test(before) ? "value" : null;
}

export function registerAutoImport(monaco, typeTexts) {
  const all = [...typeTexts.flatMap(readExports), ...REACT_VALUES];
  const { CompletionItemKind } = monaco.languages;

  monaco.languages.registerCompletionItemProvider(["typescript", "javascript"], {
    triggerCharacters: ["<"],
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const context = contextOf(model.getLineContent(position.lineNumber).slice(0, position.column - 1));
      if (!context) return { suggestions: [] };

      const code = model.getValue().replace(/\r\n/g, "\n");
      const used = namesInUse(code);
      const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);

      return {
        suggestions: all
          .filter((item) => !used.has(item.name) && Boolean(item.component) === (context === "tag"))
          .map((item) => {
            const { offset, text } = importEdit(code, item);
            const line = code.slice(0, offset).split("\n");
            const at = { lineNumber: line.length, column: line.at(-1).length + 1 };
            return {
              label: { label: item.name, description: item.module },
              kind: item.component ? CompletionItemKind.Class : /^use[A-Z]/.test(item.name) ? CompletionItemKind.Function : CompletionItemKind.Variable,
              detail: `Adds the import from "${item.module}"`,
              documentation: item.doc,
              insertText: item.name,
              // Components first in tags; elsewhere after names from the file itself
              sortText: `${context === "tag" ? "0" : "z"}${item.module === "react-native" ? 0 : 1}${item.name}`,
              range,
              additionalTextEdits: [{ range: monaco.Range.fromPositions(at), text }],
            };
          }),
      };
    },
  });
}
