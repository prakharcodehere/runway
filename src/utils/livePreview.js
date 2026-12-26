// Builds the HTML document shown in the phone preview.
// Files are compiled here, but only ever executed inside the sandboxed iframe.
import RN_SHIM from "../preview/rnShim.js?raw";
import CONSOLE_RELAY from "../preview/consoleRelay.js?raw";

// Packages that are handled by the RN shim or built-in — don't load from CDN
const BUILTIN_PKGS = new Set([
  'react', 'React', 'react-dom',
  'react-native', 'react-native-web',
  'expo-status-bar', 'expo-constants', 'expo-font',
  'expo-linear-gradient', 'expo-blur', 'expo-haptics',
  'react-native-safe-area-context',
  '@react-native-async-storage/async-storage',
  'react-native-svg',
  '@testing-library/react-native', '@testing-library/jest-native', '@jest/globals',
]);

function isBuiltinPkg(name) {
  return BUILTIN_PKGS.has(name) || name.startsWith('expo-') || name.startsWith('@expo/');
}

// Babel is ~3 MB, so it loads separately from the app itself.
export async function loadCompiler() {
  const mod = await import('@babel/standalone');
  return mod.default ?? mod;
}

// Like Jest: *.test.* and *.spec.* files, and anything in __tests__
export const isTestFile = (name) => /(^|\/)__tests__\/.+\.[tj]sx?$|\.(test|spec)\.[tj]sx?$/.test(name);

// Jest runs jest.mock() before the imports; this moves those calls to the top
const hoistMocks = () => ({
  visitor: {
    ExpressionStatement(path) {
      const callee = path.get("expression.callee");
      if (path.parentPath.isProgram() && (callee.matchesPattern?.("jest.mock") || callee.matchesPattern?.("jest.unmock"))) path.node._blockHoist = Infinity;
    },
  },
});

const compileCache = new Map(); // file name → { source, result }

// Compiles one file with Babel, reusing the last result if the source is unchanged.
function compileFile(Babel, name, source) {
  const cached = compileCache.get(name);
  if (cached?.source === source) return cached.result;

  const presets = [['env', { modules: 'commonjs', targets: { chrome: '90' } }]];
  if (/\.[tj]sx$/.test(name)) presets.unshift(['react', { runtime: 'classic' }]);
  if (/\.tsx?$/.test(name)) presets.unshift(['typescript']);

  let result;
  try {
    const forTests = isTestFile(name) ? { plugins: [hoistMocks], retainLines: true } : {}; // lines kept for error messages
    result = { code: Babel.transform(source, { ...forTests, filename: name, presets, sourceType: 'module', configFile: false, babelrc: false }).code };
  } catch (e) {
    result = { error: e.message };
  }
  compileCache.set(name, { source, result });
  return result;
}

// Returns { moduleId: { code } | { json } | { error } } for every runnable file.
async function compileFiles(sources) {
  const Babel = await loadCompiler();
  const modules = {};
  for (const [name, source] of Object.entries(sources)) {
    if (/\.[tj]sx?$/.test(name)) modules[name.replace(/\.[tj]sx?$/, '')] = { name, ...compileFile(Babel, name, source) };
    else if (name.endsWith('.json')) modules[name] = { json: source };
  }
  return modules;
}

