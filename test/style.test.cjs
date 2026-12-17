"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
require("../extension/style.js");
const {check} = globalThis.GramaticStyle;

function apply(text, tone) {
  let cursor = 0;
  let output = "";
  for (const e of check(text, tone)) {
    assert.ok(e.start >= cursor && e.end > e.start && e.end <= text.length);
    assert.equal(text.slice(e.start, e.end), e.original);
    assert.notEqual(e.original, e.replacement);
    assert.ok(e.message && e.rule);
    output += text.slice(cursor, e.start) + e.replacement;
    cursor = e.end;
  }
  return output + text.slice(cursor);
}

test("common Portuguese-to-English phrasing in development work", () => {
  for (const [input, expected] of [
    ["We will do a deploy tomorrow.", "We will deploy tomorrow."],
    ["Can you help me in this issue?", "Could you help me with this issue?"],
    ["I am working in this issue.", "I'm working on this issue."],
    ["I have a doubt about this PR.", "I have a question about this PR."],
    ["The endpoint don't works.", "The endpoint doesn't work."],
    ["I did a deploy yesterday.", "I deployed yesterday."],
    ["Please explain me the error.", "Please explain the error to me."],
    ["We made a deployment of the app yesterday.", "We deployed the app yesterday."],
    ["I made a PR for the fix.", "I opened a PR for the fix."],
    ["I'm waiting your feedback.", "I'm waiting for your feedback."],
    ["Could you explain me why it failed?", "Could you explain to me why it failed?"],
    ["It works in my machine.", "It works on my machine."],
    ["I tested in my local.", "I tested locally."],
    ["We deployed it in production.", "We deployed it to production."],
    ["We're discussing about the issue.", "We're discussing the issue."],
    ["I am unable to access to the page.", "I can't access the page."],
    ["I need that you check the logs.", "I need you to check the logs."],
    ["How can I do to fix it?", "How can I fix it?"],
    ["I look forward to hear from you.", "I look forward to hearing from you."],
    ["Can you tell me what is the problem?", "Can you tell me what the problem is?"],
    ["Do you know why is it failing?", "Do you know why it is failing?"],
    ["I’ve fixed the issue yesterday.", "I fixed the issue yesterday."],
    ["It doesn’t matches the test.", "It doesn't match the test."],
    ["The API dont returns JSON.", "The API doesn't return JSON."],
  ]) assert.equal(apply(input), expected, input);
});

test("requests, updates and replies vary across tones without adding commitments", () => {
  const tones = ["casual", "work", "polished"];
  for (const [input, ...variants] of [
    ["Hi team, please review this PR.", "Hi team, can you review this PR?", "Hi team, could you review this PR?", "Hi team, could you please review this PR?"],
    ["Please explain me the error.", "Can you explain the error to me?", "Please explain the error to me.", "Could you please explain the error to me?"],
    ["Could you take a look on this PR", "Can you take a look at this PR?", "Could you take a look at this PR?", "Could you please take a look at this PR?"],
    ["Please review this PR.", "Can you review this PR?", "Could you review this PR?", "Could you please review this PR?"],
    ["Can you please check the logs?", "Can you check the logs?", "Could you check the logs?", "Could you please check the logs?"],
    ["Could you give me a feedback on this PR?", "Can you give me feedback on this PR?", "Could you give me feedback on this PR?", "Could you please give me feedback on this PR?"],
    ["Any update about this ticket?", "Any updates on this ticket?", "Do you have an update on this ticket?", "Could you share an update on this ticket?"],
    ["I will keep you posted.", "I'll keep you posted.", "I'll keep you updated.", "I will keep you updated."],
    ["The PR is ready to be reviewed.", "The PR's ready for review.", "The PR is ready for review.", "The pull request is ready for review."],
    ["Thanks for your feedback!", "Thanks for the feedback!", "Thanks for your feedback!", "Thank you for your feedback!"],
    ["Sorry for the delay.", "Sorry about the delay.", "Sorry for the delay.", "I apologize for the delay."],
  ]) {
    assert.equal(apply(input), variants[1]);
    assert.equal(apply(input, "unknown"), variants[1]);
    tones.forEach((tone, i) => {
      assert.equal(apply(input, tone), variants[i], input);
      assert.deepEqual(check(variants[i], tone), [], "Stable " + tone + " rewrite of " + input);
    });
  }
});

