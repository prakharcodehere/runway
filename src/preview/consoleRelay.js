// Runs inside the preview, before the user's code. Sends console output to
// Runway's Console tab; the browser's own console still gets it too.
(function() {
  var MAX_BATCH = 200, MAX_TEXT = 5000, MAX_ITEMS = 50, MAX_DEPTH = 4;
  var queue = [], dropped = 0, timer = null;

  function inspect(v, depth, parents) {
    if (typeof v === 'string') return depth ? JSON.stringify(v) : v;
    if (typeof v === 'function') return '[Function ' + (v.name || 'anonymous') + ']';
    if (typeof v === 'bigint') return v + 'n';
    if (v === null || typeof v !== 'object') return String(v);
    if (v instanceof Error) return v.name + ': ' + v.message;
    if (v instanceof Date) return isNaN(v) ? 'Invalid Date' : v.toISOString();
    if (v instanceof RegExp) return String(v);
    if (v instanceof Node) return '<' + v.nodeName.toLowerCase() + '>';
    if (parents.indexOf(v) >= 0) return '[Circular]';
    var isList = Array.isArray(v) || v instanceof Set;
    if (depth >= MAX_DEPTH) return isList ? '[…]' : '{…}';

    var inside = parents.concat([v]);
    function show(x) { return inspect(x, depth + 1, inside); }
    var items;
    if (isList) items = Array.from(v).slice(0, MAX_ITEMS).map(show);
    else if (v instanceof Map) items = Array.from(v).slice(0, MAX_ITEMS).map(function(e){ return show(e[0]) + ' => ' + show(e[1]); });
    else items = Object.keys(v).slice(0, MAX_ITEMS).map(function(k) {
      try { return k + ': ' + show(v[k]); } catch (e) { return k + ': [Error reading value]'; }
    });
    var size = isList || v instanceof Map ? (v.length === undefined ? v.size : v.length) : Object.keys(v).length;
    if (size > MAX_ITEMS) items.push('… ' + (size - MAX_ITEMS) + ' more');

    var name = v.constructor && v.constructor !== Object && v.constructor !== Array ? v.constructor.name + ' ' : '';
    return name + (isList ? '[' + items.join(', ') + ']' : items.length ? '{ ' + items.join(', ') + ' }' : '{}');
  }

  function format(args) {
    args = Array.from(args);
    // console.log('%s is %d', …) placeholders, which React's warnings use
    if (typeof args[0] === 'string') {
      var text = args.shift().replace(/%[sdifoOc%]/g, function(m) {
        if (m === '%%') return '%';
        if (!args.length) return m;
        var value = args.shift();
        return m === '%c' ? '' : inspect(value, 0, []);
      });
      args.unshift(text);
    }
    return args.map(function(a){ return inspect(a, 0, []); }).join(' ').slice(0, MAX_TEXT);
  }

  // Sent in batches, so logging in a loop can't freeze Runway
  function flush() {
    timer = null;
    if (dropped) queue.push({ level:'warn', text:'… ' + dropped + ' more messages not shown' });
    window.parent.postMessage({ type:'runway-console', entries:queue }, '*');
    queue = []; dropped = 0;
  }

  window.__runwayLog = function(level, args) {
    if (queue.length >= MAX_BATCH) dropped++;
    else {
      var text;
      try { text = format(args); } catch (e) { text = '[Could not display this value]'; }
      queue.push({ level:level, text:text });
    }
    if (!timer) timer = setTimeout(flush, 50);
  };

  ['log', 'info', 'debug', 'warn', 'error'].forEach(function(level) {
    var original = console[level];
    console[level] = function() {
      original.apply(console, arguments);
      window.__runwayLog(level, arguments);
    };
  });

  // The app just (re)started: clear what the previous run printed
  window.parent.postMessage({ type:'runway-console', reset:true, entries:[] }, '*');
})();
