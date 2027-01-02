'use strict'
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), readline = require('node:readline'), {spawn} = require('node:child_process'), {folder} = require('../skill/factory.cjs')
const {stdin, stdout, env} = process

/* ---------- drawing ---------- */
const plain = !!env.NO_COLOR || env.TERM === 'dumb', deep = /truecolor|24bit/i.test(env.COLORTERM || '') || env.WT_SESSION
// These terminals are known to draw the slanted characters. Any other gets half blocks.
const slant = !!(env.WT_SESSION || env.KITTY_WINDOW_ID || /^(WezTerm|ghostty|iTerm\.app)$/i.test(env.TERM_PROGRAM || ''))
const MARK = slant ? ['🬎🬎🬎🬎🬎🬎🭚', '🬎🬎🬎🬎🭚  ', '🬎🬎🭚    '] : ['▀▀▀▀▀▀▀', '▀▀▀▀▀  ', '▀▀▀    ']
const HEX = {f1: 'ffc21a', f2: 'ff8fbc', f3: '6fb5ff', f4: '83d48f', f5: 'ff9c61', f6: 'bba6ff', f7: 'c9ccc3', on: '83d48f'}
const rgb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)), tone = (n, h) => { const c = rgb(h); return deep ? `${n};2;${c.join(';')}` : `${n};5;${16 + c.map(v => Math.round(v / 51)).reduce((a, v) => a * 6 + v, 0)}` }
const style = c => { const out = []; for (const k of c.split(' ')) { if (k === 'b') out.push('1'); if (k === 's') out.push('2'); if (k === 'sel') out.push('7'); if (HEX[k] && !plain) out.push(tone(48, HEX[k]), '38;5;16'); if (k === 'ok' && !plain) out.push('32') } return out }
const paint = ([t, c = '']) => { const s = style(c); return s.length ? `\x1b[${s.join(';')}m${t}\x1b[0m` : t }
/* wide scripts take two cells */
const wd = s => [...s].reduce((a, c) => a + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60\u{1f300}-\u{1faff}]/u.test(c) ? 2 : 1), 0), len = l => l.reduce((a, x) => a + wd(x[0]), 0)
const fit = (s, w) => { if (wd(s) <= w) return s; const c = [...s]; while (c.length && wd(c.join('')) > w - 1) c.shift(); return '…' + c.join('') }, cut = (s, w) => { if (wd(s) <= w) return s; const c = [...s]; while (c.length && wd(c.join('')) > w - 1) c.pop(); return c.join('') + '…' }
const wrap = (s, w) => { const o = []; let l = ''; for (let x of s.split(' ')) { while (wd(x) > w) { const c = [...x]; let k = ''; while (c.length && wd(k + c[0]) <= w) k += c.shift(); if (l) { o.push(l); l = '' } o.push(k); x = c.join('') } if (l && wd(l + ' ' + x) > w) { o.push(l); l = x } else l = l ? l + ' ' + x : x } o.push(l); return o }
const pad = (l, w, c = '') => [...l, [' '.repeat(Math.max(0, w - len(l))), c]]
const width = () => { const c = stdout.columns || 80; return c >= 122 ? 120 : c >= 82 ? 80 : Math.max(30, Math.min(c - 1, 60)) }

