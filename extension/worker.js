// Single local worker for all tabs. No editor text is cached across requests.
import './engine.js';
import './client.js';
import './spell.js';
import './style.js';
import {LocalLinter, slimBinary, SuggestionKind} from './vendor/harper.js';

let wordsReady, harperReady;
function loadWords() {
  return wordsReady ??= fetch(chrome.runtime.getURL('words.txt'))
    .then(response => {
      if (!response.ok) throw Error('Missing dictionary');
      return response.text();
    }).then(data => { GramaticSpell.init(data); })
    .catch(error => { wordsReady = null; throw error; });
}

async function loadHarper() {
  // Only an explicit Deep check loads the packaged WebAssembly binary.
  const linter = new LocalLinter({binary: slimBinary});
  // The spelling pass owns project vocabulary. Avoid duplicate and conflicting guesses.
  await linter.setLintConfig({SpellCheck: false, SentenceCapitalization: false});
  return linter;
}

async function deepCheck(text) {
  const linter = await (harperReady ??= loadHarper().catch(error => {
    harperReady = null;
    throw error;
  }));
  const lints = await linter.lint(text, {language: 'markdown', isolateEnglish: true});
  const edits = [];
  for (const lint of lints) {
    let span, suggestions;
    try {
      if (edits.length >= 64 || !lint.suggestion_count() ||
          /^(Spelling|Capitalization|Punctuation|Formatting)$/i.test(lint.lint_kind())) continue;
      span = lint.span();
      const original = lint.get_problem_text();
      if (!original || text.slice(span.start, span.end) !== original) continue;
      suggestions = lint.suggestions();
      const suggestion = suggestions[0];
      const addition = suggestion.kind() === SuggestionKind.InsertAfter;
      const replacement = (addition ? original : '') + suggestion.get_replacement_text();
      edits.push({start: span.start, end: span.end, original, replacement,
        rule: 'grammar', message: lint.message()});
    } finally {
      suggestions?.forEach(s => s.free());
      span?.free();
      lint.free();
    }
  }
  return Gramatic.proseOnly(text, edits);
}

async function review({text, tone, deep}, sender) {
  const popup = sender.url === chrome.runtime.getURL('popup.html');
  const settings = await chrome.storage.local.get(['enabled', 'tone', 'siteTones', 'personalWords']);
  if (typeof settings.enabled !== 'boolean' || (!popup && !settings.enabled)) return [];
  if (!popup) {
    const site = new URL(sender.url).hostname;
    tone = settings.siteTones?.[site] || settings.tone;
  }
  const personal = Array.isArray(settings.personalWords) ? settings.personalWords : [];
  const accepted = new Set(personal);
  const keep = e => !accepted.has(e.original.toLowerCase());
  const direct = Gramatic.check(text).filter(e => e.rule !== 'spelling' || keep(e));
  const phrases = GramaticStyle.check(text, tone);
  await loadWords();
  const spelling = GramaticSpell.check(text, personal).filter(keep);
  const extra = deep && text.length <= 4096 ? (await deepCheck(text)).filter(keep) : [];
  const caps = direct.filter(e => e.rule === 'capitalization');
  for (const edit of spelling) {
    if (caps.some(e => e.start === edit.start && e.end === edit.end)) {
      edit.replacement = edit.replacement[0].toUpperCase() + edit.replacement.slice(1);
    }
  }
  return Gramatic.merge(text, phrases, direct.filter(e => e.rule !== 'capitalization'), spelling, caps, extra);
}

chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (sender.id !== chrome.runtime.id || request?.type !== 'gramatic:review' ||
      typeof request.text !== 'string' || request.text.length > 32768) return;
  review(request, sender).then(issues => respond({issues}), () => respond({error: true}));
  return true;
});
