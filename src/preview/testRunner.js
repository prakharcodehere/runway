// Runs Jest test files inside a hidden sandboxed iframe (see utils/jest.js).
// expect, jest.fn/spyOn and fake timers are the real Jest packages. The
// describe/it runner and the React Native Testing Library layer are written
// here, because the originals need Node and the native renderer.
window.global = window;
window.IS_REACT_ACT_ENVIRONMENT = true;
window.__runwayShowError = function() {}; // errors belong to a test, not the overlay

(function() {
  var realSetTimeout = window.setTimeout.bind(window), realClearTimeout = window.clearTimeout.bind(window);
  var realNow = performance.now.bind(performance);

  // Browsers pause animation frames in hidden iframes, which would hang animations
  window.requestAnimationFrame = function(fn) { return setTimeout(function(){ fn(performance.now()); }, 16); };
  window.cancelAnimationFrame = function(id) { clearTimeout(id); };

  // Tests get their own storage, never the user's saved app data
  function memoryStorage() {
    var data = new Map();
    return {
      getItem:async function(k){ return data.has(k) ? data.get(k) : null; },
      setItem:async function(k, v){ data.set(k, String(v)); },
      removeItem:async function(k){ data.delete(k); },
      clear:async function(){ data.clear(); },
      getAllKeys:async function(){ return Array.from(data.keys()); },
      multiGet:async function(keys){ return keys.map(function(k){ return [k, data.has(k) ? data.get(k) : null]; }); },
      multiSet:async function(pairs){ pairs.forEach(function(p){ data.set(p[0], String(p[1])); }); },
      multiRemove:async function(keys){ keys.forEach(function(k){ data.delete(k); }); },
    };
  }

  // ── React Native Testing Library ─────────────────────────
  function testingLibrary(dom) {
    var act = function(fn) { return React.unstable_act(fn); };
    var mounted = [];

    // As in React Testing Library: updates are flushed around events, and async
    // helpers let React work normally while they wait
    dom.configure({
      testIdAttribute:'data-testid',
      eventWrapper:function(fn){ var out; act(function(){ out = fn(); }); return out; },
      unstable_advanceTimersWrapper:function(fn){ return act(fn); },
      asyncWrapper:async function(fn) {
        var before = window.IS_REACT_ACT_ENVIRONMENT;
        window.IS_REACT_ACT_ENVIRONMENT = false;
        try {
          var out = await fn();
          await new Promise(function(done){ realSetTimeout(done, 0); });
          return out;
        } finally { window.IS_REACT_ACT_ENVIRONMENT = before; }
      },
      getElementError:function(message) { var e = new Error(message); e.name = 'TestingLibraryElementError'; return e; },
    });

    // React's component tree for an element, innermost first. Searched from the
    // current root, since an element can still point at its previous props.
    function componentsOf(el) {
      for (var top = el; top; top = top.parentNode) {
        var key = Object.keys(top).find(function(k){ return k.startsWith('__reactContainer$'); });
        if (key) break;
      }
      if (!top) return [];
      var found = (function search(fiber, path) {
        for (; fiber; fiber = fiber.sibling) {
          if (fiber.stateNode === el) return path;
          var inside = search(fiber.child, [fiber].concat(path));
          if (inside) return inside;
        }
        return null;
      })(top[key].stateNode.current.child, []);
      // function, class, forwardRef and memo components; not context providers and such
      return (found || []).filter(function(f){ return [0, 1, 11, 14, 15].indexOf(f.tag) >= 0; });
    }
    function propsOf(el) { var c = componentsOf(el)[0]; return c ? c.memoizedProps : {}; }
    Object.defineProperty(HTMLElement.prototype, 'props', { configurable:true, get:function(){ return propsOf(this); } });

    // Calls the nearest enabled onX handler, going up from the element
    function fireEvent(el, name) {
      if (!el) throw new Error('fireEvent needs an element, but got ' + el);
      var args = Array.prototype.slice.call(arguments, 2);
      var prop = /^on[A-Z]/.test(name) ? name : 'on' + name[0].toUpperCase() + name.slice(1);
      var target = componentsOf(el).find(function(c) {
        var p = c.memoizedProps;
        return typeof p[prop] === 'function' && !p.disabled && p.editable !== false;
      });
      if (prop === 'onChangeText' && target && el instanceof HTMLInputElement && el.props.value === undefined) el.value = args[0];
      var out;
      if (target) act(function(){ out = target.memoizedProps[prop].apply(null, args); });
      return out;
    }
    fireEvent.press = function(el){ return fireEvent(el, 'press', { nativeEvent:{} }); };
    fireEvent.changeText = function(el, text){ return fireEvent(el, 'changeText', text); };
    fireEvent.scroll = function(el, event){ return fireEvent(el, 'scroll', event); };

    function render(ui, options) {
      var Wrapper = options && options.wrapper;
      var wrap = function(x){ return Wrapper ? React.createElement(Wrapper, null, x) : x; };
      var container = document.createElement('div');
      container.style.cssText = 'display:flex;flex-direction:column;height:100%';
      document.body.appendChild(container);
      var root = ReactDOM.createRoot(container);
      var entry = { container:container, unmount:function() {
        if (mounted.indexOf(entry) < 0) return;
        mounted.splice(mounted.indexOf(entry), 1);
        act(function(){ root.unmount(); });
        container.remove();
      } };
      mounted.push(entry);
      act(function(){ root.render(wrap(ui)); });
      var rerender = function(next){ act(function(){ root.render(wrap(next)); }); };
      return Object.assign(dom.getQueriesForElement(container), {
        unmount:entry.unmount, rerender:rerender, update:rerender, debug:screen.debug,
        get root() { return container.firstElementChild; },
      });
    }

    var screen = dom.getQueriesForElement(document.body);
    screen.debug = function(){ console.log(dom.prettyDOM(document.body, 7000, { highlight:false })); };
    screen.unmount = function(){ mounted.slice().forEach(function(m){ m.unmount(); }); };
    Object.defineProperty(screen, 'root', { get:function(){ var last = mounted[mounted.length - 1]; return last ? last.container.firstElementChild : null; } });

    var user = {
      press:async function(el){ fireEvent(el, 'pressIn', { nativeEvent:{} }); fireEvent.press(el); fireEvent(el, 'pressOut', { nativeEvent:{} }); await act(async function(){}); },
      longPress:async function(el){ fireEvent(el, 'longPress', { nativeEvent:{} }); await act(async function(){}); },
      type:async function(el, text) {
        fireEvent(el, 'focus');
        for (var ch of text) { fireEvent(el, 'keyPress', { nativeEvent:{ key:ch } }); fireEvent.changeText(el, (el.value || '') + ch); }
        await act(async function(){});
      },
      clear:async function(el){ fireEvent.changeText(el, ''); await act(async function(){}); },
    };

    return {
      __esModule:true, render:render, screen:screen, fireEvent:fireEvent, act:act, within:dom.within,
      waitFor:dom.waitFor, waitForElementToBeRemoved:dom.waitForElementToBeRemoved, cleanup:screen.unmount,
      userEvent:Object.assign({ setup:function(){ return user; } }, user),
      renderHook:function(hook, options) {
        var result = { current:null }, first = options && options.initialProps;
        function Probe(p) { result.current = hook(p.value); return null; }
        var view = render(React.createElement(Probe, { value:first }), options);
        return { result:result, unmount:view.unmount, rerender:function(next){ view.rerender(React.createElement(Probe, { value:next })); } };
      },
    };
  }

  // toBeOnTheScreen, toHaveTextContent and friends
  function elementMatchers(flatten) {
    function check(pass, el, text) {
      return { pass:pass, message:function(){ return 'Expected element' + (pass ? ' not' : '') + ' ' + text; } };
    }
    function disabled(el) { for (; el; el = el.parentElement) { var p = el.props; if (p && (p.disabled || p.editable === false)) return true; } return false; }
    function matches(actual, expected) { return expected instanceof RegExp ? expected.test(actual) : actual === String(expected); }
    function unsupported() { throw new Error("Snapshots aren't supported in Runway. Check specific text or props instead."); }
    return {
      toBeOnTheScreen:function(el){ return check(!!el && document.body.contains(el), el, 'to be on the screen'); },
      toBeVisible:function(el){ return check(!!el && document.body.contains(el) && el.checkVisibility({ opacityProperty:true, visibilityProperty:true }), el, 'to be visible'); },
      toBeDisabled:function(el){ return check(disabled(el), el, 'to be disabled'); },
      toBeEnabled:function(el){ return check(!disabled(el), el, 'to be enabled'); },
      toHaveTextContent:function(el, text){ return check(matches(el.textContent, text), el, 'to have text ' + text + ', got "' + el.textContent + '"'); },
      toHaveDisplayValue:function(el, value){ return check(matches(el.value, value), el, 'to have value ' + value + ', got "' + el.value + '"'); },
      toHaveProp:function(el, name, value) {
        var has = name in el.props;
        return check(arguments.length < 3 ? has : has && this.equals(el.props[name], value), el, 'to have prop ' + name);
      },
      toHaveStyle:function(el, style) {
        var own = flatten(el.props.style), want = flatten(style), self = this;
        return check(Object.keys(want).every(function(k){ return self.equals(own[k], want[k]); }), el, 'to have style ' + JSON.stringify(want) + ', got ' + JSON.stringify(own));
      },
      toMatchSnapshot:unsupported, toMatchInlineSnapshot:unsupported,
    };
  }

  // ── Jest globals ─────────────────────────────────────────
  function formatTitle(title, row, index) {
    var args = row.slice();
    return title.replace(/%[sdifjop#%]/g, function(m) {
      if (m === '%%') return '%';
      if (m === '%#') return index;
      if (!args.length) return m;
      var v = args.shift();
      return typeof v === 'object' ? JSON.stringify(v) : String(v);
    });
  }

  function createSuite() {
    var root = block('', null, null), current = root, hasOnly = false;
    function block(name, parent, mode) { return { name:name, parent:parent, mode:mode, children:[], hooks:{ beforeAll:[], beforeEach:[], afterEach:[], afterAll:[] } }; }

    function each(define) {
      return function(table) {
        var values = Array.prototype.slice.call(arguments, 1), rows;
        if (table.raw) { // each`a | b \n ${1} | ${2}`
          var keys = table[0].trim().split('|').map(function(k){ return k.trim(); });
          rows = [];
          for (var i = 0; i < values.length; i += keys.length) rows.push([Object.fromEntries(keys.map(function(k, n){ return [k, values[i + n]]; }))]);
        } else rows = table.map(function(r){ return Array.isArray(r) ? r : [r]; });
        return function(title, fn, timeout) {
          rows.forEach(function(row, i) {
            var name = formatTitle(title, row, i).replace(/\$(\w+)/g, function(m, k){ return row[0] && typeof row[0] === 'object' && k in row[0] ? String(row[0][k]) : m; });
            define(name, function(){ return fn.apply(null, row); }, timeout);
          });
        };
      };
    }
    function describeAs(mode) {
      return function(name, fn) {
        var parent = current;
        if (mode === 'only') hasOnly = true;
        current = block(String(name), parent, mode);
        parent.children.push(current);
        try { fn(); } finally { current = parent; }
      };
    }
    function testAs(mode) {
      return function(name, fn, timeout) {
        if (mode === 'only') hasOnly = true;
        current.children.push({ name:String(name), parent:current, mode:fn ? mode : 'todo', fn:fn, timeout:timeout, isTest:true });
      };
    }
    function withModes(make) {
      var fn = make(null);
      fn.only = make('only'); fn.skip = make('skip');
      [fn, fn.only, fn.skip].forEach(function(f){ f.each = each(f); });
      return fn;
    }
    var describe = withModes(describeAs), it = withModes(testAs);
    it.todo = testAs('todo');
    var api = { describe:describe, it:it, test:it, xdescribe:describe.skip, fdescribe:describe.only, xit:it.skip, xtest:it.skip, fit:it.only };
    Object.keys(root.hooks).forEach(function(k){ api[k] = function(fn, timeout){ current.hooks[k].push({ fn:fn, timeout:timeout }); }; });
    return { root:root, api:api, hasOnly:function(){ return hasOnly; } };
  }

  // Runs a test or hook: plain, async, or taking a `done` callback
  function call(fn, timeout) {
    return new Promise(function(resolve, reject) {
      var timer = realSetTimeout(function(){ reject(new Error('Took longer than ' + timeout + ' ms. Is something awaited that never finishes?')); }, timeout);
      function finish(error) { realClearTimeout(timer); if (error) reject(error instanceof Error ? error : new Error(String(error))); else resolve(); }
      try {
        // each() wraps the function, so its length is 0 there and `done` isn't expected
        if (fn.length) fn(finish);
        else Promise.resolve(fn()).then(function(){ finish(); }, function(e){ finish(e || new Error('Rejected without an error')); });
      } catch (e) { finish(e || new Error('Threw without an error')); }
    });
  }

  // Message plus the line in the test file; `new Function` adds two lines of its own
  function describeError(e, file) {
    var message = String(e && e.message || e).replace(/\u001b\[\d+m/g, '').replace(/^\S*?NaN\//, '');
    var at = String(e && e.stack || '').split(file + ':')[1];
    return { message:message, line:at ? parseInt(at, 10) - 2 : null };
  }

  window.__runwayRunTests = async function(files, modules) {
    var results = [], started = realNow();
    try {
      var libs = await Promise.all([
        'expect@29.7.0', 'jest-mock@29.7.0', '@sinonjs/fake-timers@11.2.2', '@testing-library/dom@10.4.0',
      ].map(function(name){ return import('https://esm.sh/' + name + '?bundle'); }));
    } catch (e) {
      window.parent.postMessage({ type:'runway-tests', error:"Couldn't download Jest. Check your internet connection and try again." }, '*');
      return;
    }
    var expect = libs[0].expect, mocker = new libs[1].ModuleMocker(window), timers = libs[2], dom = libs[3];
    var clock = null, defaultTimeout = 5000;
    function needClock() { if (!clock) throw new Error('Call jest.useFakeTimers() first'); return clock; }

    var jest = {
      fn:mocker.fn.bind(mocker), spyOn:mocker.spyOn.bind(mocker), replaceProperty:mocker.replaceProperty.bind(mocker),
      mocked:function(x){ return x; },
      clearAllMocks:function(){ mocker.clearAllMocks(); return jest; },
      resetAllMocks:function(){ mocker.resetAllMocks(); return jest; },
      restoreAllMocks:function(){ mocker.restoreAllMocks(); return jest; },
      isMockFunction:function(f){ return !!f && f._isMockFunction === true; },
      mock:function(name, factory){ modules.mock(name, factory, automock); return jest; },
      unmock:function(name){ modules.unmock(name); return jest; },
      requireActual:function(name){ return modules.actual(name); },
      requireMock:function(name){ return modules.require(name); },
      resetModules:function(){ modules.reset(); return jest; },
      setTimeout:function(ms){ defaultTimeout = ms; return jest; },
      useFakeTimers:function(config) {
        if (clock) clock.uninstall();
        clock = timers.withGlobal(window).install({ now:config && config.now !== undefined ? config.now : Date.now(), loopLimit:100000, toFake:['setTimeout','clearTimeout','setInterval','clearInterval','Date','performance'], shouldClearNativeTimers:true });
        return jest;
      },
      useRealTimers:function(){ if (clock) clock.uninstall(); clock = null; return jest; },
      advanceTimersByTime:function(ms){ needClock().tick(ms); },
      advanceTimersByTimeAsync:function(ms){ return needClock().tickAsync(ms); },
      advanceTimersToNextTimer:function(n){ for (n = n || 1; n > 0; n--) needClock().next(); },
      runAllTimers:function(){ needClock().runAll(); },
      runAllTimersAsync:function(){ return needClock().runAllAsync(); },
      runOnlyPendingTimers:function(){ needClock().runToLast(); },
      runOnlyPendingTimersAsync:function(){ return needClock().runToLastAsync(); },
      clearAllTimers:function(){ needClock().reset(); },
      getTimerCount:function(){ return needClock().countTimers(); },
      setSystemTime:function(t){ needClock().setSystemTime(t); return jest; },
      now:function(){ return Date.now(); },
    };
    // jest.mock('x') without a factory: same shape, but every function is a mock
    function automock(actual, seen) {
      seen = seen || new Map(); // packages often point back at themselves, e.g. axios.default
      if (seen.has(actual)) return seen.get(actual);
      if (Array.isArray(actual)) return [];
      if (typeof actual !== 'function' && (!actual || typeof actual !== 'object')) return actual;
      var out = typeof actual === 'function' ? jest.fn() : {};
      seen.set(actual, out);
      Object.keys(actual).forEach(function(k){ out[k] = automock(actual[k], seen); });
      if (actual.__esModule) Object.defineProperty(out, '__esModule', { value:true, configurable:true });
      return out;
    }

    var library = testingLibrary(dom);
    expect.extend(elementMatchers(ReactNativeWeb.StyleSheet.flatten));

    for (var file of files) {
      var suite = createSuite(), tests = [], fileError = null;
      Object.assign(window, suite.api, { jest:jest, expect:expect });
      defaultTimeout = 5000;
      modules.startFile(file.id, {
        '@testing-library/react-native':library,
        '@testing-library/jest-native/extend-expect':{}, '@testing-library/react-native/extend-expect':{},
        '@jest/globals':Object.assign({ __esModule:true, jest:jest, expect:expect }, suite.api),
        '@react-native-async-storage/async-storage':{ __esModule:true, default:memoryStorage() },
      });

      try { modules.load(file.id); } catch (e) { fileError = describeError(e, file.name); }
      if (!fileError && !suite.root.children.length) fileError = { message:'This file has no tests. Add one with it("…", () => { … }).', line:null };
      if (!fileError) await runBlock(suite.root, [], false, !suite.hasOnly(), null);

      library.cleanup();
      jest.useRealTimers();
      mocker.restoreAllMocks();
      results.push({ file:file.name, error:fileError, tests:tests });
    }

    async function runBlock(b, path, skipped, selected, failed) {
      var name = file.name;
      skipped = skipped || b.mode === 'skip';
      selected = selected || b.mode === 'only';
      var ran = !failed && hasRunnable(b, skipped, selected); // failed: a beforeAll further out broke
      if (ran) try { for (var h of b.hooks.beforeAll) await call(h.fn, h.timeout || defaultTimeout); } catch (e) { failed = describeError(e, name); }
      for (var child of b.children) {
        if (!child.isTest) { await runBlock(child, path.concat(child.name), skipped, selected, failed); continue; }
        var result = { path:path, name:child.name, status:'skipped' };
        tests.push(result);
        if (child.mode === 'todo') { result.status = 'todo'; continue; }
        if (skipped || child.mode === 'skip' || !(selected || child.mode === 'only')) continue;
        if (failed) { result.status = 'fail'; result.error = failed; continue; }
        await runTest(child, result, name);
      }
      if (ran) try { for (var a of b.hooks.afterAll) await call(a.fn, a.timeout || defaultTimeout); } catch (e) {
        tests.push({ path:path, name:'afterAll', status:'fail', error:describeError(e, name) });
      }
    }
    function hasRunnable(b, skipped, selected) {
      if (skipped) return false;
      return b.children.some(function(c) {
        if (c.mode === 'skip' || c.mode === 'todo') return false;
        var on = selected || c.mode === 'only';
        return c.isTest ? on : hasRunnable(c, false, on);
      });
    }

    async function runTest(test, result, file) {
      var blocks = [];
      for (var b = test.parent; b; b = b.parent) blocks.unshift(b);
      var start = realNow(), error = null;
      expect.setState({ assertionCalls:0, expectedAssertionsNumber:null, isExpectingAssertions:false, currentTestName:result.path.concat(test.name).join(' '), suppressedErrors:[] });
      try {
        for (b of blocks) for (var h of b.hooks.beforeEach) await call(h.fn, h.timeout || defaultTimeout);
        await call(test.fn, test.timeout || defaultTimeout);
        var missing = expect.extractExpectedAssertionsErrors();
        if (missing.length) throw missing[0].error;
      } catch (e) { error = e; }
      for (b of blocks.slice().reverse()) for (h of b.hooks.afterEach) {
        try { await call(h.fn, h.timeout || defaultTimeout); } catch (e) { error = error || e; }
      }
      try { library.cleanup(); } catch (e) { error = error || e; }
      result.status = error ? 'fail' : 'pass';
      if (error) result.error = describeError(error, file);
      result.ms = Math.round(realNow() - start);
    }

    window.parent.postMessage({ type:'runway-tests', files:results, ms:Math.round(realNow() - started) }, '*');
  };
})();
