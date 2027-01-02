const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os'), http = require('node:http')
const {spawn, execFileSync} = require('node:child_process'), {workspace} = require('./server.cjs')
// Each dashboard runs in its own process, the way people run it.
const boot = `const {start}=require(${JSON.stringify(path.join(__dirname, 'server.cjs'))});start(process.argv[1],{port:0}).then(n=>{process.send(n);process.on('message',()=>n.stop().then(()=>process.exit()))})`
const old = {x: 'VERDICT: PASS\nMUST: true yes, voice yes, clear yes, fits yes, new yes\nSTRENGTHS: opening yes, specific yes, payoff yes, reply no, theirs no\nAUTOMATIC: None'}, today = (() => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-') })()
const AI = `const p=process.argv[2];const job=/Write this morning/.test(p)?'research':/Decide whether this topic/.test(p)?'fit':/Write one post/.test(p)?'draft':/Choose what today/.test(p)?'pick':/Find true stories/.test(p)?'notes':/Review a post/.test(p)?'critic':/^Fix the post/m.test(p)?'revise':'judge';const P='## Post\\nfresh words\\n\\n## Facts used\\n- x';if(job==='judge'&&!p.includes('post.md'))process.exit(1);console.log({fit:'FIT',pick:'SUBJECT: Pricing\\nFROM: I raised my rate in March\\nTOPIC: The raise',draft:P,critic:'ok',notes:JSON.stringify({note:'note-1.md',quote:'The client called me at dinner on Friday',subject:'Clients'}),revise:P,judge:${JSON.stringify(old.x)}}[job])`
async function open(t, cfg = {}, before = () => {}) {
  const box = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-app-')), root = path.join(box, 'w'); execFileSync(process.execPath, [path.join(__dirname, '..', 'bin', 'create.cjs'), root]); const ai = path.join(box, 'ai.cjs'); fs.writeFileSync(ai, AI)
  const c = JSON.parse(fs.readFileSync(root + '/factory.json')); fs.writeFileSync(root + '/factory.json', JSON.stringify({...c, subjects: ['Pricing', 'Clients'], reader: 'r', goal: {...c.goal, start: today}, keepme: 1, ai: {order: ['one'], custom: {one: [process.execPath, ai, '{prompt}']}}, ...cfg}))
  fs.writeFileSync(root + '/voice.md', '# My voice\n\n1. One is here.\n2. Two is here.\n3. Three is here.\n4.\n\nPersonal details to keep private:\nsecret\n'); fs.writeFileSync(root + '/stories.md', '# S\n\n- I raised my rate in March and two left\n'); before(root)
  const p = spawn(process.execPath, ['-e', boot, root], {stdio: ['ignore', 'inherit', 'inherit', 'ipc']}), n = await new Promise((ok, bad) => { p.once('message', ok); p.once('exit', () => bad(Error('did not start'))) }); t.after(() => new Promise(ok => { p.once('exit', ok); p.send('stop') }))
  const post = async (a, b = {}, h = {}) => { const r = await fetch(`${n.local}/${a}`, {method: 'POST', headers: {'x-content-factory': '1', ...h}, body: typeof b === 'string' || Buffer.isBuffer(b) ? b : JSON.stringify(b)}); return {status: r.status, ...await r.json()} }
  const state = async () => (await fetch(n.local + '/state')).json(), read = f => fs.readFileSync(path.join(root, f), 'utf8')
  const idle = async () => { for (let i = 0; i < 200; i++) { const s = await state(); if (s.error) throw Error(s.error); if (!s.jobs.some(j => j.state !== 'failed')) return s; await new Promise(r => setTimeout(r, 50)) } throw Error('still working') }
  return {root, n, post, state, read, idle}
}
const run = (root, id, {post = 'hello there', judge = old.x, topic = 'A topic', type, question} = {}) => { const d = path.join(root, 'runs', id), w = (f, t) => fs.writeFileSync(path.join(d, f), t); fs.mkdirSync(d + '/inputs', {recursive: true}); w('inputs/topic.md', topic); if (type) w('inputs/post-type.md', type); if (question) w('question.md', question); else { w('post.md', `## Post\n${post}\n\n## Facts used\n- x`); w('judge.md', judge) } return id }
const raw = (port, headers, p = '/state', method = 'GET') => new Promise((ok, bad) => { const r = http.request({host: '127.0.0.1', port, path: p, method, headers}, s => { let t = ''; s.on('data', d => { t += d }); s.on('end', () => ok({status: s.statusCode, body: t, cookie: s.headers['set-cookie']?.[0]})) }); r.on('error', bad); if (method === 'POST') r.write(raw.body || '{}'); r.end() })

test('only this computer gets in without a code, and a code is guessed at most five times', async t => {
  const {n} = await open(t), at = `192.168.1.5:${n.port}`
  assert.equal((await raw(n.port, {host: at})).status, 401); assert.equal((await raw(n.port, {host: `localhost:${n.port}`, 'x-forwarded-for': '1.2.3.4'})).status, 401); assert.equal((await raw(n.port, {host: 'evil.example'})).status, 421); assert.equal((await raw(n.port, {host: 'evil.example.ts.net.evil.example'})).status, 421); assert.equal((await raw(n.port, {host: 'laptop.tail1a2b.ts.net', 'x-forwarded-for': '100.64.0.2'})).status, 401); for (const [origin, status] of [['https://laptop.tail1a2b.ts.net', 401], ['https://evil.example', 403]]) assert.equal((await raw(n.port, {host: 'laptop.tail1a2b.ts.net', origin, 'x-content-factory': '1'}, '/learn', 'POST')).status, status); assert.equal((await raw(n.port, {host: at}, '/')).status, 200)
  const say = c => { raw.body = JSON.stringify({code: c}); return raw(n.port, {host: at, 'x-content-factory': '1'}, '/code', 'POST') }, wrong = n.code === '000000' ? '111111' : '000000'
  const r = await say(n.code.slice(0, 3) + ' ' + n.code.slice(3)); assert.equal(r.status, 200); assert.match(r.cookie, /HttpOnly; SameSite=Strict/); assert.equal((await raw(n.port, {host: at, cookie: r.cookie.split(';')[0]})).status, 200)
  for (let i = 0; i < 5; i++) assert.equal((await say(wrong)).status, 401); assert.equal((await say(n.code)).status, 429); raw.body = ''
})
test('a device types the code once, stays signed in after a restart, and can be signed out', async t => {
  const {root} = await open(t), {start} = require('./server.cjs'), file = path.join(root, 'devices.json'), get = (n, cookie) => raw(n.port, {host: `192.168.1.5:${n.port}`, cookie}).then(r => r.status)
  let n = await start(root, {port: 0}); t.after(() => n.stop()); raw.body = JSON.stringify({code: n.code}); const set = (await raw(n.port, {host: `192.168.1.5:${n.port}`, 'x-content-factory': '1'}, '/code', 'POST')).cookie, c = set.split(';')[0]; raw.body = ''
  assert.match(set, /Max-Age=31536000/); assert.doesNotMatch(fs.readFileSync(file, 'utf8'), new RegExp(c.split('=')[1])); if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600)
  await n.stop(); n = await start(root, {port: 0}); assert.equal(await get(n, c), 200); assert.equal(await get(n, 'cf1=other; ' + c), 200); assert.equal(await get(n, 'cf1=other'), 401)
  const was = n.code; n.signOut(); assert.equal(n.devices, 0); assert.notEqual(n.code, was); assert.equal(await get(n, c), 401); await n.stop(); n = await start(root, {port: 0}); assert.equal(await get(n, c), 401)
  const old = Object.fromEntries([[require('node:crypto').createHash('sha256').update(c.split('=')[1]).digest('hex'), Date.now() - 366 * 864e5]]); await n.stop(); fs.writeFileSync(file, JSON.stringify(old)); n = await start(root, {port: 0}); assert.equal(await get(n, c), 401)
})
test('another website cannot change anything', async t => {
  const {n, post, read} = await open(t); assert.equal((await raw(n.port, {host: `localhost:${n.port}`}, '/story', 'POST')).status, 403); assert.equal((await post('story', {text: 'x'}, {origin: 'http://evil.example'})).status, 403); assert.doesNotMatch(read('stories.md'), /- x/); assert.equal((await post('constructor')).status, 404)
})
test('approve, edit, post and undo use the same files as the skill', async t => {
  const id = `${today}-x-aaa`, {post, read, state} = await open(t, {}, r => run(r, id, {topic: 'SUBJECT: Pricing\nTOPIC: The raise'}))
  assert.equal((await state()).drafts[0].subject, 'Pricing'); assert.match((await post('edit', {id, text: 'x'.repeat(281)})).undo, /-/); assert.match((await post('approve', {id})).error, /by 1/); await post('edit', {id, text: 'my words'}); assert.equal((await post('approve', {id})).state.drafts[0].status, 'ok')
  assert.match((await post('posted', {id, url: 'https://www.linkedin.com/posts/x'})).error, /isn’t from X/)
  const r = await post('posted', {id, url: 'https://x.com/me/status/2134424406957171073?s=20'}); assert.equal(r.state.drafts[0].status, 'posted'); const e = JSON.parse(read('examples.jsonl')); assert.equal(e.ai, 'hello there'); assert.equal(e.final, 'my words')
  assert.equal((await post('undo', {id: r.undo})).state.drafts[0].status, 'ok'); assert.throws(() => read('examples.jsonl')); assert.equal((await post('undo', {id: r.undo})).status, 400)
  const no = await post('reject', {id, reason: 'Too stiff'}); assert.match(read('rejections.md'), /Too stiff/); assert.equal(no.state.drafts[0].status, 'rejected'); await post('undo', {id: no.undo}); assert.doesNotMatch(read('rejections.md'), /Too stiff/)
})
test('undo never throws away a later change', async t => { const {post, root, read} = await open(t), r = await post('story', {text: 'one'}); fs.appendFileSync(root + '/stories.md', '- typed by hand\n'); assert.match((await post('undo', {id: r.undo})).error, /changed since/); assert.match(read('stories.md'), /one\n- typed by hand/) })
test('an answer goes to stories and starts a new draft that replaces the old one', async t => {
  const id = `${today}-x-aaa`, {post, read, idle} = await open(t, {}, r => run(r, id, {question: 'What did it cost?', type: 'Story'}))
  assert.equal((await post('answer', {id, text: ' '})).status, 400); await post('answer', {id, text: 'Forty\ndollars'}); assert.match(read('stories.md'), /- Asked "What did it cost\?": Forty dollars/)
  const s = await idle(); assert.deepEqual(s.jobs, []); assert.equal(s.drafts.length, 2); assert.equal(s.drafts[0].state, 'PASSED'); assert.equal(s.drafts[0].text, 'fresh words')
})
test('a topic is drafted with what the person knows, and stays linked', async t => {
  const {post, idle, root} = await open(t), {id} = await post('topic', {title: 'How I quote', subject: 'Clients'}); await post('topicSave', {id, note: 'I say one number', ratings: [5, 5, 5, 5, 5, 5]}); await post('draft', {platform: 'threads', topic: id}); assert.match((await post('draft', {platform: 'threads', topic: id})).error, /already/)
  const s = await idle(), d = s.drafts[0]; assert.equal(d.topicId, id); assert.equal(d.subject, 'Clients'); assert.match(fs.readFileSync(`${root}/runs/${d.id}/inputs/notes.md`, 'utf8'), /I say one number/); assert.ok(!fs.readdirSync(root).some(f => /^\.(notes|keep)/.test(f)))
})
test('drafting waits for real writing samples', async t => { const {post, read} = await open(t, {}, r => fs.writeFileSync(r + '/voice.md', '# My voice\n\n1.\n2.\n\nPersonal details to keep private:\n')); assert.match((await post('draft', {platform: 'x'})).error, /three posts/); for (const x of ['First. Yes.', 'Second\nline', 'Third']) await post('sample', {text: x}); assert.match(read('voice.md'), /1\. First\. Yes\.\n2\. Second\nline\n+3\. Third\n[\s\S]*Personal details/); assert.equal((await post('draft', {platform: 'x'})).status, 200) })
test('a failed job says why and can be cleared', async t => { const {post, idle} = await open(t, {ai: {order: ['no'], custom: {no: ['not-a-real-ai', '{prompt}']}}}); await post('draft', {platform: 'x'}); const s = await idle(); assert.match(s.jobs[0].message, /isn't installed/); assert.deepEqual((await post('dismiss', {id: s.jobs[0].id})).state.jobs, []) })
test('numbers go in by column name and come back with a comparison', async t => {
  const id = n => ((BigInt(Date.now() - n * 864e5 - 1288834974657)) << 22n).toString(), {post, read} = await open(t, {}, r => fs.writeFileSync(r + '/results.csv', 'post_url,platform,views,hours_since_post,notes,account,published_at\n' + [7, 6, 5, 4, 3].map(n => `https://x.com/me/status/${id(n)},x,100,24,"A, b",me,`).join('\n')))
  const r = await post('numbers', {url: `https://x.com/me/status/${id(1)}`, views: '1,250', replies: '3'}); assert.equal(r.state.posts[0].views, 1250); assert.equal(r.state.posts[0].times.n, 12.5); assert.match(read('results.csv'), /\nhttps:\/\/x\.com\/me\/status\/\d+,x,1250,24\.00,,me,2/)
  assert.match((await post('numbers', {url: 'https://www.threads.com/@me/post/abc', views: '5'})).error, /when you posted/); assert.match((await post('numbers', {url: 'https://x.com/me/status/1', views: 'lots'})).error, /whole number/); assert.match((await post('numbers', {url: 'https://example.com/a', views: '1'})).error, /X, LinkedIn, Threads or Instagram/)
  assert.deepEqual((await post('followers', {counts: {x: '2,418', threads: ''}})).state.followers, {x: [[today, 2418]]})
  assert.deepEqual((await post('followers', {counts: {x: ''}, views: {threads: '7,561', x: ''}})).state.weeks, {threads: [[today, 7561]]}); assert.match((await post('followers', {counts: {}, views: {}})).error, /at least one count/)
})
test('a post without a link keeps its numbers and takes new ones', async t => {
  const {post, state, read} = await open(t, {}, r => fs.writeFileSync(r + '/results.csv', 'platform,account,post_url,published_at,hours_since_post,views,impressions,follows,notes\nlinkedin,me,linkedin-ranking,2026-12-21T12:00:00Z,6,,146,,I ranked first. Day known\nlinkedin,me,linkedin-ranking,2026-12-21T12:00:00Z,,,6097,7,I ranked first. Day known\nlinkedin,me,linkedin-old,,,,95,,Notebook. Date unknown'))
  const [a, b] = (await state()).posts; assert.deepEqual([a.title, a.views, a.follows, a.times, b.title, b.at], ['I ranked first', 6097, 7, null, 'Notebook', null])
  assert.match((await post('numbers', {url: 'linkedin-old', views: '99'})).error, /when you posted/); assert.match((await post('numbers', {url: 'linkedin-new', views: '1'})).error, /./)
  const r = await post('numbers', {url: 'linkedin-ranking', views: '6200'}); assert.equal(r.state.posts.length, 2); assert.match(read('results.csv'), /\nlinkedin,me,linkedin-ranking,2026-12-21T12:00:00\.000Z,/)
})
test('settings keep everything else in factory.json', async t => {
  const {post, read, state} = await open(t), cfg = () => JSON.parse(read('factory.json')); await post('topic', {title: 'T', subject: 'Pricing'}); await post('subject', {from: 'Pricing', color: 2}); await post('subject', {from: 'Pricing', to: 'Money'}); const s = await state(); assert.deepEqual(s.subjects, ['Money', 'Clients']); assert.equal(s.topics[0].subject, 'Money'); assert.equal(s.colors.Money, 2)
  await post('settings', {goal: {followers: 5000}, platforms: ['threads', 'x']}); assert.equal(cfg().keepme, 1); assert.equal(cfg().goal.followers, 5000); assert.equal(cfg().goal.start, today); assert.deepEqual(cfg().platforms, ['x', 'threads']); assert.equal((await post('settings', {platforms: []})).status, 400); assert.equal((await post('settings', {order: ['nope']})).status, 400)
})
test('the report becomes items, and an item becomes a topic', async t => {
  const {post, state} = await open(t, {}, r => fs.appendFileSync(`${r}/daily/${today}.md`, '\n\n## 08:00 Report\n\n### Do this today\nGo\n\n### Worth posting about\n#### Quiet clients\nSubject: Pricing\n**Why now:** It doubled.\nLink: https://e.com/a\nLink: https://e.com/b\n\n### Follow up\nNothing yet.\n\n### One question for you\nWhat?\n\n_Researched by one._\n'))
  const [r] = (await state()).reports, [i] = r.items; assert.equal(r.today, 'Go'); assert.equal(r.question, 'What?'); assert.equal(r.plain.follow, 'Nothing yet.'); assert.deepEqual([i.title, i.subject, i.now, i.links.length], ['Quiet clients', 'Pricing', 'It doubled.', 2])
  const u = await post('item', {id: i.id, as: 'used'}); assert.equal(u.state.topics[0].title, 'Quiet clients'); assert.equal(u.state.reports[0].items[0].done, 'used'); assert.equal((await post('undo', {id: u.undo})).state.topics.length, 0)
})
test('pictures are copied in, served in parts, and removed', async t => {
  const id = `${today}-x-aaa`, {post, n, root} = await open(t, {}, r => run(r, id)), up = (name, q = '') => post(`upload?draft=${id}&name=${name}${q}`, Buffer.from('0123456789'))
  assert.match((await up('a.svg')).error, /use a JPG/); const {file} = await up('a.mp4'), r = await fetch(`${n.local}/media/${id}/${file}`, {headers: {range: 'bytes=2-4'}}); assert.equal(r.status, 206); assert.equal(await r.text(), '234'); assert.equal((await fetch(`${n.local}/media/${id}/..%2f..%2ffactory.json`)).status, 404)
  const b = await up('b.png', '&swap=' + file); assert.deepEqual(b.state.drafts[0].media.map(m => m.name), ['b.png']); assert.deepEqual(fs.readdirSync(`${root}/media/${id}`), [b.file]); await post('media', {id, media: []}); assert.deepEqual(fs.readdirSync(`${root}/media/${id}`), [])
  assert.match((await post(`upload?draft=../../x&name=a.png`, 'x')).error, /gone/)
})

test('notes: the folder is chosen on this computer, and a found story waits for a yes', async t => {
  const {root, n, post, read, state, idle} = await open(t), v = path.join(path.dirname(root), 'vault'); fs.mkdirSync(v); fs.writeFileSync(v + '/a.md', 'The client called me at dinner on Friday. I picked up.')
  assert.match((await post('notesFolder', {folder: '/no/such'})).error, /no folder/); assert.equal((await post('notesFolder', {folder: v})).state.notesFolder, fs.realpathSync(v))
  const at = `192.168.1.5:${n.port}`; raw.body = JSON.stringify({code: n.code}); const c = (await raw(n.port, {host: at, 'x-content-factory': '1'}, '/code', 'POST')).cookie.split(';')[0]; raw.body = JSON.stringify({folder: '/etc'}); assert.equal((await raw(n.port, {host: at, cookie: c, 'x-content-factory': '1'}, '/notesFolder', 'POST')).status, 403); raw.body = ''
  await post('findStories'); const s = await idle(); assert.equal(s.found.length, 1); assert.equal(s.found[0].subject, 'Clients'); assert.doesNotMatch(read('stories.md'), /dinner/)
  const r = await post('found', {id: s.found[0].id, yes: true}); assert.match(read('stories.md'), /dinner on Friday \(From my notes: a\.md\)/); assert.equal(r.state.found.length, 0); await post('undo', {id: r.undo}); assert.doesNotMatch(read('stories.md'), /dinner/); assert.equal((await state()).found.length, 1)
})
test('an X name is checked', async t => { const {post} = await open(t); assert.equal((await post('account', {x: 'https://x.com/me_1?s=2'})).state.account, 'me_1'); assert.match((await post('account', {x: 'not a name'})).error, /@yourname/); assert.equal((await post('account', {x: ''})).state.account, ''); assert.match((await post('fetchNumbers')).error, /X name/) })
test('an open page can tell when the dashboard itself was updated', async t => {
  const {n} = await open(t), get = h => fetch(n.local + '/state', {headers: h}), a = await get({}), b = await get({'if-none-match': a.headers.get('etag')})
  assert.match(a.headers.get('x-app'), /^\d+(-\d+){3}$/); assert.equal(b.status, 304); assert.equal(b.headers.get('x-app'), a.headers.get('x-app'))
})

const LATER = '\n\n## 08:00 Report\n\n### Do this today\nGo\n\n### What’s changing\n#### Smaller bills\nSubject: Pricing\nWhat changed: Shorter invoices.\nCompared: 33, then 40.\nLink: https://e.com/t\n\n### Where I looked\nReddit: two posts.\n\n_Researched by one._\n\n## 09:30 Check\n\n### Replies to answer\n\n#### Does it work?\n\nWho: @ann\nLink: https://x.com/ann/status/1\nReply type: Add a number\nReply: Yes.\nOther type: One line\nOther reply: It does.\n\n_Read from X by grok._\n\n## 11:00 Update\n\n### Do this next\nAnswer Ann.\n\n_Researched by one._\n'
test('later looks join the day’s report', async t => {
  const {state} = await open(t, {}, r => fs.appendFileSync(`${r}/daily/${today}.md`, LATER)), {reports} = await state(), [r] = reports, [trend, reply] = r.items
  assert.equal(reports.length, 1); assert.deepEqual([r.time, r.today, r.next, r.nextAt, r.seen, r.looked], ['08:00', 'Go', 'Answer Ann.', '11:00', '11:00', 'Reddit: two posts.'])
  assert.deepEqual([trend.group, trend.changed, trend.compared], ['trend', 'Shorter invoices.', '33, then 40.']); assert.deepEqual([reply.group, reply.who, reply.reply, reply.late], ['reply', '@ann', 'Yes.', '09:30']); assert.deepEqual([reply.kind, reply.other, reply.otherKind], ['Add a number', 'It does.', 'One line'])
})
test('pages to read and tools come through with their site, date and any broken link', async t => {
  const {state, post} = await open(t, {}, r => fs.appendFileSync(`${r}/daily/${today}.md`, '\n\n## 08:00 Report\n\n### Do this today\nGo\n\n### Worth reading\n#### A page\nSubject: Pricing\nSite: E News\nDate: 2027-01-19 (Tuesday)\nWhy you: It has numbers.\nLink: https://e.com/a\n\n### Tools to try\n#### A tool\nSite: T\nWhat: Sorts mail.\nCost: Free\nLink: https://e.com/t\n\n### Worth posting about\n#### A topic\nBroken link: https://e.com/x\n\n_Researched by one._\n'))
  const [page, tool, topic] = ['read', 'tool', 'topic'].map(g => state().then(s => s.reports[0].items.find(i => i.group === g))), p = await page, u = await tool
  assert.deepEqual([p.site, p.on, p.you, p.links], ['E News', '2027-01-19', 'It has numbers.', ['https://e.com/a']]); assert.deepEqual([u.what, u.cost], ['Sorts mail.', 'Free']); assert.deepEqual([(await topic).broken, (await topic).links], ['https://e.com/x', []])
  assert.match((await post('item', {id: p.id, as: 'saved'})).state.topics[0].gist, /It has numbers/)
})
test('the daily routine is off until it is chosen, and bad choices are refused', async t => {
  const {post, state, read} = await open(t), s = await state(); assert.deepEqual([s.schedule, s.sources, s.perDay, s.routine], [{report: '', updates: [], watch: false}, [], {}, true])
  assert.match((await post('routine', {report: '8am'})).error, /08:00/); assert.match((await post('routine', {watch: true})).error, /X name/); assert.match((await post('routine', {perDay: {x: 9}})).error, /1, 2 or 3/)
  await post('routine', {updates: ['17:00', '', '11:00', '17:00'], sources: 'Reddit, YouTube,, Reddit'}); await post('routine', {perDay: {x: 2}}); const c = JSON.parse(read('factory.json')); assert.deepEqual([c.schedule.updates, c.sources, c.perDay, c.keepme], [['11:00', '17:00'], ['Reddit', 'YouTube'], {x: 2}, 1])
})
test('the schedule runs each thing once, catches up on the report, and waits a day for a time that has passed', () => {
  const box = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-tick-')), root = path.join(box, 'w'), here = process.cwd(); execFileSync(process.execPath, [path.join(__dirname, '..', 'bin', 'create.cjs'), root])
  const ai = path.join(box, 'ai.cjs'); fs.writeFileSync(ai, 'setTimeout(() => {}, 60000)'); const c = JSON.parse(fs.readFileSync(root + '/factory.json')), save = schedule => fs.writeFileSync(root + '/factory.json', JSON.stringify({...c, accounts: {x: 'me'}, ai: {order: ['one'], custom: {one: [process.execPath, ai, '{prompt}']}}, schedule}))
  const made = [], fresh = () => { const W = workspace(root); made.push(W); return (h, m = 0, d = 2) => { W.tick(new Date(2027, 0, d, h, m)); return W.state().jobs.map(j => j.kind).join() } }, all = {report: '08:00', updates: ['11:00'], watch: true}
  try {
    save(undefined); let at = fresh(); assert.equal(at(9, 30), '')
    save(all); at = fresh(); assert.equal(at(7, 59), ''); assert.equal(at(8), 'report'); assert.equal(at(8, 1), 'report'); assert.equal(at(8, 30), 'report,watch'); assert.equal(at(11, 3), 'report,watch,update')
    at = fresh(); assert.equal(at(12), 'report', 'the report catches up and the update does not')
    save({...all, watch: false}); fs.writeFileSync(root + '/daily/2027-01-02.md', '# d\n\n## 08:02 Report\n\n### Do this today\nGo\n'); at = fresh(); assert.equal(at(9), '', 'already done')
    save({...all, report: '07:00', watch: false}); assert.equal(at(9, 5, 3), '', 'just chosen, already passed'); assert.equal(at(7, 0, 4), 'report')
  } finally { for (const W of made) W.stop(); process.chdir(here) }
})

const DECK = n => Array.from({length: n}, (_, i) => `### Slide head ${i + 1}\nSome text.`).join('\n\n')
test('a carousel keeps its slides through editing, and a bad set is refused', async t => {
  const id = `${today}-linkedin-ccc`, {post, state} = await open(t, {}, r => { run(r, id); run(r, `${today}-x-plain`); fs.writeFileSync(`${r}/runs/${id}/inputs/format.md`, 'x'); fs.writeFileSync(`${r}/runs/${id}/post.md`, `## Post\nhello\n\n## Slides\n${DECK(7)}\n\n## Opening\nThe Receipt\n`) })
  const all = (await state()).drafts, d = all.find(d => d.id === id); assert.equal(all.find(d => d.id !== id).slides, undefined); assert.equal(d.state, 'PASSED'); assert.equal(d.slides.length, 7); assert.equal(d.opening, 'The Receipt'); assert.equal(d.text, 'hello')
  const seven = d.slides.map((s, i) => i ? s : {head: 'Mine', text: ''}); assert.match((await post('edit', {id, text: 'hi', slides: seven.slice(0, 3)})).error, /6 to 12/)
  const e = (await post('edit', {id, text: 'hi', slides: seven})).state.drafts.find(d => d.id === id); assert.equal(e.slides[0].head, 'Mine'); assert.equal(e.redone, true); assert.equal((await post('approve', {id})).status, 200)
})
test('a post becomes a carousel, with the post handed over', async t => {
  const id = `${today}-x-aaa`, {root, post, idle} = await open(t, {}, r => run(r, id, {post: 'my finished words'})); fs.writeFileSync(path.join(root, '..', 'ai.cjs'), AI.replace("## Facts used", `## Slides\\n${DECK(8).replace(/\n/g, '\\n')}\\n\\n## Facts used`))
  assert.equal((await post('draft', {platform: 'x', carousel: true, from: id})).status, 200); const d = (await idle()).drafts.find(d => d.slides); assert.equal(d.slides.length, 8); assert.equal(d.state, 'PASSED'); assert.match(fs.readFileSync(`${root}/runs/${d.id}/inputs/notes.md`, 'utf8'), /already have on this:\nmy finished words/)
  assert.match((await post('draft', {platform: 'x', carousel: true})).error, /Choose a topic/)
})
test('a longer piece becomes topics, and reach needs a count from around then', async t => {
  const quote = 'Two of my nine clients left the week I raised my rate', piece = `# My talk\n\n${quote}. ` + 'And then I kept going for a while about it. '.repeat(20)
  const {root, post, idle, state} = await open(t, {}, r => { fs.writeFileSync(r + '/followers.csv', 'date,platform,followers\n2027-01-02,linkedin,500\n'); fs.writeFileSync(r + '/results.csv', 'platform,account,post_url,published_at,hours_since_post,views\nlinkedin,me,near,2027-01-03T12:00:00Z,30,1000\nlinkedin,me,far,2027-03-03T12:00:00Z,30,1000\n') })
  fs.writeFileSync(path.join(root, '..', 'ai.cjs'), `console.log(${JSON.stringify([{title: 'Losing two', quote, subject: 'pricing', opening: 'the receipt'}, {title: 'Made up', quote: 'I never said any of these words at all'}].map(o => JSON.stringify(o)).join('\n'))})`)
  await post('repurpose', {text: piece}); const s = await idle(); assert.deepEqual(s.topics.map(t => [t.title, t.note, t.subject, t.hook, t.from]), [['Losing two', quote, 'Pricing', 'The Receipt', 'Your piece “My talk”']]); assert.match(s.said.text, /Found 1 post\..*It’s in Library/)
  assert.deepEqual(s.posts.map(p => p.reach), [null, {n: 2, followers: 500}]); assert.match((await post('review', {platform: 'linkedin'})).error, /at least 6 LinkedIn posts/)
})
test('the PDF has one page a slide and an index that points at each part', () => {
  const {pdf} = require('./slides.js'), b = Buffer.from(pdf([Buffer.from([255, 216, 1]), Buffer.from([255, 216, 2])], {width: 2160, height: 2700, title: 'Café 한글'})), s = b.toString('latin1')
  assert.match(s, /^%PDF-1\.4/); assert.match(s, /\/Count 2/); assert.match(s, /\/Title <feff00430061006600e90020d55cae00>/i)
  const start = +/startxref\n(\d+)/.exec(s)[1], rows = s.slice(start).match(/^\d{10} 00000 n $/gm); assert.equal(rows.length, 9); rows.forEach((r, i) => assert.ok(s.slice(+r.slice(0, 10)).startsWith(`${i + 1} 0 obj`)))
})
test('slide text keeps a quote mark with its word and splits what has no spaces', () => {
  const {lines} = require('./slides.js'), c = {measureText: t => ({width: [...t].length})}
  assert.deepEqual(lines(c, 'write what “done” means', 12), ['write what', '“done” means']); assert.deepEqual(lines(c, 'a\nabcdefghij', 4), ['a', 'abcd', 'efgh', 'ij']); assert.ok(lines(c, '今日は良い天気です', 4).every(l => [...l].length <= 4))
})

test('one dashboard holds several workspaces, and nothing crosses between them', async t => {
  const id = `${today}-x-aaa`, {root, n, post, state, read, idle} = await open(t, {}, r => run(r, id)), box = path.dirname(root)
  const one = await state(); assert.equal(one.workspaces.length, 1); assert.equal(one.workspaces[0].here, true)
  const made = await post('addWorkspace', {name: 'Second Account!'}), dir = path.join(box, 'second-account'), to = `w/${made.id}/`, there = async () => (await fetch(`${n.local}/${to}state`)).json()
  assert.equal(made.status, 200); assert.deepEqual(JSON.parse(read('factory.json')).workspaces, [dir]); assert.equal(JSON.parse(read('factory.json')).keepme, 1)
  let s = await there(); assert.equal(s.title, 'Second Account!'); assert.deepEqual([s.drafts, s.subjects, s.samples, s.ai[0].name], [[], [], 0, 'one']); assert.equal(s.workspaces.find(w => w.here).id, made.id)
  // Changes sent to both at once land in the right folder.
  await Promise.all(Array.from({length: 6}, (_, i) => post(i % 2 ? to + 'story' : 'story', {text: i % 2 ? `second ${i}` : `first ${i}`})))
  const other = fs.readFileSync(path.join(dir, 'stories.md'), 'utf8'); assert.doesNotMatch(read('stories.md'), /second/); assert.doesNotMatch(other, /first|raised my rate/); assert.equal(other.match(/second/g).length, 3)
  await Promise.all([post('reject', {id, reason: 'Too stiff'}), post(to + 'account', {x: 'second_me'}), post(to + 'subject', {to: 'Baking'})]); assert.match(read('rejections.md'), /Too stiff/); assert.doesNotMatch(fs.readFileSync(path.join(dir, 'rejections.md'), 'utf8'), /Too stiff/); assert.equal((await state()).account, ''); assert.equal((await there()).account, 'second_me')
  // A draft in the second is written from the second's own files, and waits for the first's.
  for (const x of ['Alpha', 'Beta', 'Gamma']) await post(to + 'sample', {text: x}); await post('draft', {platform: 'x'}); s = (await post(to + 'draft', {platform: 'x'})).state; assert.equal(s.jobs[0].state, 'waiting')
  const rest = async () => { for (let i = 0; i < 200 && (s = await there()).jobs.some(j => j.state !== 'failed'); i++) await new Promise(r => setTimeout(r, 50)) }
  // The AI offers the first account's story here, and the second refuses it.
  await idle(); await rest(); assert.match(s.jobs[0].message, /unusable answer/); await post(to + 'dismiss', {id: s.jobs[0].id})
  const topic = (await post(to + 'topic', {title: 'Bread', note: 'I burned it'})).id; await post(to + 'draft', {platform: 'x', topic}); await rest(); assert.deepEqual(s.jobs, []); assert.equal(s.drafts.length, 1); assert.equal((await state()).drafts.filter(d => d.id === s.drafts[0].id).length, 0)
  const voice = fs.readFileSync(path.join(dir, 'runs', s.drafts[0].id, 'inputs', 'voice.md'), 'utf8'); assert.match(voice, /Alpha/); assert.doesNotMatch(voice, /One is here/)
  assert.equal((await fetch(`${n.local}/${to}`)).status, 200); assert.equal((await raw(n.port, {host: `192.168.1.5:${n.port}`}, `/${to}state`)).status, 401); assert.equal((await fetch(`${n.local}/w/00000000/state`)).status, 404); assert.equal((await post('w/00000000/story', {text: 'x'})).status, 404)
  assert.match((await post('addWorkspace', {name: 'second account'})).error, /already exists/); assert.match((await post('addWorkspace', {name: dir})).error, /already here/); assert.match((await post('addWorkspace', {name: box})).error, /isn’t a Content Factory/); assert.match((await post('addWorkspace', {name: '../x'})).error, /full path/); assert.match((await post('dropWorkspace', {id: one.workspaces[0].id})).error, /stays/)
  assert.equal((await post('dropWorkspace', {id: made.id})).state.workspaces.length, 1); assert.ok(fs.existsSync(dir + '/stories.md')); assert.deepEqual(JSON.parse(read('factory.json')).workspaces, []); assert.equal((await post('addWorkspace', {name: dir})).id, made.id)
})
test('only the computer itself adds a workspace, and a missing one does not stop the others', async t => {
  const {root, n, state} = await open(t, {workspaces: ['../nowhere']}), s = await state(); assert.deepEqual(s.workspaces.map(w => w.gone), [false, true])
  const {start} = require('./server.cjs'), here = process.cwd(), m = await start(root, {port: 0}); t.after(async () => { await m.stop(); process.chdir(here) }); const at = {host: `192.168.1.5:${m.port}`, 'x-content-factory': '1'}
  raw.body = JSON.stringify({code: m.code}); const cookie = (await raw(m.port, at, '/code', 'POST')).cookie.split(';')[0]; raw.body = '{"name":"phone"}'
  for (const a of ['addWorkspace', 'dropWorkspace', 'notesFolder']) assert.equal((await raw(m.port, {...at, cookie}, '/' + a, 'POST')).status, 403); raw.body = ''; assert.ok(!fs.existsSync(path.join(path.dirname(root), 'phone')))
})
test('a job in one workspace makes the others wait their turn', () => {
  const box = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-turn-')), here = process.cwd(), shared = {wake: []}, ai = path.join(box, 'ai.cjs'); fs.writeFileSync(ai, 'setTimeout(() => {}, 60000)')
  const W = ['a', 'b'].map(d => { const root = path.join(box, d); execFileSync(process.execPath, [path.join(__dirname, '..', 'bin', 'create.cjs'), root]); const c = JSON.parse(fs.readFileSync(root + '/factory.json')); fs.writeFileSync(root + '/factory.json', JSON.stringify({...c, ai: {order: ['one'], custom: {one: [process.execPath, ai, '{prompt}']}}})); return workspace(root, shared) })
  try { for (const w of W) { w.enter(); w.actions.report() } assert.deepEqual(W.map(w => { w.enter(); return w.state().jobs[0].state }), ['working', 'waiting']) } finally { for (const w of W) w.stop(); process.chdir(here) }
})
test('a workspace made in the dashboard is asked everything the terminal asks', () => {
  const page = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8'), asked = page.slice(page.indexOf('const ASK = ['), page.indexOf('const step = ')), first = fs.readFileSync(path.join(__dirname, '..', 'bin', 'terminal.cjs'), 'utf8')
  const all = [...first.matchAll(/case '(\w+)': (?:\{ )?h\('([^']+\?)'/g)].filter(m => m[1] !== 'dir').map(m => m[2]); assert.equal(all.length, 7)
  assert.deepEqual([...asked.matchAll(/^ {2}\['[^']+', '([^']+)'/gm)].map(m => m[1]), all)
})
test('Instagram works like the other platforms, and each workspace offers what its own files support', async t => {
  const id = `${today}-instagram-aaa`, {root, n, post, state} = await open(t, {platforms: ['threads', 'instagram']}, r => run(r, id)), s = await state()
  assert.equal(s.drafts[0].platform, 'instagram'); await post('approve', {id}); assert.match((await post('posted', {id, url: 'https://www.threads.com/@me/post/abc'})).error, /isn’t from Instagram/)
  assert.equal((await post('posted', {id, url: 'https://www.instagram.com/p/DAbCdEf/'})).status, 200); assert.equal((await post('numbers', {url: 'https://www.instagram.com/p/DAbCdEf/', draft: id, views: '120'})).status, 200); assert.equal((await state()).posts[0].platform, 'instagram')
  const made = await post('addWorkspace', {name: 'older'}), f = path.join(path.dirname(root), 'older', 'skill', 'factory.cjs'); assert.match(await (await fetch(`${n.local}/w/${made.id}/size.js`)).text(), /"instagram":\["Instagram",2200\]/)
  await post('dropWorkspace', {id: made.id}); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(", instagram: 'Instagram'", '')); const {start} = require('./server.cjs'), here = process.cwd(), m = await start(path.dirname(path.dirname(f)), {port: 0}); t.after(async () => { await m.stop(); process.chdir(here) }); assert.doesNotMatch(await (await fetch(`${m.local}/size.js`)).text(), /instagram/)
})
