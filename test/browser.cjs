'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { test, before, after, beforeEach, afterEach } = require('node:test');
const { chromium, errors } = require('playwright');

const extension = path.resolve(__dirname, '../extension');
const url = 'https://example.test/';
const original = 'I am fixing teh bug.';
const corrected = 'I am fixing the bug.';
const fixture = `<!doctype html>
  <html lang="en"><meta charset="utf-8">
  <style>body { margin: 100px } input, textarea, [contenteditable] {
    display: block; width: 420px; padding: 12px; margin: 15px; font: 18px sans-serif
  }</style>
  <textarea id="message"></textarea>
  <input id="title" type="text">
  <div id="rich" contenteditable="true">I am <strong><span>fixing te</span></strong> <em>bug.</em></div>
  <label for="recovery">Recovery password</label><input id="recovery">
  <span id="private-label">API key</span><input id="key" aria-labelledby="private-label">
  <input id="optout" autocomplete="off">
  <input id="password" type="password">
  <input id="card" type="text" autocomplete="cc-number">
  <div class="monaco-editor"><textarea id="code"></textarea></div>
  <script>
    window.inputs = [];
    document.addEventListener('input', ({target}) => {
      window.inputs.push([target.id, target.value ?? target.textContent]);
    });
  </script></html>`;

// Chromium derives the unpacked extension ID from the absolute path.
const popupHash = require('node:crypto').createHash('sha256')
  .update(require('node:fs').realpathSync(extension)).digest('hex').slice(0, 32);
const popupId = popupHash.replace(/./g, n => String.fromCharCode(97 + parseInt(n, 16)));

async function openPopup() {
  const popup = await context.newPage();
  popup.setDefaultTimeout(15000);
  popup.setDefaultNavigationTimeout(Number(process.env.CHROMIUM_STARTUP_MS) || 45000);
  await popup.goto('chrome-extension://' + popupId + '/popup.html');
  return popup;
}

async function expectWelcome(popup) {
  await popup.locator('#welcome').waitFor();
  assert.equal(await popup.locator('#text').isVisible(), false);
  assert.deepEqual(await popup.evaluate(() => chrome.storage.local.get(null)), {});
}

async function expectChoice(popup, enabled) {
  await popup.locator('#text').waitFor();
  assert.equal(await popup.locator('#welcome').isVisible(), false);
  await popup.waitForFunction(async value => (await chrome.storage.local.get('enabled')).enabled === value, enabled);
  assert.equal(await popup.locator('#enabled').isChecked(), enabled);
  assert.deepEqual(await popup.evaluate(() => chrome.storage.local.get(null)), { enabled });
}

let context, page, review, apply;
before(async () => {
  // An empty userDataDir gives Playwright a disposable profile.
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    timeout: Number(process.env.CHROMIUM_STARTUP_MS) || 240000,
    executablePath: process.env.CHROMIUM_PATH,
    headless: true,
    args: [
      '--disable-extensions-except=' + extension,
      '--load-extension=' + extension,
      '--disable-background-networking',
      '--disable-gpu',
      '--host-resolver-rules=MAP * ~NOTFOUND',
    ],
  });
  // Start the existing website tests with explicit consent, including filtered runs.
  const popup = await openPopup();
  await expectWelcome(popup);
  await popup.locator('#allow-web').click();
  await expectChoice(popup, true);
  await popup.close();
});
after(async () => context?.close());

beforeEach(async () => {
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.route('**/*', route => route.request().url() === url
    ? route.fulfill({ contentType: 'text/html', body: fixture })
    : route.abort());
  await page.goto(url);
  review = page.locator('gramatic-assistant button[data-action="review"]');
  apply = page.locator('gramatic-assistant button[data-action="apply"]').first();
});
afterEach(async () => page?.close());

const read = field => field.evaluate(el => el.value ?? el.textContent);

