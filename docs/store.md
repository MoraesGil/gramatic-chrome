# Chrome Web Store listing

## Gramatic BETA

THIS EXTENSION IS FOR BETA TESTING.

Gramatic checks English for pull requests, issue reports and messages inside Chrome. It runs on your device without an account, an API key or a server.

Choose where to check your writing on first use. Quick check reviews drafts you enter in the popup. If you enable website checks, Gramatic also reads the focused text field, including messages, and nearby labels to find mistakes and skip recognized sensitive fields. Websites can still read their own fields.

• Hover over or click an underlined word to see a suggestion and decide whether to apply it.
• Choose Casual, Work (the default) or Polished for common developer requests and replies. You can remember a different tone for a specific site.
• Add project terms to your personal dictionary to skip spelling suggestions for them.
• Select Deep check in the popup or press Alt + Shift + G (Option + Shift + G on Mac) in a supported field to run the bundled Harper grammar checker.
• Use Proofread in the popup if Chrome already has its on-device English Proofreader available.

Gramatic keeps drafts in memory and never sends them to a remote service. It saves only your website checking choice, default tone, words you add and the hostnames and tones you explicitly choose to remember. Close the popup to discard your draft.

This beta can miss mistakes or suggest changes to correct English. Tone suggestions cover common phrases. Extra checks accept up to 4,096 UTF-16 units. Some editors and older Chrome versions only support the review list or Quick check.

## Publisher information

- **Single purpose** — Review English spelling, grammar and tone locally in supported Chrome text fields and in the toolbar popup.
- **Storage** — Local extension storage remembers the user's website checking preference, default tone, personal dictionary words and the hostnames and tones the user explicitly selects for site-specific settings. No drafts, page paths, visit history or usage logs are stored.
- **Website access** — The content script runs in HTTP and HTTPS documents, including frames, to check the active editor when enabled, position underlines and apply approved corrections. It uses field attributes and nearby labels to exclude recognized sensitive editors. The hostname allows users to select a site-specific tone. All processing stays on the device.
- **Data handling** — Drafts may include personal communications and website content. Text, field metadata and correction ranges are processed locally in memory. The extension does not transmit or sell them. The Copy button writes only to the local clipboard.
- **Remote code** — The JavaScript, dictionary and Harper WebAssembly are packaged with the extension. The optional Proofread button calls only Chrome's already-available on-device English API.
- [Privacy policy](https://github.com/MoraesGil/gramatic-chrome/blob/main/PRIVACY.md) · [Support](https://github.com/MoraesGil/gramatic-chrome/issues)

## Listing assets

[Icon](../extension/icons/icon128.png) · [Quick check](images/quick-check.png) · [Website editor](images/inline.png) · [First run](images/first-use.png) · [Small tile](images/tile.png) · [Marquee](images/marquee.png)

## Reviewer instructions

Open the toolbar popup and choose Enable website checks and Quick check. Enter "This PR fixes the isue in the login flow." Hover over isue and select issue. Click Undo. Test "Please review this PR." with Casual, Work and Polished. Check "The fix should not effect other services." with Deep check. Repeat in a standard HTTPS text area with website checks enabled. No sign-in is needed.
