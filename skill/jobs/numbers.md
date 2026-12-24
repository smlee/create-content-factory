Read the public numbers on one person's posts on X. inputs/account.md has the account name.

Search X itself for original posts by that account from the last 30 days, newest first. Leave out replies and reposts. Up to 30 posts. Copy the counts X shows. If you can't see a count, use null. Never estimate one, and never use a count from another website.

Reply with one JSON object and nothing else:
{"followers": 0, "posts": [{"url": "https://x.com/ACCOUNT/status/ID", "topic": "what it's about, in ten words or fewer", "views": 0, "replies": 0}]}

If you can't search X itself, reply with one word: UNAVAILABLE
