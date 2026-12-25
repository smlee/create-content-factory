'use strict'
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], E = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';')
const ic = n => `<svg class="i" viewBox="0 0 20 20" aria-hidden="true"><use href="#i-${n}"/></svg>`, num = n => n.toLocaleString('en-US'), sum = a => a.reduce((x, y) => x + y, 0), sg = n => (n > 0 ? '+' : n < 0 ? '−' : '') + num(Math.abs(n)), fm = m => m.toFixed(1).replace('.0', '') + '×'
const D = $('#dlg'), HOUR = 36e5, DAY = 24 * HOUR
let S = null, tag = '', locked = false, U = {ed: {}, ans: {}, nums: {}}
let fp = 'all', cur = null, open = null, link = null, sel = null, rday = null, best = 'new', span = 7, sheet = false, openLk = false, edit = false, rej = false, mi = 0, mt = null, swap = null, tt, hits = [], hi = 0, forP = null, showAll = {}
const NOTE = {}, undos = []

/* ---------- the server ---------- */
const memory = () => 'cf:' + (S?.folder || ''), keepLocal = () => { try { localStorage.setItem(memory(), JSON.stringify(U)) } catch {} }
let last, version
const failed = (m, again) => { last = again; $('#fail').hidden = !m; $('#fail span').textContent = m || '' }
function take(s, t = '') { const first = !S; S = s; tag = t; if (first) try { U = {...U, ...JSON.parse(localStorage.getItem(memory()))} } catch {} paint(); if (S.said && S.said.id !== U.said) { U.said = S.said.id; keepLocal(); toast(S.said.text) } }
async function load() {
  let r; try { r = await fetch('/state', {headers: tag ? {'if-none-match': tag} : {}}) } catch { return failed(S ? 'The dashboard has stopped. Start it again in the terminal. Your words are still here.' : 'The dashboard isn’t running. Start it in the terminal.', load) }
  if (r.status === 401) { locked = true; return code() }
  const v = r.headers.get('x-app'); if (v && version && v !== version && !typing()) return location.reload(); version ??= v
  if (r.status === 304) return failed()
  const b = await r.json().catch(() => ({})); if (!r.ok) return failed(b.error || 'Something went wrong.', load)
  const was = S; failed(); locked = false; document.body.classList.remove('locked'); take(b, r.headers.get('etag') || '')
  if (!was || !typing()) draw(); else badge()
}
const typing = () => D.open || edit || rej || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || $$('#main video').some(v => !v.paused)
let timer; const poll = async () => { clearTimeout(timer); if (!document.hidden && !locked) await load(); timer = setTimeout(poll, S?.jobs.some(j => j.state !== 'failed') || S?.drafts.some(d => d.state === 'RUNNING') ? 3000 : 12000) }
document.addEventListener('visibilitychange', () => document.hidden || poll())
/* Every change goes through here. The answer is the workspace as it is now. */
async function send(action, body = {}, {say, focus, quiet} = {}) {
  let r, b; try { r = await fetch('/' + action, {method: 'POST', headers: {'x-content-factory': '1'}, body: JSON.stringify(body)}); b = await r.json() } catch { failed('Couldn’t save. Your words are still on screen.', () => send(action, body, {say, focus, quiet})); return null }
  if (r.status === 401 && action !== 'code') { locked = true; code(); return null }
  if (!r.ok) { toast(b.error); return null }
  failed(); take(b.state); if (b.undo) { undos.push(b.undo); undos.splice(0, undos.length - 30) }
  if (!quiet) draw(focus); if (say) toast(say, b.undo); return b
}
async function unUndo() { const id = undos.pop(); if (!id) return; $('#toast').classList.remove('on'); edit = rej = false; if (await send('undo', {id})) toast('Undone.') }
function toast(m, undo) { clearTimeout(tt); const t = $('#toast'); (D.open ? D : document.body).append(t); t.innerHTML = `<span>${E(m)}</span>${undo ? '<button id="undo">Undo</button>' : ''}`; t.classList.add('on'); tt = setTimeout(() => t.classList.remove('on'), Math.max(7000, m.length * 70)) }

/* ---------- subjects ---------- */
/* Name, ticket stock, chart mark in light and dark. After six, a subject is plain until it gets a color: one color never stands for two. */
const INKS = [['Yellow', '#ffc21a', '#e8a800', '#c98f00'], ['Pink', '#ff8fbc', '#f0649e', '#f0649e'], ['Blue', '#6fb5ff', '#3d8bf5', '#3d8bf5'], ['Green', '#83d48f', '#2f9e4f', '#3aa85b'], ['Orange', '#ff9c61', '#e06a1c', '#e8752a'], ['Violet', '#bba6ff', '#7a5af0', '#8d70f5']]
let COL = {}
function paint() {
  COL = {}; for (const s of S.subjects) if (S.colors[s] !== undefined) COL[s] = S.colors[s]
  for (const s of S.subjects) if (COL[s] === undefined) COL[s] = INKS.findIndex((_, i) => !Object.values(COL).includes(i))
  let e = $('#subs'); if (!e) { e = document.createElement('style'); e.id = 'subs'; document.head.append(e) }
  e.textContent = S.subjects.map((s, i) => { const c = INKS[COL[s]] || ['Plain', '#c9ccc3', '#8b8f84', '#8b8f84']; return `.s${i}{--c:${c[1]};--m:light-dark(${c[2]},${c[3]})}` }).join('')
  if (fp !== 'all' && !S.subjects.includes(fp)) fp = 'all'
}
const sc = s => { const i = S.subjects.findIndex(x => x.toLowerCase() === String(s || '').toLowerCase()); return i < 0 ? 'none-c' : 's' + i }
const on = x => fp === 'all' || String(x.subject || '').toLowerCase() === fp.toLowerCase()

/* ---------- drafts and what they need ---------- */
const kind = d => d.due ? 'numbers' : d.status === 'ok' ? 'ready' : d.status || (d.state === 'RUNNING' ? 'writing' : d.state === 'SKIPPED' ? 'skipped' : d.question && !d.anyway ? 'ask' : d.state === 'PASSED' ? 'check' : 'weak')
const col = d => ({numbers: 'white', ask: 'ink'})[kind(d)] || sc(d.subject)
const name = d => kind(d) === 'ask' ? d.question : (d.text || d.topic || d.type || 'New draft').split('\n')[0]
const net = d => NET[d.platform][0], cap = (t, p) => `${num(len(t, p))} of ${num(NET[p][1])}`, md = t => E(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '$1')
const shortDay = d => new Date(d).toLocaleDateString('en-US', {month: 'short', day: 'numeric'}), when = d => d.date === S.date ? 'Today' : shortDay(local(d.date))
const local = s => new Date(s + 'T12:00:00'), byLater = (a, b) => a.later - b.later
/* What a new workspace still needs before drafts can be any good. */
const setup = () => [!S.subjects.length && ['subjects', 'Add what you post about'], !S.reader && ['rd', 'Say who you write for'], S.samples < 3 && ['smp', S.samples ? `Add ${3 - S.samples} more ${S.samples === 2 ? 'post' : 'posts'} you wrote yourself` : 'Add three posts you wrote yourself']].filter(Boolean)
function todo(all) {
  const by = k => S.drafts.filter(d => kind(d) === k && (all || on(d))).sort(byLater), recent = (d, n) => Date.now() - (d.postedAt || d.made) < n * DAY
  return [['To check', by('check')], ['Questions for you', by('ask')], ['Didn’t pass review', by('weak')], ['Numbers to add', by('numbers')], ['Ready to post', by('ready')], ['Posted', by('posted').filter(d => recent(d, 2))], ['Skipped', by('skipped').filter(d => recent(d, 2))]]
}
const waiting = () => S.drafts.filter(d => ['check', 'ask', 'weak', 'numbers'].includes(kind(d))).length + setup().length
const writing = () => [...S.jobs, ...S.drafts.filter(d => d.state === 'RUNNING' && !S.jobs.some(j => j.state === 'working')).map(d => ({id: d.id, kind: 'draft', platform: d.platform, label: d.topic || d.type, state: 'working', step: '', outside: true}))]
const STEP = {research: 'Researching', pick: 'Choosing a topic', fit: 'Checking the fit', draft: 'Writing', critic: 'Being reviewed', revise: 'Revising', judge: 'Final check', learn: 'Comparing', numbers: 'Reading X', update: 'Looking for what changed', watch: 'Reading X', notes: 'Reading your notes'}
const jobRow = j => ({at: j.outside ? 'data-wait' : `data-job="${j.id}"`, c: 'none-c', t: j.label || 'New draft', sub: j.state === 'failed' ? E(j.message) : '', by: j.kind === 'draft' ? NET[j.platform][0] : '', end: j.state === 'failed' ? 'Stopped' : j.state === 'waiting' ? 'Next' : `<span class="wait"></span>${STEP[j.step] || 'Starting'}`})

/* ---------- shared pieces ---------- */
const row = x => `<li><button ${x.at} data-item class="${x.dn ? 'dn' : ''}" ${x.cur ? 'aria-current="true"' : ''}><span class="chip ${x.c}"></span><b>${E(x.t)}</b><span class="wy">${x.sub || ''}</span><span class="by">${E(x.by || '')}</span><span class="sx">${x.end || ''}</span></button></li>`
const subjects = () => S.subjects.length ? `<div class="bar"><div role="group" aria-label="Subject"><button data-fp="all" aria-pressed="${fp === 'all'}">All subjects</button>${S.subjects.map(s => `<button data-fp="${E(s)}" aria-pressed="${fp === s}"><span class="chip ${sc(s)}"></span>${E(s)}</button>`).join('')}</div><button class="ed" data-set="subjects">Edit subjects</button></div>` : '<div class="bar"></div>'
const page = ({t, line = '', tools = '', groups, none, panel}) => { const g = groups.filter(g => g.rows?.length || g.html); return `<div class="rp"><header><h1>${t}</h1><p>${line}</p><div>${tools}</div></header>${subjects()}
 <div class="rlist">${g.map(g => `<section><h2>${g.h}${g.note ? ` <small>${g.note}</small>` : ''}</h2>${g.html || `<ul>${g.rows.map(row).join('')}</ul>`}</section>`).join('') || `<p class="none">${none}</p>`}</div>
 <aside class="rail ${sheet && panel ? 'on' : ''}" aria-label="Details"><button class="q shutr" data-close>${ic('x')}Back to the list</button>${panel || ''}</aside></div>` }
const solo = (h, p, act = '') => `<div class="rp"><div class="clear" style="grid-column:1/-1;min-height:60vh"><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}${act ? `<div>${act}</div>` : ''}</div></div>`
const STEPS = [['Found', 'Report'], ['Topic', 'Library'], ['Draft', 'To do'], ['Posted', 'By you'], ['Numbers', 'Results']]
const path = i => `<ol class="path" aria-label="Where it goes">${STEPS.map(([a, b], j) => `<li class="${j < i ? 'was' : j === i ? 'is' : ''}" ${j === i ? 'aria-current="step"' : ''}><b>${a}</b><span>${b}</span></li>`).join('')}</ol>`
const seg = (v, c, at, l) => `<button aria-pressed="${v === c}" data-${at}="${v}">${l}</button>`, nothing = 'Nothing here for this subject.'
const jobOn = k => S.jobs.some(j => j.kind === k && j.state !== 'failed')