for (const id of ['message', 'title', 'rich']) {
  test(id + ' requires approval, preserves markup, notifies the page and supports undo', async () => {
    const field = page.locator('#' + id);
    if (id === 'rich') {
      await field.focus();
      await field.locator('span').evaluate(span => {
        const text = span.firstChild;
        window.getSelection().collapse(text, text.length);
      });
      await page.keyboard.insertText('h');
    } else {
      await field.fill(original);
    }
    await review.waitFor();
    assert.equal(await read(field), original);
    await review.click();
    await apply.waitFor();
    assert.equal(await read(field), original);
    await page.evaluate(() => { window.inputs = []; });
    await apply.click();
    await page.waitForFunction(([id, value]) =>
      window.inputs.some(([target, text]) => target === id && text === value), [id, corrected]);
    assert.equal(await read(field), corrected);
    if (id === 'rich') {
      assert.equal(await field.locator('strong').textContent(), 'fixing the');
      assert.equal(await field.locator('em').textContent(), 'bug.');
    }
    await field.press('ControlOrMeta+z');
    assert.equal(await read(field), original);
  });
}

test('a stale suggestion cannot replace a newer edit', async () => {
  const field = page.locator('#message');
  await field.fill(original);
  await review.click();
  await apply.waitFor();
  // A framework can update the field silently while the panel is open.
  const updated = 'I am fixing our bug.';
  await field.evaluate((el, value) => { el.value = value; }, updated);
  await apply.click();
  assert.equal(await read(field), updated);
});

for (const id of ['password', 'card', 'code', 'recovery', 'key', 'optout']) {
  test(id + ' is excluded from suggestions', async () => {
    const field = page.locator('#' + id);
    await field.fill(original);
    await assert.rejects(review.waitFor({ state: 'visible', timeout: 1500 }), errors.TimeoutError);
    assert.equal(await read(field), original);
    // Confirm the extension is active on this same page.
    await page.locator('#message').fill(original);
    await review.waitFor();
  });
}

test('ignoring a suggestion closes the panel without changing the text', async () => {
  const field = page.locator('#message');
  await field.fill(original);
  await review.click();
  await apply.waitFor();
  await page.locator('gramatic-assistant button[data-action="ignore"]').first().click();
  await apply.waitFor({ state: 'hidden' });
  assert.equal(await read(field), original);
});

test('a re-rendered rich text node invalidates the pending suggestion', async () => {
  const field = page.locator('#rich');
  await field.focus();
  await field.evaluate(el => {
    el.querySelector('span').textContent = 'fixing teh';
    el.dispatchEvent(new InputEvent('input', { bubbles: true }));
  });
  await review.click();
  await apply.waitFor();
  await field.evaluate(el => el.replaceChildren(...el.cloneNode(true).childNodes));
  await apply.click();
  assert.equal(await read(field), original);
});

test('open by keyboard, dismiss, reopen and accept', async () => {
  const field = page.locator('#message');
  await field.fill(original);
  await field.press('Alt+Shift+KeyG');
  await apply.waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await read(field), original);
  assert.ok(await field.evaluate(el => el === document.activeElement));
  await page.keyboard.press('Alt+Shift+KeyG');
  await apply.waitFor();
  await page.keyboard.press('Enter');
  assert.equal(await read(field), corrected);
});

test('real popup, batch correction, undo and synchronized pause without saving text', async () => {
  const popup = await openPopup();
  try {
    await popup.locator('#apply-all').click({ timeout: 5000 });
    assert.equal(await popup.locator('#text').inputValue(), 'This PR fixes the issue in the login flow.');
    await popup.locator('#undo').click();
    assert.equal(await popup.locator('#text').inputValue(), 'This PR fix the isue in the login flow.');
    const long = 'This is an example. '.repeat(120);
    await popup.locator('#text').fill(long + 'I fixed teh bug.');
    await popup.locator('#text').fill(long + 'I fixed the bug.');
    await popup.locator('#result.clean').waitFor({ timeout: 4000 });
    assert.equal(await popup.locator('#suggestions li').count(), 0);
    await page.locator('#message').fill(original);
    await review.waitFor();
    await popup.locator('#enabled').uncheck();
    await review.waitFor({ state: 'hidden' });
    assert.deepEqual(await popup.evaluate(() => chrome.storage.local.get(null)), { enabled: false });
    await popup.locator('#enabled').check();
    await review.waitFor();
  } finally {
    await popup.close();
  }
});

