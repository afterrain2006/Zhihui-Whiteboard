import { useId, useRef, useState } from 'react'
import { Check, RotateCcw, Code2, Play, X } from 'lucide-react'
import { Rich, MathText } from './Ink'
import type { Item } from './protocol'
import { CustomView } from './custom'
export type WidgetProps = {
  n: Item
  update: (v: number, done?: boolean) => void
  onAnswer: (i: number) => void
  ms: number
}
const round = (v: number) => +v.toFixed(3)
const list = (min: number, max: number) =>
  Array.from({ length: Math.floor(max - min) + 1 }, (_, i) => min + i)
export function snap(n: Item, v: number) {
  const min = n.min!,
    max = n.max!,
    step = n.step!
  return round(Math.min(max, Math.max(min, min + Math.round((v - min) / step) * step)))
}
function Graph({ n, update, ms }: WidgetProps) {
  const uid = useId()
  const a = n.value!,
    step = n.fn === 'step',
    sine = n.fn === 'sin',
    line = n.fn === 'line',
    quad = !step && !line && !sine
  const f = (x: number, p: number) =>
    step ? 1 - Math.exp(-x / Math.max(0.001, p)) : sine ? p * Math.sin(x) : line ? p * x : p * x * x
  const dx = step ? 43 : sine ? 35 : 62,
    dy = step ? 310 : 54,
    ox = step ? 43 : 267,
    oy = step ? 394 : quad ? (a < 0 ? 117 : 343) : 230
  const X = (x: number) => ox + x * dx,
    Y = (y: number) => oy - y * dy
  const [l, r, t, b] = [24, 512, 19, 440]
  const curve = (p: number) => {
    let d = ''
    for (let i = step ? ox : l; i <= r; i += 1) {
      const x = (i - ox) / dx,
        y = Y(f(x, p))
      if (Number.isFinite(y)) d += (d ? 'L' : 'M') + i + ' ' + round(y)
    }
    return d
  }
  const alt = n.compare,
    compare = alt != null && quad
  const sameY = compare && Math.sign(alt!) === Math.sign(a) && a !== 0 ? n.level! : null
  const px = step
    ? Math.max(0.001, a)
    : sine
      ? Math.PI / 2
      : line || n.style === 'probe'
        ? 1
        : Math.min(1.5, Math.sqrt(4 / Math.max(0.1, Math.abs(a))))
  const cx = X(px),
    cy = Y(f(px, a))
  const formula = step
    ? 'y=1-e^{-t/\\tau}'
    : 'y=' + (a === 0 ? '0' : (a === 1 ? '' : a === -1 ? '-' : a) + (line ? 'x' : sine ? '\\sin x' : 'x^2'))
  const active = useRef<{ k: number; start: number } | null>(null)
  function move(e: React.PointerEvent<SVGSVGElement>, last = false) {
    if (!active.current) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 534,
      y = ((e.clientY - rect.top) / rect.height) * 458
    const h = (active.current.start - y) / dy
    const k = active.current.k
    const v = step ? (x - ox) / dx : h / (quad ? k * k : line ? k : 1)
    update(snap(n, v), last)
    if (last) active.current = null
  }
  const gx = list(Math.ceil((l - ox) / dx), Math.floor((r - ox) / dx)),
    gy = step ? [0.2, 0.4, 0.6, 0.8, 1] : list(Math.ceil((oy - b) / dy), Math.floor((oy - t) / dy))
  return (
    <svg
      className="interactive-graph"
      viewBox="0 0 534 458"
      preserveAspectRatio="none"
      aria-label={'可拖动图像 ' + formula}
      role="img"
      onPointerMove={(e) => move(e)}
      onPointerUp={(e) => move(e, true)}
      onPointerCancel={() => (active.current = null)}
    >
      <defs>
        <clipPath id={uid}>
          <rect x={l} y={t} width={r - l} height={b - t} />
        </clipPath>
      </defs>
      <g stroke="#dce1ee" opacity=".88" strokeWidth="1.15">
        {gx.map((x) => (
          <line key={x} x1={X(x)} x2={X(x)} y1={t} y2={b} />
        ))}
        {gy.map((y) => (
          <line key={y} x1={l} x2={r} y1={Y(y)} y2={Y(y)} />
        ))}
      </g>
      <g stroke="#35415b" fill="#35415b" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
        <path d={`M${l - 4} ${oy} H${r + 6}m-13 -5l13 5-13 5M${ox} ${b + 4}V${t - 8}m-5 13l5 -13 5 13`} />
        {gx.map((x) => (
          <path key={x} d={`M${X(x)} ${oy}v6`} />
        ))}
        {gy.map((y) => (
          <path key={y} d={`M${ox - 5} ${Y(y)}h5`} />
        ))}
      </g>
      <g fill="#536078" fontSize="18" textAnchor="middle" fontFamily="Cambria, Georgia, serif">
        {gx
          .filter((x) => x !== 0 && X(x) < r - 6 && X(x) > l + 5)
          .map((x) => (
            <text key={x} x={X(x)} y={oy + 25}>
              {x}
            </text>
          ))}
        {gy
          .filter((y) => y !== 0 && Y(y) < b + 4 && Y(y) > t + 9)
          .map((y) => (
            <text key={y} x={ox - 13} y={Y(y) + 6} textAnchor="end">
              {y}
            </text>
          ))}
        <text x={ox - 15} y={oy + 24} fontStyle="italic">
          O
        </text>
        <g fontSize={26} fill="#202941" fontStyle="italic">
          <text x={r - 2} y={oy - 14}>
            {step ? 't' : 'x'}
          </text>
          <text x={ox + 20} y={t + 10}>
            y
          </text>
        </g>
      </g>
      <g clipPath={`url(#${uid})`}>
        {compare && (
          <path d={curve(alt!)} fill="none" stroke="#929cb3" strokeWidth="3.2" strokeDasharray="9 7" />
        )}
        {sameY !== null && (
          <g stroke="#0d987b" strokeWidth={2.4} fill="#0d987b">
            <path data-guide="level" d={`M29 ${Y(sameY)}H508`} strokeDasharray="7 5" />
            {[alt!, a].map((co, j) => (
              <g key={j}>
                {[-1, 1].map((i) => (
                  <circle
                    key={i}
                    cx={X(i * Math.sqrt(sameY / co))}
                    cy={Y(sameY)}
                    r={5.5}
                    fill="white"
                    strokeWidth={3.2}
                  />
                ))}
              </g>
            ))}
          </g>
        )}
        {quad && n.style === 'probe' && (
          <path
            d={`M${ox} ${cy}H${cx}V${oy}`}
            stroke="#8360ea"
            fill="none"
            strokeWidth={2.2}
            strokeDasharray="6 6"
          />
        )}
        {step && (
          <path
            d={`M${ox} ${cy}H${cx}V${oy}M${ox} ${Y(1)}H${r}`}
            stroke="#0d987b"
            fill="none"
            strokeWidth={2.3}
            strokeDasharray="7 5"
          />
        )}
        <path
          pathLength={1}
          d={curve(a)}
          stroke="#7050e4"
          strokeWidth={5.2}
          strokeLinecap="round"
          fill="none"
          style={ms ? { strokeDasharray: 1, animation: 'trace ' + ms + 'ms ease both' } : {}}
        />
      </g>
      {quad && n.style === 'probe' && (
        <text
          x={cx + 20}
          y={cy + (a < 0 ? -8 : 22)}
          fontSize={21}
          fontFamily="Cambria,serif"
          fill="#6745d9"
        >
          (1, {a})
        </text>
      )}
      {step && (
        <text x={cx + 18} y={cy + 4} fontSize={21} fill="#0d987b">
          63.2%
        </text>
      )}
      <foreignObject
        x={step ? 274 : quad ? (a >= 1 ? 420 : 357) : 315}
        y={quad ? (a < 0 ? 24 : a < 1 ? 377 : 59) : step ? 30 : 38}
        width="205"
        height="68"
      >
        <div
          style={{
            fontSize: step ? 28 : 27,
            color: '#6745d9',
            display: 'inline-block',
            padding: '2px 6px',
            background: '#f9faffde',
            borderRadius: 9,
          }}
        >
          <MathText s={formula} />
        </div>
      </foreignObject>
      <g
        style={{ cursor: step ? 'ew-resize' : 'ns-resize' }}
        data-control="knob"
        onPointerDown={(e) => {
          e.stopPropagation()
          e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId)
          active.current = { k: px, start: oy }
        }}
      >
        <circle cx={cx} cy={cy} r={19} fill="#785af0" opacity=".14" />
        <circle cx={cx} cy={cy} r={9.3} stroke="white" strokeWidth="3.5" fill="#704be4" />
      </g>
    </svg>
  )
}
function Fraction({ n }: { n: Item }) {
  const m = Math.max(1, Math.min(48, Math.round(n.max!))),
    v = n.value!
  const pos = (i: number) =>
    [264 + 163 * Math.sin((2 * Math.PI * i) / m), 205 - 163 * Math.cos((2 * Math.PI * i) / m)].join(' ')
  return (
    <svg viewBox="0 0 534 458" width="100%" height="100%">
      {list(0, m - 1).map((i) => (
        <path
          key={i}
          d={`M264 205L${pos(i)}A163 163 0 0 1 ${pos(i + 1)}Z`}
          stroke="white"
          strokeWidth={4}
          fill={v > i ? '#795aea' : '#dfdbfe'}
        />
      ))}
      <text x={264} y={432} textAnchor="middle" fill="#6644d9" fontSize={35}>
        {v} / {m}
      </text>
    </svg>
  )
}
export function Plot(props: WidgetProps) {
  const { n, update } = props
  const v = n.value!,
    pct = (100 * (v - n.min!)) / (n.max! - n.min!)
  const [enabled, enable] = useState('')
  return (
    <div className="plot-wrap" data-ui="widget">
      <div className="graph-body">
        {n.type === 'custom' ? (
          enabled !== n.code ? (
            <div className="custom-confirm">
              <Code2 size={40} />
              <strong>{n.title || '自定义交互'}</strong>
              <div>
                此组件含模型提供的绘图代码。
                <br />
                确认来源后再运行。
              </div>
              <details>
                <summary>查看代码</summary>
                <pre>{n.code}</pre>
              </details>
              <button className="primary" onClick={() => enable(n.code!)}>
                <Play size={19} />
                运行组件
              </button>
            </div>
          ) : (
            <CustomView n={n} />
          )
        ) : n.fn === 'fraction' ? (
          <Fraction n={n} />
        ) : (
          <Graph {...props} />
        )}
      </div>
      <div className="slide-control">
        <span className="slider-read">
          <i>{n.label}</i> ={' '}
          <b>
            {v}
            {n.fn === 'step' ? ' s' : ''}
          </b>
        </span>
        <div className="track">
          <input
            aria-label={'调节' + n.label}
            type="range"
            value={v}
            min={n.min}
            max={n.max}
            step={n.step}
            onChange={(e) => update(+e.target.value, false)}
            onPointerUp={(e) => update(+e.currentTarget.value, true)}
            onKeyUp={(e) => update(+e.currentTarget.value, true)}
            onBlur={(e) => update(+e.target.value, true)}
            style={{ background: `linear-gradient(to right,#7961ef ${pct}%,#e3e5f2 ${pct}%)` }}
          />
          <span>{n.min}</span>
          <span>{round((n.max! + n.min!) / 2)}</span>
          <span>{n.max}</span>
        </div>
        <button
          className="reset-control"
          title="重置参数"
          aria-label="重置参数"
          onClick={() => update(snap(n, n.fn === 'fraction' ? 3 : 1), true)}
        >
          <RotateCcw size="24" />
        </button>
      </div>
    </div>
  )
}
export function Quiz({ n, onAnswer }: WidgetProps) {
  const correct = n.choice === n.answer,
    has = n.choice != null
  return (
    <div
      data-ui="quiz"
      className="quiz-box"
      style={{ fontSize: Math.min(28, n.h / (n.choices!.length * 2.8 + 8)) }}
    >
      <strong>
        <Rich s={n.title!} />
      </strong>
      {n.choices!.map((c, i) => (
        <button
          key={i}
          className={i !== n.choice ? '' : correct ? 'correct' : 'incorrect'}
          onClick={() => onAnswer(i)}
        >
          <b>{String.fromCharCode(65 + i)}</b>
          <span>
            <Rich s={c} />
          </span>
          {i === n.choice && (correct ? <Check /> : <X />)}
        </button>
      ))}
      {has && <div className="answered">{correct ? '答对了！' : '再想想，可以重新选择。'}</div>}
    </div>
  )
}
export function GridTable({ n, ms }: { n: Item; ms: number }) {
  const rows = n.rows!,
    cols = Math.max(...rows.map((r) => r.length))
  const longest = Math.max(
    ...rows.flat().map((t) => [...t].reduce((v, c) => v + (c.charCodeAt(0) > 200 ? 1 : 0.57), 0)),
  )
  return (
    <div
      className="grid-table"
      style={{
        fontSize: Math.max(
          12,
          Math.min(n.size || 24, n.w / cols / (longest + 0.55), (n.h / rows.length) * 0.6),
        ),
        gridTemplateColumns: 'repeat(' + cols + ',1fr)',
        gridTemplateRows: 'repeat(' + rows.length + ',1fr)',
      }}
    >
      {rows.flatMap((r, i) =>
        Array.from({ length: cols }, (_, j) => (
          <div
            className={i === 0 ? 'table-head' : ''}
            key={i + '-' + j}
            style={
              ms
                ? { animation: 'appear .19s both ' + ((i * cols + j) * ms) / rows.length / cols + 'ms' }
                : {}
            }
          >
            <Rich s={r[j] || ''} />
          </div>
        )),
      )}
    </div>
  )
}
