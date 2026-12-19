import { H, W, type Item, type Scene } from './protocol'

export type Scope = 'board' | 'drafts'
export type BoardPacket = {
  scope: Scope
  frame: { x: number; y: number; w: number; h: number }
  items: ReturnType<typeof summarize>[]
  count: number
}
export type Preview = { data: BoardPacket; image: string }
export type Attachment = { data: BoardPacket; image?: string }

export function isDraft(n: Item) {
  return n.owner === 'me' && n.type !== 'image'
}

// Keep only explicit, visible teaching fields. In particular do not forward old turns,
// file names, image source bytes, hidden answers, custom JavaScript or API settings.
function summarize(n: Item) {
  return {
    id: n.id,
    type: n.type,
    owner: n.owner,
    x: n.x,
    y: n.y,
    w: n.w,
    h: n.h,
    angle: n.angle,
    text: n.text,
    title: n.type === 'image' ? undefined : n.title,
    color: n.color,
    shape: n.shape,
    rows: n.rows,
    choices: n.choices,
    choice: n.choice,
    fn: n.fn,
    label: n.label,
    value: n.value,
    compare: n.compare,
    refs: n.refs?.slice(0, 50).map((a) => a.text.slice(0, 110)),
    pts: n.pts?.filter((_, i, list) => i % Math.ceil(list.length / 20) === 0 || i === list.length - 1),
  }
}

function extent(items: Item[], scope: Scope) {
  let left = scope === 'board' ? 0 : Infinity,
    top = left
  let right = scope === 'board' ? W : -Infinity,
    bottom = scope === 'board' ? H : -Infinity
  for (const n of items) {
    const angle = ((n.angle || 0) * Math.PI) / 180
    const cos = Math.abs(Math.cos(angle)),
      sin = Math.abs(Math.sin(angle))
    const cx = n.x + n.w / 2,
      cy = n.y + n.h / 2
    const dx = (n.w * cos + n.h * sin) / 2 + Math.max(16, n.thick || 0),
      dy = (n.w * sin + n.h * cos) / 2 + Math.max(16, n.thick || 0)
    left = Math.min(left, cx - dx)
    top = Math.min(top, cy - dy)
    right = Math.max(right, cx + dx)
    bottom = Math.max(bottom, cy + dy)
  }
  const w = Math.max(260, Math.ceil(right - left)),
    h = Math.max(140, Math.ceil(bottom - top))
  const x = Math.floor((left + right - w) / 2),
    y = Math.floor((top + bottom - h) / 2)
  if (![w, h, x, y].every(Number.isFinite) || w > 14000 || h > 14000)
    throw Error('对象分布得太远，请把要提问的内容移近一些。')
  return { x, y, w, h }
}

function drawControls(copy: HTMLElement, original: HTMLElement) {
  copy.querySelectorAll('.grip,.selection-bar,iframe').forEach((n) => n.remove())
  copy.querySelectorAll('.selected,.focused').forEach((n) => n.classList.remove('selected', 'focused'))
  // The image renderer treats inner SVG as an opaque node. Put each KaTeX label
  // in the HTML layout layer to retain its fonts, superscripts and fractions.
  copy.querySelectorAll<SVGForeignObjectElement>('.interactive-graph foreignObject').forEach((fo) => {
    const host = fo.closest<HTMLElement>('.graph-body')
    const label = fo.firstElementChild as HTMLElement | null
    const view = fo.ownerSVGElement?.viewBox.baseVal
    if (!host || !label || !view) return
    host.style.position = 'relative'
    Object.assign(label.style, {
      position: 'absolute',
      left: (100 * fo.x.baseVal.value) / view.width + '%',
      top: (100 * fo.y.baseVal.value) / view.height + '%',
      width: 'max-content',
      fontSize: (100 * parseFloat(label.style.fontSize)) / view.width + 'cqw',
    })
    host.append(label)
    fo.remove()
  })
  copy.querySelectorAll('.custom-confirm details').forEach((el) => el.remove())
  copy.querySelectorAll('canvas').forEach((c, i) => {
    const canvas = original.querySelectorAll('canvas')[i]
    if (!canvas) return
    const img = new Image()
    img.src = canvas.toDataURL('image/png')
    img.style.cssText = 'width:100%;height:100%;object-fit:contain'
    c.replaceWith(img)
  })
  copy.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((slider) => {
    const pc = (100 * (+slider.value - +slider.min)) / (+slider.max - +slider.min)
    const track = document.createElement('div')
    track.style.cssText = 'position:absolute;top:18%;left:0;width:100%;height:6px;border-radius:6px'
    track.style.background = slider.style.background
    const dot = document.createElement('div')
    dot.style.cssText =
      'height:20px;width:20px;background:#7757ee;border:2px solid white;position:absolute;top:-7px;border-radius:50%;left:calc(' +
      pc +
      '% - 10px)'
    track.append(dot)
    slider.replaceWith(track)
  })
  // An element is copied into a different coordinate system. Keep SVG clip paths local.
  copy.querySelectorAll<SVGElement>('[clip-path]').forEach((n) => {
    const clip = n.getAttribute('clip-path')
    if (clip?.startsWith('url(#')) n.style.clipPath = clip
  })
}

