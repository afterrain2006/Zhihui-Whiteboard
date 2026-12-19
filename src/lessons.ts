import { applyTurn, type Action, type Scene, type Turn, type Item } from './protocol'
const txt = (
  id: string,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  size = 30,
  extra: Action = {},
): Action => ({ type: 'text', text, id, x, y, w, h, size, ...extra })
const pen = (...a: Parameters<typeof txt>) => ({
  ...txt(...a),
  type: 'write',
  color: a[7]?.color || 'blue',
})
const math = (...a: Parameters<typeof txt>) => ({ ...txt(...a), type: 'math' })
const shape = (
  id: string,
  shape: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color = 'blue',
  thick = 3,
  extra: Action = {},
) => ({ type: 'shape', id, shape, x, y, w, h, color, thick, ...extra })
const clear: Action = { type: 'clear' }
const title = (text: string) => txt('heading', text, 40, 15, 740, 77, 46, { bold: true })
const plot = (fn = 'parabola', value = 1, compare?: number) => ({
  id: 'graph',
  type: 'plot',
  fn,
  value,
  compare,
  x: 552,
  y: 32,
  w: 534,
  h: 578,
})
const part = (focus: string, text: string) => ({ focus, text })
const group = (i: number, label: string, y: number) => [
  txt('num' + i, String(i), 46, y, 41, 41, 26, { style: 'number', color: 'blue' }),
  shape('hl' + i, 'highlight', 100, y + 23, 136, 19, 'yellow'),
  txt('label' + i, label, 105, y - 6, 386, 52, 32, { bold: true }),
]
const head = [
  title('二次函数的图像与性质'),
  shape('titleLine', 'underline', 274, 82, 214, 10, 'violet', 4),
  math('formula', 'y=\\textcolor{#704be4}{a}x^2', 56, 116, 246, 85, 54),
  math('condition', '(a\\ne 0)', 302, 130, 188, 61, 33, { color: 'gray' }),
]
const directions = [
  ...group(1, '开口方向', 247),
  math('pos', 'a>0', 65, 308, 123, 57, 35),
  shape('up-a', 'arrow', 190, 336, 66, 5, 'blue', 3),
  pen('up', '开口向上', 284, 312, 157, 50, 36),
  shape('up-u', 'curve', 456, 314, 52, 39, 'blue', 4),
  math('neg', 'a<0', 65, 380, 123, 57, 35),
  shape('down-a', 'arrow', 190, 409, 66, 4, 'blue', 3),
  pen('down', '开口向下', 284, 384, 157, 50, 36),
  shape('down-u', 'curve', 456, 389, 52, 39, 'blue', 4, { angle: 180 }),
]
const widthNote = [
  ...group(2, '开口大小', 478),
  pen('width', '|a| 越大，开口越窄', 57, 545, 455, 58, 40),
  shape('narrowLine', 'underline', 324, 595, 79, 9, 'red', 3),
]
const intro: Turn = {
  topic: '二次函数的图像与性质',
  draw: [clear, ...head, plot(), ...directions, ...widthNote],
  say: [
    part('formula', '先看左边的式子。这里的 $a$ 是二次项系数，今天我们只改变它，看看抛物线会怎么变。'),
    part('up', '先看**正负号**。当 $a>0$ 时，开口向上。把 $a$ 调成负数，整条曲线就会翻到 $x$ 轴下方。'),
    part(
      'graph',
      '再看**绝对值**。试着把 $a$ 从 $1$ 拖到 $2$，观察同一高度上，两条分支之间的距离有什么变化。',
    ),
  ],
  suggest: ['为什么会变窄？', '换个例子讲讲', '出道题考我'],
}
const control: Turn = {
  topic: '一阶系统的阶跃响应',
  draw: [
    clear,
    title('一阶系统的阶跃响应'),
    math('formula', 'G(s)=\\dfrac{1}{\\tau s+1}', 54, 116, 436, 110, 42),
    plot('step', 1),
    txt('step', '单位阶跃输入', 48, 277, 410, 56, 32, { bold: true }),
    math('response', 'y(t)=1-e^{-t/\\tau}', 53, 348, 440, 84, 42),
    pen('hint', '当 t = τ 时', 53, 467, 450, 56, 39),
    math('value', 'y(\\tau)=1-e^{-1}\\approx 63.2\\%', 53, 533, 490, 78, 33, { color: 'blue' }),
  ],
  say: [
    part('formula', '输入从 0 突然变成 1，输出要多久才能跟上？先看这个初值为零的一阶系统。'),
    part('value', '在 $t=\\tau$ 时，指数恰好是 $-1$。输出已经走完最终变化量的 **63.2%**。'),
    part('graph', '把时间常数 $\\tau$ 拉大。到达相同比例需要更长的时间，稳态值仍然是 1。'),
  ],
  suggest: ['为什么是 63.2%？', '用电容充电举例', '出道题考我'],
}
const fractions: Turn = {
  topic: '认识分数',
  draw: [
    clear,
    title('把一块饼平均分成 8 份'),
    txt('desc', '涂了几份，就数几份', 48, 147, 446, 72, 36, { bold: true }),
    plot('fraction', 3),
    math('formula', '\\dfrac{3}{8}', 79, 251, 151, 138, 62),
    pen('a', '涂色的份数', 234, 248, 280, 62, 37),
    pen('b', '一共的份数', 234, 337, 280, 62, 37),
    shape('a1', 'arrow', 213, 279, 49, 5, 'blue', 3, { angle: 180 }),
    shape('a2', 'arrow', 213, 369, 49, 5, 'blue', 3, { angle: 180 }),
    pen('note', '分母不变，分子会变', 56, 487, 460, 77, 39, { color: 'green' }),
  ],
  say: [
    part('desc', '我们把一块饼分成 **8 份**，每份都一样大。'),
    part('formula', '一开始涂了 3 份，就写成 $\\frac{3}{8}$，读作八分之三。'),
    part('graph', '拖动滑块，让涂色的部分正好占半块饼。你数到了几份？'),
  ],
  suggest: ['演示一半', '我还没懂', '出道题考我'],
}
const blank: Turn = {
  topic: '自由白板',
  draw: [],
  say: [
    '你可以在白板上写下思路，或导入一道题。',
    '离线时可以试试“讲讲二次函数”“学分数”或“一阶系统”。接入模型后就能自由提问。',
  ],
  suggest: ['讲讲二次函数', '学分数', '一阶系统'],
}
export const lessons: Record<string, Turn> = { parabola: intro, step: control, fraction: fractions, blank }
export function initial(lesson = 'parabola'): Scene {
  const fresh: Scene = { topic: '', items: [], parts: [], suggestions: [], question: '', log: [], lesson }
  return { ...applyTurn(fresh, lessons[lesson] || blank, ''), log: [] }
}
export function quizDemo(s: Scene) {
  const k = s.lesson
  const task =
    k === 'step'
      ? {
          title: '若 τ = 2 s，在第 2 秒输出约为稳态值的多少？',
          choices: ['36.8%', '63.2%', '100%'],
          answer: 1,
          why: '代入 t = τ 得 1 − exp(−1)，约为 63.2%。',
        }
      : k === 'fraction'
        ? {
            title: '把一块饼平均分成 8 份，半块有几份？',
            choices: ['2 份', '3 份', '4 份'],
            answer: 2,
            why: '8 除以 2 等于 4，所以一半是八分之四。',
          }
        : {
            title: '哪条抛物线开口向下，且比 $y=x^2$ 更窄？',
            choices: ['y = 2x²', 'y = −2x²', 'y = −0.5x²'],
            answer: 1,
            why: '负号决定开口向下，2 的绝对值比 1 大，所以开口更窄。',
          }
  return { type: 'quiz', id: 'quiz', ...task, x: 44, y: 113, w: 470, h: 480 }
}
const number = (n: number) => Number(n.toFixed(2))
export function answerTurn(n: Item, i: number): Turn {
  const ok = i === n.answer
  return {
    draw: [{ id: n.id, type: 'set' }],
    say: [
      part(
        n.id,
        ok
          ? '**答对了。** 你选的是「' + n.choices?.[i] + '」。'
          : '你选了「' + n.choices?.[i] + '」。再检查一下条件。',
      ),
      part(
        'graph',
        ok
          ? n.why || '可以接着问我这一步。'
          : n.id === 'quiz' && n.title?.includes('抛物线')
            ? '先排除开口向上的选项，再比较系数的绝对值。'
            : '看看右侧图像，再试一次。',
      ),
    ],
    suggest: ok ? ['再看一遍板书', '换个例子讲讲'] : ['给我个提示', '解释答案'],
  }
}
export function demo(s: Scene, q: string): { turn: Turn; lesson: string } {
  let k = s.lesson
  if (/二次函数|抛物线/.test(q)) k = 'parabola'
  else if (/一阶|控制原理|阶跃|时间常数/.test(q)) k = 'step'
  else if (/分数|分饼/.test(q)) k = 'fraction'
  const result = (turn: Turn) => ({ turn, lesson: k })
  if (k !== s.lesson || /重来|重新|原来|恢复|再看一遍|回到|最初/.test(q)) return result(lessons[k])
  const g = s.items.find((n) => n.id === 'graph')
  const task = s.items.find((n) => n.type === 'quiz')
  const v = g?.value ?? 1
  const restore = {
    ...lessons[k],
    draw: lessons[k].draw.map((a) => (a.id === 'graph' ? { ...a, value: v } : a)),
  }
  if (/考|测|出.*题|练习|做题|试试题/.test(q)) {
    const what = quizDemo(s)
    return result({
      draw: [
        clear,
        title('随堂练习'),
        plot(k === 'blank' ? 'parabola' : k, k === 'step' ? 2 : k === 'fraction' ? 4 : -1),
        what,
      ],
      say: [
        part('quiz', '先自己选一个答案。可以在白板上打草稿，选完我再讲。'),
        part('graph', '右侧的图可以拖动，你可以先猜，再动手验证。'),
      ],
      suggest: ['给我个提示', '解释答案', '回到板书'],
    })
  }
  if (task && /提示|答案|不会|难|选|不懂|没懂|看不懂|^[ABCabc]$/.test(q)) {
    const a = q.match(/(?:选|^)([ABCabc])/)
    if (a) {
      const i = a[1].toUpperCase().charCodeAt(0) - 65
      return result({ ...answerTurn(task, i), draw: [{ type: 'set', id: task.id, choice: i }] })
    }
    const reveal = /答案/.test(q)
    return result({
      draw: [shape('look', 'ellipse', 558, 494, 510, 114, 'red', 3)],
      say: [
        part(
          'quiz',
          reveal
            ? '正确选项是 **' + String.fromCharCode(65 + task.answer!) + '**。' + task.why
            : k === 'step'
              ? '把时间和时间常数相除，看看指数是多少。'
              : k === 'fraction'
                ? '两半要拼回完整的 8 份。'
                : '先按正负号排除一个选项，剩下的比较绝对值。',
        ),
        part('graph', '还可以自己调节图里的参数验证。'),
      ],
      suggest: ['回到板书', '换个例子'],
    })
  }
  if (k === 'blank' || (s.items.some((n) => n.type === 'image') && /资料|图片|这道|这张|课件/.test(q))) {
    const image = s.items.findLast((n) => n.type === 'image')
    return result({
      draw: image
        ? [{ type: 'mark', target: image.id, ref: 0, id: 'source-mark', shape: 'rect', color: 'violet' }]
        : [],
      say: [
        image
          ? '我标出了资料的首处文字或整张图片。点“带白板提问”，可以把画面发给能看图的模型。'
          : '离线示范目前有二次函数、分数和一阶系统。',
        '选择下方的模型后可以接入自己的 API，再发问题。也可以用工具栏中的指令面板导入其他 AI 写的板书。',
      ],
      suggest: blank.suggest,
    })
  }
  if (k === 'step') {
    const example = /电容|例子|生活|实际/.test(q),
      tau = example ? 2 : v
    return result({
      draw: [
        clear,
        title(example ? 'RC 电路的充电过程' : '为什么是 63.2%？'),
        plot('step', tau),
        math('formula', example ? '\\tau=RC=2\\,\\mathrm{s}' : 'y(t)=1-e^{-t/\\tau}', 45, 137, 487, 80, 40),
        txt('given', example ? 'R = 2 kΩ，C = 1000 μF' : '取 t = τ，代入时间项', 47, 239, 474, 73, 30, {
          bold: true,
        }),
        math('work', example ? 'u_C(2)=5(1-e^{-1})' : '-\\dfrac{\\tau}{\\tau}=-1', 50, 337, 470, 102, 42),
        pen('final', example ? '约为 3.16 V' : '1 − 0.368 = 0.632', 53, 492, 472, 74, 40),
        shape('k', 'underline', 55, 561, 378, 11, 'red'),
      ],
      say: example
        ? [
            part('given', '让初始电压为 0 的电容经电阻接到 5 V 电源。$RC=2$ 秒。'),
            part(
              'work',
              '过了 2 秒，电容电压达到最终值的 63.2%，约 3.16 V。图中纵轴表示电压与最终电压的比值。',
            ),
          ]
        : [
            part('formula', '先不算指数。你刚刚把时间常数调到了 ' + tau + ' 秒。'),
            part('work', '经过同样长的时间，$t/\\tau=1$，所以剩下的误差是 $e^{-1}\\approx 0.368$。'),
            part('final', '把误差从 1 里减掉，就得到 0.632。这个比例和时间常数的具体数值无关。'),
          ],
      suggest: ['用电容充电举例', '出道题考我', '回到板书'],
    })
  }
  if (k === 'fraction') {
    const half = /半|4|四|例子/.test(q),
      count = half ? 4 : Math.max(0, Math.min(8, Math.round(v)))
    return result({
      draw: [
        clear,
        title(half ? '两份一样大，就是一半' : '一起数一数涂色的部分'),
        plot('fraction', count),
        pen('a', '一共 8 份', 53, 144, 441, 82, 44),
        pen('b', '涂了 ' + count + ' 份', 54, 248, 442, 90, 44),
        math(
          'formula',
          '\\dfrac{' + count + '}{8}' + (count === 4 ? '=\\dfrac{1}{2}' : ''),
          62,
          378,
          407,
          144,
          62,
        ),
      ],
      say: [
        part('graph', '整个圆一共分成 8 份。涂了 ' + count + ' 份，还有 ' + (8 - count) + ' 份没有涂。'),
        part(
          'formula',
          count === 4
            ? '两部分各 4 份，一样大。每部分都是整个圆的一半。'
            : '数一数有颜色的扇形，把这个数写在分数线上面。',
        ),
      ],
      suggest: ['演示一半', '出道题考我', '回到板书'],
    })
  }
  const formula = s.items.find((n) => n.id === 'formula')
  const needsHelp =
    /看不懂|没看懂|不明白|不懂|太快|慢点|慢一|再讲|听不懂|卡住|没懂|没学会|跟不上|不理解|困惑|不太会/.test(
      q,
    )
  if (formula && g && needsHelp && !/宽|窄|绝对值|负|向下|方向|为零/.test(q)) {
    const a = v || 1,
      pos = a > 0
    return result({
      draw: [
        shape('focusCoeff', 'ellipse', formula.x + 98, formula.y + 19, 33, 54, 'red', 3.5),
        { id: 'graph', value: a, style: 'probe' },
        { type: 'mark', id: 'focusSign', target: pos ? 'pos' : 'neg', shape: 'underline', color: 'red' },
        pen('plug', '代入 x = 1', formula.x + 239, formula.y + 77, 218, 47, 32, { color: 'red' }),
      ],
      say: [
        part('focusCoeff', '先只看我圈出来的 $a$，开口大小先放一边。'),
        part('plug', '代入 $x=1$，就剩下 $y=a$。现在 $a=' + a + '$，所以曲线经过点 $(1,' + a + ')$。'),
        part(
          pos ? 'up' : 'down',
          '这个点在横轴' + (pos ? '上' : '下') + '方。你试着把滑块拖到 ' + -a + '，它会到哪一边？',
        ),
      ],
      suggest: ['那负号呢？', '为什么会变窄？', '我懂了，考考我'],
    })
  }
  const value = q.match(/(?:a|系数)\s*(?:改为|换成|调到|等于|=|是|设为|取)?\s*([-−+]?\d*\.?\d+)/i)
  if ((value && +value[1] === 0) || /等于零|为零|是零/.test(q)) {
    return result({
      draw: [
        clear,
        title('如果 a = 0 呢？'),
        plot('parabola', 0),
        math('eq', 'y=0\\cdot x^2=0', 55, 174, 464, 86, 46),
        pen('why', '二次项消失了', 57, 329, 468, 80, 43),
        pen('result', '只剩下一条直线', 57, 455, 470, 80, 43, { color: 'red' }),
      ],
      say: [
        part('eq', '无论 $x$ 取什么值，乘上 0 以后都得到 0。'),
        part('graph', '这时图像与 $x$ 轴重合。它已经不满足二次函数的定义，所以我们会注明 $a\\ne0$。'),
      ],
      suggest: ['回到板书', '出道题考我'],
    })
  }
  if (
    /窄|宽|大小|绝对值|为什么|怎么变|没看懂|不明白|不懂|慢|再讲|听不懂|卡住|没懂|跟不上/.test(q) &&
    !/负|向下|正负|方向/.test(q)
  ) {
    const sign = v < 0 ? -1 : 1
    const a = Math.abs(v) > 1 ? Math.abs(v) : Math.abs(v) > 0 && Math.abs(v) < 1 ? 1 : 2
    const b = Math.abs(v) > 0 && Math.abs(v) < 1 ? Math.abs(v) : 1
    const y = number(a * b)
    const eq = (t: number) => (sign < 0 ? '-' : '') + (t === 1 ? '' : t) + 'x^2'
    const r = (t: number) => number(Math.sqrt(t))
    return result({
      draw: [
        clear,
        title('为什么开口会变窄？'),
        plot('parabola', sign * a, sign * b),
        txt('fix', '看同一高度的两条曲线', 46, 133, 476, 55, 33, { bold: true }),
        math('y', 'y=' + sign * y, 52, 210, 370, 65, 41, { color: 'green' }),
        math('w1', 'y=' + eq(b) + '\\quad |x|\\approx ' + r(a), 50, 310, 490, 71, 34, { color: 'gray' }),
        math('w2', 'y=' + eq(a) + '\\quad |x|\\approx ' + r(b), 50, 398, 496, 71, 34, { color: 'violet' }),
        pen('diff', '离中线更近，开口更窄', 45, 522, 478, 68, 38),
        shape('red', 'underline', 324, 580, 88, 10, 'red'),
      ],
      say: [
        part('y', '先只看一条水平线。把 $y$ 固定在 $' + sign * y + '$，沿着图中的绿线看交点。'),
        part(
          'w1',
          '灰色虚线的交点到中线约有 **' + r(a) + '** 格。紫色曲线的交点只离中线 **' + r(b) + '** 格。',
        ),
        part('diff', '高度一样，两边却更靠近中线，所以开口更窄。保持符号不变，拖动滑块，看看交点怎么走。'),
      ],
      suggest: ['那负号呢？', 'a 等于 0 呢？', '出道题考我'],
    })
  }
  if (/回顾|总结|表格|整理/.test(q)) {
    return result({
      draw: [
        clear,
        title('一张表看懂系数 a'),
        plot('parabola', v),
        {
          type: 'table',
          id: 'rules',
          x: 43,
          y: 150,
          w: 470,
          h: 332,
          rows: [
            ['变化', '开口'],
            ['a > 0', '向上'],
            ['a < 0', '向下'],
            ['|a| 增大', '变窄'],
            ['|a| 减小', '变宽'],
          ],
        },
        pen('memo', '先看符号，再看大小', 46, 529, 470, 63, 40),
      ],
      say: [
        part('rules', '沿着表格从上到下看。先看正负号决定方向，再看绝对值决定宽窄。'),
        part('graph', '你可以拖动滑块，逐行验证这些结论。'),
      ],
      suggest: ['出道题考我', '回到板书'],
    })
  }
  if (/例|负|正|方向|向下|向上|反过来|明白|懂了|会了|理解|翻|继续|当前|现在/.test(q) || value) {
    const z = value
      ? Number(value[1].replace('−', '-'))
      : /当前|现在/.test(q)
        ? v
        : /向上|正数/.test(q)
          ? 2
          : /负|方向|翻/.test(q)
            ? -Math.abs(v || 1)
            : -2
    const a = number(Math.min(3, Math.max(-3, z))) || -1
    const f = (a === 1 ? '' : a === -1 ? '-' : a) + 'x^2'
    return result({
      draw: [
        clear,
        title('代几个数，看图像怎么走'),
        plot('parabola', a),
        math('eq', 'y=' + f, 50, 119, 438, 93, 47, { color: 'violet' }),
        {
          type: 'table',
          id: 'points',
          x: 44,
          y: 264,
          w: 470,
          h: 148,
          rows: [
            ['x', '−1', '0', '1'],
            ['y', String(a), '0', String(a)],
          ],
        },
        pen('con', '开口向' + (a < 0 ? '下' : '上'), 51, 484, 301, 81, 49),
        shape('curve', 'curve', 335, 493, 87, 64, 'blue', 4, { angle: a < 0 ? 180 : 0 }),
      ],
      say: [
        part('eq', '这次用 $a=' + a + '$。先把 $x$ 分别取成 $-1$、$0$、$1$。'),
        part('points', '平方以后，$-1$ 和 $1$ 都变成了 $1$，对应的函数值都是 $' + a + '$。'),
        part(
          'graph',
          '两边的点都在原点' + (a < 0 ? '下' : '上') + '方，所以开口向' + (a < 0 ? '下' : '上') + '。',
        ),
      ],
      suggest: ['为什么会变窄？', '用表格总结', '出道题考我'],
    })
  }
  return result({
    ...restore,
    say: [
      '离线示范只能接住几类课堂反馈。你可以问开口、换数字，或者让我出一道题。',
      '想聊其他内容，可以在下方切换到自己的模型。',
    ],
  })
}
