'use strict'
// The dashboard. It reads and writes the same files as the skill, and never posts anything.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), crypto = require('node:crypto'), os = require('node:os')
const {spawn, execFile} = require('node:child_process')
const HOUR = 36e5, SITE = {'x.com': 'x', 'twitter.com': 'x', 'linkedin.com': 'linkedin', 'threads.net': 'threads', 'threads.com': 'threads', 'instagram.com': 'instagram'}
const TYPES = {jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm'}
const FILES = {'/': ['index.html', 'text/html; charset=utf-8'], '/app.js': ['app.js', 'text/javascript; charset=utf-8'], '/slides.js': ['slides.js', 'text/javascript; charset=utf-8'], '/app.css': ['app.css', 'text/css; charset=utf-8'], '/font.woff2': ['font.woff2', 'font/woff2']}
class Refused extends Error {}
const no = m => { throw new Refused(m) }
const clean = s => String(s ?? '').replace(/\s*\n\s*/g, ' ').trim()

/* ---------- the workspace ---------- */
function workspace(root, shared = {wake: []}) {
  if (!fs.existsSync(path.join(root, 'factory.json'))) throw Error(`No Content Factory in ${root}. Create one first, or open the folder that has factory.json.`)
  // The skill works in the current folder, so each turn starts by going to its own.
  const enter = () => { try { process.chdir(root) } catch { no(`The folder ${root} is gone.`) } }; enter()
  // The folder's own copy of the skill runs the show, so changes made there count. An older copy falls back to this one.
  let script = path.join(root, 'skill', 'factory.cjs'), F
  try { F = require(script) } catch {}
  if (!F?.noted) { script = path.join(__dirname, '..', 'skill', 'factory.cjs'); F = require(script) }
  const at = (...p) => path.join(root, ...p), read = f => fs.existsSync(at(f)) ? fs.readFileSync(at(f), 'utf8') : ''
  const put = (f, t) => { const tmp = at(`.${path.basename(f)}.${process.pid}`); fs.writeFileSync(tmp, t, {mode: 0o600}); fs.renameSync(tmp, at(f)) }
  const parse = (f, or) => { const t = read(f); if (!t.trim()) return or; try { return JSON.parse(t) } catch { return no(`${f} can't be read. Fix the mistake in it, then try again.`) } }
  const settings = () => parse('factory.json', {}), notes = () => ({topics: [], drafts: {}, report: {}, colors: {}, ...parse('dashboard.json', {})})
  const day = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-')
  const saveSettings = f => { const c = settings(); f(c); put('factory.json', JSON.stringify(c, null, 2)) }
  const saveNotes = f => { const n = notes(), r = f(n); put('dashboard.json', JSON.stringify(n, null, 1)); return r }
  const line = clean
  const append = (f, t) => fs.appendFileSync(at(f), (read(f) && !read(f).endsWith('\n') ? '\n' : '') + t + '\n', {mode: 0o600})

  // Undo puts files back the way they were, unless something else has changed them since.
  const undos = []
  function undoable(files, f) {
    const before = files.map(n => [n, fs.existsSync(at(n)) ? read(n) : null]), r = f(), id = crypto.randomUUID()
    undos.push({id, files: before.map(([n, was]) => [n, was, read(n)])}); undos.splice(0, undos.length - 30)
    return {...r, undo: id}
  }
  function undo(id) {
    const i = undos.findIndex(u => u.id === id); if (i < 0) no('That can no longer be undone.')
    const u = undos[i]; for (const [n, , now] of u.files) if (read(n) !== now) no(`${n} has changed since, so this can't be undone.`)
    for (const [n, was] of u.files) was === null ? fs.rmSync(at(n), {force: true}) : put(n, was)
    undos.splice(i, 1)
  }

  const cli = (...args) => new Promise((ok, bad) => execFile(process.execPath, [script, ...args], {cwd: root, encoding: 'utf8'}, (e, out, err) => e ? bad(new Refused(line(err || out) || 'That did not work.')) : ok(out.trim())))

  /* Work that takes minutes runs one at a time, across every workspace in the dashboard. */
  const jobs = []; let child, stopping
  function queue(job) {
    if (jobs.some(j => j.state !== 'failed' && j.key === job.key)) no('That is already being worked on.')
    jobs.push({id: crypto.randomUUID(), state: 'waiting', step: '', at: Date.now(), ...job}); next()
  }
  function next() {
    const job = jobs.find(j => j.state === 'waiting'); if (shared.busy || stopping || !job) return
    shared.busy = true; job.state = 'working'; job.at = Date.now()
    const file = at(`.notes-${job.id}.md`); if (job.notes) fs.writeFileSync(file, job.notes, {mode: 0o600})
    let out = '', err = ''
    child = spawn(process.execPath, [script, ...job.args, ...(job.notes ? ['--notes', file] : [])], {cwd: root, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe']})
    child.stdout.on('data', d => { out += d; job.step = out.match(/^ {2}(\w+): \w+$/gm)?.at(-1).trim().split(':')[0] || '' }); child.stderr.on('data', d => { err += d })
    const end = code => {
      if (!child) return
      child = null; shared.busy = false; fs.rmSync(file, {force: true}); if (stopping) return shared.wake.forEach(f => f())
      const ids = [...out.matchAll(/^Draft ID: (\S+)/gm)].map(m => m[1]), trouble = line(err) || out.match(/^No \w+ draft: .+$/gm)?.join(' ')
      if (ids.length && job.topic) saveNotes(n => { for (const id of ids) n.drafts[id] = {...n.drafts[id], topic: job.topic} })
      if (code && trouble || code === null) Object.assign(job, {state: 'failed', message: trouble || 'It stopped before it finished.'})
      else { if (job.kind === 'learn') job.message = line(out.split('\n').slice(1).join(' ')); if (job.kind === 'numbers') job.message = out.match(/^Added \d+ .*$/m)?.[0]; if (job.kind === 'watch') job.message = out.match(/^Found \d+ .*$/m)?.[0] || (job.auto ? '' : 'Nothing new on X.'); if (job.kind === 'notes') { const n = +out.match(/^Found (\d+)/m)?.[1] || 0; job.message = n ? `Found ${n}. Check ${n === 1 ? 'it' : 'them'} in Library.` : out.match(/^No .*$/m)?.[0] || `Nothing new to use.${/more to read/.test(out) ? ' There are more notes to read.' : ''}` } if (job.kind === 'review') job.message = (out.match(/^(Reviewed|A review needs) .*$/m)?.[0] || '').replace(/^Reviewed .*$/, `$& It’s in Results.`); if (job.kind === 'profile') job.message = out.match(/^Your LinkedIn profile: .*$/m)?.[0]; if (job.kind === 'repurpose') job.message = takeIdeas(out) || out.match(/^Found nothing .*$/m)?.[0]; jobs.splice(jobs.indexOf(job), 1); if (job.message) said = {id: job.id, text: job.message} }
      // The others go first, so one busy workspace can't keep them waiting.
      shared.wake.push(...shared.wake.splice(0, shared.wake.indexOf(next) + 1)); shared.wake.forEach(f => f())
    }
    child.on('error', () => end(null)); child.on('close', end)
  }
  shared.wake.push(next)
  let said
  // Ideas found in a longer piece become topics, with the person's own words already in them.
  function takeIdeas(out) {
    const id = /^Ideas ID: ([\w-]+)$/m.exec(out)?.[1], got = id && parse(path.join('runs', id, 'ideas.json'), null); if (!got) return ''
    saveNotes(n => { n.topics.unshift(...got.ideas.map(i => ({id: crypto.randomUUID().slice(0, 8), title: i.title, subject: i.subject, note: i.quote, gist: '', link: '', from: got.from ? `Your piece “${got.from}”` : 'Your piece', hook: i.opening, ratings: [null, null, null, null, null, null], at: Date.now()}))) })
    return `${out.match(/^Found \d+ posts?\..*$/m)?.[0] || 'Found some posts.'} ${got.ideas.length === 1 ? 'It’s' : 'They’re'} in Library.`
  }
  const stopJob = () => { if (!child) return; try { process.platform === 'win32' ? execFile('taskkill', ['/pid', child.pid, '/T', '/F']) : process.kill(-child.pid) } catch {} }

  /* ---------- reading ---------- */
  const heads = (t, mark) => t.split(new RegExp(`^${mark} `, 'm')).slice(1).map(s => { const [h, ...b] = s.split('\n'); return [h.trim(), b.join('\n').trim()] })
  const key = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12)
  const GROUPS = {'Replies to answer': 'reply', 'Worth reading': 'read', 'Trending conversations': 'talk', 'Tools to try': 'tool', 'What\'s changing': 'trend', 'Worth teaching': 'teach', 'Worth posting about': 'topic', 'What readers asked': 'asked', 'Follow up': 'follow', 'Conversations to join': 'join'}
  function reports() {
    if (!fs.existsSync(at('daily'))) return []
    const all = []
    for (const f of fs.readdirSync(at('daily')).filter(f => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort().slice(-14)) for (const [h, body] of heads(read(path.join('daily', f)), '##')) {
      const [, time, kind] = /^(\d\d:\d\d) (Report|Update|Check)$/.exec(h) || []; if (!time) continue
      const parts = Object.fromEntries(heads(body.replace(/\n_(Researched by|Read from X by) [\s\S]*$/, ''), '###').map(([k, v]) => [k.replace('’', "'"), v])), items = []
      for (const [name, group] of Object.entries(GROUPS)) for (const [title, text] of heads(parts[name] || '', '####')) {
        const v = {}, links = []; let last
        for (const l of text.split('\n')) { const m = /^[-*]?\s*\**([A-Z][a-z]+(?: [a-z]+)?)\**: *\**\s*(.*)$/.exec(l); if (m) { last = m[1].toLowerCase(); if (last === 'link') links.push(...(m[2].match(/https?:\/\/[^\s)>\]]+/g) || [])); else v[last] = m[2] } else if (l.trim() && last && last !== 'link') v[last] += '\n' + l.trim(); else if (l.trim()) v.more = (v.more ? v.more + '\n' : '') + l.trim() }
        items.push({id: key(f + time + name + title), group, title, links, subject: v.subject || '', who: v.who || '', now: v['why now'] || '', you: v['why you'] || '', objection: v.objection || '', platform: v.platform || '', reply: v.reply || '', kind: v['reply type'] || '', other: v['other reply'] || '', otherKind: v['other type'] || '', missing: v.missing || '', fresh: v.new || '', changed: v['what changed'] || '', compared: v.compared || '', site: v.site || '', on: /\d{4}-\d{2}-\d{2}/.exec(v.date || '')?.[0] || '', what: v.what || '', cost: v.cost || '', steps: v.steps || '', attention: v.attention || '', saying: v['what people say'] || '', broken: v['broken link'] || '', more: v.more || ''})
      }
      const plain = {}; for (const name of Object.keys(GROUPS)) if (parts[name] && !/^#### /m.test(parts[name])) plain[GROUPS[name]] = parts[name]
      // Later looks join the day's report, so there is one place to read.
      const last = all.at(-1), date = f.slice(0, 10)
      if (kind !== 'Report' && last?.date === date) { last.items.push(...items.map(i => ({...i, late: time}))); if (kind === 'Update') Object.assign(last, {next: parts['Do this next'] || '', nextAt: time}); last.seen = time; continue }
      all.push({date, time, today: parts['Do this today'] || '', next: parts['Do this next'] || '', nextAt: kind === 'Update' ? time : '', seen: '', looked: parts['Where I looked'] || '', question: parts['One question for you'] || '', items, plain, full: kind === 'Report'})
    }
    return all.reverse()
  }
  function posts(n, drafts) {
    const open = {}; if (F.reviewed) for (const v of Object.values(F.reviewed())) for (const [k, l] of Object.entries(v.labels || {})) if (l.opening) open[k] = l.opening
    const by = {}, known = F.examples().filter(e => e.url), times = new Map(F.compare(F.csv(at('results.csv'))).map(p => [F.link(p.url), p]))
    for (const r of F.csv(at('results.csv'))) {
      const id = F.link(r.post_url); if (!id) continue
      const num = k => /^\d[\d,]*$/.test(r[k] || '') ? +r[k].replace(/,/g, '') : null
      const p = by[id] ??= {id: key(id), url: r.post_url, account: r.account, platform: r.platform.toLowerCase(), at: null, notes: '', checks: []}
      p.at ||= F.postedAt(r) || null; p.notes ||= r.notes || ''; p.checks.push({h: parseFloat(r.hours_since_post) || null, views: num('views') ?? num('impressions'), replies: num('replies'), follows: num('follows')})
    }
    return Object.entries(by).map(([id, p]) => {
      const e = known.find(e => F.link(e.url) === id), d = e?.draft && drafts.find(d => d.id === e.draft), c = times.get(id)
      p.checks.sort((a, b) => (a.h ?? 1e9) - (b.h ?? 1e9) || a.views - b.views)
      // These counts only go up, so the highest is the total so far. Comparisons use readings of the same age instead.
      const top = k => p.checks.reduce((m, c) => c[k] == null ? m : Math.max(m ?? 0, c[k]), null), views = top('views'), last = p.checks.findLast(c => c.views === views)
      // An early zero says nothing about now.
      const main = {views, h: last?.h ?? null, replies: top('replies') || (last?.replies ?? null), follows: top('follows') || (last?.follows ?? null)}
      return {...p, ...main, reach: !(main.h < 20) && F.reach?.(p.platform, p.at, views) || null, opening: open[id] || '', draft: e?.draft || '', text: e?.final || '', title: e?.final?.split('\n')[0] || p.notes.split(/\. /)[0] || p.url.replace(/^https?:\/\/(www\.)?/, ''), subject: d ? subjectOf(d, n) : '', times: c ? {n: c.times, usual: c.usual, of: c.of, age: c.age, measure: c.measure} : null}
    }).sort((a, b) => (b.at || 0) - (a.at || 0))
  }
  const title = () => { try { return clean(settings().title) || path.basename(root) } catch { return path.basename(root) } }
  const subjectOf = (d, n) => n.topics.find(t => t.id === n.drafts[d.id]?.topic)?.subject || d.subject
  function onPath(cmd) { const ext = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : ['']; return (process.env.PATH || '').split(path.delimiter).some(p => ext.some(e => fs.existsSync(path.join(p, cmd + e)))) || path.isAbsolute(cmd) && fs.existsSync(cmd) }

  function state() {
    const c = settings(), n = notes(), date = day(), goal = {...F.GOAL, ...c.goal}, runs = F.drafts(), ex = new Map(F.examples().filter(e => e.draft).map(e => [e.draft, e])), P = posts(n, runs)
    const text = F.plan(c, date), get = r => text.match(r)?.[1] || '', number = goal.start ? F.planDay(c, date) : null
    const known = {...F.AI, ...c.ai?.custom}, order = c.ai?.order || Object.keys(F.AI)
    const numbered = new Set(P.filter(p => p.checks.some(k => k.h == null || k.h >= 20)).map(p => F.link(p.url)))
    const drafts = runs.filter(d => d.state !== 'UNFINISHED').map(d => {
      const m = n.drafts[d.id] || {}, e = ex.get(d.id), status = e?.final ? 'posted' : e?.status === 'rejected' ? 'rejected' : m.status || '', url = e?.url || ''
      const due = status === 'posted' && m.postedAt && Date.now() - m.postedAt > 20 * HOUR && Date.now() - m.postedAt < 7 * 24 * HOUR && !(url && numbered.has(F.link(url)))
      return {...d, status, url, due, subject: subjectOf(d, n), original: d.text, text: e?.final || m.text || d.text, ...(d.carousel && {slides: m.slides || d.slides, redone: !!m.slides}), later: m.later || 0, anyway: !!m.anyway, postedAt: m.postedAt || null, media: m.media || [], topicId: m.topic || ''}
    })
    // A newer try at the same thing replaces the one that didn't work, and old ones that didn't work stop asking.
    const shown = drafts.filter((d, i) => d.status || d.state === 'PASSED' || d.state === 'RUNNING' || !drafts.slice(0, i).some(o => o.date === d.date && o.platform === d.platform && !o.carousel === !d.carousel && (d.type ? o.type === d.type : !o.type && o.topic === d.topic)) && Date.now() - d.made < 7 * 24 * HOUR)
    const followers = {}; for (const r of F.csv(at('followers.csv'))) { const v = +r.followers.replace(/,/g, ''); if (r.date && r.followers && Number.isFinite(v)) (followers[r.platform.toLowerCase()] ??= {})[r.date] = v }
    // What each platform says it showed in the last seven days, on the day it was read.
    const weeks = {}; for (const r of F.csv(at('views.csv'))) { const v = +String(r.views || '').replace(/,/g, ''); if (r.date && r.views && r.platform && Number.isFinite(v)) (weeks[r.platform.toLowerCase()] ??= {})[r.date] = v }
    return {
      date, folder: path.basename(root), subjects: (c.subjects || []).filter(s => String(s).trim()), colors: n.colors, reader: c.reader || '', platforms: c.platforms || [], goal,
      plan: {day: number, total: goal.weeks * 7, stage: get(/^Day \d+ of \d+: (.+)$/m), type: get(/^Post type: (.+)$/m), today: get(/^Today: (.+)$/m), pace: get(/^((?:Ahead of|Behind) an even pace by [\d,]+)/m)},
      ai: order.map(name => ({name, found: Array.isArray(known[name]) && onPath(known[name][0])})), others: Object.keys(known).filter(k => !order.includes(k)),
      drafts: shown, posts: P, topics: n.topics, reports: reports().map(r => ({...r, items: r.items.map(i => ({...i, done: n.report[i.id] || ''}))})),
      weeks: Object.fromEntries(Object.entries(weeks).map(([k, v]) => [k, Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)])),
      followers: Object.fromEntries(Object.entries(followers).map(([k, v]) => [k, Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)])),
      stories: read('stories.md').split('\n').filter(l => /^[-*] \S/.test(l)).map(l => l.slice(2)), samples: F.samples().length,
      account: F.handle(c), notesFolder: [c.notes].flat().filter(Boolean)[0] || '', found: F.noted().found.filter(o => o.state === 'new').map(o => ({id: o.id, quote: o.quote, subject: o.subject, file: path.basename(o.file)})),
      lessons: F.lessonLines().map(l => { const m = /^- \[(.)\] (\d+)\. (.*?)(?: _Seen in (.*)_)?$/i.exec(l); return m && {n: m[2], state: m[1].toLowerCase(), text: m[3], seen: m[4] || ''} }).filter(Boolean), edits: [...ex.values()].filter(e => e.final && e.ai.trim() !== e.final.trim()).length,
      schedule: {report: '', updates: [], watch: false, ...c.schedule}, sources: c.sources || [], places: (() => { try { return JSON.parse(read('places.json') || '{}').places || [] } catch { return [] } })(), perDay: c.perDay || {}, routine: !!F.ROUTINE, more: F.ROUTINE >= 2, least: F.LEAST, name: c.name || '', title: title(), patterns: F.patterns ? Object.fromEntries(Object.keys(F.NAMES).map(p => [p, F.patterns(p)])) : {}, reviews: F.reviewed ? Object.fromEntries(Object.entries(F.reviewed()).map(([p, {labels, ...v}]) => [p, {...v, more: v.more.map(x => ({...x, posts: x.posts.map(key)})), stop: v.stop.map(x => ({...x, posts: x.posts.map(key)}))}])) : {}, profile: F.scored?.() || null,
      jobs: jobs.map(({args, notes, key, ...j}) => j), said
    }
  }

  /* ---------- changing ---------- */
  const draft = id => F.drafts().find(d => d.id === id) || no('That draft is gone.')
  const meta = (id, f) => saveNotes(n => f(n.drafts[id] ??= {}))
  const textOf = id => notes().drafts[id]?.text || draft(id).text
  const D = 'dashboard.json'
  const change = (id, f) => { draft(id); return undoable([D], () => { meta(id, f) }) }
  const platformOk = p => F.NAMES[p] ? p : no('Choose X, LinkedIn, Threads or Instagram.')
  const topic = (n, id) => n.topics.find(t => t.id === id) || no('That topic is gone.')
  const web = u => { let x; try { x = new URL(line(u)) } catch { no('That link isn’t complete. Copy the whole address.') } if (!/^https?:$/.test(x.protocol)) no('Use a link that starts with https.'); return x.href }
  const platformOf = u => SITE[new URL(u).hostname.replace(/^(www|mobile|m)\./, '')]
  const whole = (v, name) => { const s = String(v ?? '').replace(/[,\s]/g, ''); if (s && !/^\d+$/.test(s)) no(`${name} needs a whole number.`); return s }
  const cell = v => /[",\n]/.test(v = String(v ?? '')) ? `"${v.replace(/"/g, '""')}"` : v
  const write = (d, p = {}) => { const t = d.topic || p.topic; queue({kind: 'draft', key: `draft-${d.platform}-${t?.id || (d.carousel ? t.title : 'plan')}${d.carousel ? '-carousel' : ''}`, platform: d.platform, topic: t?.id || '', label: t?.title || p.label || '', args: ['draft', d.platform, ...(t ? [t.title.replace(/^-+/, '')] : []), ...(d.carousel ? ['--carousel'] : [])], notes: t ? [t.note, t.hook && `An opening to try: ${t.hook}`, d.text && `The post I already have on this:\n${d.text}`, t.gist && `From the link: ${t.gist}`, t.link].filter(Boolean).join('\n\n') : ''}) }

  const actions = {
    edit: ({id, text, slides}) => {
      const t = String(text || '').trim() || no('Write something first, or cancel.'), list = slides === undefined ? null : (Array.isArray(slides) ? slides : no('Those slides can’t be read.')).map(s => ({head: line(s?.head), text: String(s?.text || '').trim()})).filter(s => s.head || s.text)
      if (list) { if (!draft(id).carousel) no('That draft has no slides.'); const bad = F.slideFault(list); if (bad) no(bad) }
      return change(id, m => { m.text = t; if (list) m.slides = list })
    },
    approve: ({id}) => { const d = draft(id), t = textOf(id), over = F.size(t, d.platform) - F.LIMITS[d.platform]; if (!t) no('There is no post to approve yet.'); if (over > 0) no(`Too long for ${F.NAMES[d.platform]} by ${over}. Edit it first.`); const bad = d.carousel && F.slideFault(notes().drafts[id]?.slides || d.slides); if (bad) no(`${bad} Edit it first.`); return change(id, m => { m.status = 'ok' }) },
    unapprove: ({id}) => change(id, m => { delete m.status }),
    later: ({id}) => change(id, m => { m.later = Date.now() }),
    skip: ({id}) => change(id, m => { m.status = 'skipped' }),
    anyway: ({id}) => change(id, m => { m.anyway = true }),
    async posted({id, url}) {
      const d = draft(id), t = textOf(id), link = line(url) ? web(url) : '', file = at(`.keep-${process.pid}.txt`)
      if (link && platformOf(link) !== d.platform) no(`That link isn’t from ${F.NAMES[d.platform]}.`)
      const before = [D, 'examples.jsonl'].map(n => [n, fs.existsSync(at(n)) ? read(n) : null])
      fs.writeFileSync(file, t, {mode: 0o600})
      try { await cli('keep', id, file, ...(link ? ['--url', link] : [])) } finally { fs.rmSync(file, {force: true}) }
      const r = undoable([D, 'examples.jsonl'], () => { meta(id, m => { m.status = 'posted'; m.postedAt = F.postedAt({post_url: link}) || Date.now() }) })
      const u = undos.at(-1); u.files.forEach((f, i) => { f[1] = before[i][1] }); return r
    },
    async reject({id, reason}) {
      const files = [D, 'examples.jsonl', 'rejections.md'], before = files.map(n => fs.existsSync(at(n)) ? read(n) : null)
      if (!draft(id).text) return actions.skip({id})
      await cli('reject', id, line(reason) || no('Say what’s wrong with it.')); const r = undoable(files, () => {}); undos.at(-1).files.forEach((f, i) => { f[1] = before[i] }); return r
    },
    answer({id, text}) {
      const d = draft(id), a = line(text) || no('Write one sentence first.'), t = notes().topics.find(t => t.id === notes().drafts[id]?.topic)
      append('stories.md', `- Asked "${d.question}": ${a}`)
      write({platform: d.platform, topic: t || (d.type ? null : {title: d.topic})}, {label: d.type})
    },
    draft({platform, topic: id, carousel, from}) {
      platformOk(platform); if (F.samples().length < 3) no('Add at least three posts you wrote first, so drafts can sound like you.')
      if (!id && !(settings().subjects || []).some(s => s.trim())) no('Add a subject first.')
      if (carousel && !(F.ROUTINE >= 2)) no('Copy the new skill folder into your workspace first.')
      if (from) { const d = draft(from), n = notes(), t = n.topics.find(t => t.id === n.drafts[from]?.topic); return write({platform, carousel, topic: t || {title: line(d.topic)}, text: textOf(from)}) }
      if (carousel && !id) no('Choose a topic for it.')
      write({platform, carousel, topic: id && topic(notes(), id)}, {label: 'Today’s post'})
    },
    review: ({platform}) => { const n = F.patterns?.(platformOk(platform)).posts || 0; if (n < F.LEAST) no(`This needs at least ${F.LEAST} ${F.NAMES[platform]} posts with numbers.`); queue({kind: 'review', key: `review-${platform}`, label: `What your ${F.NAMES[platform]} posts show`, args: ['review', platform]}) },
    repurpose: ({text}) => queue({kind: 'repurpose', key: 'repurpose', label: 'Posts inside your piece', args: ['repurpose'], notes: String(text || '').trim() || no('Paste the piece first.')}),
    profile: ({text}) => queue({kind: 'profile', key: 'profile', label: 'Your LinkedIn profile', args: ['profile'], notes: String(text || '').trim() || no('Paste your profile first.')}),
    report: () => queue({kind: 'report', key: 'report', label: 'Today’s report', args: ['morning']}),
    update: () => queue({kind: 'update', key: 'update', label: 'What changed today', args: ['update']}),
    watch: () => { if (!F.handle(settings())) no('Add your X name first.'); queue({kind: 'watch', key: 'watch', label: 'New replies on X', args: ['watch']}) },
    placeOff: ({place}) => undoable(['places.json'], () => { const o = JSON.parse(read('places.json') || '{}'), p = (o.places || []).find(p => p.place === place) || no('That place is gone.'); o.places = o.places.filter(x => x !== p); o.dropped = [...(o.dropped || []), {place, why: 'The person removed it.', by: 'you', date: new Date().toISOString().slice(0, 10)}]; fs.writeFileSync(at('places.json'), JSON.stringify(o, null, 1) + '\n') }),
    routine({report, updates, watch, sources, perDay}) {
      const time = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : no('Use a time like 08:00.')
      if (watch && !F.handle(settings())) no('Add your X name first.')
      if (perDay) for (const [p, n] of Object.entries(perDay)) { platformOk(p); if (![1, 2, 3].includes(n)) no('Choose 1, 2 or 3 drafts.') }
      const c = settings().schedule || {}, s = {report: report === undefined ? c.report || '' : report && time(report), updates: updates === undefined ? c.updates || [] : [...new Set((Array.isArray(updates) ? updates : no('Unknown times.')).filter(Boolean).map(time))].sort(), watch: watch === undefined ? !!c.watch : !!watch}
      saveSettings(c => { c.schedule = s; if (sources !== undefined) c.sources = [...new Set(String(sources).split(/[,\n]/).map(line).filter(Boolean))].slice(0, 20); if (perDay) c.perDay = {...c.perDay, ...perDay} })
    },
    learn: () => queue({kind: 'learn', key: 'learn', label: 'Lessons from your edits', args: ['learn']}),
    fetchNumbers: () => { if (!F.handle(settings())) no('Add your X name first.'); queue({kind: 'numbers', key: 'numbers', label: 'Your numbers from X', args: ['numbers']}) },
    account({x}) { const c = {accounts: {x}}, h = F.handle(c); if (line(x) && !h) no('Use your X name, like @yourname.'); saveSettings(s => { s.accounts = {...s.accounts, x: h} }) },
    notesFolder({folder}) { let f = ''; if (line(folder)) try { f = F.folder(folder) } catch (e) { no(e.message) } saveSettings(s => { if (f) s.notes = [f]; else delete s.notes }) },
    findStories: () => queue({kind: 'notes', key: 'notes', label: 'Stories in your notes', args: ['notes']}),
    async found({id, yes}) { const files = ['notes.json', 'stories.md'], before = files.map(n => fs.existsSync(at(n)) ? read(n) : null); await cli(yes ? 'yes' : 'no', String(id)); const r = undoable(files, () => {}); undos.at(-1).files.forEach((f, i) => { f[1] = before[i] }); return r },
    dismiss: ({id}) => { const i = jobs.findIndex(j => j.id === id); if (i >= 0 && jobs[i].state === 'working') { jobs[i].message = 'Stopped.'; stopJob() } else if (i >= 0) jobs.splice(i, 1) },
    async lesson({n, yes}) { await cli(yes ? 'approve' : 'decline', String(n)) },

    topic: ({title, subject, note, gist, link, from, source}) => { const t = {id: crypto.randomUUID().slice(0, 8), title: line(title) || no('Write something first.'), subject: line(subject), note: String(note || '').trim(), gist: String(gist || '').trim(), link: link ? web(link) : '', from: line(from), ...(source && {source: true}), ratings: [null, null, null, null, null, null], at: Date.now()}; return {...undoable([D], () => { saveNotes(n => { n.topics.unshift(t) }) }), id: t.id} },
    topicSave: ({id, ...f}) => { saveNotes(n => { const t = topic(n, id); for (const k of ['title', 'note', 'subject']) if (typeof f[k] === 'string') t[k] = k === 'title' ? line(f[k]) || t.title : f[k]; if (Array.isArray(f.ratings) && f.ratings.length === 6 && f.ratings.every(v => v === null || Number.isInteger(v) && v >= 0 && v <= 5)) t.ratings = f.ratings; if (f.source === false) delete t.source }) },
    topicDelete: ({id}) => undoable([D], () => { saveNotes(n => { n.topics.splice(n.topics.indexOf(topic(n, id)), 1) }) }),
    item: ({id, as}) => undoable([D], () => {
      const it = reports().flatMap(r => r.items).find(i => i.id === id) || no('That item is gone.'); let made
      saveNotes(n => { const was = n.report[id]; if (['used', 'saved'].includes(was)) return; n.report[id] = ['used', 'saved', 'skip', 'read', 'joined'].includes(as) ? as : no('Unknown choice.')
        if (as === 'used' || as === 'saved') { made = 'r' + id; n.topics.unshift({id: made, title: it.title, subject: it.subject, note: '', gist: [it.now, it.what, it.steps, it.saying, ['read', 'tool', 'talk'].includes(it.group) && it.you, it.more].filter(Boolean).join('\n'), link: it.links[0] || '', from: it.who, ...(as === 'saved' && {source: true}), ratings: [null, null, null, null, null, null], at: Date.now()}) } })
      return {id: made}
    }),
    story: ({text}) => { const t = line(text) || no('Write something first.'); return undoable(['stories.md'], () => { append('stories.md', `- ${t}`) }) },
    sample({text}) {
      const t = String(text || '').trim() || no('Paste a post first.'), v = read('voice.md') || '# My voice\n'; if (/^\d+\. *\S/m.test(t.split('\n').slice(1).join('\n'))) no('Paste one post at a time.')
      return undoable(['voice.md'], () => {
        const lines = v.split('\n'), empty = lines.findIndex(l => /^\d+\.\s*$/.test(l))
        if (empty >= 0) lines[empty] = lines[empty].trim() + ' ' + t
        else { const nums = lines.map((l, i) => [+(/^(\d+)\. /.exec(l)?.[1] || 0), i]).filter(x => x[0]), n = Math.max(0, ...nums.map(x => x[0])) + 1, from = nums.at(-1)?.[1] ?? -1, stop = lines.findIndex((l, i) => i > from && /^(#|A sentence I rejected|Personal details)/.test(l) && from >= 0), put = stop < 0 ? lines.length : stop; lines.splice(put, 0, `${n}. ${t}`, '') }
        put('voice.md', lines.join('\n'))
      })
    },

    numbers({url, postedAt, views, replies, follows, draft: id}) {
      // Numbers brought in from somewhere else may have a short name where the link would be.
      const known = posts(notes(), []).find(p => F.link(p.url) === F.link(line(url))), link = known?.url || web(url || no('Paste the link to the post.')), platform = known?.platform || platformOf(link) || no('Use a link to a post on X, LinkedIn, Threads or Instagram.')
      const when = F.postedAt({post_url: link}) || known?.at || id && notes().drafts[id]?.postedAt || Date.parse(postedAt || ''), v = [whole(views, 'Views') || no('Views needs a number.'), whole(replies, 'Replies'), whole(follows, 'Follows')]
      if (!when) no('Say when you posted it.'); if (when > Date.now()) no('That date is in the future.')
      const files = ['results.csv', 'examples.jsonl']
      return undoable(files, () => {
        if (!read('results.csv').trim()) append('results.csv', 'platform,account,post_url,objective,published_at,observed_at,hours_since_post,views,impressions,replies,follows,clicks,notes')
        const e = id && F.examples().find(e => e.draft === id); if (e?.final && !e.url) append('examples.jsonl', JSON.stringify({draft: id, url: link}))
        const who = /^https?:\/\/[^/]+\/@?([^/]+)\/(?:status|post)\//.exec(link)?.[1] || known?.account || ''
        // Columns are matched by name, so a file with its own order still works.
        const row = {platform, account: who, post_url: link, published_at: new Date(when).toISOString(), observed_at: new Date().toISOString(), hours_since_post: ((Date.now() - when) / HOUR).toFixed(2), views: v[0], replies: v[1], follows: v[2]}
        append('results.csv', read('results.csv').split('\n')[0].replace(/^\ufeff/, '').split(',').map(h => cell(row[h.trim()])).join(','))
        return {id: key(F.link(link))}
      })
    },
    followers(counts) {
      const typed = (o, l) => Object.entries(o || {}).map(([p, v]) => [platformOk(p), whole(v, l)]), rows = typed(counts.counts, 'Followers').filter(r => r[1]), views = typed(counts.views, 'Views').filter(r => r[1] !== '' && r[1] != null); if (!rows.length && !views.length) no('Type at least one count.')
      const put = (f, head, list) => { if (!list.length) return; if (!read(f).trim()) append(f, head); for (const [p, v] of list) append(f, `${day()},${p},${v}`) }
      return undoable(['followers.csv', 'views.csv'], () => { put('followers.csv', 'date,platform,followers', rows); put('views.csv', 'date,platform,views', views) })
    },

    settings({reader, platforms, goal, order, name, title}) {
      if (platforms && (!Array.isArray(platforms) || !platforms.length || platforms.some(p => !F.NAMES[p]))) no('Keep at least one platform.')
      if (goal?.start && (!/^\d{4}-\d{2}-\d{2}$/.test(goal.start) || isNaN(Date.parse(goal.start)))) no('Use a real date.')
      if (goal?.followers !== undefined && !(Number.isInteger(goal.followers) && goal.followers > 0)) no('The goal needs a whole number.')
      if (goal?.weeks !== undefined && !(Number.isInteger(goal.weeks) && goal.weeks > 0 && goal.weeks <= 104)) no('Use 1 to 104 weeks.')
      if (goal?.platform) platformOk(goal.platform)
      const known = {...F.AI, ...settings().ai?.custom}; if (order && (!Array.isArray(order) || !order.length || order.some(o => !known[o]))) no('Keep at least one AI.')
      saveSettings(c => { if (typeof reader === 'string') c.reader = line(reader); if (typeof name === 'string') c.name = line(name).slice(0, 60); if (typeof title === 'string') c.title = line(title).slice(0, 40) || undefined; if (platforms) c.platforms = Object.keys(F.NAMES).filter(p => platforms.includes(p)); if (goal) { c.goal = {...F.GOAL, ...c.goal}; for (const k of ['start', 'followers', 'weeks', 'platform']) if (goal[k] !== undefined) c.goal[k] = goal[k] } if (order) c.ai = {...c.ai, order: [...new Set(order)]} })
    },
    subject({from, to, color}) {
      const list = (settings().subjects || []).filter(s => s.trim()), name = line(to)
      if (color !== undefined) return void saveNotes(n => { const was = n.colors[from] ?? -1, other = Object.keys(n.colors).find(k => n.colors[k] === color); if (other && other !== from) n.colors[other] = was; n.colors[from] = color })
      if (name && name !== from && list.some(s => s.toLowerCase() === name.toLowerCase() && s !== from)) no('You already have that subject.')
      if (!from && !name) no('Name the subject.')
      return undoable(['factory.json', D], () => {
        saveSettings(c => { c.subjects = !from ? [...list, name] : name ? list.map(s => s === from ? name : s) : list.filter(s => s !== from) })
        if (from) saveNotes(n => { if (name) { if (n.colors[from] !== undefined) n.colors[name] = n.colors[from]; for (const t of n.topics) if (t.subject === from) t.subject = name } if (name !== from) delete n.colors[from] })
      })
    },

    media({id, media}) {
      const have = notes().drafts[id]?.media || [], keep = (Array.isArray(media) ? media : no('Unknown files.')).map(m => ({...(have.find(h => h.file === m.file) || no('That file is gone.')), alt: line(m.alt)}))
      saveNotes(n => { n.drafts[id].media = keep }); for (const h of have) if (!keep.some(k => k.file === h.file)) fs.rmSync(at('media', id, h.file), {force: true})
    },
    undo: ({id}) => undo(id)
  }
  /* The person's own schedule. It runs here, so it works the same on every computer, while the dashboard is open. */
  const done = new Set(); let was
  function tick(now = new Date()) {
    let c; try { c = settings() } catch { return } const s = c.schedule; if (!s || !F.ROUTINE) return
    const date = day(now), mins = now.getHours() * 60 + now.getMinutes(), at = t => { const m = /^(\d\d):(\d\d)$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null }, say = JSON.stringify([s.report, s.updates])
    // A time that has already passed when it's chosen starts tomorrow.
    if (was !== undefined && was !== say) for (const [k, t] of [['report', s.report], ...(s.updates || []).map(t => ['update', t])]) if (at(t) < mins) done.add(date + k + t)
    was = say
    const log = heads(read(path.join('daily', date + '.md')), '##').map(([h]) => /^(\d\d:\d\d) (Report|Update)$/.exec(h)).filter(Boolean)
    const go = (kind, id) => { if (done.has(id)) return; done.add(id); const i = jobs.findIndex(j => j.key === kind && j.state === 'failed'); if (i >= 0) jobs.splice(i, 1); try { actions[kind](); jobs.at(-1).auto = true } catch {} }
    // The report catches up if the computer was off. The shorter looks don't, because the next one covers it.
    const r = at(s.report); if (r != null && mins >= r && mins < r + 720 && !log.some(l => l[2] === 'Report')) go('report', date + 'report' + s.report)
    for (const t of s.updates || []) { const u = at(t); if (u != null && mins >= u && mins < u + 10 && !log.some(l => l[2] === 'Update' && at(l[1]) >= u)) go('update', date + 'update' + t) }
    if (s.watch && now.getMinutes() >= 30 && now.getMinutes() < 40) go('watch', date + 'watch' + now.getHours())
    if (done.size > 200) for (const id of done) if (!id.startsWith(date)) done.delete(id)
  }
  async function upload(req, q) {
    const id = q.get('draft'), name = path.basename(q.get('name') || 'file').slice(0, 120), ext = name.split('.').pop().toLowerCase(), swap = q.get('swap')
    if (!TYPES[ext]) no(`${name}: use a JPG, PNG, GIF, WebP, MP4, MOV or WebM file.`)
    const file = crypto.randomUUID().slice(0, 8) + '.' + ext, full = at('media', id, file), max = (TYPES[ext].startsWith('video') ? 5120 : 15) * 1048576
    fs.mkdirSync(path.dirname(full), {recursive: true, mode: 0o700})
    await new Promise((ok, bad) => {
      const w = fs.createWriteStream(full, {mode: 0o600, flags: 'wx'}); let n = 0
      const fail = e => { req.unpipe(w); w.destroy(); fs.rmSync(full, {force: true}); bad(e) }
      req.on('data', d => { if ((n += d.length) > max) fail(new Refused(`${name} is too big.`)) }); req.on('aborted', () => fail(new Refused('The upload stopped.'))); w.on('error', fail); w.on('finish', ok); req.pipe(w)
    })
    const old = saveNotes(n => { const m = (n.drafts[id] ??= {}).media ??= [], i = m.findIndex(x => x.file === swap), x = {file, name, alt: '', video: TYPES[ext].startsWith('video')}; if (i < 0) { m.push(x); return } return m.splice(i, 1, x)[0].file })
    if (old) fs.rmSync(at('media', id, old), {force: true})
    return {file}
  }
  return {F, root, enter, title, draft, saveSettings, state, actions, upload, at, tick, stop: () => { stopping = true; shared.wake = shared.wake.filter(f => f !== next); stopJob() }}
}

/* ---------- the network ---------- */
const wsl = () => process.platform === 'linux' && /microsoft/i.test(os.release())
const run = (cmd, args) => new Promise(ok => execFile(cmd, args, {timeout: 8000, windowsHide: true}, (e, out) => ok(e ? '' : out)))
// Asks the system which address it uses to reach the network. Nothing is sent.
const outward = () => new Promise(ok => { const s = require('node:dgram').createSocket('udp4'), done = v => { try { s.close() } catch {} ok(v) }; s.on('error', () => done('')); s.connect(9, '192.0.2.1', () => done(s.address().address)) })
async function network() {
  const inside = await outward()
  if (!wsl() || /mirrored|bridged/.test(await run('wslinfo', ['--networking-mode']))) return {ip: inside}
  // Inside WSL that address only works on this computer. Other devices need the Windows one.
  const routes = [...(await run('/mnt/c/Windows/System32/ROUTE.EXE', ['print', '-4', '0.0.0.0'])).matchAll(/^\s*0\.0\.0\.0\s+0\.0\.0\.0\s+\S+\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+)/gm)].sort((a, b) => a[2] - b[2])
  return {ip: routes[0]?.[1] || '', inside}
}
const reach = (ip, port, id) => new Promise(ok => { const r = http.get({host: ip, port, path: '/hello', timeout: 1500, agent: false}, s => { let t = ''; s.on('data', d => { t += d }); s.on('end', () => ok(t === id)) }); r.on('timeout', () => r.destroy()); r.on('error', () => ok(false)) })

/* ---------- the server ---------- */
async function start(root, {port = 4747, exact = false} = {}) {
  const home = path.resolve(root), shared = {wake: []}, tagOf = dir => crypto.createHash('sha1').update(dir).digest('hex').slice(0, 8)
  // One dashboard can hold several workspaces, one for each account. The folder it was opened from lists the others.
  const first = workspace(home, shared), spaces = new Map([[tagOf(home), {dir: home, W: first}]])
  const join = dir => { let W; try { W = workspace(dir, shared) } catch {} const id = tagOf(dir); spaces.set(id, {dir, W}); return id }
  let listed = []; try { listed = [JSON.parse(fs.readFileSync(path.join(home, 'factory.json'), 'utf8')).workspaces || []].flat() } catch {}
  for (const d of listed) if (typeof d === 'string' && !spaces.has(tagOf(path.resolve(home, d)))) join(path.resolve(home, d))
  const full = W => ({...W.state(), workspaces: [...spaces].map(([id, {dir, W: w}]) => ({id, dir, name: w ? w.title() : path.basename(dir), main: dir === home, here: w === W, gone: !w || !fs.existsSync(path.join(dir, 'factory.json'))}))})
  const add = ({name}) => {
    const v = clean(name) || no('Type a name first.'); let dir
    if (/[\\/]|^~/.test(v)) { try { dir = require('../skill/factory.cjs').folder(v) } catch { no('There is no folder there. Type its full path.') } if (!fs.existsSync(path.join(dir, 'factory.json'))) no('That folder isn’t a Content Factory workspace. To make a new one, type a name.') }
    else {
      const slug = v.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || no('Use a name with letters or numbers.'); dir = path.join(path.dirname(home), slug)
      if (fs.existsSync(dir)) no(`${dir} already exists. Pick another name, or type that full path if it’s a workspace.`)
      // It's the same computer, so the same AIs work. Everything else starts empty.
      const {ai} = JSON.parse(fs.readFileSync(path.join(home, 'factory.json'), 'utf8')); require('../bin/create.cjs').create(dir, {title: v.slice(0, 40), ai})
    }
    if ([...spaces.values()].some(s => s.dir === dir || fs.existsSync(s.dir) && fs.realpathSync(s.dir) === fs.realpathSync(dir))) no('That workspace is already here.')
    const id = join(dir); if (!spaces.get(id).W) { spaces.delete(id); no('That workspace couldn’t be opened.') }
    first.saveSettings(c => { c.workspaces = [...[c.workspaces || []].flat(), dir] }); return {id}
  }
  // Only takes it out of the dashboard. The folder stays as it is.
  const drop = ({id}) => { const s = spaces.get(id) || no('That workspace is gone.'); if (s.dir === home) no('The dashboard was opened from this one, so it stays.'); first.saveSettings(c => { c.workspaces = [c.workspaces || []].flat().filter(d => path.resolve(home, d) !== s.dir) }); spaces.delete(id); s.W?.stop() }
  const LOCAL = {addWorkspace: ['Add a workspace on the computer itself.', add], dropWorkspace: ['Remove a workspace on the computer itself.', drop], notesFolder: ['Choose the notes folder on the computer itself.']}
  const me = crypto.randomUUID(), newCode = () => String(crypto.randomInt(1e6)).padStart(6, '0'), YEAR = 31536000
  // A device types the code once and stays signed in for a year, through restarts. Only fingerprints are kept, so the file can't be used to get in.
  const file = path.join(home, 'devices.json'), print = id => crypto.createHash('sha256').update(id).digest('hex')
  let code = newCode(), devices = {}; try { devices = JSON.parse(fs.readFileSync(file, 'utf8')) || {} } catch {}
  const known = id => Date.now() - devices[print(id)] < YEAR * 1000
  const keep = d => { devices = Object.fromEntries(Object.entries(d).filter(([, at]) => Date.now() - at < YEAR * 1000)); fs.writeFileSync(file + '.new', JSON.stringify(devices, null, 1), {mode: 0o600}); fs.renameSync(file + '.new', file) }
  let misses = []
  const HEAD = {'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'cross-origin-resource-policy': 'same-origin', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}
  const loop = a => /^(::1|(::ffff:)?127\.)/.test(a || '')
  const hostOf = req => { try { return new URL('http://' + req.headers.host).hostname } catch { return '' } }
  // This computer needs no code. Anything that arrives another way does, including through a tunnel or proxy.
  const here = req => loop(req.socket.remoteAddress) && ['localhost', '127.0.0.1', '[::1]'].includes(hostOf(req)) && !req.headers['x-forwarded-for'] && !req.headers.forwarded
  const cookie = `cf${port}`, allowed = req => here(req) || [...(req.headers.cookie || '').matchAll(/(?:^|; )cf\d+=([\w-]+)/g)].some(m => known(m[1]))
  const send = (res, status, body, head = {}) => { res.writeHead(status, {...HEAD, 'cache-control': 'no-store', 'content-type': 'application/json; charset=utf-8', ...head}); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)) }
  const body = req => new Promise((ok, bad) => { let t = ''; req.setEncoding('utf8'); req.on('data', d => { t += d; if (t.length > 1e6) { bad(new Refused('That is too long.')); req.destroy() } }); req.on('end', () => { try { ok(t ? JSON.parse(t) : {}) } catch { bad(new Refused('That request can’t be read.')) } }) })
  // Changes happen one at a time, so two devices can't overwrite each other.
  let line = Promise.resolve(); const turn = (W, f) => { const r = line.then(() => { W.enter(); return f() }); line = r.catch(() => {}); return r }

  async function handle(req, res) {
    const u = new URL(req.url, 'http://x'), host = hostOf(req), [, id, rest] = /^\/w\/([\da-f]{8})(\/.*)$/.exec(u.pathname) || [], p = rest || u.pathname, W = id ? spaces.get(id)?.W : first
    // Only plain addresses, this computer's own name and Tailscale names, which only Tailscale can point anywhere. A borrowed domain name pointed here is refused.
    if (!/^(localhost|\d+\.\d+\.\d+\.\d+|\[[\da-f:]+\]|[\w-]+\.[\w-]+\.ts\.net)$/.test(host) && ![os.hostname().toLowerCase(), os.hostname().toLowerCase() + '.local'].includes(host)) return send(res, 421, {error: 'Open the address shown in the terminal.'})
    if (req.method === 'GET') {
      if (p === '/hello') return send(res, 200, me, {'content-type': 'text/plain'})
      if (p === '/size.js') return send(res, 200, `const NET=${JSON.stringify(Object.fromEntries(Object.entries((W || first).F.NAMES).map(([k, v]) => [k, [v, (W || first).F.LIMITS[k]]])))};const len=${(W || first).F.size};`, {'content-type': 'text/javascript; charset=utf-8'})
      if (FILES[p]) { const [f, type] = FILES[p]; return send(res, 200, fs.readFileSync(path.join(__dirname, f)), {'content-type': type, ...(p === '/font.woff2' && {'cache-control': 'max-age=31536000'})}) }
      if (!allowed(req)) return send(res, 401, {error: 'Type the code shown in the terminal.'})
      if (!W) return send(res, 404, {error: 'This workspace isn’t in the dashboard. Open the main address to see the others.'})
      if (p === '/state') { const t = await turn(W, () => JSON.stringify(full(W))), tag = `"${crypto.createHash('sha1').update(t).digest('hex')}"`; // an open page reloads itself when the dashboard's own files change
        const app = {'x-app': ['app.js', 'slides.js', 'app.css', 'index.html'].map(f => Math.round(fs.statSync(path.join(__dirname, f)).mtimeMs)).join('-')}
        return req.headers['if-none-match'] === tag ? send(res, 304, '', app) : send(res, 200, t, {etag: tag, ...app}) }
      const m = /^\/media\/([\w-]+)\/([\w-]+\.(\w+))$/.exec(p), f = m && W.at('media', m[1], m[2])
      if (f && TYPES[m[3]] && fs.existsSync(f)) {
        const all = fs.statSync(f).size, r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ''), a = r ? +r[1] : 0, b = r?.[2] ? Math.min(+r[2], all - 1) : all - 1
        if (a > b) return send(res, 416, '', {'content-range': `bytes */${all}`})
        res.writeHead(r ? 206 : 200, {...HEAD, 'content-type': TYPES[m[3]], 'accept-ranges': 'bytes', 'content-length': b - a + 1, 'cache-control': 'private, max-age=31536000', ...(r && {'content-range': `bytes ${a}-${b}/${all}`})})
        return fs.createReadStream(f, {start: a, end: b}).on('error', () => res.destroy()).pipe(res)
      }
      return send(res, 404, {error: 'Nothing here.'})
    }
    // Another website can't send this header, so it can't change anything here.
    if (req.method !== 'POST' || req.headers['x-content-factory'] !== '1' || req.headers.origin && ![`http://${req.headers.host}`, `https://${req.headers.host}`].includes(req.headers.origin)) return send(res, 403, {error: 'That request was refused.'})
    if (p === '/code') {
      misses = misses.filter(t => Date.now() - t < 6e4); if (misses.length >= 5) return send(res, 429, {error: 'Too many tries. Wait a minute.'})
      const given = String((await body(req)).code || '').replace(/\D/g, '')
      if (given !== code) { misses.push(Date.now()); return send(res, 401, {error: 'That’s not the code. Check the terminal.'}) }
      const id = crypto.randomBytes(24).toString('base64url'); keep({...devices, [print(id)]: Date.now()}); return send(res, 200, {}, {'set-cookie': `${cookie}=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${YEAR}`})
    }
    if (!allowed(req)) return send(res, 401, {error: 'Type the code shown in the terminal.'})
    if (!W) return send(res, 404, {error: 'This workspace isn’t in the dashboard. Open the main address to see the others.'})
    if (p === '/upload') { await turn(W, () => W.draft(u.searchParams.get('draft'))); return send(res, 200, {...await W.upload(req, u.searchParams), state: await turn(W, () => full(W))}) }
    const a = p.slice(1), only = Object.hasOwn(LOCAL, a) && LOCAL[a], f = only?.[1] || Object.hasOwn(W.actions, a) && W.actions[a]; if (!f) return send(res, 404, {error: 'Nothing here.'})
    // Which folders get read or made is decided on this computer, not from a phone.
    if (only && !here(req)) return send(res, 403, {error: only[0]})
    const b = await body(req); send(res, 200, await turn(W, async () => { const r = await f(b) || {}; W.enter(); return {...r, state: full(W)} }))
  }
  const server = http.createServer((req, res) => handle(req, res).catch(e => { if (res.headersSent) return res.destroy(); send(res, e instanceof Refused ? 400 : 500, {error: e instanceof Refused ? e.message : `Something went wrong: ${e.message}`}) }))
  server.requestTimeout = 0
  for (let i = 0; ; i++) try { await new Promise((ok, bad) => { server.once('error', bad); server.listen(port, '0.0.0.0', () => { server.off('error', bad); ok() }) }); break } catch (e) { if (e.code !== 'EADDRINUSE' || exact || i > 9) throw e.code === 'EADDRINUSE' ? Error(`Port ${port} is already in use.`) : e; port++ }
  port = server.address().port
  const net = {port, get code() { return code }, get devices() { return Object.keys(devices).length }, local: `http://localhost:${port}`, ip: '', state: 'checking', fix: ''}
  // Looks again each time it's called, because Wi-Fi changes and a fix may have just been made.
  net.check = async () => {
    const {ip, inside} = await network(); net.ip = ip
    if (!ip) net.state = 'offline'
    else if (!inside) net.state = 'open'
    else { net.state = await reach(ip, port, me) ? 'open' : 'closed'; net.fix = `netsh interface portproxy add v4tov4 listenaddress=${ip} listenport=${port} connectaddress=${inside} connectport=${port}; if (-not (Get-NetFirewallRule -DisplayName "Content Factory ${port}" -ErrorAction SilentlyContinue)) { New-NetFirewallRule -DisplayName "Content Factory ${port}" -Direction Inbound -Protocol TCP -LocalPort ${port} -RemoteAddress LocalSubnet -Action Allow }` }
    return net
  }
  // The code changes too, so a device that was signed out can't use the old one.
  net.signOut = () => { keep({}); code = newCode() }
  const ticks = () => { for (const {W} of spaces.values()) if (W) turn(W, () => W.tick()).catch(() => {}) }, clock = setInterval(ticks, 20000); clock.unref(); ticks()
  net.stop = () => new Promise(ok => { clearInterval(clock); for (const {W} of spaces.values()) W?.stop(); server.close(ok); server.closeAllConnections?.() })
  return net
}
module.exports = {start, workspace}
