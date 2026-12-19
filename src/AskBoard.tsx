import { useEffect, useState } from 'react'
import { ArrowUp, Copy, Download, LoaderCircle, SlidersHorizontal, X } from 'lucide-react'
import type { Scene, Settings } from './protocol'
import { captureBoard, type Attachment, type Preview, type Scope } from './snapshot'
import './ask.css'

type Props = {
  scene: Scene
  cfg: Settings
  scope: Scope
  onScope: (v: Scope) => void
  hasKey: boolean
  question: string
  write: (s: string) => void
  send: (question: string, attachment: Attachment) => Promise<void>
  settings: () => void
  close: () => void
  busy: string
  cancel: () => void
}

const standard = '请检查我在白板上写的过程。如果有错，圈出第一处问题，先给一个提示。'

export function AskBoard(p: Props) {
  const [shot, setShot] = useState<Preview>()
  const [error, failed] = useState(''),
    [note, feedback] = useState('')
  const textModel = p.cfg.engine === 'deepseek' && p.cfg.model.trim() === 'deepseek-v4-pro'
  const [image, attach] = useState(!textModel)
  const offline = p.cfg.engine === 'demo'
  const setup = offline || (p.cfg.engine === 'deepseek' && !p.hasKey)
  const active = shot?.data.scope === p.scope ? shot : undefined
  useEffect(() => {
    let disposed = false
    setShot(undefined)
    failed('')
    feedback('')
    const timer = requestAnimationFrame(() => {
      captureBoard(p.scene, p.scope)
        .then((v) => {
          if (!disposed) setShot(v)
        })
        .catch((e) => {
          if (!disposed) failed(e?.message || '画面读取失败，请检查白板后再试。')
        })
    })
    return () => {
      disposed = true
      cancelAnimationFrame(timer)
    }
  }, [p.scene, p.scope])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !p.busy) p.close()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [p.busy, p.close])
  async function ask() {
    if (!active || p.busy) return
    if (setup) {
      p.settings()
      return
    }
    feedback('')
    await p.send(p.question.trim() || standard, {
      data: active.data,
      image: image ? active.image : undefined,
    })
  }
  async function copy() {
    if (!active) return
    try {
      const blob = await (await fetch(active.image)).blob()
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      feedback('已复制白板，可粘贴到支持图片的 AI 对话中。')
    } catch {
      feedback('浏览器未允许复制，请用旁边的下载按钮保存 PNG。')
    }
  }
  const endpoint = offline ? '离线试讲' : p.cfg.engine === 'deepseek' ? 'DeepSeek' : new URL(p.cfg.url).host
  return (
    <div
      className="backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !p.busy) p.close()
      }}
    >
      <section className="dialog send-board" role="dialog" aria-modal="true" aria-label="带白板提问">
        <div className="dlg-head">
          <h2>带白板提问</h2>
          <button title="关闭" aria-label="关闭" disabled={!!p.busy} onClick={p.close}>
            <X />
          </button>
        </div>
        <div className="dlg-body">
          <div className="row-between">
            <div className="choice-row">
              {(['board', 'drafts'] as Scope[]).map((s) => (
                <button
                  key={s}
                  aria-pressed={p.scope === s}
                  className={p.scope === s ? 'active' : ''}
                  disabled={!!p.busy}
                  onClick={() => p.onScope(s)}
                >
                  {s === 'board' ? '整块白板' : '仅我的草稿'}
                </button>
              ))}
            </div>
            <div className="shot-buttons">
              <button title="复制图片，粘贴到网页端 AI" onClick={copy} disabled={!active}>
                <Copy />
                复制图片
              </button>
              <button
                title="下载白板图片"
                aria-label="下载白板图片"
                disabled={!active}
                onClick={() => {
                  if (!active) return
                  const a = document.createElement('a')
                  a.href = active.image
                  a.download = (p.scope === 'board' ? '白板' : '草稿') + '.png'
                  a.click()
                }}
              >
                <Download />
              </button>
            </div>
          </div>
          <div className="shot-frame">
            {active ? (
              <img src={active.image} alt="待提问的白板预览" />
            ) : error ? (
              <div>{error}</div>
            ) : (
              <div>
                <LoaderCircle className="spinning" />
                正在生成预览
              </div>
            )}
          </div>
          {note && (
            <p className="shot-toast" role="status">
              {note}
            </p>
          )}
          <div className="shot-caption">
            <span>
              {p.scope === 'board'
                ? '包含画面中的板书、资料和可见草稿。'
                : '仅包含自己画的线条、图形与输入的文字。'}
              不附带历史对话。
            </span>
            {active && <span>{active.data.count} 个对象</span>}
          </div>
          <textarea
            aria-label="向 AI 提问"
            rows={2}
            value={p.question}
            onChange={(e) => p.write(e.target.value)}
            autoFocus
            maxLength={3000}
            placeholder={standard}
            disabled={!!p.busy}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                ask()
              }
            }}
          />
          {offline ? (
            <p>离线示范不能识图。可以复制图片发给网页端 AI，或接入支持图片的模型。</p>
          ) : (
            <>
              <div className="row-between shot-target">
                <button disabled={!!p.busy} onClick={p.settings} title="更换模型">
                  <SlidersHorizontal />
                  <span>
                    {endpoint} · {p.cfg.model}
                  </span>
                </button>
                <label className="check-line">
                  <input
                    type="checkbox"
                    checked={image}
                    disabled={textModel || !!p.busy}
                    onChange={(e) => attach(e.target.checked)}
                  />
                  附上图片
                </label>
              </div>
              <p>
                {image
                  ? '发送预览图、对应白板对象和问题。图像输入可能产生额外费用。'
                  : '只发文字、对象参数、抽样坐标和问题。纯文本模型无法直接看图或可靠辨认手写。'}
              </p>
            </>
          )}
        </div>
        <div className="actions">
          {p.busy ? (
            <>
              <span className="thinking">
                <LoaderCircle className="spinning" size={18} />
                {p.busy}
              </span>
              <button className="secondary" onClick={p.cancel}>
                停止发送
              </button>
            </>
          ) : (
            <>
              <button className="secondary" onClick={p.close}>
                返回白板
              </button>
              <button className="primary" disabled={!active} onClick={ask}>
                {setup ? (
                  <>
                    <SlidersHorizontal />
                    连接模型
                  </>
                ) : (
                  <>
                    <ArrowUp />
                    {image ? '发送图片和问题' : '发送数据和问题'}
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  )
}
