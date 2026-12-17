(() => {
  'use strict';

  // Keep no per-page index. Only the active editor can have a review in memory.
  const excluded = [
    'code', 'pre', 'kbd', 'samp', 'script', 'style', 'template', '[hidden]',
    '[aria-hidden="true"]', '[contenteditable="false"]', '[spellcheck="false"]',
    '[data-gramatic="off"]', '[data-gramm="false"]', '.monaco-editor',
    '.CodeMirror', '.cm-editor', '.ace_editor', '[role="search"]',
  ].join(',');
  const sensitive = /password|passwd|passcode|pin\b|secret|token|api[-_ ]?key|auth[-_ ]?code|one[-_ ]?time|otp\b|cc-|credit[-_ ]?card|card[-_ ]?(no|number|holder)|cvc|cvv|username|email|iban|routing[-_ ]?number|social[-_ ]?security/i;
  const maxLength = 32768;
  let enabled = false, revision = 0;
  let field, timer, host, shadow, frame, resize;
  let snapshot = '', parts, issues = [], active, composing = false;
  let layer, ui, boxes = [], hoverTimer, leaveTimer, pending, pinned, anchor;

  function eligible(el) {
    if (!el?.isConnected || el.closest(excluded) || el.disabled || el.readOnly) return false;
    if (!(el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && el.type === 'text') ||
          (el.isContentEditable && !el.parentElement?.isContentEditable))) return false;
    if (el.inputMode && !['text', 'none'].includes(el.inputMode)) return false;
    if (getComputedStyle(el).webkitTextSecurity !== 'none') return false;
    if (el.autocomplete === 'off' || el.form?.autocomplete === 'off') return false;
    if (el.labels && Array.from(el.labels).some(label => sensitive.test(label.textContent))) return false;
    const labels = el.getAttribute('aria-labelledby')?.split(/\s+/) || [];
    if (labels.some(id => sensitive.test(document.getElementById(id)?.textContent || ''))) return false;
    return !['autocomplete', 'name', 'id', 'aria-label', 'placeholder'].some(attr =>
      sensitive.test(el.getAttribute(attr) || ''));
  }

  function read(el) {
    if (!el.isContentEditable) {
      return el.value.length <= maxLength ? { text: el.value } : null;
    }
    // Restrict edits to one text node. Never flatten or rewrite the editor's DOM.
    const parts = [];
    let text = '', visited = 0;
    const blocks = /^(P|BR|DIV|LI|SECTION|ARTICLE|H[1-6]|BLOCKQUOTE|TR|TD)$/;
    function visit(node) {
      if (++visited > 2048 || text.length > maxLength) return false;
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.length > maxLength - text.length) return false;
        parts.push({ node, start: text.length, end: text.length + node.length });
        text += node.data;
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.matches(excluded)) {
          text += '\n';
          return true;
        }
        const block = blocks.test(node.tagName);
        if (block && text && !text.endsWith('\n')) text += '\n';
        for (const child of node.childNodes) if (!visit(child)) return false;
        if (block && !text.endsWith('\n')) text += '\n';
      }
      return true;
    }
    return visit(el) && text.length <= maxLength ? { text, parts } : null;
  }

  const locate = (parts, issue) => parts.find(p => issue.start >= p.start && issue.end <= p.end);

  function close() {
    revision++;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    resize?.disconnect();
    window.removeEventListener('scroll', schedulePosition, true);
    window.removeEventListener('resize', schedulePosition);
    document.fonts.removeEventListener('loadingdone', schedulePosition);
    document.removeEventListener('pointermove', onMove, true);
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('click', onClick, true);
    clearHover();
    host?.remove();
    host = shadow = resize = null;
    ui = layer = active = anchor = null;
    boxes = [];
    issues = [];
    parts = null;
    snapshot = '';
  }

  function currentIssue(issue) {
    if (!enabled || composing || !issues.includes(issue) || !eligible(field)) return false;
    const current = read(field);
    if (!current || current.text !== snapshot || !!current.parts !== !!parts) return false;
    return !parts || locate(parts, issue)?.node === locate(current.parts, issue)?.node;
  }

  function position() {
    if (!host) return;
    if (!field?.isConnected || !host.isConnected || !eligible(field)) return close();
    if (!parts && field.value !== snapshot) return close();
    const rect = field.getBoundingClientRect();
    const out = rect.right <= 0 || rect.left >= innerWidth || rect.bottom <= 0 ||
      rect.top >= innerHeight || !rect.width || !rect.height || !field.checkVisibility({ visibilityProperty: true });
    host.style.setProperty('visibility', out ? 'hidden' : 'visible', 'important');
    if (out) { boxes = []; return; }

    boxes = Gramatic.paint(layer, field, issues, active, issue => parts && locate(parts, issue));
    const target = boxes.find(b => b.issue === active && b.left === anchor?.left && b.top === anchor?.top)
      || boxes.find(b => b.issue === active);
    if (anchor && !target) return dismiss();
    const { width, height } = ui.getBoundingClientRect();
    const origin = target || rect;
    let top = origin.bottom + 6;
    if (top + height > innerHeight - 8) {
      top = origin.top >= height + 12 ? origin.top - height - 6 : innerHeight - height - 8;
    }
    const left = target ? target.left - 12 : rect.right - width;
    ui.style.left = Math.max(6, Math.min(left, innerWidth - width - 8)) + 'px';
    ui.style.top = Math.max(6, top) + 'px';
  }

  function clearHover() {
    clearTimeout(hoverTimer);
    clearTimeout(leaveTimer);
    leaveTimer = pending = null;
  }

  // Marks never receive pointer events. The browser still positions the caret and handles drags.
  function hit(e) {
    if (!field?.contains(e.target)) return;
    return boxes.find(b => e.clientX >= b.left && e.clientX < b.right &&
      e.clientY >= b.top && e.clientY <= b.bottom);
  }

  function selected() {
    return parts ? !window.getSelection().isCollapsed : field.selectionStart !== field.selectionEnd;
  }

  function show(issue, box, pin, focus = false) {
    clearHover();
    if (!currentIssue(issue)) return close();
    active = issue;
    anchor = box;
    pinned = pin;
    render(focus);
  }

  function onMove(e) {
    if (!e.isTrusted || e.pointerType !== 'mouse' || e.buttons || composing) return;
    if (e.target === host) return clearHover();
    const box = hit(e);
    if (box && !selected()) {
      clearTimeout(leaveTimer);
      leaveTimer = null;
      if (box.issue === active) return clearHover();
      if (box === pending) return;
      clearHover();
      pending = box;
      hoverTimer = setTimeout(() => {
        // A resize or font load can recreate every box while the pointer stays still.
        const current = hit(e);
        if (current?.issue === box.issue && !selected()) show(current.issue, current, false);
      }, 320);
    } else {
      clearTimeout(hoverTimer);
      pending = null;
      if (active && !pinned && !leaveTimer) leaveTimer = setTimeout(dismiss, 350);
    }
  }

  function onDown(e) {
    clearHover();
    if (active && e.target !== host && hit(e)?.issue !== active) dismiss();
  }

  function onClick(e) {
    if (!e.isTrusted || e.button !== 0 || e.detail !== 1 || e.shiftKey || e.ctrlKey ||
        e.altKey || e.metaKey || composing || e.target === host || selected()) return;
    const box = hit(e);
    if (box) show(box.issue, box, true);
  }

  function schedulePosition() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(position);
  }

  function apply(issue) {
    const el = field;
    if (!currentIssue(issue)) return close();
    el.focus({ preventScroll: true });
    if (el !== field || !eligible(el)) return close();
    const current = read(el);
    if (document.activeElement !== el || !current || current.text !== snapshot || !!parts !== !!current.parts ||
        current.text.slice(issue.start, issue.end) !== issue.original) return close();
    const { start, end, replacement } = issue;
    if (current.parts) {
      const part = locate(current.parts, issue);
      if (!part || !parts || locate(parts, issue)?.node !== part.node) return close();
      window.getSelection().setBaseAndExtent(part.node, start - part.start, part.node, end - part.start);
    } else {
      if (el.maxLength >= 0 && snapshot.length + replacement.length - (end - start) > el.maxLength) return close();
      el.setSelectionRange(start, end);
    }
    close();
    // Chrome's editing command preserves native undo and emits the editor's input event.
    // Respect cancellation by the page. Never retry by assigning innerHTML or value.
    document.execCommand('insertText', false, replacement);
  }

  function element(tag, text) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function button(action, text, title, handler) {
    const b = element('button', text);
    b.type = 'button';
    b.dataset.action = action;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.addEventListener('click', event => {
      if (event.isTrusted && b.isConnected && shadow === b.getRootNode()) handler();
    });
    return b;
  }

  function mount() {
    host = element('gramatic-assistant');
    host.style.cssText = 'all:initial!important;position:fixed!important;display:block!important;z-index:2147483647!important;top:0!important;left:0!important;width:0!important;height:0!important;pointer-events:none!important;direction:ltr!important;';
    shadow = host.attachShadow({ mode: 'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync([
      ':host{color-scheme:light dark}',
      '*{box-sizing:border-box;font:500 14px/1.45 system-ui,sans-serif}',
      'aside{position:fixed;width:max-content;pointer-events:auto}',
      'i{position:fixed;pointer-events:none;border-radius:2px;box-shadow:inset 0 -2px #e44863;background:#e4486314}',
      'i.style{box-shadow:inset 0 -2px #6774eb;background:#6774eb12}',
      'i.active{background:#e4486338}i.active.style{background:#6774eb35}',
      '@media(forced-colors:active){i{border-bottom:2px solid Mark}}',
      'button{background:transparent;border:0;padding:7px 11px;border-radius:9px;cursor:pointer;color:inherit;font-weight:600}',
      'button:focus-visible{outline:3px solid #998cff;outline-offset:2px}',
      'button:hover{background:#8882}',
      '[data-action=review],[data-action=apply]{color:white;background:#5145cd}',
      '[data-action=review]{font-size:13px;padding:5px 12px;border:2px solid white;border-radius:20px;box-shadow:0 2px 10px #18114133}',
      '[data-action=review]:hover,[data-action=apply]:hover{background:#4338b8}',
      'section{width:min(312px,96vw);max-height:95vh;overflow:auto;padding:13px 16px 15px;border:1px solid #8884;border-radius:16px;background:white;color:#262440;box-shadow:0 8px 32px #1e154828}',
      'header,footer,.change{display:flex;align-items:center;gap:9px}',
      'header{color:#605997;font-size:12px;font-weight:700;justify-content:space-between}',
      'header button{padding:2px 7px;font-size:18px}',
      '.change{margin:8px 0 6px;padding:4px 0;overflow-wrap:anywhere;flex-wrap:wrap;text-align:left}',
      'del,strong{font-weight:650;font-size:17px}',
      'del{color:#ae3b52} strong{padding:1px 6px;background:#d8f8eb;color:#105b4d;border-radius:5px}',
      'p{margin:7px 0 15px}footer{justify-content:flex-end}',
      '@media(prefers-color-scheme:dark){section{background:#242239;color:#f5f3ff}header{color:#c2bcff}del{color:#ffaab9}}',
    ].join('\n'));
    shadow.adoptedStyleSheets = [sheet];
    shadow.addEventListener('mousedown', e => e.preventDefault());
    layer = element('div');
    layer.setAttribute('aria-hidden', 'true');
    ui = element('aside');
    ui.lang = 'en';
    shadow.append(layer, ui);
    document.documentElement.append(host);
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('click', onClick, true);
    document.fonts.addEventListener('loadingdone', schedulePosition);
    window.addEventListener('scroll', schedulePosition, true);
    window.addEventListener('resize', schedulePosition);
    resize = new ResizeObserver(schedulePosition);
    resize.observe(field);
  }

  function render(focus = false) {
    if (!issues.length) return close();
    if (!host?.isConnected) mount();
    if (!active) {
      const label = 'Review ' + issues.length + (issues.length === 1 ? ' suggestion' : ' suggestions');
      ui.replaceChildren(button('review', 'G · ' + issues.length, label,
        () => show(issues[0], null, true, !!shadow.activeElement)));
    } else {
      const issue = active;
      const panel = element('section');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', 'Gramatic suggestions');
      const heading = element('header', 'Gramatic  ·  ' + (issues.indexOf(issue) + 1) + ' of ' + issues.length);
      heading.append(button('close', '×', 'Close suggestions', dismiss));
      const change = button('suggestion', '', 'Use ' + issue.replacement, () => apply(issue));
      change.className = 'change';
      change.append(element('del', issue.original), ' → ', element('strong', issue.replacement || 'Remove'));
      const actions = element('footer');
      actions.append(button('ignore', 'Ignore', 'Ignore this suggestion', () => {
        issues = issues.filter(item => item !== issue);
        dismiss();
      }), button('apply', 'Apply', 'Apply suggestion', () => apply(issue)));
      panel.append(heading, change, element('p', issue.message), actions);
      ui.replaceChildren(panel);
    }
    position();
    if (focus) shadow?.querySelector('[data-action=apply]')?.focus({ preventScroll: true });
  }

  function dismiss() {
    const restore = host && document.activeElement === host;
    clearHover();
    active = anchor = null;
    if (restore) field?.focus({ preventScroll: true });
    render();
  }

  async function check(open) {
    const el = field;
    if (!enabled || composing || !eligible(el) || document.activeElement !== el) return close();
    const current = read(el);
    if (!current?.text.trim()) return close();
    const id = ++revision;
    let next;
    let status = '';
    try {
      next = await Gramatic.review(current.text, {deep: open && current.text.length <= 4096});
      if (open && current.text.length > 4096) status = 'Quick check only. Deep check supports up to 4,096 characters.';
    } catch {
      if (id !== revision) return;
      next = await Gramatic.review(current.text);
      status = 'Deep check unavailable. Showing quick results.';
    }
    if (id !== revision || field !== el || document.activeElement !== el ||
        !enabled || composing || !eligible(el)) return;
    const live = read(el);
    if (!live || live.text !== current.text) return close();
    parts = live.parts;
    snapshot = live.text;
    issues = parts ? next.filter(issue => locate(parts, issue)) : next;
    active = open ? issues[0] : null;
    pinned = open;
    if (open && !issues.length) {
      if (!host) mount();
      const info = element('section', status || 'No issues found by local checks.');
      info.setAttribute('role', 'status');
      ui.replaceChildren(info);
      position();
      timer = setTimeout(close, 2600);
      return;
    }
    render(open);
    if (status && ui) ui.querySelector('section')?.append(element('p', status));
  }

  function schedule(el) {
    if (!enabled && !field && !host) return;
    close();
    field = null;
    if (!enabled || composing || !eligible(el)) return;
    field = el;
    timer = setTimeout(() => check(false), 320);
  }

  document.addEventListener('focusin', e => {
    if (e.target !== host && e.target !== field) schedule(e.target);
  }, true);
  document.addEventListener('focusout', () => {
    queueMicrotask(() => {
      if (document.activeElement !== host && document.activeElement !== field) {
        composing = false;
        close();
        field = null;
      }
    });
  }, true);
  document.addEventListener('input', e => {
    if (enabled && !e.isComposing && e.target === document.activeElement) schedule(e.target);
  }, true);
  document.addEventListener('compositionstart', () => { composing = true; close(); }, true);
  document.addEventListener('compositionend', e => { composing = false; schedule(e.target); }, true);
  document.addEventListener('keydown', e => {
    if (!enabled || e.isComposing || composing || !e.isTrusted) return;
    if (e.key === 'Escape' && host) {
      if (active) { e.preventDefault(); e.stopPropagation(); dismiss(); }
      else close();
    } else if (e.code === 'KeyG' && e.altKey && e.shiftKey && !e.metaKey && !e.ctrlKey &&
               eligible(e.target)) {
      e.preventDefault();
      close();
      field = e.target;
      check(true);
    }
  }, true);
  window.addEventListener('pagehide', () => { close(); field = null; });

  function setEnabled(value) {
    enabled = value === true;
    schedule(document.activeElement);
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.enabled) setEnabled(changes.enabled.newValue);
    else if (enabled && (changes.tone || changes.siteTones || changes.personalWords)) schedule(document.activeElement);
  });
  chrome.runtime.onMessage.addListener((request, sender, respond) => {
    if (request?.type === 'gramatic:site' && sender.id === chrome.runtime.id &&
        sender.url === chrome.runtime.getURL('popup.html') && window === window.top && enabled) {
      respond({site: location.hostname});
    }
  });
  chrome.storage.local.get({ enabled: false }).then(({ enabled }) => setEnabled(enabled)).catch(() => setEnabled(false));
})();
