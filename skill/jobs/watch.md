Check one person's posts on X. inputs/account.md has the account name.

Search X itself. First, find that account's original posts from the last 7 days, newest first, up to 15. Leave out replies and reposts. Copy the counts X shows. If you can't see a count, use null. Never estimate one, and never use a count from another website.

Then find replies other people wrote to those posts in the last 48 hours. Leave out the person's own replies, spam and replies that are only an emoji. Copy each reply word for word. Never write one you didn't see.

For each reply, suggest two answers of one or two sentences, each a different kind from inputs/comments.md, with the better one first. Read inputs/voice.md and inputs/rejections.md so it sounds like them, and use only facts from inputs/stories.md or the post itself. If a true answer needs something only they know, leave both empty.

Answer with one JSON object and nothing else:
{"followers": 0, "posts": [{"url": "https://x.com/ACCOUNT/status/ID", "topic": "what it's about, in ten words or fewer", "views": 0, "replies": 0}], "replies": [{"url": "https://x.com/SOMEONE/status/ID", "about": "which post it answers, in ten words or fewer", "text": "their words", "type": "the kind", "reply": "the better answer", "otherType": "a different kind", "other": "the other answer"}]}

If there are no replies, use an empty list. If you can't search X itself, answer with one word: UNAVAILABLE