export async function captureBoard(s: Scene, scope: Scope): Promise<Preview> {
  const { toCanvas } = await import('html-to-image')
  await document.fonts.ready
  // Capture the drawing layer only. Panning and the toolbar never change the output.
  const board = document.querySelector<HTMLElement>('.viewport > .surface')
  if (!board) throw Error('白板还没有准备好。')
  const visible = new Map(
    Array.from(board.querySelectorAll<HTMLElement>(':scope > [data-id]')).map((el) => [el.dataset.id, el]),
  )
  const items = s.items.filter((n) => visible.has(n.id) && (scope === 'board' || isDraft(n)))
  if (!items.length)
    throw Error(
      scope === 'drafts'
        ? '当前没有可见草稿。请先用画笔或文本框写下思路，或点「显示草稿」。'
        : '白板还是空的。用上方画笔或 T 文本框写下问题，再来提问。',
    )
  const frame = extent(items, scope)
  const data: BoardPacket = {
    scope,
    frame,
    count: items.length,
    items: [...items]
      .sort(
        (a, b) =>
          Number(b.type === 'text') - Number(a.type === 'text') || Number(isDraft(b)) - Number(isDraft(a)),
      )
      .slice(0, 180)
      .map(summarize),
  }
  const staging = document.createElement('div')
  staging.style.cssText = 'position:fixed;left:-30000px;top:0;pointer-events:none;z-index:-1000'
  const canvas = document.createElement('div')
  canvas.className = 'snapshot-paper'
  canvas.style.cssText =
    'position:relative;isolation:isolate;overflow:hidden;background:#fff;width:' +
    frame.w +
    'px;height:' +
    frame.h +
    'px'
  staging.appendChild(canvas)
  for (const n of items) {
    const source = visible.get(n.id)!
    const copy = source.cloneNode(true) as HTMLElement
    drawControls(copy, source)
    Object.assign(copy.style, {
      left: n.x - frame.x + 'px',
      top: n.y - frame.y + 'px',
      zIndex: String((n.layer || 0) + 5),
    })
    canvas.append(copy)
  }
  document.body.append(staging)
  try {
    await Promise.all(Array.from(canvas.querySelectorAll('img'), (img) => img.decode()))
    const ratio = Math.min(3, 1920 / Math.max(frame.w, frame.h))
    const flat = await toCanvas(canvas, {
      width: frame.w,
      height: frame.h,
      pixelRatio: ratio,
      preferredFontFormat: 'woff2',
      backgroundColor: '#fff',
    })
    const image = flat.toDataURL('image/png')
    if (!image.startsWith('data:image/png;base64,')) throw Error('浏览器没有生成有效的白板图片。')
    if (image.length > 14 * 1024 * 1024) throw Error('画面太大，建议改成只发草稿。')
    return { data, image }
  } finally {
    staging.remove()
  }
}
