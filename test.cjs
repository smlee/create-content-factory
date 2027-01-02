const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const cwd=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'cf-test-'))
const run=(...args)=>execFileSync(process.execPath,[path.join(__dirname,'bin/create.cjs'),...args],{cwd,stdio:'pipe'})
const read=file=>fs.readFileSync(path.join(cwd,file),'utf8')
test('default channels and exact date',()=>{
 run('blog','--date','2026-12-23')
 const doc=read('blog/daily/2026-12-23.md')
 assert.match(doc,/Wednesday, December 23, 2026/)
 assert.deepEqual(doc.match(/^### .+$/gm),['### X','### LinkedIn','### Threads'])
})
test('custom channels, add a day and protect edits',()=>{
 run('mine','--platforms','threads,x','--date','2026-01-01')
 run('mine','--day','--date','2026-01-02')
 const f='mine/daily/2026-01-02.md'
 assert.doesNotMatch(read(f),/LinkedIn/)
 fs.appendFileSync(path.join(cwd,f),'manual edit')
 assert.throws(()=>run('mine','--day','--date','2026-01-02'))
 assert.throws(()=>run('mine'))
 assert.ok(read(f).endsWith('manual edit'))
})
test('includes the skill, its setup guide and working settings',()=>{
 run('full','--platforms','threads')
 for(const f of ['stories.md','rejections.md','followers.csv','skill/SKILL.md','skill/setup.md','skill/jobs/draft.md'])assert.ok(read('full/'+f),f)
 assert.ok(!fs.existsSync(path.join(cwd,'full/skill/test.cjs')))
 assert.equal(JSON.parse(read('full/factory.json')).goal.platform,'threads')
 const out=execFileSync(process.execPath,['skill/factory.cjs','today'],{cwd:path.join(cwd,'full'),encoding:'utf8'})
 assert.match(out,/no start date/)
})
test('every file the guides link to exists',()=>{
 const slug=h=>h.toLowerCase().replace(/[^\w\s-]/g,'').trim().replace(/\s/g,'-')
 for(const f of ['README.md',...['skill','docs'].flatMap(d=>fs.readdirSync(path.join(__dirname,d)).filter(f=>f.endsWith('.md')).map(f=>d+'/'+f))])for(const [,l,h] of fs.readFileSync(path.join(__dirname,f),'utf8').matchAll(/\]\((?!http)([^)#]*)(?:#([^)]+))?\)/g)){
  const to=l?path.join(__dirname,path.dirname(f),l):path.join(__dirname,f);assert.ok(fs.existsSync(to),f+' -> '+l)
  if(h)assert.ok([...fs.readFileSync(to,'utf8').matchAll(/^#+ (.+)$/gm)].some(m=>slug(m[1])===h),f+' -> #'+h)
 }
})
test('invalid inputs fail before writing',()=>{
 for(const args of [['--platforms','foo'],['--date','2026-02-29'],['--unknown']])assert.throws(()=>run('invalid',...args))
 assert.ok(!fs.existsSync(path.join(cwd,'invalid')))
})
test('setup answers land in the right files',()=>{
 fs.writeFileSync(path.join(cwd,'p.md'),'One post.\n\nStill one.\n---\nTwo\n---\nThree\n')
 const {posts}=require('./bin/terminal.cjs'),found=posts(path.join(cwd,'p.md'))
 assert.deepEqual(found,['One post.\n\nStill one.','Two','Three'])
 fs.writeFileSync(path.join(cwd,'n.md'),'1. a\nb\n2. c\n');assert.deepEqual(posts(path.join(cwd,'n.md')),['a\nb','c'])
})
test('opening a folder that is not a workspace says so',()=>{
 assert.throws(()=>run('open','.'),e=>/No Content Factory in/.test(e.stderr))
})
test('Instagram is a choice, not a default',()=>{
 run('ig','--platforms','instagram,threads','--date','2026-01-01')
 assert.deepEqual(read('ig/daily/2026-01-01.md').match(/^### .+$/gm),['### Instagram','### Threads'])
 assert.equal(JSON.parse(read('ig/factory.json')).goal.platform,'instagram')
})
test('the time chosen in setup starts the daily run, and an empty one leaves it off',()=>{
 const {create}=require('./bin/create.cjs'),at=n=>path.join(cwd,n),log=console.log;console.log=()=>{}
 try{create(at('daily-on'),{channels:['threads'],report:'07:30'});create(at('daily-off'),{channels:['threads'],report:''})}finally{console.log=log}
 assert.deepEqual(JSON.parse(read('daily-on/factory.json')).schedule,{report:'07:30',updates:[],watch:false});assert.equal(JSON.parse(read('daily-off/factory.json')).schedule,undefined)
})