const twoTypos = original + ' I fixed teh login.';
const secondFixed = original + ' I fixed the login.';

async function plainEditor(id, text) {
  const field = page.locator('#' + id);
  await field.evaluate(el => {
    el.style.cssText = 'box-sizing:content-box; font:20px/24px monospace; padding:10px 12px;' +
      (el.tagName === 'INPUT' ? 'width:18ch; height:24px' : 'width:48ch; height:48px');
  });
  await field.fill(text);
  await review.waitFor();
  return field;
}

// Get the actual word centers independently of the extension's hit targets.
// Plain fixtures use fixed-width text, explicit newlines and no soft wrapping.
async function visibleTypos(field, ...indices) {
  const words = await field.evaluate((el, indices) => {
    if (el.isContentEditable) {
      const text = el.querySelector('span').firstChild;
      const range = document.createRange();
      const start = text.data.indexOf('teh');
      range.setStart(text, start);
      range.setEnd(text, start + 3);
      const rect = range.getClientRects()[0];
      return [{ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width: rect.width }];
    }
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const canvas = document.createElement('canvas').getContext('2d');
    canvas.font = style.fontSize + ' ' + style.fontFamily;
    const advance = canvas.measureText('0').width;
    const matches = Array.from(el.value.matchAll(/\bteh\b/g));
    return indices.map(i => {
      const lines = el.value.slice(0, matches[i].index).split('\n');
      return {
        x: rect.left + el.clientLeft + parseFloat(style.paddingLeft) +
          (lines.at(-1).length + 1.5) * advance - el.scrollLeft,
        y: rect.top + el.clientTop + parseFloat(style.paddingTop) +
          (lines.length - 0.5) * parseFloat(style.lineHeight) - el.scrollTop,
        width: 3 * advance,
      };
    });
  }, indices);
  await page.waitForFunction(words => {
    const root = document.querySelector('gramatic-assistant')?.shadowRoot;
    const marks = Array.from(root?.querySelectorAll('[data-gramatic-mark]') ?? [])
      .filter(mark => mark.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
    return marks.length === words.length && words.every(({ x, y, width }) => marks.some(mark => {
      const rect = mark.getBoundingClientRect();
      return getComputedStyle(mark).pointerEvents === 'none' &&
        Math.abs(rect.left + rect.width / 2 - x) < 3 && Math.abs(rect.width - width) < 4 &&
        rect.top <= y && y <= rect.bottom;
    }));
  }, words);
  for (const { x, y } of words) {
    assert.ok(await field.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x, y)), [x, y]),
      'The underlying editor must receive the pointer');
  }
  return words;
}

async function clickCorrection(field, point, before, after) {
  await page.mouse.click(point.x, point.y);
  await apply.waitFor();
  const panel = page.locator('gramatic-assistant section');
  assert.equal(await panel.locator('del').textContent(), 'teh');
  assert.equal(await panel.locator('strong').textContent(), 'the');
  assert.equal(await read(field), before);
  await apply.click();
  assert.equal(await read(field), after);
  assert.ok(await field.evaluate(el => document.activeElement === el));
  await page.keyboard.press('ControlOrMeta+z');
  assert.equal(await read(field), before);
}

test('clicking the second underlined typo fixes only that occurrence and supports native undo', async () => {
  const field = await plainEditor('message', twoTypos);
  const [, second] = await visibleTypos(field, 0, 1);
  await clickCorrection(field, second, twoTypos, secondFixed);
});

test('a horizontally scrolled input exposes only the visible typo', async () => {
  const field = await plainEditor('title', twoTypos);
  await field.evaluate(el => { el.scrollLeft = 0; });
  await visibleTypos(field, 0);
  await field.evaluate(el => { el.scrollLeft = el.scrollWidth; });
  assert.ok(await field.evaluate(el => el.scrollLeft > 0));
  const [second] = await visibleTypos(field, 1);
  await clickCorrection(field, second, twoTypos, secondFixed);
});

