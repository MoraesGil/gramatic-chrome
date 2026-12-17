const test = require("node:test");
const assert = require("node:assert/strict");
require("../extension/engine.js");
const { check } = globalThis.Gramatic;

function apply(text) {
  let pos = 0, result = "";
  for (const {start, end, original, replacement, message, rule} of check(text)) {
    assert.ok(Number.isInteger(start) && Number.isInteger(end));
    assert.ok(pos <= start && start < end && end <= text.length);
    assert.equal(text.slice(start, end), original);
    assert.notEqual(replacement, original);
    assert.ok(rule && message && replacement);
    result += text.slice(pos, start) + replacement;
    pos = end;
  }
  return result + text.slice(pos);
}

const cases = [
  ["I am fixing teh bug.", "I am fixing the bug."],
  ["This PR fix teh issue in the login flow.", "This PR fixes the issue in the login flow."],
  ["This PR fixes the isue in the login flow.", "This PR fixes the issue in the login flow."],
  ["Isue resolved. Two isues remain.", "Issue resolved. Two issues remain."],
  ["🚀 Fix the isue, then review the isue.", "🚀 Fix the issue, then review the issue."],
  ["The isssue affects two isseus.", "The issue affects two issues."],
  ["The aplication needs acess to the mesages.", "The application needs access to the messages."],
  ["i dont think this PR need a update. It should works now.", "I don't think this PR needs an update. It should work now."],
  ["im sure it doesnt work. i cant reproduce it.", "I'm sure it doesn't work. I can't reproduce it."],
  ["We recieved a error in the enviroment.", "We received an error in the environment."],
  ["The server return the the wrong reponse.", "The server returns the wrong response."],
  ["This branch have a conflict. These tests is failing.", "This branch has a conflict. These tests are failing."],
  ["They was offline. It don't work. He have access.", "They were offline. It doesn't work. He has access."],
  ["Does she needs it? It doesn’t works.", "Does she need it? It doesn’t work."],
  ["I did not changed it. She can fixes it.", "I did not change it. She can fix it."],
  ["I have wrote the tests. It has broke again.", "I have written the tests. It has broken again."],
  ["I will try to reproduced it. We should of checked.", "I will try to reproduce it. We should have checked."],
  ["One issues and two bug were found.", "One issue and two bugs were found."],
  ["There are 3 dependency and 2 class.", "There are 3 dependencies and 2 classes."],
  ["This changes are small. These issue is new.", "These changes are small. This issue is new."],
  ["We need a API, an URL and a HTML file.", "We need an API, a URL and an HTML file."],
  ["I need an user, a hour, an UUID and a HTTP client.", "I need a user, an hour, a UUID and an HTTP client."],
  ["a api call failed. we use github and javascript.", "An API call failed. We use GitHub and JavaScript."],
  ["It depends of the OS. Let's discuss about the fix.", "It depends on the OS. Let's discuss the fix."],
  ["I am agree. We need more informations.", "I agree. We need more information."],
  ["🚀 I pushed `teh` and fixed teh bug.", "🚀 I pushed `teh` and fixed the bug."],
  ["The build succeeded.\r\n~~~ts\r\nthis PR fix teh\r\n~~~\r\nI fixed teh bug.", "The build succeeded.\r\n~~~ts\r\nthis PR fix teh\r\n~~~\r\nI fixed the bug."],
  ["Veja a API aqui.\nThis PR fix it.", "Veja a API aqui.\nThis PR fixes it."],
];
for (const [input, expected] of cases) {
  test(input.slice(0, 45), () => {
    assert.equal(apply(input), expected);
    assert.deepEqual(check(expected), []);
  });
}

test("leave code, URLs, credentials, paths and identifiers alone", () => {
  for (const input of [
    "`this PR fix teh bug` and ``teh``",
    "```js\nconst foo = 'teh'\n```",
    "```\nthis PR fix teh",
    "https://example.test/teh?dont=recieve www.example.test/teh",
    "isue_id getIsue isueName isue.ts isue() ISUE `isue` https://example.test/isue?q=isues",
    "teh@example.test @teh #teh $teh --teh ./teh ../teh /teh/src C:\\teh\\path",
    "teh.js dont.ts src/teh api_key getJavascript tehName teh-name TEH_KEY dont()",
    "Use IM for messaging. Run the CI job named TEH.",
    "const output = 'teh';\nif (isReady) return teh;",
    'git checkout fix/teh\nnpm install teh',
    'The variable is `this`. Use [docs](https://example.test/teh).',
  ]) assert.deepEqual(check(input), [], input);
});

test("avoid false positives in common English and Portuguese", () => {
  for (const input of [
    "We need a URL, a UI, a USB drive, a unique ID and an API key.",
    "An hour ago, an honest user sent a one-time token.",
    "An SQL query. A SQL query. Run a unit test on a Unix host.",
    "I know that that change was intentional. They had had time.",
    "If I were you, I would leave it as is.",
    "The pull request fixes the tests. The API returns an error.",
    "This changes the response. This works. I have run both tests.",
    "Can we merge it? Did she go? He might have gone.",
    "The build and the tests passed. I have access to logs.",
    "The tests run in CI. The team will be working on it.",
    "A API está pronta. Já fiz o teste e corrigi a issue.",
    "Vou testar a API e revisar a PR. O deploy foi feito no github.",
    "O erro ocorre ao acessar a URL. Não consigo abrir a aplicação.",
    "Can it run? Does this PR fix it? Did he go? Would she like it?",
    "Can the pull request fix it? We can test it with an API call.",
    "The test run failed. This change set is small.",
    "Please review the changes in this PR. The API key has expired.",
    "Atualizei a issue. A API update funcionou.",
    "A API funciona.", "A API", "Obrigado!", "Fix login", "", null, undefined,
  ]) assert.deepEqual(check(input), [], String(input));
});

test("bounded work and deterministic UTF-16 offsets", () => {
  const input = "🚀 I fixed teh bug.";
  assert.equal(check(input)[0].start, input.indexOf("teh"));
  assert.deepEqual(check(input), check(input));
  assert.equal(check("I fixed teh bug. ".repeat(3000)).length, 64);
  assert.deepEqual(check("x".repeat(32768) + " I fixed teh bug."), []);
});

test("technical articles, common nouns and irregular past tense", () => {
  for (const text of [
    "Use a union type for the value.",
    "We have a usage limit.",
    "I brought a cup of java for the team.",
  ]) assert.deepEqual(check(text), []);
  assert.equal(apply("I did not knew that."), "I did not know that.");
  assert.equal(apply("I have knew this for a while."), "I have known this for a while.");
});

test('compound subjects and noun modifiers stay intact', () => {
  for (const s of [
    'We need two test cases.', 'The build and the deployment are ready.',
    'Our API and the new endpoint are live.', 'Does the new endpoint return JSON?',
    'The team has three test suites.', 'The list of changes is ready.',
  ]) assert.deepEqual(check(s), [], s);
  assert.equal(apply('The list of changes are ready.'), 'The list of changes is ready.');
  assert.equal(apply('The new endpoint return an empty array.'), 'The new endpoint returns an empty array.');
});