test("valid phrases, capability questions and compound subjects stay intact", () => {
  for (const line of [
    "I have doubts about this change.",
    "I have a doubt about whether this is correct.",
    "I made a PR review checklist.",
    "I am working in the issue tracker.",
    "I am working in this repository.",
    "I am working in the office.",
    "I have access to the dashboard.",
    "They built a feedback loop.",
    "I'm waiting for a feedback form.",
    "The endpoint and the app don't work.",
    "The tests on this server don't pass.",
    "It doesn't work.",
    "Can you run this build on ARM?",
    "Can you review this PR or should I ask someone else?",
    "Please review this PR when you have time.",
    "The tests run in my local environment.",
    "I look forward to work tomorrow.",
    "The fan in my laptop works.",
    "I have a deployment scheduled for tomorrow.",
    "I did a deployment check yesterday.",
  ]) assert.deepEqual(check(line), [], line);
});

test("Portuguese, inline code, links, shell commands and fenced blocks are protected", () => {
  for (const text of [
    "Preciso traduzir I did a deploy yesterday.",
    "Olá, I have a doubt about this PR.",
    "Você pode corrigir The endpoint don't works?",
    "Use `I did a deploy yesterday` in a test.",
    "const note = 'I did a deploy yesterday.';",
    "git commit -m \"I did a deploy yesterday\"",
    "https://example.test/I+did+a+deploy+yesterday /tmp/pr/drafts",
    "See [I did a deploy yesterday](https://example.org/).",
    "~~~js\nPlease review this PR.\n~~~",
    "```\nI did a deploy yesterday.\n```",
    "Please review `this PR`.",
  ]) assert.deepEqual(check(text), [], text);
});

test("UTF-16 offsets are exact across mixed prose, emoji, CRLF and protected text", () => {
  const prefix = "🧑‍💻 Tudo certo.\r\nSee https://example.org/path. ";
  const text = prefix + "The endpoint don't works. I did a deploy yesterday.\n`don't works`";
  assert.equal(check(text)[0].start, prefix.length);
  assert.equal(apply(text), prefix + "The endpoint doesn't work. I deployed yesterday.\n`don't works`");
  assert.equal(apply("🛠️ I did a deploy yesterday."), "🛠️ I deployed yesterday.");
});

test("the local checker is deterministic, bounded and tolerant of invalid input", () => {
  for (const value of [null, undefined, 10, {}, "", "\n"]) assert.deepEqual(check(value), []);
  const many = "Please review this PR. ".repeat(500);
  assert.equal(check(many).length, 64);
  assert.deepEqual(check(many), check(many));
  assert.deepEqual(check(" ".repeat(32768) + "Please review this PR."), []);
});

test('developer reports distinguish missing values, dates and ongoing incidents', () => {
  for (const [s,t] of [
    ['The build failed because a dependency is miss.', 'The build failed because a dependency is missing.'],
    ['A required header was miss from the request.', 'A required header was missing from the request.'],
    ['We deployed in Monday.', 'We deployed on Monday.'],
    ['I merged the PR at Friday morning.', 'I merged the PR on Friday morning.'],
    ['The release is blocked since yesterday.', 'The release has been blocked since yesterday.'],
    ['The tests are failing since last week.', 'The tests have been failing since last week.'],
    ['Please explain me the failure.', 'Please explain the failure to me.'],
  ]) assert.equal(apply(s), t);
  for (const s of ['The key is missing.', 'The release is blocked since we need approval.',
    "We discussed it in Monday’s review.", 'It is in Monday.com.', 'The method is miss or hit.']) {
    assert.deepEqual(check(s), []);
  }
});
