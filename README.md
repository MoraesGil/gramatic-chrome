<div align="center">
  <img src="extension/icons/icon128.png" width="72" alt="">
  <h1>Gramatic</h1>
  <p><strong>Offline English checks for people who write code.</strong></p>
  <p>Catch typos in pull requests, issues and messages as you type in Chrome.</p>
  <p>
    <a href="#install-the-beta"><strong>Install the beta</strong></a> ·
    <a href="#try-it-in-30-seconds">Try an example</a> ·
    <a href="PRIVACY.md">Privacy</a> ·
    <a href="CONTRIBUTING.md">Contribute</a>
  </p>
</div>

![The Gramatic Quick check editor underlines isue and offers issue next to the word.](docs/images/quick-check.png)

**Gramatic runs inside Chrome.** A small set of English rules checks the field you're editing. Review each suggestion before it changes your text. No account, API key, model download or background server is required.

## Install the beta

1. [Download the 0.2.3 beta source ZIP](https://github.com/MoraesGil/gramatic-chrome/archive/refs/tags/v0.2.3-beta.1.zip) and extract it to a folder you plan to keep.
2. Open `chrome://extensions`. Turn on **Developer mode** and choose **Load unpacked**.
3. Select the **`extension/`** folder inside the extracted project. It contains `manifest.json`.
4. Open Gramatic from Chrome's Extensions menu. [Choose where to check](docs/images/first-use.png) with **Enable website checks and Quick check** or **Use Quick check only**. Refresh existing tabs for website suggestions.

Keep Developer mode on for this unpacked installation. To update, replace the contents of the same folder, select **Reload** on the extension card and refresh your tabs. You can also clone this repository and load `extension/` directly. There is no build step for local use.

## Try it in 30 seconds

Paste this line into **Quick check** or a regular website text area.

```text
This PR fixes the isue in the login flow.
```

Hover over **isue** or click it. Select **issue** to change that occurrence. In Quick check, choose **Undo** to bring the typo back. On a website, use your editor's undo shortcut.

![A review comment with a suggestion for isue anchored beside the typo.](docs/images/inline.png)

| When you see | What you can do |
| --- | --- |
| A red underline | Review spelling or grammar. Try `This PR fix the bug.` |
| A blue underline | Check capitalization. Try `We use github.` |
| A suggestion on a website | Pick the replacement, choose **Ignore**, or press **Esc** to dismiss it. |
| The **G** counter | Open the first suggestion with a click or **Alt + Shift + G** (**Option + Shift + G** on Mac). |
| Several changes in Quick check | Review the list or use **Apply all**. **Copy** writes the draft to your clipboard. |

Website checks start only after you enable them. Use **Check text on websites** in the popup to change your choice at any time.

## Built for developer writing

The checker recognizes phrases such as `an API`, `a URL` and `a user`. It checks common verb forms, repeated words, contractions and misspellings like `dependancy` and `enviroment`. It skips common code patterns, identifiers, links, inline code and fenced blocks.

```text
Focused editor → field checks → local English rules → underline → your decision
```

The website checker waits for a 320 ms typing pause. It measures visible words with browser ranges and draws a separate layer above the editor. Text remains selectable. The toolbar popup uses the same rules and measurement code.

### What stays on your device

- The extension runs on HTTP and HTTPS pages and matching frames to reach the active editor. Chrome lets you restrict site access.
- It keeps text in memory and stores only the website toggle. It sends no drafts, telemetry or requests to a remote service.
- The website itself can read its fields and edits. Gramatic skips password inputs, recognized sensitive fields and common code editors. Custom fields can escape these checks.

Read the [privacy policy](PRIVACY.md) for details and controls.

### Beta limits

Suggestions cover a finite set of English patterns. They can miss mistakes or flag valid writing. A check accepts up to 32,768 UTF-16 code units and returns up to 64 suggestions. Rich-text edits stay inside one text node.

Chrome versions without `createValueRange` keep the review list and website counter for plain fields. Custom editors, PDF viewers, browser pages, canvas editors and fields that opt out of spell checking may require Quick check. Copy your draft before closing the popup.

## Develop and test

Use Node.js 22 or later and npm. Playwright is a development dependency.

```sh
npm ci
npm test
npx playwright install chromium
npm run test:browser
npm run build
```

Browser tests run the real extension in a disposable Chromium profile with synthetic pages. Use `CHROMIUM_PATH` to select an existing Chrome for Testing executable. Packaging requires `zip` and includes only the runtime files in `dist/gramatic-0.2.3.zip`.

| Start here | Responsibility |
| --- | --- |
| [engine.js](extension/engine.js) | Tokenization, developer vocabulary and corrections |
| [inline.js](extension/inline.js) | Word positions and underlines |
| [content.js](extension/content.js) | Website integration, field safeguards and native undo |
| [popup.js](extension/popup.js) | Quick check, bulk edits and the website toggle |

[Report a missed correction](https://github.com/MoraesGil/gramatic-chrome/issues/new?template=language.yml) with a short, invented sentence. Include a correct sentence that should stay unchanged if you can. See the [contribution guide](CONTRIBUTING.md) and [release notes](CHANGELOG.md).
