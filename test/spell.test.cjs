'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../extension/engine.js');
require('../extension/spell.js');

const { init, check } = globalThis.GramaticSpell;
const words = fs.readFileSync(path.join(__dirname, '../extension/words.txt'), 'utf8');
init(words);

function pairs(text, personal) {
  return check(text, personal).map(({ start, end, original, replacement, rule, message }) => {
    assert.equal(text.slice(start, end), original);
    assert.equal(rule, 'spelling');
    assert.ok(message);
    return [original, replacement];
  });
}

test('Hunspell expansion preserves suffixes, cross-products and recognition-only words', () => {
  const [candidates, recognized] = words.trim().split('\n\n').map(s => new Set(s.split('\n')));
  for (const word of ['dependencies', 'deploying', 'reissued', 'requests', 'reconnected', 'validated']) {
    assert.ok(candidates.has(word), word);
  }
  // Flagged entries remain available for recognition only.
  const dic = path.join(path.dirname(require.resolve('dictionary-en')), 'index.dic');
  const flagged = fs.readFileSync(dic, 'utf8').split(/\r?\n/)
    .filter(entry => /^[a-z]{4,25}\/.*!/.test(entry)).map(entry => entry.split('/')[0]);
  assert.ok(flagged.length > 0);
  for (const word of flagged) assert.ok(recognized.has(word) && !candidates.has(word));
  assert.ok(recognized.has('github') && !candidates.has('github'));
  assert.deepEqual(check('The dependencies were reissued and all the requests were validated.'), []);
});

test('ordinary English, missing, extra, swapped and substituted letters', () => {
  assert.deepEqual(pairs('Please check my speling and grammer. The ligthweight libray is usefull.'), [
    ['speling', 'spelling'], ['grammer', 'grammar'], ['ligthweight', 'lightweight'],
    ['libray', 'library'], ['usefull', 'useful'],
  ]);
});

test('UTF-16 offsets, capitalization and case-insensitive personal dictionary', () => {
  const text = '🚀 Speling is hard.\r\nPlease check the resposne and speling.';
  assert.deepEqual(pairs(text), [['Speling', 'Spelling'], ['resposne', 'response'], ['speling', 'spelling']]);
  assert.deepEqual(pairs(text, ['SpElInG']), [['resposne', 'response']]);
  assert.deepEqual(pairs(text, new Set(['RESPOSNE'])), [['Speling', 'Spelling'], ['speling', 'spelling']]);
  assert.equal(check(text)[0].start, text.indexOf('Speling'));
});

test('skip protected code, links, identifiers, accented words and Portuguese', () => {
  for (const input of [
    'Use `speling`, getSpeling, misspelt_resposne, speling.js, resposne(), and @speling.',
    'See https://example.test/resposne?word=speling and speling@example.test.',
    '~~~js\nThe speling is wrong.\n~~~\n```\nPlease check the resposne.\n```',
    'const phrase = "Please correct this speling."\ngit checkout resposne',
    'O documento foi atualizado. Vou testar a API e revisar a PR.',
    'Ainda falta corrigir algumas palavras deste documento. O erro ocorreu ontem.',
    'Please leave café, résumé and naïve alone.',
    'Documento. Cliente. Problema. Senha. Testar.',
  ]) assert.deepEqual(check(input), [], input);
});

test('leave technical terms, common dialects, names, short tokens and ambiguous edits alone', () => {
  for (const input of [
    'Our async middleware connects the frontend to the backend. The deployment uses Docker and Kubernetes.',
    'We use TypeScript, JavaScript, PostgreSQL, GraphQL, webhooks, OAuth and JSON.',
    'The refactor lets us destructure a readonly property and roll back the hotfix.',
    'They travelled to the centre to analyse the favourite colours of the neighbourhood.',
    'Please optimise the behaviour of the organisation’s programme. The licence was cancelled.',
    'The behavior of the organization depends on localization. They analyzed the colors.',
    'Apolo is a developer. Ask Chirsten to review the document.',
    'Please use fiish and wordd to test ambiguity. The CI bot is OK.',
  ]) assert.deepEqual(check(input), [], input);
});

test('bounded suggestions and shared truncation do not complete a partial word', () => {
  assert.equal(check('Please fix the resposne. '.repeat(1000)).length, 64);
  const start = ' '.repeat(32768 - 'resposne'.length);
  assert.deepEqual(check(start + 'resposnex'), []);
  assert.deepEqual(check(null), []);
});

function variants(word) {
  const result = new Set();
  for (let i = 0; i < word.length; i++) {
    result.add(word.slice(0, i) + word.slice(i + 1));
    if (i + 1 < word.length) {
      result.add(word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2));
    }
  }
  result.delete(word);
  return result;
}

// Synthetic regression set only. These terms are part of the preferred vocabulary,
// so the result is not an estimate of recall on independent, real-world writing.
test('378 distinct omissions and adjacent swaps in 20 common developer terms', () => {
  const targets = [
    'issue', 'request', 'response', 'dependency', 'authentication', 'deployment', 'environment',
    'configuration', 'repository', 'documentation', 'implementation', 'parameter', 'performance',
    'database', 'connection', 'permission', 'validation', 'middleware', 'integration', 'migration',
  ];
  let attempts = 0;
  for (const target of targets) {
    assert.deepEqual(check(target), []);
    for (const typo of variants(target)) {
      assert.deepEqual(pairs(typo), [[typo, target]], typo);
      attempts++;
    }
  }
  assert.equal(attempts, 378);
});

// Broader vocabulary, chosen outside the preferred list. Allow abstention on
// plausible alternatives and track wrong guesses separately from omissions.
test('additional omission and swap benchmark in English sentences', t => {
  const targets = `
    accessibility adapter analysis animation attachment availability battery binary boundary
    breakpoint cancellation calendar compression concurrency conversation copyright customization
    customer deadline declaration dictionary efficiency encryption expression frequency hardware
    hypothesis infrastructure keyboard latency layout leadership location management maintenance
    notification operating organization presentation privacy productivity publishing reconciliation
    resolution schedule signature snapshot streaming synchronization temporary transformation
    troubleshooting unexpected university upgrade usability verification wavelength
  `.trim().split(/\s+/);
  let correct = 0, skipped = 0, incorrect = 0;
  for (const word of targets) {
    assert.deepEqual(check('Please check the ' + word + '.'), []);
    for (const typo of variants(word)) {
      const edits = check('Please check the ' + typo + '.');
      if (!edits.length) skipped++;
      else if (edits.length === 1 && edits[0].original === typo && edits[0].replacement === word) correct++;
      else incorrect++;
    }
  }
  const total = correct + skipped + incorrect;
  t.diagnostic(`${total} variants: ${correct} correct, ${skipped} skipped, ${incorrect} incorrect`);
  assert.equal(total, 1076);
  assert.ok(correct / total >= 0.9);
  assert.ok(incorrect / total < 0.01);
});
