# Changelog

What changed in each version of Content Factory, newest first.

To get the newest version, stop the dashboard, then run this in your workspace folder:

```sh
npx create-content-factory@latest open
```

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