test('vertical scrolling clips offscreen marks and moves the hit target to the visible line', async () => {
  const prefix = original + '\nI saved it.\nWe can finish.\nThe test passed.\n';
  const text = prefix + 'I fixed teh login.';
  const field = await plainEditor('message', text);
  await field.evaluate(el => { el.scrollTop = 0; });
  await visibleTypos(field, 0);
  await field.evaluate(el => { el.scrollTop = el.scrollHeight; });
  assert.ok(await field.evaluate(el => el.scrollTop > 0));
  const [second] = await visibleTypos(field, 1);
  await clickCorrection(field, second, text, prefix + 'I fixed the login.');
});

test('clicking a formatted word preserves the nested span and adjacent emphasis', async () => {
  const field = page.locator('#rich');
  await field.locator('span').evaluate(el => { el.textContent = 'fixing teh'; });
  await field.focus();
  await review.waitFor();
  const [word] = await visibleTypos(field, 0);
  const markup = await field.innerHTML();
  await page.mouse.click(word.x, word.y);
  await apply.click();
  assert.equal(await read(field), corrected);
  assert.equal(await field.locator('strong span').textContent(), 'fixing the');
  assert.equal(await field.locator('em').textContent(), 'bug.');
  assert.ok(await field.evaluate(el => document.activeElement === el));
  await page.keyboard.press('ControlOrMeta+z');
  assert.equal(await field.innerHTML(), markup);
});

test('hover opens a suggestion, Escape keeps marks, Ignore removes only the hovered occurrence', async () => {
  const field = await plainEditor('message', twoTypos);
  const [, second] = await visibleTypos(field, 0, 1);
  await page.mouse.move(second.x, second.y);
  await apply.waitFor();
  await page.keyboard.press('Escape');
  await apply.waitFor({ state: 'hidden' });
  await page.mouse.move(1, 1);
  await visibleTypos(field, 0, 1);
  await page.mouse.move(second.x, second.y);
  await page.locator('gramatic-assistant [data-action="ignore"]').click();
  await visibleTypos(field, 0);
  assert.equal(await read(field), twoTypos);
});

test('an inline suggestion cannot overwrite a silent change to the editor', async () => {
  const field = await plainEditor('message', twoTypos);
  const [, second] = await visibleTypos(field, 0, 1);
  await page.mouse.click(second.x, second.y);
  await apply.waitFor();
  const newer = original + ' I fixed our login.';
  await field.evaluate((el, value) => { el.value = value; }, newer);
  await apply.click();
  assert.equal(await read(field), newer);
});

test('dragging across an underlined word selects text without opening the panel', async () => {
  const field = await plainEditor('message', original);
  const [{ x, y, width }] = await visibleTypos(field, 0);
  await page.mouse.move(x - width * 0.45, y);
  await page.mouse.down();
  await page.mouse.move(x + width * 0.45, y, { steps: 10 });
  await page.mouse.up();
  await assert.rejects(apply.waitFor({ timeout: 800 }), errors.TimeoutError);
  assert.equal(await field.evaluate(el => el.value.slice(el.selectionStart, el.selectionEnd)), 'teh');
  assert.equal(await read(field), original);
});

test('soft wrapping, resizes and nested scrolling keep the popup on the selected word', async () => {
  const field = await plainEditor('message', 'I am fixing the bug in teh code.');
  await field.evaluate(el => {
    const scroller = document.createElement('div');
    scroller.style.cssText = 'width:620px; height:190px; overflow:auto;';
    el.before(scroller);
    scroller.append(el);
    el.style.cssText += ';width:20ch;height:88px;margin:65px 15px 150px';
    el.focus();
  });
  async function verify() {
    await page.waitForFunction(() => {
      const el = document.querySelector('#message');
      const range = el.createValueRange(el.value.indexOf('teh'), el.value.indexOf('teh') + 3);
      const expected = range.getBoundingClientRect();
      range.disconnect();
      const mark = document.querySelector('gramatic-assistant')?.shadowRoot?.querySelector('[data-gramatic-mark]');
      const actual = mark?.getBoundingClientRect();
      return actual && Math.abs(expected.left - actual.left) < 1 && Math.abs(expected.top - actual.top) < 1;
    });
    return page.locator('gramatic-assistant [data-gramatic-mark]').boundingBox();
  }
  const wrapped = await verify();
  await field.evaluate(el => { el.style.width = '44ch'; });
  const expanded = await verify();
  assert.ok(wrapped.y > expanded.y + 15);
  await field.evaluate(el => { el.parentElement.scrollTop = 32; });
  const after = await verify();
  assert.ok(after.y < expanded.y - 28);
  await page.mouse.click(after.x + after.width / 2, after.y + after.height / 2);
  await apply.waitFor();
  const card = await page.locator('gramatic-assistant section').boundingBox();
  assert.ok(Math.abs(card.x - after.x) < 22);
  assert.ok(card.y >= after.y + after.height && card.y < after.y + after.height + 14);
  await page.locator('gramatic-assistant strong').click();
  assert.equal(await read(field), 'I am fixing the bug in the code.');
});

