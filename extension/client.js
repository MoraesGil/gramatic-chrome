(() => {
  'use strict';

  // Earlier passes win a conflict. Keep all offsets relative to the untouched input.
  function merge(text, ...passes) {
    const edits = [];
    for (const pass of passes) {
      for (const edit of pass) {
        const { start, end, original, replacement } = edit;
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 ||
            start >= end || end > text.length || text.slice(start, end) !== original ||
            typeof replacement !== 'string' || original === replacement ||
            edits.some(e => e.start < end && start < e.end)) continue;
        edits.push(edit);
        if (edits.length === 64) break;
      }
      if (edits.length === 64) break;
    }
    return edits.sort((a, b) => a.start - b.start);
  }

  // Protect code, URLs and non-English segments from optional rewriting passes.
  function proseOnly(text, issues) {
    const ranges = [...Gramatic.sentences(text)].filter(s => s.isEnglish);
    return issues.filter(({start, end}) => ranges.some(({offset, source}) =>
      start >= offset && end <= offset + source.length &&
      !source.slice(start - offset, end - offset).includes('\0')));
  }

  // Messages go only to this extension's service worker. No web page receives the draft.
  async function review(text, {tone = 'work', personalWords = [], deep = false} = {}) {
    if (!text?.trim() || text.length > 32768) return [];
    try {
      const response = await chrome.runtime.sendMessage({type:'gramatic:review', text, tone, deep});
      if (response?.issues) return response.issues;
      throw Error('Local check unavailable');
    } catch (err) {
      if (deep) throw err;
      return Gramatic.check(text).filter(e => e.rule !== 'spelling' ||
        !personalWords.includes(e.original.toLowerCase()));
    }
  }

  Object.assign(globalThis.Gramatic, { review, merge, proseOnly });
})();
