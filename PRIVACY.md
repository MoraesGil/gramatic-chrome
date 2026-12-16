# Gramatic privacy policy

Effective December 16, 2026 · Gramatic BETA for Chrome

Gramatic checks English spelling, grammar and technical names in the browser. It works without an account. The extension does not send your text to the developer, a language model, analytics services or any other recipient.

## What the extension uses

| Data | Purpose | Lifetime |
| --- | --- | --- |
| Text in the focused, supported field, or text entered in Quick check | Find possible errors, show suggestions and apply edits you select | In memory during review. Quick check keeps the previous draft for Undo until you edit again or close the popup. |
| Editor attributes, text positions and nearby field labels | Skip recognized sensitive fields and draw underlines in the right place | Evaluated locally while checking an editor |
| Website checking preference | Remember whether website checking is enabled | One boolean in Chrome's local extension storage until changed or the extension is removed |

Gramatic does not collect browsing history, sell data, track usage, create advertising profiles or train models. Its bundled code contains no network client or remote code. The developer cannot retrieve your drafts.

## Where the checker runs

Chrome allows Gramatic to run on HTTP and HTTPS pages and their matching frames so it can find the focused editor. Website checking stays off until you enable it. On first use, choose whether to check only drafts you enter in Quick check or also text on websites. The extension skips password inputs, common code editors, recognized sensitive fields and supported opt-out attributes. A custom form can use labels or controls that Gramatic cannot recognize.

A website controls its own editor. It can read what you type, corrections shown in the page and edits you accept. Website storage, browser features and clipboard history are separate from Gramatic. Avoid typing confidential data into a website that you do not trust.

## Your controls

- Turn off **Check text on websites** in the popup to pause in-page checks. You can continue using Quick check.
- Restrict site access in Chrome's extension settings or remove the extension to clear its stored preference.
- Choose **Copy** in Quick check to write the draft to the system clipboard. Gramatic never reads the clipboard. Clear clipboard history using your operating system's controls.
- Close Quick check to discard its draft and undo state. Accepted changes remain in the website editor until you edit or undo them there.

## Questions and changes

The maintainer publishes changes to this policy here. For privacy questions, use [the project issue tracker](https://github.com/MoraesGil/gramatic-chrome/issues). Issues are public. Use a fictional example and leave out private messages, account information, credentials and internal links.