test('an active panel is removed during composition and redrawn after the next edit', async () => {
  const field = await plainEditor('message', original);
  const [word] = await visibleTypos(field, 0);
  await page.mouse.click(word.x, word.y);
  await apply.waitFor();
  await field.dispatchEvent('compositionstart');
  await page.locator('gramatic-assistant').waitFor({ state: 'detached' });
  await field.dispatchEvent('compositionend');
  await visibleTypos(field, 0);
  await field.fill(corrected);
  await page.locator('gramatic-assistant').waitFor({ state: 'detached' });
});

const issueDraft = 'This PR fixes the isue in the login flow.';
const issueFixed = 'This PR fixes the issue in the login flow.';

async function openQuickCheck(t, value = issueDraft) {
  const popup = await openPopup();
  t.after(() => popup.close());
  const field = popup.locator('#text');
  const quick = popup.locator('#quick-fix');
  await field.fill(value);
  assert.equal(await quick.isVisible(), false);
  return { popup, field, quick };
}

// Measure the actual text in Chromium. Never use the underline as the hit target.
async function issuePoint(field, occurrence = 0) {
  const browserPage = field.page();
  const point = await field.evaluate((el, index) => {
    const start = Array.from(el.value.matchAll(/\bisue\b/g))[index].index;
    const range = el.createValueRange(start, start + 4);
    const rect = range.getBoundingClientRect();
    range.disconnect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width: rect.width };
  }, occurrence);
  await browserPage.waitForFunction(({ x, y, width }) => {
    const root = document.querySelector('#marks') || document.querySelector('gramatic-assistant')?.shadowRoot;
    return Array.from(root?.querySelectorAll('[data-gramatic-mark]') ?? []).some(mark => {
      const box = mark.getBoundingClientRect();
      return getComputedStyle(mark).pointerEvents === 'none' && mark.checkVisibility() &&
        Math.abs(box.left + box.width / 2 - x) < 2 && Math.abs(box.width - width) < 3 &&
        box.top <= y && box.bottom >= y;
    });
  }, point);
  assert.ok(await field.evaluate((el, { x, y }) => document.elementFromPoint(x, y) === el, point));
  return point;
}

test('popup hover on isue exposes a clickable issue replacement and Undo restores the mark', async t => {
  const { popup, field, quick } = await openQuickCheck(t);
  const { x, y } = await issuePoint(field);
  await popup.mouse.move(x, y);
  await quick.waitFor();
  assert.equal(await quick.getAttribute('aria-label'), 'Apply issue');
  assert.equal(await field.inputValue(), issueDraft);
  await quick.hover();
  await popup.mouse.down();
  await popup.mouse.up();
  assert.equal(await field.inputValue(), issueFixed);
  await quick.waitFor({ state: 'hidden' });
  await popup.locator('#undo').click();
  assert.equal(await field.inputValue(), issueDraft);
  await issuePoint(field);
});

test('popup click on the second isue keeps the first occurrence intact', async t => {
  const { popup, field, quick } = await openQuickCheck(t, issueDraft + ' Another isue remains.');
  const { x, y } = await issuePoint(field, 1);
  await popup.mouse.click(x, y);
  await quick.click();
  assert.equal(await field.inputValue(), issueDraft + ' Another issue remains.');
  await issuePoint(field);
});

