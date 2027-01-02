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
| `review.json` | What the last review of your posts found |
| `linkedin-profile.json` | Your profile's last score and rewrites |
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
  "platforms": ["x", "linkedin", "threads", "instagram"],
  "subjects": ["Finding clients", "Pricing"],
  "reader": "People about to go freelance",
  "goal": {"platform": "x", "followers": 100000, "weeks": 8, "start": "2027-01-04"},
  "accounts": {"x": "yourname"},
  "name": "Your Name",
  "title": "Freelance",
  "workspaces": ["/home/you/second-account"],
  "notes": ["/home/you/notes"],
  "ai": {"order": ["codex", "claude", "agy", "grok", "opencode"]}
}
```

`title` is what the dashboard calls this workspace. `workspaces` lists the others it shows, and only counts in the folder you open the dashboard from. See [more than one account](dashboard.md#more-than-one-account).

### Choosing the AI

The first AI in `order` that works does the writing. If it fails or hits a limit, the next one takes over. Grok goes first for research, for searching your sources and for checking what people say on X.

Give one job its own order:

```json
"ai": {"order": ["codex", "claude"], "jobs": {"draft-x": ["claude"], "research": ["codex"]}}
```

The jobs are `research`, `pick`, `fit`, `draft`, `critic`, `revise`, `judge`, `learn`, `notes`, `numbers`, `update`, `watch`, `review`, `repurpose`, `profile`, `sources` and `places`. Add a platform, as in `draft-x`, to change it for that platform only.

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
| `node skill/factory.cjs update` | What changed since the report, and what to do next |
| `node skill/factory.cjs watch` | Looks for new replies to your X posts |
| `node skill/factory.cjs report` | The report alone, without drafts |
| `node skill/factory.cjs draft x` | Today's type of post |
| `node skill/factory.cjs draft x --type Tutorial` | A type you choose from `skill/posts.md` |
| `node skill/factory.cjs draft x "A topic" --notes file.md` | A topic you choose |
| `node skill/factory.cjs draft linkedin "A topic" --carousel` | Slides and the text above them. Save the PDF from the dashboard |
| `node skill/factory.cjs review linkedin` | What your stronger posts have in common |
| `node skill/factory.cjs repurpose talk.md` | Finds the posts inside a longer piece |
| `node skill/factory.cjs profile my-profile.txt` | Scores your LinkedIn page from text you copied |
| `node skill/factory.cjs numbers` | Reads your X numbers |
| `node skill/factory.cjs notes` | Looks for stories in your notes |
| `node skill/factory.cjs yes 1 3` or `no 2` | Uses or leaves out a found story |
| `node skill/factory.cjs keep DRAFT-ID final.txt --url LINK` | Saves what you posted |
| `node skill/factory.cjs reject DRAFT-ID "why"` | Turns a draft down |
| `node skill/factory.cjs learn` | Looks for a pattern in your edits |
| `node skill/factory.cjs approve 1` or `decline 2` | Uses or turns down a lesson |
| `node skill/factory.cjs check x post.txt` | Counts characters the way the platform does |

### Every morning, by itself

Everything here is off until you choose it in **Settings, Every day**. The dashboard runs it, so keep the dashboard open.

| Choice | What happens |
|---|---|
| Report and drafts | The full report at the time you pick, then your drafts. If the dashboard was closed at that time, it runs when you open it, for up to 12 hours |
| What's new since the report | A shorter look at each time you add. A missed one is skipped |
| New replies on X, every hour | Checks your X posts at half past each hour. Needs Grok and your X name. It adds something only when there's a new reply or a post is doing well |
| Drafts a day | One, two or three for each platform. The second and third use a different type of post |
| Where to look | Up to 20 places the report always checks. Yours always stay. It also finds up to eight more for your subjects and readers, and scores each one: how much it offered, how much made the report, and how much you opened. Every seven days it drops the weak ones and looks for better. The list is in `places.json` and in Settings, where you can remove any for good. The report says what it found in each, or why it couldn't look |

The same choices in `factory.json`:

```json
"schedule": { "report": "08:00", "updates": ["11:00", "17:00"], "watch": true },
"perDay": { "x": 2 },
"sources": ["Reddit", "Hacker News", "latent.space", "github.com/openai/codex"]
```

A source can be:

- **An address:** a newsletter, blog or YouTube channel. If it has a feed, the last two weeks are read directly, without AI. For a GitHub project, it reads the latest release.
- **Hacker News or Product Hunt**, by name. These are read directly too.
- **Any other place**, such as Reddit, LinkedIn or TikTok. An AI searches each one separately. Sites that need you to sign in often give little or nothing.

Times are your computer's local time. Each run uses your AI plan, and the hourly check runs up to 24 times a day. Check that the AI's company allows scheduled use on your plan.

### Open the dashboard when the computer starts

Add `npx create-content-factory open /full/path/to/my-content` to your computer's startup apps. On Linux with systemd, save this as `~/.config/systemd/user/content-factory.service`, with your own folder and the `PATH` that `echo $PATH` shows:

```ini
[Unit]
Description=Content Factory
[Service]
Environment=PATH=/your/path/here
ExecStart=/usr/bin/env npx --yes create-content-factory open %h/my-content --port 4747
Restart=on-failure
[Install]
WantedBy=default.target
```

Then run `systemctl --user enable --now content-factory`. To see the code for a new device, run `journalctl --user -u content-factory`.

## Updating

A workspace keeps its own copy of `skill/`, so your changes stay. If **Every day** is missing from Settings, or **What your posts show** is missing from Results, that copy is from an older version. To get newer instructions, make a new workspace, compare the two `skill/` folders and copy over what you want.
