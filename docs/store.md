# Chrome Web Store listing

## Gramatic BETA

**THIS EXTENSION IS FOR BETA TESTING.**

Open the extension first and choose where to check text. Quick check reviews drafts you enter in the popup. If you enable website checks, Gramatic also reads the active text field, including messages, and nearby labels to suggest corrections and skip sensitive fields. All checks run on your device. Only your preference is saved.

Check your English while writing pull requests, issue descriptions and messages. Gramatic highlights likely mistakes and offers a replacement next to the word. Hover or click to review it. You decide which changes to apply.

- Check common spelling errors, verb forms, repeated words and technical names.
- Use Quick check in the toolbar to review a draft, apply several fixes and copy the result.
- Turn off website suggestions when you want to use only the popup.

Gramatic runs locally inside Chrome. It requires no account, API key or remote service. Your writing stays on your device as far as Gramatic is concerned. Websites still control their own fields.

The beta uses a limited set of English rules. It may miss a typo or flag a correct phrase. In custom editors or older Chrome versions, use Quick check or the review list.

## Publisher information

- **Single purpose** — Review and correct English text locally in supported Chrome editors and the toolbar popup.
- **Storage** — Saves one local boolean for the website checking preference.
- **Website access** — The content script runs in HTTP and HTTPS documents, including frames, to check the active editor, position the underlines and apply approved corrections. It examines field attributes and labels to exclude recognized sensitive editors.
- **Data handling** — Drafts may include personal communications and website content. Text, field metadata and correction ranges are processed locally in memory. The extension does not transmit or sell them. The Copy button writes only to the local clipboard.
- **Remote code** — All checking logic, JavaScript and assets are packaged with the extension.
- [Privacy policy](https://github.com/MoraesGil/gramatic-chrome/blob/main/PRIVACY.md) · [Support](https://github.com/MoraesGil/gramatic-chrome/issues)

## Listing assets

[Icon](../extension/icons/icon128.png) · [Quick check](images/quick-check.png) · [Website editor](images/inline.png) · [First run](images/first-use.png) · [Small tile](images/tile.png) · [Marquee](images/marquee.png)

## Reviewer instructions

Open the toolbar popup and select **Enable website checks and Quick check**. Enter `This PR fixes the isue in the login flow.` and hover over **isue**. Select **issue** and verify the corrected sentence. Click **Undo** to restore the draft. Repeat in a standard text area on an HTTPS page with website checking enabled. No sign-in is needed.