/* ---------- pictures and video ---------- */
/* The one place platform limits live: n files, mix = photos and videos together, sizes in MB, min = video minutes. */
const LIM = {x: {n: 20, mix: 1, pic: 5, gif: 15, vid: 512, min: 20, say: 'Up to 20. Photos to 5 MB, videos to 512 MB and 20 minutes.'},
  threads: {n: 20, mix: 1, pic: 8, vid: 1024, min: 5, types: /jpeg|png|mp4|quicktime/, only: 'JPG, PNG, MP4 and MOV', say: 'Up to 20. Photos to 8 MB, videos to 1 GB and 5 minutes.'},
  linkedin: {n: 20, mix: 0, pic: 5, vid: 5120, min: 15, say: 'Up to 20 photos, or 1 video. Photos to 5 MB, videos to 5 GB and 15 minutes.'}}
const mb = n => n >= 1024 ? n / 1024 + ' GB' : n + ' MB', src = (d, m) => `/media/${d.id}/${m.file}`, full = d => d.media.length >= LIM[d.platform].n || !LIM[d.platform].mix && d.media.some(x => x.video)
const pic = (d, m, big) => m.video ? `<video src="${src(d, m)}" ${big ? 'controls' : 'tabindex="-1" muted'} playsinline preload="metadata" ${big ? `aria-label="${E(m.alt || m.name)}"` : 'aria-hidden="true"'}></video>` : `<img src="${src(d, m)}" alt="${big ? E(m.alt || m.name + ', not described yet') : ''}">`
function media(d) {
  const m = d.media, L = LIM[d.platform], done = d.status === 'posted', note = `<p class="ms" role="status">${(NOTE[d.id] || []).map(E).join('<br>')}</p>`
  if (done && !m.length) return ''
  const show = d.visual && !/^(none|text only)\.?$/i.test(d.visual) ? `<p><b>Show:</b> ${md(d.visual)}</p>` : ''
  if (!m.length) return `<div class="md">${show}<button class="line" data-md="add">${ic('plus')}Add pictures or video</button><p class="lm">${L.say}</p>${note}</div>`
  if (mt !== d.id) { mt = d.id; mi = 0 } mi = Math.min(mi, m.length - 1); const c = m[mi]
  return `<div class="md has"><p><b>${!L.mix && c.video ? '1 video' : `${m.length} of ${L.n}`}</b></p><ol class="th">${m.map((x, k) => `<li><button data-mi="${k}" aria-pressed="${k === mi}" aria-label="${x.video ? 'Video' : 'Picture'} ${k + 1}: ${E(x.alt || x.name)}">${pic(d, x)}<span>${k + 1}</span></button></li>`).join('')}${done || full(d) ? '' : `<li><button class="ad" data-md="add" aria-label="Add more">${ic('plus')}</button></li>`}</ol>${note}${pic(d, c, 1)}${done ? '' : `<div class="ma"><button class="line" data-md="swap">Change</button><button class="ghost" data-md="del">Remove</button>${m.length > 1 ? `<span><button class="ghost" data-md="prev" ${mi ? '' : 'disabled'} aria-label="Move earlier">←</button><button class="ghost" data-md="next" ${mi < m.length - 1 ? '' : 'disabled'} aria-label="Move later">→</button></span>` : ''}</div><label for="alt">Describe it for people who can’t see it</label><input id="alt" value="${E(c.alt)}" autocomplete="off">`}</div>`
}
const mins = f => new Promise(r => { const v = document.createElement('video'), u = URL.createObjectURL(f), end = () => { URL.revokeObjectURL(u); r(isFinite(v.duration) ? v.duration / 60 : 0) }; v.preload = 'metadata'; v.onloadedmetadata = end; v.onerror = end; setTimeout(end, 4000); v.src = u })
async function attach(files, d = pick()) {
  files = [...files]; const at = swap; swap = null; if (!files.length || !d?.text || d.status === 'posted') return
  const L = LIM[d.platform], N = net(d), no = []; let put = 0, over = 0
  for (const f of files) {
    const now = S.drafts.find(x => x.id === d.id).media, v = f.type.startsWith('video/'), g = f.type === 'image/gif', max = v ? L.vid : g && L.gif || L.pic, rest = at === null ? now : now.filter((_, k) => k !== at)
    if (!/^(image|video)\//.test(f.type)) { no.push(`${f.name} isn’t a picture or a video.`); continue }
    if (L.types && !L.types.test(f.type)) { no.push(`${f.name}: ${N} takes ${L.only}.`); continue }
    if (f.size > max * 1048576) { no.push(`${f.name} is ${mb(Math.ceil(f.size / 104857.6) / 10)}. ${N} takes ${v ? 'videos' : g ? 'GIFs' : 'photos'} up to ${mb(max)}.`); continue }
    if (!L.mix && rest.length && (v || rest.some(x => x.video))) { no.push(`${f.name}: ${N} takes photos or one video, not both.`); continue }
    if (rest.length >= L.n) { over++; continue }
    if (v) { const m = await mins(f); if (m > L.min) { no.push(`${f.name} is ${Math.ceil(m)} minutes. ${N} takes videos up to ${L.min} minutes.`); continue } }
    toast(`Adding ${f.name}…`)
    try {
      const r = await fetch(`/upload?${new URLSearchParams({draft: d.id, name: f.name, ...(at !== null && {swap: now[at].file})})}`, {method: 'POST', headers: {'x-content-factory': '1'}, body: f}), b = await r.json()
      if (!r.ok) { no.push(b.error); continue } take(b.state); const m = S.drafts.find(x => x.id === d.id).media; mt = d.id; if (!put) mi = Math.max(0, m.findIndex(x => x.file === b.file)); put++
    } catch { no.push(`${f.name} didn’t finish copying. Try again.`) }
  }
  if (over) no.push(`${over} ${over === 1 ? 'file' : 'files'} left out. ${N} takes ${L.n}.`)
  NOTE[d.id] = no; draw(put ? `[data-mi="${mi}"]` : '[data-md]'); if (put) toast(at !== null ? 'Changed.' : put === 1 ? 'Added.' : `${put} added.`); else $('#toast').classList.remove('on')
}

/* ---------- the ticket ---------- */
const REASONS = ['Not how I talk', 'Not true', 'Too obvious', 'Already said it'], size = s => s.length > 300 ? 'l' : 's'
const pick = () => S?.drafts.find(d => d.id === cur)
const stub = d => `<aside class="stub" aria-label="Ticket details"><strong>${when(d)}</strong><b>${net(d)}</b><span>${E([d.type, d.subject].filter(Boolean).join(', '))}</span>${d.text && kind(d) !== 'numbers' && kind(d) !== 'ask' ? `<span class="end" id="cap">${cap(edit ? U.ed[d.id] ?? d.text : d.text, d.platform)}</span>` : ''}</aside>`
function ticket(d) {
  const k = kind(d); let b
  if (k === 'numbers') { const v = U.nums[d.id] || {}; b = `<h2 class="say">${E(name(d))}</h2>${d.url ? '' : `<label class="lb" for="nu">Link to the post</label><input class="in" id="nu" data-v="url" value="${E(v.url)}" inputmode="url" autocomplete="off">`}<div class="nums">${['Views', 'Replies', 'Follows'].map(n => `<div><label for="v-${n}">${n}</label><input id="v-${n}" data-v="${n.toLowerCase()}" inputmode="numeric" autocomplete="off" value="${E(v[n.toLowerCase()])}"></div>`).join('')}</div><div class="acts"><button class="go" data-do="nums">Save numbers</button>${d.url ? `<a class="line dl" href="${E(d.url)}" target="_blank" rel="noopener noreferrer">Open the post</a>` : ''}<button class="ghost" data-do="later">Later</button></div>` }
  else if (k === 'ask') b = `<h2 class="say">${E(d.question)}</h2><label class="sr" for="answer">Your answer</label><textarea id="answer" class="ask" placeholder="In your own words">${E(U.ans[d.id])}</textarea><div class="acts"><button class="go" data-do="answer">Save and write it again</button>${d.text ? '<button class="line" data-do="anyway">Use this draft</button>' : ''}<button class="ghost" data-do="later">Later</button><button class="ghost" data-do="skip">Skip</button></div>`
  else if (k === 'skipped') b = `<p class="say s">${E(name(d))}</p>${d.skip ? `<p style="margin-top:12px;font-size:15px">${md(d.skip)}</p>` : ''}<div class="acts">${d.status ? '<button class="line" data-do="back">Bring it back</button>' : ''}</div>`
  else {
    b = edit ? `<label class="sr" for="ed">Edit the text</label><textarea id="ed" class="say ${size(d.text)}">${E(U.ed[d.id] ?? d.text)}</textarea>` : `<p class="say ${size(d.text)}">${E(d.text)}</p>` + (rej ? '' : media(d))
    b += edit ? `<div class="acts"><button class="go" data-do="done">Keep changes<kbd>Ctrl Enter</kbd></button><button class="ghost" data-do="cancel">Cancel<kbd>Esc</kbd></button></div>`
      : rej ? `<div class="why" role="group" aria-label="Reason"><p>What’s wrong with it?</p><div>${REASONS.map(r => `<button class="line" data-why="${r}">${r}</button>`).join('')}</div><label class="lb" for="own">Or in your own words</label><input class="in" id="own" autocomplete="off"><div style="margin-top:10px"><button class="go" data-do="own">Reject</button><button class="ghost" data-do="cancel">Keep it</button></div></div>`
      : k === 'posted' ? `<div class="acts">${d.url ? `<a class="line dl" href="${E(d.url)}" target="_blank" rel="noopener noreferrer">Open the post</a>` : '<button class="line" data-do="link">Add the link</button>'}</div>`
      : k === 'ready' ? `<div class="acts"><button class="go" data-do="copy">Copy text</button>${d.media.length ? `<button class="line dl" data-md="save">Save ${d.media.length > 1 ? d.media.length + ' files' : d.media[0].video ? 'video' : 'picture'}</button>` : ''}<button class="line" data-do="link">I posted it</button><button class="ghost" data-do="back">Take back approval</button></div>`
      : `<div class="acts"><button class="go" data-do="ok">Approve<kbd>A</kbd></button><button class="line" data-do="edit">Edit<kbd>E</kbd></button><button class="ghost" data-do="later">Later<kbd>L</kbd></button><button class="ghost" data-do="rej">Reject<kbd>X</kbd></button></div>`
  }
  return `<article class="t ${col(d)}" tabindex="-1" aria-label="${E(net(d) + ' draft. ' + name(d))}"><div class="body">${b}</div>${stub(d)}</article>`
}
const WHERE = {'stories.md': 'Your stories', 'notes.md': 'Your notes', 'topic.md': 'The topic', 'profile.md': 'Your settings', 'voice.md': 'Your posts', 'examples.md': 'Your past posts', 'recent.md': 'Your recent notes', 'today.md': 'Your numbers'}
const facts = d => /^none\.?$/i.test(d.facts) ? [] : d.facts.split('\n').filter(l => /^\s*[-*] /.test(l)).map(l => { const from = [...l.matchAll(/(?:inputs\/)?(\w+\.md)/g)].map(m => WHERE[m[1]]).filter(Boolean), url = l.match(/https?:\/\/[^\s)`>\]]+/)?.[0]; return {t: l.replace(/^\s*[-*] /, '').replace(/[,;:(\s]*`?(inputs\/)?\w+\.md`?\)?/g, '').replace(/\s*[(<`]?https?:\/\/[^\s)`>]+[)>`]?/g, '').trim(), from: [...new Set(from)].join(', '), url} })
function side(d) {
  const k = kind(d); if (k === 'numbers') return ''
  const f = facts(d), bad = f.filter(x => !x.from && !x.url), what = d.judge.match(/^FAILED: *\n?([\s\S]*?)(?=^(?:FIX|ASK):|$(?![\s\S]))/m)?.[1].trim(), open = ['check', 'weak', 'ask'].includes(k), changed = d.text !== d.original && k !== 'posted'
  return `${bad.length && open ? `<p class="flag">${ic('warn')}${bad.length === 1 ? '1 claim has' : bad.length + ' claims have'} no source: ${E(bad.map(b => b.t).join(' '))}</p>` : ''}${changed && open ? `<p class="flag">${ic('warn')}You changed this after it was reviewed.</p>` : ''}${d.state === 'UNVERIFIED' && open ? `<p class="flag">${ic('warn')}No AI could review this one.</p>` : ''}
  ${k === 'ask' && d.text ? `<h2>The draft so far</h2><p class="rev">${E(d.text)}</p>` : ''}${d.state === 'FAILED' && open && what && !/^none/i.test(what) ? `<details ${k === 'weak' ? 'open' : ''}><summary>What the review said</summary><p class="rev">${md(what.replace(/^- /gm, ''))}</p></details>` : ''}
  ${d.reply && !/^none\b/i.test(d.reply) && d.text ? `<h2>First reply</h2><p class="rev">${E(d.reply)}</p><button class="line" data-copytext="${E(d.reply)}" style="margin-top:8px">Copy reply</button>` : ''}
  ${f.length ? `<details><summary>Where it comes from</summary><ul class="src">${f.map(x => `<li><b>${E(x.t)}</b><p>${x.url ? `<a href="${E(x.url)}" target="_blank" rel="noopener noreferrer">${E(new URL(x.url).hostname)}</a>` : E(x.from) || 'No source'}</p></li>`).join('')}</ul></details>` : ''}
  ${d.writer ? `<p class="nt">Written by ${E(d.writer)}${d.checker ? `, checked by ${E(d.checker)}` : ''}.</p>` : ''}`
}

