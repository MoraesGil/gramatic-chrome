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

  const welcome = byId('welcome');
  const siteSetting = byId('site-setting');
  const main = document.querySelector('main');
  const allow = byId('allow-web');
  const quickOnly = byId('quick-only');
  const tone = byId('tone');
  const siteTone = byId('site-tone');
  const dictionary = byId('dictionary');
  const wordInput = byId('personal-word');
  const wordStatus = byId('word-status');
  const deep = byId('deep-check');
  const proofread = byId('proofread');
  const note = byId('review-note');
  const examples = {
    casual: 'Can you review this PR?',
    work: 'Could you review this PR?',
    polished: 'Could you please review this PR?',
  };
  const wordLimit = 500;
  const deepLimit = 4096;
  let choice, site, siteRequest = 0, siteTones = {}, defaultTone = 'work', personalWords = [];
  let revision = 0, listScroll = 0;

  function showTones() {
    tone.value = defaultTone;
    byId('tone-example').textContent = 'Quick check · “' + examples[defaultTone] + '”';
    byId('site-label').hidden = siteTone.hidden = !site;
    byId('site-name').textContent = site || '';
    byId('site-label').title = site || '';
    siteTone.value = site && Object.hasOwn(examples, siteTones[site]) ? siteTones[site] : '';
  }

  // Only ask the active tab’s top frame for its hostname. Other frames may have a different tone.
  async function findSite() {
    const request = ++siteRequest;
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || request !== siteRequest) return;
      const reply = await chrome.tabs.sendMessage(tab.id, { type: 'gramatic:site' }, { frameId: 0 });
      if (request !== siteRequest || !reply?.site || typeof reply.site !== 'string' ||
          new URL('https://' + reply.site).hostname !== reply.site) return;
      site = reply.site;
      showTones();
      reposition();
    } catch {
      // Browser pages and tabs without the content script still support Quick check.
    }
  }

  function normalizeWord(value) {
    if (typeof value !== 'string') return '';
    const word = value.trim().toLowerCase().replace(/’/g, "'");
    return word.length >= 2 && word.length <= 48 && /^[a-z]+(?:['-][a-z]+)*$/.test(word) ? word : '';
  }

  function showWords() {
    const saved = byId('personal-words');
    byId('word-count').textContent = personalWords.length + ' / ' + wordLimit;
    saved.replaceChildren();
    for (const word of personalWords) {
      const item = document.createElement('li');
      const remove = document.createElement('button');
      remove.textContent = word;
      remove.type = 'button';
      remove.title = 'Remove ' + word;
      remove.setAttribute('aria-label', remove.title);
      remove.onclick = () => saveWords(personalWords.filter(entry => entry !== word), 'Word removed.');
      item.append(remove);
      saved.append(item);
    }
  }

  // No consent key means no checks. A saved false allows the popup but never website checks.
  function showSettings(values) {
    const starting = main.hidden;
    const wasEnabled = choice;
    const oldTone = defaultTone;
    if ('enabled' in values) choice = values.enabled;
    if ('tone' in values) {
      defaultTone = typeof values.tone === 'string' && Object.hasOwn(examples, values.tone) ? values.tone : 'work';
    }
    if ('siteTones' in values) {
      const sites = values.siteTones;
      siteTones = sites && typeof sites === 'object' && !Array.isArray(sites) ? sites : {};
    }
    if ('personalWords' in values) {
      const words = Array.isArray(values.personalWords) ? values.personalWords : [];
      personalWords = [...new Set(words.map(normalizeWord).filter(Boolean))].slice(0, wordLimit);
    }
    const chosen = typeof choice === 'boolean';
    main.hidden = siteSetting.hidden = !chosen;
    welcome.hidden = chosen;
    enabled.checked = choice === true;
    enabled.disabled = !chosen;
    byId('shortcut').hidden = !enabled.checked;
    byId('scope').hidden = enabled.checked;
    if (!enabled.checked) {
      siteRequest++;
      site = null;
    } else if (wasEnabled !== true) {
      findSite();
    }
    showTones();
    if (!chosen) {
      invalidate();
      composing = false;
      previous = null;
      text.value = text.defaultValue;
      dictionary.open = false;
      wordInput.value = wordStatus.textContent = '';
      byId('personal-words').replaceChildren();
      proofread.hidden = true;
      return;
    }
    if (starting && Gramatic.canProofread) {
      Gramatic.canProofread().then(available => {
        proofread.hidden = main.hidden || !available;
      }).catch(() => { proofread.hidden = true; });
    }
    if (starting || 'personalWords' in values) showWords();
    if (starting || oldTone !== defaultTone || 'personalWords' in values) render();
    else reposition();
  }

  async function save(values, controls) {
    storageError.hidden = true;
    for (const control of controls) control.disabled = true;
    try {
      await chrome.storage.local.set(values);
      return true;
    } catch {
      showSettings({});
      storageError.textContent = 'Could not save your choice. Try again.';
      storageError.hidden = false;
      reposition();
      return false;
    } finally {
      for (const control of controls) control.disabled = control === enabled && main.hidden;
    }
  }

  const saveChoice = value => save({ enabled: value }, [allow, quickOnly, enabled]);
  allow.onclick = () => saveChoice(true);
  quickOnly.onclick = () => saveChoice(false);
  enabled.onchange = () => saveChoice(enabled.checked);
  tone.onchange = () => save({ tone: tone.value }, [tone]);
  siteTone.onchange = () => {
    if (!site || !choice) return;
    const updated = { ...siteTones, [site]: siteTone.value };
    if (!siteTone.value) delete updated[site];
    save({ siteTones: updated }, [siteTone]);
  };

  async function saveWords(words, message) {
    if (main.hidden || byId('add-word').disabled) return;
    const saved = await save({ personalWords: words }, [byId('add-word')]);
    if (saved && !main.hidden) {
      wordStatus.classList.remove('error');
      wordStatus.textContent = message;
      if (dictionary.open) wordInput.focus({ preventScroll: true });
    }
    return saved;
  }

  function addWord(value) {
    const word = normalizeWord(value);
    if (!word) wordStatus.textContent = 'Use 2–48 letters. Apostrophes and hyphens can go between letters.';
    else if (personalWords.includes(word)) wordStatus.textContent = 'This word is already in your dictionary.';
    else if (personalWords.length >= wordLimit) wordStatus.textContent = 'Remove a word before adding another.';
    else return saveWords([...personalWords, word].sort(), 'Word added.');
    dictionary.open = true;
    wordStatus.classList.add('error');
    wordInput.focus();
  }

  byId('word-form').onsubmit = async event => {
    event.preventDefault();
    const value = wordInput.value;
    if (await addWord(value) && value === wordInput.value) wordInput.value = '';
  };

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

  function invalidate() {
    revision++;
    hideFix();
    clearTimeout(checkTimer);
    snapshot = null;
    issues = boxes = [];
    marks.replaceChildren();
    list.replaceChildren();
    byId('apply-all').hidden = byId('undo').hidden = byId('example').hidden = true;
    byId('apply-all').onclick = null;
    deep.disabled = proofread.disabled = true;
    result.classList.remove('clean');
    result.textContent = 'Checking…';
    note.textContent = '';
  }

  function showResults(value, edits, scroll) {
    hideFix();
    snapshot = value;
    issues = edits;
    const count = edits.length;
    result.classList.toggle('clean', !count);
    result.textContent = count ? (count === 1 ? '1 suggestion' : count + ' suggestions') : 'No issues found.';
    byId('apply-all').hidden = count < 2;
    byId('apply-all').onclick = () => apply(edits);
    deep.disabled = proofread.disabled = value.length > deepLimit;
    if (deep.disabled) note.textContent = 'Extra checks accept up to 4,096 characters.';
    list.replaceChildren();

    for (const edit of edits) {
      const item = template.content.firstElementChild.cloneNode(true);
      const before = describe(edit.original, 'Insert');
      const after = describe(edit.replacement, 'Remove');
      item.querySelector('del').textContent = before;
      item.querySelector('ins').textContent = after;
      item.querySelector('.message').textContent = edit.message;
      const button = item.querySelector('.apply');
      button.setAttribute('aria-label', 'Apply change from ' + before + ' to ' + after + '. ' + edit.message);
      button.onclick = () => apply([edit]);
      if (edit.rule === 'spelling' && normalizeWord(edit.original)) {
        const add = item.querySelector('.add-word');
        add.hidden = false;
        add.title = 'Add ' + edit.original + ' to your personal dictionary';
        add.setAttribute('aria-label', add.title);
        add.onclick = () => {
          if (snapshot === text.value && issues.includes(edit)) addWord(edit.original);
        };
      }
      list.append(item);
    }
    list.scrollTop = scroll;
    paint();
  }

  const current = (id, value) => id === revision && !main.hidden && !composing && text.value === value;

  function render(typing = false) {
    if (!typing) listScroll = 0;
    else if (list.children.length) listScroll = list.scrollTop;
    invalidate();
    if (main.hidden || composing) return;
    const value = text.value;
    byId('clear').hidden = copy.hidden = !value;
    byId('example').hidden = !!value;
    byId('undo').hidden = previous === null;
    copyLabel.textContent = 'Copy';
    byId('copy-status').textContent = '';
    if (value.length > 32768) {
      result.textContent = 'Use up to 32,768 characters for a check.';
      return;
    }
    if (!value.trim()) {
      result.textContent = 'Type in English to get suggestions.';
      return;
    }
    const id = revision;
    checkTimer = setTimeout(async () => {
      if (!current(id, value)) return;
      try {
        const edits = await Gramatic.review(value, { tone: defaultTone, personalWords });
        if (current(id, value)) showResults(value, edits, listScroll);
      } catch {
        if (current(id, value)) result.textContent = 'Check unavailable. Try again.';
      }
    }, typing ? (value.length > 2000 ? 200 : 110) : 0);
  }

  // More expensive checks run only from their buttons. Existing suggestions remain usable.
  async function extraCheck(button) {
    const value = snapshot;
    const id = revision;
    if (button.hidden || button.disabled || !current(id, value)) return;
    deep.disabled = proofread.disabled = true;
    note.textContent = button === deep ? 'Running a deep check…' : 'Proofreading on this device…';
    try {
      const extra = button === deep
        ? await Gramatic.review(value, { tone: defaultTone, personalWords, deep: true })
        : await Gramatic.proofread(value);
      if (!current(id, value)) return;
      note.textContent = button === deep ? 'Deep check complete.' : 'Proofreading complete.';
      const accepted = edit => personalWords.includes(normalizeWord(edit.original));
      const additions = button === deep ? extra : extra.filter(edit => !accepted(edit));
      showResults(value, Gramatic.merge(value, issues, additions), list.scrollTop);
    } catch {
      if (!current(id, value)) return;
      note.textContent = button.textContent + ' unavailable. Quick check is still active.';
      deep.disabled = proofread.disabled = false;
    }
  }

  deep.onclick = () => extraCheck(deep);
  proofread.onclick = () => extraCheck(proofread);
  text.addEventListener('input', () => {
    previous = null;
    if (!composing) render(true);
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

  const keys = ['enabled', 'tone', 'siteTones', 'personalWords'];
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const values = {};
    for (const key of keys) if (changes[key]) values[key] = changes[key].newValue;
    showSettings(values);
  });
  chrome.storage.local.get(keys).then(showSettings).catch(() => showSettings({ enabled: undefined }));
})();
