import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { get, set as store } from 'idb-keyval'
import {
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Check,
  CloudCheck,
  CodeXml,
  Download,
  History,
  LoaderCircle,
  MessageCircleQuestion,
  PanelRightClose,
  Paperclip,
  ScanLine,
  PenLine,
  Plus,
  Settings,
  Sparkles,
  Square,
  Upload,
  Volume2,
  X,
  Expand,
  Minimize,
} from 'lucide-react'
import { Board, type Playback } from './Board'
import { Dialog, engines } from './Dialogs'
import { AskBoard } from './AskBoard'
import type { Attachment, Scope } from './snapshot'
import {
  applyTurn,
  readTurn,
  brief,
  defaults,
  type Scene,
  type Settings as Config,
  type Item,
} from './protocol'
import { initial, demo, lessons, answerTurn } from './lessons'
import { checkTeaching, replyBudget } from './teaching'
import { inkReady, Rich } from './Ink'
import './style.css'
import './dialogs.css'
const id = 'zhihui-v1'
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
function validate(raw: string) {
  const f = JSON.parse(raw)
  if (
    !f ||
    f.format !== 'zhihui-1' ||
    !f.scene ||
    !Array.isArray(f.scene.items) ||
    f.scene.items.length > 1800
  )
    throw Error('这不是有效的知绘课堂文件。')
  const s: Scene = f.scene
  const str = (x: unknown) => typeof x === 'string'
  if (
    !str(s.topic) ||
    !str(s.lesson) ||
    !str(s.question) ||
    !Array.isArray(s.suggestions) ||
    !s.suggestions.every(str) ||
    !Array.isArray(s.parts) ||
    !s.parts.every((p) => str(p.text)) ||
    (s.progress !== undefined &&
      (!s.progress ||
        !Number.isSafeInteger(s.progress.round) ||
        s.progress.round < 0 ||
        [s.progress.ask, s.progress.next, s.progress.focus].some((x) => x !== undefined && !str(x)))) ||
    !Array.isArray(s.log) ||
    !s.log.every(
      (r) =>
        str(r.question) &&
        Array.isArray(r.parts) &&
        r.parts.every((p) => str(p.text)) &&
        str(r.time) &&
        (r.ask === undefined || str(r.ask)),
    )
  )
    throw Error('课堂记录不完整。')
  for (const n of s.items) {
    if (
      !n ||
      !str(n.id) ||
      !['image', 'write', 'stroke', 'text', 'math', 'table', 'quiz', 'plot', 'shape', 'custom'].includes(
        n.type,
      ) ||
      ![n.x, n.y, n.w, n.h].every(Number.isFinite) ||
      n.w <= 0 ||
      n.h <= 0 ||
      n.w > 6000 ||
      n.h > 6000
    )
      throw Error('课堂对象不完整。')
    if (n.type === 'image' && !/^data:image\/(?:png|jpeg|webp);base64,/.test(n.src || ''))
      throw Error('只支持内嵌图片。')
    if (
      n.type === 'stroke' &&
      (!Array.isArray(n.pts) ||
        n.pts.some((p) => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)))
    )
      throw Error('笔迹数据缺失。')
    if (
      n.type === 'table' &&
      (!Array.isArray(n.rows) || !n.rows.every((r) => Array.isArray(r) && r.every(str)))
    )
      throw Error('表格数据缺失。')
    if (n.type === 'quiz' && (!Array.isArray(n.choices) || !n.choices.every(str) || !str(n.title)))
      throw Error('题目数据缺失。')
    if (n.type === 'custom' && (!str(n.code) || n.code!.length > 9000)) throw Error('自定义组件代码不完整。')
    if ((n.type === 'plot' || n.type === 'custom') && ![n.value, n.min, n.max, n.step].every(Number.isFinite))
      throw Error('组件参数不完整。')
    if (n.type === 'plot' && !['parabola', 'step', 'fraction', 'line', 'sin'].includes(n.fn || ''))
      throw Error('未知图像类型。')
    if (
      (n.owner && n.owner !== 'me') ||
      (n.refs && (!Array.isArray(n.refs) || n.refs.some((r) => !str(r.text))))
    )
      throw Error('资料格式无效。')
    if (n.size != null && (!Number.isFinite(n.size) || n.size > 150)) throw Error('文字大小无效。')
    if (['write', 'math', 'text'].includes(n.type) && !str(n.text)) throw Error('文字缺失。')
  }
  return s
}
function speech(s: Scene) {
  if (!window.speechSynthesis) return false
  speechSynthesis.cancel()
  const v = new SpeechSynthesisUtterance(
    s.parts
      .map((t) => t.text)
      .concat(s.progress?.ask || [])
      .filter(Boolean)
      .join('。')
      .replace(/[\$*{}\\]/g, '')
      .replaceAll('^2', '的平方')
      .replaceAll('>', '大于')
      .replaceAll('<', '小于')
      .replaceAll('=', '等于'),
  )
  v.lang = 'zh-CN'
  v.rate = 1
  speechSynthesis.speak(v)
  return true
}
// Show whole older exchanges only when they leave the current exchange fully in view.
function Earlier({ scene }: { scene: Scene }) {
  const ref = useRef<HTMLDivElement>(null)
  const round = scene.progress?.round || 1
  const records = scene.log.slice(-Math.min(round, 3), -1)
  useLayoutEffect(() => {
    const el = ref.current
    const notes = el?.parentElement
    if (!el || !notes) return
    const fit = () => {
      const cards = Array.from(el.children) as HTMLElement[]
      for (const card of cards) card.hidden = true
      for (const card of cards.reverse()) {
        card.hidden = false
        if (notes.scrollHeight > notes.clientHeight + 1) {
          card.hidden = true
          break
        }
      }
    }
    fit()
    const observer = new ResizeObserver(fit)
    for (const child of Array.from(notes.children)) if (child !== el) observer.observe(child)
    observer.observe(notes)
    return () => observer.disconnect()
  }, [scene.log])
  if (!records.length) return null
  return (
    <div ref={ref} className="earlier">
      {records.map((r, i) => (
        <div key={i} className="exchange">
          {r.question && <div className="prior-question">{r.question}</div>}
          <div className="past-say">
            <span className="past-turn">第 {round - records.length + i} 轮</span>
            <div>
              {r.parts.map((p, j) => (
                <p key={j}>
                  <Rich s={p.text} />
                </p>
              ))}
              {r.ask && (
                <p className="past-ask">
                  <Rich s={r.ask} />
                </p>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
function App({ first, preferences }: { first: Scene; preferences: Config }) {
  const [scene, render] = useState(first),
    ref = useRef(first),
    [cfg, config] = useState(preferences),
    [secret, setKey] = useState('')
  const [modal, open] = useState(''),
    [menu, show] = useState(''),
    [msg, toast] = useState(''),
    [file, setFile] = useState<File>(),
    [insert, addWhich] = useState<'plot' | 'table'>('plot')
  const [text, write] = useState(''),
    [busy, loading] = useState(''),
    [play, playing] = useState<Playback>(),
    [focus, point] = useState('')
  const [sidebar, side] = useState(window.innerWidth > 800 || window.innerHeight > window.innerWidth),
    [fitKey, fit] = useState(0),
    [saved, saveState] = useState('保存中')
  const [, refresh] = useState(0),
    input = useRef<HTMLTextAreaElement>(null),
    right = useRef<HTMLDivElement>(null)
  const past = useRef<Scene[]>([]),
    future = useRef<Scene[]>([]),
    before = useRef<Scene | null>(null),
    changed = useRef(0)
  const timer = useRef<number>(0),
    keyframe = useRef(0),
    controller = useRef<AbortController | null>(null)
  const [wide, fullscreen] = useState(false)
  const [scope, setScope] = useState<Scope>('board')
  const backToQuestion = useRef(false)
  function closeDialog() {
    if (modal === 'settings' && backToQuestion.current) open('ask')
    else open('')
    backToQuestion.current = false
  }
  function notice(v: string) {
    toast(v)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => toast(''), 3600)
  }
  function stop() {
    keyframe.current++
    playing(undefined)
    window.speechSynthesis?.cancel()
  }
  function cancel() {
    controller.current?.abort()
    controller.current = null
    loading('')
    stop()
  }
  function load(s: Scene) {
    ref.current = s
    render(s)
    refresh((x) => x + 1)
  }
  function change(s: Scene, transient = false) {
    const old = before.current || ref.current
    if (transient) {
      before.current = old
      load(s)
      return
    }
    before.current = null
    if (s === old) return
    past.current.push(old)
    if (past.current.length > 60) past.current.shift()
    future.current = []
    changed.current++
    load(s)
  }
  function undo() {
    const v = past.current.pop()
    if (!v) return
    cancel()
    before.current = null
    future.current.push(ref.current)
    changed.current++
    load(v)
  }
  function redo() {
    const v = future.current.pop()
    if (!v) return
    cancel()
    before.current = null
    past.current.push(ref.current)
    changed.current++
    load(v)
  }
  function animate(s: Scene, nodes: Item[], force = false) {
    stop()
    point('')
    if (cfg.voice && !speech(s)) notice('浏览器没有提供语音朗读。')
    if ((!cfg.pen && !force) || !nodes.length) return
    const run = keyframe.current
    let plan: Playback = { run, pending: nodes.map((n) => n.id), revealed: {} }
    playing(plan)
    void (async () => {
      await inkReady
      const cost = nodes.map((n) =>
        n.type === 'write'
          ? Math.min(3200, 165 * (n.text?.length || 1))
          : n.type === 'stroke'
            ? Math.min(1350, 260 + (n.pts?.length || 1) * 3)
            : n.type === 'plot'
              ? 560
              : n.type === 'table'
                ? 840
                : n.type === 'shape'
                  ? 275
                  : 210,
      )
      const rate = Math.min(1, 10000 / cost.reduce((a, b) => a + b, 0)) / cfg.speed
      for (let i = 0; i < nodes.length; i++) {
        if (keyframe.current !== run) return
        const n = nodes[i],
          ms = Math.round(cost[i] * rate)
        if (n.delay) await pause(n.delay)
        if (keyframe.current !== run) return
        plan = { ...plan, pending: plan.pending.slice(1), revealed: { ...plan.revealed, [n.id]: ms } }
        playing(plan)
        await pause(ms)
      }
      if (keyframe.current === run) playing(undefined)
    })()
  }
  function apply(next: Scene, withMotion = true) {
    toast('')
    const old = ref.current
    change(next)
    if (withMotion)
      animate(
        next,
        next.items.filter(
          (n) =>
            !n.owner &&
            !old.items.some(
              (prev) =>
                prev === n ||
                (prev.id === n.id && n.type === 'plot' && prev.type === 'plot' && prev.fn === n.fn),
            ),
        ),
      )
    else stop()
    if (right.current) right.current.scrollTop = 0
  }
  function start(k: string) {
    cancel()
    show('')
    fit((x) => x + 1)
    const data = initial(k)
    apply(data, k !== 'blank')
    notice('已切换课堂，可用撤销返回刚才的白板')
  }
  useEffect(() => {
    if (before.current) return
    let active = true
    saveState('保存中')
    const idSave = window.setTimeout(() => {
      store(id, { scene, cfg })
        .then(() => {
          if (active) saveState('已保存在本机')
        })
        .catch(() => {
          if (active) saveState('保存失败，请导出')
        })
    }, 220)
    return () => {
      active = false
      clearTimeout(idSave)
    }
  }, [scene, cfg])
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-menu]')) show('')
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        show('')
        point('')
      }
    }
    const resize = () => fullscreen(!!document.fullscreenElement)
    const bad = (e: WheelEvent) => {
      if (e.ctrlKey && (e.target as HTMLElement).closest('.viewport')) e.preventDefault()
    }
    document.addEventListener('pointerdown', click)
    document.addEventListener('keydown', key)
    document.addEventListener('fullscreenchange', resize)
    document.addEventListener('wheel', bad, { passive: false })
    return () => {
      document.removeEventListener('pointerdown', click)
      document.removeEventListener('keydown', key)
      document.removeEventListener('fullscreenchange', resize)
      document.removeEventListener('wheel', bad)
    }
  }, [])
  function dialog(name: string) {
    show('')
    if (name === 'upload') setFile(undefined)
    open(name)
  }
  async function send(q: string, attachment?: Attachment) {
    q = q.trim()
    if (!q || controller.current) return
    if (cfg.engine === 'deepseek' && !secret) {
      write(q)
      dialog('settings')
      notice('先填写密钥，问题已经替你保留。')
      return
    }
    if (!attachment && q.startsWith('{') && /"(draw|say|ask)"/.test(q)) {
      try {
        execute(q)
        write('')
      } catch (e) {
        notice((e as Error).message)
      }
      return
    }
    const abort = new AbortController()
    controller.current = abort
    stop()
    show('')
    if (!attachment) write('')
    loading('正在整理板书…')
    const sent = ref.current
    try {
      if (cfg.engine === 'demo') {
        await pause(310)
        if (abort.signal.aborted) return
        const { turn, lesson } = demo(ref.current, q)
        const next = applyTurn(ref.current, turn, q)
        const prevGraph = ref.current.items.find((n) => n.id === 'graph' && n.type === 'plot')
        if (prevGraph && lesson === ref.current.lesson) {
          next.items = next.items.map((n) =>
            n.id === prevGraph.id
              ? { ...n, x: prevGraph.x, y: prevGraph.y, w: prevGraph.w, h: prevGraph.h }
              : n,
          )
        }
        apply({ ...next, lesson })
      } else {
        let fix = ''
        const replyLimit = replyBudget()
        for (let tries = 0; tries < 2; tries++) {
          loading(tries ? '正在修正白板指令…' : '老师正在思考…')
          const response = await fetch('/api/teach', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Zhihui': '1' },
            body: JSON.stringify({
              ...cfg,
              replyLimit,
              scene: attachment?.data ?? brief(sent),
              boardImage: attachment?.image,
              question: q,
              key: secret,
              fix,
            }),
            signal: abort.signal,
          })
          const data = await response.json()
          if (!response.ok) throw Error(data.error || '模型暂时不可用。')
          if (abort.signal.aborted) return
          try {
            const t = readTurn(data.answer)
            checkTeaching(t, sent, q, replyLimit, attachment?.data.scope === 'drafts')
            if (!cfg.advanced && t.draw.some((a) => ['custom', 'stroke'].includes(a.type || '')))
              throw Error('请用基础组件，不要生成 custom 或 stroke。')
            const label = attachment
              ? (attachment.data.scope === 'drafts' ? '我的草稿' : '整块白板') +
                (attachment.image ? ' · 图文' : ' · 数据') +
                '\n'
              : ''
            const updated = applyTurn(ref.current, t, label + q)
            if (attachment) {
              open('')
              write('')
            }
            apply(updated)
            break
          } catch (e) {
            if (tries) throw e
            fix = (e as Error).message
          }
        }
      }
      if (window.innerWidth <= 800 && window.innerHeight > window.innerWidth) side(true)
    } catch (e) {
      if (!abort.signal.aborted) {
        notice((e as Error).message)
        if (!attachment) write(q)
      }
    } finally {
      if (controller.current === abort) {
        controller.current = null
        loading('')
      }
    }
  }
  function answer(n: Item, i: number) {
    if (n.choice === i) return
    const s = ref.current
    const selected = { ...s, items: s.items.map((v) => (v.id === n.id ? { ...v, choice: i } : v)) }
    const turn = answerTurn(n, i)
    turn.draw = []
    if (cfg.engine === 'demo' && n.id === 'quiz' && n.answer === i && s.items.some((t) => t.id === 'graph')) {
      if (n.title?.includes('抛物线')) turn.draw = [{ id: 'graph', value: -2, compare: -1, level: -2 }]
      else if (n.title?.includes('2 s')) turn.draw = [{ id: 'graph', value: 2 }]
      else if (n.title?.includes('半块')) turn.draw = [{ id: 'graph', value: 4 }]
    }
    if (n.choice !== undefined && i !== n.answer) turn.say.push(n.why || '请再看看题目条件。')
    if (cfg.engine !== 'demo') turn.suggest = ['根据我的选择讲讲这道题', '再出一道类似的']
    apply(applyTurn(selected, turn, '我选 ' + String.fromCharCode(65 + i) + ' · ' + n.choices![i]), false)
  }
  function execute(value: string) {
    const t = readTurn(value)
    const next = applyTurn(ref.current, t, '执行白板指令')
    cancel()
    apply({ ...next, lesson: t.draw.some((a) => a.type === 'custom') ? 'blank' : next.lesson })
  }
  function accept(item: Item, keep: boolean) {
    cancel()
    const s = ref.current
    const a = applyTurn(
      s,
      {
        draw: keep ? [] : [{ type: 'clear' }],
        say: [
          { focus: item.id, text: '资料已放到白板底层。可以直接在上面圈画，或用选择工具挪动和缩放。' },
          item.sourceText
            ? '读到了 ' + item.refs?.length + ' 处文字。接入模型后，告诉我想从哪一句开始。'
            : '这张图没有可提取的文字。点下方“带白板提问”，把画面发给支持图片的模型，也可直接输入题干。',
        ],
        suggest: ['标出资料的第一处文字', '这道题怎么入手？'],
      },
      '导入 ' + item.title,
    )
    apply({ ...a, topic: keep ? a.topic : item.title || a.topic, items: [...a.items, item] }, false)
    fit((x) => x + 1)
  }
  function download() {
    const data = JSON.stringify({ format: 'zhihui-1', scene: ref.current })
    const a = document.createElement('a')
    a.download = scene.topic.replace(/[\\/:*?"<>|]/g, '_') + '.zhihui'
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 3000)
  }
  function toggleVoice() {
    if (!cfg.voice) {
      if (!speech(scene)) {
        notice('这个浏览器不支持语音朗读。')
        return
      }
    } else window.speechSynthesis?.cancel()
    config({ ...cfg, voice: !cfg.voice })
  }
  const pointId = useRef(0)
  useEffect(() => {
    window.clearTimeout(pointId.current)
    point(scene.progress?.focus || '')
    pointId.current = window.setTimeout(() => point(''), 4800)
    return () => window.clearTimeout(pointId.current)
  }, [scene.progress])
  function locate(id?: string) {
    if (!id || !scene.items.some((n) => n.id === id)) return
    if (play?.pending.includes(id)) stop()
    point(id)
    window.clearTimeout(pointId.current)
    pointId.current = window.setTimeout(() => point(''), 2400)
  }
  return (
    <div
      className={'app ' + (sidebar ? 'with-side' : '')}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        if (modal) return
        if (e.dataTransfer.files[0]) {
          setFile(e.dataTransfer.files[0])
          open('upload')
        }
      }}
    >
      <header>
        <div className="brand">
          <img src="/mark.svg" width="34" height="34" />
          <span>知绘白板</span>
        </div>
        <i className="split" />
        <div className="topic" data-menu>
          <button
            className="topic-button"
            aria-label="切换课堂"
            onClick={() => show(menu === 'topics' ? '' : 'topics')}
          >
            <span>{scene.topic}</span>
            <ChevronDown size={15} />
          </button>
          {menu === 'topics' && (
            <div className="pop topics">
              <button onClick={() => start('blank')}>
                <Plus />
                新建空白课堂
              </button>
              <button onClick={() => dialog('rename')}>
                <PenLine />
                修改课堂名称
              </button>
              <hr />
              <small>离线示范课</small>
              {Object.entries(lessons)
                .filter(([k]) => k !== 'blank')
                .map(([k, v]) => (
                  <button key={k} onClick={() => start(k)}>
                    <BookOpen />
                    {v.topic}
                    {scene.lesson === k && <Check />}
                  </button>
                ))}
              <hr />
              <button onClick={() => dialog('commands')}>
                <CodeXml />
                白板指令与示例
              </button>
            </div>
          )}
        </div>
        <div className="header-actions">
          <span className="saved">
            <CloudCheck size={16} />
            {saved}
          </span>
          <i className="split" />
          <button className="import-btn" onClick={() => dialog('upload')} title="导入资料">
            <Upload />
            <span>导入资料</span>
          </button>
          <button title="保存与导出" aria-label="保存与导出" onClick={() => dialog('export')}>
            <Download />
          </button>
          <button title="白板指令" aria-label="白板指令" onClick={() => dialog('commands')}>
            <CodeXml />
          </button>
          <button title="课堂设置" aria-label="课堂设置" onClick={() => dialog('settings')}>
            <Settings />
          </button>
          <button
            className="full"
            title={wide ? '退出全屏' : '全屏'}
            onClick={() =>
              wide
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen().catch(() => notice('当前无法进入全屏'))
            }
          >
            {wide ? <Minimize /> : <Expand />}
          </button>
        </div>
      </header>
      <main>
        <div className="board">
          <Board
            scene={scene}
            change={change}
            read={() => ref.current}
            focus={focus}
            play={play}
            answer={answer}
            undo={undo}
            redo={redo}
            canUndo={!!past.current.length}
            canRedo={!!future.current.length}
            open={dialog}
            replay={() =>
              animate(
                scene,
                scene.items.filter((n) => !n.owner),
                true,
              )
            }
            stop={stop}
            notice={notice}
            sidebar={sidebar}
            toggleSidebar={() => side(!sidebar)}
            insert={(v) => {
              addWhich(v as any)
              open('insert')
            }}
            fitKey={fitKey}
            pen={cfg.pen}
            togglePen={() => {
              stop()
              config({ ...cfg, pen: !cfg.pen })
              notice(cfg.pen ? '已关闭手写动效，板书会立即显示' : '已开启手写动效')
            }}
          />
          <div className="composer-shell">
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault()
                send(text)
              }}
            >
              <button
                type="button"
                className="model-button"
                title="选择授课模型"
                onClick={() => dialog('settings')}
              >
                <Sparkles size={18} />
                <span>{engines[cfg.engine]}</span>
                <ChevronDown size={14} />
              </button>
              <i className="split" />
              <textarea
                ref={input}
                value={text}
                rows={1}
                aria-label="学习反馈"
                placeholder={
                  busy ||
                  (scene.progress?.ask
                    ? '直接回答，也可以说「这里没懂」'
                    : '告诉我你的想法，比如「这一步我没看懂」')
                }
                maxLength={3000}
                onChange={(e) => write(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    send(text)
                  }
                }}
              />
              <button
                type="button"
                className="attach"
                aria-label="添加资料"
                title="添加资料"
                onClick={() => dialog('upload')}
              >
                <Paperclip />
              </button>
              <button
                type="button"
                className="ask-board"
                aria-label="带白板提问"
                title="带白板提问，可预览和选择草稿"
                disabled={!!busy}
                onClick={() => {
                  stop()
                  point('')
                  dialog('ask')
                }}
              >
                <ScanLine />
                <span>带白板提问</span>
              </button>
              {busy ? (
                <button type="button" aria-label="停止生成" className="send" onClick={cancel}>
                  <Square fill="white" size={16} />
                </button>
              ) : (
                <button aria-label="发送" className="send" type="submit" disabled={!text.trim()}>
                  <ArrowUp strokeWidth={2.5} />
                </button>
              )}
            </form>
          </div>
        </div>
        {sidebar && (
          <aside>
            <div className="aside-head">
              <div className="aside-title">
                <Sparkles size={20} strokeWidth={2.1} />
                随堂讲解
                {scene.progress && <span className="round">第 {scene.progress.round} 轮</span>}
              </div>
              <div>
                <button
                  aria-label="朗读讲解"
                  title={cfg.voice ? '关闭自动朗读' : '朗读讲解'}
                  className={cfg.voice ? 'chosen' : ''}
                  onClick={toggleVoice}
                >
                  <Volume2 />
                </button>
                <button aria-label="讲解记录" title="讲解记录" onClick={() => dialog('history')}>
                  <History />
                </button>
                <button aria-label="收起讲解" title="收起讲解" onClick={() => side(false)}>
                  <PanelRightClose />
                </button>
              </div>
            </div>
            <div className="notes" ref={right} aria-live="polite">
              {!busy && scene.progress && <Earlier scene={scene} />}
              {scene.question && (
                <div className="last-question" title={scene.question}>
                  {scene.question}
                </div>
              )}
              {busy ? (
                <div className="thinking">
                  <LoaderCircle className="spinning" size={18} />
                  {busy}
                </div>
              ) : (
                <div className="speak" key={scene.log.length + '-' + scene.topic}>
                  {scene.parts.map((part, i) => (
                    <div
                      key={i}
                      className={
                        'part ' +
                        (part.focus ? 'linked ' : '') +
                        (part.focus && focus === part.focus ? 'lit' : '')
                      }
                      tabIndex={part.focus ? 0 : undefined}
                      role={part.focus ? 'button' : undefined}
                      title={part.focus ? '在白板上定位' : undefined}
                      onClick={() => locate(part.focus)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') locate(part.focus)
                      }}
                    >
                      <span className="ordinal">
                        {scene.parts.length === 1 ? <PenLine size={14} aria-hidden /> : i + 1}
                      </span>
                      <p>
                        <Rich s={part.text} />
                      </p>
                    </div>
                  ))}
                  {scene.progress?.ask && (
                    <div className="checkpoint">
                      <MessageCircleQuestion size={19} />
                      <p>
                        <Rich s={scene.progress.ask} />
                      </p>
                    </div>
                  )}
                </div>
              )}
              {!busy && !scene.progress?.ask && (
                <div className="suggest">
                  <div className="ask-label">
                    <MessageCircleQuestion size={16} />
                    接着问
                  </div>
                  {scene.suggestions.map((q, i) => (
                    <button key={i} disabled={!!busy} onClick={() => send(q)}>
                      <span>{q}</span>
                      <ArrowUpRight size={16} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}
      </main>
      {modal === 'ask' && (
        <AskBoard
          scene={scene}
          cfg={cfg}
          scope={scope}
          onScope={setScope}
          hasKey={!!secret}
          question={text}
          write={write}
          send={send}
          settings={() => {
            backToQuestion.current = true
            dialog('settings')
          }}
          close={closeDialog}
          busy={busy}
          cancel={cancel}
        />
      )}
      {modal && modal !== 'ask' && (
        <Dialog
          mode={modal}
          close={closeDialog}
          cfg={cfg}
          secret={secret}
          save={(c, k) => {
            config(c)
            setKey(k)
            notice('设置已保存')
          }}
          execute={execute}
          file={file}
          accept={accept}
          scene={scene}
          insert={insert}
          notice={notice}
          openBoard={(raw) => {
            const s = validate(raw)
            cancel()
            apply(s, false)
            fit((x) => x + 1)
          }}
          rename={(topic) => change({ ...ref.current, topic })}
          download={download}
          print={() => {
            stop()
            side(true)
            fit((x) => x + 1)
            setTimeout(() => window.print(), 250)
          }}
        />
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
          <button onClick={() => toast('')}>
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  )
}
async function main() {
  const saved = await get<{ scene: Scene; cfg: Config }>(id).catch(() => undefined)
  await Promise.race([inkReady, pause(1200)])
  createRoot(document.getElementById('root')!).render(
    <App first={saved?.scene ?? initial()} preferences={{ ...defaults, ...saved?.cfg, voice: false }} />,
  )
}
main()
