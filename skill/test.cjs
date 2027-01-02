const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os')
const {spawnSync} = require('node:child_process')
const {csv, standouts, size, post, voice, folder} = require('./factory.cjs')
const box = (cfg = {}) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-skill-')); fs.writeFileSync(d + '/factory.json', JSON.stringify({platforms: ['x'], goal: {start: '2027-01-01'}, ...cfg})); return d }
const run = (d, ...a) => { const r = spawnSync(process.execPath, [path.join(__dirname, 'factory.cjs'), ...a], {cwd: d, encoding: 'utf8'}); return {...r, all: r.stdout + r.stderr} }
const day = (d, date) => run(d, 'today', '--date', date).stdout

test('every plan day has an assignment and the right stage', () => {
  const d = box(), seen = new Set()
  for (let i = 1; i <= 56; i++) { const o = day(d, new Date(Date.UTC(2027, 0, i)).toISOString().slice(0, 10)); assert.match(o, new RegExp(`^Day ${i} of 56: `)); const t = o.match(/^Today: (.+)$/m)[1]; assert.ok(t !== 'undefined'); seen.add(t) }
  assert.equal(seen.size, 32)
  assert.match(day(d, '2026-12-31'), /starts in 1 day,/); assert.match(day(d, '2027-02-26'), /finished/); assert.match(day(d, '2027-02-24'), /Develop the series/)
})
test('goal defaults to 100,000 and shows the gap', () => {
  const d = box(); assert.match(day(d, '2027-01-02'), /100,000 followers on X\. No count yet/)
  fs.writeFileSync(d + '/followers.csv', 'date,platform,followers\n2027-01-01,x,"1,000"\n2027-01-08,X,2000\n2027-01-08,threads,9\n')
  const o = day(d, '2027-01-08'); assert.match(o, /2,000 on 2027-01-08, 98,000 to go, 48 days left/); assert.match(o, /Behind an even pace by 13,143/)
})
const head = 'platform,account,post_url,objective,published_at,observed_at,hours_since_post,views,impressions,replies,follows,clicks,notes'
const row = (i, v, h = 24, p = 'x') => `${p},me,https://e.com/${p}${i},,2027-01-${String(i).padStart(2, '0')}T10:00:00Z,,${h},${v},,,,,"a, ""b"""`
test('compares only like with like', () => {
  const f = path.join(box(), 'r.csv'), get = rows => { fs.writeFileSync(f, [head, ...rows].join('\n')); return standouts(csv(f)) }
  const five = [1, 2, 3, 4, 5].map(i => row(i, 100))
  assert.equal(csv((fs.writeFileSync(f, [head, five[0]].join('\r\n')), f))[0].notes, 'a, "b"')
  assert.equal(get([...five, row(6, 520)])[0].times, 5.2)
  assert.equal(get([...five.slice(1), row(6, 520)]).length, 0, 'four is too few')
  assert.equal(get([...five, row(6, 520, 48)]).length, 0, 'different age')
  assert.equal(get([...five, row(6, 520, 24, 'threads')]).length, 0, 'different platform')
  assert.equal(get([...five, row(6, '')]).length, 0, 'blank is unknown, not zero')
})
test('counts characters the way X does', () => {
  assert.equal(size('a'.repeat(280), 'x'), 280); assert.equal(size('한글', 'x'), 4); assert.equal(size('see https://example.com/a/very/long/path', 'x'), 27); assert.equal(size('👨‍👩‍👧', 'x'), 2); assert.equal(size('It’s “ok” — yes…', 'x'), 17); assert.equal(size('한글', 'threads'), 2)
})
test('reads only the post', () => { assert.equal(post('## Post\nHi\n\n## Heading of mine\nyes\n\n## Visual\nno'), 'Hi\n\n## Heading of mine\nyes'); assert.equal(post('## Post\nHi'), 'Hi') })

