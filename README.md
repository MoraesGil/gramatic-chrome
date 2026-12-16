# Gramatic

**Offline English suggestions for developers in Chrome.** A small Manifest V3 extension for everyday messages, issue descriptions and code reviews.

> This PR fix teh issue in the login flow.<br>
> → This PR fixes the issue in the login flow.

## Install the beta

1. Download [the source ZIP](https://github.com/moraesgil/gramatic-chrome/archive/refs/heads/main.zip) and extract it to a permanent folder, or clone this repository.
2. Open `chrome://extensions`, enable **Developer mode** and click **Load unpacked**.
3. Select the **extension** folder containing `manifest.json`. Keep it in place. Leave **Developer mode** on while using the beta. Chrome can disable unpacked extensions when this setting is off.
4. Reload any tabs that were already open. Pin Gramatic from the Extensions menu for quick access.

For updates, replace the files in the same location, click **Reload** on the Gramatic card and refresh your tabs.

## Write and review

| Action | Result |
| --- | --- |
| Type in an ordinary web text field | After a short pause, the field shows red underlines for corrections and blue underlines for capitalization and technical names. |
| Hover over an underline or click the word | See the suggestion beside that occurrence. Click the suggested text or **Apply** to change it. **Ignore** hides only that occurrence until the next check. **Esc** closes the card. |
| Click **G** or press **Alt + Shift + G** (Option + Shift + G on Mac) | Review the first suggestion, even when an inline mark is unavailable. |
| Use the browser's Undo shortcut | Undo an accepted edit where the editor supports native undo. |
| Open the toolbar popup | Edit an example, paste a draft, apply one or all suggestions, undo the last change, or copy the result. |
| Turn off **Check text on websites** | Pause site suggestions. The popup still works. |

## How it works

```text
Focused field → eligibility check → 320 ms pause → local English rules
                                                      ↓
                                      Underline → Review → Apply or ignore
```

The checker uses English grammar patterns, a typo dictionary and developer vocabulary. It handles common subject–verb errors, articles, verb forms, repeated words, contractions, and spelling such as `dependancy` and `enviroment`. It skips common URLs, identifiers, inline code and fenced code. The browser runs plain JavaScript with no model, native helper, server or runtime dependencies.

The extension measures text with native DOM ranges in rich text and Chrome's value ranges in plain inputs. It draws marks in a separate layer. Clicking and dragging still selects the original text. Chrome builds without value ranges keep the **G** counter and keyboard shortcut on plain fields.

**Beta limits.** Rules miss some errors and can produce false positives. Check suggestions before applying them. Language and code detection use heuristics. A check covers at most 32,768 UTF-16 units and returns up to 64 suggestions. Large fields are skipped. Rich-text changes stay inside a single text node. Custom editors, browser pages, PDF viewers and canvas-based editors may need the popup. The popup discards your draft on close.

## Privacy and permissions

- The extension runs on HTTP and HTTPS pages, including matching frames, so it can check the focused editor. Restrict access in Chrome's extension settings if you prefer.
- It handles plain text inputs, textareas and standard contenteditable editors. It skips password fields, recognized sensitive fields, common code editors and fields marked with `spellcheck="false"` or `data-gramatic="off"`. These checks cannot identify every custom field.
- It keeps drafts in memory. The only stored preference is the website toggle in `chrome.storage.local`. The extension has no analytics or network requests. **Copy** writes to your clipboard on request.
- The website controls its own fields and can see edits and displayed suggestions. Do not use any website for text you do not trust it to handle.

## Develop

Use Node.js 22+ and npm. Run these commands from the project root.

```sh
npm ci
npm test
npx playwright install chromium
npm run test:browser
npm run build
```

The integration suite loads the unpacked extension in a disposable Chromium profile with synthetic pages. Set `CHROMIUM_PATH` to use an existing Chromium or Chrome for Testing executable. Packaging uses the `zip` command and an explicit file list, producing `dist/gramatic-0.2.0.zip`. Only the contents of `extension/` ship.

The standalone rules are in [engine.js](extension/engine.js). Add examples and counterexamples in [engine.test.cjs](test/engine.test.cjs) when changing a rule.
