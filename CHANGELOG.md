# Changelog

What changed in each version of Content Factory, newest first.

To get the newest version, stop the dashboard, then run this in your workspace folder:

```sh
npx create-content-factory@latest open
```

## 0.4.1 - 2027-01-01

### Added

- **Several workspaces in one dashboard**, one for each account you post from. Each has its own voice, stories, subjects, drafts, numbers and schedule, and nothing from one is used in another. Add one in Settings, under **Workspaces**, and answer the same setup questions as your first. Then switch at the top of any page. Every workspace's schedule runs while the dashboard is open, and drafts and reports take turns.
- **Instagram**, alongside X, LinkedIn and Threads. A draft is the caption plus a plan for what to film or photograph, and carousels save as pictures. Turn it on in Settings, under **Platforms**. In a workspace you already have, copy the new `skill/` folder in first.
- **Setup asks when to start each day**, for a first workspace and every one you add. Before, the daily research and drafts stayed off until you found them in Settings. Leave the time empty to keep them off.
- **Install commands** in the README, with the exact package name.

### Fixed

- **Today's post** no longer fails when the plan has no start date. This stopped most new workspaces from writing their first planned draft in 0.4.0. In a workspace you already have, copy the new `skill/factory.cjs` into its `skill/` folder.

## 0.4.0 - 2026-12-27

### Added

- **Carousels.** Turn a topic or a post you already have into 6 to 12 reviewed slides, change any of the words, then save a PDF for LinkedIn or pictures for X and Threads.
- **21 ways to open a post**, and how each one goes wrong. Drafts try at least three. Each draft remembers its opening, so you can see which ones do well for you.
- **What your posts show**, in Results: what your stronger posts have in common, checked against your numbers.
- **Find posts in a longer piece:** paste an article, talk or transcript, and each idea in it becomes a topic in your own words.
- **LinkedIn profile score** out of 100, with what to change first and rewrites to choose from.
- Two suggested replies of different kinds for each conversation, instead of one.
- Views compared with the followers you had at the time.
- **Worth reading**, in the report: up to ten pages picked for you, with the site, the date and why. Each opens in one click. **Tools to try** works the same way.
- **This week against last week.** Today draws the 7 or 28 days before as a dashed line, with its numbers. **Update numbers** takes followers and 7-day views for every platform at once, and a count that's out of date says so.
- **Trending conversations**, in the report: discussions getting attention on Hacker News, Reddit and other sites, with a link to each.
- **Tutorials and trends.** Drafts no longer come only from your own stories. Tutorials and trends come from the day's report and link their source. **Tutorials to make** in the report lists more.
- **Your subjects take turns.** The one that has waited longest goes first, and a story you've already drafted isn't offered again.
- **Your own sources.** Under **Where to look**, add the address of a newsletter, blog, YouTube channel or GitHub project. It reads their feeds directly, without AI. Places without a feed, such as Reddit, get their own search.
- **It finds the best places for your subjects,** beside the ones you chose, and gets better at it. Each week it keeps the places whose links you use and replaces the rest.
- Every link in a report is opened before you see it. A broken one is marked, or left out of your reading list.

The openings, kinds of reply, profile checklist and slide order are adapted from [linkedin-agent-skill](https://github.com/Jakeschincariol/linkedin-agent-skill) by Jake Schincariol.

### Fixed

- A results file without a notes column no longer stops the dashboard from loading.

To get these in a workspace you already have, copy the new `skill/` folder into it. If you changed files in your copy, compare them first.

## 0.3.0 - 2026-12-25

### Added

- The dashboard can be opened through Tailscale, so you can use it away from home.
- **Every day**, in Settings: choose when the report and drafts run, add shorter updates later in the day, and check X every hour for new replies. All of it is off until you turn it on.
- **What's changing** in the report: up to three shifts across your subjects, comparing this week with last week.
- **Where to look:** name the places the report must search. It says what it found in each one.
- Two or three drafts a day for a platform, each a different type of post.

To get these in a workspace you already have, copy the new `skill/` folder into it. If you changed files in your copy, compare them first.

## 0.2.1 - 2026-12-24

### Fixed

- **Your phone stays signed in.** Before, every device needed the code again each time the dashboard restarted, and often after the browser closed. Now each device types the code once and stays signed in for a year. After this update, each device needs the code one more time.
- Running two dashboards on one computer no longer makes a device ask for the code again.

### Added

- **Sign out other devices**, in the terminal menu. It signs out every device and makes a new code. Use it if you lose your phone.
- This changelog.

Your workspace gets one new file, `devices.json`, when a device signs in. It lists which devices are signed in. The code and the sign-ins themselves aren't in it, so it can't be used to get in.

## 0.2.0 - 2026-12-24

Content Factory now does the research and the drafts. You still approve every word and post by hand.

### Added

- **A dashboard** with Today, Report, Library, To do and Results. It works on your phone too.
- **Guided setup** in the terminal. Run `npx create-content-factory` and answer a few questions.
- **Research and drafts** from an AI you already use: Codex, Claude Code, Antigravity, Grok or OpenCode.
- **A separate review** of every draft. When a story is too thin, it asks you a question instead of making something up.
- **Stories from your notes.** Choose a folder and it looks for true stories. It never changes your notes, and nothing is used until you say it's true.
- **Results** for each platform, compared with the period before it. With Grok, your X numbers can fill in without typing.
- **A full guide** with screenshots, and setup steps your AI can follow for you.

## 0.1.0 - 2026-12-23

The first version. It creates a folder of plain files for writing posts by hand: a daily brief, a voice file, a review checklist and a results log.