// Fake AIs: a small script that answers by job, so the whole flow runs without a real one.
const fake = (d, name, body) => { const f = path.join(d, name + '.cjs'); fs.writeFileSync(f, `const p=process.argv[2],fs=require('fs');const job=/Write this morning/.test(p)?'research':/Decide whether this topic/.test(p)?'fit':/Write one post/.test(p)?'draft':/Choose what today/.test(p)?'pick':/Find out what this person/.test(p)?'learn':/Read the public numbers/.test(p)?'numbers':/Write a short update/.test(p)?'update':/Find true stories/.test(p)?'notes':/Review a post/.test(p)?'critic':/^Fix the post/m.test(p)?'revise':'judge';if(job!=='numbers'&&job!=='update'&&job!=='notes'&&job!=='research'&&job!=='learn'&&job!=='pick'&&!p.includes('TOPIC: ')&&!p.includes('<file name="inputs/topic.md">\\nA topic')||job==='judge'&&!p.includes('<file name="post.md">'))process.exit(9);fs.appendFileSync(${JSON.stringify(d + '/calls')},'${name}:'+job+'\\n');const S=n=>'MUST: true yes, voice yes, clear '+(n>8?'yes':'no')+', fits yes, new yes\\nSTRENGTHS: opening yes, specific yes, payoff yes, reply no, theirs no\\nAUTOMATIC: None';const P='## Post\\nhello there\\n\\n## Visual\\nnone\\n';${body}`); return [process.execPath, f, '{prompt}'] }
const OK = `console.log({pick:'SUBJECT: pricing.\\nFROM: “I raised my rate in March”\\nTOPIC: The raise',research:'## Do this today\\nGo',fit:'FIT\\nyes',draft:P,critic:'fine',revise:P,judge:'VERDICT: PASS\\n'+S(9)}[job])`
const two = (a, b = OK) => { const d = box(); fs.writeFileSync(d + '/factory.json', JSON.stringify({platforms: ['x'], subjects: ['Pricing'], goal: {start: '2027-01-01'}, ai: {order: ['one', 'two'], custom: {one: fake(d, 'one', a), two: fake(d, 'two', b)}}})); fs.mkdirSync(d + '/daily'); fs.writeFileSync(d + '/daily/2027-01-05.md', 'my notes'); return d }
const go = d => run(d, 'draft', 'x', 'A topic', '--date', '2027-01-05'), file = d => fs.readFileSync(d + '/daily/2027-01-05.md', 'utf8'), calls = d => fs.readFileSync(d + '/calls', 'utf8')
test('a good draft passes, is reviewed by the other AI, and keeps your notes', () => {
  const d = two(OK), r = go(d); assert.match(r.all, /PASSED/); assert.ok(file(d).startsWith('my notes')); assert.match(file(d), /Written by one, checked by two/); assert.match(calls(d), /two:critic[\s\S]*two:judge/)
})
test('a pass with a no on a must fails after three rounds', () => { const d = two(OK, OK.replace('S(9)', 'S(8)')); assert.match(go(d).all, /FAILED/); assert.equal(calls(d).match(/judge/g).length, 3) })
test('a post over the limit cannot pass', () => { const d = two(OK.replace('revise:P', `revise:'## Post\\n'+'x'.repeat(281)`)); assert.match(go(d).all, /FAILED/); assert.match(file(d), /281 characters\. The limit is 280/) })
test('a missing fact becomes a question', () => { const d = two(OK.replace('draft:P', `draft:'QUESTION: What did it cost?'`)); assert.match(go(d).all, /What did it cost\?/); assert.doesNotMatch(calls(d), /judge/) })
test('skip stops before writing', () => { const d = two(OK.replace('FIT', 'SKIP')); assert.match(go(d).all, /Not a fit/); assert.doesNotMatch(calls(d), /draft/) })
test('the next AI takes over after a failure or limit', () => { for (const bad of ['process.exit(3)', '', `console.log('You hit your usage limit')`]) { const d = two(bad), r = go(d); assert.match(r.all, /PASSED/); assert.match(file(d), /separate request to the same AI/) } })
test('no verdict is never a pass', () => { const d = two(OK.replace(/judge:.*\}\[/, `judge:'Looks great'}[`), OK.replace(/judge:.*\}\[/, `judge:'Nice'}[`)); assert.match(go(d).all, /UNVERIFIED/) })
test('morning adds a report', () => { const d = two(OK); fs.writeFileSync(d + '/stories.md', 'I raised my rate in March.'); const r = run(d, 'morning', '--date', '2027-01-05'); assert.equal(r.status, 0, r.all); assert.match(file(d), /my notes[\s\S]*Report[\s\S]*Day 5 of 56[\s\S]*### Do this today/) })
test('clear errors', () => {
  const e = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-none-')); assert.match(run(e, 'today').all, /No factory\.json here/)
  const d = box({ai: {order: ['missing']}}); assert.match(go(d).all, /no command for it/); assert.match(run(d, 'draft', 'facebook', 'x').all, /Choose x/); assert.equal(run(d, 'nope').status, 1); assert.match(run(d, 'today', '--date', '2027-02-30').all, /Use a date/)
  assert.match(go(box({ai: {order: ['a'], custom: {a: ['not-a-real-ai', '{prompt}']}}})).all, /isn't installed/)
})

const save = (d, f, t) => (fs.writeFileSync(path.join(d, f), t), f), id = r => r.all.match(/Draft ID: (\S+)/)[1]
const seen = d => { const f = fs.readdirSync(d + '/runs').map(r => d + '/runs/' + r).sort((a, b) => fs.statSync(a).mtimeMs - fs.statSync(b).mtimeMs).at(-1); return fs.readFileSync(f + '/inputs/examples.md', 'utf8') }
test('your edit is shown to the next draft, beside the original', () => {
  const d = two(OK), a = id(go(d)); assert.match(seen(d), /Nothing here yet/)
  assert.match(run(d, 'keep', a, save(d, 'f.txt', 'my own words')).all, /learn from the changes/); go(d)
  assert.match(seen(d), /edited the draft[\s\S]*Draft:\nhello there[\s\S]*Posted:\nmy own words/)
  assert.match(run(d, 'today', '--date', '2027-01-06').all, /Your last 1 draft: 0 posted as written, 1 edited, 0 turned down/)
})
test('every job that writes or reviews gets the examples', () => {
  const see = OK.replace('console.log(', `if(['draft','critic','revise','judge'].includes(job)&&!p.includes('<file name="inputs/examples.md">'))process.exit(8);console.log(`), d = two(see, see); assert.match(go(d).all, /PASSED/); assert.equal(calls(d).split('\n').length, 6)
})
test('an unchanged draft is not a voice sample, and a reason is remembered', () => {
  const d = two(OK), a = id(go(d)); run(d, 'keep', a); go(d); assert.match(seen(d), /not a voice sample/)
  const b = id(go(d)); assert.match(run(d, 'reject', b, 'Too stiff').all, /Saved/); assert.match(fs.readFileSync(d + '/rejections.md', 'utf8'), /Too stiff \(The draft began "hello there"\)/)
  go(d); assert.equal(seen(d).match(/^### /gm).length, 1, 'rejected drafts are not examples to follow')
})
test('results follow a link added later, and good posts come first', () => {
  const d = two(OK); fs.writeFileSync(d + '/results.csv', [head, ...[1, 2, 3, 4, 5].map(i => row(i, 100)), row(6, 400)].join('\n'))
  run(d, 'keep', 'x', save(d, 'a.txt', 'the hit'), '--url', 'https://e.com/x6?s=20'); for (let i = 0; i < 9; i++) run(d, 'keep', 'x', save(d, 'b.txt', 'newer ' + i))
  const a = id(go(d)); assert.match(seen(d), /^### [^#]*4\.0× their usual views at 24 hours[^#]*the hit/); assert.equal(seen(d).match(/^### /gm).length, 8)
  run(d, 'keep', a, save(d, 'c.txt', 'edited')); assert.match(run(d, 'keep', a, '--url', 'https://e.com/x3').all, /Link added/); go(d); assert.match(seen(d), /Posted:\nedited/)
})
test('keep and reject refuse what they cannot place', () => {
  const d = two(OK); for (const a of [['keep', '../x'], ['keep', '2027-01-01-x-abc'], ['keep', 'x'], ['reject', '2027-01-01-x-abc', 'no']]) assert.equal(run(d, ...a).status, 1); const a = id(go(d)); assert.match(run(d, 'reject', a).all, /Give the reason/); assert.ok(!fs.existsSync(d + '/examples.jsonl'))
})

const pair = (id, ai, final) => JSON.stringify({draft: id, platform: 'x', date: '2027-01-01', topic: 't', ai, final}) + '\n'
const teach = (...l) => { const d = two(OK.replace('}[job]', `,learn:${JSON.stringify(l.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join('\n'))}}[job]`)); fs.writeFileSync(d + '/examples.jsonl', pair('a1', 'One. What about you?', 'One.') + pair('a2', 'Two. Agree or not?', 'Two. Fine.')); return d }
const both = [{draft: 'a1', cut: 'What about you?'}, {draft: 'a2', cut: 'Agree or not?', added: 'Fine.'}], inputs = d => fs.readFileSync(d + '/runs/' + fs.readdirSync(d + '/runs').find(r => /-x-/.test(r)) + '/inputs/lessons.md', 'utf8')
test('a repeated edit becomes a lesson, used only after a yes', () => {
  const d = teach({when: 'X stories', do: 'End without a question', evidence: both}); assert.match(run(d, 'learn').all, /1\. X stories: End without a question\. _Seen in 2 edits/)
  go(d); assert.match(inputs(d), /Nothing here yet/); fs.rmSync(d + '/runs', {recursive: true}); run(d, 'approve', '1'); go(d); assert.equal(inputs(d), '- X stories: End without a question.')
  run(d, 'learn'); assert.equal(fs.readFileSync(d + '/lessons.md', 'utf8').match(/^- \[/gm).length, 2); run(d, 'decline', '2'); assert.match(fs.readFileSync(d + '/lessons.md', 'utf8'), /- \[x\] 1\.[\s\S]*- \[-\] 2\./); assert.equal(run(d, 'approve', '9').status, 1)
})
test('made-up or one-off evidence is thrown out', () => {
  for (const evidence of [[both[0]], [both[0], both[0]], [both[0], {draft: 'a2', cut: 'not in it'}], [both[0], {draft: 'a2', cut: 'Two.'}], [both[0], {draft: 'zz', cut: 'x y'}], [{reason: 'never said this'}]]) { const d = teach({when: 'All', do: 'Do it', evidence}); assert.match(run(d, 'learn').all, /Nothing held up/); assert.ok(!fs.existsSync(d + '/lessons.md')) }
  const d = teach({when: 'All posts', do: 'No slogans', evidence: [{reason: 'Never use slogans'}]}); fs.writeFileSync(d + '/rejections.md', '- Never use slogans'); assert.match(run(d, 'learn').all, /your reason/)
  assert.match(run(teach('NONE'), 'learn').all, /No change repeats/); assert.match(run(two(OK), 'learn').all, /at least two/)
})

test('voice is measured against real samples', () => {
  const real = ["It broke. I'm fine.", "She called twice. That's my mother.", "I said no. He's still talking."]
  assert.match(voice('Nope', real.slice(1)), /Only 2 samples/)
  const bad = voice('In conclusion, working for yourself is ultimately a journey that teaches everyone the value of patience, and what do you think about it?', real)
  assert.match(bad, /longest sentence: 23\. In the samples: 2 to 3\. OUTSIDE/); assert.match(bad, /Uses a question\. None of the 3/); assert.match(bad, /Has no contraction/)
  assert.doesNotMatch(voice("He paid late. I'm not mad.", real), /OUTSIDE|Uses|Has no/)
})
test('reviewers get the measurement, from numbered samples and own posts', () => {
  const see = OK.replace('console.log(', `if(['critic','revise','judge'].includes(job)&&!/voice-check.md">\\nMeasured against 3 posts/.test(p))process.exit(8);console.log(`), d = two(see, see)
  fs.writeFileSync(d + '/voice.md', '# My voice\n\n1. First one here.\nSecond line.\n2. Another one.\n3.\n\nA sentence I rejected and my correction:\n'); run(d, 'keep', 'x', save(d, 'o.txt', 'my own post')); assert.match(go(d).all, /PASSED/)
})

const auto = (d, date, p = 'x') => { fs.writeFileSync(d + '/stories.md', "- Then I raised my rate in March. Two left."); return run(d, 'draft', p, '--date', date) }
test('the plan decides the type of post for every day', () => {
  const want = {1: 'Introduction', 2: 'Story', 3: 'Tutorial', 4: 'Trend', 5: 'Invitation', 6: 'Story', 7: 'Introduction', 8: 'List', 9: 'Ranking', 10: 'Wrong instruction', 11: 'Quote', 12: 'Costly mistake', 13: 'Before and after', 14: 'Story', 15: 'Second version', 16: 'Second version', 17: 'Winning format again', 19: 'Winning format again', 20: 'Reader question', 21: 'Tutorial', 24: 'Tutorial', 28: 'Trend', 29: 'Story', 23: 'Winning format again', 25: 'Own post again', 27: 'Introduction', 30: 'Honest recap', 31: 'Winning format again', 55: 'Winning format again', 56: 'Honest recap'}
  const d = box(); for (const [n, t] of Object.entries(want)) assert.match(day(d, new Date(Date.UTC(2027, 0, +n)).toISOString().slice(0, 10)), new RegExp(`^Post type: ${t}$`, 'm'), 'day ' + n)
})
test('draft without a topic follows the plan, and a second one differs', () => {
  const see = OK.replace('console.log(', `if(['pick','fit','draft','critic','revise','judge'].includes(job)&&!/post-type.md">\\n(List|Question)/.test(p))process.exit(8);console.log(`), d = two(see, see)
  const r = auto(d, '2027-01-08'); assert.match(r.all, /type: List[\s\S]*PASSED/); assert.match(fs.readFileSync(d + '/daily/2027-01-08.md', 'utf8'), /Today's post type: List[\s\S]*Topic: The raise/)
  assert.match(auto(d, '2027-01-08').all, /type: Question[\s\S]*PASSED/)
})
test('a workspace without a start date still gets a planned draft', () => {
  const d = two(OK, OK), f = d + '/factory.json'; for (const start of ['', undefined]) { fs.writeFileSync(f, JSON.stringify({...JSON.parse(fs.readFileSync(f)), goal: {start}})); assert.match(auto(d, '2027-01-08').all, /type: (Story|Tutorial|Trend)[\s\S]*PASSED/) }
})
test('a topic outside their subjects or not from their words is refused', () => {
  for (const bad of [OK.replace('SUBJECT: pricing', 'SUBJECT: Crypto'), OK.replace('I raised my rate in March', 'I doubled my rate in June')]) assert.match(auto(two(bad, bad), '2027-01-09').all, /No AI could finish "pick"/)
  const d = two(OK.replace(/pick:'.*?',research/, `pick:'QUESTION: What do you rank?',research`)); assert.match(auto(d, '2027-01-09').all, /Needs an answer first: What do you rank/); assert.doesNotMatch(calls(d), /draft/)
  assert.match(auto(box(), '2027-01-09').all, /Add your subjects/)
})
test('morning also drafts the day for each platform', () => { const d = two(OK); fs.writeFileSync(d + '/stories.md', 'I raised my rate in March.'); assert.match(run(d, 'morning', '--date', '2027-01-09').all, /type: Ranking[\s\S]*PASSED/) })

test('a failed draft shows the one question that would fix it', () => {
  const thin = a => { const s = OK.replace("judge:'VERDICT: PASS\\n'+S(9)", `judge:'VERDICT: FAIL\\n'+S(6)+'\\nASK: ${a}'`); assert.notEqual(s, OK); return two(s, s) }
  const d = thin('What did it cost?'); assert.match(go(d).all, /FAILED[\s\S]*answer: What did it cost/); assert.match(file(d), /To make this work, answer: What did it cost/)
  assert.doesNotMatch(go(thin('None')).all, /To make this work/)
})

test('a topic the person chose is never held to the type planned for that day', () => {
  const see = OK.replace('console.log(', `if(['fit','draft','critic','revise','judge'].includes(job)&&/Post type:|Before and after|before and after, with dates|Today's post type/i.test(p))process.exit(8);console.log(`), d = two(see, see)
  fs.writeFileSync(d + '/daily/2027-01-13.md', "# 2027-01-13\n\nDay 13 of 56: Try different formats\nPost type: Before and after\nToday: Show a before and after, with dates.\n\nToday's post type: Before and after\n\nmy notes\n")
  assert.match(run(d, 'draft', 'x', 'A topic', '--date', '2027-01-13').all, /PASSED/)
  const [r] = fs.readdirSync(d + '/runs'); assert.match(fs.readFileSync(`${d}/runs/${r}/inputs/notes.md`, 'utf8'), /my notes/)
})

test('the checks decide, not the word PASS', () => {
  const {verdictOf} = require('./factory.cjs'), j = (m = 'yes', s = 'yes, specific yes, payoff yes, reply no, theirs no', a = 'None', v = 'PASS') => `VERDICT: ${v}\nMUST: true yes, voice ${m}, clear yes, fits yes, new yes\nSTRENGTHS: opening ${s}\nAUTOMATIC: ${a}`, is = (...a) => verdictOf(j(...a), 'hi', 'x')
  assert.equal(is(), 'PASSED'); assert.equal(is('no'), 'FAILED'); assert.equal(is('yes', 'yes, specific yes, payoff no, reply no, theirs no'), 'FAILED'); assert.equal(is('yes', undefined, 'Reads like an email'), 'FAILED'); assert.equal(is('yes', undefined, undefined, 'FAIL'), 'FAILED')
  assert.equal(verdictOf('VERDICT: PASS\nMUST: true yes', 'hi', 'x'), 'UNVERIFIED'); assert.equal(verdictOf(j(), 'x'.repeat(281), 'x'), 'FAILED')
})
const withGrok = (say, more = {}) => { const d = box(), f = path.join(d, 'g.cjs'); fs.writeFileSync(f, `const p=process.argv[2];require('fs').appendFileSync(${JSON.stringify(d + '/calls')},(/Write this morning/.test(p)?'research':/Read the public/.test(p)?'numbers':'other')+' '+process.argv[3]+'\\n');if(/Read the public/.test(p))console.log(${JSON.stringify(say)});else process.exit(1)`); const cmd = n => [process.execPath, f, '{prompt}', n]; fs.writeFileSync(d + '/factory.json', JSON.stringify({platforms: ['x'], subjects: ['Pricing'], accounts: {x: '@Me'}, goal: {start: '2027-01-01'}, ai: {order: ['one', 'grok'], custom: {one: cmd('one'), grok: cmd('grok')}, jobs: {numbers: ['one']}}, ...more})); return d }
const idAt = ms => String((BigInt(Date.now() - ms) - 1288834974657n) << 22n), H = 36e5
test('numbers from X are checked before they are saved', () => {
  const fresh = idAt(24 * H), old = idAt(200 * H), u = (i, w = 'me') => `https://x.com/${w}/status/${i}`
  const d = withGrok('Here: ' + JSON.stringify({followers: 744, posts: [{url: u(fresh) + '?s=20', topic: '=A post, about "it"', views: 451, replies: 22}, {url: u(old), topic: 'Old', views: 5}, {url: u(idAt(9 * H), 'other'), views: 9}, {url: u(idAt(-9 * H)), views: 9}, {url: u(idAt(30 * H)), views: 'many'}]}))
  assert.match(run(d, 'numbers').all, /Added 2 readings from X\. 744 followers/); const r = csv(d + '/results.csv'); assert.deepEqual(r.map(x => x.views), ['451', '5']); assert.equal(Math.round(r[0].hours_since_post), 24); assert.match(r[0].notes, /^A post, about "it"\. Public count/); assert.equal(r[1].replies, '')
  assert.match(run(d, 'numbers').all, /Added 0 readings/); assert.equal(csv(d + '/followers.csv').length, 1)
  assert.match(run(withGrok('UNAVAILABLE'), 'numbers').all, /unusable answer/); assert.match(run(withGrok('', {accounts: {}}), 'numbers').all, /Add your X name/)
})
test('Grok researches first, unless the person chose otherwise', () => {
  const first = d => { run(d, 'morning', '--date', '2027-01-05'); return fs.readFileSync(d + '/calls', 'utf8').match(/research (\w+)/)[1] }, d = withGrok('UNAVAILABLE'), set = (d, f) => { const c = JSON.parse(fs.readFileSync(d + '/factory.json')); f(c); fs.writeFileSync(d + '/factory.json', JSON.stringify(c)); return d }
  assert.equal(first(d), 'grok'); assert.equal(first(set(withGrok('UNAVAILABLE'), c => { c.ai.jobs.research = ['one'] })), 'one'); assert.equal(first(withGrok('UNAVAILABLE', {platforms: ['linkedin']})), 'one')
})
test('stories come from notes only when the words are really there, and only after a yes', () => {
  const d = two(OK), n = path.join(d, 'vault'), c = JSON.parse(fs.readFileSync(d + '/factory.json')), bot = `const q=(note,quote)=>JSON.stringify({note,quote,subject:'pricing'});if(job==='notes'){if(/secret-dir/.test(p))process.exit(7);console.log([q('note-1.md','I raised my rate and two clients left'),q('note-1.md','I made a million dollars last year')].join('\\n'))}`
  fs.mkdirSync(n + '/.obsidian', {recursive: true}); fs.writeFileSync(n + '/.obsidian/x.md', 'secret-dir'); fs.writeFileSync(n + '/March.md', '# March\nI raised my rate\nand two clients left. Hm.'); const was = fs.readFileSync(n + '/March.md', 'utf8')
  assert.match(run(d, 'notes').all, /Choose a notes folder/); fs.writeFileSync(d + '/factory.json', JSON.stringify({...c, notes: [n], ai: {order: ['one'], custom: {one: fake(d, 'one', bot)}}}))
  const r = run(d, 'notes').all; assert.match(r, /Found 1\./); assert.doesNotMatch(r, /million/); assert.ok(!fs.existsSync(d + '/stories.md')); assert.match(run(d, 'notes').all, /No new or changed/)
  assert.match(run(d, 'yes', '1').all, /Added/); assert.match(fs.readFileSync(d + '/stories.md', 'utf8'), /^- I raised my rate and two clients left \(From my notes: March\.md\)$/m); assert.equal(run(d, 'yes', '1').status, 1); assert.equal(fs.readFileSync(n + '/March.md', 'utf8'), was)
  assert.throws(() => folder(os.homedir()), /not the whole computer/); assert.throws(() => folder('/no/such/place'), /no folder/); assert.throws(() => folder('notes'), /full path/)
})
test('a long history still fits in one command', () => { const d = two(OK); for (const f of ['voice.md', 'stories.md', 'rejections.md']) fs.writeFileSync(path.join(d, f), '한글 이야기 '.repeat(6000)); assert.match(go(d).all, /PASSED/) })

test('an update sees the report but not the drafts', () => {
  const d = two(OK.replace('}[job]', `,update:/THE REPORT/.test(p)&&!/OLD DRAFT/.test(p)?'## Do this next\\nAnswer Ann':''}[job]`)); fs.writeFileSync(d + '/daily/2027-01-05.md', '# d\n\n## 08:00 Report\n\nTHE REPORT\n\n## 08:10 X draft: PASSED\n\nOLD DRAFT\n')
  const r = run(d, 'update', '--date', '2027-01-05'); assert.equal(r.status, 0, r.all); assert.match(file(d), /OLD DRAFT[\s\S]*## \d\d:\d\d Update\n\n### Do this next\nAnswer Ann/)
})
test('more than one draft a day, each a different type, and chosen sources are passed on', () => {
  const d = two(OK.replace('console.log(', `if(job==='research'&&!/Sources to search: Reddit; YouTube/.test(p))process.exit(8);console.log(`)), c = JSON.parse(fs.readFileSync(d + '/factory.json')); fs.writeFileSync(d + '/factory.json', JSON.stringify({...c, perDay: {x: 2}, sources: ['Reddit', 'YouTube']})); fs.writeFileSync(d + '/stories.md', 'I raised my rate in March.')
  assert.match(run(d, 'morning', '--date', '2027-01-08').all, /type: List[\s\S]*PASSED[\s\S]*type: Question[\s\S]*PASSED/)
})
test('the X check reports each reply once, and only real, recent ones from other people', () => {
  const u = (w, ms) => `https://x.com/${w}/status/${idAt(ms)}`, reply = (url, text) => ({url, text, about: 'pricing', type: 'Add a number', reply: 'Yes.', other: 'It does.', otherType: 'One line'}), watch = d => run(d, 'watch', '--date', '2027-01-05').all
  const got = {posts: [{url: u('me', 24 * H), topic: 'P', views: 9, replies: 1}], replies: [reply(u('ann', H), '## Does it\nwork?'), reply(u('Me', H), 'mine'), reply(u('old', 90 * H), 'stale'), reply('https://evil.example/a/status/1234567890123456', 'bad'), reply(u('blank', H), ' ')]}
  const d = withGrok('x'), f = d + '/g.cjs'; fs.writeFileSync(f, `console.log(${JSON.stringify(JSON.stringify(got))})`)
  assert.match(watch(d), /Found 1 new reply\./); assert.match(file(d), /Check\n\n### Replies to answer\n\n#### Does it work\?\n\nWho: @ann\nWhy now: A reply on your post about pricing\nLink: https:\/\/x\.com\/ann\/status\/\d+\nReply type: Add a number\nReply: Yes\.\nOther type: One line\nOther reply: It does\./); assert.doesNotMatch(file(d), /mine|evil|stale/)
  const was = file(d); assert.match(watch(d), /Nothing new/); assert.equal(file(d), was)
  fs.writeFileSync(d + '/results.csv', [head, ...[1, 2, 3, 4, 5].map(i => `x,me,https://x.com/me/status/${idAt((60 + i) * H)},,,,24,100,,,,,`), `x,me,${u('me', 30 * H)},,,,24,520,,,,,`].join('\n')); assert.match(watch(d), /1 post doing well/); assert.match(file(d), /5\.2× your usual/); assert.match(watch(d), /Nothing new/)
  fs.writeFileSync(f, "console.log('UNAVAILABLE')"); assert.equal(run(d, 'watch').status, 1)
})

const deck = n => Array.from({length: n}, (_, i) => `### ${i + 1}. Head\nText.`).join('\n'), withDeck = n => `const D='## Post\\nhello there\\n\\n## Slides\\n'+${JSON.stringify(deck(n))}+'\\n\\n## Opening\\nThe Receipt';` + OK.replace('draft:P', 'draft:D').replace('revise:P', 'revise:D')
test('a carousel is written, reviewed and counted, and an ordinary draft never sees the format', () => {
  const d = two(withDeck(8)), r = run(d, 'draft', 'linkedin', 'A topic', '--carousel', '--date', '2027-01-05'); assert.match(r.all, /PASSED/); const dir = `${d}/runs/${id(r)}`
  assert.ok(fs.existsSync(dir + '/inputs/format.md')); assert.match(file(d), /### Slides\n#### 1\. Head/)
  const {slides} = require('./factory.cjs'); assert.deepEqual(slides(fs.readFileSync(dir + '/post.md', 'utf8'))[0], {head: 'Head', text: 'Text.'}); assert.deepEqual(slides('## Slides\n### 2.5 hours\nx')[0].head, '2.5 hours')
  assert.match(run(two(withDeck(4)), 'draft', 'linkedin', 'A topic', '--carousel').all, /FAILED/); assert.match(run(two(OK), 'draft', 'linkedin', 'A topic', '--carousel').all, /No AI could finish "draft"/)
  assert.ok(!fs.existsSync(`${two(OK) && d}/runs/${id(run(d, 'draft', 'x', 'A topic'))}/inputs/format.md`))
})
const PROMPT = "const p=process.argv[2];", solo = (body, more = {}) => { const d = box({...more, ai: {order: ['one'], custom: {one: [process.execPath, 'one.cjs', '{prompt}']}}}); fs.writeFileSync(d + '/one.cjs', PROMPT + body); const c = JSON.parse(fs.readFileSync(d + '/factory.json')); c.ai.custom.one[1] = d + '/one.cjs'; fs.writeFileSync(d + '/factory.json', JSON.stringify(c)); return d }
test('a review keeps only what the numbers agree with, and the next draft sees which openings did well', () => {
  const views = [900, 800, 700, 100, 90, 80, 70, 60, 50], say = {posts: views.map((_, i) => ({n: i + 1, opening: i < 3 ? 'the receipt' : i < 6 ? 'Story Cold Open' : 'Nonsense', format: 'Story'})), more: [{do: 'Show proof.', saw: 'x', posts: [1, 2, 3]}, {do: 'Wrong way.', posts: [7, 8, 9]}, {do: 'Too few.', posts: [1, 2]}], stop: [{do: 'Fewer of these.', posts: [7, 8, 9]}, {do: 'Not low.', posts: [1, 2, 3]}], next: 'Try one.'}
  const d = solo(`console.log(${JSON.stringify(JSON.stringify(say))})`), rows = n => fs.writeFileSync(d + '/results.csv', [head, ...views.slice(0, n).map((v, i) => `x,me,https://e.com/${i},,2027-01-${20 - i}T10:00:00Z,,30,${v},,1,,,"Words ${i}"`)].join('\n'))
  rows(5); assert.match(run(d, 'review', 'x').all, /at least 6 X posts/); rows(9); const o = run(d, 'review', 'x').all
  assert.match(o, /Reviewed 9 X posts/); assert.match(o, /An early look/); assert.match(o, /Show proof/); assert.match(o, /Fewer of these/); assert.doesNotMatch(o, /Wrong way|Too few\.|Not low|Nonsense/); assert.match(o, /The Receipt: 8\.9× your typical post, 3 posts/)
  fs.writeFileSync(d + '/one.cjs', PROMPT + `if(/Write one post/.test(p)&&!/The Receipt: 8\\.9× their typical post, from 3 posts/.test(p))process.exit(8);console.log(/Decide whether this topic/.test(p)?'FIT':/Write one post|^Fix the post/m.test(p)?'## Post\\nhi':'VERDICT: PASS\\nMUST: true yes, voice yes, clear yes, fits yes, new yes\\nSTRENGTHS: opening yes, specific yes, payoff yes, reply no, theirs no\\nAUTOMATIC: None')`); assert.match(run(d, 'draft', 'x', 'A topic').all, /PASSED/)
})
test('a longer piece gives only words that are in it', () => {
  const quote = 'I raised my rate and two of nine clients left', d = solo(`console.log(${JSON.stringify([{title: 'Real', quote, opening: 'The Receipt'}, {title: 'Fake', quote: 'words that are not in the piece at all'}].map(o => JSON.stringify(o)).join('\n'))})`)
  fs.writeFileSync(d + '/p.md', `# Talk\n${quote}.\n${'More words follow here. '.repeat(30)}`); const o = run(d, 'repurpose', 'p.md').all; assert.match(o, /Found 1 post\. That is thin/); assert.doesNotMatch(o, /Fake/); assert.equal(JSON.parse(fs.readFileSync(`${d}/runs/${o.match(/Ideas ID: (\S+)/)[1]}/ideas.json`)).ideas[0].opening, 'The Receipt')
  fs.writeFileSync(d + '/s.md', 'Too short.'); assert.match(run(d, 'repurpose', 's.md').all, /Use draft instead/)
})
test('a profile is scored out of what could be seen, and a made-up number is thrown out', () => {
  const ids = [...fs.readFileSync(path.join(__dirname, 'profile.md'), 'utf8').matchAll(/^- (\w+) \((\d+)\)/gm)]; assert.equal(ids.reduce((n, m) => n + +m[2], 0), 100)
  const got = {items: ids.map(m => ({id: m[1], score: ['photo', 'banner'].includes(m[1]) ? null : 2, why: 'w', fix: 'f'})), headlines: ['I help 14 cafes', 'I help 900 cafes', 'x'.repeat(221)], about: 'Plain words.'}, d = solo(`console.log(${JSON.stringify(JSON.stringify(got))})`)
  fs.writeFileSync(d + '/me.txt', 'Dana, bookkeeper for 14 cafes. '.repeat(10)); const o = run(d, 'profile', 'me.txt').all; assert.match(o, /20 of 88 points\. 12 points weren't scored/); assert.match(o, /14 cafes/); assert.doesNotMatch(o, /900|xxx/); run(d, 'profile', 'me.txt'); assert.equal(JSON.parse(fs.readFileSync(d + '/linkedin-profile.json')).was.score, 20)
})

const SRC = require('./sources.cjs'), NOW = Date.parse('2027-01-20T12:00:00Z')
test('a source is an address to read or a place to search, and never a private address', () => {
  assert.equal(SRC.address('github.com/openai/codex'), 'https://api.github.com/repos/openai/codex/releases/latest'); assert.equal(SRC.address('latent.space'), 'https://latent.space/'); assert.equal(SRC.address('Product Hunt'), 'https://www.producthunt.com/feed')
  for (const s of ['Reddit', 'GitHub releases', 'localhost:4747', 'http://192.168.1.1/x', 'https://10.0.0.1', 'https://nas.local/feed', 'https://me:pw@e.com']) assert.equal(SRC.address(s), '', s)
})
test('reads both kinds of feed', () => {
  const [a] = SRC.entries('<rss><channel><title>No</title><item><title><![CDATA[Rates & <b>you</b>]]></title><link>https://e.com/a</link><pubDate>Tue, 19 Jan 2027 10:00:00 GMT</pubDate><description>&lt;p&gt;Hi&lt;/p&gt;</description></item></channel></rss>', 'https://e.com')
  assert.deepEqual([a.title, a.url, a.text, new Date(a.at).toISOString()], ['Rates & you', 'https://e.com/a', 'Hi', '2027-01-19T10:00:00.000Z'])
  const [b] = SRC.entries('<feed><entry><title>B</title><link rel="self" href="/no"/><link rel="alternate" href="/b"/><updated>2027-01-19T10:00:00Z</updated></entry></feed>', 'https://e.com/x'); assert.equal(b.url, 'https://e.com/b')
  assert.ok(SRC.isFeed('<?xml version="1.0"?><!-- hi --><rss>')); assert.ok(!SRC.isFeed('<!doctype html><html>'))
})
test('a search result needs a public link and a date in the last two weeks', () => {
  const item = (url, date) => ({title: 't', url, date, finding: 'f'}), [s] = SRC.searched(JSON.stringify({sources: [{name: 'Reddit', items: [item('https://e.com/a', '2027-01-19'), item('https://e.com/old', '2026-12-01'), item('https://e.com/no'), item('http://localhost/x', '2027-01-19'), item('https://e.com/later', '2027-03-01')]}]}), NOW)
  assert.deepEqual(s.items.map(i => i.url), ['https://e.com/a']); assert.equal(SRC.searched('sorry', NOW), null)
})
test('broken links are marked, and reading without a working, recent link is left out', async () => {
  const item = (t, date, url) => `### ${t}\nDate: ${date}\nLink: ${url}\n\n`, text = `## Do this today\nGo\n\n## Worth reading\n${item('Good', '2027-01-19', 'https://e.com/a')}${item('Dead', '2027-01-19', 'https://e.com/dead')}${item('Old', '2026-11-01', 'https://e.com/b')}## Worth posting about\n### T\nLink: https://e.com/dead\n`
  const r = await SRC.checked(text, NOW, async u => u.endsWith('dead')); assert.match(r.text, /### Good/); assert.doesNotMatch(r.text, /### (Dead|Old)/); assert.match(r.text, /### T\nBroken link: https:\/\/e\.com\/dead/); assert.deepEqual([r.links, r.bad, r.left], [3, 1, 2])
  assert.match((await SRC.checked('## Tools to try\n### T\nLink: https://e.com/dead\n\n## Follow up\nx', NOW, async () => true)).text, /^## Tools to try\nNothing held up today\.\n\n## Follow up/)
  const off = await SRC.checked(text, NOW, async () => true); assert.ok(off.offline); assert.equal(off.text, text, 'no connection is not three broken links')
})
test('the report is given what the sources said, and still runs when that search fails', () => {
  const found = JSON.stringify({sources: [{name: 'Reddit', items: [{title: 'A real question', url: 'https://e.com/q', date: new Date().toISOString().slice(0, 10), finding: 'f'}]}]}), go = say => {
    const d = two(`if(job==='research')fs.writeFileSync('../../seen',p);` + OK), f = d + '/one.cjs', c = JSON.parse(fs.readFileSync(d + '/factory.json'))
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('if(job!==', () => `if(/Search the places in/.test(p)){${say};process.exit(0)}if(job!==`)); fs.writeFileSync(d + '/factory.json', JSON.stringify({...c, sources: ['Reddit', 'X'], ai: {...c.ai, order: ['one']}}))
    const r = run(d, 'morning', '--date', '2027-01-05'); return [r.all, fs.readFileSync(d + '/seen', 'utf8')]
  }
  const [a, seen] = go(`console.log(${JSON.stringify(found)})`); assert.match(a, /sources: one/); assert.match(seen, /Searched by one[\s\S]*A real question\. https:\/\/e\.com\/q/)
  const [b, none] = go('process.exit(1)'); assert.match(b, /Could not search Reddit separately[\s\S]*research: one/); assert.match(none, /Not searched yet\s+Reddit\. Search these yourself/)
})

const REPORT = '## 08:00 Report\n\n### Do this today\nGo\n\n### Worth teaching\n#### Sort your invoices\nSubject: taxes\nSteps: Open the sheet and press the new sort button.\nLink: https://e.com/how\n\n### Conversations to join\n#### Private\nx'
test('a tutorial comes from the report, not from their own stories', () => {
  const pick = (subject, from) => OK.replace(/pick:'.*?',research/, `pick:'SUBJECT: ${subject}\\nFROM: ${from}\\nTOPIC: Sorting\\nLINK: https://e.com/how',research`), make = (body, report = REPORT) => { const d = two(body, body), c = JSON.parse(fs.readFileSync(d + '/factory.json')); fs.writeFileSync(d + '/factory.json', JSON.stringify({...c, subjects: ['pricing', 'taxes', 'hiring', 'tools']})); fs.writeFileSync(d + '/daily/2027-01-08.md', report); fs.writeFileSync(d + '/stories.md', '- I raised my rate in March.'); return [run(d, 'draft', 'x', '--type', 'Tutorial', '--date', '2027-01-09').all, d] }
  const [good, d] = make(pick('taxes', 'Open the sheet and press the new sort button')); assert.match(good, /type: Tutorial\. Choosing a topic from the report\.[\s\S]*PASSED/)
  const dir = d + '/runs/' + fs.readdirSync(d + '/runs').find(r => /-x-/.test(r)), found = fs.readFileSync(dir + '/inputs/found.md', 'utf8'); assert.match(found, /Sort your invoices/); assert.doesNotMatch(found, /Private/)
  assert.match(make(pick('taxes', 'I raised my rate in March'))[0], /No AI could finish "pick"/); assert.match(make(pick('taxes', 'x y z w'), 'nothing')[0], /needs a report from the last three days/)
  assert.match(run(d, 'draft', 'x', '--type', 'Poem').all, /Choose one of: Introduction/)
})
test('subjects take turns, and earlier drafts are listed so they are not told again', () => {
  const d = two(OK), c = JSON.parse(fs.readFileSync(d + '/factory.json')); fs.writeFileSync(d + '/factory.json', JSON.stringify({...c, subjects: ['pricing', 'taxes', 'hiring']})); auto(d, '2027-01-08'); auto(d, '2027-01-08')
  const last = fs.readdirSync(d + '/runs').map(r => d + '/runs/' + r).sort((a, b) => fs.statSync(a).mtimeMs - fs.statSync(b).mtimeMs).at(-1)
  assert.match(fs.readFileSync(last + '/inputs/profile.md', 'utf8'), /Longest since a post, first: taxes; hiring; pricing/); assert.match(fs.readFileSync(last + '/inputs/used.md', 'utf8'), /2027-01-08, X, pricing, waiting: hello there/)
})
const scout = (d, o, extra = '') => { const f = d + '/one.cjs'; fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/(if\(\/Choose the best.*?)?if\(job!==/, () => `if(/Choose the best places/.test(p)){fs.writeFileSync('../../asked',p);console.log(${JSON.stringify(JSON.stringify(o))});process.exit(0)}if(/Search the places in/.test(p)){console.log(${JSON.stringify(extra || '{"sources":[]}')});process.exit(0)}if(job!==`)) }
const nurse = (o, {body = OK, set = {}, extra} = {}) => { const d = two(body), c = JSON.parse(fs.readFileSync(d + '/factory.json')); scout(d, o, extra); fs.writeFileSync(d + '/factory.json', JSON.stringify({...c, subjects: ['Night shift nursing'], reader: 'Nurses', sources: ['Mine'], ai: {...c.ai, order: ['one']}, ...set})); return d }
const look = d => JSON.parse(fs.readFileSync(d + '/places.json')), at = (d, date) => run(d, 'report', '--date', date).all, names = d => look(d).places.map(p => p.place)
test('places are found for their own subjects, and reviewed weekly without touching the ones they chose', () => {
  const d = nurse({places: ['r/nursing', 'Allnurses', 'Mine', 'a, b'].map(place => ({place, why: 'w'}))}); assert.match(at(d, '2027-01-05'), /best places[\s\S]*r\/nursing/); assert.deepEqual(names(d), ['r/nursing', 'Allnurses']); assert.match(fs.readFileSync(d + '/asked', 'utf8'), /Night shift nursing[\s\S]*Nurses/)
  assert.deepEqual(JSON.parse(fs.readFileSync(d + '/factory.json')).sources, ['Mine']); assert.doesNotMatch(at(d, '2027-01-08'), /best places/)
  scout(d, {places: [{place: 'Nurse Forum', why: 'w'}], dropped: [{place: 'r/nursing', why: 'quiet'}]}); assert.match(at(d, '2027-01-12'), /best places/); assert.deepEqual(names(d), ['r/nursing', 'Allnurses', 'Nurse Forum'], 'two weeks to prove itself')
})
test('a place that gives little is replaced, and one they removed never returns', () => {
  const today = new Date().toISOString().slice(0, 10), link = 'https://e.com/q', d = nurse({places: [{place: 'Good', why: 'w'}, {place: 'New', why: 'w'}, {place: 'Hated', why: 'w'}], dropped: [{place: 'Poor', why: 'quiet'}]}, {body: OK.replace("Go'", `Go\\n${link}'`), extra: JSON.stringify({sources: [{name: 'Good', items: [{title: 't', url: link, date: today, finding: 'f'}]}]})})
  fs.writeFileSync(d + '/places.json', JSON.stringify({about: 'Night shift nursing|Nurses', at: '2026-01-01', places: ['Good', 'Poor'].map(place => ({place, why: 'w', since: '2026-01-01'})), dropped: [{place: 'Hated', by: 'you', why: 'x'}], runs: [], other: {}}))
  at(d, today); assert.deepEqual(names(d), ['Good', 'New']); assert.equal(look(d).dropped.at(-1).why, 'quiet'); assert.deepEqual(look(d).runs[0].seen.Good, [1, [link]])
  fs.writeFileSync(d + '/places.json', JSON.stringify({...look(d), at: '2026-01-01', places: [{place: 'Good', why: 'w', since: '2026-01-01'}]})); at(d, today); assert.match(fs.readFileSync(d + '/asked', 'utf8'), /Good \(since 2026-01-01\): checked 1 times, 1 offered, 1 in the report, 0 opened/)
})
