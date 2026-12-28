'use strict'
// Reads the places that publish a feed, and checks that links open. It uses no AI, no sign-in and no other packages.
const DAY = 864e5, WINDOW = 14, AGENT = {'user-agent': 'content-factory'}
const HN = 'https://news.ycombinator.com/item?id=', KNOWN = {'product hunt': 'https://www.producthunt.com/feed'}
const get = async (url, more = {}) => fetch(url, {headers: AGENT, signal: AbortSignal.timeout(20000), ...more})
const plain = s => String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]*>/g, ' ').replace(/&#(x?)([\da-f]+);/gi, (_, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)) } catch { return ' ' } }).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const day = t => new Date(t).toISOString().slice(0, 10)
// A public web address, never one inside the person's own computer or network.
function web(s) { try { const u = new URL(s), h = u.hostname; return u.protocol === 'https:' && !u.username && !u.port && /\.[a-z][a-z-]*[a-z]$/i.test(h) && !/\.(local|internal|lan|home|localhost)$/i.test(h) ? u : null } catch { return null } }

// "github.com/owner/project" means its latest release. Any other address is a page that may name its feed.
function address(source) {
  const s = source.trim(), known = KNOWN[s.toLowerCase()]; if (known) return known
  const u = /\s/.test(s) || !/[^.]\.[a-z]/i.test(s) ? null : web(/^https?:\/\//i.test(s) ? s.replace(/^http:/i, 'https:') : 'https://' + s); if (!u) return ''
  const repo = /^(?:www\.)?github\.com$/i.test(u.hostname) && /^\/([\w.-]+)\/([\w.-]+)\/?(?:releases\/?)?$/.exec(u.pathname)
  return repo ? `https://api.github.com/repos/${repo[1]}/${repo[2]}/releases/latest` : u.href
}
const isFeed = t => /^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*|<\?[^>]*>\s*)*<(rss|feed|rdf:RDF)\b/i.test(t.slice(0, 5000))
function entries(xml, base) {
  return [...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(([, , x]) => {
    const tag = n => new RegExp(`<${n}\\b[^>]*>([\\s\\S]*?)</${n}>`, 'i').exec(x)?.[1], links = [...x.matchAll(/<link\b[^>]*>/gi)].map(m => m[0]), href = links.find(l => /rel=["']alternate/i.test(l)) || links.find(l => /href=/i.test(l) && !/rel=/i.test(l))
    let url = plain(tag('link')) || plain(/href=["']([^"']+)/i.exec(href || '')?.[1]); try { url = new URL(url, base).href } catch { url = '' }
    return {title: plain(tag('title')), url, at: Date.parse(plain(tag('pubDate') || tag('published') || tag('updated') || tag('dc:date'))), text: plain(plain(tag('description') || tag('summary') || tag('content')))}
  })
}
async function feed(url) {
  if (url.startsWith('https://api.github.com/')) { const r = await get(url); if (!r.ok) throw Error(`it answered with ${r.status}`); const o = await r.json(); return [{title: plain(o.name || o.tag_name), url: o.html_url, at: Date.parse(o.published_at), text: plain(o.body)}] }
  // Many newsletters only answer with www in front.
  const r = await get(url).catch(e => { const u = new URL(url); if (!e.cause || u.hostname.startsWith('www.')) throw e; u.hostname = 'www.' + u.hostname; return get(u.href) }); if (!r.ok) throw Error(`it answered with ${r.status}`)
  const text = await r.text(); if (isFeed(text)) return entries(text, r.url)
  const link = [...text.matchAll(/<link\b[^>]*>/gi)].map(m => m[0]).find(l => /application\/(rss|atom)\+xml/i.test(l)), to = link && web(new URL(plain(/href=["']([^"']+)/i.exec(link)?.[1]), r.url).href); if (!to) return null
  const f = await get(to.href), t = await f.text(); return f.ok && isFeed(t) ? entries(t, f.url) : null
}
async function hackerNews(now) {
  const r = await get(`https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=60&numericFilters=points%3E100,created_at_i%3E${Math.floor((now - 7 * DAY) / 1000)}`); if (!r.ok) throw Error(`it answered with ${r.status}`)
  return (await r.json()).hits.map(h => ({title: plain(h.title), url: h.url || HN + h.objectID, at: h.created_at_i * 1000, text: `${h.points} points, ${h.num_comments} comments: ${HN}${h.objectID}`})).sort((a, b) => b.at - a.at)
}

// What each source published in the last two weeks. "ask" lists the places only an AI search can cover.
async function gather(sources, now = Date.now()) {
  const ask = [], read = await Promise.all(sources.map(async name => {
    const hn = /^(hacker ?news|hn|news\.ycombinator\.com)$/i.test(name.trim()), url = hn ? '' : address(name); if (!hn && !url) { ask.push(name); return }
    try {
      const all = hn ? await hackerNews(now) : await feed(url); if (!all) { ask.push(name); return }
      return {name, items: all.filter(i => i.title && web(i.url) && i.at <= now + DAY && i.at >= now - WINDOW * DAY).sort((a, b) => hn ? 0 : b.at - a.at)}
    } catch (e) { ask.push(name); return {name, items: [], error: e.name === 'TimeoutError' ? 'it took too long' : e.cause ? 'it could not be reached' : e.message} }
  }))
  return {read: read.filter(Boolean), ask: sources.filter(s => ask.includes(s))}
}
// The list is kept short enough to fit whole in one request.
function listed(read) {
  const each = Math.max(3, Math.min(20, Math.floor(45 / Math.max(1, read.length))))
  return read.map(r => `## ${r.name}\n${r.error ? `Not read directly: ${r.error}.` : r.items.length ? r.items.slice(0, each).map(i => `- ${day(i.at)}: ${i.title.slice(0, 120)}. ${i.url}${i.text ? `\n  ${i.text.slice(0, 110)}` : ''}`).join('\n') : 'Nothing new in the last two weeks.'}`).join('\n\n')
}

// An AI's own search, one place at a time. Only dated public links from the last two weeks are kept.
function searched(text, now = Date.now()) {
  let o; try { o = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) } catch { return null } if (!Array.isArray(o.sources)) return null
  return o.sources.filter(s => s?.name).map(s => ({name: plain(s.name), gap: plain(s.gap).slice(0, 200), items: (Array.isArray(s.items) ? s.items : []).map(i => ({title: plain(i?.title), url: web(i?.url)?.href, at: /^\d{4}-\d{2}-\d{2}$/.test(i?.date) ? Date.parse(i.date) : NaN, text: plain(i?.finding)})).filter(i => i.title && i.url && i.at <= now + DAY && i.at >= now - (WINDOW + 1) * DAY)}))
}

// Only a clear "not there" counts. Many sites turn programs away, and that says nothing about the link.
async function gone(url) {
  const u = web(url); if (!u) return !/^http:\/\//i.test(url) || !web(url.replace(/^http:/i, 'https:'))
  try { const r = await get(u.href, {redirect: 'manual', signal: AbortSignal.timeout(12000)}); r.body?.cancel().catch(() => {}); return r.status === 404 || r.status === 410 } catch (e) { return e.cause?.code === 'ENOTFOUND' }
}
const LINK = /https?:\/\/[^\s)>\]]+/g
// Opens every link in a report. Reading and tools need a working link, and reading a recent date, or they're left out.
async function checked(text, now = Date.now(), dead = gone) {
  const urls = [...new Set([...text.matchAll(/^[-*]?\s*Link: *(.*)$/gm)].flatMap(m => m[1].match(LINK) || []))], bad = new Set()
  // If nothing opens, the connection is the likely reason, so nothing is thrown out.
  await Promise.all(urls.map(async u => { if (await dead(u)) bad.add(u) })); if (urls.length > 2 && bad.size === urls.length) return {text, links: urls.length, bad: 0, left: 0, offline: true}
  let left = 0
  const out = text.split(/^(?=## )/m).map(part => {
    const strict = /^## (Worth reading|Tools to try)\s*$/m.exec(part.split('\n')[0])?.[1]
    const fixed = part.replace(/^([-*]?\s*)Link: *(.*)$/gm, (all, lead, v) => (v.match(LINK) || []).some(u => bad.has(u)) ? `${lead}Broken link: ${v}` : all); if (!strict) return fixed
    const [head, ...items] = fixed.split(/^(?=### )/m), good = items.filter(i => {
      if (!/^[-*]?\s*Link: *https?:\/\//m.test(i)) return false
      const at = Date.parse(/^[-*]?\s*Date: *(\d{4}-\d{2}-\d{2})/m.exec(i)?.[1]); return strict !== 'Worth reading' || at <= now + DAY && at >= now - (WINDOW + 1) * DAY
    }).map(i => i.replace(/^[-*]?\s*Broken link: .*\n?/gm, ''))
    left += items.length - good.length
    return items.length ? good.length ? head + good.join('') : `## ${strict}\nNothing held up today.\n\n` : fixed
  }).join('')
  return {text: out, links: urls.length, bad: bad.size, left}
}
module.exports = {address, entries, isFeed, gather, listed, searched, checked, gone, web}
