import { jsonrepair } from 'jsonrepair'
export const W = 1120,
  H = 650
export const colors = {
  ink: '#202941',
  blue: '#2463d5',
  violet: '#7052e8',
  red: '#e65148',
  orange: '#df7029',
  green: '#0d987b',
  yellow: '#ffe272',
  gray: '#68748a',
}
export type Point = [number, number]
export type Kind =
  'text' | 'write' | 'math' | 'plot' | 'quiz' | 'table' | 'shape' | 'stroke' | 'custom' | 'image'
export type Item = {
  id: string
  type: Kind
  x: number
  y: number
  w: number
  h: number
  owner?: 'me'
  layer?: number
  color?: string
  size?: number
  text?: string
  bold?: boolean
  angle?: number
  style?: string
  pts?: Point[]
  thick?: number
  shape?: string
  rows?: string[][]
  title?: string
  choices?: string[]
  answer?: number
  why?: string
  choice?: number
  fn?: string
  label?: string
  min?: number
  max?: number
  step?: number
  value?: number
  compare?: number
  level?: number
  code?: string
  src?: string
  sourceText?: string
  refs?: Ref[]
  anchor?: string
  slot?: string
  delay?: number
}
export type Ref = { text: string; x: number; y: number; w: number; h: number }
export type Part = { text: string; focus?: string }
export type RecordLine = { question: string; parts: Part[]; time: string; ask?: string }
export type Progress = {
  round: number
  focus?: string
  ask?: string
  next?: string
}
export type Scene = {
  topic: string
  lesson: string
  items: Item[]
  parts: Part[]
  suggestions: string[]
  question: string
  log: RecordLine[]
  progress?: Progress
}
export type Action = { type?: string; id?: string; [key: string]: any }
export type Turn = {
  draw: Action[]
  say: (string | Part)[]
  suggest?: string[]
  topic?: string
  ask?: string
  next?: string
}
export type Settings = {
  engine: 'demo' | 'deepseek' | 'local' | 'compat'
  model: string
  url: string
  pen: boolean
  voice: boolean
  speed: number
  advanced: boolean
}
export const defaults: Settings = {
  engine: 'demo',
  model: 'deepseek-flash',
  url: 'https://api.deepseek.com',
  pen: true,
  voice: false,
  speed: 1,
  advanced: false,
}
export function uid() {
  return crypto.randomUUID().slice(0, 10)
}
export const slots: Record<string, number[]> = {
  title: [42, 27, 1036, 72],
  formula: [48, 118, 466, 95],
  left: [46, 235, 470, 183],
  note: [46, 450, 470, 160],
  right: [555, 99, 530, 515],
  center: [100, 120, 920, 470],
  bottom: [54, 510, 1012, 110],
  top: [48, 115, 1024, 220],
  lower: [48, 355, 1024, 252],
}
const types = ['text', 'write', 'math', 'table', 'plot', 'quiz', 'shape', 'stroke', 'custom']
const num = (v: any, d: number, l: number, h: number) =>
  v != null && Number.isFinite(+v) ? Math.min(h, Math.max(l, +v)) : d