/* One frame for every screen: logo, steps on the left, the question, and what the keys do. */
function frame({body, rail, right, corner = '', keys}) {
  const W = width(), wide = W >= 80, H = Math.min(wide ? W === 120 ? 26 : 24 : 25, (stdout.rows || 24) - 1), bh = Math.max(4, H - 6), rule = [['─'.repeat(W), 's']], rows = [[[MARK[0]]], [...pad([[MARK[1] + '  '], ['Content Factory', 'b']], W - wd(corner)), [corner, 's']], [[MARK[2]]], rule]
  for (let i = 0; i < bh; i++) { const x = body[i - 1] || []; rows.push(wide && rail ? [...pad(rail[i] || [], 18), ['│', 's'], ['   '], ...pad(x, 54), ...(W === 120 && right ? [['      '], ...(right[i - 1] || [])] : [])] : x) }
  rows.push(rule, [[cut(keys, W), 's']])
  stdout.write('\x1b[H' + rows.map(r => ' ' + r.map(paint).join('') + '\x1b[K').join('\r\n') + '\x1b[J')
}
let onKey = () => {}, onDraw = () => {}, live = false
const restore = () => { if (live) { live = false; stdin.setRawMode(false); stdout.write('\x1b[?2004l\x1b[?25h\x1b[?1049l') } }
function screen(draw, key) {
  onDraw = draw; onKey = key
  if (!live) { live = true; readline.emitKeypressEvents(stdin); stdin.setRawMode(true); stdin.resume(); stdout.write('\x1b[?1049h\x1b[?25l\x1b[?2004h'); stdin.on('keypress', (s, k) => onKey(s, k || {})); stdout.on('resize', () => onDraw()); process.on('exit', restore) }
  draw()
}
const leave = (...say) => { restore(); stdin.pause(); say.forEach(s => console.log(s)) }
const block = w => { const L = [], p = (...s) => L.push(s), gap = () => L.push([]), para = (t, c = 's') => wrap(t, w).forEach(x => p([x, c])); return {L, p, gap, para, h: (a, b) => { para(a, 'b'); if (b) para(b); gap() }, opt: (on, t) => p(...pad([[on ? '› ' : '  '], [t]], w, '').map(([x]) => [x, on ? (plain ? 'sel' : 'on b') : ''])) } }
const room = () => width() >= 80 ? 54 : width()

