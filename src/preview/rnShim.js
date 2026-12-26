// Stand-in for react-native (plus safe-area, AsyncStorage, svg and vector-icons)
// built on plain DOM elements. Loaded as text and run inside the preview iframe,
// so it can't import anything: React comes from window.React.
// Anything exported here should also be typed in src/editor/types.
(function(){
  var R = window.React;
  var h = R.createElement;

  function css(rnStyle) {
    if (!rnStyle) return {};
    var st = Object.assign({}, rnStyle);
    if (Array.isArray(st.transform)) {
      st.transform = st.transform.map(function(t) {
        var k = Object.keys(t)[0], v = t[k];
        return k + '(' + (typeof v === 'number' && /^(translate|perspective)/.test(k) ? v + 'px' : v) + ')';
      }).join(' ');
    }
    if (typeof st.lineHeight === 'number') st.lineHeight = st.lineHeight + 'px';
    if (st.borderWidth != null && !st.borderStyle) st.borderStyle = 'solid';
    if (st.borderTopWidth != null && !st.borderTopStyle) st.borderTopStyle = 'solid';
    if (st.borderBottomWidth != null && !st.borderBottomStyle) st.borderBottomStyle = 'solid';
    if (st.borderLeftWidth != null && !st.borderLeftStyle) st.borderLeftStyle = 'solid';
    if (st.borderRightWidth != null && !st.borderRightStyle) st.borderRightStyle = 'solid';
    // RN-only shorthands; a specific side (paddingLeft) wins, then these, then padding
    ['padding','margin'].forEach(function(prop) {
      [['Left','Horizontal'],['Right','Horizontal'],['Top','Vertical'],['Bottom','Vertical']].forEach(function(pair) {
        var key = prop + pair[0], axis = st[prop + pair[1]];
        var v = st[key] != null ? st[key] : axis;
        delete st[key]; // re-add last so the plain shorthand can't override it
        if (v != null) st[key] = v;
      });
      delete st[prop + 'Horizontal']; delete st[prop + 'Vertical'];
    });
    if (st.flex === 1 || st.flex === '1') { st.minWidth = st.minWidth || 0; st.minHeight = st.minHeight || 0; }
    return st;
  }

  // RN styles may be nested arrays with falsy entries: [a, cond && b]
  function flat(style) { return Array.isArray(style) ? Object.assign.apply(Object, [{}].concat(style.map(flat))) : (style || {}); }
  function s(base, extra) { return css(Object.assign({}, base, flat(extra))); }

  var InsideText = R.createContext(false);

  // ── Shared behaviour ────────────────────────────────────
  // Stops the click that browsers send after a drag or long press
  function swallowNextClick() {
    function stop(e) { e.stopPropagation(); e.preventDefault(); }
    window.addEventListener('click', stop, { capture:true, once:true });
    setTimeout(function(){ window.removeEventListener('click', stop, true); }, 50);
  }

  // Points several refs at one element
  function mergeRefs() {
    var refs = arguments;
    return function(el) { for (var i = 0; i < refs.length; i++) { var r = refs[i]; if (typeof r === 'function') r(el); else if (r) r.current = el; } };
  }

  function useLayout(ref, onLayout) {
    var latest = R.useRef(onLayout); latest.current = onLayout;
    R.useEffect(function() {
      if (!onLayout || !ref.current) return;
      var el = ref.current;
      var observer = new ResizeObserver(function() {
        latest.current({ nativeEvent:{ layout:{ x:el.offsetLeft, y:el.offsetTop, width:el.offsetWidth, height:el.offsetHeight } } });
      });
      observer.observe(el);
      return function(){ observer.disconnect(); };
    }, [!!onLayout]);
  }

  // Press, long press and pressed state, for Pressable and the Touchables
  function usePress(p) {
    var [down, setDown] = R.useState(false);
    var timer = R.useRef(null);
    R.useEffect(function(){ return function(){ clearTimeout(timer.current); }; }, []);
    function release() {
      clearTimeout(timer.current);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      setDown(false);
      if (p.onPressOut) p.onPressOut();
    }
    return { down:down, handlers:{
      onClick:p.disabled ? undefined : p.onPress,
      onPointerDown:function(e) {
        if (p.onPointerDown) p.onPointerDown(e); // from PanResponder
        if (p.disabled || e.button) return;
        setDown(true);
        if (p.onPressIn) p.onPressIn();
        window.addEventListener('pointerup', release);
        window.addEventListener('pointercancel', release);
        if (p.onLongPress) timer.current = setTimeout(function() {
          p.onLongPress();
          window.addEventListener('pointerup', swallowNextClick, { once:true });
        }, p.delayLongPress || 500);
      },
      // Moving away cancels a pending long press
      onPointerLeave:function(){ clearTimeout(timer.current); },
    } };
  }

  // Pull-to-refresh: drag down from the top of a list
  function usePull(ref, onRefresh, refreshing) {
    var latest = R.useRef(null); latest.current = refreshing ? null : onRefresh;
    R.useEffect(function() {
      var el = ref.current;
      if (!onRefresh || !el) return;
      function start(e) {
        if (el.scrollTop > 0 || e.button) return;
        function end(up) {
          window.removeEventListener('pointerup', end);
          window.removeEventListener('pointercancel', end);
          if (up.type === 'pointerup' && up.clientY - e.clientY > 60 && el.scrollTop <= 0 && latest.current) { swallowNextClick(); latest.current(); }
        }
        window.addEventListener('pointerup', end);
        window.addEventListener('pointercancel', end);
      }
      el.addEventListener('pointerdown', start);
      return function(){ el.removeEventListener('pointerdown', start); };
    }, [!!onRefresh]);
    return refreshing ? h('div', { key:'refresh', style:{ display:'flex', justifyContent:'center', padding:12, flexShrink:0 } }, h(ActivityIndicator)) : null;
  }

  // testID and accessibility props as HTML attributes, for screen readers and tests
  var ROLES = { header:'heading', image:'img', imagebutton:'button', adjustable:'slider', togglebutton:'button', none:undefined };
  function a11y(p) {
    var state = p.accessibilityState || {}, role = p.accessibilityRole || p.role;
    return {
      'data-testid':p.testID, 'aria-label':p.accessibilityLabel || p['aria-label'], role:role in ROLES ? ROLES[role] : role,
      'aria-disabled':state.disabled, 'aria-checked':state.checked, 'aria-selected':state.selected, 'aria-expanded':state.expanded, 'aria-busy':state.busy,
    };
  }

  // ── Components ──────────────────────────────────────────
  var View = R.forwardRef(function View(p, ref) {
    var own = R.useRef(null);
    useLayout(own, p.onLayout);
    var st = s({ display:'flex', flexDirection:'column', flexShrink:0, boxSizing:'border-box', position:'relative' }, p.style);
    if (p.onPointerDown) st.touchAction = 'none'; // has a PanResponder: don't scroll instead
    if (p.pointerEvents === 'none') st.pointerEvents = 'none';
    return h('div', Object.assign(a11y(p), { ref:mergeRefs(own, ref), style:st, onClick:p.onPress||p.onClick, onPointerDown:p.onPointerDown, className:p.className }), p.children);
  });
  var Text = R.forwardRef(function Text(p, ref) {
    var st = s({ fontFamily:'inherit', fontSize:14, boxSizing:'border-box', display:'inline-block', maxWidth:'100%', wordBreak:'break-word', overflowWrap:'break-word', verticalAlign:'top' }, p.style);
    // Text inside Text flows inline, so a highlighted word stays in its sentence
    var nested = R.useContext(InsideText);
    if (nested && !(flat(p.style).display)) { st.display = 'inline'; ['fontSize','fontFamily'].forEach(function(k){ if (flat(p.style)[k] == null) st[k] = 'inherit'; }); }
    if (p.numberOfLines) Object.assign(st, { display:'-webkit-box', WebkitLineClamp:p.numberOfLines, WebkitBoxOrient:'vertical', overflow:'hidden' });
    if (p.onPress) st.cursor = 'pointer';
    return h(InsideText.Provider, { value:true }, h('span', Object.assign(a11y(p), { ref:ref, style:st, onClick:p.onPress }), p.children));
  });
  var ScrollView = R.forwardRef(function ScrollView(p, ref) {
    var horiz = p.horizontal, el = R.useRef(null);
    var control = p.refreshControl && p.refreshControl.props || {};
    var spinner = usePull(el, control.onRefresh, control.refreshing);
    R.useImperativeHandle(ref, function() {
      return {
        scrollTo:function(o){ o = o || {}; el.current.scrollTo({ left:o.x || 0, top:o.y || 0, behavior:o.animated === false ? 'auto' : 'smooth' }); },
        scrollToEnd:function(o){ var n = el.current; n.scrollTo({ left:n.scrollWidth, top:n.scrollHeight, behavior:o && o.animated === false ? 'auto' : 'smooth' }); },
      };
    }, []);
    var st = s({ overflowY:horiz?'hidden':'auto', overflowX:horiz?'auto':'hidden', display:'flex', flexDirection:horiz?'row':'column', boxSizing:'border-box', flex:1, WebkitOverflowScrolling:'touch' }, p.style);
    if (p.scrollEnabled === false) st.overflowX = st.overflowY = 'hidden';
    if (p.pagingEnabled) { st.scrollSnapType = (horiz ? 'x' : 'y') + ' mandatory'; }
    var inner = s({ display:'flex', flexDirection:horiz?'row':'column', boxSizing:'border-box', minHeight:horiz?undefined:'100%', flexShrink:0 }, p.contentContainerStyle);
    var children = p.pagingEnabled ? R.Children.map(p.children, function(c){ return h('div', { style:{ scrollSnapAlign:'start', flexShrink:0, display:'flex' } }, c); }) : p.children;
    return h('div', Object.assign(a11y(p), { ref:el, style:st, onScroll:p.onScroll && function(){ p.onScroll(scrollEvent(el.current)); } }), spinner, h('div', { style:inner }, children));
  });
  function scrollEvent(el) {
    return { nativeEvent:{ contentOffset:{ x:el.scrollLeft, y:el.scrollTop }, contentSize:{ width:el.scrollWidth, height:el.scrollHeight }, layoutMeasurement:{ width:el.clientWidth, height:el.clientHeight } } };
  }
  var Pressable = R.forwardRef(function Pressable(p, ref) {
    var [hov, setHov] = R.useState(false);
    var press = usePress(p);
    var state = { pressed:press.down, hovered:hov };
    var rawStyle = typeof p.style === 'function' ? p.style(state) : p.style;
    var st = s({ cursor:'pointer', display:'flex', flexDirection:'column', flexShrink:0, boxSizing:'border-box', position:'relative', userSelect:'none', WebkitUserSelect:'none' }, rawStyle);
    if (p.onPointerDown) st.touchAction = 'none';
    return h('div', Object.assign(a11y(p), { ref:ref, style:st }, press.handlers, {
      onPointerEnter:function(){ setHov(true); },
      onPointerLeave:function(){ setHov(false); press.handlers.onPointerLeave(); },
    }), typeof p.children === 'function' ? p.children(state) : p.children);
  });
  var TouchableOpacity = R.forwardRef(function TouchableOpacity(p, ref) {
    var press = usePress(p);
    var st = s({ cursor:'pointer', display:'flex', flexDirection:'column', flexShrink:0, boxSizing:'border-box', position:'relative', userSelect:'none', WebkitUserSelect:'none' }, p.style);
    if (press.down) st.opacity = p.activeOpacity == null ? 0.2 : p.activeOpacity;
    if (p.onPointerDown) st.touchAction = 'none';
    return h('div', Object.assign(a11y(p), { ref:ref, style:st }, press.handlers), p.children);
  });
  function Button(p) {
    return h(TouchableOpacity, { onPress:p.onPress, disabled:p.disabled, testID:p.testID, accessibilityRole:'button', accessibilityLabel:p.accessibilityLabel },
      h(Text, { style:{ color:p.disabled ? '#8e8e93' : p.color || '#0a84ff', fontSize:18, textAlign:'center', padding:8 } }, p.title));
  }
  function Image(p) {
    var st = s({ objectFit:p.resizeMode||'cover', display:'block', boxSizing:'border-box' }, p.style);
    return h('img', { 'data-testid':p.testID, src:p.source&&p.source.uri||p.source, style:st, alt:p.accessibilityLabel||'', draggable:false, loading:'lazy',
      onLoad:function(){ if (p.onLoad) p.onLoad(); if (p.onLoadEnd) p.onLoadEnd(); },
      onError:function(e){ if (p.onError) p.onError(e); if (p.onLoadEnd) p.onLoadEnd(); } });
  }
  var TextInput = R.forwardRef(function TextInput(p, ref) {
    var el = R.useRef(null);
    R.useImperativeHandle(ref, function() {
      return {
        focus:function(){ el.current.focus(); }, blur:function(){ el.current.blur(); },
        isFocused:function(){ return document.activeElement === el.current; },
        clear:function(){ if (p.onChangeText) p.onChangeText(''); if (p.value === undefined) el.current.value = ''; },
      };
    });
    var st = s({ fontFamily:'inherit', boxSizing:'border-box', border:'none', outline:'none', background:'transparent', minWidth:0 }, p.style);
    return h(p.multiline ? 'textarea' : 'input', {
      ref:el, style:st, value:p.value, defaultValue:p.defaultValue, placeholder:p.placeholder, 'data-testid':p.testID, 'aria-label':p.accessibilityLabel,
      type:p.multiline ? undefined : p.secureTextEntry ? 'password' : 'text',
      inputMode:{ numeric:'numeric', 'number-pad':'numeric', 'decimal-pad':'decimal', 'email-address':'email', 'phone-pad':'tel', url:'url' }[p.keyboardType],
      maxLength:p.maxLength, readOnly:p.editable === false, autoFocus:p.autoFocus,
      onFocus:function(){ if (p.selectTextOnFocus) el.current.select(); if (p.onFocus) p.onFocus(); }, onBlur:p.onBlur,
      onChange:function(e){ if(p.onChangeText) p.onChangeText(e.target.value); },
      onKeyDown:function(e) {
        if (p.onKeyPress) p.onKeyPress({ nativeEvent:{ key:e.key } });
        if (e.key==='Enter' && !p.multiline && p.onSubmitEditing) p.onSubmitEditing({ nativeEvent:{ text:e.target.value } });
      },
    });
  });
  function ActivityIndicator(p) {
    var size = p.size==='large'?36:20;
    var color = p.color||'#7cf7c9';
    return h('div', { style:{ width:size, height:size, borderRadius:'50%', border:'3px solid transparent', borderTopColor:color, animation:'rn-spin 0.8s linear infinite' } });
  }
  // A slot prop (ListHeaderComponent…) may be a component or a ready element
  function slot(C) { return !C ? null : R.isValidElement(C) ? C : h(C); }
  var FlatList = R.forwardRef(function FlatList(p, handle) {
    var data = p.data || [], cols = p.numColumns || 1;
    var ref = R.useRef(null), endFor = R.useRef(-1);
    var control = p.refreshControl && p.refreshControl.props || p;
    var spinner = usePull(ref, control.onRefresh, control.refreshing);
    R.useImperativeHandle(handle, function() {
      function go(top, o) { ref.current.scrollTo(Object.assign({ behavior:o && o.animated === false ? 'auto' : 'smooth' }, p.horizontal ? { left:top } : { top:top })); }
      return {
        // An inverted list ends at its oldest item, which is a negative offset here
        scrollToEnd:function(o){ var n = ref.current, size = p.horizontal ? n.scrollWidth : n.scrollHeight; go(p.inverted ? -size : size, o); },
        scrollToOffset:function(o){ go(p.inverted ? -o.offset : o.offset, o); },
        scrollToIndex:function(o) {
          var cell = ref.current.querySelectorAll(':scope > [data-list] > [data-row]')[Math.floor(o.index / cols)];
          if (cell) cell.scrollIntoView({ block:'start', inline:'start', behavior:o.animated === false ? 'auto' : 'smooth' });
        },
      };
    }, [p.inverted, p.horizontal, cols]);
    // Fires once per data length, like React Native, so a slow fetch isn't repeated
    function checkEnd() {
      var el = ref.current;
      if (!el || !p.onEndReached || !data.length || endFor.current === data.length) return;
      var size = p.horizontal ? el.clientWidth : el.clientHeight;
      var left = p.horizontal ? el.scrollWidth - Math.abs(el.scrollLeft) - size : el.scrollHeight - Math.abs(el.scrollTop) - size;
      if (left <= size * (p.onEndReachedThreshold == null ? 0.5 : p.onEndReachedThreshold)) { endFor.current = data.length; p.onEndReached({ distanceFromEnd:left }); }
    }
    R.useEffect(checkEnd, [data.length]);
    var cells = data.map(function(item, i) {
      var key = p.keyExtractor ? p.keyExtractor(item, i) : item && item.key != null ? item.key : i;
      // Grid items sit directly in their row, so flex:1 shares it equally
      if (cols > 1) return h(R.Fragment, { key:key }, p.renderItem({ item:item, index:i, separators:{} }));
      return h('div', { key:key, 'data-row':'', style:{ display:'flex', flexDirection:p.horizontal ? 'row' : 'column', flexShrink:0 } }, p.renderItem({ item:item, index:i, separators:{} }), i < data.length - 1 ? slot(p.ItemSeparatorComponent) : null);
    });
    if (cols > 1) {
      var rows = [];
      for (var i = 0; i < cells.length; i += cols) rows.push(h('div', { key:'row' + i, 'data-row':'', style:s({ display:'flex', flexDirection:'row' }, p.columnWrapperStyle) }, cells.slice(i, i + cols)));
      cells = rows;
    }
    // column-reverse keeps an inverted list pinned to its newest item
    var dir = (p.horizontal ? 'row' : 'column') + (p.inverted ? '-reverse' : '');
    var outer = s({ overflowY:p.horizontal?'hidden':'auto', overflowX:p.horizontal?'auto':'hidden', display:'flex', flexDirection:dir, flex:1, boxSizing:'border-box' }, p.style);
    var inner = s({ display:'flex', flexDirection:dir, flexShrink:0, boxSizing:'border-box' }, p.contentContainerStyle);
    if (p.scrollEnabled === false) outer.overflowX = outer.overflowY = 'hidden';
    function onScroll() { checkEnd(); if (p.onScroll) p.onScroll(scrollEvent(ref.current)); }
    return h('div', Object.assign(a11y(p), { ref:ref, style:outer, onScroll:onScroll }), spinner, h('div', { style:inner, 'data-list':'' },
      slot(p.ListHeaderComponent), data.length ? cells : slot(p.ListEmptyComponent), slot(p.ListFooterComponent)));
  });
  function SectionList(p) {
    var rows = [];
    (p.sections || []).forEach(function(section, si) {
      if (p.renderSectionHeader) rows.push({ key:'s' + si, el:p.renderSectionHeader({ section:section }) });
      section.data.forEach(function(item, i) {
        rows.push({ key:si + ':' + (p.keyExtractor ? p.keyExtractor(item, i) : i), el:(section.renderItem || p.renderItem)({ item:item, index:i, section:section }) });
      });
    });
    return h(FlatList, Object.assign({}, p, { data:rows, keyExtractor:function(r){ return r.key; }, renderItem:function(r){ return r.item.el; } }));
  }
  function Switch(p) {
    return h('input', { 'data-testid':p.testID, 'aria-label':p.accessibilityLabel, type:'checkbox', role:'switch', checked:!!p.value, disabled:p.disabled, style:s({ width:40, height:22, accentColor:p.trackColor && p.trackColor.true || '#34c759' }, p.style), onChange:function(e){ if(p.onValueChange) p.onValueChange(e.target.checked); } });
  }
  function ImageBackground(p) {
    var uri = p.source && p.source.uri || p.source;
    return h(View, { style:[{ backgroundImage:'url("' + uri + '")', backgroundSize:p.resizeMode || 'cover', backgroundPosition:'center' }, p.style] }, p.children);
  }
  function StatusBar() { return null; }
  function KeyboardAvoidingView(p) { return h(View, p, p.children); }
  // Covers the screen; children fill it, and lay out from the top as in React Native
  function Modal(p) {
    if (!p.visible) return null;
    return h('div', { style:{ position:'fixed', inset:0, zIndex:9999, background:p.transparent ? 'transparent' : '#fff', display:'flex', flexDirection:'column', alignItems:'stretch' } }, p.children);
  }
  function RefreshControl() { return null; } // read by ScrollView and FlatList

  // ── react-native-safe-area-context shim ─────────────────
  // Fixed insets approximating a notched phone so SafeAreaView content
  // doesn't render underneath the mock status bar / dynamic island overlay.
  var SAFE_AREA_INSETS = { top:47, right:0, bottom:20, left:0 };
  function SafeAreaProvider(p) { return h(View, { style:{ flex:1 } }, p.children); }
  function SafeAreaView(p) {
    var edges = p.edges || ['top','right','bottom','left'];
    var st = s({ display:'flex', flexDirection:'column', flex:1, boxSizing:'border-box' }, p.style);
    // Insets add to the app's own padding, as on a device
    edges.forEach(function(edge) {
      var key = 'padding' + edge[0].toUpperCase() + edge.slice(1);
      var own = st[key] != null ? st[key] : (st.padding || 0);
      delete st[key]; // re-add last so a padding shorthand can't override it
      st[key] = 'calc(' + (typeof own === 'number' ? own + 'px' : own) + ' + ' + SAFE_AREA_INSETS[edge] + 'px)';
    });
    return h('div', { style:st }, p.children);
  }
  function useSafeAreaInsets() { return SAFE_AREA_INSETS; }
  function useSafeAreaFrame() { return { x:0, y:0, width:window.innerWidth, height:window.innerHeight }; }
  var SafeAreaInsetsContext = R.createContext(SAFE_AREA_INSETS);
  window.ReactNativeSafeArea = {
    __esModule:true,
    SafeAreaProvider:SafeAreaProvider, SafeAreaView:SafeAreaView,
    useSafeAreaInsets:useSafeAreaInsets, useSafeAreaFrame:useSafeAreaFrame,
    SafeAreaInsetsContext:SafeAreaInsetsContext,
    initialWindowMetrics:{ insets:SAFE_AREA_INSETS, frame:{ x:0, y:0, width:window.innerWidth, height:window.innerHeight } },
  };

  var FILL = { position:'absolute', top:0, left:0, right:0, bottom:0 };
  var StyleSheet = { create:function(s){ return s; }, flatten:flat, hairlineWidth:1, absoluteFill:FILL, absoluteFillObject:FILL };
  var Platform = { OS:'web', Version:1, select:function(o){ return o.web||o.default||o.ios||o.android; } };
  var Dimensions = { get:function(dim){ return dim==='window'||dim==='screen'?{ width:window.innerWidth, height:window.innerHeight, scale:1, fontScale:1 }:{}; }, addEventListener:function(){ return { remove:function(){} }; } };
  // ── Animated ────────────────────────────────────────────
  // A node has get() for its current value and subscribe(fn) for changes.
  function isNode(x) { return !!x && typeof x.subscribe === 'function' && typeof x.get === 'function'; }
  function numberOf(x) { return isNode(x) ? x.get() : x; }

  // Node calculated from other nodes
  function derive(parents, compute) {
    var node = {
      get:function(){ return compute.apply(null, parents.map(numberOf)); },
      subscribe:function(fn) {
        var offs = parents.filter(isNode).map(function(p){ return p.subscribe(fn); });
        return function(){ offs.forEach(function(off){ off(); }); };
      },
      interpolate:function(config){ return derive([node], interpolator(config)); },
    };
    return node;
  }

  // Maps a number between ranges. Outputs may be numbers, or strings such as '45deg' or '#ff0000'.
  function interpolator(config) {
    var input = config.inputRange, NUM = /-?\d*\.?\d+/g;
    var output = config.outputRange.map(function(o) {
      if (typeof o !== 'string' || o[0] !== '#') return o;
      var hex = o.length === 4 ? o.replace(/[^#]/g, '$&$&') : o;
      return 'rgba(' + [1, 3, 5].map(function(i){ return parseInt(hex.substr(i, 2), 16); }).join(', ') + ', 1)';
    });
    function edge(side) { return config['extrapolate' + side] || config.extrapolate || 'extend'; }
    return function(x) {
      var last = input.length - 1, i = 0;
      while (i < last - 1 && x > input[i + 1]) i++;
      if ((x < input[0] && edge('Left') === 'clamp')) x = input[0];
      if ((x > input[last] && edge('Right') === 'clamp')) x = input[last];
      var span = input[i + 1] - input[i], t = span ? (x - input[i]) / span : 1;
      if (config.easing) t = config.easing(t);
      if (typeof output[i] === 'number') return output[i] + (output[i + 1] - output[i]) * t;
      var to = output[i + 1].match(NUM), n = 0;
      return output[i].replace(NUM, function(from){ var b = +to[n++]; return +from + (b - from) * t; });
    };
  }

  function AnimatedValue(value) { this._value = value; this._offset = 0; this._subs = new Set(); this._listeners = {}; this._running = null; }
  AnimatedValue.prototype = {
    get:function(){ return this._value + this._offset; },
    subscribe:function(fn){ var subs = this._subs; subs.add(fn); return function(){ subs.delete(fn); }; },
    _update:function(v) {
      this._value = v;
      this._subs.forEach(function(fn){ fn(); });
      for (var id in this._listeners) this._listeners[id]({ value:this.get() });
    },
    setValue:function(v){ this.stopAnimation(); this._update(v); },
    setOffset:function(o){ this._offset = o; },
    flattenOffset:function(){ this._value += this._offset; this._offset = 0; },
    extractOffset:function(){ this._offset += this._value; this._value = 0; },
    addListener:function(fn){ var id = String(++listenerId); this._listeners[id] = fn; return id; },
    removeListener:function(id){ delete this._listeners[id]; },
    removeAllListeners:function(){ this._listeners = {}; },
    stopAnimation:function(fn){ if (this._running) this._running.stop(); if (fn) fn(this.get()); },
    resetAnimation:function(fn){ this.stopAnimation(fn); },
    interpolate:function(config){ return derive([this], interpolator(config)); },
  };
  var listenerId = 0;

  function AnimatedXY(v) { v = v || { x:0, y:0 }; this.x = new AnimatedValue(v.x); this.y = new AnimatedValue(v.y); }
  AnimatedXY.prototype = {
    getTranslateTransform:function(){ return [{ translateX:this.x }, { translateY:this.y }]; },
    getLayout:function(){ return { left:this.x, top:this.y }; },
  };
  ['setOffset','setValue'].forEach(function(m){ AnimatedXY.prototype[m] = function(v){ this.x[m](v.x); this.y[m](v.y); }; });
  ['flattenOffset','extractOffset','stopAnimation'].forEach(function(m){ AnimatedXY.prototype[m] = function(){ this.x[m](); this.y[m](); }; });

  // Runs step(elapsedMs, startValue) each frame until it returns true
  function animate(value, delay, makeStep) {
    var from = null;
    return {
      start:function(done) {
        value.stopAnimation();
        if (from === null) from = value._value;
        var step = makeStep(value._value), begin = null, frame;
        var run = { stop:function(){ finish(false); } };
        function finish(finished) {
          if (value._running !== run) return;
          cancelAnimationFrame(frame);
          value._running = null;
          if (done) done({ finished:finished });
        }
        function tick(now) {
          if (begin === null) begin = now + (delay || 0);
          if (now >= begin && step(now - begin, value)) finish(true);
          if (value._running === run) frame = requestAnimationFrame(tick);
        }
        value._running = run;
        frame = requestAnimationFrame(tick);
      },
      stop:function(){ value.stopAnimation(); },
      reset:function(){ value.stopAnimation(); if (from !== null) value._update(from); },
    };
  }

  // Lets timing/spring/decay also take a ValueXY, by animating both axes together
  function forXY(run) {
    return function(value, config) {
      if (!(value instanceof AnimatedXY)) return run(value, config);
      return parallel(['x','y'].map(function(axis) {
        var c = Object.assign({}, config);
        ['toValue','velocity'].forEach(function(k){ if (c[k] && c[k][axis] !== undefined) c[k] = c[k][axis]; });
        return run(value[axis], c);
      }));
    };
  }
  var timing = forXY(function(value, c) {
    var duration = c.duration == null ? 500 : c.duration, easing = c.easing || Easing.inOut(Easing.ease);
    return animate(value, c.delay, function(from) {
      return function(ms) {
        var t = duration ? Math.min(ms / duration, 1) : 1, to = numberOf(c.toValue);
        value._update(t === 1 ? to : from + (to - from) * easing(t));
        return t === 1;
      };
    });
  });
  var spring = forXY(function(value, c) {
    // tension/friction are converted the way React Native does it
    var k = c.stiffness || (c.tension == null ? 230.2 : (c.tension - 30) * 3.62 + 194);
    var d = c.damping || (c.friction == null ? 22 : (c.friction - 8) * 3 + 25), mass = c.mass || 1;
    return animate(value, c.delay, function(x) {
      var v = c.velocity || 0, last = 0;
      return function(ms) {
        var to = numberOf(c.toValue);
        for (var left = Math.min(ms - last, 64); left > 0; left -= 4) { v += (-k * (x - to) - d * v) / mass * 0.004; x += v * 0.004; }
        last = ms;
        var rest = Math.abs(v) < 0.01 && Math.abs(x - to) < 0.001;
        value._update(rest ? to : x);
        return rest;
      };
    });
  });
  var decay = forXY(function(value, c) {
    var k = 1 - (c.deceleration || 0.998);
    return animate(value, c.delay, function(from) {
      return function(ms) {
        value._update(from + c.velocity / k * (1 - Math.exp(-k * ms)));
        return Math.abs(c.velocity * Math.exp(-k * ms)) < 0.01;
      };
    });
  });
  function sequence(list) {
    var current = null, stopped;
    return {
      start:function(done) {
        stopped = false;
        (function next(i) {
          if (i === list.length || stopped) { current = null; if (done) done({ finished:!stopped }); return; }
          current = list[i];
          current.start(function(r){ if (!r.finished) stopped = true; next(i + 1); });
        })(0);
      },
      stop:function(){ stopped = true; if (current) current.stop(); },
      reset:function(){ list.slice().reverse().forEach(function(a){ a.reset(); }); },
    };
  }
  function parallel(list) {
    return {
      start:function(done) {
        var left = list.length, ok = true;
        if (!left && done) done({ finished:true });
        list.forEach(function(a){ a.start(function(r){ ok = ok && r.finished; if (!--left && done) done({ finished:ok }); }); });
      },
      stop:function(){ list.forEach(function(a){ a.stop(); }); },
      reset:function(){ list.forEach(function(a){ a.reset(); }); },
    };
  }
  function delay(ms) { return timing(new AnimatedValue(0), { toValue:0, duration:0, delay:ms }); }
  function loop(animation, config) {
    var limit = config && config.iterations != null ? config.iterations : -1, stopped;
    return {
      start:function(done) {
        stopped = false;
        (function again(n) {
          if (stopped || n === limit) { if (done) done({ finished:!stopped }); return; }
          if (n) animation.reset();
          animation.start(function(r){ if (!r.finished) stopped = true; again(n + 1); });
        })(0);
      },
      stop:function(){ stopped = true; animation.stop(); },
      reset:function(){ animation.reset(); },
    };
  }

  // Re-renders the component whenever an animated value in its style changes
  function createAnimatedComponent(Component) {
    return R.forwardRef(function(p, ref) {
      var refresh = R.useReducer(function(n){ return n + 1; }, 0)[1];
      var nodes = [];
      function resolve(v) {
        if (isNode(v)) { nodes.push(v); return v.get(); }
        if (Array.isArray(v)) return v.map(resolve);
        if (v && Object.getPrototypeOf(v) === Object.prototype) { var out = {}; for (var k in v) out[k] = resolve(v[k]); return out; }
        return v;
      }
      var style = resolve(flat(p.style));
      R.useLayoutEffect(function() {
        var offs = nodes.map(function(n){ return n.subscribe(refresh); });
        return function(){ offs.forEach(function(off){ off(); }); };
      });
      return h(Component, Object.assign({}, p, { style:style, ref:ref }));
    });
  }

  // Animated.event([null, { dx: pan.x }]) → a handler that copies event fields into values
  function animatedEvent(mapping, config) {
    function copy(map, data) {
      if (map instanceof AnimatedValue) map.setValue(data);
      else if (map && data) for (var k in map) copy(map[k], data[k]);
    }
    return function() {
      var args = arguments;
      mapping.forEach(function(m, i){ copy(m, args[i]); });
      if (config && config.listener) config.listener.apply(null, args);
    };
  }

  var Easing = {
    linear:function(t){ return t; }, quad:function(t){ return t * t; }, cubic:function(t){ return t * t * t; },
    ease:function(t){ return cubicBezier(0.42, 0, 1, 1)(t); },
    sin:function(t){ return 1 - Math.cos(t * Math.PI / 2); }, exp:function(t){ return t ? Math.pow(2, 10 * (t - 1)) : 0; },
    circle:function(t){ return 1 - Math.sqrt(1 - t * t); }, poly:function(n){ return function(t){ return Math.pow(t, n); }; },
    back:function(s){ s = s == null ? 1.70158 : s; return function(t){ return t * t * ((s + 1) * t - s); }; },
    elastic:function(b){ var p = (b == null ? 1 : b) * Math.PI; return function(t){ return 1 - Math.pow(Math.cos(t * Math.PI / 2), 3) * Math.cos(t * p); }; },
    bounce:function(t) {
      if (t < 1 / 2.75) return 7.5625 * t * t;
      if (t < 2 / 2.75) { t -= 1.5 / 2.75; return 7.5625 * t * t + 0.75; }
      if (t < 2.5 / 2.75) { t -= 2.25 / 2.75; return 7.5625 * t * t + 0.9375; }
      t -= 2.625 / 2.75; return 7.5625 * t * t + 0.984375;
    },
    bezier:cubicBezier,
    in:function(e){ return e; }, out:function(e){ return function(t){ return 1 - e(1 - t); }; },
    inOut:function(e){ return function(t){ return t < 0.5 ? e(t * 2) / 2 : 1 - e((1 - t) * 2) / 2; }; },
  };
  function cubicBezier(x1, y1, x2, y2) {
    function at(a, b, t) { return 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t; }
    return function(x) {
      if (x <= 0 || x >= 1) return x;
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 20; i++) { t = (lo + hi) / 2; if (at(x1, x2, t) < x) lo = t; else hi = t; }
      return at(y1, y2, t);
    };
  }

  var Animated = {
    Value:AnimatedValue, ValueXY:AnimatedXY, createAnimatedComponent:createAnimatedComponent, event:animatedEvent,
    View:createAnimatedComponent(View), Text:createAnimatedComponent(Text), Image:createAnimatedComponent(Image),
    ScrollView:createAnimatedComponent(ScrollView), FlatList:createAnimatedComponent(FlatList),
    timing:timing, spring:spring, decay:decay, delay:delay, sequence:sequence, parallel:parallel, loop:loop,
    stagger:function(ms, list){ return parallel(list.map(function(a, i){ return sequence([delay(ms * i), a]); })); },
    add:function(a, b){ return derive([a, b], function(x, y){ return x + y; }); },
    subtract:function(a, b){ return derive([a, b], function(x, y){ return x - y; }); },
    multiply:function(a, b){ return derive([a, b], function(x, y){ return x * y; }); },
    divide:function(a, b){ return derive([a, b], function(x, y){ return x / y; }); },
  };

  // ── PanResponder ────────────────────────────────────────
  // Follows the pointer on the whole window once pressed, so a drag can leave the view.
  var PanResponder = { create:function(c) {
    function ask(name, e, g) { return !!(c[name + 'Capture'] && c[name + 'Capture'](e, g)) || !!(c[name] && c[name](e, g)); }
    function call(name, e, g) { if (c[name]) c[name](e, g); }
    function onPointerDown(down) {
      if (down.button) return;
      var g = { stateID:Math.random(), x0:down.clientX, y0:down.clientY, moveX:0, moveY:0, dx:0, dy:0, vx:0, vy:0, numberActiveTouches:1 };
      var active = false, lastTime = performance.now();
      function wrap(e) { return { nativeEvent:{ pageX:e.clientX, pageY:e.clientY, locationX:e.offsetX, locationY:e.offsetY, timestamp:e.timeStamp } }; }
      function grant(e) { active = true; call('onPanResponderGrant', wrap(e), g); }
      if (ask('onStartShouldSetPanResponder', wrap(down), g)) grant(down);
      function move(e) {
        var now = performance.now(), dt = Math.max(now - lastTime, 1), dx = e.clientX - g.x0, dy = e.clientY - g.y0;
        Object.assign(g, { vx:(dx - g.dx) / dt, vy:(dy - g.dy) / dt, dx:dx, dy:dy, moveX:e.clientX, moveY:e.clientY });
        lastTime = now;
        if (!active && ask('onMoveShouldSetPanResponder', wrap(e), g)) grant(e);
        if (active) call('onPanResponderMove', wrap(e), g);
      }
      function end(e) {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', end);
        if (!active) return;
        g.numberActiveTouches = 0;
        if (performance.now() - lastTime > 100) g.vx = g.vy = 0; // held still before letting go
        if (Math.hypot(g.dx, g.dy) > 5) swallowNextClick();
        call(e.type === 'pointerup' ? 'onPanResponderRelease' : 'onPanResponderTerminate', wrap(e), g);
      }
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    }
    return { panHandlers:{ onPointerDown:onPointerDown } };
  } };

  window.ReactNativeWeb = {
    __esModule:true, default:{},
    View:View, Text:Text, ScrollView:ScrollView, FlatList:FlatList, SectionList:SectionList, RefreshControl:RefreshControl, PanResponder:PanResponder, Button:Button,
    Switch:Switch, ImageBackground:ImageBackground,
    Keyboard:{ dismiss:function(){ if(document.activeElement) document.activeElement.blur(); }, addListener:function(){ return { remove:function(){} }; } },
    // shortcut: top inset only, so scroll content runs under the home bar; add 'bottom' if exact iOS insets matter
    SafeAreaView:function(p){ return SafeAreaView(Object.assign({ edges:['top'] }, p)); }, Pressable:Pressable,
    TouchableOpacity:TouchableOpacity, TouchableHighlight:TouchableOpacity,
    TouchableWithoutFeedback:TouchableOpacity,
    Image:Image, TextInput:TextInput, ActivityIndicator:ActivityIndicator,
    KeyboardAvoidingView:KeyboardAvoidingView, Modal:Modal, StatusBar:StatusBar,
    StyleSheet:StyleSheet, Platform:Platform, Dimensions:Dimensions,
    Animated:Animated, Easing:Easing,
    useWindowDimensions:function(){
      var [dim, setDim] = R.useState(Dimensions.get('window'));
      R.useEffect(function(){
        // Folding or switching device resizes the live app
        function onResize(){ setDim(Dimensions.get('window')); }
        window.addEventListener('resize', onResize);
        return function(){ window.removeEventListener('resize', onResize); };
      }, []);
      return dim;
    },
    useColorScheme:function(){ return 'dark'; },
    Alert:{ alert:function(t,m,b){ window.alert(t+(m?'\n'+m:'')); if(b&&b[0]&&b[0].onPress)b[0].onPress(); } },
    Linking:{ openURL:function(u){ window.open(u,'_blank'); }, canOpenURL:function(){ return Promise.resolve(true); } },
  };

  // ── @react-native-async-storage/async-storage shim ──────
  // The preview iframe is sandboxed WITHOUT allow-same-origin (so candidate
  // code can't reach the parent app's storage/cookies), which means the
  // iframe's own window.localStorage throws a SecurityError. Relay each call
  // to the parent via postMessage instead — the parent has real storage and
  // replies with the result, so data still survives the iframe remounting
  // on every keystroke (unlike an in-iframe in-memory fallback would).
  var __storageSeq = 0;
  var __storagePending = {};
  window.addEventListener('message', function(e) {
    if (e.data && e.data.type === 'runway-storage-res' && __storagePending[e.data.id]) {
      __storagePending[e.data.id](e.data.value);
      delete __storagePending[e.data.id];
    }
  });
  function storageCall(op, args) {
    return new Promise(function(resolve) {
      var id = ++__storageSeq;
      __storagePending[id] = resolve;
      window.parent.postMessage({ type:'runway-storage-req', id:id, op:op, args:args }, '*');
    });
  }
  window.AsyncStorageShim = {
    getItem:function(k){ return storageCall('getItem', [k]); },
    setItem:function(k,v){ return storageCall('setItem', [k, v]); },
    removeItem:function(k){ return storageCall('removeItem', [k]); },
    clear:function(){ return storageCall('clear', []); },
    getAllKeys:function(){ return storageCall('getAllKeys', []); },
    multiGet:function(keys){ return storageCall('multiGet', [keys]); },
    multiSet:function(pairs){ return storageCall('multiSet', [pairs]); },
    multiRemove:function(keys){ return storageCall('multiRemove', [keys]); },
  };

  // ── @expo/vector-icons shim — icon fonts can't load in-preview, so render
  // a sized placeholder glyph that still respects size/color/layout props.
  function makeIconSet() {
    return function Icon(p) {
      var size = p.size || 24;
      return h('span', { title:p.name, style:{ display:'inline-flex', alignItems:'center', justifyContent:'center', width:size, height:size, color:p.color||'currentColor', fontSize:Math.round(size*0.55), lineHeight:1, flexShrink:0 } }, '●');
    };
  }
  var iconSetNames = ['Ionicons','MaterialIcons','MaterialCommunityIcons','FontAwesome','FontAwesome5','FontAwesome6','AntDesign','Feather','Entypo','EvilIcons','Fontisto','Foundation','Octicons','SimpleLineIcons','Zocial'];
  window.ExpoVectorIcons = { __esModule:true };
  iconSetNames.forEach(function(nm){ window.ExpoVectorIcons[nm] = makeIconSet(); });
  window.ExpoVectorIcons.default = window.ExpoVectorIcons;

  // ── react-native-svg shim — maps straight onto native SVG elements, which
  // accept the same camelCase prop names RN's svg lib uses (fill, strokeWidth…).
  function svgEl(tag) {
    return function(p) { return h(tag, p, p.children); };
  }
  window.ReactNativeSvg = {
    __esModule:true,
    default:svgEl('svg'), Svg:svgEl('svg'), Circle:svgEl('circle'), Rect:svgEl('rect'),
    Path:svgEl('path'), Line:svgEl('line'), Polygon:svgEl('polygon'), Polyline:svgEl('polyline'),
    Ellipse:svgEl('ellipse'), G:svgEl('g'), Text:svgEl('text'), TSpan:svgEl('tspan'),
    Defs:svgEl('defs'), LinearGradient:svgEl('linearGradient'), RadialGradient:svgEl('radialGradient'),
    Stop:svgEl('stop'), ClipPath:svgEl('clipPath'), Mask:svgEl('mask'), Use:svgEl('use'),
    Symbol:svgEl('symbol'), Image:svgEl('image'),
  };

  var style = document.createElement('style');
  style.textContent = '@keyframes rn-spin { to { transform: rotate(360deg); } }';
  document.head.appendChild(style);
})();
