# Notes and numbers

Both are optional.

## Your notes

Good posts start from something that really happened, and you probably wrote it down somewhere.

### A folder on your computer

Any folder of `.md` or `.txt` files works, including an Obsidian vault.

1. In **Settings**, put the full path under **Your notes**. This only works on the computer itself, not from a phone.
2. Choose **Look for stories**.
3. In **Library**, go through **Found in your notes**. Choose **Yes, use it** only for things that are true and yours.

It reads the newest notes first, a batch at a time. Choose **Look for stories** again to read more. After that it reads only new or changed notes.

- It never changes your notes.
- It skips hidden folders, `node_modules` and files over 200 KB.
- Every story is copied word for word. The script checks that the words are really in the note and drops any that aren't.
- **The notes it reads are sent to the company behind your AI.** It's told to leave out passwords and private matters, but it has to read a note to do that. Choose a folder you're comfortable sharing.

On WSL, a Windows path such as `C:\Users\you\Notes` works too.

### Notion, Unbindery and other apps

The dashboard doesn't connect to these. If your AI already does, open it in your Content Factory folder and ask:

```text
Look through my notes for true stories. Follow "Their notes" in skill/SKILL.md.
```

Tell it which notebooks or pages it may read. It should show you each quote and add only the ones you confirm.

## Your X numbers

With Grok installed and in your AI list, it can read the public counts on your posts.

1. In **Settings**, add **Your X name**.
2. In **Results**, choose **Get them from X**. The morning report also does this first.

It adds views, replies and your follower count. X doesn't show follows from a single post publicly, so type those yourself if you want them. New posts get a reading each time. Posts older than about three days are read once.

Links and dates are checked before anything is saved, but an AI does the reading. Look at the post if a number seems wrong.

## Bringing in old numbers

Have them in a spreadsheet, screenshots or another system? Ask your AI to add them to `results.csv`, following [skill/setup.md](../skill/setup.md). A post without a link can use a short name, and a number without a known age can leave it blank. It shows in Results but isn't compared with other posts.

## Adding numbers yourself

LinkedIn, Threads, Instagram, or X without Grok: choose **Add numbers** in Results, paste the link and type what you see. For followers and 7-day views, choose **Update numbers** on Today and copy what each app shows. Today says when a count is out of date. LinkedIn and Threads don't let programs read their pages, so these don't fill in by themselves.

Add them about 24 hours after you post. Posts are compared only at the same age: about 6, 24, 48 or 72 hours.
