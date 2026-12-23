import { useState, useEffect } from 'react'
import { X, Copy, FileUp, Loader2, ArrowUpRight, Download, BookOpenText } from 'lucide-react'
import { customExample } from './custom'
import { Rich } from './Ink'
import { material } from './material'
import { brief, type Item, type Scene, type Settings } from './protocol'
import { replyBudget } from './teaching'
export const engines = { demo: '离线试讲', deepseek: 'DeepSeek', local: '本地模型', compat: '兼容接口' }
const preset = {
  demo: ['', ''],
  deepseek: ['deepseek-flash', 'https://api.deepseek.com'],
  local: ['qwen3:8b', 'http://127.0.0.1:11434/v1'],
  compat: ['', ''],
}
export const importTypes = '.pptx,.pdf,.jpg,.jpeg,.png,.webp,.bmp,.zhihui'
const manualDemo = {
  draw: [
    {
      type: 'write',
      id: 'tip',
      x: 62,
      y: 203,
      w: 336,
      h: 41,
      size: 29,
      color: 'red',
      text: '先看系数的正负',
    },
    { type: 'shape', id: 'flag', shape: 'ellipse', x: 154, y: 133, w: 34, h: 56, color: 'red' },
  ],
  say: [{ focus: 'flag', text: '盯住圈出的系数。如果它变成负数，图像会怎么变？' }],
  suggest: ['那负号呢？', '举个例子'],
}
const title: Record<string, string> = {
  settings: '课堂设置',
  commands: '白板指令',
  upload: '导入资料',
  history: '讲解记录',
  rename: '修改课堂名称',
  export: '保存与导出',
  insert: '插入白板组件',
  replace: '开始另一堂课',
}
export type Props = {
  mode: string
  close: () => void
  cfg: Settings
  save: (cfg: Settings, key: string) => void
  secret: string
  execute: (value: string) => void
  scene: Scene
  notice: (s: string) => void
  file?: File
  accept: (item: Item, keep: boolean) => void
  openBoard: (text: string) => void
  rename: (s: string) => void
  download: () => void
  insert: 'plot' | 'table'
  print: () => void
}
export function Dialog(p: Props) {
  const { mode, scene } = p
  const [cfg, set] = useState(p.cfg),
    [key, store] = useState(p.secret)
  const [work, busy] = useState(false),
    [error, err] = useState(''),
    [name, rename] = useState(scene.topic)
  const [large, setLarge] = useState(true),
    [page, setPage] = useState(1),
    [file, choose] = useState(p.file)
  const [value, write] = useState(JSON.stringify(manualDemo, null, 2))
  const [sample, switchTo] = useState('draw')
  const [index, pick] = useState('parabola'),
    [rows, fill] = useState('x, −1, 0, 1\ny, 1, 0, 1')
  function changeEngine(engine: Settings['engine']) {
    if (engine === cfg.engine) return
    const [model, url] = preset[engine]
    store('')
    set({ ...cfg, engine, model, url })
  }
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === 'Escape' && !work) p.close()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [work, p.close])
  async function perform() {
    err('')
    busy(true)
    try {
      if (mode === 'upload') {
        if (!file) throw Error('请选择文件。')
        if (file.name.toLowerCase().endsWith('.zhihui')) p.openBoard(await file.text())
        else p.accept(await material(file, page, large), !large)
      }
      if (mode === 'settings') {
        if (cfg.engine !== 'demo' && (!cfg.model.trim() || !cfg.url.trim()))
          throw Error('请填写接口地址和模型名。')
        if (cfg.engine === 'compat' || cfg.engine === 'local') new URL(cfg.url)
        p.save(cfg, key.trim())
      }
      if (mode === 'commands') p.execute(value)
      if (mode === 'insert') {
        p.execute(
          JSON.stringify({
            draw: [
              p.insert === 'plot'
                ? {
                    id: 'extra_plot',
                    type: 'plot',
                    fn: index,
                    slot: 'right',
                    min: index === 'step' ? 0.2 : index === 'fraction' ? 0 : -3,
                    max: index === 'step' ? 4 : index === 'fraction' ? 8 : 3,
                    value: index === 'fraction' ? 3 : 1,
                    step: index === 'fraction' ? 1 : 0.1,
                    label: index === 'step' ? 'τ' : index === 'fraction' ? '份数' : 'a',
                  }
                : {
                    type: 'table',
                    id: 'extra_table',
                    slot: 'right',
                    rows: rows
                      .split('\n')
                      .filter(Boolean)
                      .map((r) => r.split(/[,，\t]/).map((c) => c.trim())),
                  },
            ],
          }),
        )
      }
      if (mode === 'rename' && name.trim()) p.rename(name.trim())
      p.close()
    } catch (e) {
      err((e as Error).message)
    } finally {
      busy(false)
    }
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      p.notice('已复制到剪贴板')
    } catch {
      err('当前无法访问剪贴板，请打开指令文档手动复制。')
    }
  }
  async function prompt() {
    const files = await Promise.all(
      ['/teacher.txt', '/advanced.txt'].map((f) => fetch(f).then((r) => r.text())),
    )
    copy(
      files.join('\n') +
        '\n下面是当前白板的信息\n' +
        JSON.stringify(brief(p.scene)) +
        '\n同一块板书可以讲很多轮。本轮 say 和 ask 合计最多 ' +
        replyBudget() +
        ' 字。等我回应再往下讲。\n我的反馈是 ',
    )
  }
  const isBoard = file?.name.toLowerCase().endsWith('.zhihui')
  return (
    <div
      className="backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !work) p.close()
      }}
    >
      <section className={'dialog ' + mode} role="dialog" aria-modal="true" aria-label={title[mode]}>
        <div className="dlg-head">
          <h2>{title[mode]}</h2>
          <button title="关闭" aria-label="关闭" disabled={work} onClick={p.close}>
            <X />
          </button>
        </div>
        <div className="dlg-body">
          {mode === 'settings' && (
            <>
              <label>授课方式</label>
              <div className="choice-row">
                {(Object.keys(engines) as Settings['engine'][]).map((e) => (
                  <button
                    key={e}
                    className={cfg.engine === e ? 'active' : ''}
                    onClick={() => changeEngine(e)}
                  >
                    {engines[e]}
                  </button>
                ))}
              </div>
              {cfg.engine === 'demo' ? (
                <p>
                  不联网，不需要密钥。可以试讲二次函数、分数或一阶系统，支持追问、换例子和答题。自由提问请切换到模型。
                </p>
              ) : (
                <>
                  <label htmlFor="addr">接口地址</label>
                  <input
                    id="addr"
                    value={cfg.url}
                    disabled={cfg.engine === 'deepseek'}
                    placeholder="https://example.org/v1"
                    onChange={(e) => {
                      store('')
                      set({ ...cfg, url: e.target.value })
                    }}
                  />
                  <label htmlFor="model">模型名称</label>
                  <input
                    id="model"
                    value={cfg.model}
                    onChange={(e) => set({ ...cfg, model: e.target.value })}
                  />
                  <label htmlFor="key">API Key {cfg.engine !== 'deepseek' ? '（可选）' : ''}</label>
                  <input
                    id="key"
                    type="password"
                    placeholder="仅当前窗口使用，刷新后重新填写"
                    autoComplete="off"
                    value={key}
                    onChange={(e) => store(e.target.value)}
                  />
                  <p>
                    每轮只讲一个小点。普通提问会带上讲解进度、近期对话、白板对象和资料文字。“带白板提问”只发预览范围和问题。格式错误、讲解过长或意外清屏时最多重试一次。
                  </p>
                  <label className="check-line">
                    <input
                      type="checkbox"
                      checked={cfg.advanced}
                      onChange={(e) => set({ ...cfg, advanced: e.target.checked })}
                    />
                    允许模型生成自由笔迹与自定义组件
                  </label>
                </>
              )}
              <hr />
              <div className="row-between">
                <strong>手写动效</strong>
                <button
                  role="switch"
                  aria-checked={cfg.pen}
                  className={'switch ' + (cfg.pen ? 'on' : '')}
                  onClick={() => set({ ...cfg, pen: !cfg.pen })}
                >
                  <i />
                </button>
              </div>
              <div className="row-between">
                <strong>书写速度</strong>
                <div className="choice-row">
                  {[0.6, 1, 1.8, 3].map((v) => (
                    <button
                      key={v}
                      className={cfg.speed === v ? 'active' : ''}
                      onClick={() => set({ ...cfg, speed: v })}
                    >
                      {v}×
                    </button>
                  ))}
                </div>
              </div>
              <hr />
              <p>
                知绘白板 © 2026 afterrain2006。可按
                <a href="/MITNC-1.0.txt" target="_blank" rel="noreferrer">
                  {' '}
                  MITNC-1.0{' '}
                </a>
                修改和再分发，本程序不提供担保。
                <a href="https://github.com/afterrain2006/Zhihui-Whiteboard" target="_blank" rel="noreferrer">
                  查看源码
                </a>
                。汉字笔顺数据采用
                <a href="/ARPHICPL.TXT" target="_blank" rel="noreferrer">
                  {' '}
                  Arphic Public License
                </a>
                。
              </p>
            </>
          )}
          {mode === 'commands' && (
            <>
              <p>
                可以把白板说明和当前内容复制给其他 AI，再把它返回的 JSON
                指令粘贴到下面。指令会直接更新这块白板，支持撤销。
              </p>
              <div className="row-between">
                <button className="secondary" onClick={prompt}>
                  <Copy />
                  复制给 AI
                </button>
                <a href="/teacher.txt" target="_blank">
                  基础指令 <ArrowUpRight />
                </a>
                <a href="/advanced.txt" target="_blank">
                  进阶指令 <ArrowUpRight />
                </a>
              </div>
              <div className="row-between">
                <strong>示例</strong>
                <div className="choice-row">
                  {[
                    ['draw', '圈画批注'],
                    ['custom', '自定义单摆'],
                    ['quiz', '随堂练习'],
                  ].map(([k, label]) => (
                    <button
                      key={k}
                      className={sample === k ? 'active' : ''}
                      onClick={() => {
                        switchTo(k)
                        write(
                          JSON.stringify(
                            k === 'draw'
                              ? manualDemo
                              : k === 'custom'
                                ? customExample
                                : {
                                    draw: [
                                      { type: 'clear' },
                                      {
                                        type: 'quiz',
                                        slot: 'center',
                                        title: '3 × 8 等于多少？',
                                        choices: ['11', '24', '38'],
                                        answer: 1,
                                        why: '3 个 8 相加等于 24。',
                                      },
                                    ],
                                    say: ['想一想，再选出一个答案。'],
                                  },
                            null,
                            2,
                          ),
                        )
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                aria-label="JSON 白板指令"
                value={value}
                spellCheck={false}
                onChange={(e) => write(e.target.value)}
              />
            </>
          )}
          {mode === 'upload' && (
            <>
              <label
                className="drop-file"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  choose(e.dataTransfer.files[0])
                }}
              >
                <FileUp size={31} />
                <strong>{file?.name || '选择或拖入文件'}</strong>
                <span>PPTX、PDF、图片或 .zhihui 课堂文件</span>
                <input
                  type="file"
                  hidden
                  accept={importTypes}
                  onChange={(e) => {
                    choose(e.target.files?.[0])
                    setPage(1)
                  }}
                />
              </label>
              {isBoard ? (
                <p>打开后恢复这堂课的板书和讲解。可用撤销回到当前白板。</p>
              ) : (
                <>
                  {file && /\.(pdf|pptx)$/i.test(file.name) && (
                    <div className="row-between">
                      <strong>提取第几页作为素材</strong>
                      <input type="number" min={1} value={page} onChange={(e) => setPage(+e.target.value)} />
                    </div>
                  )}
                  <div className="choice-row">
                    <button className={!large ? 'active' : ''} onClick={() => setLarge(false)}>
                      叠加到白板
                    </button>
                    <button className={large ? 'active' : ''} onClick={() => setLarge(true)}>
                      作为整幅底图
                    </button>
                  </div>
                  <p>
                    {large
                      ? '清除旧的教师板书，保留你的笔迹和已有素材。'
                      : '将资料放在左侧底层，选中后可拖动或缩放。已有的板书会保留在上面。'}
                  </p>
                  <p>
                    仅导入可信文件。PPTX 使用本机 PowerPoint
                    读取。图片和扫描件可以用“带白板提问”发给能读图的模型。
                  </p>
                </>
              )}
            </>
          )}
          {mode === 'rename' && (
            <input
              autoFocus
              aria-label="课堂名称"
              maxLength={42}
              value={name}
              onChange={(e) => rename(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) perform()
              }}
            />
          )}
          {mode === 'history' && (
            <>
              {!scene.log.length && <p>还没有提问。把你的疑惑写进下方输入框，讲解会留在这里。</p>}
              {scene.log
                .slice()
                .reverse()
                .map((r, i) => (
                  <div className="log-line" key={i}>
                    <b>{r.question || '板书演示'}</b>
                    <time>{r.time}</time>
                    {r.parts.map((s, j) => (
                      <p key={j}>
                        <Rich s={s.text} />
                      </p>
                    ))}
                    {r.ask && (
                      <p className="log-ask">
                        <Rich s={r.ask} />
                      </p>
                    )}
                  </div>
                ))}
            </>
          )}
          {mode === 'export' && (
            <>
              <button
                className="export-item"
                onClick={() => {
                  p.download()
                  p.close()
                }}
              >
                <Download />
                <div>
                  <b>保存课堂文件</b>
                  <p>保留笔迹、互动组件和讲解记录，以后可以继续学。</p>
                </div>
              </button>
              <button
                className="export-item"
                onClick={() => {
                  p.close()
                  p.print()
                }}
              >
                <BookOpenText />
                <div>
                  <b>打印板书或另存为 PDF</b>
                  <p>将当前白板和讲解一起排到打印页上。</p>
                </div>
              </button>
            </>
          )}
          {mode === 'insert' &&
            (p.insert === 'plot' ? (
              <>
                <label>函数和示意图</label>
                <select value={index} onChange={(e) => pick(e.target.value)}>
                  {[
                    ['parabola', '二次函数  y = ax²'],
                    ['line', '正比例函数  y = ax'],
                    ['sin', '正弦函数  y = a sin x'],
                    ['step', '一阶系统的阶跃响应'],
                    ['fraction', '分数圆'],
                  ].map(([v, l]) => (
                    <option value={v} key={v}>
                      {l}
                    </option>
                  ))}
                </select>
                <p>插入后可以用选择工具拖动，或抓住右下角调节大小。</p>
              </>
            ) : (
              <>
                <label>每行一排，用逗号或制表符分列</label>
                <textarea aria-label="表格数据" value={rows} onChange={(e) => fill(e.target.value)} />
              </>
            ))}
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
        </div>
        {!['export', 'history'].includes(mode) && (
          <div className="actions">
            <button className="secondary" disabled={work} onClick={p.close}>
              取消
            </button>
            <button className="primary" disabled={work} onClick={perform}>
              {work && <Loader2 className="spinning" />}
              {mode === 'commands'
                ? '执行指令'
                : mode === 'upload'
                  ? work
                    ? '正在导入…'
                    : '导入白板'
                  : mode === 'insert'
                    ? '插入'
                    : '保存'}
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
