(() => {
  'use strict';

  // Do not request a trial, model install or download. This pass is popup-only.
  const options = {expectedInputLanguages: ['en']};
  const canProofread = async () => {
    try {
      return await globalThis.Proofreader?.availability(options) === 'available';
    } catch { return false; }
  };

  async function proofread(text) {
    if (!text.trim() || text.length > 4096 || !await canProofread()) throw Error('Unavailable');
    const session = await globalThis.Proofreader.create(options);
    try {
      const {corrections} = await session.proofread(text);
      const {personalWords = []} = await chrome.storage.local.get('personalWords');
      const edits = [];
      for (const {startIndex, endIndex, correction} of corrections) {
        if (!Number.isInteger(startIndex) || !Number.isInteger(endIndex) || startIndex < 0 ||
            endIndex < startIndex || endIndex > text.length || typeof correction !== 'string') continue;
        // Give zero-width insertions a visible adjacent word to anchor the suggestion.
        const prefix = startIndex === endIndex ? text.slice(0, startIndex).match(/[a-z]+$/i)?.[0] : '';
        if (prefix == null) continue;
        const start = startIndex - prefix.length;
        const original = text.slice(start, endIndex);
        if (personalWords.includes(original.toLowerCase())) continue;
        edits.push({start, end: endIndex, original, replacement: prefix + correction,
          message: 'On-device suggestion from Chrome. Check the meaning before applying.', rule: 'proofreader'});
      }
      return Gramatic.merge(text, Gramatic.proseOnly(text, edits));
    } finally {
      session.destroy?.();
    }
  }

  Object.assign(globalThis.Gramatic, {canProofread, proofread});
})();
