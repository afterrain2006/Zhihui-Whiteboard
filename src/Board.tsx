import { useEffect, useRef, useState, useLayoutEffect } from 'react'
import type { PointerEvent as PE, ReactNode } from 'react'
import {
  ArrowUpRight,
  Eye,
  EyeOff,
  Check,
  Circle,
  Code2,
  Eraser,
  Hand,
  Highlighter,
  Minus,
  MousePointer2,
  Move,
  PenLine,
  Plus,
  Redo2,
  Scan,
  Shapes,
  Square,
  Trash2,
  Type,
  Undo2,
  ChartSpline,
  Table2,
  Pencil,
  ArrowDownToLine,
  ArrowUpToLine,
  PanelRightOpen,
  Play,
  SkipForward,
} from 'lucide-react'
import { colors, H, W, uid, type Point, type Item, type Scene } from './protocol'
import { Shape, TypeBlock, Written } from './Ink'
import { GridTable, Plot, Quiz } from './Widgets'
export type Tool =
  'select' | 'pan' | 'pen' | 'marker' | 'erase' | 'text' | 'rect' | 'ellipse' | 'arrow' | 'line'
export type Playback = { run: number; revealed: Record<string, number>; pending: string[] }
type Props = {
  scene: Scene
  change: (s: Scene, transient?: boolean) => void
  read: () => Scene
  focus: string
  play?: Playback
  answer: (n: Item, i: number) => void
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
  open: (name: string) => void
  replay: () => void
  stop: () => void
  notice: (s: string) => void
  sidebar: boolean
  toggleSidebar: () => void
  insert: (type: string) => void
  fitKey: number
  pen: boolean
  togglePen: () => void
}
const icons: Record<Tool, ReactNode> = {
  select: <MousePointer2 />,
  pan: <Hand />,
  pen: <PenLine />,
  marker: <Highlighter />,
  erase: <Eraser />,
  text: <Type />,
  rect: <Square />,
  ellipse: <Circle />,
  line: <Minus />,
  arrow: <ArrowUpRight />,
}
const labels: Record<Tool, string> = {
  select: '选择与移动 (V)',
  pan: '平移 (H)',
  pen: '画笔 (P)',
  marker: '荧光笔 (M)',
  erase: '橡皮擦 (E)',
  text: '文本框 (T)',
  rect: '矩形',
  ellipse: '椭圆',
  line: '直线',
  arrow: '箭头',
}
export const palette = [
  colors.ink,
  colors.blue,
  colors.violet,
  colors.red,
  colors.orange,
  colors.green,
  colors.yellow,
]
const bound = (a: number, l: number, h: number) => Math.min(h, Math.max(l, a))
function newStroke(tool: Tool, pts: Point[], color: string, thick: number, id: string): Item {
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1])
  const x = Math.min(...xs),
    y = Math.min(...ys),
    w = Math.max(3, Math.max(...xs) - x),
    h = Math.max(3, Math.max(...ys) - y)
  const n: Item = { owner: 'me', id, type: 'shape', shape: tool, x, y, w, h, thick, color, layer: 5 }
  if (tool === 'pen' || tool === 'marker') {
    n.type = 'stroke'
    n.style = tool
    n.pts = pts.map((p) => [p[0] - x, p[1] - y])
    n.thick = tool === 'marker' ? thick * 5 + 9 : thick
    if (n.pts.length === 1) n.pts.push([0.35, 0.1])
  }
  if (tool === 'arrow' || tool === 'line') {
    const [sx, sy] = pts[0],
      [ex, ey] = pts.at(-1)!
    n.w = Math.max(3, Math.hypot(ex - sx, ey - sy))
    n.h = 3
    n.x = (sx + ex - n.w) * 0.5
    n.y = (sy + ey - 3) * 0.5
    n.angle = (Math.atan2(ey - sy, ex - sx) * 180) / Math.PI - (Math.atan2(3, n.w) * 180) / Math.PI
  }
  return n
}
function Content({
  n,
  ms,
  update,
  answer,
}: {
  n: Item
  ms: number
  update: (v: number, done?: boolean) => void
  answer: (i: number) => void
}) {
  const props = { n, ms, update, onAnswer: answer }
  switch (n.type) {
    case 'shape':
    case 'stroke':
      return <Shape n={n} ms={ms} />
    case 'write':
      return <Written n={n} ms={ms} />
    case 'plot':
    case 'custom':
      return <Plot {...props} />
    case 'table':
      return <GridTable n={n} ms={ms} />
    case 'quiz':
      return <Quiz {...props} />
    case 'image':
      return <img draggable={false} alt={n.title} width="100%" height="100%" src={n.src} />
    default:
      return <TypeBlock n={n} ms={ms} />
  }
}
type Drag = {
  x: number
  y: number
  id: string
  kind: 'pan' | 'draw' | 'move' | 'resize'
  n?: Item
  pts: Point[]
  from: Point
}
export function Board(p: Props) {
  const [tool, setTool] = useState<Tool>('select'),
    [menu, setMenu] = useState(''),
    [sel, select] = useState(''),
    [edit, setEdit] = useState('')
  const [ink, setInk] = useState<string>(colors.blue),
    [marker, setMarker] = useState<string>(colors.yellow),
    [thick, setThick] = useState(3.5)
  const [hideDrafts, setHidden] = useState(false)
  const hasDrafts = p.scene.items.some((n) => n.owner && n.type !== 'image')
  const isQuiz = p.scene.items.some((n) => n.type === 'quiz')
  useEffect(() => {
    select('')
    setMenu('')
    if (isQuiz && hasDrafts) setHidden(true)
    else setHidden(false)
  }, [isQuiz, p.fitKey])
  useEffect(() => {
    if (!edit) select('')
  }, [p.scene.log])
  const [zoom, setZoom] = useState(1),
    [fit, setFit] = useState(0.85),
    [offset, shift] = useState<Point>([0, 0])
  const [draft, setDraft] = useState<Item>(),
    [text, write] = useState(''),
    [space, hold] = useState(false)
  const area = useRef<HTMLDivElement>(null),
    surface = useRef<HTMLDivElement>(null),
    drag = useRef<Drag | null>(null)
  const scale = fit * zoom,
    strokeColor = tool === 'marker' ? marker : ink
  const selected = p.scene.items.find((n) => n.id === sel),
    dragging = useRef(false)
  function item(id: string) {
    return p.read().items.find((a) => a.id === id)
  }
  function patch(id: string, changes: Partial<Item>, transient = false) {
    const s = p.read()
    if (!s.items.some((n) => n.id === id)) return
    const host = s.items.find((n) => n.id === id)!
    const next = { ...host, ...changes }
    if (changes.x !== undefined || changes.w !== undefined) delete next.anchor
    p.change(
      {
        ...s,
        items: s.items.map((v) =>
          v.id === id
            ? next
            : v.anchor === id
              ? {
                  ...v,
                  x: next.x + ((v.x - host.x) * next.w) / host.w,
                  y: next.y + ((v.y - host.y) * next.h) / host.h,
                  w: (v.w * next.w) / host.w,
                  h: (v.h * next.h) / host.h,
                }
              : v,
        ),
      },
      transient,
    )
  }
  function add(n: Item) {
    const s = p.read()
    p.change({ ...s, items: [...s.items, n] })
  }
  function del(id: string) {
    if (!id) return
    const s = p.read()
    p.change({ ...s, items: s.items.filter((a) => a.id !== id && a.anchor !== id) })
    select('')
    setEdit('')
  }
  const reset = () => {
    setZoom(1)
    shift([0, 0])
  }
  useLayoutEffect(() => {
    const el = area.current!
    const ob = new ResizeObserver(() =>
      setFit(Math.max(0.14, Math.min(el.clientWidth / W, el.clientHeight / H))),
    )
    ob.observe(el)
    return () => ob.disconnect()
  }, [])
  useEffect(() => {
    reset()
    select('')
    setMenu('')
    setTool('select')
    setEdit('')
  }, [p.fitKey])
  function pick(v: Tool) {
    if (!['select', 'pan', 'erase'].includes(v)) setHidden(false)
    setTool(v)
    select('')
    setMenu(['pen', 'marker'].includes(v) && (v !== tool || menu !== 'pen') ? 'pen' : '')
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.target as HTMLElement)?.closest('textarea,input,select,[contenteditable],.dialog') ||
        document.querySelector('.dialog')
      )
        return
      const k = e.key.toLowerCase()
      if (e.ctrlKey || e.metaKey) {
        if (k === 'z' || k === 'y') {
          e.preventDefault()
          k === 'y' || e.shiftKey ? p.redo() : p.undo()
        }
        return
      }
      if (k === ' ') {
        e.preventDefault()
        hold(true)
        return
      }
      if (k === 'escape') {
        pick('select')
        return
      }
      if ((k === 'backspace' || k === 'delete') && selected) {
        e.preventDefault()
        del(sel)
        return
      }
      const v = ({ v: 'select', p: 'pen', m: 'marker', t: 'text', h: 'pan', e: 'erase' } as any)[k]
      if (v) pick(v)
    }
    const up = (e: KeyboardEvent) => {
      if (e.key === ' ') hold(false)
    }
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', up)
    }
  })
  function xy(e: PE): Point {
    const r = surface.current!.getBoundingClientRect()
    return [
      Math.round(((e.clientX - r.left) / scale) * 10) / 10,
      Math.round(((e.clientY - r.top) / scale) * 10) / 10,
    ]
  }
  function startEdit(n: Item) {
    if (['text', 'math', 'write'].includes(n.type)) {
      select(n.id)
      setEdit(n.id)
      write(n.text || '')
    }
  }
  function endEdit(id: string, value: string) {
    if (!id) return
    const n = item(id)
    if (n && value.trim() !== n.text) {
      if (value.trim()) patch(id, { text: value.trim() })
      else del(id)
    } else if (n && !n.text) del(id)
    setEdit('')
  }
  function down(e: PE<HTMLDivElement>) {
    if (drag.current || e.button === 2) return
    setMenu('')
    const target = e.target as HTMLElement
    if (target.closest('[data-skip]')) return
    const id = target.closest<HTMLElement>('[data-id]')?.dataset.id || '',
      n = item(id)
    const isMove = target.closest('[data-move]'),
      resize = target.closest('[data-resize]')
    if (edit) {
      if (!target.closest('textarea')) (document.activeElement as HTMLElement)?.blur()
      return
    }
    if (
      !space &&
      e.button === 0 &&
      tool === 'select' &&
      !isMove &&
      !resize &&
      target.closest('[data-ui]')
    ) {
      if (!target.closest('input,button,[data-control],summary,details')) select(id)
      return
    }
    const [x, y] = xy(e)
    if (tool === 'erase' && !space && e.button === 0) {
      if (n?.type === 'image') {
        p.notice('请用选择工具选中资料，再点删除。')
        return
      }
      if (n) del(id)
      return
    }
    if (tool === 'text' && !space && e.button === 0) {
      e.preventDefault()
      if (n && n.type === 'text' && n.owner) {
        pick('select')
        startEdit(n)
        return
      }
      const node: Item = {
        type: 'text',
        id: 'me_' + uid(),
        x: bound(x - 8, -50, 930),
        y: bound(y - 28, -60, 570),
        w: Math.max(180, Math.min(340, 1110 - x)),
        h: 86,
        size: 29,
        text: '',
        owner: 'me',
        color: ink,
        layer: 6,
      }
      add(node)
      pick('select')
      startEdit(node)
      return
    }
    e.preventDefault()
    const d: Drag = { id, kind: 'pan', pts: [[x, y]], x: e.clientX, y: e.clientY, from: offset, n }
    if (tool === 'pan' || space || e.button === 1) select('')
    else if (tool === 'select') {
      select(id)
      if (n) d.kind = resize ? 'resize' : 'move'
    } else {
      d.id = 'me_' + uid()
      d.kind = 'draw'
      setDraft(newStroke(tool, d.pts, strokeColor, thick, d.id))
    }
    surface.current!.parentElement!.setPointerCapture(e.pointerId)
    drag.current = d
    dragging.current = false
  }
  function move(e: PE) {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y
    if (!dragging.current && Math.hypot(dx, dy) < 2) return
    dragging.current = true
    if (d.kind === 'pan') shift([d.from[0] + dx, d.from[1] + dy])
    if (d.kind === 'draw') {
      if (d.pts.length < 4000) d.pts.push(xy(e))
      setDraft(newStroke(tool, d.pts, strokeColor, thick, d.id))
    }
    if (d.kind === 'move' && d.n) patch(d.id, { x: d.n.x + dx / scale, y: d.n.y + dy / scale }, true)
    if (d.kind === 'resize' && d.n) {
      const w = bound(d.n.w + dx / scale, 24, 2000),
        h = d.n.type === 'image' ? (w * d.n.h) / d.n.w : bound(d.n.h + dy / scale, 16, 1500)
      patch(d.id, { w, h, pts: d.n.pts?.map(([x, y]) => [(x * w) / d.n!.w, (y * h) / d.n!.h]) }, true)
    }
  }
  function up() {
    const d = drag.current
    if (!d) return
    drag.current = null
    if (d.kind === 'draw') {
      if (d.pts.length > 1 || ['pen', 'marker'].includes(tool))
        add(newStroke(tool, d.pts, strokeColor, thick, d.id))
      setDraft(undefined)
    } else if (dragging.current && ['move', 'resize'].includes(d.kind)) p.change(p.read())
    dragging.current = false
  }
  const widget = ['plot', 'custom', 'quiz']
  function changeZoom(factor: number) {
    setZoom(bound(zoom * factor, 0.48, 3.5))
    if (Math.abs(zoom * factor - 1) < 0.01) shift([0, 0])
  }
  function toolButton(t: Tool) {
    return (
      <button
        key={t}
        className={tool === t ? 'chosen' : ''}
        title={labels[t]}
        aria-label={labels[t]}
        onClick={() => pick(t)}
      >
        {icons[t]}
        {(t === 'pen' || t === 'marker') && (
          <span className="pen-bar" style={{ background: t === 'pen' ? ink : marker }} />
        )}
      </button>
    )
  }
  const currentTool = space ? 'pan' : tool
  return (
    <>
      <div
        className={'viewport tool-' + currentTool}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={(e) => {
          if ((e.target as HTMLElement).closest('input,textarea,.custom-confirm')) return
          if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 2) changeZoom(e.deltaY < 0 ? 1.1 : 1 / 1.1)
        }}
      >
        <div ref={area} className="area" />
        <div
          className="surface"
          ref={surface}
          style={{
            width: W,
            height: H,
            transform: `translate(calc(-50% + ${offset[0]}px),calc(-50% + ${offset[1]}px)) scale(${scale})`,
          }}
        >
          {p.scene.items.concat(draft ? [draft] : []).map((n) => {
            if (p.play?.pending.includes(n.id)) return null
            if (hideDrafts && n.owner && n.type !== 'image') return null
            const ms = p.play?.revealed[n.id] || 0
            const active = sel === n.id && tool === 'select',
              iswidget = widget.includes(n.type)
            return (
              <div
                key={n.id}
                data-id={n.id}
                className={
                  'item ' +
                  (active ? 'selected ' : '') +
                  (p.focus === n.id ? 'focused ' : '') +
                  (iswidget ? 'widget ' : '') +
                  'kind-' +
                  n.type
                }
                onDoubleClick={() => {
                  if (tool === 'select') startEdit(n)
                }}
                style={{
                  left: n.x,
                  top: n.y,
                  width: n.w,
                  height: n.h,
                  transform: 'rotate(' + (n.angle || 0) + 'deg)',
                  zIndex: (n.layer ?? 0) + 5 + (active ? 15 : 0),
                }}
              >
                {edit === n.id ? (
                  <textarea
                    className="edit-on-board"
                    autoFocus
                    value={text}
                    onChange={(e) => write(e.target.value)}
                    onBlur={(e) => endEdit(n.id, e.target.value)}
                    data-skip="true"
                    style={{ color: n.color, fontSize: n.size, fontWeight: n.bold ? 700 : 400 }}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) return
                      if (e.key === 'Escape') {
                        e.currentTarget.value = n.text || ''
                        e.currentTarget.blur()
                      }
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        e.currentTarget.blur()
                      }
                    }}
                  />
                ) : (
                  <Content
                    n={n}
                    key={ms && !iswidget ? p.play?.run : 0}
                    ms={ms}
                    update={(v, done) => {
                      if (item(n.id)?.value !== v || done) patch(n.id, { value: v }, !done)
                    }}
                    answer={(i) => p.answer(n, i)}
                  />
                )}
                {active && !edit && (
                  <>
                    <i className="grip" data-resize="true" />
                    <div
                      className="selection-bar"
                      style={{
                        transform: 'scale(' + 1 / scale + ')',
                        top: n.y < 50 ? undefined : -42 / scale,
                        bottom: n.y < 50 ? -42 / scale : undefined,
                      }}
                    >
                      <button data-move="true" title="移动">
                        <Move />
                      </button>
                      {['math', 'text', 'write'].includes(n.type) && (
                        <button data-skip onClick={() => startEdit(n)} title="编辑文字">
                          <Pencil />
                        </button>
                      )}
                      {!iswidget && n.type !== 'image' && (
                        <button
                          data-skip
                          title="换色"
                          onClick={() =>
                            patch(n.id, {
                              color: palette[(palette.indexOf(n.color as any) + 1) % palette.length],
                            })
                          }
                          style={{ color: n.color }}
                        >
                          <Circle fill="currentColor" />
                        </button>
                      )}
                      <button
                        data-skip
                        title="移到上层"
                        onClick={() => patch(n.id, { layer: Math.min(12, (n.layer || 0) + 1) })}
                      >
                        <ArrowUpToLine />
                      </button>
                      <button
                        data-skip
                        title="移到下层"
                        onClick={() => patch(n.id, { layer: Math.max(-4, (n.layer || 0) - 1) })}
                      >
                        <ArrowDownToLine />
                      </button>
                      <button data-skip title="删除对象" onClick={() => del(n.id)}>
                        <Trash2 />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <div className="tool-group">
        <div className="toolbar">
          {(['select', 'pan'] as Tool[]).map(toolButton)}
          <i className="split" />
          {(['pen', 'marker', 'erase', 'text'] as Tool[]).map(toolButton)}
          <button
            aria-label="图形和组件"
            title="图形和组件"
            className={
              menu === 'more' || ['rect', 'ellipse', 'arrow', 'line'].includes(tool) ? 'chosen' : ''
            }
            onClick={() => setMenu(menu === 'more' ? '' : 'more')}
          >
            <Shapes />
          </button>
          <i className="split" />
          <button aria-label="撤销" title="撤销 (Ctrl+Z)" disabled={!p.canUndo} onClick={p.undo}>
            <Undo2 />
          </button>
          <button aria-label="重做" title="重做 (Ctrl+Y)" disabled={!p.canRedo} onClick={p.redo}>
            <Redo2 />
          </button>
        </div>
        {menu === 'pen' && (
          <div className="pen-opts pop">
            {palette.map((c) => (
              <button
                key={c}
                style={{ background: c }}
                title={c}
                onClick={() => (tool === 'marker' ? setMarker(c) : setInk(c))}
              >
                {c === strokeColor && <Check size={14} color="white" />}
              </button>
            ))}
            <i className="split" />
            {[2, 3.5, 6, 10].map((t) => (
              <button
                key={t}
                title={t + 'px'}
                className={t === thick ? 'chosen' : ''}
                onClick={() => setThick(t)}
              >
                <i style={{ width: t + 1, height: t + 1, background: strokeColor }} />
              </button>
            ))}
          </div>
        )}
        {menu === 'more' && (
          <div className="pop tool-more">
            <div>{(['arrow', 'rect', 'ellipse', 'line'] as Tool[]).map(toolButton)}</div>
            <button
              onClick={() => {
                pick('select')
                p.insert('plot')
              }}
            >
              <ChartSpline />
              函数图
            </button>
            <button
              onClick={() => {
                pick('select')
                p.insert('table')
              }}
            >
              <Table2 />
              表格
            </button>
            <button
              onClick={() => {
                pick('select')
                p.open('commands')
              }}
            >
              <Code2 />
              白板指令
            </button>
          </div>
        )}
      </div>
      <div className="view-controls">
        <button aria-label="缩小" title="缩小" onClick={() => changeZoom(1 / 1.15)}>
          <Minus />
        </button>
        <button onClick={reset} title="恢复默认大小" className="percent">
          {Math.round(zoom * 100)}%
        </button>
        <button aria-label="放大" title="放大" onClick={() => changeZoom(1.15)}>
          <Plus />
        </button>
        <i className="split" />
        <button aria-label="适应窗口" title="适应窗口" onClick={reset}>
          <Scan />
        </button>
      </div>
      <div className="play-controls">
        {hasDrafts && (
          <>
            <button
              className={'draft-toggle ' + (hideDrafts ? 'chosen' : '')}
              aria-label={hideDrafts ? '显示草稿' : '隐藏草稿'}
              title={hideDrafts ? '显示草稿' : '隐藏草稿'}
              onClick={() => {
                setHidden(!hideDrafts)
                select('')
              }}
            >
              {hideDrafts ? <EyeOff /> : <Eye />}
              <span>{hideDrafts ? '显示草稿' : '草稿'}</span>
            </button>
            <i className="split" />
          </>
        )}
        <button
          onClick={p.togglePen}
          className={'pen-mode ' + (p.pen ? 'on' : '')}
          title="是否逐笔绘制 AI 板书"
        >
          <PenLine size={15} />
          手写动效
          <i />
        </button>
        <i className="split" />
        <button
          title={p.play ? '直接显示完整板书' : '重播当前板书'}
          onClick={p.play ? p.stop : p.replay}
          aria-label={p.play ? '跳过动效' : '重播板书'}
        >
          {p.play ? <SkipForward /> : <Play />}
        </button>
      </div>
      {!p.sidebar && (
        <button className="open-right" title="展开讲解" onClick={p.toggleSidebar}>
          <PanelRightOpen />
        </button>
      )}
    </>
  )
}
