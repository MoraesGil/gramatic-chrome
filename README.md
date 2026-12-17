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

**Gramatic runs inside Chrome.** The beta checks spelling, grammar and tone in the field you're editing. Review each suggestion before it changes your text. No account, API key, model download or background server is required.

## Write for the conversation

Choose **Default tone** in the popup. On a supported website, use **On [site]** to save a different tone for that hostname. **Use default** removes that choice. Quick check always uses the default. No site gets a preset automatically.

Try `Please review this PR.` in Quick check.

| Tone | Suggested wording | Example use |
| --- | --- | --- |
| Casual | Can you review this PR? | A chat with a teammate |
| **Work** (default) | Could you review this PR? | Day-to-day code review |
| Polished | Could you please review this PR? | A request to another team |

Gramatic offers alternatives for familiar developer requests, status updates and replies. A tone suggestion can appear on a grammatically correct sentence. You choose whether it fits. The patterns preserve ticket numbers and code by skipping requests they cannot safely rewrite.

## Install the beta

1. [Download the 0.3.0 beta source ZIP](https://github.com/MoraesGil/gramatic-chrome/archive/refs/tags/v0.3.0-beta.1.zip) and extract it to a folder you plan to keep.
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
| The **G** counter | Click to review suggestions. **Alt + Shift + G** (**Option + Shift + G** on Mac) requests a deeper check in the active field. |
| Several changes in Quick check | Review the list or use **Apply all**. **Copy** writes the draft to your clipboard. |

Website checks start only after you enable them. Use **Check text on websites** in the popup to change your choice at any time.

## Built for developer writing

The popup and supported editors share one local worker. There are three ways to review a draft.

1. **Quick check** runs automatically after a typing pause. It combines local English rules, tone patterns and a spelling index built from the US English Hunspell dictionary. Add up to 500 words to **Personal dictionary**. Click a saved word to remove it.
2. **Deep check** runs [Harper](https://github.com/Automattic/harper) on demand. The WebAssembly file ships in the extension. It loads on the first deep check in a worker session. Try `The fix should not effect other services.` to see **affect**.
3. **Proofread** appears only when Chrome reports its built-in English Proofreader is already available locally. This optional popup action requires no model download by Gramatic. The other checks work without this API.

The checker recognizes phrases such as `an API`, `a URL` and `a user`. It checks common verb forms, repeated words, contractions and misspellings like `dependancy` and `enviroment`. It skips common code patterns, identifiers, links, inline code and fenced blocks.

```text
Focused editor → field checks → local English rules → underline → your decision
```

The website checker waits for a 320 ms typing pause. It measures visible words with browser ranges and draws a separate layer above the editor. Text remains selectable. The toolbar popup uses the same rules and measurement code.

### What stays on your device

- The extension runs on HTTP and HTTPS pages and matching frames to reach the active editor. Chrome lets you restrict site access.
- It keeps drafts in memory. Local storage holds your website toggle, default tone, words you add and the specific hostnames and tones you choose to save. Gramatic sends no drafts or telemetry to a remote service.
- The website itself can read its fields and edits. Gramatic skips password inputs, recognized sensitive fields and common code editors. Custom fields can escape these checks.

Read the [privacy policy](PRIVACY.md) for details and controls.

### Beta limits

Suggestions cover a finite set of English patterns. They can miss mistakes or flag valid writing. Quick check accepts up to 32,768 UTF-16 code units and returns up to 64 suggestions. Deep check and Proofread accept up to 4,096 units. Rich-text edits stay inside one text node.

Chrome versions without `createValueRange` keep the review list and website counter for plain fields. Custom editors, PDF viewers, browser pages, canvas editors and fields that opt out of spell checking may require Quick check. Copy your draft before closing the popup.

## What the spelling tests measure

The [spelling tests](test/spell.test.cjs) remove one letter or swap adjacent letters in technical words. The beta recovered 378 of 378 variants of 20 preferred words. In a separate set of 58 terms, it recovered 993 of 1,076 variants, skipped 80 and suggested 3 incorrect replacements. These are synthetic examples. They do not measure general grammar, fluency or performance on real conversations.

## Develop and test

Use Node.js 22 or later and npm. Playwright is a development dependency.

```sh
npm ci
npm run vendor
npm test
npx playwright install chromium
npm run test:browser
npm run build
```

The checked-in dictionary and Harper runtime let you load the extension straight from a release. `npm run vendor` rebuilds them from the locked dependencies. See the [dictionary notice](extension/dictionary-notice.txt) and [Harper license](extension/vendor/harper-license.txt). The release ZIP is about 8.7 MB, mostly the optional deep checker.

Browser tests run the real extension in a disposable Chromium profile with synthetic pages. Use `CHROMIUM_PATH` to select an existing Chrome for Testing executable. Packaging requires `zip` and includes only the runtime files in `dist/gramatic-0.3.0.zip`.

| Start here | Responsibility |
| --- | --- |
| [engine.js](extension/engine.js) | Tokenization, developer vocabulary and corrections |
| [worker.js](extension/worker.js) | Local review requests and optional Harper checks |
| [style.js](extension/style.js) | Technical English and three tone presets |
| [spell.js](extension/spell.js) | Spelling candidates and personal vocabulary |
| [inline.js](extension/inline.js) | Word positions and underlines |
| [content.js](extension/content.js) | Website integration, field safeguards and native undo |
| [popup.js](extension/popup.js) | Quick check, bulk edits and the website toggle |

[Report a missed correction](https://github.com/MoraesGil/gramatic-chrome/issues/new?template=language.yml) with a short, invented sentence. Include a correct sentence that should stay unchanged if you can. See the [contribution guide](CONTRIBUTING.md) and [release notes](CHANGELOG.md).
