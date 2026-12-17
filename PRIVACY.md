# Gramatic privacy policy

Effective December 17, 2026 · Gramatic BETA for Chrome

Gramatic checks English spelling, grammar, tone and technical names in the browser. It works without an account. The extension does not send your text to the developer, analytics services or any remote recipient.

## What the extension uses

| Data | Purpose | Lifetime |
| --- | --- | --- |
| Text in the focused, supported field, or text entered in Quick check | Find possible errors, show suggestions and apply edits you select | In memory during review. Quick check keeps the previous draft for Undo until you edit again or close the popup. |
| Editor attributes, text positions and nearby field labels | Skip recognized sensitive fields and draw underlines in the right place | Evaluated locally while checking an editor |
| Checking preference and default tone | Remember which checks and tone you want | Local extension storage until you change them or remove the extension |
| Site hostname and optional tone | Match a site to your chosen tone. The popup can show the active hostname when website checks are enabled. | Gramatic saves only hostnames for which you set a specific tone, until you select **Use default** there or remove the extension. It saves no page paths or visit times. |
| Words you explicitly add | Skip spelling suggestions for your chosen vocabulary | Up to 500 words in local extension storage until you remove them or uninstall Gramatic |

Gramatic does not collect browsing history, sell data, track usage, create advertising profiles or train models. Its worker reads the dictionary and Harper WebAssembly from the installed extension package. It loads no remote code. Only if you select **Proofread** in the popup does it pass that draft to Chrome’s built-in on-device Proofreader. The button is hidden unless Chrome reports that feature is already available locally. Gramatic never requests a model download. The developer cannot retrieve your drafts.

## Where the checker runs

Chrome allows Gramatic to run on HTTP and HTTPS pages and their matching frames so it can find the focused editor. Website checking stays off until you enable it. On first use, choose whether to check only drafts you enter in Quick check or also text on websites. The extension skips password inputs, common code editors, recognized sensitive fields and supported opt-out attributes. A custom form can use labels or controls that Gramatic cannot recognize.

A website controls its own editor. It can read what you type, corrections shown in the page and edits you accept. Website storage, browser features and clipboard history are separate from Gramatic. Avoid typing confidential data into a website that you do not trust.

## Your controls

- Turn off **Check text on websites** in the popup to pause in-page checks. You can continue using Quick check.
- Restrict site access in Chrome's extension settings or remove the extension to clear all its settings. Disabling checks preserves saved preferences.
- Select **Use default** for a website to delete its saved tone. Click a word in **Personal dictionary** to remove it. Do not add secrets to the dictionary.
- Choose **Copy** in Quick check to write the draft to the system clipboard. Gramatic never reads the clipboard. Clear clipboard history using your operating system's controls.
- Close Quick check to discard its draft and undo state. Accepted changes remain in the website editor until you edit or undo them there.

## Questions and changes

The maintainer publishes changes to this policy here. For privacy questions, use [the project issue tracker](https://github.com/MoraesGil/gramatic-chrome/issues). Issues are public. Use a fictional example and leave out private messages, account information, credentials and internal links.