export function detectPackages(fileContents) {
  const found = new Set();
  // Match: import X from 'pkg', import { X } from 'pkg', require('pkg')
  const re = /(?:from|require)\s*\(?\s*['"]([^'"./][^'"]*)['"]\s*\)?/g;
  for (const code of Object.values(fileContents)) {
    let m;
    while ((m = re.exec(code)) !== null) {
      const raw = m[1];
      // Handle scoped packages like @tanstack/react-query
      const name = raw.startsWith('@')
        ? raw.split('/').slice(0, 2).join('/')
        : raw.split('/')[0];
      if (!isBuiltinPkg(name)) {
        found.add(name);
      }
    }
  }
  return [...found];
}

// With `runTests`, the document runs the test files instead of showing the app
export async function generateSrcdoc(files, fileContents, extraPackages = [], { runTests = false } = {}) {
  const fileMap = {};
  for (const file of files) {
    if (!file.name.endsWith("/.gitkeep")) {
      fileMap[file.name] = fileContents[file.name] ?? file.code ?? "";
    }
  }

  const autoPackages = detectPackages(fileContents);
  // extraPackages come from manual "add package" input, which isn't checked
  // against the built-in list — filter here too so a manually-added
  // react-native-safe-area-context (etc.) doesn't get fetched from esm.sh.
  const allPackages = [...new Set([...autoPackages, ...extraPackages])].filter((p) => !isBuiltinPkg(p));

  // Escape "<" so "</script>" in user code can't close the inline script tag
  const toInlineJson = (value) => JSON.stringify(value).replace(/</g, "\\u003c");
  const modulesJson = toInlineJson(await compileFiles(fileMap));
  const allPackagesJson = toInlineJson(allPackages);
  const testRunner = runTests ? `<script>${(await import("../preview/testRunner.js?raw")).default}</script>` : "";
  const testFiles = Object.keys(fileMap).filter(isTestFile).map((name) => ({ name, id: name.replace(/\.[tj]sx?$/, "") }));

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{height:100%;overflow:hidden}
  #root{height:100%;display:flex;flex-direction:column}
  body{background:#07111f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
  .err{padding:52px 16px 24px;font:11px/1.7 "IBM Plex Mono",monospace;color:#ff8080;background:#0d0000;height:100%;overflow:auto;white-space:pre-wrap}
</style>
</head>
<body>
<div id="root"></div>
<script crossorigin="anonymous" src="https://unpkg.com/react@18.3.1/umd/react.development.js"></script>
<script crossorigin="anonymous" src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.development.js"></script>
<script>${CONSOLE_RELAY}</script>
<script>${RN_SHIM}</script>
<script>
// Show errors in a standalone overlay, NEVER by touching #root's innerHTML —
// React keeps owning and diffing #root after the first successful mount, so
// clobbering it out from under React causes a follow-up "Failed to execute
// removeChild" crash the next time React tries to reconcile that subtree.
window.__runwayShowError = function(title, message) {
  window.__runwayLog('error', [(title ? title + ': ' : '') + message]);
  var el = document.getElementById('runway-err-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'runway-err-overlay';
    el.className = 'err';
    el.style.position = 'fixed';
    el.style.inset = '0';
    el.style.zIndex = '2147483647';
    document.body.appendChild(el);
  }
  el.style.display = 'block';
  el.innerHTML = '<b style="color:#ff9b71">' + title + '</b>\\n';
  el.append(message); // as text: code frames contain JSX that must not be parsed as HTML
};

// Catch errors thrown after the initial render (event handlers, effects,
// timers, rejected promises) — without this the preview just goes blank
// with no feedback when a candidate's code throws asynchronously.
window.addEventListener('error', function(e){
  var message = (e.error&&e.error.message) || e.message;
  window.__runwayShowError('Runtime error', message);
  window.parent.postMessage({ type:'runway-runtime-error', message:message }, '*');
});
window.addEventListener('unhandledrejection', function(e){
  var message = (e.reason&&e.reason.message) || String(e.reason);
  window.__runwayShowError('Unhandled promise rejection', message);
  window.parent.postMessage({ type:'runway-runtime-error', message:message }, '*');
});
</script>
${testRunner}
<script type="module">
(async function(){
  // ── Load npm packages from esm.sh ──────────────────────
  var __pkgs = {};
  var pkgNames = ${allPackagesJson};

  // A package that genuinely can't run in-browser (native-only, wrong entry
  // point, network hiccup…) shouldn't crash the whole preview. Any property
  // pulled off this stub resolves to an inert component/no-op function, so
  // "const { X } = require(pkg)" and "<X/>" degrade to a visible placeholder
  // instead of "Cannot read properties of undefined" or a blank white screen.
  function fallbackPkgStub(name) {
    var Stub = function() {
      return React.createElement('span', { style:{ display:'inline-block', padding:'2px 5px', fontSize:10, color:'#f87171', border:'1px dashed #f87171', borderRadius:4 } }, '⚠ ' + name + ' unavailable');
    };
    var target = { default:Stub, __esModule:true };
    return new Proxy(target, {
      get: function(t, prop) {
        if (prop in t) return t[prop];
        if (typeof prop === 'symbol' || prop === 'then') return undefined;
        return Stub;
      }
    });
  }

  if (pkgNames.length > 0) {
    await Promise.all(pkgNames.map(async function(name) {
      try {
        var mod = await import('https://esm.sh/' + name + '?bundle');
        // Build a combined object: spreads named exports + attaches default
        // so both  import axios from 'axios'  and  import { get } from 'lodash'  work
        var combined = {};
        for (var k in mod) { try { combined[k] = mod[k]; } catch(e){} }
        if (mod.default !== undefined) {
          // If default is an object/function, copy its own keys too (lodash pattern)
          if (typeof mod.default === 'object' || typeof mod.default === 'function') {
            try { Object.assign(combined, mod.default); } catch(e){}
          }
          combined['default'] = mod.default;
        }
        combined['__esModule'] = true;
        __pkgs[name] = combined;
        window.parent.postMessage({ type:'runway-pkg', status:'loaded', name:name }, '*');
      } catch(e) {
        __pkgs[name] = fallbackPkgStub(name);
        window.parent.postMessage({ type:'runway-pkg', status:'error', name:name, error:e.message }, '*');
      }
    }));
  }

  // ── Module registry ─────────────────────────────────────
  // Each file runs the first time something imports it, and only once.
  var modules = ${modulesJson};
  var loaded  = {};

  // Packages provided by the preview itself instead of npm
  var builtins = {
    'react': React, 'React': React, 'react-dom': ReactDOM,
    'react-native': ReactNativeWeb, 'react-native-web': ReactNativeWeb,
    'expo-status-bar': { StatusBar: ReactNativeWeb.StatusBar, __esModule:true },
    'react-native-safe-area-context': ReactNativeSafeArea,
    '@react-native-async-storage/async-storage': { default: AsyncStorageShim, __esModule:true },
    'react-native-svg': ReactNativeSvg,
    '@expo/vector-icons': ExpoVectorIcons,
  };

  var mocks = {}; // set by jest.mock, in tests only: module id → function returning it

  // File id for a relative import; package names stay as they are
  function resolve(from, dep) {
    if (dep.charAt(0) !== '.') return dep;
    var parts = from.split('/').slice(0, -1);
    dep.split('/').forEach(function(p) { if (p === '..') parts.pop(); else if (p !== '.') parts.push(p); });
    var id = parts.join('/').replace(/\\.[tj]sx?$/, '');
    var index = (id ? id + '/' : '') + 'index';
    return !modules[id] && modules[index] ? index : id;
  }

  function requireFrom(from, dep) {
    var id = resolve(from, dep);
    if (id in mocks) return mocks[id]();
    if (dep.charAt(0) === '.') {
      if (!modules[id]) throw new Error("Can't find file '" + dep + "' imported from " + from);
      return loadModule(id);
    }
    // Own keys only, so a package called "constructor" isn't mistaken for a builtin
    if (Object.prototype.hasOwnProperty.call(builtins, dep)) return builtins[dep];
    if (__pkgs[dep] === undefined) __pkgs[dep] = fallbackPkgStub(dep); // e.g. native-only expo-* modules
    return __pkgs[dep];
  }

  function loadModule(id) {
    if (loaded[id]) return loaded[id].exports;
    var file = modules[id];
    if (file.error) throw Object.assign(new Error(file.error), { isCompileError:true });
    var mod = loaded[id] = { exports:{} };
    if (file.json !== undefined) mod.exports = JSON.parse(file.json);
    else new Function('exports', 'module', 'require', file.code + '\\n//# sourceURL=' + file.name)(mod.exports, mod, function(dep) { return requireFrom(id, dep); });
    return mod.exports;
  }

  if (window.__runwayRunTests) {
    var testId = null;
    window.__runwayRunTests(${toInlineJson(testFiles)}, {
      // Every test file starts with fresh modules and no mocks, as in Jest
      startFile: function(id, provided) { testId = id; loaded = {}; mocks = {}; for (var k in provided) builtins[k] = provided[k]; },
      load: loadModule,
      reset: function() { loaded = {}; },
      require: function(dep) { return requireFrom(testId, dep); },
      actual: function(dep) {
        var id = resolve(testId, dep), mocked = mocks[id];
        delete mocks[id];
        try { return requireFrom(testId, dep); } finally { if (mocked) mocks[id] = mocked; }
      },
      mock: function(dep, factory, automock) {
        var self = this, made;
        mocks[resolve(testId, dep)] = function() { return made || (made = factory ? factory() : automock(self.actual(dep))); };
      },
      unmock: function(dep) { delete mocks[resolve(testId, dep)]; },
    });
    return;
  }

  var root = document.getElementById('root');
  var App;
  try {
    if (!modules['App']) throw new Error('No App.tsx file found');
    var AppMod = loadModule('App');
    App = AppMod.default || AppMod.App;
  } catch (e) {
    window.__runwayShowError(e.isCompileError ? 'Compile error' : 'Runtime error', e.message);
    return;
  }
  if(!App){
    window.__runwayShowError('', 'No default export found in App.tsx');
    return;
  }

  try{
    ReactDOM.createRoot(root).render(React.createElement(App));
  }catch(e){
    window.__runwayShowError('Runtime error', e.message);
  }
})();
</script>
</body>
</html>`;
}

// True for messages sent by the preview iframe, not by some other window
export function isFromPreview(event) {
  const preview = document.querySelector(".device-screen iframe");
  return !!preview && event.source === preview.contentWindow;
}