test('editing the popup clears the open quick fix and its stale underline', async t => {
  const { popup, field, quick } = await openQuickCheck(t);
  const { x, y } = await issuePoint(field);
  await popup.mouse.move(x, y);
  await quick.waitFor();
  await field.fill(issueFixed);
  await popup.locator('#result.clean').waitFor();
  await quick.waitFor({ state: 'hidden' });
  assert.equal(await popup.locator('#marks [data-gramatic-mark]').count(), 0);
  assert.equal(await field.inputValue(), issueFixed);
});

test('the website content script also offers issue when hovering over isue', async () => {
  const field = page.locator('#message');
  await field.fill(issueDraft);
  const { x, y } = await issuePoint(field);
  // Force a fresh measurement between entering the word and the hover delay.
  await page.evaluate(() => window.addEventListener('pointermove', () => {
    window.dispatchEvent(new Event('resize'));
  }, { once: true }));
  await page.mouse.move(x, y);
  await apply.waitFor();
  const panel = page.locator('gramatic-assistant section');
  assert.equal(await panel.locator('del').textContent(), 'isue');
  assert.equal(await panel.locator('strong').textContent(), 'issue');
  await apply.click();
  assert.equal(await field.inputValue(), issueFixed);
});

async function expectWebsiteOff(field) {
  await field.fill(original);
  await field.press('Alt+Shift+KeyG');
  await assert.rejects(page.locator('gramatic-assistant').waitFor({
    state: 'attached', timeout: 1500,
  }), errors.TimeoutError);
  assert.equal(await read(field), original);
}

test('clearing consent restores first use and only Allow enables corrections on websites', async t => {
  const popup = await openPopup();
  t.after(() => popup.close());
  const field = page.locator('#message');
  await field.fill(original);
  await review.waitFor();
  await popup.evaluate(() => chrome.storage.local.remove('enabled'));
  await expectWelcome(popup);
  await page.locator('gramatic-assistant').waitFor({ state: 'detached' });
  // Verify the missing key on a fresh page as well as on the existing tab.
  await page.reload();
  await popup.reload();
  await expectWelcome(popup);
  await expectWebsiteOff(field);
  await popup.locator('#allow-web').click();
  await expectChoice(popup, true);
  await review.click();
  assert.equal(await read(field), original);
  await apply.click();
  assert.equal(await read(field), corrected);
});

test('Quick only keeps websites off until opt-in and disabling removes existing suggestions', async t => {
  const popup = await openPopup();
  t.after(() => popup.close());
  const field = page.locator('#message');
  await popup.evaluate(() => chrome.storage.local.remove('enabled'));
  await expectWelcome(popup);
  await popup.locator('#quick-only').click();
  await expectChoice(popup, false);
  await popup.locator('#text').fill(original);
  await popup.locator('#suggestions button').first().click();
  assert.equal(await popup.locator('#text').inputValue(), corrected);
  await popup.reload();
  await expectChoice(popup, false);
  await expectWebsiteOff(field);

  const toggle = popup.locator('#enabled');
  await toggle.check();
  await expectChoice(popup, true);
  await review.click();
  await apply.waitFor();
  await toggle.uncheck();
  await expectChoice(popup, false);
  await page.locator('gramatic-assistant').waitFor({ state: 'detached' });
  await expectWebsiteOff(field);
});

async function betaPopup(t) {
  const popup = await openPopup();
  await popup.evaluate(() => chrome.storage.local.set({enabled: true}));
  t.after(async () => {
    await popup.evaluate(() => chrome.storage.local.remove(['tone', 'siteTones', 'personalWords']));
    await popup.close();
  });
  await popup.locator('#text').waitFor();
  return popup;
}