/* ---------- pages ---------- */
const firstRun = () => !S.topics.length && !S.drafts.length && !S.posts.length && !S.reports.length && !S.jobs.length
const first = () => `<div class="rp"><div class="solo" style="grid-column:1/-1"><div class="stage"><article class="t ${S.subjects.length ? 's0' : 'none-c'}" aria-label="Your first topic" style="${S.subjects.length ? '' : '--c:#ffc21a'}"><div class="body"><h1 class="huge">What did someone ask you this week?</h1><form id="first"><label class="sr" for="firstq">Your first topic</label><input id="firstq" value="${E(U.thought)}" placeholder="One real question" autocomplete="off"><div class="acts"><button class="go">Save it</button></div></form></div><aside class="stub"><strong>No. 1</strong><b>Your first topic</b></aside></article></div></div></div>`
function now() {
  const g = todo(), vis = g.flatMap(x => x[1]), n = waiting(), need = setup(), w = writing(), rd = S.drafts.filter(d => kind(d) === 'ready').length
  if (!vis.some(d => d.id === cur)) { cur = vis[0]?.id; edit = rej = false } const d = pick()
  if (d && U.ed[d.id] != null && ['check', 'weak'].includes(kind(d))) edit = true
  if (!vis.length && !need.length && !w.length) return solo('Nothing needs you', '', `<a class="next" href="#library">Pick a topic</a>`)
  const sub = x => { const k = kind(x); return k === 'check' && facts(x).some(f => !f.from && !f.url) ? ic('warn') + 'A claim has no source' : k === 'skipped' && x.skip ? E(x.skip.split('\n')[0]) : '' }
  return page({t: n ? `${n} ${n === 1 ? 'thing needs' : 'things need'} you` : 'All clear', line: rd ? `${rd} ready to post.` : '', none: nothing,
    groups: [{h: 'Finish setting up', rows: need.map(([k, t]) => ({at: `data-set="${k}"`, c: 'none-c', t}))}, ...g.slice(0, 5).map(([h, r]) => ({h, rows: r.map(x => ({at: `data-go="${x.id}"`, c: col(x), t: name(x), sub: sub(x), by: net(x), end: when(x), cur: x === d}))})), {h: 'Being written', rows: w.map(jobRow)}, ...g.slice(5).map(([h, r]) => ({h, rows: r.map(x => ({at: `data-go="${x.id}"`, c: col(x), t: name(x), by: net(x), end: shortDay(x.postedAt || x.made), cur: x === d, dn: true}))}))],
    panel: d ? ticket(d) + `<div class="side">${side(d)}</div>${path({numbers: 4, ready: 3, posted: 3}[kind(d)] ?? 2)}` : ''})
}
const W = [['Momentum', 20, 'People are talking about it now'], ['Demand', 20, 'Someone asked for it'], ['Firsthand', 20, 'You lived it'], ['Past results', 15, 'Similar posts did well'], ['Originality', 15, 'Few others can say it'], ['Relevance', 10, 'Your reader needs it']]
const score = r => r.some(x => x == null) ? null : Math.round(r.reduce((a, x, i) => a + x * W[i][1] / 5, 0))
const libPick = () => S.topics.find(t => t.id === open)
function library() {
  const L = S.topics.filter(on), T = L.filter(t => !t.source), s = t => score(t.ratings), busy = t => S.jobs.some(j => j.topic === t.id && j.state !== 'failed'), draftsOf = t => S.drafts.filter(d => d.topicId === t.id && !['rejected', 'skipped'].includes(kind(d)))
  const going = T.filter(t => busy(t) || draftsOf(t).length), idle = T.filter(t => !going.includes(t)), ok = idle.filter(t => s(t) != null).sort((a, b) => s(b) - s(a)), raw = idle.filter(t => s(t) == null), saved = L.filter(t => t.source), ord = [...ok, ...raw, ...going, ...saved]
  if (!ord.some(t => t.id === open)) open = ord[0]?.id; const t = libPick(), v = t && s(t), ps = S.platforms.filter(p => NET[p]); if (!ps.includes(forP)) forP = ps.includes(S.goal.platform) ? S.goal.platform : ps[0]
  const mk = (x, end) => ({at: `data-open="${x.id}"`, c: sc(x.subject), t: x.title, sub: E((x.note || x.gist || '').split('\n')[0]), by: x.from, end, cur: x.id === open}), st = x => busy(x) ? '<span class="wait"></span>Writing' : ({ready: 'Ready to post', posted: 'Posted', numbers: 'Posted'})[kind(draftsOf(x)[0])] || 'In To do', mine = t && draftsOf(t)
  return page({t: 'Library', line: T.length ? `${idle.length} ${idle.length === 1 ? 'topic' : 'topics'} to write about` : '', none: S.topics.length ? nothing : 'No topics yet. Add a thought, or make one from the report.',
    tools: `<button class="line" id="addstory">Add a true story</button>`,
    groups: [S.found.length && fp === 'all' && {h: 'Found in your notes', note: 'Did these happen to you?', html: `<ul class="fnd">${S.found.map(x => `<li><span>${E(x.quote)}<small>${E(x.file)}</small></span><span class="row"><button class="line" data-fnd="${x.id},1">Yes, use it</button><button class="ghost" data-fnd="${x.id},">No</button></span></li>`).join('')}</ul>`}, {h: 'Ready to draft', rows: ok.map(x => mk(x, `<strong>${s(x)}</strong>`))}, {h: 'Not rated', rows: raw.map(x => mk(x, ''))}, {h: 'In progress', rows: going.map(x => mk(x, st(x)))}, {h: 'Saved links', rows: saved.map(x => mk(x, ''))},
      fp === 'all' && S.stories.length && {h: 'Your true stories', html: `<ul class="gist">${S.stories.slice(0, showAll.stories ? undefined : 5).map(x => `<li>${E(x)}</li>`).join('')}</ul>${S.stories.length > 5 && !showAll.stories ? `<button class="ghost" data-all="stories">Show all ${S.stories.length}</button>` : ''}`}].filter(Boolean),
    panel: !t ? '' : t.source ? `<article class="card ${sc(t.subject)}" tabindex="-1"><p>${E(t.from)}</p><h2>${E(t.title)}</h2><button class="go" data-mk>Make it a topic</button></article>${t.link ? `<div class="lks"><a class="line" href="${E(t.link)}" target="_blank" rel="noopener noreferrer">Open link</a><button class="ghost" data-del>Remove</button></div>` : '<div class="lks"><button class="ghost" data-del>Remove</button></div>'}${t.gist ? `<h2>What it says</h2><p class="rev">${E(t.gist)}</p>` : ''}`
    : `<article class="card ${sc(t.subject)}" tabindex="-1"><p>${E(t.subject || 'No subject')}</p><h2>${E(t.title)}</h2>${v != null ? `<p class="big">${v}<small>out of 100</small></p>` : ''}${busy(t) ? '<button class="go" disabled><span class="wait"></span>Writing</button>' : `${ps.length > 1 ? `<div class="pick" role="group" aria-label="Platform">${ps.map(p => `<button data-forp="${p}" aria-pressed="${p === forP}">${NET[p][0]}</button>`).join('')}</div>` : ''}<button class="go" data-next>${mine.length ? 'Draft it again' : 'Draft it'}</button>`}</article>
      ${mine[0] ? `<div class="lks"><button class="line" data-go="${mine[0].id}">See the ${mine[0].status === 'posted' ? 'post' : 'draft'}</button></div>` : ''}
      <h2><label for="know">What you know about it</label></h2><textarea class="in" id="know" placeholder="What you saw, did or measured">${E(t.note)}</textarea>${t.gist ? `<h2>What the link said</h2><p class="rev">${E(t.gist)}</p>` : ''}${t.from || t.link ? `<h2>Where it came from</h2><p>${t.link ? `<a href="${E(t.link)}" target="_blank" rel="noopener noreferrer">${E(t.from || new URL(t.link).hostname)}</a>` : E(t.from)}</p>` : ''}
      <h2>Your rating</h2><div class="rate">${W.map((w, a) => `<span id="w${a}">${w[0]}<small>${w[2]}</small></span><div role="radiogroup" aria-labelledby="w${a}">${[0, 1, 2, 3, 4, 5].map(n => `<button role="radio" aria-checked="${t.ratings[a] === n}" data-r="${a},${n}">${n}</button>`).join('')}</div>`).join('')}</div>
      <h2><label for="tsub">Subject</label></h2><select id="tsub" style="margin:0">${['', ...S.subjects].map(x => `<option value="${E(x)}" ${x === t.subject ? 'selected' : ''}>${E(x || 'None')}</option>`).join('')}</select><div class="lks"><button class="ghost" data-del>Delete topic</button></div>${path(1)}`})
}
const GROUPS = {reply: 'Replies to answer', topic: 'Worth posting about', join: 'Conversations to join', asked: 'What readers asked', follow: 'Follow up', trend: 'What’s changing'}, DONE = {read: 'Opened', saved: 'Saved', used: 'In Library', skip: 'Skipped', joined: 'Replied'}
const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}` }, joins = x => ['join', 'reply'].includes(x.group)
const rep = () => S.reports.find(r => r.date + r.time === rday) || S.reports[0]
function report() {
  const todayHas = S.reports.some(r => r.date === S.date && r.full), busy = jobOn('report'), get = busy ? '<button class="line" disabled><span class="wait"></span>Writing today’s report</button>' : `<button class="${S.reports.length ? 'line' : 'next'}" data-do2="report">Get today’s report</button>`
  if (!S.reports.length) return solo(busy ? 'Your report is being written' : 'No report yet', busy ? 'This takes several minutes. Drafts for each platform come after it.' : 'It finds what your readers are talking about, then drafts today’s post for each platform. It takes several minutes.', busy ? '' : get)
  const r = rep(), ls = Object.keys(GROUPS).flatMap(g => r.items.filter(i => i.group === g && on(i))); if (!ls.some(i => i.id === link)) link = (ls.find(i => !i.done) || ls[0])?.id
  const x = ls.find(i => i.id === link), n = r.items.length, k = r.items.filter(i => i.done).length, kept = x && ['used', 'saved'].includes(x.done), days = S.reports.filter((a, i) => S.reports.findIndex(b => b.date === a.date) === i).slice(0, 3), f = (h, v) => v ? `<h2>${h}</h2><p class="rev">${md(v)}</p>` : ''
  return page({t: r.date === S.date ? 'Today’s report' : 'Report for ' + local(r.date).toLocaleDateString('en-US', {month: 'long', day: 'numeric'}), line: [n && `${k} of ${n} done`, r.seen && `Updated ${clock(r.seen)}`].filter(Boolean).join('. '), none: nothing,
    tools: `${days.length > 1 ? `<div role="group" aria-label="Day">${days.map(d => seg(d.date + d.time, r.date + r.time, 'rday', d.date === S.date ? 'Today' : shortDay(local(d.date)))).join('')}</div>` : ''}${todayHas && !busy ? (S.routine ? (jobOn('update') ? '<button class="line" disabled><span class="wait"></span>Looking for what changed</button>' : '<button class="line" data-do2="update">Look for what’s new</button>') : '') : get}`,
    groups: [r.next && {h: `Do this next${r.nextAt ? ', ' + clock(r.nextAt) : ''}`, html: `<p class="rev" style="max-width:44em">${md(r.next)}</p>`}, r.today && {h: 'Do this today', html: `<p class="rev" style="max-width:44em">${md(r.today)}</p>`}, ...Object.entries(GROUPS).map(([g, h]) => ({h, html: r.plain[g] ? `<p class="rev" style="max-width:44em">${md(r.plain[g])}</p>` : '', rows: ls.filter(i => i.group === g).map(i => ({at: `data-link="${i.id}"`, c: sc(i.subject), t: i.title, sub: E((i.changed || i.now || i.you || i.missing || i.more).split('\n')[0]), by: i.who || i.platform || (i.late ? clock(i.late) : ''), dn: i.done, end: i.done ? ic(i.done === 'skip' ? 'x' : 'check') + DONE[i.done] : '', cur: i.id === link}))})),
      r.looked && {h: 'Where it looked', html: `<p class="rev" style="max-width:44em">${md(r.looked)}</p>`}, r.question && {h: 'One question for you', html: `<p class="rev">${md(r.question)}</p><label class="sr" for="rq">Your answer</label><textarea class="in" id="rq" style="margin:8px 0;max-width:44em">${E(U.rq)}</textarea><br><button class="line" data-do2="rq">Save to your stories</button>`}].filter(Boolean),
    panel: !x ? '' : `<article class="card ${sc(x.subject)}" tabindex="-1"><p>${E(x.who || x.subject)}</p><h2>${E(x.title)}</h2>${kept ? `<button class="go" data-lib="r${x.id}">See it in Library</button>` : joins(x) ? (x.links[0] ? `<a class="go" href="${E(x.links[0])}" target="_blank" rel="noopener noreferrer">Open conversation</a>` : '') : '<button class="go" data-lk="used">Make it a topic<kbd>T</kbd></button>'}</article>
      <div class="lks">${x.links.slice(joins(x) ? 1 : 0).map((l, i, a) => `<a class="line" href="${E(l)}" target="_blank" rel="noopener noreferrer" data-lk="read">${a.length > 1 ? 'Link ' + (i + 1) : 'Open link'}${i ? '' : '<kbd>O</kbd>'}</a>`).join('')}${joins(x) ? '<button class="line" data-lk="joined">I replied</button>' : ''}${kept ? '' : `${joins(x) ? '<button class="ghost" data-lk="used">Make it a topic</button>' : '<button class="line" data-lk="saved">Save for later<kbd>S</kbd></button>'}${x.done === 'skip' ? '' : '<button class="ghost" data-lk="skip">Skip<kbd>X</kbd></button>'}`}</div>
      ${x.reply ? `<h2>Suggested reply</h2><p class="rev">${E(x.reply)}</p><button class="line" data-copytext="${E(x.reply)}" style="margin-top:8px">Copy reply</button>` : ''}${f('What changed', x.changed)}${f('Compared with the week before', x.compared)}${f('Why now', x.now)}${f('Why you', x.you)}${f('The best objection', x.objection)}${f('What readers missed', x.missing)}${f('What the new version adds', x.fresh)}${f('Best on', x.platform)}${f('More', x.more)}${joins(x) ? '' : path(kept ? 1 : 0)}`})
}
const med = a => { a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2 }
const grok = () => S.ai.some(a => a.name === 'grok' && a.found), getNum = c => !grok() || !S.platforms.includes('x') ? '' : jobOn('numbers') ? '<button class="line" disabled><span class="wait"></span>Reading X</button> ' : S.account ? `<button class="${c}" data-do2="nums">Get them from X</button> ` : `<button class="${c}" data-set="acc">Get them from X</button> `
function results() {
  if (!S.posts.length) return solo('No numbers yet', 'Post something, then add its numbers a day later.', getNum('next') + '<button class="line" id="addnum">Add numbers</button>')
  const L = S.posts.filter(on), m = p => p.times?.n ?? -1, ord = a => best === 'best' ? [...a].sort((x, y) => m(y) - m(x) || (y.views ?? 0) - (x.views ?? 0)) : a, nets = [...new Set([...S.platforms, ...L.map(p => p.platform)])].filter(p => NET[p]), vis = nets.flatMap(p => ord(L.filter(x => x.platform === p))); if (!vis.some(p => p.id === sel)) sel = vis[0]?.id
  const s = vis.find(p => p.id === sel), top = [...S.posts].filter(p => p.times).sort((x, y) => m(y) - m(x))[0], n = k => S.posts.filter(p => p.platform === k).length, v = x => x == null ? '—' : num(x)
  const by = S.subjects.map(x => [x, S.posts.filter(p => p.subject === x && p.times).map(m)]).filter(x => x[1].length > 2).map(([x, a]) => [x, med(a)]).sort((a, b) => b[1] - a[1])[0]
  return page({t: 'Results', line: by ? `${E(by[0])} does best, at ${fm(by[1])} your usual.` : top ? `Your best is ${fm(m(top))} your usual on ${NET[top.platform][0]}.` : 'Comparisons start with your sixth post on a platform.', none: nothing,
    tools: `${top ? `<div role="group" aria-label="Order">${seg('new', best, 'best', 'Newest')}${seg('best', best, 'best', 'Best')}</div>` : ''}${getNum('line')}<button class="line" id="addnum">Add numbers</button>`,
    groups: nets.map(k => ({h: NET[k][0], note: n(k) ? `${n(k)} ${n(k) === 1 ? 'post' : 'posts'}` : '', rows: ord(L.filter(p => p.platform === k)).map(p => ({at: `data-res="${p.id}"`, c: sc(p.subject), t: p.title, sub: [p.replies != null && `${num(p.replies)} ${p.replies === 1 ? 'reply' : 'replies'}`, p.follows != null && `${num(p.follows)} ${p.follows === 1 ? 'follow' : 'follows'}`].filter(Boolean).join(', '), by: p.at ? shortDay(p.at) : '', end: p.times ? `<span class="mb"><i style="width:${Math.min(100, m(p) / 3 * 100)}%"></i></span><b>${fm(m(p))}</b>` : `${v(p.views)} views`, cur: p.id === sel}))})),
    panel: !s ? '' : `<article class="card ${sc(s.subject)}" tabindex="-1"><p>${NET[s.platform][0]}${s.at ? ', ' + shortDay(s.at) : ''}</p><h2>${E(s.title)}</h2><p class="big">${s.times ? fm(m(s)) : v(s.views)}<small>${s.times ? `your usual of ${num(Math.round(s.times.usual))} ${s.times.measure} at ${s.times.age} hours` : `views${s.h ? ` at ${Math.round(s.h)} hours` : ''}`}</small></p><button class="go" data-fol>Write a follow-up</button></article>
      <div class="lks">${hasLink(s) ? `<a class="line" href="${E(s.url)}" target="_blank" rel="noopener noreferrer">Open the post</a>` : ''}<button class="ghost" data-nums="${s.id}">Add numbers</button></div>
      <h2>The numbers</h2><table class="chk3"><thead><tr><th>Hours after</th><th class="n">Views</th><th class="n">Replies</th><th class="n">Follows</th></tr></thead><tbody>${s.checks.map(c => `<tr><td>${c.h ? Math.round(c.h) : '—'}</td><td class="n">${v(c.views)}</td><td class="n">${v(c.replies)}</td><td class="n">${v(c.follows)}</td></tr>`).join('')}</tbody></table>
      ${s.times ? `<h2>Against your other ${NET[s.platform][0]} posts</h2><div class="one"><i class="mid"></i>${S.posts.filter(p => p.platform === s.platform && p.times).map(p => `<i class="tk1 ${p.id === s.id ? 'me' : ''}" style="left:${Math.max(1, Math.min(99, 50 + Math.log2(m(p) || .01) / 2 * 50))}%"></i>`).join('')}</div><p class="ax"><span>Lower</span><span>Your usual</span><span>Higher</span></p>` : ''}${s.text && s.text !== s.title ? `<h2>The post</h2><p class="rev">${E(s.text)}</p>` : ''}${path(4)}`})
}

/* Today: how it's going in one screen, each part a way into its detail */
const endDay = () => { const e = local(S.goal.start); e.setDate(e.getDate() + S.goal.weeks * 7 - 1); return e }
function goal() {
  const g = S.goal, N = NET[g.platform]?.[0] || g.platform, f = S.followers[g.platform] || [], nowN = f.at(-1)?.[1], start = f.filter(x => !g.start || x[0] <= g.start).at(-1) || f[0], days = f.length > 1 ? (local(f.at(-1)[0]) - local(start[0])) / DAY : 0, rate = days >= 1 ? (nowN - start[1]) / days : null, left = g.start ? Math.round((endDay() - local(S.date)) / DAY) : 0, pct = nowN / g.followers * 100
  return `<section class="tile gg"><header><h2>Goal: ${num(g.followers)} on ${N}${g.start ? ' by ' + endDay().toLocaleDateString('en-US', {month: 'long', day: 'numeric'}) : ''}</h2></header>${nowN == null ? '<p class="fig">No follower count yet.</p>' : `<p class="fig"><strong>${pct >= 100 ? 'Done' : pct < 10 ? pct.toFixed(1) + '%' : Math.floor(pct) + '%'}</strong>${pct < 100 && rate != null && left > 0 ? `<span>${S.plan.pace ? `<b>${S.plan.pace.startsWith('Ahead') ? 'Ahead' : 'Behind'}.</b> ` : ''}At ${num(Math.round(rate))} a day you’ll reach ${num(Math.round(nowN + rate * left))}.</span>` : ''}</p><div class="gl"><i style="width:${Math.min(100, pct)}%"></i></div>`}</section>`
}
function assignment() {
  const p = S.plan, d = S.drafts.find(d => d.date === S.date && d.type && !['rejected', 'skipped'].includes(kind(d))), busy = S.jobs.find(j => j.kind === 'draft' && !j.topic && j.state !== 'failed' || j.kind === 'report' && j.state !== 'failed'), f = NET[S.goal.platform] ? S.goal.platform : S.platforms[0]
  if (!S.goal.start) return `<section class="tile tk"><header><h2>Today’s post</h2></header><p class="big">${S.goal.weeks * 7}-day plan</p><p>It gives each day a type of post and one thing to do.</p><button class="go" data-do2="start">Start it today</button></section>`
  if (p.day < 1 || p.day > p.total) return `<section class="tile tk"><header><h2>Today’s post</h2></header><p class="big">${p.day < 1 ? `Starts ${shortDay(local(S.goal.start))}` : 'Plan finished'}</p><button class="line" data-set="goal">${p.day < 1 ? 'Change the date' : 'Set a new goal'}</button></section>`
  return `<section class="tile tk"><header><h2>Today’s post</h2></header><p class="big">${E(p.type)}</p><p>${E(p.today)}</p>${busy ? `<button class="line" disabled><span class="wait"></span>${busy.state === 'waiting' ? 'Next' : STEP[busy.step] || 'Starting'}</button>` : d ? `<button class="go" data-go="${d.id}">${({ready: 'Ready to post', posted: 'See the post', numbers: 'See the post', ask: 'Answer it', weak: 'See the draft', check: 'See the draft', writing: 'Being written'})[kind(d)]}</button>` : `<button class="go" data-do2="write" data-p="${f}">Write it for ${NET[f][0]}</button>`}</section>`
}
const back = n => { const d = local(S.date); d.setDate(d.getDate() - n); d.setHours(0, 0, 0, 0); return d }
const than = (a, b, t, pct) => a === b ? `Same as before` : `${a > b ? 'Up' : 'Down'}${pct && b && a < b * 11 ? ` ${num(Math.round(Math.abs(a - b) / b * 100))}%` : ''} from ${t}`
function today() {
  if (firstRun()) return first()
  const n = waiting(), rd = S.drafts.filter(d => kind(d) === 'ready'), p = S.plan, live = p.day >= 1 && p.day <= p.total, from = back(span - 1), prev = back(2 * span - 1), r = S.reports[0], left = (r?.items || []).filter(i => !i.done), hot = S.posts.filter(x => x.times?.n >= 2 && Date.now() - x.at < 7 * DAY && !S.topics.some(t => t.link === x.url))
  const need = [...setup().map(([k, t]) => ({at: `data-set="${k}"`, c: 'none-c', t})), ...todo(true).slice(0, 4).flatMap(g => g[1]).map(d => ({at: `data-go="${d.id}"`, c: col(d), t: name(d), e: kind(d) === 'numbers' ? 'Numbers' : kind(d) === 'ask' ? 'Question' : net(d)}))], list = n ? need : rd.map(d => ({at: `data-go="${d.id}"`, c: col(d), t: name(d), e: net(d)}))
  const li = x => `<li><button ${x.at}><span class="chip ${x.c}"></span><b>${E(x.t)}</b><span>${x.e || ''}</span></button></li>`, talk = [...hot.map(x => ({at: `data-res="${x.id}"`, c: sc(x.subject), t: x.title, e: fm(x.times.n) + ' your usual'})), ...left.map(i => ({at: `data-link="${i.id}"`, c: sc(i.subject), t: i.title, e: {topic: 'Topic', join: 'Reply', reply: 'New reply', asked: 'Question', follow: 'Follow up', trend: 'Trend'}[i.group]}))]
  // This period against the one just before it, the same number of days. Followers need a count from before each one starts.
  const pl = S.platforms.filter(k => NET[k]).map(k => {
    const all = (S.followers[k] || []).map(x => [...x, local(x[0])]), at = d => all.filter(x => x[2] < d).at(-1), close = d => { const x = at(d); return x && d - x[2] <= (span / 3 + 1) * DAY ? x : null }, base = close(from), old = close(prev), ready = base && old && base !== old, due = all[0] && new Date(all[0][2]), ff = all.filter(x => x[2] >= from), pts = base ? [base, ...ff] : ff, mine = S.posts.filter(x => x.platform === k && x.at), total = a => sum(a.map(x => x.views || 0)), ps = mine.filter(x => x.at >= from), was = mine.filter(x => x.at >= prev && x.at < from)
    return {k, name: NET[k][0], now: all.at(-1)?.[1], g: pts.length > 1 ? pts.at(-1)[1] - pts[0][1] : null, g0: ready ? base[1] - old[1] : null, soon: !ready && due ? (due.setDate(due.getDate() + 2 * span), due > local(S.date) ? `Compares from ${shortDay(due)}` : 'No count to compare with') : '', pts, n: ps.length, v: total(ps), v0: mine.some(x => x.at < from) ? total(was) : null}
  })
  return `<div class="today"><h1>${live ? `Day ${p.day} of ${p.total}. ` : ''}${n ? `${n} ${n === 1 ? 'thing needs' : 'things need'} you.` : rd.length ? `${rd.length} ${rd.length === 1 ? 'post is' : 'posts are'} ready for you to post.` : 'Nothing needs you right now.'}</h1>
 <section class="tile nd"><header><h2>${n || !rd.length ? 'Needs you' : 'Ready to post'}</h2></header><p class="fig"><strong>${n || rd.length}</strong></p><ul>${list.slice(0, 3).map(li).join('')}</ul><a class="next" href="#now">Open To do</a></section>
 <section class="tile nd"><header><h2>New to talk about</h2></header><p class="fig"><strong>${talk.length}</strong></p><ul>${talk.slice(0, 3).map(li).join('')}</ul>${r?.date === S.date && r.full ? '<a class="next" href="#report">Open the report</a>' : jobOn('report') ? '<button class="line" disabled style="justify-self:start"><span class="wait"></span>Writing today’s report</button>' : '<button class="next" data-do2="report">Get today’s report</button>'}</section>
 <section class="tile vw"><header><h2>Followers and views</h2><div role="group" aria-label="Period">${[7, 28].map(n => `<button data-span="${n}" aria-pressed="${span === n}">${n} days</button>`).join('')}</div></header>
 <ul class="pv" id="plots">${pl.map(x => { const t0 = +from, t1 = Date.now(), ys = x.pts.map(q => q[1]), lo = Math.min(...ys), hiY = Math.max(...ys), X = d => Math.max(0, Math.min(100, (local(d) - t0) / (t1 - t0) * 100)), Y = v => 92 - (v - lo) / (hiY - lo || 1) * 84, ln = x.pts.map(q => X(q[0]).toFixed(2) + ',' + Y(q[1]).toFixed(2)); return `<li><h3>${x.name}</h3><p>${x.now == null ? '<span>No count yet</span>' : `<strong>${num(x.now)}</strong><span>followers ${x.g == null ? '' : `<b>${sg(x.g) || '0'}</b>`}</span>${x.g != null && x.g0 != null ? `<small>${than(x.g, x.g0, sg(x.g0) || '0')}</small>` : x.soon ? `<small>${x.soon}</small>` : ''}`}</p>${x.pts.length > 1 ? `<div class="plot" data-pts="${E(JSON.stringify(x.pts.map(q => [X(q[0]), q[0], q[1]])))}" role="img" aria-label="${x.name} followers: ${x.pts.map(q => `${shortDay(local(q[0]))} ${num(q[1])}`).join(', ')}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="${X(x.pts[0][0])},100 ${ln.join(' ')} ${X(x.pts.at(-1)[0])},100"/><polyline points="${ln.join(' ')}"/></svg><i class="hair" hidden></i></div>` : '<span></span>'}<p class="fo"><strong>${num(x.v)}</strong><span>${x.n ? `views, ${x.n} ${x.n === 1 ? 'post' : 'posts'}` : 'views, no posts'}</span>${x.v0 == null ? '' : `<small>${than(x.v, x.v0, num(x.v0), 1)}</small>`}</p></li>` }).join('')}</ul><p class="ax" id="read"><span>${shortDay(from)} to today, against ${shortDay(prev)} to ${shortDay(back(span))}</span><button class="ghost" id="addfol" style="min-height:44px;margin:-8px -10px -12px 0;font-size:14px">Add a follower count</button></p></section>
 ${assignment()}${goal()}</div>`
}
addEventListener('pointermove', e => { const u = $('#plots'); if (!u) return; const p = e.target.closest?.('#plots .plot'), r = $('#read span'); $$('.hair', u).forEach(h => { h.hidden = h.parentNode !== p }); if (!p) { if (u.dataset.was) { r.innerHTML = u.dataset.was; delete u.dataset.was } return }
  u.dataset.was ??= r.innerHTML; const q = p.getBoundingClientRect(), x = (e.clientX - q.left) / q.width * 100, [px, d, n] = JSON.parse(p.dataset.pts).sort((a, b) => Math.abs(a[0] - x) - Math.abs(b[0] - x))[0]; $('.hair', p).style.left = px + '%'; r.innerHTML = `<b>${shortDay(local(d))}</b> ${num(n)} followers` })

/* ---------- drawing ---------- */
/* While it loads: the same boxes the real page uses, so nothing jumps. */
const bar = (w, h, s = '') => `<i class="sh" style="width:${w};height:${h}px;${s}"></i>`
const skeleton = v => v === 'today' ? `<div class="today sk"><h1>${bar('60%', 38)}</h1>${['nd', 'nd', 'vw', 'tk', 'gg'].map(c => `<section class="tile ${c}"><header>${bar('110px', 16)}</header>${c === 'nd' ? `<ul>${'<li>' + bar('100%', 18, 'margin:14px 0') + '</li>'}${('<li>' + bar('100%', 18, 'margin:14px 0') + '</li>').repeat(2)}</ul>` : bar('70%', 40, 'margin-top:16px')}</section>`).join('')}</div>`
  : `<div class="rp sk"><header><h1>${bar('220px', 36)}</h1></header><div class="bar">${bar('min(60%,420px)', 44)}</div><div class="rlist"><section><h2>${bar('130px', 20)}</h2><ul>${`<li>${bar('100%', 40, 'margin:9px 0')}</li>`.repeat(6)}</ul></section></div><aside class="rail">${bar('100%', 300, 'border-radius:8px')}</aside></div>`
const PAGES = {today, report, now, library, results}, view = () => PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'today'
const badge = () => { const n = S ? waiting() : 0; $('#count').innerHTML = n ? `${n}<span class="sr"> waiting</span>` : '' }
function draw(focus) {
  const v = view(), y = scrollY, rl = $('.rail')?.scrollTop, open = $$('.rail details').map(x => x.open), m = $('#main'); $$('#top nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'))
  if (locked) return; if (!S) { m.innerHTML = skeleton(v); return }
  m.setAttribute('aria-busy', 'false'); m.innerHTML = PAGES[v](); document.body.classList.toggle('sheet', v !== 'today' && sheet && !!$('.rail.on')); badge()
  if (!focus && draw.v === v + cur + open.length) $$('.rail details').forEach((x, i) => { if (open[i] !== undefined) x.open = open[i] }); draw.v = v + cur + open.length
  if (focus) $(focus)?.focus({preventScroll: true}); scrollTo(0, y); if (rl && !focus?.startsWith('.t')) $('.rail').scrollTop = rl
}
function code(msg = '') {
  document.body.classList.add('locked'); shut(); $('#main').innerHTML = `<div class="code"><div class="stage"><article class="t" style="--c:#ffc21a"><div class="body"><h1 class="say">Type the code from the terminal</h1><form id="codef"><label class="sr" for="cd">Code</label><input id="cd" inputmode="numeric" autocomplete="one-time-code" maxlength="7" ${msg ? 'aria-invalid="true" aria-describedby="ce"' : ''}><p class="err" id="ce" role="alert">${E(msg)}</p><div class="acts"><button class="go">Open the dashboard</button></div></form></div></article></div></div>`; $('#cd').focus()
}
const jump = (v, f) => { if (view() !== v) { openLk = true; location.hash = v } else { sheet = true; draw(innerWidth < 861 ? '.card,.rail .t' : f); $(f)?.scrollIntoView({block: 'nearest'}) } }
const go = {draft: id => { cur = id; rej = false; edit = false; if (fp !== 'all' && !on(pick())) fp = 'all'; jump('now', `[data-go="${id}"]`) }, topic: id => { open = id; fp = 'all'; jump('library', `[data-open="${id}"]`) }, item: id => { const r = S.reports.find(r => r.items.some(i => i.id === id)); if (r) rday = r.date + r.time; link = id; fp = 'all'; jump('report', `[data-link="${id}"]`) }, post: id => { sel = id; fp = 'all'; jump('results', `[data-res="${id}"]`) }}
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches
/* the stub tears off and lands on its place in the list */
function tear(d) {
  const s = $('.rail .stub'); if (still() || !s?.animate) return () => {}
  const a = s.getBoundingClientRect(), g = s.cloneNode(true); g.classList.add(col(d)); g.setAttribute('aria-hidden', 'true'); g.removeAttribute('aria-label'); g.style.cssText = `position:fixed;z-index:6;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;color:#141513;transform-origin:0 0;margin:0;pointer-events:none`
  return () => { document.body.append(g); const z = $(`.rlist [data-go="${d.id}"]`)?.getBoundingClientRect(), ok = z && z.height && z.top < innerHeight && z.bottom > 0 && innerWidth > 860, land = ok ? `translate(${z.left - a.left}px,${z.top - a.top}px) scale(${z.width / a.width},${z.height / a.height})` : 'translate(40px,-30px) rotate(5deg)'
    g.animate([{transform: 'none'}, {transform: 'translate(16px,-6px) rotate(3deg)', offset: .25}, {transform: land, opacity: ok ? 1 : 0, offset: .92}, {transform: land, opacity: 0}], {duration: 520, easing: 'cubic-bezier(.5,0,.1,1)'}).onfinish = () => g.remove() }
}
const after = d => { const o = todo().slice(0, 4).flatMap(x => x[1]), i = o.findIndex(x => x.id === d.id); return (o[i + 1] || o[i - 1] || {}).id }
async function copy(t, say = 'Copied.') {
  // Browsers only allow the modern way on this computer or a secure address, so phones use the older one.
  try { await navigator.clipboard.writeText(t) } catch { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; (D.open ? D : document.body).append(a); a.select(); a.setSelectionRange(0, t.length); const ok = document.execCommand('copy'); a.remove(); if (!ok) return toast('Couldn’t copy. Select the text instead.') } toast(say)
}
async function act(k) {
  const d = pick(); if (!d || view() !== 'now') return; const q = kind(d), can = ['check', 'weak'].includes(q), nx = after(d), next = () => { edit = rej = false; delete U.ed[d.id]; cur = nx || null; if (innerWidth < 861) sheet = false; keepLocal() }
  if (k === 'edit' && can) { edit = true; rej = false; return draw('#ed') }
  if (k === 'cancel') { edit = rej = false; delete U.ed[d.id]; keepLocal(); return draw('.t .go') }
  if (k === 'done') { const t = $('#ed').value; if (await send('edit', {id: d.id, text: t}, {quiet: true})) { edit = false; delete U.ed[d.id]; keepLocal(); draw('.t .go'); toast('Changes kept.', undos.at(-1)) } return }
  if (k === 'rej' && can) { rej = true; return draw('[data-why]') }
  if (k === 'own') return no($('#own').value)
  if (k === 'later' && (can || q === 'ask' || q === 'numbers')) { if (await send('later', {id: d.id}, {quiet: true})) { next(); draw('.t'); toast('Moved to the end.', undos.at(-1)) } return }
  if (k === 'skip') { if (await send('skip', {id: d.id}, {quiet: true})) { next(); draw('.t'); toast('Skipped.', undos.at(-1)) } return }
  if (k === 'anyway') return send('anyway', {id: d.id}, {focus: '.t'})
  if (k === 'copy') return copy(d.text, `Copied. Paste it into ${net(d)}.`)
  if (k === 'back') return send('unapprove', {id: d.id}, {say: 'Back in your list.', focus: '.t'})
  if (k === 'link') return postedDlg(d)
  if (k === 'answer') { const t = $('#answer').value.trim(); if (!t) { toast('Write one sentence first.'); return $('#answer').focus() } if (await send('answer', {id: d.id, text: t}, {quiet: true})) { delete U.ans[d.id]; next(); draw(); toast('Saved to your stories. A new draft is being written.') } return }
  if (k === 'nums') { const v = U.nums[d.id] || {}; const r = await send('numbers', {...v, url: d.url || v.url, draft: d.id}, {quiet: true}); if (r) { delete U.nums[d.id]; next(); sel = r.id; draw(); toast('Saved. It’s in Results.', r.undo) } return }
  if (k === 'ok' && can) { const fly = tear(d); if (await send('approve', {id: d.id}, {quiet: true})) { next(); draw(innerWidth < 861 ? '' : '.t'); fly(); toast('Approved. Copy it and post it when you’re ready.', undos.at(-1)) } }
}
async function no(reason) { const d = pick(), nx = after(d); if (await send('reject', {id: d.id, reason}, {quiet: true})) { rej = false; cur = nx || null; if (innerWidth < 861) sheet = false; draw(); toast('Rejected. New drafts will avoid it.', undos.at(-1)) } }
async function onLink(as, el) {
  const x = rep()?.items.find(i => i.id === link); if (!x || x.done === 'used' || x.done === 'saved') return
  if (as === 'read') { if (!x.done) send('item', {id: x.id, as}, {focus: '.lks a'}); return }
  const ls = Object.keys(GROUPS).flatMap(g => rep().items.filter(i => i.group === g && on(i))), i = ls.indexOf(x), nx = [...ls.slice(i + 1), ...ls.slice(0, i)].find(y => !y.done)
  if (await send('item', {id: x.id, as}, {quiet: true})) { if (nx) link = nx.id; else if (innerWidth < 861) sheet = false; draw(innerWidth < 861 && sheet ? '.card' : `[data-link="${link}"]`); $('.rail').scrollTop = 0; toast({used: 'Added to Library.', saved: 'Saved to Library.', skip: 'Skipped.', joined: 'Done.'}[as], undos.at(-1)) }
}

/* ---------- dialogs: one at a time ---------- */
const shut = () => D.open && D.close(), show = (h, c = '') => { const y = D.className === c && D.open ? D.scrollTop : 0, t = $('#toast'); if (D.contains(t)) document.body.append(t); D.className = c; D.innerHTML = `<div class="pad">${h}</div>`; if (t.classList.contains('on')) D.append(t); const H = $('h2', D); if (H) H.id = 'dh'; D.setAttribute(H ? 'aria-labelledby' : 'aria-label', H ? 'dh' : 'Search'); D.removeAttribute(H ? 'aria-label' : 'aria-labelledby'); if (!D.open) D.showModal(); D.scrollTop = y }
const head = t => `<div class="hd"><h2>${t}</h2><button class="q" data-shut aria-label="Close">${ic('x')}</button></div>`, fld = (id, l, v = '', more = '') => `<label class="fld" for="${id}">${l}<input class="in" id="${id}" value="${E(v)}" autocomplete="off" ${more}></label>`
const addDlg = story => { show(`${head(story ? 'Add a true story' : 'Add a thought')}<form id="addf" data-story="${story ? 1 : ''}"><label class="fld" for="at">${story ? 'What happened? Include dates, prices and what people said.' : 'What did you see, do or get asked?'}<textarea class="in" id="at" required>${E(U.thought)}</textarea></label>${story || !S.subjects.length ? '' : `<fieldset><legend>Subject</legend>${S.subjects.map((s, i) => `<label class="pil ${sc(s)}"><input type="radio" name="ap" value="${E(s)}" ${(fp === 'all' ? !i : fp === s) ? 'checked' : ''}>${E(s)}</label>`).join('')}</fieldset>`}<button class="go">${story ? 'Save to your stories' : 'Save to Library'}</button></form>`); $('#at').focus() }
const postedDlg = d => { show(`${head(d.status === 'posted' ? 'Add the link' : 'You posted it')}<form id="postf" data-id="${d.id}">${fld('pu', `Link to the post on ${net(d)}`, '', 'inputmode="url"')}<div class="row"><button class="go">Save</button>${d.status === 'posted' ? '' : '<button class="ghost" type="button" data-nolink>Save without a link</button>'}</div></form>`); $('#pu').focus() }
const hasLink = p => /^https?:\/\//.test(p.url)
const numDlg = p => { show(`${head('Add numbers')}<form id="numf">${p ? `<p style="margin-bottom:14px">${E(p.title)}</p><input type="hidden" id="nl" value="${E(p.url)}">` : fld('nl', 'Link to the post', '', 'inputmode="url" required')}<div id="nw" ${p && !p.at ? '' : 'hidden'}>${fld('nd', 'When you posted it', '', 'type="datetime-local"')}</div><div class="two2">${['Views', 'Replies', 'Follows'].map(n => fld('n' + n, n, '', 'inputmode="numeric"')).join('')}</div><button class="go">Save numbers</button></form>`); $(p ? '#nViews' : '#nl').focus() }
const folDlg = () => { show(`${head('Followers today')}<form id="folf">${S.platforms.filter(p => NET[p]).map(p => fld('f-' + p, NET[p][0], '', `data-fol2="${p}" inputmode="numeric" placeholder="${S.followers[p] ? num(S.followers[p].at(-1)[1]) : ''}"`)).join('')}<button class="go">Save</button></form>`); $('[data-fol2]').focus() }
function setDlg(to) {
  const g = S.goal, wait = S.lessons.filter(l => l.state === ' '), yes = S.lessons.filter(l => l.state === 'x')
  show(`${head('Settings')}<h3 id="subjects">Subjects</h3>${S.subjects.map((s, i) => `<div class="sbj"><span class="chip ${sc(s)}"></span><input class="in" data-sn="${E(s)}" value="${E(s)}" aria-label="Subject name"><div role="group" aria-label="Color for ${E(s)}">${INKS.map((c, k) => `<button data-sc="${i},${k}" style="--c:${c[1]}" aria-label="${c[0]}" title="${c[0]}" aria-pressed="${COL[s] === k}"></button>`).join('')}<button class="rm" data-srm="${E(s)}" aria-label="Remove ${E(s)}">${ic('x')}</button></div></div>`).join('')}<form id="subf" class="row" style="margin-top:10px"><input class="in" id="ns" aria-label="New subject" placeholder="Add a subject" autocomplete="off" style="flex:1"><button class="line">Add</button></form>
  ${`<h3><label for="rd">Who you write for</label></h3><input class="in" id="rd" value="${E(S.reader)}" autocomplete="off">`}
  <h3><label for="smp">Posts you wrote yourself</label></h3><p>${S.samples} saved. Drafts copy how you write. Five on different subjects is best.</p><form id="smpf"><textarea class="in" id="smp" placeholder="Paste one post">${E(U.smp)}</textarea><button class="line" style="margin-top:8px">Add it</button></form>
  <h3><label for="nf">Your notes</label></h3><p>${S.notesFolder ? 'It only reads this folder. What it finds waits in Library for your yes.' : 'Have a folder of notes, or an Obsidian vault? It can look there for true stories. It never changes your notes.'}</p><input class="in" id="nf" value="${E(S.notesFolder)}" placeholder="Full path to the folder" autocomplete="off" spellcheck="false">${S.notesFolder ? `<button class="line" data-do2="notes" ${jobOn('notes') ? 'disabled' : ''} style="margin-top:8px">${jobOn('notes') ? '<span class="wait"></span>Reading your notes' : 'Look for stories'}</button><p style="margin-top:8px">The notes it reads go to the company behind your AI.</p>` : ''}
  ${S.platforms.includes('x') ? `<h3><label for="acc">Your X name</label></h3><p>${grok() ? 'Grok reads the public counts on your posts, so you don’t have to type them.' : 'With Grok installed, it can read the public counts on your posts.'}</p><input class="in" id="acc" value="${S.account ? '@' + E(S.account) : ''}" placeholder="@yourname" autocomplete="off" spellcheck="false">` : ''}
  <h3 id="goal">Goal</h3><div class="two2">${fld('gf', 'Followers', num(g.followers), 'inputmode="numeric" data-g="followers"')}${fld('gw', 'Weeks', g.weeks, 'inputmode="numeric" data-g="weeks"')}${fld('gs', 'Starts', g.start, 'type="date" data-g="start"')}</div><div class="row" role="group" aria-label="Goal platform">${Object.keys(NET).map(p => `<label class="set" style="border:0;padding:0 12px 0 0;gap:8px"><input type="radio" name="gp" value="${p}" ${g.platform === p ? 'checked' : ''}>${NET[p][0]}</label>`).join('')}</div>
  <h3>Platforms</h3>${Object.keys(NET).map(p => `<label class="set"><b>${NET[p][0]}</b><input type="checkbox" data-plat="${p}" ${S.platforms.includes(p) ? 'checked' : ''}></label>`).join('')}
  <h3 id="ais">AI</h3><p>The first one that works does the writing. Another checks it, if you have one.</p>${S.ai.map((a, i) => `<div class="set"><b class="${a.found ? '' : 'off'}">${E(a.name)}</b><span class="pr">${a.found ? '' : 'Not installed'}</span><span class="ord"><button data-up="${i}" ${i ? '' : 'disabled'} aria-label="Move ${E(a.name)} up">↑</button><button data-up="${i + 1}" ${i < S.ai.length - 1 ? '' : 'disabled'} aria-label="Move ${E(a.name)} down">↓</button></span></div>`).join('')}
  ${S.routine ? `<h3 id="routine">Every day</h3><p>Works while the dashboard is open, and uses your AI plan each time. Leave a time empty to turn it off.</p><div class="set"><label for="rt"><b>Report and drafts</b></label><input class="in tm" type="time" id="rt" data-rt value="${E(S.schedule.report)}"></div><div class="set"><b>What’s new since the report</b><span class="row tms">${[...S.schedule.updates, ''].map((t, i) => `<input class="in tm" type="time" data-ut value="${E(t)}" aria-label="Update ${i + 1}">`).join('')}</span></div>${S.platforms.includes('x') && grok() ? `<label class="set"><span><b>New replies on X, every hour</b>${S.account ? '' : '<p>Add your X name first.</p>'}</span><input type="checkbox" id="rw" ${S.schedule.watch ? 'checked' : ''} ${S.account || S.schedule.watch ? '' : 'disabled'}></label>` : ''}${S.platforms.filter(p => NET[p]).map(p => `<div class="set"><b>${NET[p][0]} drafts a day</b><span class="ord" role="group" aria-label="${NET[p][0]} drafts a day">${[1, 2, 3].map(n => `<button data-pd="${p},${n}" aria-pressed="${(S.perDay[p] || 1) === n}">${n}</button>`).join('')}</span></div>`).join('')}
  <h3><label for="srcs">Where to look</label></h3><p>Places the report always searches, with commas between them. Leave it empty to let the AI choose.</p><input class="in" id="srcs" value="${E(S.sources.join(', '))}" placeholder="Reddit, YouTube, Hacker News" autocomplete="off">` : ''}
  <h3>What it learned from your edits</h3>${wait.map(l => `<div class="set"><span>${E(l.text)}</span><span class="row" style="flex-wrap:nowrap"><button class="line" data-les="${l.n},1">Use it</button><button class="ghost" data-les="${l.n},">No</button></span></div>`).join('')}${yes.map(l => `<div class="set"><span>${E(l.text)}</span><button class="ghost" data-les="${l.n},">Stop using</button></div>`).join('')}${S.lessons.length ? '' : '<p>Nothing yet.</p>'}${S.edits > 1 ? `<button class="line" data-do2="learn" ${jobOn('learn') ? 'disabled' : ''} style="margin-top:10px">${jobOn('learn') ? '<span class="wait"></span>Comparing your edits' : 'Look for a pattern'}</button>` : ''}
  <h3>Posting</h3><p>Nothing is ever posted for you.</p>`, 'side-sheet')
  if (to) { const e = $('#' + to, D); e?.scrollIntoView({block: 'start'}); (to === 'subjects' ? $('#ns') : e?.matches('input,textarea') ? e : null)?.focus() }
}
const set = async (b, say) => { if (await send('settings', b, {quiet: true})) { if (say) toast(say) } if (D.open) setDlg() }
// The dialog is drawn again after a save, so the cursor goes back to where the person had moved it.
const routine = async (b, say) => { const ok = await send('routine', b, {quiet: true}), all = () => $$('input,button,textarea', D), i = all().indexOf(document.activeElement); if (D.open) { setDlg(); all()[i]?.focus({preventScroll: true}) } if (ok && say) toast(say) }
const findDlg = () => { show(`<label class="sr" for="fi">Search everything</label><input class="in" id="fi" placeholder="Search" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="hits" style="height:52px;font-size:18px;margin-bottom:10px"><ul class="hits" id="hits" role="listbox" aria-label="Matches"></ul>`); hi = 0; look(); $('#fi').focus() }
const look = () => { const q = $('#fi').value.toLowerCase(), ok = new Set(todo(true).flatMap(g => g[1])); hits = [...S.drafts.filter(d => ok.has(d) || fp !== 'all').map(d => [d.text || name(d), 'Draft', () => go.draft(d.id), col(d)]), ...S.topics.map(t => [t.title, t.source ? 'Link' : 'Topic', () => go.topic(t.id), sc(t.subject)]), ...S.reports.flatMap(r => r.items).map(i => [i.title, 'Report', () => go.item(i.id), sc(i.subject)]), ...S.posts.map(p => [p.text || p.title, 'Post', () => go.post(p.id), sc(p.subject)])].filter(h => h[0].toLowerCase().includes(q)).slice(0, 8); hi = Math.min(hi, Math.max(0, hits.length - 1)); $('#hits').innerHTML = hits.map((h, i) => `<li role="none"><button role="option" tabindex="-1" id="h${i}" data-hit="${i}" aria-selected="${i === hi}"><span class="chip ${h[3]}"></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(h[0].split('\n')[0])}</span><span>${h[1]}</span></button></li>`).join('') || '<li class="none" style="padding:18px 12px">Nothing matches.</li>'; $('#fi').setAttribute('aria-activedescendant', hits.length ? 'h' + hi : '') }

/* ---------- what people do ---------- */
let saveT; const saveNote = () => { clearTimeout(saveT); saveT = null; const k = $('#know'), t = libPick(); return k && t && k.value !== t.note ? send('topicSave', {id: t.id, note: k.value}, {quiet: true}) : Promise.resolve(true) }
const DO2 = {
  nums: () => send('fetchNumbers', {}, {say: 'Reading your numbers from X.'}), notes: async () => { if (await send('findStories', {}, {quiet: true})) setDlg() },
  report: () => send('report', {}, {say: 'Writing today’s report. This takes several minutes.'}), update: () => send('update', {}, {say: 'Looking for what changed. This takes several minutes.'}), learn: async () => { if (await send('learn', {}, {quiet: true})) setDlg() },
  write: b => send('draft', {platform: b.dataset.p}, {say: 'Writing it. It’ll show up in To do.'}), start: () => send('settings', {goal: {start: S.date}}, {say: 'The plan starts today.'}),
  rq: async () => { const t = $('#rq').value.trim(); if (!t) return $('#rq').focus(); if (await send('story', {text: `Asked "${rep().question.replace(/\s+/g, ' ')}": ${t}`}, {quiet: true})) { U.rq = ''; keepLocal(); document.activeElement.blur(); draw(); toast('Saved to your stories.', undos.at(-1)) } }
}
addEventListener('click', async e => {
  const b = e.target.closest('button,a'); if (!b) { if (e.target === D) shut(); return } const d = b.dataset
  if (b.id === 'retry') { const f = last; failed(); return f?.() } if (b.id === 'undo') return unUndo(); if (!S) return
  if (d.mi) { mi = +d.mi; return draw(`[data-mi="${mi}"]`) }
  if (d.md) {
    const t = pick(), m = [...t.media], f = $('#mfile')
    if (d.md === 'add' || d.md === 'swap') { swap = d.md === 'swap' ? mi : null; f.multiple = swap === null; return f.click() }
    if (d.md === 'save') return m.forEach((x, k) => setTimeout(() => { const a = document.createElement('a'); a.href = src(t, x); a.download = (m.length > 1 ? k + 1 + '-' : '') + x.name; a.click() }, k * 250))
    NOTE[t.id] = []; if (d.md === 'del') m.splice(mi, 1); else { const to = mi + (d.md === 'next' ? 1 : -1); [m[mi], m[to]] = [m[to], m[mi]]; mi = to }
    return send('media', {id: t.id, media: m}, {say: d.md === 'del' ? 'Removed.' : '', focus: d.md === 'del' ? '[data-md]' : `[data-md="${d.md}"]:not(:disabled),[data-mi="${mi}"]`})
  }
  if (d.set) return setDlg(d.set); if (d.sc) { const [i, k] = d.sc.split(',').map(Number); if (await send('subject', {from: S.subjects[i], color: k}, {quiet: true})) { setDlg(); $(`[data-sc="${d.sc}"]`)?.focus() } return }
  if (d.srm) { if (await send('subject', {from: d.srm}, {quiet: true})) { setDlg(); toast(`${d.srm} removed.`, undos.at(-1)) } return }
  if (d.up) { const o = S.ai.map(a => a.name), i = +d.up; [o[i - 1], o[i]] = [o[i], o[i - 1]]; await set({order: o}); return }
  if (d.pd) { const [p, n] = d.pd.split(','); await routine({perDay: {[p]: +n}}); return $(`[data-pd="${d.pd}"]`)?.focus() }
  if (d.les) { const [n, y] = d.les.split(','); if (await send('lesson', {n, yes: !!y}, {quiet: true})) setDlg(); return }
  if (d.fnd) { const [n, y] = d.fnd.split(','); if (await send('found', {id: +n, yes: !!y}, {quiet: true})) { draw(); toast(y ? 'Added to your stories.' : 'Left out.', undos.at(-1)) } return }
  if (d.do2) return DO2[d.do2](b); if (d.lib) return go.topic(d.lib); if (d.link) return go.item(d.link); if (d.lk) return onLink(d.lk)
  if (d.rday) { rday = d.rday; return draw(`[data-rday="${rday}"]`) } if (d.best) { best = d.best; return draw(`[data-best="${best}"]`) } if (d.res) return go.post(d.res)
  if (d.job) { const j = S.jobs.find(j => j.id === d.job); if (!j) return; return show(`${head(E(j.label || 'New draft'))}<p>${j.state === 'failed' ? E(j.message) : j.state === 'waiting' ? 'Waiting for the one before it.' : 'This takes several minutes. You can close this page.'}</p><div class="row" style="margin-top:18px"><button class="line" data-stop="${j.id}">${j.state === 'failed' ? 'Clear it' : 'Stop it'}</button></div>`) }
  if (d.stop) { shut(); return send('dismiss', {id: d.stop}) } if (d.all) { showAll[d.all] = 1; return draw() }
  if ('mk' in d) return send('topicSave', {id: open, source: false}, {focus: '#know'})
  if ('del' in d) return send('topicDelete', {id: open}, {say: 'Deleted.'})
  if ('fol' in d) { const p = S.posts.find(p => p.id === sel), r = await send('topic', {title: 'Follow-up: ' + p.title, subject: p.subject, gist: `The first post: ${p.text || p.title}\n${p.times ? `It got ${fm(p.times.n)} the usual ${p.times.measure}.` : ''}`.trim(), link: hasLink(p) ? p.url : '', from: `Your ${NET[p.platform][0]} post`}, {quiet: true}); if (r) { go.topic(r.id); toast('Added to Library.', r.undo) } return }
  if (d.nums) return numDlg(S.posts.find(p => p.id === d.nums)); if ('close' in d) { sheet = false; return draw() } if (d.span) { span = +d.span; return draw(`[data-span="${span}"]`) }
  if (d.copytext) return copy(d.copytext); if ('nolink' in d) { const id = $('#postf').dataset.id; if (await send('posted', {id}, {quiet: true})) { shut(); draw(); toast('Marked as posted.', undos.at(-1)) } return }
  if (d.do) return act(d.do); if (d.why) return no(d.why); if (d.go) return go.draft(d.go); if (d.forp) { forP = d.forp; return draw(`[data-forp="${forP}"]`) }
  if (d.open) { if (saveT) await saveNote(); return go.topic(d.open) }
  if (d.r) { const [a, v] = d.r.split(',').map(Number), t = libPick(), r = [...t.ratings]; r[a] = r[a] === v ? null : v; if (saveT) await saveNote(); return send('topicSave', {id: t.id, ratings: r}, {focus: `[data-r="${d.r}"]`}) }
  if ('next' in d) { if (saveT && !await saveNote()) return; return send('draft', {platform: forP, topic: open}, {say: `Writing it for ${NET[forP][0]}. It’ll show up in To do.`}) }
  if (d.fp) { fp = d.fp; return draw(`[data-fp="${CSS.escape(fp)}"]`) } if ('shut' in d) return shut(); if (d.hit) { const h = hits[d.hit]; shut(); return h[2]() }
  ({add: () => addDlg(), addstory: () => addDlg(true), find: findDlg, menu: () => setDlg(), addnum: () => numDlg(), addfol: folDlg})[b.id]?.()
  if (b.hash === '#now') sheet = false
})
addEventListener('input', e => {
  const t = e.target, d = pick(); if (!S) return
  if (t.id === 'at' || t.id === 'firstq') U.thought = t.value; else if (t.id === 'ed') { U.ed[d.id] = t.value; $('#cap').textContent = cap(t.value, d.platform) } else if (t.id === 'answer') U.ans[d.id] = t.value; else if (t.dataset.v) (U.nums[d.id] ??= {})[t.dataset.v] = t.value; else if (t.id === 'rq') U.rq = t.value; else if (t.id === 'smp') U.smp = t.value; else if (t.id === 'fi') { hi = 0; return look() } else if (t.id === 'know') { clearTimeout(saveT); saveT = setTimeout(saveNote, 700); return } else if (t.id === 'nl') { $('#nw').hidden = !/linkedin\.|threads\./.test(t.value) || S.posts.some(p => p.url === t.value.trim() && p.at); return } else return; keepLocal()
})
// A time changes with every key, so it's saved when the person leaves the box.
addEventListener('focusout', e => { const t = e.target; if (!t.matches?.('.tm') || t.value === t.defaultValue || !D.open) return; const v = t.value, one = 'rt' in t.dataset; setTimeout(() => routine(one ? {report: v} : {updates: $$('[data-ut]').map(x => x.value)}, v ? `Every day at ${clock(v)}.` : 'Turned off.')) })
addEventListener('change', async e => {
  const t = e.target
  if (t.id === 'mfile') { const f = [...t.files]; t.value = ''; return attach(f) } if (t.id === 'alt') { const d = pick(), m = d.media.map((x, i) => i === mi ? {...x, alt: t.value} : x); return send('media', {id: d.id, media: m}, {quiet: true}) } if (t.id === 'tsub') return send('topicSave', {id: open, subject: t.value}, {focus: '#tsub'})
  if (t.dataset.sn) { if (!t.value.trim()) { t.value = t.dataset.sn; return } if (await send('subject', {from: t.dataset.sn, to: t.value}, {quiet: true})) setDlg(); else t.value = t.dataset.sn; return }
  if (t.id === 'nf' || t.id === 'acc') { const ok = await send(t.id === 'nf' ? 'notesFolder' : 'account', t.id === 'nf' ? {folder: t.value} : {x: t.value}, {quiet: true}); if (ok) { draw(); if (D.open) { setDlg(); toast(t.value.trim() ? 'Saved.' : 'Removed.') } } return }
  if (t.id === 'rw') return routine({watch: t.checked}, t.checked ? 'Checking every hour.' : 'Turned off.'); if (t.id === 'srcs') return routine({sources: t.value}, 'Saved.')
  if (t.id === 'rd') return set({reader: t.value}); if (t.name === 'gp') return set({goal: {platform: t.value}}); if (t.dataset.plat) return set({platforms: $$('[data-plat]:checked').map(x => x.dataset.plat)})
  if (t.dataset.g) return set({goal: {[t.dataset.g]: t.dataset.g === 'start' ? t.value : Number(t.value.replace(/[,\s]/g, '')) || 0}})
})
addEventListener('focusout', e => { if (e.target.id === 'know' && saveT) saveNote() })
addEventListener('submit', async e => {
  e.preventDefault(); const id = e.target.id, v = s => $(s).value.trim()
  if (id === 'codef') { const r = await fetch('/code', {method: 'POST', headers: {'x-content-factory': '1'}, body: JSON.stringify({code: v('#cd')})}).catch(() => null), b = await r?.json(); if (!r?.ok) return code(b?.error || 'The dashboard isn’t running.'); locked = false; document.body.classList.remove('locked'); draw(); return poll() }
  if (id === 'first' || id === 'addf') { const story = e.target.dataset.story, t = v(id === 'first' ? '#firstq' : '#at'); if (!t) return; const [title, ...rest] = t.split('\n'), r = await send(story ? 'story' : 'topic', story ? {text: t} : {title, note: rest.join('\n').trim(), subject: $('[name=ap]:checked')?.value || (id === 'first' ? S.subjects[0] : '') || ''}, {quiet: true}); if (!r) return; U.thought = ''; keepLocal(); shut(); if (story) draw(); else go.topic(r.id); toast(story ? 'Saved to your stories.' : 'Saved to Library.', r.undo) }
  if (id === 'postf') { const d = e.target.dataset.id, u = v('#pu'); if (!u) return $('#pu').focus(); if (await send('posted', {id: d, url: u}, {quiet: true})) { shut(); draw(); toast('Marked as posted. Its numbers are due tomorrow.', undos.at(-1)) } }
  if (id === 'numf') { const r = await send('numbers', {url: v('#nl'), postedAt: v('#nd'), views: v('#nViews'), replies: v('#nReplies'), follows: v('#nFollows')}, {quiet: true}); if (r) { shut(); go.post(r.id); toast('Saved.', r.undo) } }
  if (id === 'folf') { const r = await send('followers', {counts: Object.fromEntries($$('[data-fol2]').map(x => [x.dataset.fol2, x.value]))}, {quiet: true}); if (r) { shut(); draw(); toast('Saved.', r.undo) } }
  if (id === 'subf') { if (v('#ns') && await send('subject', {to: v('#ns')}, {quiet: true})) { setDlg(); $('#ns').focus() } }
  if (id === 'smpf') { const r = await send('sample', {text: v('#smp')}, {quiet: true}); if (r) { U.smp = ''; keepLocal(); setDlg(); toast('Added.', r.undo) } }
})
addEventListener('paste', e => { const f = e.clipboardData?.files; if (f?.length && S && view() === 'now' && !D.open) { e.preventDefault(); swap = null; attach(f) } })
for (const ev of ['dragover', 'dragleave', 'drop']) addEventListener(ev, e => { const c = S && view() === 'now' && pick()?.text && $('.rail .t'); if (!c) return; e.preventDefault(); c.classList.toggle('over', ev === 'dragover'); if (ev === 'drop') { swap = null; attach(e.dataTransfer.files) } })
addEventListener('keydown', e => {
  if (!S || locked) return; const k = e.key.toLowerCase(), ty = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
  if ((e.ctrlKey || e.metaKey) && k === 'k') { e.preventDefault(); return findDlg() }
  if (e.target.id === 'fi') { if (k === 'arrowdown' || k === 'arrowup') { e.preventDefault(); hi = (hi + (k === 'arrowdown' ? 1 : -1) + hits.length) % (hits.length || 1); look() } else if (k === 'enter' && hits[hi]) { e.preventDefault(); const h = hits[hi]; shut(); h[2]() } return }
  if (D.open) return; if (edit && view() === 'now') { if (k === 'escape') act('cancel'); else if (k === 'enter' && (e.ctrlKey || e.metaKey)) act('done'); return } if (k === 'escape' && rej) return act('cancel'); if (k === 'escape' && sheet && innerWidth < 861) { sheet = false; return draw() }
  if ((e.ctrlKey || e.metaKey) && k === 'z' && !ty) { e.preventDefault(); return unUndo() }
  if (ty || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; if (k === 'n') { e.preventDefault(); return addDlg() }
  if (e.target.getAttribute?.('role') === 'radio' && /arrow/.test(k)) { e.preventDefault(); const s = e.target.parentNode.children, i = [...s].indexOf(e.target); return s[(i + (k === 'arrowright' || k === 'arrowup' ? 1 : 5)) % 6].focus() }
  if (view() === 'report') { const a = {t: 'used', s: 'saved', x: 'skip'}[k]; if (a) { e.preventDefault(); return onLink(a) } if (k === 'o') { e.preventDefault(); return $('.lks a,.card a')?.click() } }
  if (k === 'j' || k === 'k') { const o = $$('.rlist [data-item]:not([data-wait],[data-set],[data-job])'), i = o.findIndex(b => b.hasAttribute('aria-current')); if (o.length) o[(i + (k === 'j' ? 1 : -1) + o.length) % o.length].click(); return }
  const m = {a: 'ok', e: 'edit', l: 'later', x: 'rej'}[k]; if (m && view() === 'now') { e.preventDefault(); act(m) }
})
addEventListener('hashchange', () => { sheet = openLk; openLk = false; rej = false; edit = false; scrollTo(0, 0); draw(sheet && innerWidth < 861 ? '.card,.rail .t' : '') })
D.addEventListener('close', () => { document.body.append($('#toast')); if (S && !locked) draw() })
draw(); poll()
}
