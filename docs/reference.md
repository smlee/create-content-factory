# Settings, files and commands

## Files in your workspace

Everything is plain text. The dashboard and the commands use the same files.

| File | What it holds |
|---|---|
| `factory.json` | Your settings |
| `voice.md` | Posts you wrote yourself, and what to keep private |
| `stories.md` | True things that happened to you, one per line |
| `rejections.md` | Why you turned drafts down |
| `examples.jsonl` | What you posted, beside the draft it came from |
| `lessons.md` | What your edits have in common. `[x]` is in use, `[ ]` is waiting, `[-]` is turned down |
| `notes.json` | Which notes were read, and the stories found |
| `dashboard.json` | Topics, ratings, colors and approvals |
| `devices.json` | Which devices are signed in to the dashboard |
| `media/` | Pictures and videos you added |
| `daily/DATE.md` | The day's report and drafts |
| `results.csv` | Numbers for each post |
| `followers.csv` | `date,platform,followers` |
| `runs/` | What went into each draft, and what each step said |
| `skill/` | The instructions the AI follows. Yours to edit |

The folder's `.gitignore` keeps all of it out of Git by default. **Back it up yourself**, for example by copying the folder.

## factory.json

Most of this is in the dashboard's settings.

```json
{
  "platforms": ["x", "linkedin", "threads"],
  "subjects": ["Finding clients", "Pricing"],
  "reader": "People about to go freelance",
  "goal": {"platform": "x", "followers": 100000, "weeks": 8, "start": "2027-01-04"},
  "accounts": {"x": "yourname"},
  "notes": ["/home/you/notes"],
  "ai": {"order": ["codex", "claude", "agy", "grok", "opencode"]}
}
```

### Choosing the AI

The first AI in `order` that works does the writing. If it fails or hits a limit, the next one takes over. Grok goes first for research and for checking what people say on X.

Give one job its own order:

```json
"ai": {"order": ["codex", "claude"], "jobs": {"draft-x": ["claude"], "research": ["codex"]}}
```

The jobs are `research`, `pick`, `fit`, `draft`, `critic`, `revise`, `judge`, `learn`, `notes` and `numbers`. Add a platform, as in `draft-x`, to change it for that platform only.

Add another AI that takes a prompt and prints its answer:

```json
"ai": {"order": ["mine"], "custom": {"mine": ["my-ai", "--print", "{prompt}"]}}
```

Pick options that don't let it change files.

## Commands

### Setup and dashboard

| Command | Does |
|---|---|
| `npx create-content-factory` | Setup, then the dashboard |
| `npx create-content-factory open [folder] [--port 4747]` | Opens the dashboard |
| `npx create-content-factory my-content --platforms x,threads` | Makes the files without questions |
| `npx create-content-factory . --day` | Adds today's blank brief |

### Without the dashboard

Run these inside your folder.

| Command | Does |
|---|---|
| `node skill/factory.cjs today` | Shows the plan, goal and posts doing well. Uses no AI |
| `node skill/factory.cjs morning` | Numbers, report, then a draft for each platform |
| `node skill/factory.cjs draft x` | Today's type of post |
| `node skill/factory.cjs draft x "A topic" --notes file.md` | A topic you choose |
| `node skill/factory.cjs numbers` | Reads your X numbers |
| `node skill/factory.cjs notes` | Looks for stories in your notes |
| `node skill/factory.cjs yes 1 3` or `no 2` | Uses or leaves out a found story |
| `node skill/factory.cjs keep DRAFT-ID final.txt --url LINK` | Saves what you posted |
| `node skill/factory.cjs reject DRAFT-ID "why"` | Turns a draft down |
| `node skill/factory.cjs learn` | Looks for a pattern in your edits |
| `node skill/factory.cjs approve 1` or `decline 2` | Uses or turns down a lesson |
| `node skill/factory.cjs check x post.txt` | Counts characters the way the platform does |

### Every morning, by itself

Content Factory doesn't schedule anything. To get the report each day, have your computer's scheduler run `morning`. For example, with cron at 8 AM:

```text
0 8 * * * cd /home/you/my-content && /bin/bash -lc "node skill/factory.cjs morning"
```

The computer has to be on, and each run uses your AI plan. Check that the AI's company allows scheduled use on your plan.

## Updating

A workspace keeps its own copy of `skill/`, so your changes stay. To get newer instructions, make a new workspace, compare the two `skill/` folders and copy over what you want.