test('v0.3 the three tones rewrite a PR request and persist without its text', async t => {
  const popup = await betaPopup(t);
  assert.equal(await popup.locator('#tone').inputValue(), 'work');
  await popup.fill('#text', 'Please review this PR.');
  for (const [tone, expected] of [['work', 'Could you review this PR?'], ['casual', 'Can you review this PR?'],
    ['polished', 'Could you please review this PR?']]) {
    await popup.selectOption('#tone', tone);
    await popup.waitForFunction(str => document.querySelector('#suggestions ins')?.textContent === str, expected);
    await popup.locator('#suggestions .apply').first().click();
    assert.equal(await popup.inputValue('#text'), expected);
    await popup.click('#undo');
  }
  await popup.reload();
  await popup.locator('#tone').waitFor();
  assert.equal(await popup.inputValue('#tone'), 'polished');
  assert.deepEqual(await popup.evaluate(() => chrome.storage.local.get(null)), {enabled: true, tone: 'polished'});
});

test('v0.3 a site override survives reload and can revert to the default', async t => {
  const popup = await betaPopup(t);
  // When the toolbar popup opens, the website remains the active tab.
  await page.bringToFront();
  await popup.reload();
  await popup.locator('#site-tone').waitFor();
  assert.equal(await popup.textContent('#site-name'), 'example.test');
  await popup.selectOption('#site-tone','casual');
  await popup.waitForFunction(async () => (await chrome.storage.local.get('siteTones')).siteTones?.['example.test'] === 'casual');
  await page.reload();
  const field = page.locator('#message');
  await field.fill('Please review this PR.');
  await review.click();
  await apply.click();
  assert.equal(await field.inputValue(), 'Can you review this PR?');
  await popup.selectOption('#site-tone','');
  await popup.waitForFunction(async () => !(await chrome.storage.local.get('siteTones')).siteTones?.['example.test']);
  await field.fill('Please review this PR.');
  await review.click();
  await apply.click();
  assert.equal(await field.inputValue(), 'Could you review this PR?');
});

test('v0.3 dictionary works on sites and in popup and honors the exact word the user saved', async t => {
  const popup = await betaPopup(t);
  const sample = 'Please review the deploymnet.';
  await popup.fill('#text', sample);
  await popup.locator('#suggestions .add-word').click();
  await popup.locator('#result.clean').waitFor();
  assert.deepEqual(await popup.evaluate(() => chrome.storage.local.get(null)), {enabled: true,personalWords: ['deploymnet']});
  const field = page.locator('#message');
  await field.fill(sample);
  await assert.rejects(review.waitFor({timeout:800}), errors.TimeoutError);
  await popup.locator('#dictionary summary').click();
  await popup.locator('#personal-words button').click();
  await review.click();
  await apply.click();
  assert.equal(await field.inputValue(), 'Please review the deployment.');
  await popup.fill('#personal-word','bad phrase!');
  await popup.locator('#add-word').click();
  assert.deepEqual(await popup.evaluate(async () => (await chrome.storage.local.get('personalWords')).personalWords), []);
});

test('v0.3 packaged Harper checks a real word confusion offline on request', async t => {
  const popup = await betaPopup(t);
  const sample = 'The fix should not effect other services.';
  const good = 'The fix should not affect other services.';
  await popup.fill('#text',sample);
  await popup.locator('#result.clean').waitFor();
  await popup.click('#deep-check');
  await popup.waitForFunction(() => !document.querySelector('#deep-check').disabled);
  assert.equal(await popup.textContent('#review-note'), 'Deep check complete.');
  await popup.locator('#suggestions .apply').first().click();
  assert.equal(await popup.inputValue('#text'),good);
  const field = page.locator('#message');
  await field.fill(sample);
  await field.press('Alt+Shift+KeyG');
  await apply.click();
  assert.equal(await field.inputValue(), good);
});

test('v0.3 an in-flight reply cannot update a changed or paused editor', async t => {
  const popup = await betaPopup(t);
  const field = page.locator('#message');
  await field.fill('There is a deploymnet problem.');
  await field.press('Alt+Shift+KeyG');
  await field.fill('The release is ready.');
  await popup.uncheck('#enabled');
  await assert.rejects(review.waitFor({ timeout: 800 }), errors.TimeoutError);
  assert.equal(await field.inputValue(),'The release is ready.');
  await popup.check('#enabled');
});
