Find out what this person consistently wants, from how they changed past drafts. Read inputs/edits.md, inputs/lessons.md and inputs/rejections.md.

For each edit, compare the draft with what they posted. Note what they cut, added, reworded and moved. Then look for the same kind of change in at least two different edits.

Propose up to three lessons. Each one must:

- say when it applies, such as "X posts that tell a story". Use "All posts" only if the edits cover different platforms or kinds of post
- tell a writer exactly what to do, in one sentence. "Be more natural" is useless. "End on the last thing that happened, with no question" is useful
- be about choices the person made, not the facts of one post
- hold up when you check it against every other edit. If one contradicts it, narrow when it applies or drop it
- be new. Skip anything already in inputs/lessons.md, including ones marked [-], which the person turned down

A reason in inputs/rejections.md can support a lesson. One clear reason is enough only when the person stated it as a rule.

Reply with one JSON object per line and nothing else. Copy evidence exactly, letter for letter. "cut" is wording that was in the draft and gone from the post. "added" is wording that is in the post and was not in the draft. Leave out whichever doesn't apply.
{"when":"...","do":"...","evidence":[{"draft":"the ID","cut":"exact words"},{"draft":"another ID","cut":"exact words","added":"exact words"}]}

For a stated rule, use this evidence instead: {"reason":"exact words from inputs/rejections.md"}

If nothing repeats, reply with one word: NONE
