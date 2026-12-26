// Autocomplete, hover docs and error checking for the code editor.
import { setupTypeAcquisition } from "@typescript/ata";
import { registerAutoImport } from "./autoImport";

// Problems we can't judge in the browser: package types may be missing or still loading.
const IGNORED_ERRORS = [
  2307, // Cannot find module
  2792, // Cannot find module (did you mean to set moduleResolution?)
  7016, // No type declarations for module
];

let autoImportReady = false;

// Loads the built-in types and applies the TypeScript settings. Safe to call again.
export async function setupHints(monaco) {
  const { typescriptDefaults: ts, ScriptTarget, ModuleResolutionKind, ModuleKind, JsxEmit } = monaco.languages.typescript;
  ts.setCompilerOptions({
    target: ScriptTarget.ESNext,
    module: ModuleKind.ESNext,
    moduleResolution: ModuleResolutionKind.NodeJs,
    jsx: JsxEmit.Preserve,
    allowNonTsExtensions: true,
    allowJs: true,
    esModuleInterop: true,
    resolveJsonModule: true,
    noEmit: true,
    strict: false,
  });
  ts.setDiagnosticsOptions({ diagnosticCodesToIgnore: IGNORED_ERRORS });

  // Dynamic import keeps ~250 KB of type text out of the main bundle
  const { default: libs } = await import("./builtinTypes");
  for (const [path, text] of Object.entries(libs)) ts.addExtraLib(text, `file:///${path}`);

  if (!autoImportReady) {
    autoImportReady = true; // registering twice would list everything twice
    registerAutoImport(monaco, [libs["types/react-native.d.ts"], libs["types/libraries.d.ts"]]);
  }
}

// Finds the packages a type file imports. Replaces TypeScript's own (multi-MB)
// parser, the only part of it that the type downloader needs.
const importScanner = {
  preProcessFile(code) {
    const importedFiles = [];
    const re = /(?:\bfrom|\bimport|\brequire\s*\(|\bimport\s*\()\s*["']([^"'\n]+)["']/g;
    for (let m; (m = re.exec(code)); ) importedFiles.push({ fileName: m[1], pos: m.index, end: re.lastIndex });
    return { importedFiles, referencedFiles: [], libReferenceDirectives: [] };
  },
};

// Covered by the built-in types, or not supported in the preview (expo-*), so never downloaded.
const isBuiltIn = (url) => /\/npm\/(@types\/)?(react|react-dom|react-native|csstype|prop-types|expo|expo-[^@/]+|@expo\/[^@/]+)(@|\/|$)/.test(url);

let acquireTypes;

// Downloads the published types of npm packages so they get hints too.
export function loadPackageHints(monaco, packages) {
  acquireTypes ??= setupTypeAcquisition({
    projectName: "runway",
    typescript: importScanner,
    logger: { log() {}, error() {}, groupCollapsed() {}, groupEnd() {} },
    fetcher: (url, init) => (isBuiltIn(url) ? Promise.resolve(new Response("", { status: 404 })) : fetch(url, init)),
    delegate: {
      receivedFile: (text, path) => monaco.languages.typescript.typescriptDefaults.addExtraLib(text, `file://${path}`),
    },
  });
  // Offline or an unknown package: the editor still works, just without its hints
  acquireTypes(packages.map((name) => `import "${name}";`).join("\n")).catch(() => {});
}