/* ---------- the running dashboard ---------- */
const inWsl = () => process.platform === 'linux' && /microsoft/i.test(os.release())
const start = (cmd, args) => new Promise(ok => { const p = spawn(cmd, args, {stdio: 'ignore', windowsHide: true}); p.on('error', () => ok(false)); p.on('close', () => ok(true)) })
const browse = url => env.BROWSER === 'none' ? undefined : inWsl() ? start('/mnt/c/Windows/explorer.exe', [url]) : process.platform === 'darwin' ? start('open', [url]) : process.platform === 'win32' ? start('cmd', ['/c', 'start', '""', url]) : start('xdg-open', [url])
// Windows shows its own permission window. Nothing changes unless the person says yes there.
const letIn = fix => start('/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe', ['-NoProfile', '-Command', `Start-Process powershell -Verb RunAs -WindowStyle Hidden -Wait -ArgumentList '-NoProfile','-EncodedCommand','${Buffer.from(fix, 'utf16le').toString('base64')}'`])
async function open(root, port) {
  const net = await require('../app/server.cjs').start(root, port ? {port, exact: true} : {}), code = () => net.code.slice(0, 3) + ' ' + net.code.slice(3), other = () => `http://${net.ip}:${net.port}`
  if (!stdin.isTTY || !stdout.isTTY) {
    await net.check(); console.log(`Your dashboard is running\nThis computer  ${net.local}\nYour network   ${net.state === 'offline' ? 'Not connected' : other()}\nCode           ${code()}`)
    if (net.state === 'closed') console.log(`\nOther devices can't reach it yet, because Windows isn't passing them through to WSL. Run this once in PowerShell as an administrator:\n${net.fix}`)
    const stop = () => net.stop().then(() => process.exit()); process.on('SIGINT', stop); process.on('SIGTERM', stop); return
  }
  let at = 0, busy = '', timer, stopped = false
  const opts = () => [...(net.state === 'closed' ? ['Let other devices in'] : []), 'Open it in your browser', ...(net.devices ? ['Sign out other devices'] : []), 'Stop the dashboard']
  const draw = () => {
    if (stopped) return; const w = room(), {L, p, gap, para, h, opt} = block(w), o = opts(); at = Math.min(at, o.length - 1)
    h('Your dashboard is running', 'Keep this window open.'); p(['This computer  ', 's'], [net.local, 'b'])
    p(['Your network   ', 's'], [{checking: 'Checking', offline: 'Not connected'}[net.state] || other(), net.state === 'open' ? 'b' : ''])
    if (net.state === 'open') { p(['Code           ', 's'], [code(), 'b']); gap(); para('Open the network address on your phone, then type the code. Each device only needs it once.') }
    if (net.state === 'closed') { gap(); para('Other devices can’t reach it yet. Windows has to let them through to WSL, and it will ask for your permission.') }
    gap(); if (busy) { para(busy, 'b'); gap() } o.forEach((x, i) => opt(i === at, x)); frame({body: L, keys: '↑↓ move  Enter choose  Ctrl C stop'})
  }
  const check = async () => { clearTimeout(timer); const was = net.state; await net.check().catch(() => {}); if (stopped) return; if (was === 'closed' && net.state === 'open') { busy = ''; at = 0 } draw(); timer = setTimeout(check, net.state === 'closed' ? 6000 : 30000) }
  const stop = async () => { if (stopped) return; stopped = true; clearTimeout(timer); await net.stop(); leave('Stopped. Your files are in ' + root); process.exit() }
  process.on('SIGTERM', stop)
  screen(draw, async (s, k) => {
    const o = opts(); if (k.ctrl && k.name === 'c') return stop(); if (k.name === 'up' || k.name === 'down') { at = (at + (k.name === 'up' ? -1 : 1) + o.length) % o.length; return draw() }
    if (k.name !== 'return' || busy === 'Waiting for Windows.') return; const x = o[at]
    if (x === 'Stop the dashboard') return stop(); if (x === 'Open it in your browser') return void browse(net.local)
    if (x === 'Sign out other devices') { net.signOut(); at = 0; busy = 'Signed out. Other devices need the new code.'; return draw() }
    busy = 'Waiting for Windows.'; draw(); await letIn(net.fix); busy = ''; await check(); if (net.state === 'closed') { busy = 'It’s still blocked. If you said no, choose it again.'; draw() }
  })
  browse(net.local); check()
}

