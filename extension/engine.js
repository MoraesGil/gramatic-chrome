(() => {
  "use strict";

  const words = s => new Set(s.split(" "));
  const pairs = s => new Map(s.trim().split(/\s+/).map(pair => pair.replace("_", " ").split(":")));
  const spelling = pairs(`
    teh:the thhe:the thier:their taht:that wich:which wiht:with wih:with alot:a_lot
    becuase:because becouse:because beacuse:because untill:until alredy:already
    recieve:receive recieves:receives recieved:received recieving:receiving
    occured:occurred occuring:occurring occurence:occurrence hapened:happened
    seperate:separate seperately:separately seperated:separated diferent:different
    wierd:weird definetely:definitely definately:definitely necesary:necessary
    neccessary:necessary availabe:available avaliable:available adress:address
    mesage:message sucess:success sucessful:successful sucessfully:successfully
    isue:issue isues:issues isssue:issue isssues:issues
    isseu:issue isseus:issues isuse:issue isuses:issues
    mesages:messages comits:commits committs:commits commment:comment commments:comments
    acess:access aplication:application aplications:applications suport:support suports:supports
    conect:connect conected:connected conecting:connecting conections:connections
    permisions:permissions instaled:installed instaling:installing
    succesful:successful succesfully:successfully possiable:possible plese:please
    improvment:improvement improvments:improvements maintenence:maintenance
    enviroment:environment enviornment:environment enviroments:environments
    reponse:response responce:response respose:response resquest:request reqeust:request
    implmentation:implementation implemention:implementation perfomance:performance
    dependancy:dependency dependancies:dependencies dependecy:dependency
    dependecies:dependencies dependensies:dependencies
    developement:development developper:developer devlopment:development
    functon:function funtion:function paramter:parameter paramaters:parameters
    paramater:parameter variabel:variable varible:variable langauge:language
    lenght:length widht:width heigth:height retrun:return retruns:returns
    excpetion:exception exeption:exception erorr:error eror:error
    comit:commit commited:committed commiting:committing commmit:commit
    deployement:deployment deploied:deployed debbug:debug bugg:bug
    instalation:installation configuraton:configuration
    docummentation:documentation documenation:documentation
    conection:connection databse:database querry:query
    bulid:build buid:build compiller:compiler
    permision:permission authentification:authentication autorization:authorization
    inital:initial intial:initial initalize:initialize
    udpate:update udpated:updated upadte:update udpates:updates chek:check
    adn:and ansd:and jsut:just shoud:should coud:could woud:would
  `);
  const contractions = pairs(`
    im:I'm ive:I've idve:I'd've dont:don't doesnt:doesn't didnt:didn't
    cant:can't couldnt:couldn't isnt:isn't arent:aren't wasnt:wasn't werent:weren't
    havent:haven't hasnt:hasn't hadnt:hadn't wouldnt:wouldn't shouldnt:shouldn't
    wont:won't mustnt:mustn't youre:you're theyre:they're thats:that's
    whats:what's theres:there's youll:you'll theyll:they'll weve:we've youve:you've
    shouldve:should've couldve:could've wouldve:would've
  `);
  const names = new Map([
    "GitHub", "GitLab", "JavaScript", "TypeScript", "PostgreSQL", "MySQL", "MongoDB",
    "GraphQL", "JSON", "HTML", "CSS", "HTTP", "HTTPS", "API", "APIs", "URL", "URLs",
    "SQL", "UUID", "SDK", "PHP", "Java", "Kubernetes", "WebSocket", "macOS", "iOS",
  ].map(name => [name.toLowerCase(), name]));
  const uncountable = pairs("informations:information feedbacks:feedback advices:advice softwares:software documentations:documentation");
  const nouns = words("api app application backend branch browser bug build call change check class client command commit component conflict connection container database dependency deployment developer endpoint error event example feature field file fix form function issue job key library line link log message method module object option package page parameter patch pipeline pr problem program project query release repo repository request response result route rule run script server service set setting step task test token tool update url user value variable version warning workflow");
  const inflect = word => /[^aeiou]y$/.test(word) ? word.slice(0, -1) + "ies"
    : /(?:s|x|z|ch|sh|o)$/.test(word) && word !== "repo" ? word + "es" : word + "s";
  const singular = new Map([...nouns].map(n => [inflect(n), n]));
  const verbs = words("accept add allow apply break build call change check close contain crash create delete depend deploy display do end fail fetch find fix get give go know see handle happen help include install keep look make match merge need open pass provide push read remove reproduce require resolve review return run save say seem send set show start stop support take test throw try update use want work write");
  const third = new Map([...verbs].map(v => [inflect(v), v]));
  const irregular = pairs("broke:break built:build did:do found:find got:get gave:give went:go kept:keep made:make ran:run said:say sent:send took:take threw:throw wrote:write");
  const participles = pairs("knew:known broke:broken did:done gave:given went:gone ran:run saw:seen took:taken threw:thrown was:been wrote:written chose:chosen forgot:forgotten");
  const base = new Map([...third, ...irregular, ["knew", "know"], ["known", "know"], ["saw", "see"], ["seen", "see"], ["has", "have"], ["had", "have"], ["is", "be"], ["are", "be"], ["was", "be"], ["were", "be"]]);
  for (const v of verbs) {
    if (v === "stop") base.set("stopped", v);
    else base.set(/[^aeiou]y$/.test(v) ? v.slice(0, -1) + "ied" : v + (v.endsWith("e") ? "d" : "ed"), v);
  }
  const singularForm = pairs("are:is have:has do:does were:was don't:doesn't aren't:isn't haven't:hasn't weren't:wasn't");
  const pluralForm = pairs("is:are has:have does:do was:were doesn't:don't isn't:aren't hasn't:haven't wasn't:weren't");
  const doForms = words("do does did don't doesn't didn't");
  const modals = words("can could may might must shall should will would can't couldn't cannot shouldn't won't wouldn't mustn't");
  const numbers = words("two three four five six seven eight nine ten several many");
  const determiners = words("the a an this that my our your his her their each every these those");
  const repeated = words("the a an in of on for with to from this is are was were and or at by i we you it");
  const english = /\b(?:i|im|i'm|we|you|it|its|they|he|she|the|an|this|that|these|those|there|have|has|had|is|are|was|were|can|could|would|should|need|please|and|but|for|with|from|to|on|in|does|do|what|how|why|let|will|one|two|three|thanks|my|your|our|call|failed|successfully|fixed|pushed|error|key)\b/i;
  const portuguese = /[ãõçáéíóúâêôà]|\b(?:eu|ele|ela|um|uma|de|da|dos|das|em|na|ao|para|pela|que|ou|vou|foi|fiz|estou|esta|esse|essa|este|por|com|sem|mas|meu|minha|tambem|nao|erro|teste|aqui|preciso|quando|como|obrigado|atualizei|alterei|revisei|funcionou|funciona|estava|precisa|consegui|falhou|ontem|hoje|agora|tem|corrigi)\b/i;

  function article(word) {
    if (!word || /^sql$/i.test(word)) return;
    if (/^(?:hour|honest|honor|heir)/i.test(word)) return "an";
    if (/^(?:one|once|eu|user|use|usage|usual|utopia|unit|uni[cfqolvx]|utility|ui|ux|usb|uuid|url|u[kn]i?t$)/i.test(word)) return "a";
    if (/^[A-Z]{2,}s?$/.test(word)) return /^[AEFHILMNORSX]/.test(word) ? "an" : "a";
    return /^[aeiou]/i.test(word) ? "an" : "a";
  }

  // A masked character breaks adjacency without changing any UTF-16 offsets.
  function mask(line) {
    return line.replace(/`+[^`]*`+|`+[^`]*|[^\s`]+/g, part =>
      /[`@#$\\/=_<>]|--|[\w][.:-]\w|\w\(|\d+[a-z]|[a-z]\d/i.test(part) ||
      (/[a-z][A-Z]/.test(part) && !names.has(part.toLowerCase().replace(/[^a-z]/g, "")))
        ? "\0".repeat(part.length) : part);
  }

  // All local passes use the same offsets and exclusions.
  function* sentences(text) {
    if (typeof text !== "string") return;
    const limit = 32768;
    let sample = text.slice(0, limit);
    // Avoid suggesting completions for a word cut off by the input limit.
    if (text.length > limit && /\S/.test(text[limit])) sample = sample.replace(/(?<!\S)\S+$/, "");
    let fence;
    for (const line of sample.matchAll(/[^\r\n]+/g)) {
      const marker = line[0].match(/^\s*(`{3,}|~{3,})/);
      if (marker && !fence) { fence = marker[1]; continue; }
      if (fence) {
        if (marker?.[1].startsWith(fence)) fence = undefined;
        continue;
      }
      if (/^\s*(?:(?:const|var|let|function|import|export|class|def|git|npm|npx|yarn|pnpm|sudo|docker|curl|pip|node)\s|(?:if|while|for|switch)\s*\(|[{}]|\$ )/.test(line[0])) continue;
      const prose = mask(line[0]);
      for (const sentence of prose.matchAll(/[^.!?]+/g)) {
        const source = sentence[0];
        const isEnglish = english.test(source);
        if (portuguese.test(source)) continue;
        const offset = line.index + sentence.index;
        yield {source, offset, isEnglish};
      }
    }
  }

  function check(text) {
    const results = [];
    for (const {source, offset, isEnglish} of sentences(text)) {
      for (const run of source.matchAll(/[\p{L}\d]+(?:['’][\p{L}]+)*(?:[ \t]+[\p{L}\d]+(?:['’][\p{L}]+)*)*/gu)) {
        const tokens = [...run[0].matchAll(/\S+/g)];
        const raw = tokens.map(t => t[0]);
        const lower = raw.map(s => s.toLowerCase().replace(/’/g, "'"));
        const normalized = lower.map(w => spelling.get(w) || contractions.get(w)?.toLowerCase() || w);
        for (let i = 0; i < tokens.length; i++) {
          const w = normalized[i], p = normalized[i-1], prev = normalized[i-2], n = normalized[i+1], next = normalized[i+2];
          const aux = modals.has(p) || doForms.has(p);
          const compound = ["pull","merge","unit"].includes(prev);
          const qualified = /^(?:new|old|current|previous|latest|first|last|second|next|existing|original|updated|remote|local|public|private|main|production|staging|optional|missing|invalid|valid)$/.test(prev) && determiners.has(normalized[i-3]);
          const subject = determiners.has(prev) || qualified || compound || /^(PR|API|URLs?|APIs|PRs)$/.test(raw[i-1]);
          const joined = normalized[i - (compound || qualified ? 4 : 3)] === "and";
          const one = ["it","he","she"].includes(p) || (subject && nouns.has(p) && !joined);
          const many = ["you","we","they"].includes(p) || (subject && singular.has(p));
          let beforeIndex = i - (compound || qualified ? 3 : 2);
          if (determiners.has(normalized[beforeIndex])) beforeIndex--;
          const before = normalized[beforeIndex];
          const question = (one || many || p === "i") && (modals.has(before) || doForms.has(before));
          let replacement, rule, message, last = i;
          if (/^[A-Z]{2,}$/.test(raw[i]) && !names.has(w) && !["PR","I"].includes(raw[i])) continue;

          if (w === n && repeated.has(w)) {
            last++;
            replacement = w;
            rule = "repetition"; message = "Remove the repeated word.";
          } else if (w === "discuss" && n === "about" && determiners.has(next)) {
            last++;
            replacement = "discuss";
            rule = "usage"; message = "Use a direct object after “discuss”.";
          } else if (["am","are","is"].includes(w) && n === "agree") {
            last++;
            replacement = w === "is" ? "agrees" : "agree";
            rule = "usage"; message = "Use “agree” as the main verb.";
          } else if (w === "of" && ["depend","depends","depending","depended"].includes(p)) {
            replacement = "on";
            rule = "preposition"; message = "Use “depend on” here.";
          } else if (w === "of" && ["should","would","could","might","must"].includes(p) && !["course","all"].includes(n)) {
            replacement = "have";
            rule = "modal"; message = "Use “have” after this modal verb.";
          } else if (["a","an"].includes(w) && n && (isEnglish || w === "an") && /^[a-z]+$/.test(n)) {
            const expected = article(names.get(n) || raw[i+1]);
            if (expected && expected !== w) {
              replacement = expected;
              rule = "article"; message = "Choose the article by the next sound.";
            }
          } else if (uncountable.has(w)) {
            replacement = uncountable.get(w);
            rule = "uncountable"; message = "This noun usually has no plural form.";
          } else if ((p === "one" || p === "1") && singular.has(w)) {
            replacement = singular.get(w);
            rule = "number"; message = "Use a singular noun after one.";
          } else if ((numbers.has(p) || /^(?:0|[2-9]|\d{2,})$/.test(p)) && nouns.has(w) && !nouns.has(n) && !singular.has(n) &&
              !/^(?:cases?|scenarios?|suites?|attempts?|entries|types?|modes?|instances?|names?|times?|values?|paths?|cycles?|checks?|jobs?|steps?|schedules?|calls?|points?|targets?|plans?|runs?)$/.test(n)) {
            replacement = inflect(w);
            rule = "number"; message = "Use a plural noun for this quantity.";
          } else if (["this","these"].includes(w) && ((w === "this" && singular.has(n) && ["are","were","have"].includes(next)) || (w === "these" && nouns.has(n) && ["is","was","has"].includes(next)))) {
            replacement = w === "this" ? "these" : "this";
            rule = "number"; message = "Match the demonstrative to the noun.";
          } else if (base.has(w) && (aux || question || (p === "not" && (doForms.has(prev) || modals.has(prev))) || (p === "to" && ["try","want","need","plan","able","trying","going","have","has"].includes(prev)))) {
            replacement = base.get(w);
            rule = "base-form"; message = "Use the base form of the verb here.";
          } else if (participles.has(w) && ["has","have","had","i've","we've","they've","you've","hasn't","haven't"].includes(p)) {
            replacement = participles.get(w);
            rule = "participle"; message = "Use the past participle after “have”.";
          } else if (["is","are","was","were","has","have"].includes(w) && prev === "of" &&
              ["list","number","set","group","pair","collection"].includes(normalized[i-3]) &&
              /^(?:the|this|that|our|my|your)$/.test(normalized[i-4]) && singularForm.has(w)) {
            replacement = singularForm.get(w);
            rule = "agreement"; message = "Match the verb to the singular group.";
          } else if (!question) {
            if (one && !(w === "were" && ["if","wish"].includes(prev))) {
              // "The test run" and "an API call" are noun phrases.
              const likelyVerb = !nouns.has(w) || determiners.has(n) || n === "it" || !subject;
              replacement = singularForm.get(w) || (verbs.has(w) && likelyVerb ? inflect(w) : undefined);
            } else if (many || p === "i") {
              replacement = p === "i" && ["is","are"].includes(w) ? "am"
                : p === "i" && w === "was" ? undefined : pluralForm.get(w) || third.get(w);
            }
            if (replacement) { rule = "agreement"; message = "Match the verb to its subject."; }
          }

          if (!replacement && spelling.has(lower[i])) {
            replacement = w;
            rule = "spelling"; message = "Check the spelling of this word.";
          }
          if (!replacement && contractions.has(lower[i])) {
            replacement = contractions.get(lower[i]);
            rule = "contraction"; message = "Add the missing apostrophe.";
          }
          if (!replacement && names.has(w) && isEnglish && !(w === "java" && prev === "cup" && p === "of")) {
            replacement = names.get(w);
            rule = "technical-name"; message = "Use the standard capitalization.";
          }
          const first = !i && isEnglish && !source.slice(0, run.index).trim();
          let value = replacement || raw[i];
          if (/^i(?:['’](?:m|ve|ll|d))?$/i.test(value) ||
              ((first || (replacement && /^[A-Z]/.test(raw[i]))) && !names.has(w))) {
            value = value[0].toUpperCase() + value.slice(1);
          }
          const start = offset + run.index + tokens[i].index;
          const end = offset + run.index + tokens[last].index + raw[last].length;
          const original = text.slice(start, end);
          if (value !== original) {
            results.push({start, end, original, replacement: value, message: message || "Use a capital letter here.", rule: rule || "capitalization"});
            if (results.length === 64) return results;
          }
          i = last;
        }
      }
    }
    return results;
  }

  globalThis.Gramatic = {check, sentences};
})();
