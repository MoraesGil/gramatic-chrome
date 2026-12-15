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

  // The website switch is the popup's only persistent state.
  function showSetting(value) {
    enabled.indeterminate = false;
    enabled.checked = value;
    byId('shortcut').hidden = !value;
    enabled.disabled = false;
    storageError.hidden = true;
  }

  chrome.storage.local.get({ enabled: true })
    .then(settings => showSetting(settings.enabled))
    .catch(() => {
      enabled.indeterminate = true;
      enabled.disabled = false;
      storageError.textContent = 'Setting unavailable. Click the switch to set it again.';
      storageError.hidden = false;
    });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.enabled) showSetting(changes.enabled.newValue ?? true);
  });

  enabled.addEventListener('change', async () => {
    const value = enabled.checked;
    enabled.disabled = true;
    try {
      await chrome.storage.local.set({ enabled: value });
      showSetting(value);
    } catch {
      showSetting(!value);
      storageError.textContent = 'Could not save your change. Try again.';
      storageError.hidden = false;
    }
  });

  function update(value, undo = false) {
    previous = undo ? null : text.value;
    text.value = value;
    text.focus();
    render();
  }

  function apply(edits) {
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
    const scroll = preserveScroll ? list.scrollTop : 0;
    const value = text.value;
    byId('clear').hidden = copy.hidden = !value;
    byId('example').hidden = !!value;
    byId('undo').hidden = previous === null;
    copyLabel.textContent = 'Copy';
    byId('copy-status').textContent = '';

    const tooLong = value.length > 32768;
    const edits = tooLong ? [] : globalThis.Gramatic.check(value);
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
  }

  text.addEventListener('input', () => {
    previous = null;
    if (text.value.length <= 2000 || text.value.length > 32768) return render(true);
    clearTimeout(checkTimer);
    // Invalidate stale edits immediately, then wait for a pause in long drafts.
    byId('apply-all').hidden = byId('undo').hidden = byId('example').hidden = true;
    byId('clear').hidden = copy.hidden = false;
    list.replaceChildren();
    result.classList.remove('clean');
    result.textContent = 'Checking…';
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
  render();
})();
