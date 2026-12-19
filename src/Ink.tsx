import React, { useEffect, useState } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import type { Item, Point } from './protocol'
export function MathText({ s }: { s: string }) {
  try {
    const html = katex.renderToString(s, {
      strict: false,
      trust: false,
      maxExpand: 250,
      maxSize: 6,
      throwOnError: true,
      output: 'html',
    })
    return <span aria-label={s} dangerouslySetInnerHTML={{ __html: html }} />
  } catch {
    return <span>{s}</span>
  }
}
export function Rich({ s }: { s: string }) {
  return (
    <>
      {s
        .split(/(\$[^$\n]+\$|\*\*.+?\*\*)/g)
        .map((t, i) =>
          t.startsWith('$') && t.endsWith('$') && t.length > 1 ? (
            <MathText key={i} s={t.slice(1, -1)} />
          ) : t.startsWith('**') && t.endsWith('**') ? (
            <strong key={i}>{t.slice(2, -2)}</strong>
          ) : (
            <React.Fragment key={i}>{t}</React.Fragment>
          ),
        )}
    </>
  )
}
export function lineD(pts: Point[]) {
  if (!pts.length) return ''
  let d = 'M' + pts[0].join(' ')
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i],
      [a, b] = pts[i + 1]
    d += 'Q' + x + ' ' + y + ' ' + (x + a) / 2 + ' ' + (y + b) / 2
  }
  return d + 'L' + pts[pts.length - 1].join(' ')
}
let dict: Record<string, Point[][]> = {}
export const inkReady = fetch('/api/ink')
  .then((res) => res.json())
  .then((data) => {
    dict = data
  })
  .catch(() => {})
