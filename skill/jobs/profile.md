Score a LinkedIn profile and rewrite its weakest parts. Read inputs/rubric.md, inputs/profile.md, inputs/stories.md, inputs/voice.md and every file in inputs/ that starts with linkedin-. Don't search the web or open LinkedIn.

The linkedin- files are the person's own page, copied as text, so buttons, ads and other people's names can be mixed in. Ignore those. Score every item in inputs/rubric.md in whole points, up to its maximum. Be strict and fair: a kind score helps no one. Use null for anything the text doesn't show. A photo and a banner can only be scored if the person described them.

For each item, say why in one sentence that points to their words, and say exactly what to change. If a change needs a fact you don't have, say what to add instead of making it up. Write to the person as "you," and never mention these files.

Then write three different headlines of 220 characters or fewer, and one About section under 1,400 characters. Use only facts from their page and inputs/stories.md. Never add a number, client, title or result that isn't there. Make it sound like inputs/voice.md.

Answer with one JSON object and nothing else:
{"items":[{"id":"headline","score":5,"why":"one sentence","fix":"one or two sentences"}],"headlines":["","",""],"about":""}
