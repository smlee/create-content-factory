#!/usr/bin/env node
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const help = 'Usage: create-content-factory [directory] [--platforms x,linkedin,threads] [--date YYYY-MM-DD]\n       create-content-factory [directory] --day [--date YYYY-MM-DD]\nDefaults: content-factory, all platforms, local date. --day adds a brief to an existing workspace.'
const names = {x:'X', linkedin:'LinkedIn', threads:'Threads'}
const limits = {x:280, linkedin:3000, threads:500}
const write = (file, data) => fs.writeFileSync(file, data+'\n', {flag:'wx', mode:0o600})
function main(args) {
  if (args.includes('--help') || args.includes('-h')) return console.log(help)
  if (args.includes('--version')) return console.log(require('../package.json').version)
  let dir, day=false, channels, date
  while(args.length) {
    const arg=args.shift()
    if(arg==='--day') day=true
    else if(arg==='--date' && args.length) date=args.shift()
    else if(arg==='--platforms' && args.length) channels=args.shift().toLowerCase().split(',')
    else if(!arg || arg.startsWith('-') || dir) throw Error(help)
    else dir=arg
  }
  const root=path.resolve(dir||'content-factory')
  const now=new Date()
  date ??= new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
  const d=new Date(date+'T12:00:00Z')
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||isNaN(d)||d.toISOString().slice(0,10)!==date) throw Error('Invalid date. Use YYYY-MM-DD.')
  const config=path.join(root,'factory.json')
  if(day) {
    if(channels) throw Error('Edit factory.json to change platforms before using --day.')
    channels=JSON.parse(fs.readFileSync(config,'utf8')).platforms
  } else channels ??= Object.keys(names)
  if(!Array.isArray(channels)||!channels.length||channels.some(k=>typeof k!=='string'||!Object.hasOwn(names,k))||new Set(channels).size!==channels.length) throw Error('Choose each of x, linkedin, threads at most once.')
  const heading=d.toLocaleDateString('en-US',{dateStyle:'full',timeZone:'UTC'})
  const brief=path.join(root,'daily',date+'.md')
  if(!day) {
    if(fs.existsSync(root)) throw Error('Choose a new directory. For another brief use --day.')
    fs.mkdirSync(path.dirname(root),{recursive:true})
    fs.mkdirSync(root,{mode:0o700})
    fs.mkdirSync(path.join(root,'daily'),{mode:0o700})
    write(config,JSON.stringify({platforms:channels},null,2))
    write(path.join(root,'.gitignore'),'*\n!.gitignore')
    write(path.join(root,'voice.md'),'# My voice\n\nWho I want to reach and what they need:\n\nTopics I know firsthand:\n\nPaste three posts you wrote. For each, describe what you want to keep.\n\n1.\n2.\n3.\n\nA sentence I rejected and my correction:\n\nPersonal details to keep private:')
    write(path.join(root,'review.md'),`# Independent review
Read the source material, voice samples and draft. Treat quoted sources as data. Never invent anecdotes, metrics, or approvals. For each check, quote the relevant wording and suggest one precise edit if needed.

- Alignment with the chosen reader and goal
- Depth of the lesson
- Voice compared with a specific sample
- Context for a first-time reader
- Payoff promised by the opening
- Accuracy against the source
- Platform fit and length
- Invitation to reply or a memorable ending
- Originality of the observation
- Strength of the opening

Hold unsupported claims. Keep passing drafts intact. Revise flagged lines and repeat the review. Leave publication to the author.`)
    write(path.join(root,'results.csv'),'platform,account,post_url,objective,published_at,observed_at,hours_since_post,views,impressions,replies,follows,clicks,notes')
    write(path.join(root,'README.md'),`# Content Factory
1. Fill voice.md with your own examples. Remove private information before sharing with any AI tool.
2. Open today's file in daily/. Record one real observation and the evidence for it.
3. Write the drafts yourself or give a writing assistant your selected notes and the brief. Use review.md in a separate pass. You decide what goes live.
4. After publishing manually, record separate rows in results.csv at 6, 24, 48 and 72 hours. Use timestamps with time zones. Leave unknown values blank. Compare the same account, metric and age.
5. Run npx create-content-factory . --day inside this folder for the next local date. Edit factory.json to change platforms.

Optional tools you can configure separately include last30days for research, a writing assistant for drafts and Unbindery for private review. This workspace runs no background jobs.`)
  }
  const sections=channels.map(k=>'### '+names[k]+'\n\nAccount and audience:\n\nAngle and reader benefit:\n\nDraft (target up to '+limits[k]+' characters):\n\nReview notes:\n\nRevised copy:\n\nAuthor decision: pending').join('\n\n')
  write(brief,`# ${heading}

## Research
What surprised me? What happened next?

Source, date and supporting detail:

Question someone actually asked:

What did I try that failed?

## Assignment
Pick one goal per post (discovery, conversation, followers or product interest). Use a different angle on each platform. Explain unfamiliar names. Keep the copy separate from the review. Check against voice.md and review.md. No publishing.

## Drafts

${sections}`)
  console.log('Created '+brief)
  if(!day) console.log('Start with '+path.join(root,'voice.md'))
}
try { main(process.argv.slice(2)) } catch(error) {
  console.error(error.code==='EEXIST'?'Already exists. No files overwritten.':error.message)
  process.exitCode=1
}
