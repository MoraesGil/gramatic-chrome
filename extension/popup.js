(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const enabled = byId('enabled');
  const storageError = byId('storage-error');
  const text = byId('text');
  const copy = byId('copy');
  const copyLabel = copy.querySelector('span');
  const result = byId('result');
  const list = byId('suggestions');
  const template = byId('suggestion');
  let previous = null;
  let copyTimer, checkTimer;

  // Use the same geometry as the website checker, including native scrolling and wrapping.
  const marks = byId('marks');
  const quick = byId('quick-fix');
  let boxes = [], issues = [], active, snapshot, hoverTimer, leaveTimer, pending, frame;
  let composing = false;

  function paint() {
    boxes = issues.length && snapshot === text.value
      ? Gramatic.paint(marks, text, issues, active)
      : [];
    if (!boxes.length) marks.replaceChildren();
  }

  function hideFix() {
    clearTimeout(hoverTimer);
    clearTimeout(leaveTimer);
    pending = leaveTimer = null;
    quick.hidden = true;
    if (active) {
      active = null;
      marks.querySelectorAll('.active').forEach(mark => mark.classList.remove('active'));
    }
  }

  function showFix(box) {
    if (!boxes.includes(box) || text.selectionStart !== text.selectionEnd ||
        text.value !== snapshot || composing) return;
    hideFix();
    active = box.issue;
    const after = describe(active.replacement, 'Remove');
    quick.querySelector('del').textContent = describe(active.original, 'Insert');
    quick.querySelector('ins').textContent = after;
    quick.setAttribute('aria-label', 'Apply ' + after);
    quick.hidden = false;
    paint();
    const { width, height } = quick.getBoundingClientRect();
    const left = Math.min(innerWidth - width - 8, (box.left + box.right - width) / 2);
    const top = box.bottom + height + 8 < innerHeight ? box.bottom + 4 : box.top - height - 4;
    quick.style.left = Math.max(8, left) + 'px';
    quick.style.top = Math.max(4, top) + 'px';
  }

  function hit(e) {
    return boxes.find(b => e.clientX >= b.left && e.clientX < b.right &&
      e.clientY >= b.top && e.clientY <= b.bottom);
  }

  text.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || e.buttons || composing) return;
    const box = hit(e);
    if (!box || text.selectionStart !== text.selectionEnd) return leave();
    clearTimeout(leaveTimer);
    leaveTimer = null;
    if (pending === box) return;
    clearTimeout(hoverTimer);
    pending = box;
    if (active !== box.issue) hoverTimer = setTimeout(() => showFix(box), 230);
  });

  function leave() {
    clearTimeout(hoverTimer);
    pending = null;
    if (active && !leaveTimer) leaveTimer = setTimeout(hideFix, 320);
  }

  text.addEventListener('pointerleave', leave);
  text.addEventListener('pointerdown', hideFix);
  text.addEventListener('click', e => {
    if (e.detail === 1 && !e.shiftKey && !e.metaKey && !e.altKey && !e.ctrlKey) {
      const box = hit(e);
      if (box) showFix(box);
    }
  });
  quick.addEventListener('pointerenter', () => {
    clearTimeout(leaveTimer);
    leaveTimer = null;
  });
  quick.addEventListener('pointerleave', leave);
  quick.addEventListener('mousedown', e => e.preventDefault());
  quick.addEventListener('click', () => {
    if (active) apply([active]);
  });
  document.addEventListener('keydown', event => {
    if (active && event.key === 'Escape') event.preventDefault();
    hideFix();
  });
  function reposition() {
    hideFix();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(paint);
  }
  text.addEventListener('scroll', reposition);
  window.addEventListener('scroll', reposition);
  window.addEventListener('resize', reposition);
  document.fonts.addEventListener('loadingdone', reposition);
  text.addEventListener('compositionstart', () => {
    composing = true;
    invalidate();
  });
  text.addEventListener('compositionend', () => {
    composing = false;
    render();
  });

  function invalidate() {
    hideFix();
    clearTimeout(checkTimer);
    issues = boxes = [];
    marks.replaceChildren();
    list.replaceChildren();
    byId('apply-all').hidden = byId('undo').hidden = byId('example').hidden = true;
    byId('clear').hidden = copy.hidden = false;
    result.classList.remove('clean');
    result.textContent = 'Checking…';
  }

  // A missing setting means no choice yet. Do not check drafts or fields until then.
  const welcome = byId('welcome');
  const siteSetting = byId('site-setting');
  const main = document.querySelector('main');
  const allow = byId('allow-web');
  const quickOnly = byId('quick-only');

  function showSetting(value) {
    const chosen = typeof value === 'boolean';
    const starting = main.hidden && chosen;
    main.hidden = siteSetting.hidden = !chosen;
    welcome.hidden = chosen;
    storageError.hidden = true;
    enabled.checked = value === true;
    enabled.disabled = !chosen;
    byId('shortcut').hidden = !enabled.checked;
    byId('scope').hidden = enabled.checked;
    if (!chosen) {
      invalidate();
      previous = null;
      text.value = text.defaultValue;
      snapshot = '';
    } else if (starting) {
      render();
    }
  }

  async function saveChoice(value) {
    enabled.disabled = allow.disabled = quickOnly.disabled = true;
    try {
      await chrome.storage.local.set({ enabled: value });
      showSetting(value);
    } catch {
      enabled.checked = !value;
      storageError.textContent = 'Could not save your choice. Try again.';
      storageError.hidden = false;
    } finally {
      enabled.disabled = main.hidden;
      allow.disabled = quickOnly.disabled = false;
    }
  }

  allow.onclick = () => saveChoice(true);
  quickOnly.onclick = () => saveChoice(false);
  enabled.onchange = () => saveChoice(enabled.checked);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.enabled) showSetting(changes.enabled.newValue);
  });
  chrome.storage.local.get('enabled').then(settings => showSetting(settings.enabled))
    .catch(() => showSetting(undefined));

  function update(value, undo = false) {
    previous = undo ? null : text.value;
    text.value = value;
    text.focus();
    render();
  }

  function apply(edits) {
    if (composing || text.value !== snapshot || !edits.every(edit => issues.includes(edit))) return render();
    // Apply from right to left so offsets still refer to the original text.
    let value = text.value;
    for (let i = edits.length - 1; i >= 0; i--) {
      const { start, end, replacement } = edits[i];
      value = value.slice(0, start) + replacement + value.slice(end);
    }
    update(value);
  }

  function describe(value, fallback) {
    if (!value) return fallback;
    return value.trim() ? value : value.length === 1 ? 'Space' : 'Spaces';
  }

  function render(preserveScroll = false) {
    clearTimeout(checkTimer);
    hideFix();
    const scroll = preserveScroll ? list.scrollTop : 0;
    const value = text.value;
    byId('clear').hidden = copy.hidden = !value;
    byId('example').hidden = !!value;
    byId('undo').hidden = previous === null;
    copyLabel.textContent = 'Copy';
    byId('copy-status').textContent = '';

    const tooLong = value.length > 32768;
    const edits = tooLong ? [] : globalThis.Gramatic.check(value);
    snapshot = value;
    issues = edits;
    const count = edits.length;
    result.classList.toggle('clean', !count && !tooLong && !!value.trim());
    if (tooLong) result.textContent = 'Use up to 32,768 characters for a check.';
    else if (!value.trim()) result.textContent = 'Type in English to get suggestions.';
    else if (!count) result.textContent = 'No issues found by local rules.';
    else result.textContent = count === 1 ? '1 suggestion' : count + ' suggestions';

    byId('apply-all').hidden = count < 2;
    byId('apply-all').onclick = () => apply(edits);
    list.replaceChildren();

    for (const edit of edits) {
      const item = template.content.firstElementChild.cloneNode(true);
      const before = describe(edit.original, 'Insert');
      const after = describe(edit.replacement, 'Remove');
      item.querySelector('del').textContent = before;
      item.querySelector('ins').textContent = after;
      item.querySelector('.message').textContent = edit.message;
      const button = item.querySelector('button');
      button.setAttribute('aria-label', 'Apply change from ' + before + ' to ' + after + '. ' + edit.message);
      button.onclick = () => apply([edit]);
      list.append(item);
    }
    list.scrollTop = scroll;
    paint();
  }

  text.addEventListener('input', () => {
    previous = null;
    if (composing) return;
    if (text.value.length <= 2000 || text.value.length > 32768) return render(true);
    invalidate();
    checkTimer = setTimeout(render, 200);
  });
  byId('clear').onclick = () => update('');
  byId('example').onclick = () => update(text.defaultValue);
  byId('undo').onclick = () => update(previous, true);
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text.value);
      copyLabel.textContent = 'Copied';
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => { copyLabel.textContent = 'Copy'; }, 1600);
    } catch {
      text.select();
      byId('copy-status').textContent = 'Copy the selected text with Ctrl+C or ⌘C.';
    }
  };
})();
