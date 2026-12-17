(() => {
  'use strict';

  // Keep one copy of the sorted text in the worker. Index offsets instead of
  // allocating a separate string and Set entry for each of the 86k words.
  let contains;
  function init(text) {
    if (!text.endsWith('\n')) text += '\n';
    const split = text.indexOf('\n\n'); // recognition-only words follow the blank line
    let count = 0;
    for (let i = 0; i < text.length; i++) if (text[i] === '\n') count++;
    const offsets = new Uint32Array(2 ** Math.ceil(Math.log2(count * 1.5)));
    const mask = offsets.length - 1;
    function bucket(word) {
      let hash = 0;
      for (let i = 0; i < word.length; i++) hash = Math.imul(hash, 31) + word.charCodeAt(i);
      return hash & mask;
    }
    for (let start = 0, end; start < text.length; start = end + 1) {
      end = text.indexOf('\n', start);
      if (end === start) continue;
      let key = bucket(text.slice(start, end));
      while (offsets[key]) key = (key + 1) & mask;
      offsets[key] = start + 1; // zero denotes an empty slot
    }
    contains = (word, recognize = false) => {
      for (let key = bucket(word); offsets[key]; key = (key + 1) & mask) {
        const p = offsets[key] - 1;
        if (text[p + word.length] === '\n' && text.startsWith(word, p)) {
          return recognize || split < 0 || p < split;
        }
      }
      return false;
    };
  }

  const words = text => new Set(text.trim().split(/\s+/));
  // Prefer common words from developer writing when one edit has several readings.
  const preferred = words(`
    acceptance access account action address algorithm application architecture argument array
    assertion asset async attribute authentication authorization await backend backup block branch
    browser buffer build button cache callback change channel check checked checks class client code collection
    comment commit compiler component configuration conflict connection console constant container
    content context controller cookie credential credentials data database debug default definition
    dependency dependencies deployment design desktop developer development directory document
    documentation domain download editor element endpoint environment error event example exception
    execution export extension failure feature field file filter framework frontend function handler
    header implementation import index input installation instance integration interface issue issues
    library link list local login logout lookup machine memory merge message method middleware migration
    module network object operation option output package parameter parameters password patch payload
    performance permission permissions pipeline platform plugin polymorphism process production project property
    provider query queue redirect refactor regression release remote render report repository request
    requests response responses result retry review route router runtime schema script security server
    service session setting settings setup software source stack state storage support system table
    template terminal testing timeout token transaction translation trigger update upload validation
    value variable version warning website webhook window workflow
    acquire addition agreement answer available behavior believe business communication correctly
    description different discussion explanation feedback grammar happened information
    language necessary number original possible problem program question receive reference sentence
    spelling successful useful without writing
  `);
  const recognizeOnly = words(`
    admin admins analytics android apis auth axios backends backlog backport backports bool bot bots breakpoint
    bugfix bugfixes changelog checkbox checkboxes checkout ci cli config configs cron css csv dashboard
    dataset datasets datetime dedupe deprecated destructure destructured destructuring dev devs devops
    diff diffs dist docker dockerfile docs
    dropdown dropdowns eslint enums fallback favicon fetch frontends fullstack github gitlab golang
    hardcode hardcoded hardcoding
    graphql grpc gzip hash hashmap html http https init javascript jest jira json jsons jwt kafka kubernetes
    linux localhost macos markdown mock mocks mongodb monorepo monorepos mutex mysql namespace namespaces nextjs nullish
    nginx nodejs noop npm null nullable oauth onboarding openapi opensource param params plugins
    postgres postgresql postman printf prod protobuf proxy pytest react readme rebase rebased rebasing
    redis regex regexp regexes repo repos repro rollback rollbacks readonly saas sandbox sdk sdks serializable
    signin signup slack snapshot snapshots socket sockets sql sqlite ssh staging standalone stderr stdin stdout
    stylesheet submodule substring svg sync syntax terraform todo toolbar tooltip tooltips typescript ubuntu
    ui unix urls uuid uuids utils viewport vite vscode vue vuejs webhooks webpack websocket websockets whitespace wiki yaml
    acknowledgement acknowledgements adaptor ageing aluminium analogue artefact artefacts behaviour
    catalogues centred cheque defence defences dependant dependants enrol fulfil grey judgement labelling
    licence licences maths metre metres offence offences
    modelled modelling neighbour practise practised practises practising programme programmes sceptical theatre
    travelled travelling whilst
  `);

  // With no English context, unaccented Portuguese can be just one edit
  // away from English. In particular, avoid completing isolated field labels.
  const portuguese = words(`
    acesso alterar arquivo cadastro campo cliente comando complemento configurar consigo contato criar
    dados descricao documento equipe erros fazer funcao implementar mensagem nome pagina perfil permissao
    problema procurar projeto pronta salvar senha servidor sistema tabela testar testes usuario validar
  `);

  function known(word) {
    if (preferred.has(word) || recognizeOnly.has(word) || contains(word, true)) return true;
    // Accept common British spellings if their US counterpart is also a word.
    const us = word.replace(/([iy])s(?=e[drs]?s?$|ing$|ation(?:s)?$|able$)/, '$1z')
      .replace(/our(?=s?$|ed$|ing$|ful$|able$|ites?$|hoods?$)/, 'or')
      .replace(/(cent|fib|theat|sab|somb|calib)re(s?)$/, '$1er$2')
      .replace(/ogue(s?)$/, 'og$1')
      .replace(/ll(?=ed$|ing$|ers?$)/, 'l');
    return us !== word && (contains(us, true) || preferred.has(us));
  }

  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  function correction(word) {
    let best, score = 0;
    function consider(value, weight, position) {
      const common = preferred.has(value);
      const rank = weight + (common ? 2 : 0);
      if (rank < score || (!common && (word.length < 5 || !contains(value)))) return;
      if (weight === 1 && !common) {
        // A distant substitution can turn jargon into an unrelated word.
        const a = word[position], b = value[position];
        if (!['aeiouy', 'csz', 'gj', 'ck', 'bp', 'dt'].some(group => group.includes(a) && group.includes(b))) return;
      }
      if (rank === score && best !== value) best = undefined; // ambiguous, abstain
      if (rank > score) { best = value; score = rank; }
    }
    // Swapping letters outranks inserting or removing one. A substitution
    // alone is a weaker signal, especially in short words and proper names.
    for (let i = 0; i < word.length - 1; i++) {
      if (word[i] !== word[i + 1]) {
        consider(word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2), 4);
      }
    }
    if (score === 6) return best;
    for (let i = 0; i <= word.length; i++) {
      const left = word.slice(0, i), right = word.slice(i), rest = word.slice(i + 1);
      if (i < word.length) consider(left + rest, 3);
      for (const letter of alphabet) {
        consider(left + letter + right, 3);
        if (i < word.length && word[i] !== letter && word.length >= 5) consider(left + letter + rest, 1, i);
      }
    }
    return best;
  }

  function check(text, personalWords = []) {
    const results = [];
    if (!contains || typeof text !== 'string') return results;
    const personal = new Set();
    for (const word of personalWords) if (typeof word === 'string') personal.add(word.toLowerCase());
    const cache = new Map(); // scoped to this field check, never stores user text between calls
    for (const { source, offset, isEnglish } of globalThis.Gramatic.sentences(text)) {
      // Short titles and commit messages often omit articles and pronouns.
      if (!isEnglish && !/^[a-z]+$/i.test(source.trim()) && !/\b(?:errors?|mistakes?|resolved)\b/i.test(source) &&
          !/^\s*(?:fix|update|add|check|remove|review|improve|use|support|handle|missing|resolve|change|verify|correct)\b/i.test(source)) continue;
      const first = source.search(/\p{L}/u);
      for (const token of source.matchAll(/[\p{L}\p{M}\d]+(?:['’][\p{L}\p{M}]+)*/gu)) {
        const original = token[0];
        if (!/^[A-Za-z][a-z]{3,23}$/.test(original)) continue;
        const capitalized = /^[A-Z]/.test(original);
        if (capitalized && token.index !== first) continue;
        const word = original.toLowerCase();
        if (personal.has(word) || (!isEnglish && portuguese.has(word)) || known(word)) continue;
        if (!cache.has(word)) {
          if (cache.size >= 192) continue; // bound work even on pasted random tokens
          cache.set(word, correction(word));
        }
        let replacement = cache.get(word);
        if (!replacement || (capitalized && !preferred.has(replacement))) continue;
        if (capitalized) replacement = replacement[0].toUpperCase() + replacement.slice(1);
        const start = offset + token.index;
        results.push({ start, end: start + original.length, original, replacement,
          rule: 'spelling', message: 'Check the spelling of this word.' });
        if (results.length === 64) return results;
      }
    }
    return results;
  }

  globalThis.GramaticSpell = { init, check };
})();
