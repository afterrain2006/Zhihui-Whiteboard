import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
const cpSync = (from, to) => writeFileSync(to, readFileSync(from))
const source = 'node_modules/hanzi-writer-data'
mkdirSync('data', { recursive: true })
{
  const db = {
    _notice: '2026-12-19: Extracted stroke centerlines from Hanzi Writer Data 2.0.1 and packed them as compressed JSON for Zhihui Whiteboard. Arphic Public License. See ARPHICPL.TXT.',
  }
  for (const filename of readdirSync(source)) {
    if (!/^.\.json$/u.test(filename)) continue
    const ch = filename.split('.')[0]
    const d = JSON.parse(readFileSync(join(source, filename), 'utf8'))
    if (d.medians) db[ch] = d.medians
  }
  writeFileSync('data/medians.json.gz', gzipSync(JSON.stringify(db)))
  console.log(Object.keys(db).length - 1, 'characters')
}
cpSync('LICENSE', 'public/MITNC-1.0.txt')
cpSync('docs/ARPHICPL.TXT', 'public/ARPHICPL.TXT')
for (const dir of ['cmaps', 'standard_fonts', 'wasm']) {
  mkdirSync('public/' + dir, { recursive: true })
  for (const file of readdirSync('node_modules/pdfjs-dist/' + dir)) {
    const dest = 'public/' + dir + '/' + file
    if (!existsSync(dest)) writeFileSync(dest, readFileSync('node_modules/pdfjs-dist/' + dir + '/' + file))
  }
}
mkdirSync('licenses', { recursive: true })
for (const lib of [
  'hanzi-writer-data',
  'pdfjs-dist',
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
  'katex',
  'jsonrepair',
  'idb-keyval',
  'html-to-image',
  '@babel/runtime',
  'commander',
]) {
  const from = join('node_modules', lib)
  if (!existsSync(from)) continue
  for (const f of readdirSync(from).filter((t) => /^licen[sc]e|arphicpl|^ofl|notice/i.test(t)))
    cpSync(join(from, f), join('licenses', lib.replace('/', '-') + '-' + f), { recursive: true })
}
for (const folder of [
  'node_modules/katex',
  'node_modules/pdfjs-dist/standard_fonts',
  'node_modules/pdfjs-dist/wasm',
  'node_modules/pdfjs-dist/cmaps',
]) {
  for (const name of readdirSync(folder).filter((t) => /^license|notice|ofl/i.test(t)))
    cpSync(join(folder, name), join('licenses', folder.split('/').at(-1) + '-' + name), { recursive: true })
}
