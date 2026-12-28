Search the places in inputs/places.md for this person. Read inputs/profile.md for their subjects, their reader and today's date.

Search each place separately, with its own search limited to that site. Don't let one good place stand in for another. For each, find up to three pages or posts that:

- were published in the last 14 days, with a date you can see
- open without signing in, at their own address, not a search page or a profile
- would help this reader: a real question, something someone tried and what happened, a useful article, or a tool

Prefer different people over several items from one. Say what the page itself shows, and whether a result was measured or is only the writer's claim. Never guess a date, an address or a number. An empty place with an honest reason is a good answer.

Answer with one JSON object and nothing else:
{"sources": [{"name": "the place, copied exactly", "gap": "why there is nothing, in under 20 words, or empty", "items": [{"title": "its title", "url": "https://...", "date": "YYYY-MM-DD", "finding": "one sentence on what it says and its limits"}]}]}
