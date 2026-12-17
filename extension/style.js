(() => {
  "use strict";

  // Each entry is an alternative for the same intent, in increasing formality.
  // Match only known phrases. Keep anything outside the correction unchanged.
  const prompts = ["Can you", "Could you", "Could you please"];
  const status = [
    [/^i(?: am|['’]m) (?:currently )?working (?:on|in)(?= (?:this|that|the|a|an|my|our) (?:issue|bug|ticket|task|fix|feature|patch|PR|pull request)\b(?! (?:tracker|manager|branch|description|template|list|queue|view|panel|editor)\b))/i,
      "I'm working on", "I'm working on", "I am working on"],
    [/^i(?: am|['’]m) (?:not able|unable) to (?=(?:reproduce|access|connect|merge|deploy|run|find|open|log in)\b)/i,
      "I can't ", "I can't ", "I'm unable to "],
    [/^i(?: am|['’]m) with (?:a problem|an issue)(?= (?:with|in|on)\b)/i,
      "I'm having trouble", "I'm having a problem", "I'm experiencing an issue"],
    [/^i have a doubt (?:about|regarding|related to)(?= (?:this|that|the|a|an|my|your|our|how|why|which)\b)/i,
      "Quick question about", "I have a question about", "I have a question about"],
    [/^i(?: will|['’]ll) (?:revert back to you|get back to you)\b/i,
      "I'll get back to you", "I'll get back to you", "I will get back to you"],
    [/^i(?: will|['’]ll) keep you (?:updated|posted)\b/i,
      "I'll keep you posted", "I'll keep you updated", "I will keep you updated"],
    [/^i(?: will|['’]ll) (?:take a look at|check) (?:this|it) and (?:let you know|get back to you)$/i,
      "I'll take a look and let you know", "I'll check it and let you know", "I will check it and get back to you"],
    [/^(?:this|the) pr is ready (?:to be reviewed|for review)$/i,
      "The PR's ready for review", "The PR is ready for review", "The pull request is ready for review"],
    [/^i(?: am|['’]m) going to take a look at (?=(?:it|this|the|that)\b)/i,
      "I'll take a look at ", "I'll take a look at ", "I am going to take a look at "],
    [/^(?:i(?: am|['’]m) )?(?:sorry|apologies) for (?:the|my) (?:late|delayed) (?:response|reply)$/i,
      "Sorry for the late reply", "Sorry for the delayed response", "I apologize for the delayed response"],
    [/^(?:i(?: am|['’]m) )?(?:sorry|apologies) for the delay$/i,
      "Sorry about the delay", "Sorry for the delay", "I apologize for the delay"],
    [/^(?:thank you|thanks)(?: very much| so much)? for (?:the|your) feedback$/i,
      "Thanks for the feedback", "Thanks for your feedback", "Thank you for your feedback"],
    [/^(?:thank you|thanks) for (?:the|your) help$/i,
      "Thanks for the help", "Thanks for your help", "Thank you for your help"],
    [/^(?:thank you|thanks) for (?:the|your) update$/i,
      "Thanks for the update", "Thanks for the update", "Thank you for the update"],
    [/^(?:please )?let me know if you have (?:any )?(?:doubts|questions)$/i,
      "Let me know if you have any questions", "Please let me know if you have any questions", "Please let me know if you have any questions"],
  ];

  // Restrict requests to a short action and object. Changing "can" in a
  // capability question, or the punctuation of a longer clause, can change intent.
  const request = /^(?:(?:please |kindly )?(?:can|could|would) you (?:please |kindly )?|please |kindly )(review|check|approve|merge|rebase|test|retest|update|share|send me|confirm|explain|clarify|look at|take a look (?:at|in|on)|help me (?:with|in|on)|give me (?:a )?feedback on) ((?:(?:this|that|the|my|your|our|these|those) (?:PR|pull request|MR|merge request|issue|ticket|fix|bug|branch|patch|error|problem|change|changes|code|logs|link|details|status|build|tests|results|report|deployment|documentation|document|screenshot)|it|this|that|these|those)(?: again)?)(?:,? please)?$/i;
  const explanation = /^(?:(?:can|could|would) you (?:please )?|please )explain (me|us) ((?:the|this|that|your|our) (?:error|failure|issue|bug|problem|solution|fix|change|changes|PR|approach|code)|it|this|that)$/i;
  const updates = /^(?:(?:do you have |are there )?any updates?|do you have an update|could you (?:please )?share an update)(?: (?:on|about|regarding) (this|that|it|(?:this|that|the) (?:PR|pull request|ticket|issue|fix|task|deployment|release|request)))?$/i;
  const technical = s => s.replace(/\b(?:pr|mr|api)\b/gi, word => word.toUpperCase());

  const baseVerb = {
    work: "work", works: "work", run: "run", runs: "run", respond: "respond", responds: "respond",
    load: "load", loads: "load", return: "return", returns: "return", match: "match", matches: "match",
    support: "support", supports: "support", exist: "exist", exists: "exist", pass: "pass", passes: "pass",
    fail: "fail", fails: "fail", start: "start", starts: "start", show: "show", shows: "show",
    have: "have", has: "have", need: "need", needs: "need", allow: "allow", allows: "allow",
    contain: "contain", contains: "contain", seem: "seem", seems: "seem", send: "send", sends: "send",
  };
  const singularNegative = /\b((?:(?:the|this|that|my|your|our|an?) )?(?:api|app|application|endpoint|service|server|build|pipeline|script|test|feature|function|method|page|request|response|button|component|code|workflow|query|file|branch|patch|fix|change|client|database|package|command|job|module|system|tool|PR)|it|he|she|this|that) (do(?:es)?(?: not|n['’]?t)) ([a-z]+)\b/gi;
  const participles = { hear: "hearing", see: "seeing", work: "working", receive: "receiving", meet: "meeting", discuss: "discussing", get: "getting", review: "reviewing", test: "testing" };
  const rules = [
    [/\b(dependency|file|module|argument|parameter|header|key|token|package|variable|field|value|property|certificate|permission) (is|was) miss(?=$|,| from )/gi,
      m => m[1] + " " + m[2] + " missing", "usage", "Use “missing” for something that cannot be found."],
    [/\b(in|at) (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)(?=$|,| (?:morning|afternoon|evening|night|at|after|before|and|to|when|for)\b)/gi,
      m => "on " + m[2][0].toUpperCase() + m[2].slice(1).toLowerCase(), "preposition", "Use “on” for a day of the week."],
    [/\b(is|are) (blocked|broken|offline|down|unavailable|pending|failing|stuck|open|closed|disabled|enabled) since(?= (?:yesterday|last (?:night|week|month|year)|(?:this |yesterday )?(?:morning|afternoon)|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b)/gi,
      m => (m[1].toLowerCase() === "is" ? "has" : "have") + " been " + m[2] + " since", "usage", "Use the present perfect for a state that started in the past and continues."],
    [/\bi have a doubt (?:about|regarding|related to)(?= (?:this|that|the|a|an|my|your|our|how|why|which)\b)/gi,
      "I have a question about", "usage", "Use “question” to ask for clarification."],
    [/\b(take|taking|took|taken) a look (?:in|on)(?= (?:the|this|that|my|our|your) (?:PR|pull request|patch|issue|ticket|change|changes|fix|bug)\b)/gi,
      m => m[1] + " a look at", "preposition", "Use “take a look at” to ask for a review."],
    [/\b(help|helping|helped) (me|us) in(?= (?:the|this|that|my|our|your) (?:issue|ticket|task|PR|pull request|problem|bug|fix|request)\b)/gi,
      m => m[1] + " " + m[2] + " with", "preposition", "Use “help someone with” for a specific task."],
    [/\b(i|we)( will|['’]ll| can| need to| have to| want to| plan to) (?:do|make) (?:a|the) deploy(?=$|,| (?:yesterday|today|tomorrow|next|to|on|at|in|and|before|after)\b)/gi,
      m => m[1] + m[2] + " deploy", "usage", "Use “deploy” as a verb."],
    [/\bworking in(?= (?:this|that|the|a|an|my|our) (?:issue|bug|ticket|task|fix|feature|patch|PR|pull request)\b(?! (?:tracker|manager|branch|description|template|list|queue|view|panel|editor)\b))/gi,
      "working on", "preposition", "Use “work on” for a task."],
    [/\b(explain|explained|explaining) (me|us) ((?:this|that|the|your|my|our) (?:error|failure|issue|problem|change|changes|code|solution|approach|behavior|behaviour|process|requirement|requirements|difference|reason|fix|bug|PR)|it|this|that)(?=$|[,]| (?:again|please|in detail|more clearly|when|today|tomorrow)\b)/gi,
      m => m[1] + " " + technical(m[3]) + " to " + m[2], "usage", "Explain something to someone."],
    [/\b(explain|explained|explaining) (me|us)(?= (?:how|why|what|when|where|which|whether)\b)/gi,
      m => m[1] + " to " + m[2], "usage", "Put “to” before the person receiving the explanation."],
    [/\b(i|we) (?:did|made) a deploy(?:ment)? of(?= (?:the|my|our|this|that) )/gi,
      m => m[1] + " deployed", "usage", "Use “deploy” as a verb."],
    [/\b(i|we) (?:did|made) a deploy(?:ment)?(?=$|[,]| (?:yesterday|today|earlier|last|this morning|to|on|at|in|and|before|after)\b)/gi,
      m => m[1] + " deployed", "usage", "Use “deploy” as a verb."],
    [/\b(i|we) (?:did|made) an? (?:PR|pull request)(?=$|,| (?:to|for|on|in|today|yesterday|last|with|that|which|and|before|after)\b)/gi,
      m => m[1] + " opened a " + (/pull request$/i.test(m[0]) ? "pull request" : "PR"), "usage", "Use “open” for a pull request."],
    [/\b(i|we) (?:did|made) (?:a|an) (?:code )?review of (?:the|this|that) (?:PR|pull request)\b/gi,
      m => m[1] + " reviewed " + technical(m[0].split(/ of /i)[1]), "usage", "Use “review” as a verb here."],
    [/\bwaiting(?= (?:my|our|your|their|his|her|the) (?:feedback|answer|response|reply|review|approval|build|deployment|release|results?|confirmation|input)\b)/gi,
      "waiting for", "preposition", "Use “wait for” before the thing you expect."],
    [/\b(waiting|wait|waited) (?:for )?an? feedback(?=$|[,]| (?:from|on|about|regarding)\b)/gi,
      m => m[1] + " for feedback", "uncountable", "Use “feedback” without an article."],
    [/\ban? (feedback|information|advice)(?=$|[,]| (?:from|on|about|regarding|for|to|please)\b)/gi,
      m => m[1], "uncountable", "Leave out the article before this uncountable noun."],
    [/\b(look(?:ing)? forward to) (hear|see|work|receive|meet|discuss|get|review|test)\b(?! (?:on|in|for|at|tomorrow|next|today)\b|$)/gi,
      m => m[1] + " " + participles[m[2].toLowerCase()], "usage", "Use an -ing form after “look forward to”."],
    [/\b(discussed|discussing|discuss) about(?= (?:the|this|these|that|those|my|our|your|it|how|why|what|whether)\b)/gi,
      m => m[1], "usage", "Use a direct object after “discuss”."],
    [/\b(can|could|cannot|can['’]?t|couldn['’]?t|unable to|able to|trying to|tried to|need to|want to) access to(?= (?:the|this|that|my|our|your|it)\b)/gi,
      m => m[1] + " access", "usage", "Use a direct object when “access” is a verb."],
    [/\b(works?|worked|tested|testing|runs?|ran|running|reproduced|installed) (?:in|at) (my|your|our|his|her|their) (?:local )?(machine|laptop|computer)\b(?=$|[,]| (?:but|and|with|when|using|now|too|only|as well)\b)/gi,
      m => m[0].replace(/ (?:in|at) /i, " on "), "preposition", "Use “on” for the device running software."],
    [/\b(works?|worked|tested|testing|runs?|ran|running|reproduced) (?:in|on) my local(?=$|[,]| (?:but|and|with|when|using|now|too|only|as well)\b)/gi,
      m => m[1] + " locally", "usage", "Use “locally” for your development environment."],
    [/\b(deploy(?:ed|ing)?|push(?:ed|ing)?) (?:it )?in (?:the )?(production|staging)(?=$|[,]| (?:yesterday|today|tomorrow|last|this|next|now|and)\b)/gi,
      m => m[0].replace(/ in (?:the )?/i, " to "), "preposition", "Use “to” for a deployment destination."],
    [/\b(i|we) need that (you|them|him|her) (?:to )?(?=(?:review|check|update|fix|change|send|help|test|confirm|approve|merge|deploy|share)\b)/gi,
      m => m[1] + " need " + m[2] + " to ", "usage", "Use “need someone to do something”."],
    [/\bhow can i do to (?=(?:fix|change|update|install|run|deploy|access|create|test|solve|check|remove|add)\b)/gi,
      "how can I ", "usage", "Ask “How can I…?” directly."],
    [/\b(know|tell me|tell us|explain) (why|how|where|when) (is|are|was|were) (it|they|this|that|the (?:build|server|pipeline|app|service|tests|API|endpoint))(?=$| (?:not |still )?[a-z]+(?:ing|ed)\b)/gi,
      m => m[1] + " " + m[2] + " " + technical(m[4]) + " " + m[3], "usage", "Use statement word order in an indirect question."],
    [/\b(know|tell me|tell us|explain) what is the (issue|problem|error|reason|status|difference)(?=$| between )/gi,
      m => m[1] + " what the " + m[2] + " is", "usage", "Use statement word order in an indirect question."],
    [/\b(i|we)(?: have |['’]ve )(?:already )?(fixed|deployed|tested|checked|reviewed|merged|updated|pushed|finished|created|opened|closed|sent|added|removed|implemented|released)(?= (?:(?:(?:my|our|the|this|that|a|an) (?:PR|pull request|ticket|issue|code|bug|change|changes|task|feature|test|tests|branch|service|fix|app|build|patch|error|problem)|it|this|that) )?(?:yesterday|last (?:week|night|month|year))\b)/gi,
      m => m[1] + (/already/i.test(m[0]) ? " already " : " ") + m[2], "usage", "Use the simple past with a finished time."],
  ];

  function mask(line) {
    // One marker per UTF-16 code unit. Preserve final punctuation between sentences.
    return line.replace(/`+[^`]*`*|\[[^\[\]]*\]\([^()]*\)|[^\s`]+/g, token => {
      if (!/[`@#$\\/=_<>{}]|--|\w[.:-]\w|\w\(|\d+[a-z]|[a-z]\d/i.test(token) &&
          !/[a-z][A-Z]/.test(token)) return token;
      const end = /[.!?]$/.test(token) ? token.slice(-1) : "";
      return "\0".repeat(token.length - end.length) + end;
    });
  }

  const portuguese = /[ãõçáéíóúâêôà]|\b(?:eu|ele|ela|um|uma|de|da|dois|dos|das|em|na|ao|para|pela|que|ou|vou|foi|fiz|estou|esta|esse|essa|este|por|com|sem|mas|meu|minha|tambem|nao|erro|teste|aqui|preciso|quando|como|obrigado|obrigada|funcionou|funciona|estava|precisa|consegui|falhou|ontem|hoje|agora|tem|corrigi|pessoal|ola|favor|bom|boa|dia|tudo|isso|pode|veja|ainda|mensagem)\b/i;
  const code = /^\s*(?:(?:const|var|function|import|export|class|def|git|npm|npx|yarn|pnpm|sudo|docker|curl|pip|node|echo|return|printf|SELECT|INSERT|UPDATE|DELETE)\s|let\s+\w+\s*=|(?:if|while|for|switch)\s*\(|[{}]|\$ |\/\/|[\w.]+\s*(?:\(|=(?!=)))/;

  function check(text, tone = "work") {
    const edits = [];
    if (typeof text !== "string") return edits;
    const level = tone === "casual" ? 0 : tone === "polished" ? 2 : 1;
    const styleMessage = ["Use a conversational tone.", "Use natural wording for work.", "Use a more formal tone."][level];
    const limit = 32768;
    let sample = text.slice(0, limit);
    if (text.length > limit && /\S/.test(text[limit])) sample = sample.replace(/(?<!\S)\S+$/, "");
    let fence;
    for (const line of sample.matchAll(/[^\r\n]+/g)) {
      const marker = line[0].match(/^\s*(`{3,}|~{3,})/);
      if (marker && !fence) { fence = marker[1]; continue; }
      if (fence) {
        if (marker?.[1].startsWith(fence)) fence = undefined;
        continue;
      }
      if (code.test(line[0])) continue;
      for (const sentence of mask(line[0]).matchAll(/[^.!?]+[.!?]?/g)) {
        const raw = sentence[0];
        const mark = raw.match(/[.!?]$/)?.[0] || "";
        const source = raw.slice(0, raw.length - mark.length).trim();
        if (source.length < 6 || !source.includes(" ") || portuguese.test(source)) continue;
        const offset = line.index + sentence.index + raw.indexOf(source);
        function add(m, value, rule = "style", message = styleMessage) {
          if (edits.length >= 64 || m[0].includes("\0")) return;
          const start = offset + m.index;
          const trimSpace = m[0].endsWith(" ") && value.endsWith(" ");
          const end = start + m[0].length - (trimSpace ? 1 : 0);
          const original = text.slice(start, end);
          let replacement = (trimSpace ? value.slice(0, -1) : value).replace(/^i\b/, "I");
          if (!m.index || /^[A-Z]/.test(original)) replacement = replacement[0].toUpperCase() + replacement.slice(1);
          if (original === replacement || edits.some(e => e.start < end && e.end > start)) return;
          edits.push({start, end, original, replacement, message, rule});
        }

        if (mark !== "!") {
          // Keep greetings outside the edit. A rewritten request is a question.
          const greeting = /^(?:hi|hello|hey)(?: team| there| all| everyone)?,[ \t]+/i.exec(source)?.[0] || "";
          const phrase = source.slice(greeting.length);
          const update = updates.exec(phrase);
          const ask = request.exec(phrase);
          const explain = explanation.exec(phrase);
          let body;
          if (update && mark !== ".") {
            body = ["Any updates", "Do you have an update", "Could you share an update"][level] +
              (update[1] ? " on " + technical(update[1]) : "");
          } else if (ask) {
            const action = ask[1].toLowerCase().replace("give me a feedback", "give me feedback")
              .replace(/^take a look (?:in|on)$/, "take a look at").replace(/^help me (?:in|on)$/, "help me with");
            body = prompts[level] + " " + action + " " + technical(ask[2]);
          } else if (explain && level !== 1) {
            body = prompts[level] + " explain " + technical(explain[2]) + " to " + explain[1];
          }
          if (body) {
            if (greeting) body = body[0].toLowerCase() + body.slice(1);
            const span = mark === "." ? raw.slice(raw.indexOf(source) + greeting.length) : phrase;
            add({index: greeting.length, 0: span}, body + (mark === "?" ? "" : "?"));
          }
        }

        for (const entry of status) {
          const m = entry[0].exec(source);
          if (!m) continue;
          if (/^i(?: am|['’]m) (?:not able|unable) to /i.test(m[0]) && /^access to /i.test(source.slice(m[0].length))) {
            // A single correction keeps a shorter contraction from hiding “access to”.
            add({index: 0, 0: m[0] + "access to"}, entry[level + 1] + "access", "usage", "Use a direct object when “access” is a verb.");
          } else add(m, entry[level + 1]);
        }
        for (const m of source.matchAll(singularNegative)) {
          const verb = baseVerb[m[3].toLowerCase()];
          if (typeof verb !== "string") continue;
          if (m.index && !/(?:[,:] |\b(?:and|but|if|because|that|when|why|so) )$/i.test(source.slice(Math.max(0, m.index - 10), m.index))) continue;
          if (m.index && /\band $/i.test(source.slice(Math.max(0, m.index - 4), m.index)) && !/^(?:it|he|she)$/i.test(m[1])) continue;
          const alreadyCorrect = /^does(?: not|n['’]t)$/i.test(m[2]) && m[3].toLowerCase() === verb;
          if (alreadyCorrect) continue;
          add(m, technical(m[1]) + (level === 2 ? " does not " : " doesn't ") + verb, "agreement", "Use “does not” plus the base verb with a singular subject.");
        }
        for (const [pattern, replace, rule, message] of rules) {
          for (const m of source.matchAll(pattern)) {
            add(m, typeof replace === "function" ? replace(m) : replace, rule, message);
          }
        }
        if (edits.length >= 64) break;
      }
      if (edits.length >= 64) break;
    }
    return edits.sort((a, b) => a.start - b.start);
  }
  globalThis.GramaticStyle = {check};
})();
