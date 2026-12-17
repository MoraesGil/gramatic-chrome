'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
require('../extension/engine.js');
require('../extension/client.js');
require('../extension/proofreader.js');

test('never downloads or creates a model when on-device proofreading is unavailable', async () => {
  let created = false;
  for (const state of ['downloadable','downloading','unavailable']) {
    globalThis.Proofreader = {availability: async () => state, create: async () => {created = true;}};
    assert.equal(await Gramatic.canProofread(), false);
    await assert.rejects(Gramatic.proofread('Please check this PR.'));
  }
  assert.equal(created, false);
  delete globalThis.Proofreader;
  assert.equal(await Gramatic.canProofread(), false);
});

test('native adapter checks positions, excludes code, respects dictionary and releases the session', async () => {
  let cleaned = false;
  const text = 'Please check the `isue` and the isue in Devkit.';
  const suggestions = ['isue','isue','Devkit'].map((word, i) => {
    const offset = i === 1 ? text.lastIndexOf(word) : text.indexOf(word);
    return {startIndex:offset,endIndex:offset + word.length,correction:'issue'};
  });
  globalThis.chrome = {storage:{local:{get: async () => ({personalWords:['devkit']})}}};
  globalThis.Proofreader = {availability: async () => 'available', create: async () => ({
    proofread: async () => ({corrections:[...suggestions, {startIndex:-1, endIndex:3, correction:'x'}]}),
    destroy() {cleaned = true;}
  })};
  const edits = await Gramatic.proofread(text);
  assert.equal(cleaned,true);
  assert.equal(edits.length,1);
  assert.equal(edits[0].start,text.lastIndexOf('isue'));
  delete globalThis.Proofreader;
  delete globalThis.chrome;
});

test('priority merge never changes overlapping or stale ranges', () => {
  const text = 'This isue affects the deploymnet.';
  const first = Gramatic.check(text)[0];
  const second = {start:22, end:32, original:'deploymnet', replacement:'deployment'};
  const merged = Gramatic.merge(text, [second,first], [
    {...first, replacement:'isle'}, {...first, original:'not there'}, {...second, end:333},
    {start:0,end:9,original:text.slice(0,9),replacement:'Remove'},
  ]);
  assert.deepEqual(merged, [first,second]);
});