/* ---------- the first setup ---------- */
const STEPS = [['dir', 'Folder'], ['sub', 'Subjects'], ['net', 'Platforms'], ['reader', 'Reader'], ['topic', 'First topic'], ['voice', 'Voice'], ['notes', 'Your notes'], ['time', 'Every day'], ['plan', 'Plan']], PLAN = 8
const NET = [['x', 'X', '280 characters'], ['linkedin', 'LinkedIn', '3,000 characters'], ['threads', 'Threads', '500 characters'], ['instagram', 'Instagram', '2,200 characters']]
const home = f => path.resolve(f.replace(/^~(?=$|[/\\])/, os.homedir()).replace(/^(['"])(.*)\1$/, '$2'))
// Numbers or --- separate posts. Without either, the file is one post.
function posts(file) {
  const t = fs.readFileSync(home(file), 'utf8').replace(/\r\n?/g, '\n').trim(), parts = /^---+$/m.test(t) ? t.split(/^---+$/m) : /^\d+\. /m.test(t) ? t.split(/^\d+\. /m).slice(1) : [t]
  return parts.map(s => s.trim()).filter(Boolean)
}
function setup(create) {
  const A = {s: 0, at: 0, seen: 0, msg: '', dir: 'my-content', sub: [''], net: [1, 1, 1, 0], reader: '', topic: '', voice: '', notes: '', time: '08:00', made: ''}, id = () => A.made ? 'done' : STEPS[A.s][0], text = () => ['dir', 'reader', 'topic', 'voice', 'notes', 'time'].includes(id())
  const ink = i => 'f' + Math.min(i + 1, 7), tidy = () => { const at = A.sub.slice(0, A.at).filter(s => s.trim()).length; A.sub = [...A.sub.filter(s => s.trim()), '']; A.at = at }
  const check = () => { A.dir = A.dir.trim(); if (!A.dir) return 'Type a folder name.'; if (fs.existsSync(home(A.dir))) return `${A.dir} already exists. Nothing in it was touched. Pick another name.` }
  const badVoice = () => { if (!A.voice.trim()) return; try { if (!posts(A.voice).length) return 'That file is empty.' } catch { return 'That file isn’t there. Check the name, or leave it empty.' } }
  const notesAt = () => { const v = A.notes.trim(); return folder(/^([~'"/]|[a-z]:[\\/])/i.test(v) ? v : path.resolve(v)) }
  const badNotes = () => { if (A.notes.trim()) try { notesAt() } catch (e) { return e.message } }
  const badTime = () => { if (A.time.trim() && !/^([01]\d|2[0-3]):[0-5]\d$/.test(A.time.trim())) return 'Use a time like 08:00, or leave it empty.' }
  function body(w) {
    const {L, p, gap, para, h, opt} = block(w), inp = (v, hint) => p(['› ', 'b'], [fit(v, w - 4)], ['▌'], [v ? '' : ' ' + cut(hint, w - 5), 's'])
    switch (id()) {
      case 'dir': h('Where should your work live?', 'Topics, drafts and results are plain files in this folder.'); inp(A.dir, 'A folder name'); gap(); para('It stays on this computer.'); break
      case 'sub': { h('What do you post about?', 'Add as many as you like. The first six get their own color.'); const n = A.sub.length, from = Math.max(0, Math.min(A.at - 5, n - 7)); if (n > 7) p([from ? `  ${from} more above` : '', 's']); A.sub.slice(from, from + 7).forEach((s, j) => { const i = from + j, on = A.at === i, t = (on || s ? ' ' : ' + ') + fit(s, 26) + (on ? '▌' : '') + (s ? '' : on ? (i ? ' Another, or Enter' : ' Pricing, for example') : 'Add another'); p([on ? '› ' : '  ', 'b'], ...pad([[t, s || on ? ink(i) : 's']], 33, s || on ? ink(i) : '')); if (n < 5) gap() }); if (n > 7) p([n - from - 7 ? `  ${n - from - 7} more below` : '', 's']); break }
      case 'net': h('Where do you post?', 'You get a draft for each. You always post by hand.'); NET.forEach((n, i) => { const on = A.at === i, c = on ? 'sel' : ''; p([on ? '› ' : '  ', c], [A.net[i] ? (plain ? '[x]' : ' ✓ ') : '[ ]', A.net[i] && !plain ? 'on' : c], ...pad([[' ' + n[1].padEnd(10), c], [n[2], c || 's']], w - 5, c)) }); break
      case 'reader': h('Who are you writing for?', 'Every draft is checked against this one line.'); inp(A.reader, 'People about to go freelance'); break
      case 'topic': h('What did someone ask you lately?', 'It becomes your first topic.'); inp(A.topic, 'How do I ask for more money?'); break
      case 'voice': h('Got five posts you wrote without AI?', 'Give a file to copy them from, with --- between posts. Drafts are compared with it.'); inp(A.voice, '~/posts.md'); gap(); para('Or leave it empty and paste them into the dashboard.'); break
      case 'notes': h('Do you keep notes in a folder?', 'It can look there for true stories to post about. An Obsidian vault works too.'); inp(A.notes, '~/notes'); gap(); para('It only reads. You approve each story before it’s used.'); break
      case 'time': h('When should it start each day?', 'It looks for trends and posts to answer, then writes your drafts.'); inp(A.time, '08:00'); gap(); para('It runs while the dashboard is open and uses your AI plan. Leave it empty to start it yourself.'); break
      case 'plan': { const n = A.voice.trim() && !badVoice() ? posts(A.voice).length : 0; h('Here’s everything that will happen'); p(['Create   ', 's'], ['Your files in ' + fit(A.dir, w - 24)]); if (n) p(['Copy     ', 's'], [`${n} ${n === 1 ? 'post' : 'posts'} from ${fit(A.voice, w - 28)}`]); if (A.notes.trim() && !badNotes()) p(['Read     ', 's'], [fit(A.notes, w - 24) + ', when you ask']); if (A.time.trim()) p(['Research ', 's'], [`Every day at ${A.time.trim()}, with drafts`]); p(['Post     ', 's'], ['Nothing, ever. That’s your job.']); gap(); opt(A.at === 0, 'Create my workspace'); opt(A.at === 1, 'Change something'); break }
      case 'done': h('Your workspace is ready'); para('To open the dashboard another day:'); p(['cd ' + fit(A.dir, w - 3), 'b']); p(['npx create-content-factory open', 'b']); gap(); opt(A.at === 0, 'Open the dashboard'); opt(A.at === 1, 'Close')
    }
    if (A.msg) { gap(); para(A.msg, 'b') } return L
  }
  /* the first ticket, printed as you answer */
  function tick(w) {
    const n = id() === 'sub' ? A.at : A.sub.findIndex(s => s.trim()), k = ink(Math.max(0, n)), net = id() === 'net' && A.net[A.at] ? A.at : A.net.findIndex(Boolean), R = [], i = w - 4, edge = plain ? '│' : ' ', r = (l = []) => R.push(pad([[edge + ' ', k], ...l.map(([t, c = '']) => [t, k + ' ' + c])], w - 1, k).concat([[edge, k]])), name = net < 0 ? 'No platform' : NET[net][1] + ' post'
    r(); r([['Today', 'b'], [' '.repeat(Math.max(1, i - 5 - wd(name)))], [name, 'b']]); r([[n < 0 || !A.sub[n] ? 'Your subject' : fit(A.sub[n], i)]]); r(); r([['╌'.repeat(i)]]); r(); wrap(A.topic || 'Your first topic goes here', i).slice(0, 4).forEach(x => r([[x, 'b']])); while (R.length < 11) r(); if (A.reader) wrap('Reader: ' + A.reader, i).slice(0, 2).forEach(x => r([[x]])); else r(); r(); r([['Approve   Edit   Reject']]); r(); return R
  }
  const keys = () => ({sub: A.sub[A.at] ? 'Enter add  ↑↓ move  Esc back' : 'Enter next  ↑↓ move  Esc back', net: 'Space choose  ↑↓ move  Enter next  Tab plan  Esc back', plan: '↑↓ move  Enter choose  Esc back', done: '↑↓ move  Enter choose', dir: 'Enter next  Ctrl C quit'})[id()] || 'Enter next, even if empty  Tab plan  Esc back'
  const draw = () => {
    const it = i => { const on = !A.made && A.s === i, dn = A.made || i < A.seen || i < A.s, empty = i > 2 && i < PLAN && !A[STEPS[i][0]]; return [[on ? '● ' : dn ? (empty ? '─ ' : '✓ ') : '○ ', on ? '' : dn && !empty ? 'ok' : 's'], [STEPS[i][1], on ? 'b' : dn ? '' : 's']] }
    frame({body: body(room()), rail: [[], [['Needed', 's']], it(0), it(1), it(2), [], [['Can wait', 's']], it(3), it(4), it(5), it(6), it(7), [], it(8)], right: [[['Your first ticket', 's']], [], ...tick(34)], corner: A.made ? '' : A.s < 3 ? `${A.s + 1} of 3 needed` : A.s < PLAN ? 'Can wait' : 'Plan', keys: keys()})
  }
  const go = n => { if (id() === 'sub') tidy(); A.s = n; A.seen = Math.max(A.seen, n); A.at = 0; A.msg = ''; draw() }, tell = m => { A.msg = m; draw() }
  const make = () => {
    let m = check(); if (m) { go(0); return tell(m) } m = badVoice(); if (m) { go(5); return tell(m) } m = badNotes(); if (m) { go(6); return tell(m) } m = badTime(); if (m) { go(7); return tell(m) }
    try { create(home(A.dir), {channels: NET.filter((n, i) => A.net[i]).map(n => n[0]), subjects: A.sub.map(s => s.trim()).filter(Boolean), reader: A.reader.trim(), topic: A.topic.trim(), samples: A.voice.trim() ? posts(A.voice) : [], notes: A.notes.trim() ? notesAt() : '', report: A.time.trim()}) } catch (e) { return tell('Couldn’t create it: ' + e.message) }
    A.made = home(A.dir); A.at = 0; A.msg = ''; draw()
  }
  const enter = () => {
    const k = id(); if (k === 'dir') { const m = check(); return m ? tell(m) : go(1) }
    if (k === 'sub') { if (!A.sub.some(s => s.trim())) return tell('Name at least one subject.'); if (A.sub[A.at].trim()) { tidy(); A.at++; A.msg = ''; return draw() } return go(2) }
    if (k === 'net' && !A.net.some(Boolean)) return tell('Pick at least one platform.'); if (k === 'voice') { const m = badVoice(); if (m) return tell(m) } if (k === 'notes') { const m = badNotes(); if (m) return tell(m) } if (k === 'time') { const m = badTime(); if (m) return tell(m) }
    if (k === 'plan') return A.at ? go(0) : make(); if (k === 'done') { if (A.at) { leave('Your files are in ' + A.made); return process.exit() } return open(A.made).catch(e => { leave(e.message); process.exit(1) }) } go(A.s + 1)
  }
  let pasting = false
  screen(draw, (s, k) => {
    if (k.ctrl && k.name === 'c') { leave(A.made ? 'Your files are in ' + A.made : 'Nothing was created.'); return process.exit(A.made ? 0 : 130) }
    if (k.name === 'paste-start') { pasting = true; return } if (k.name === 'paste-end') { pasting = false; return }
    if (k.name === 'return' || k.name === 'enter') return pasting ? undefined : enter(); const n = {sub: A.sub.length, net: NET.length, plan: 2, done: 2}[id()] || 0
    if (k.name === 'escape') return A.made ? undefined : A.s ? go(A.s - 1) : draw()
    if (k.name === 'tab') return id() === 'net' && !A.net.some(Boolean) ? enter() : !A.made && A.s > 1 && A.s < PLAN ? go(PLAN) : undefined
    if (k.name === 'up' || k.name === 'down') { if (!n) return; const to = A.at + (k.name === 'up' ? -1 : 1); A.at = id() === 'sub' ? Math.max(0, Math.min(n - 1, to)) : (to + n) % n; A.msg = ''; return draw() }
    if (id() === 'net') { if (s === ' ') { A.net[A.at] ^= 1; A.msg = ''; draw() } return }
    if (!text() && id() !== 'sub') return; const get = () => id() === 'sub' ? A.sub[A.at] : A[id()], put = v => { v = [...v].slice(0, id() === 'sub' ? 30 : 200).join(''); if (id() === 'sub') { A.sub[A.at] = v; if (A.sub.at(-1).trim()) A.sub.push('') } else A[id()] = v; A.msg = ''; draw() }
    if (k.name === 'backspace') return put([...get()].slice(0, -1).join('')); if (k.ctrl && (k.name === 'u' || k.name === 'w')) return put(k.name === 'u' ? '' : get().replace(/\S*\s*$/, ''))
    if (s && !k.ctrl && !k.meta && !/[\x00-\x1f\x7f]/.test(s)) put(get() + s)
  })
}
module.exports = {open, setup, posts}
