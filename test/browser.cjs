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

let context, page, review, apply;
before(async () => {
  // An empty userDataDir gives Playwright a disposable profile.
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    executablePath: process.env.CHROMIUM_PATH,
    headless: true,
    args: [
      '--disable-extensions-except=' + extension,
      '--load-extension=' + extension,
      '--disable-background-networking',
      '--host-resolver-rules=MAP * ~NOTFOUND',
    ],
  });
});
after(async () => context?.close());

beforeEach(async () => {
  page = await context.newPage();
  page.setDefaultTimeout(5000);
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
  const popup = await context.newPage();
  try {
    // Chromium derives the unpacked extension ID from the absolute path.
    const pathHash = require('node:crypto').createHash('sha256')
      .update(require('node:fs').realpathSync(extension)).digest('hex').slice(0, 32);
    const id = pathHash.replace(/./g, n => String.fromCharCode(97 + parseInt(n, 16)));
    await popup.goto('chrome-extension://' + id + '/popup.html');
    await popup.locator('#apply-all').click({ timeout: 5000 });
    assert.equal(await popup.locator('#text').inputValue(), 'This PR fixes the issue in the login flow.');
    await popup.locator('#undo').click();
    assert.equal(await popup.locator('#text').inputValue(), 'This PR fix teh issue in the login flow.');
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
