import type { Scene, Turn } from './protocol'

// Leave room for the student's last message, the teacher's prompt and spacing.
export function replyBudget() {
  const notes = document.querySelector<HTMLElement>('aside .notes')
  const width = notes?.clientWidth || Math.min(320, window.innerWidth)
  const height = notes?.clientHeight || Math.min(560, window.innerHeight * 0.5)
  const compact = height < 300
  const columns = Math.max(10, Math.floor((width - (compact ? 64 : 94)) / (compact ? 14 : 17)))
  const lines = Math.floor((height - (compact ? 90 : 155)) / (compact ? 24 : 34))
  return Math.max(32, Math.min(compact ? 48 : 96, columns * Math.max(2, lines)))
}

// Count ordinary prose and approximate the rendered width of short inline formulae.
function length(s: string) {
  return (
    Array.from(s.replace(/\\[a-zA-Z]+/g, '符').replace(/[$*{}\s]/g, '')).length +
    (s.match(/\n/g)?.length || 0) * 12
  )
}

export function checkTeaching(t: Turn, scene: Scene, message: string, budget: number, draftsOnly: boolean) {
  const teacher = scene.items.filter((n) => !n.owner)
  const removals = new Set(t.draw.filter((a) => a.type === 'remove').map((a) => a.id))
  const clearing =
    t.draw.some((a) => a.type === 'clear') || (teacher.length > 1 && teacher.every((n) => removals.has(n.id)))
  const reset =
    /清空|清屏|擦掉全部|擦掉所有|清除全部|换一?道?题|新题|新课|换个?主题|重新开始|重新画|另起|^\/clear\b/i
  const fresh = reset.test(message) && !/(不要|别|勿|不用|不想|不准).{0,5}(清|擦|换|另起|重新)/.test(message)
  if (clearing && (draftsOnly || (teacher.length && !fresh)))
    throw Error('请沿用当前板书。去掉 clear，只改相关 id 或用 mark 标注，再针对学生的回答讲一句。')
  if (!t.say.length && !t.ask) throw Error('需要配合板书讲一个理由。请用 say 简短说明，再用 ask 等学生回应。')
  const words = t.say.map((p) => (typeof p === 'string' ? p : p.text)).join('') + (t.ask || '')
  if (t.say.length > 2 || length(words) > budget)
    throw Error(
      '讲解栏放不下。请只保留当前一步的板书、一个理由和一个短问题，say 与 ask 合计不超过 ' +
        budget +
        ' 字。其余留待下一轮。',
    )
}
