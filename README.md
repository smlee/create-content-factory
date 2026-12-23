# Content Factory

Create a local Markdown workspace to turn firsthand observations into social posts you review before publishing. Requires Node.js 18 or newer.

## Start

```sh
npx create-content-factory my-content
cd my-content
```

Choose a new folder. Fill in voice.md with three writing samples, then open today's brief in daily/. Add one real observation, a source and a reader question. Write a draft or share selected inputs with your preferred assistant. Check it against the ten criteria in review.md and record your decision.

## Customize

```sh
npx create-content-factory another-folder --platforms x,threads --date 2026-12-23
```

The default platforms are x, linkedin and threads. Change platforms in factory.json for future briefs. From inside an existing workspace, add a different day with:

```sh
npx create-content-factory . --day --date 2026-12-24
```

Omit the date for today in your local time zone. Existing briefs are preserved. Log results in results.csv at 6, 24, 48 and 72 hours. Compare posts of similar age on the same account.

This first release generates files only. It has no runtime dependencies, telemetry, automatic research, model calls, connected accounts or publishing. You control which files you share. The generated .gitignore excludes workspace content by default.

Inspired by the [ContentOS](https://github.com/star23/content-os) research and reflection workflow. This independent starter includes original templates.

MIT license.