const str = (v: any, n = 320) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, n) : '')
const word = (v: any) => str(v, 50).replace(/[^a-zA-Z0-9_\u4e00-\u9fff.-]/g, '')
export function tint(v: any, fallback = colors.ink) {
  return /^#[a-f\d]{6}$/i.test(v)
    ? v
    : Object.hasOwn(colors, String(v))
      ? colors[v as keyof typeof colors]
      : fallback
}
function readPart(p: any): Part {
  return typeof p === 'string' ? { text: str(p, 600) } : { text: str(p?.text, 600), focus: word(p?.focus) }
}
export function readTurn(raw: string): Turn {
  let s = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/, '')
  if (!s || s.length > 90000) throw Error('没有收到完整的白板指令，请缩短要求后重试。')
  const start = s.indexOf('{'),
    end = s.lastIndexOf('}')
  if (start >= 0 && end > start) s = s.slice(start, end + 1)
  let t: any
  try {
    t = JSON.parse(s)
  } catch {
    try {
      t = JSON.parse(jsonrepair(s))
    } catch {
      throw Error('白板指令解析失败，请检查 JSON 括号和引号。')
    }
  }
  if (!t || typeof t !== 'object') throw Error('请提供含有 draw 和 say 的 JSON 对象。')
  const draw = t.draw ?? t.actions ?? (t.type ? [t] : []),
    say = t.say ?? t.explain ?? []
  if (
    !Array.isArray(draw) ||
    draw.length > 42 ||
    draw.some((v: any) => !v || typeof v !== 'object' || Array.isArray(v))
  )
    throw Error('draw 需要是数组，一轮最多执行 42 条指令。')
  const parts = (Array.isArray(say) ? say : [say])
    .slice(0, 6)
    .map(readPart)
    .filter((p) => p.text.trim())
  const ask = str(t.ask, 200).trim()
  if (!draw.length && !parts.length && !ask) throw Error('这轮既没有板书也没有讲解，原来的内容已保留。')
  if (parts[0] && !parts[0].focus && t.focus) parts[0].focus = word(t.focus)
  return {
    draw,
    say: parts,
    ask,
    next: str(t.next, 100).trim(),
    topic: str(t.topic, 55),
    suggest: Array.isArray(t.suggest)
      ? t.suggest
          .slice(0, 4)
          .map((s: any) => str(s, 40))
          .filter(Boolean)
      : undefined,
  }
}
function chooseSlot(t: string, items: Item[]) {
  const menu =
    t === 'math'
      ? ['formula', 'left', 'note', 'right']
      : ['plot', 'custom', 'table', 'quiz'].includes(t)
        ? ['right', 'left', 'center']
        : ['left', 'note', 'formula', 'right', 'title']
  return (
    menu.find(
      (key) =>
        !items.some((a) => {
          if (a.owner || a.type === 'shape' || a.type === 'stroke') return false
          const [x, y, w, h] = slots[key]
          return (
            Math.min(a.x + a.w, x + w) - Math.max(a.x, x) > 20 &&
            Math.min(a.y + a.h, y + h) - Math.max(a.y, y) > 20
          )
        }),
    ) || menu[0]
  )
}
function buildItem(a: Action, old: Item | undefined, items: Item[]): Item {
  const type = String(a.type === 'set' || !a.type ? old?.type : a.type) as Kind
  if (!types.includes(type))
    throw Error('不支持的白板指令 ' + str(a.type, 28) + '。可用 ' + types.join('、') + '。')
  const samePreset = !a.fn || old?.fn === a.fn
  const p = { ...(old?.type === type && samePreset ? old : {}), ...a } as Action
  const slot = word(a.slot && Object.hasOwn(slots, a.slot) ? a.slot : old?.slot || chooseSlot(type, items))
  const box = slots[slot] ?? slots.left
  const prev = old && (!a.slot || a.slot === old.slot) ? old : undefined
  const id = word(a.id) || 'ai_' + uid()
  const n: Item = {
    type,
    id,
    slot: a.x != null || a.y != null || (old && !old.slot && !a.slot) ? undefined : slot,
    x: num(a.x, prev?.x ?? box[0], -100, 1117),
    y: num(a.y, prev?.y ?? box[1], -100, 647),
    w: num(a.w, prev?.w ?? box[2], 3, 1200),
    h: num(a.h, prev?.h ?? box[3], 3, 750),
    color: tint(
      p.color,
      type === 'write' || type === 'stroke' || type === 'shape' ? colors.blue : colors.ink,
    ),
    angle: num(p.angle, 0, -180, 180),
    layer: num(p.layer, type === 'shape' && p.shape === 'highlight' ? -1 : 0, -2, 4),
    size: num(p.size, slot === 'title' ? 44 : type === 'math' ? 42 : type === 'write' ? 34 : 28, 12, 84),
    bold: p.bold === true || (slot === 'title' && p.bold !== false),
    style: str(p.style, 20),
    delay: num(a.delay, 0, 0, 4000),
  }
  if (type === 'text' || type === 'write' || type === 'math') {
    n.text = str(p.text, type === 'write' ? 120 : 700)
    if (!n.text) throw Error('请为 ' + id + ' 指定 text。')
  }
  if (type === 'shape') {
    n.shape = ['arrow', 'line', 'rect', 'ellipse', 'underline', 'highlight', 'arc', 'curve'].includes(p.shape)
      ? p.shape
      : 'arrow'
    n.thick = num(p.thick, 3, 1, 24)
    if (n.shape === 'highlight' && !p.color) n.color = colors.yellow
  }
  if (type === 'stroke') {
    if (
      !Array.isArray(p.pts) ||
      p.pts.length < 2 ||
      !p.pts.every((v: any) => Array.isArray(v) && v.length >= 2)
    )
      throw Error('stroke 至少需要两个坐标点 pts。')
    const pts: Point[] = p.pts
      .slice(0, 1800)
      .map((pt: any) => [num(pt[0], 0, -50, 1170), num(pt[1], 0, -50, 700)])
    n.thick = num(p.thick, 3, 1, 32)
    if (!a.pts && old?.pts) {
      n.pts = old.pts
    } else {
      n.x = Math.min(...pts.map((q) => q[0]))
      n.y = Math.min(...pts.map((q) => q[1]))
      n.w = Math.max(3, ...pts.map((q) => q[0] - n.x))
      n.h = Math.max(3, ...pts.map((q) => q[1] - n.y))
      n.pts = pts.map(([x, y]) => [x - n.x, y - n.y])
    }
  }
  if (type === 'table') {
    if (!Array.isArray(p.rows) || !p.rows.length || !p.rows.every((r: any) => Array.isArray(r) && r.length))
      throw Error('表格的 rows 需要是二维数组。')
    n.rows = p.rows.slice(0, 10).map((r: any[]) => r.slice(0, 7).map((v) => str(v, 64)))
    n.size = num(p.size, 24, 14, 48)
  }
  if (type === 'quiz') {
    n.title = str(p.title || p.text, 220)
    if (
      !n.title ||
      !Array.isArray(p.choices) ||
      p.choices.length < 2 ||
      p.choices.length > 6 ||
      !Number.isInteger(+p.answer) ||
      p.answer < 0 ||
      p.answer >= p.choices.length
    )
      throw Error('quiz 需要 title、2 到 6 个 choices 和从 0 开始的 answer。')
    n.choices = p.choices.map((v: any) => str(v, 120))
    n.answer = +p.answer
    n.why = str(p.why, 250)
    if (!a.choices && !a.title && old?.type === 'quiz')
      n.choice = a.choice !== undefined ? num(a.choice, -1, 0, p.choices.length - 1) : old.choice
  }
  if (type === 'plot' || type === 'custom') {
    n.fn = str(p.fn, 160) || 'parabola'
    n.label = str(p.label, 14) || (n.fn === 'step' ? 'τ' : n.fn === 'fraction' ? '份数' : 'a')
    const step = n.fn === 'step',
      frac = n.fn === 'fraction'
    n.min = num(p.min, step ? 0.2 : frac ? 0 : -3, -500, 999)
    n.max = num(p.max, step ? 4 : frac ? 8 : 3, n.min + 0.01, 1000)
    n.step = num(p.step, frac ? 1 : 0.1, 0.001, n.max - n.min)
    n.value = num(p.value, Math.min(n.max, Math.max(n.min, frac ? 3 : 1)), n.min, n.max)
    if (p.compare != null) {
      n.compare = num(p.compare, 1, -100, 100)
      n.level = num(p.level, n.value * Math.abs(n.compare), -100, 100)
    }
    if (type === 'plot' && !['parabola', 'step', 'line', 'sin', 'fraction'].includes(n.fn))
      throw Error('plot 暂不支持 ' + n.fn + '，请用自定义组件或正确的预设。')
    if (type === 'plot' && n.fn === 'step' && n.min <= 0) throw Error('时间常数必须大于 0。')
    if (type === 'plot' && n.fn === 'fraction') {
      n.min = 0
      n.max = Math.round(num(n.max, 8, 2, 48))
      n.step = 1
      n.value = Math.round(num(n.value, 3, 0, n.max))
    }
    if (n.max <= n.min) throw Error('请让滑块最大值大于最小值。')
    n.title = str(p.title, 80)
    if (type === 'custom') {
      n.code = str(p.code, 9000)
      if (!n.code) throw Error('请提供自定义组件的 code。')
    }
  }
  return n
}
export function applyTurn(scene: Scene, t: Turn, question: string): Scene {
  let items = scene.items.slice()
  for (const a of t.draw) {
    const id = word(a.id)
    if (a.type === 'clear') {
      items = items.filter((n) => n.owner)
      continue
    }
    const old = items.find((n) => n.id === id)
    if (old?.owner || id.startsWith('me_')) throw Error('模型只能批注，不能改动学生笔迹和导入的资料。')
    if (a.type === 'remove') {
      items = items.filter((n) => n.id !== id && n.anchor !== id)
      continue
    }
    let next = a
    if (a.type === 'mark') {
      const target = items.find((n) => n.id === word(a.target))
      if (!target) throw Error('找不到要标注的对象 ' + word(a.target))
      const ref = Number.isInteger(a.ref) ? target.refs?.[a.ref] : undefined
      const x = target.x + (ref ? ref.x * target.w : 0),
        y = target.y + (ref ? ref.y * target.h : 0),
        w = ref ? ref.w * target.w : target.w,
        h = ref ? ref.h * target.h : target.h
      const shape = a.shape || 'underline',
        line = shape === 'underline'
      next = {
        ...a,
        type: 'shape',
        shape,
        x: x - 5,
        y: line ? y + h - 4 : y - 5,
        w: w + 10,
        h: line ? 10 : h + 10,
        layer: 2,
      }
    }
    const node = buildItem(next, old, items)
    if (a.type === 'mark') node.anchor = word(a.target)
    else if (old?.anchor && a.x == null && a.y == null) node.anchor = old.anchor
    if (old) items[items.indexOf(old)] = node
    else items.push(node)
  }
  if (items.filter((n) => !n.owner).length > 120) throw Error('白板上内容过多，请先擦掉用不到的板书。')
  const parts = t.say.map(readPart).filter((s) => s.text)
  const reset = t.draw.some((a) => a.type === 'clear')
  const previous = reset ? undefined : scene.progress
  const teaching = !!(parts.length || t.ask)
  const exists = (id?: string) => (id && items.some((n) => n.id === id) ? id : undefined)
  const changed = items.findLast((n) => !n.owner && !scene.items.includes(n))
  const focus = exists(parts.find((p) => exists(p.focus))?.focus) || changed?.id || exists(previous?.focus)
  if (parts.length === 1 && !exists(parts[0].focus)) parts[0].focus = focus
  const progress: Progress | undefined = teaching
    ? {
        round: (previous?.round || 0) + 1,
        ask: t.ask || undefined,
        next: t.next || undefined,
        focus,
      }
    : previous
  const log = scene.log
    .concat([
      {
        question,
        parts,
        ask: t.ask,
        time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      },
    ])
    .slice(-40)
  return {
    ...scene,
    topic: t.topic || scene.topic,
    items,
    progress,
    parts: teaching || reset ? parts : scene.parts,
    suggestions: t.suggest?.length ? t.suggest : ['这一步没看懂', '换个例子', '出道题考我'],
    question,
    log,
  }
}
export function brief(s: Scene) {
  return {
    topic: s.topic,
    同板续讲: {
      已讲轮数: s.progress?.round || 0,
      刚才指向: s.progress?.focus,
      上一轮问题: s.progress?.ask,
      后续思路: s.progress?.next,
      提醒: '先回应学生这句话。沿用原板，只讲一个小点，然后停下来等学生。',
    },
    items: s.items.slice(-140).map((n) => {
      const { src, pts, sourceText, refs, code, delay, ...v } = n
      return {
        ...v,
        pts: n.owner && pts ? pts.filter((_, i) => i % Math.ceil(pts.length / 18) === 0) : undefined,
        sourceText: sourceText?.slice(0, 2300),
        refs: refs?.slice(0, 50).map((r) => r.text.slice(0, 100)),
        code: code?.slice(0, 900),
      }
    }),
    parts: s.parts,
    recent: s.log.slice(-Math.min(s.progress?.round || 4, 4)).map((r) => [
      r.question.slice(0, 600),
      r.parts
        .map((p) => p.text)
        .join(' ')
        .slice(0, 600),
      r.ask || '',
    ]),
  }
}