// The strokes below use a 100 by 100 em grid. Chinese centerlines come from Hanzi Writer Data.
const glyphs: Record<string, string[]> = {
  '0': ['M50 14C9 18 5 92 44 89C81 86 90 10 50 14'],
  '1': ['M30 32L53 14L45 88'],
  '2': ['M20 36C38-4 96 15 63 48L18 85L77 84'],
  '3': ['M20 25C55 0 98 26 42 51C93 43 68 113 14 80'],
  '4': ['M63 12L14 63L83 62', 'M64 14L57 90'],
  '5': ['M77 17L33 18L22 52C79 26 88 98 17 84'],
  '6': ['M66 10C35 18 4 77 40 88C80 94 92 29 24 56'],
  '7': ['M18 20L82 18L34 86'],
  '8': ['M55 50C15 34 39 3 65 17C96 37 2 57 28 82C47 99 100 69 55 50'],
  '9': ['M68 41C64-12 1 31 26 53C37 66 74 38 70 22L49 90'],
  a: ['M67 46C51 16 2 72 24 84C46 96 68 43 68 39Q49 96 79 80'],
  x: ['M22 37Q33 33 67 86', 'M72 36L16 87'],
  y: ['M21 34Q15 114 68 34Q45 138 14 96'],
  t: ['M57 12Q15 111 70 76', 'M23 39L81 37'],
  τ: ['M14 39L85 36', 'M51 40Q28 100 75 79'],
  V: ['M16 16L39 89L89 14'],
  '+': ['M15 56L85 55', 'M53 20L49 88'],
  '=': ['M15 40L80 39', 'M12 65L78 64'],
  '−': ['M16 54L83 53'],
  '-': ['M16 54L83 53'],
  '|': ['M55 9L43 93'],
  '>': ['M19 20L77 52L17 83'],
  '<': ['M80 19L20 54L78 83'],
  '→': ['M7 55L92 53', 'M66 29L92 53L66 75'],
  '.': ['M41 82L44 84'],
  '，': ['M19 70Q30 79 9 94'],
  '。': ['M24 71C3 69 5 94 23 90C38 89 40 72 24 71'],
  '!': ['M55 9L45 66', 'M42 83L43 86'],
}
function charW(c: string) {
  return c === ' ' ? 0.42 : /[|.,，。]/.test(c) ? 0.45 : glyphs[c] ? 0.74 : 1.02
}
export function Written({ n, ms }: { n: Item; ms: number }) {
  const [, loaded] = useState(0)
  useEffect(() => {
    if (!Object.keys(dict).length) inkReady.then(() => loaded(1))
  }, [])
  const chars = Array.from(n.text || '')
  let size = n.size || 36
  const lines = () => {
    let x = 0,
      rows = 1
    for (const c of chars) {
      if (c === '\n' || x + charW(c) * size > n.w + 1) {
        rows++
        x = 0
      }
      if (c !== '\n') x += charW(c) * size
    }
    return rows
  }
  while (lines() * size * 1.21 > n.h + 1 && size > 10) size -= 1
  let x = 0,
    y = (n.h - size * 1.21 * lines()) * 0.5 + size * 0.09,
    count = 0
  const total = chars.reduce((sum, c) => sum + (dict[c]?.length || glyphs[c]?.length || 1), 0)
  const step = ms / total
  return (
    <svg width={n.w} height={n.h} style={{ overflow: 'visible', color: n.color }} aria-label={n.text}>
      {chars.map((c, i) => {
        const w = charW(c) * size
        if (c === '\n' || x + w > n.w + 1) {
          x = 0
          y += size * 1.21
        }
        if (c === '\n') return null
        const ox = x,
          oy = y + Math.sin(i * 8.6) * size * 0.025
        x += w
        const paths =
          dict[c]?.map((p) => lineD(p.map(([x, y]) => [x / 10.24, (900 - y) / 10.24]))) || glyphs[c]
        const transform =
          'translate(' +
          (ox + (w - size) / 2) +
          ' ' +
          oy +
          ') scale(' +
          size / 100 +
          ') rotate(' +
          (Math.sin(i * 32) * 2 - 1) +
          ' 50 50) skewX(-3)'
        if (!paths) {
          const wait = count++ * step
          return (
            <text
              key={i}
              x={ox}
              y={oy + size * 0.83}
              fill="currentColor"
              fontSize={size}
              fontFamily="KaiTi,STKaiti,serif"
              style={ms ? { animation: 'appear .08s both ' + wait + 'ms' } : {}}
            >
              {c}
            </text>
          )
        }
        return (
          <g
            key={i}
            transform={transform}
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {paths.map((d, j) => {
              const wait = count++ * step
              return (
                <path
                  key={j}
                  d={d}
                  pathLength={1}
                  strokeWidth={(dict[c] ? 5.25 : 5.8) + 0.36 * Math.cos(j * 11 + i)}
                  style={
                    ms
                      ? {
                          strokeDasharray: 1,
                          animation: 'trace ' + Math.max(38, step * 1.16) + 'ms linear ' + wait + 'ms both',
                        }
                      : {}
                  }
                />
              )
            })}
          </g>
        )
      })}
    </svg>
  )
}
export function Shape({ n, ms }: { n: Item; ms: number }) {
  const { w, h, shape: s } = n
  let d = ''
  if (n.type === 'stroke') d = lineD(n.pts || [])
  else if (s === 'highlight') d = `M-2 3 L${w - 3} 0 L${w + 2} ${h - 2} L2 ${h}Z`
  else if (s === 'rect') d = `M1 0H${w}V${h}H0V0`
  else if (s === 'curve') d = `M0 0Q${w * 0.49} ${h * 2.03} ${w} 0`
  else if (s === 'ellipse')
    d = `M${w * 0.56} 0 C${w * 1.12} -2 ${w * 1.19} ${h} ${w * 0.52} ${h} S${-w * 0.18} 1 ${w * 0.58} 0`
  else if (s === 'underline') d = `M1 6 Q${w * 0.38} -1 ${w} 3 M${w * 0.25} 9 Q${w * 0.68} 4 ${w * 0.89} 7`
  else {
    const a = s === 'arc' ? -0.38 : Math.atan2(h, w),
      len = Math.min(18, Math.hypot(h, w) * 0.27)
    d = s === 'arc' ? `M0 0Q${w * 0.31} ${h * 1.4} ${w} ${h}` : `M0 0L${w} ${h}`
    if (s === 'arrow' || s === 'arc')
      d += `M${w - len * Math.cos(a - 0.49)} ${h - len * Math.sin(a - 0.49)} L${w} ${h} L${w - len * Math.cos(a + 0.49)} ${h - len * Math.sin(a + 0.49)}`
  }
  return (
    <svg width={w} height={h} style={{ overflow: 'visible' }}>
      <path
        d={d}
        pathLength={1}
        stroke={s === 'highlight' ? 'none' : n.color}
        strokeWidth={n.thick}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={s === 'highlight' ? n.color : 'none'}
        opacity={s === 'highlight' ? 0.64 : n.style === 'marker' ? 0.36 : 1}
        style={
          ms && s !== 'highlight'
            ? { strokeDasharray: 1, animation: 'trace ' + ms + 'ms ease-in-out both' }
            : {}
        }
      />
    </svg>
  )
}
export function TypeBlock({ n, ms }: { n: Item; ms: number }) {
  const el = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    const div = el.current
    if (!div) return
    function fit() {
      if (!div) return
      let size = n.size || 28
      div.style.fontSize = size + 'px'
      while (size > 11 && (div.scrollHeight > n.h + 2 || div.scrollWidth > n.w + 2)) {
        size--
        div.style.fontSize = size + 'px'
      }
    }
    fit()
    document.fonts.ready.then(fit)
  }, [n])
  return (
    <div
      className={'type-content ' + (n.style || '') + (n.type === 'math' ? ' math' : '')}
      style={{
        fontSize: n.size,
        color: n.color,
        fontWeight: n.bold ? 700 : 400,
        animation: ms ? 'rise ' + Math.min(ms, 350) + 'ms both' : '',
      }}
      ref={el}
    >
      {n.type === 'math' ? (
        <MathText s={n.text || ''} />
      ) : (
        <div>
          <Rich s={n.text || ''} />
        </div>
      )}
    </div>
  )
}
