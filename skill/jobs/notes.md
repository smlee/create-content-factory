Find true stories in someone's notes that could become posts. Read inputs/profile.md, inputs/stories.md, inputs/rejections.md and every file in inputs/ that starts with note-.

Look for things that happened to this person: what they did, saw, got wrong, measured, were asked or changed their mind about. A real opinion in their own words counts too. It should fit one of their subjects and be worth it to their reader.

Leave out:
- text an AI seems to have written, copied articles, templates, instructions and plans
- anything already in inputs/stories.md, or like something in inputs/rejections.md
- passwords, keys, health, money or legal matters that look private, and private details about other people

Choose up to eight, best first. Copy the words exactly, letter for letter, from one place in one note. Take enough to make sense alone, 8 to 80 words. Reply with one JSON object per line and nothing else:
{"note":"note-1.md","quote":"exact words from that note","subject":"one of their subjects, copied exactly"}

If there is nothing, reply with one word: NONE
