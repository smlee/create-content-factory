'use strict'
/* Draws a carousel and turns it into a PDF, in the browser, so nothing has to be installed and it works from a phone too. */
const SLIDES = (() => {
  const W = 1080, H = 1350, EDGE = 96, INK = '#141513', PAPER = '#f7f8f5', FACE = '"Mona Sans",system-ui,"Apple SD Gothic Neo","Noto Sans KR",sans-serif'
  const face = (weight, size) => `${weight} ${size}px ${FACE}`
  const ready = () => Promise.all([800, 500].map(w => document.fonts.load(face(w, 60)))).catch(() => {})
  // Words stay whole unless one is wider than the slide. Languages without spaces break where their own words do.
  const words = t => (t.match(/\s*\S+/g) || []).flatMap(w => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(w) ? [...new Intl.Segmenter(undefined, {granularity: 'word'}).segment(w)].map(x => x.segment) : [w])
  const curly = t => t.replace(/(\p{L})'(?=\p{L})/gu, '$1’')
  function lines(c, text, width) {
    const out = []
    for (const para of text.split('\n')) {
      let line = ''
      for (const s of words(para)) {
        if (c.measureText(line + s.trimEnd()).width <= width || /^[\p{P}]+$/u.test(s) && line) { line += s; continue }
        if (line.trim()) out.push(line.trimEnd()); line = s.trimStart()
        while (c.measureText(line).width > width) { let n = line.length - 1; while (n > 1 && c.measureText(line.slice(0, n)).width > width) n--; out.push(line.slice(0, n)); line = line.slice(n) }
      }
      out.push(line.trimEnd())
    }
    return out
  }
  // The biggest size that fits.
  function fit(c, text, weight, max, min, tall, width, height) {
    for (let size = max; ; size -= 2) { c.font = face(weight, size); const l = lines(c, text, width), h = l.length * size * tall; if (h <= height || size <= min) return {l, size, step: size * tall, h} }
  }
  const put = (c, f, weight, x, y) => { c.font = face(weight, f.size); f.l.forEach((t, i) => c.fillText(t, x, y + f.size * .8 + i * f.step)); return y + f.h }
  function draw(canvas, slides, i, {color = '#ffc21a', name = '', scale = 1} = {}) {
    canvas.width = W * scale; canvas.height = H * scale
    const c = canvas.getContext('2d'), s = {head: curly(slides[i].head), text: curly(slides[i].text)}, cover = !i, loud = cover || i === slides.length - 1, wide = W - EDGE * 2
    c.scale(scale, scale); c.fillStyle = loud ? color : PAPER; c.fillRect(0, 0, W, H); c.textBaseline = 'alphabetic'; c.fillStyle = INK
    if (!loud) { c.fillStyle = color; c.fillRect(0, 0, 28, H); c.fillStyle = INK }
    c.font = face(800, 34); c.fillText(`${i + 1}`, EDGE, 130); const w = c.measureText(`${i + 1}`).width; c.font = face(500, 34); c.fillText(` / ${slides.length}`, EDGE + w, 130)
    const head = fit(c, s.head, 800, cover ? 150 : 122, 54, 1.04, wide, s.text ? 560 : 900), text = s.text ? fit(c, s.text, 500, cover ? 56 : 62, 30, 1.36, wide, 430) : null
    // The cover sits low, like a poster. The rest start from the same place, so swiping doesn't make them jump.
    const y = cover ? H - 220 - head.h - (text ? text.h + 44 : 0) : 260, end = put(c, head, 800, EDGE, y); if (text) put(c, text, 500, EDGE, end + 44)
    if (name) { const n = fit(c, name, 500, 32, 20, 1, wide - 140, 40); c.font = face(500, n.size); c.fillText(n.l[0], EDGE, H - 84) }
    if (i < slides.length - 1) { c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.moveTo(W - EDGE - 84, H - 96); c.lineTo(W - EDGE - 4, H - 96); c.moveTo(W - EDGE - 32, H - 124); c.lineTo(W - EDGE - 4, H - 96); c.lineTo(W - EDGE - 32, H - 68); c.stroke() }
    return canvas
  }
  // A PDF with one full-page picture a page. pages holds the bytes of JPEG files, all the same size.
  function pdf(pages, {width, height, title = ''}) {
    const out = [], at = []; let n = 0
    const add = b => { if (typeof b === 'string') b = Uint8Array.from(b, c => c.charCodeAt(0) & 255); out.push(b); n += b.length }
    const obj = (id, ...parts) => { at[id] = n; add(`${id} 0 obj\n`); parts.forEach(add); add('\nendobj\n') }
    const name = 'FEFF' + [...Array(title.length).keys()].map(i => title.charCodeAt(i).toString(16).padStart(4, '0')).join('')
    add('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`); obj(3, `<< /Title <${name}> >>`)
    pages.forEach((jpg, i) => {
      const id = 4 + i * 3, paint = `q ${W} 0 0 ${H} 0 0 cm /P Do Q`
      obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${id + 1} 0 R /Resources << /XObject << /P ${id + 2} 0 R >> >> >>`)
      obj(id + 1, `<< /Length ${paint.length} >>\nstream\n${paint}\nendstream`)
      obj(id + 2, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, '\nendstream')
    })
    const start = n; add(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${at.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF\n`)
    const all = new Uint8Array(n); let o = 0; for (const b of out) { all.set(b, o); o += b.length } return all
  }
  return {W, H, ready, draw, pdf, lines}
})()
if (typeof module !== 'undefined') module.exports = SLIDES
