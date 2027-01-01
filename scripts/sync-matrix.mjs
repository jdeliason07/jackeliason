// Builds public/matrix, the public Daily Matrix, from a checkout of the private board's code:
//
//   node scripts/sync-matrix.mjs ../my-daily-matrix
//
// The board's own files are copied and only their addresses, time zone, and way in are changed.
// Every change must find what it expects, so a new version that moved something stops here
// instead of publishing a half-changed page. scripts/matrix holds what the public version adds.
import {copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs'
import path from 'node:path'

const from = path.resolve(process.argv[2] ?? '../my-daily-matrix')
const to = path.resolve(import.meta.dirname, '../public/matrix')
const own = path.resolve(import.meta.dirname, 'matrix')
if (!existsSync(path.join(from, 'public/app.js'))) throw new Error(`No Daily Matrix at ${from}`)

/** Replaces text that must be there. */
function swap(text, name, pairs) {
  for (const [old, next] of pairs) {
    if (!text.includes(old)) throw new Error(`${name}: expected to find ${JSON.stringify(old.slice(0, 90))}`)
    text = text.replaceAll(old, next)
  }
  return text
}
const read = file => readFileSync(path.join(from, file), 'utf8')
const local = text => text.replace(/(from\s+|import\s+)'\/([\w-]+\.m?js)'/g, "$1'./$2'")
const save = (name, text) => writeFileSync(path.join(to, name), text)

const keep = ['audio/energy.mp3', 'preview.png'].filter(file => existsSync(path.join(to, file))).map(file => [file, readFileSync(path.join(to, file))])
rmSync(to, {recursive: true, force: true})
mkdirSync(path.join(to, 'audio'), {recursive: true})
for (const [file, bytes] of keep) writeFileSync(path.join(to, file), bytes)

// The private board's server and its iPhone widget stay behind, and so does its energy track:
// where that came from isn't recorded, so scripts/matrix/energy.py wrote another.
const changes = {
  'app.js': [
    ["timeZone: 'America/Denver', month", 'month'],
    ["  if (!config.password && !config.github) $('gate-err').textContent = 'Sign-in is not configured on this server.'\n", ''],
  ],
  'sound.js': [["'/audio/", "'/matrix/audio/"], ["VOICE = '/voice/'", "VOICE = '/matrix/voice/'"]],
  'logic.js': [["timeZone: 'America/Denver', hourCycle", 'hourCycle'], ['"Today" is always the America/Denver calendar day.', '"Today" is the calendar day wherever the visitor is.']],
  'plan.js': [['Check your connection and try again.', 'Save a copy in Settings, then try again.']],
  // Someone new starts with the ten-minute session; it remembers what they choose after that.
  'weekly.js': [["timer: true, length: 'full'}", "timer: true, length: 'short'}"], ['Check your connection and try again.', 'Save a copy in Settings, then try again.']],
}
const modules = [
  ...['alive', 'app', 'glyphs', 'habits', 'pile', 'plan', 'scene', 'settings', 'sound', 'theme', 'tour', 'weekly'].map(name => [`public/${name}.js`, `${name}.js`]),
  ...['logic', 'merge', 'narration', 'session', 'short-plan', 'sleep', 'week'].map(name => [`lib/${name}.js`, `${name}.js`]),
  ['lib/plan.js', 'plan-logic.js'],
  ['lib/planning-cues.mjs', 'planning-cues.mjs'],
]
for (const [file, name] of modules) {
  const text = local(swap(read(file), name, changes[name] ?? []))
  const stray = /from\s+'\/|America\/Denver'|'\/(audio|voice|vision)\//.exec(text)
  if (stray) throw new Error(`${name}: still points outside /matrix (${stray[0]})`)
  save(name, text)
}

save('app.css', `${read('public/app.css')}\n${readFileSync(path.join(own, 'extra.css'), 'utf8')}`)
save('manifest.webmanifest', swap(read('public/manifest.webmanifest'), 'manifest', [['"start_url": "/"', '"start_url": "/matrix"'], ['"scope": "/"', '"scope": "/matrix"'], ['"/icon-', '"/matrix/icon-']]))
for (const icon of ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) copyFileSync(path.join(from, 'public', icon), path.join(to, icon))
for (const track of ['pads', 'bowls', 'tide']) copyFileSync(path.join(from, `public/audio/meditation-${track}.mp3`), path.join(to, `audio/meditation-${track}.mp3`))
cpSync(path.join(from, 'public/voice'), path.join(to, 'voice'), {recursive: true})
for (const file of ['board.js', 'widget-keys.js']) copyFileSync(path.join(own, file), path.join(to, file))

let page = read('public/index.html')
const between = (start, end, next) => {
  const a = page.indexOf(start)
  const b = page.indexOf(end, a)
  if (a < 0 || b < 0) throw new Error(`index.html: expected ${start}`)
  page = page.slice(0, a) + next + page.slice(b)
}
between('<main id="gate"', '<main id="app"', readFileSync(path.join(own, 'gate.html'), 'utf8') + '\n')
between('<div class="setting" id="widget-keys">', '<div class="setting"><div class="choices"><button type="button" class="btn quiet" id="demo-btn">', readFileSync(path.join(own, 'settings.html'), 'utf8').trim() + '\n    ')
page = swap(page, 'index.html', [
  ['<title>Daily Matrix</title>', readFileSync(path.join(own, 'head.html'), 'utf8').trim()],
  ['id="signout">Sign out</button>', 'id="signout">Jack’s site</button>'],
  ['<script type="module" src="/app.js"></script>', '<script type="module" src="/matrix/board.js"></script>\n<script type="module" src="/matrix/app.js"></script>'],
  ['src="/theme.js"', 'src="/matrix/theme.js"'],
  ['href="/app.css"', 'href="/matrix/app.css"'],
  ['href="/manifest.webmanifest"', 'href="/matrix/manifest.webmanifest"'],
  ['href="/apple-touch-icon.png"', 'href="/matrix/apple-touch-icon.png"'],
])
page = page.replace(/\s*<meta name="robots"[^>]*>/, '').replace(/href="\/(icon-[\w-]+\.png)"/g, 'href="/matrix/$1"')
const stray = [...page.matchAll(/(?:src|href)="(\/(?!matrix)[^"]*)"/g)].map(match => match[1]).filter(href => href !== '/')
if (stray.length) throw new Error(`index.html: still points outside /matrix: ${stray.join(', ')}`)
save('index.html', page)
console.log(`Built ${to} (${readdirSync(to).length} files, ${readdirSync(path.join(to, 'voice')).length} of them spoken lines)`)
