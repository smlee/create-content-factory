# Content Factory: AI social media posts in your own voice

[![npm version](https://img.shields.io/npm/v/create-content-factory)](https://www.npmjs.com/package/create-content-factory)

Content Factory is a free, open source dashboard and AI routine for social media content. It researches your subjects, then drafts and reviews posts for X (Twitter), LinkedIn, Threads and Instagram, using the AI you already have: Claude Code, Codex, Grok, Antigravity or OpenCode. Your work is kept in plain files on your computer. You review every post, and you do the posting.

## Install

You need Node.js 18 or newer. This downloads the newest version and starts setup:

```sh
npx create-content-factory@latest
```

`npm create content-factory@latest` does the same. To keep the command on your computer, run `npm install -g create-content-factory`.

The npm package is [`create-content-factory`](https://www.npmjs.com/package/create-content-factory). The one called `content-factory` is a different project.

## Start

Answer a few questions and the dashboard opens. To open it another day:

```sh
cd my-content
npx create-content-factory open
```

The terminal shows two addresses: one for this computer, and one for a phone or another computer on your network. Other devices type the code from the terminal once and stay signed in. The code for new devices changes each time you start the dashboard. The connection isn't encrypted, so use the network address only on a network you trust.

On Windows with WSL, other devices can't reach the dashboard until Windows lets them through. Choose **Let other devices in** and Windows asks for permission. You may need to do it again after a restart.

![The Content Factory dashboard, showing today's social media drafts, topics and numbers](docs/images/today.png)

**[Read the documentation](docs/README.md)**: setup from the start, what you can do with it, every page, how drafts are made, settings, privacy and help.

## What it does

- Researches your subjects each morning and suggests what to post, with links.
- Drafts posts for X, LinkedIn, Threads and Instagram in your voice. A separate review checks each one.
- Turns a post or topic into a carousel, saved as a PDF for LinkedIn or pictures for X, Threads and Instagram.
- Finds the posts inside an article, talk or transcript of yours.
- Shows what your stronger posts have in common, using your own numbers.
- Keeps several accounts apart, each with its own voice, drafts and schedule, in one dashboard.
- Suggests two ways to join each conversation, and scores your LinkedIn profile.

You approve everything, and you post it yourself.

## What you need

- macOS, Linux, or Windows with WSL
- At least one of these, installed and signed in: Codex, Claude Code, Antigravity (`agy`), Grok or OpenCode. It uses the plan you already have, so there is no key to add.
- Grok is optional. It can search X itself, so with it you get better research on X and your post numbers fill in without typing.

## Your notes

Drafts are only as good as what really happened to you. In Settings, choose a folder of notes (an Obsidian vault works) and press **Look for stories**. It reads that folder, never changes it, and shows you what it found in your own words. Nothing is used until you say it's true.

Keep notes in Notion or Unbindery? If your AI is connected to them, ask it: "Follow Their notes in skill/SKILL.md."

## Without the dashboard

```sh
npx create-content-factory my-content
```

This only makes the files. Fill in voice.md with five posts you wrote without AI (three is the least), then open today's brief in daily/. Add one real observation, a source and a reader question. Write a draft or share selected inputs with your preferred assistant. Check it against review.md and record your decision.

## Have your AI set it up

One AI is enough. Give one that can work with files on your computer a copy of [this project](https://github.com/smlee/create-content-factory), then ask:

```text
Set up Content Factory for me. Follow skill/setup.md.
```

Already have a content system? Ask this instead:

```text
Move my content system to Content Factory. Follow skill/setup.md. My current system is in PATH.
```

It reads your old system without changing it, shows you a plan first, and leaves passwords and tokens behind.

## Customize

```sh
npx create-content-factory another-folder --platforms x,threads --date 2026-12-23
```

The default platforms are x, linkedin and threads. You can also choose instagram. Change platforms in factory.json for future briefs. From inside an existing workspace, add a different day with:

```sh
npx create-content-factory . --day --date 2026-12-24
```

Omit the date for today in your local time zone. Existing briefs are preserved. Log results in results.csv at 6, 24, 48 and 72 hours. Compare posts of similar age on the same account.

Creating a workspace only writes files. The included skill can research, draft and review with an AI you already have, and only when you run it. Your notes then go to that AI's company. The dashboard runs only while its terminal is open. There are no runtime dependencies, telemetry, connected accounts or publishing. The generated .gitignore excludes workspace content by default.

Inspired by the [ContentOS](https://github.com/star23/content-os) research and reflection workflow. This independent starter includes original templates.

MIT license. The dashboard's typeface is [Mona Sans](https://github.com/github/mona-sans), under the SIL Open Font License in app/font-license.txt.
