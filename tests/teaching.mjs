import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import http from 'node:http'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

process.env.BOARD_PORT = '18774'
await import(pathToFileURL(resolve(process.env.BOARD_ROOT || '.', 'server.mjs')))
await mkdir('../qa', { recursive: true })
const requests = []
const model = http
  .createServer(async (req, res) => {
    let buf = ''
    for await (const c of req) buf += c
    const body = JSON.parse(buf)
    const payload = JSON.parse(body.messages[1].content)
    requests.push({ system: body.messages[0].content, ...payload })
    const q = payload.学生反馈
    const fix = payload.上一次格式错误请修复
    let turn = {
      draw: [],
      focus: 'eq',
      say: '先看括号前那个 3。',
      ask: '这里是加法还是乘法？',
      next: '等学生分清运算后再解释逆运算',
    }
    if (q === '乘法')
      turn = fix
        ? {
            draw: [{ type: 'mark', target: 'eq', id: 'under', color: 'orange' }],
            say: [{ focus: 'eq', text: '对，左边是括号里这个数的三倍。' }],
            ask: '两边先除以几？',
          }
        : { draw: [{ type: 'clear' }], say: '清屏重讲' }
    if (q === '3')
      turn = fix
        ? {
            draw: [{ type: 'math', id: 'second', x: 87, y: 269, w: 360, h: 80, text: 'x-2=4' }],
            focus: 'second',
            say: '两边同时除以 3，等号仍然成立。',
            ask: '接着需要抵消什么？',
          }
        : {
            draw: [{ type: 'text', id: 'spoiler', text: '完整答案' }],
            say: '一口气讲完所有步骤。'.repeat(26),
          }
    if (q === '超长') turn = { draw: [{ type: 'clear' }], say: '这一段不能放下。'.repeat(30) }
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(turn) } }] }))
  })
  .listen(18775, '127.0.0.1')
let browser, page
try {
  browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--no-first-run', '--disable-background-networking'],
  })
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async (text) => {
      window.copiedInstructions = text
    }
  })
  page.setDefaultTimeout(5500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const node = (id) => page.locator('[data-id="' + id + '"]')
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const see = async (id) => node(id).waitFor()
  const absent = async (id) => assert.equal(await node(id).count(), 0, id + ' should not be revealed yet')
  const say = async (q) => {
    const input = page.getByLabel('学习反馈', { exact: true })
    await input.fill(q)
    await input.press('Enter')
    await page.waitForFunction(
      (q) =>
        document.querySelector('.last-question')?.textContent === q && !document.querySelector('.thinking'),
      q,
    )
    await page.waitForTimeout(90)
  }
  const fit = async () => {
    await page.waitForTimeout(320)
    const { w, h, sw, sh } = await page
      .locator('.notes')
      .evaluate((n) => ({ w: n.clientWidth, h: n.clientHeight, sw: n.scrollWidth, sh: n.scrollHeight }))
    assert.ok(sh <= h + 1 && sw <= w + 1, 'notes overflow: ' + JSON.stringify({ w, h, sw, sh }))
  }
  const shot = async (name) => page.screenshot({ path: '../qa/' + name + '.png' })
  const open = async (name) => {
    await click('切换课堂')
    await click(name)
  }
  const round = async (n) =>
    assert.equal((await page.locator('.round').innerText()).trim(), '第 ' + n + ' 轮')
  await page.goto('http://127.0.0.1:18774/', { waitUntil: 'networkidle' })
  await page.locator('.pen-mode').click()
  await open('解方程 · 等式两边一起算')
  await see('eq')
  await absent('divided')
  await round(1)
  await page.waitForTimeout(1400)
  await absent('divided')
  await say('减3')
  await see('coach')
  await absent('divided')
  await round(2)
  assert.match(await page.locator('.speak').innerText(), /相乘/)
  await say('除以3')
  await see('divided')
  await absent('solved')
  await absent('coach')
  await round(3)
  await fit()
  assert.equal(await page.locator('.exchange:visible').count(), 2)
  await shot('lesson-step')
  await page.setViewportSize({ width: 980, height: 570 })
  await fit()
  assert.ok((await page.locator('.exchange:visible').count()) < 2)
  await page.setViewportSize({ width: 1440, height: 900 })
  await fit()
  assert.equal(await page.locator('.exchange:visible').count(), 2)
  console.log('PASS 窗口缩小时收起旧轮次，放大后自动恢复，当前问题始终完整')
  console.log('PASS 学生没回答时停在原式，错误反馈不揭晓结果，回答正确才补一行')
  await page.reload({ waitUntil: 'networkidle' })
  await see('eq')
  await see('divided')
  await round(3)
  assert.match(await page.locator('.checkpoint').innerText(), /减 2/)
  await say('我还是没懂')
  await absent('solved')
  await round(4)
  await say('两边同时加2')
  await see('solved')
  await absent('checkedEq')
  await click('撤销')
  await absent('solved')
  await round(4)
  await click('重做')
  await see('solved')
  await round(5)
  await say('12')
  await see('checkedEq')
  await round(6)
  assert.ok(await node('checkedEq').locator('.katex').count())
  await click('讲解记录')
  assert.match(await page.locator('.dlg-body').innerText(), /代回最初/)
  await click('关闭')
  console.log('PASS 刷新、追问、撤销、恢复和验算能沿用原来的行与课堂提问')
  await open('一阶系统的阶跃响应')
  await absent('value')
  await absent('remaining')
  await say('-1')
  await see('remaining')
  await absent('value')
  await say('0.632')
  await see('value')
  await see('response')
  await open('认识分数')
  await say('3')
  await see('note')
  await say('4')
  assert.equal(await page.locator('input[type=range]').inputValue(), '4')
  await open('二次函数的图像与性质')
  await say('a')
  await say('上方')
  await see('width')
  await see('plug')
  await see('formula')
  await round(3)
  console.log('PASS 三节示范课接得住简短回答，讲解与板书保留对应关系')
  await open('解方程 · 等式两边一起算')
  await click('课堂设置')
  await click('本地模型')
  await page.locator('#addr').fill('http://127.0.0.1:18775/v1')
  await click('保存')
  await say('为什么')
  await see('eq')
  await absent('solved')
  await round(2)
  assert.ok(!(await page.locator('body').innerText()).includes('分清运算'))
  await page.waitForTimeout(800)
  assert.equal(requests.length, 1)
  assert.match(requests[0].system, /多轮对话讲同一块板书/)
  assert.match(requests[0].当前课堂.同板续讲.上一轮问题, /乘数 3/)
  await click('白板指令')
  await click('复制给 AI')
  await page.waitForFunction(() => !!window.copiedInstructions)
  const clip = await page.evaluate(() => window.copiedInstructions)
  assert.match(clip, /等学生分清运算/)
  assert.match(clip, /同一块板书可以讲很多轮/)
  await click('关闭')
  console.log('PASS API 和复制给外部 AI 的内容都有多轮授课规则和当前问题，未自动请求后续回合')
  await say('乘法')
  await see('under')
  await see('eq')
  const previous = requests[1].当前课堂.同板续讲
  assert.equal(previous.刚才指向, 'eq')
  assert.match(previous.上一轮问题, /乘法/)
  assert.match(previous.后续思路, /分清运算/)
  assert.match(requests[2].上一次格式错误请修复, /沿用当前板书/)
  await page.setViewportSize({ width: 390, height: 844 })
  await say('3')
  await see('second')
  await absent('spoiler')
  await see('under')
  await see('eq')
  await round(4)
  const budget = (r) => Number(r.system.match(/合计最多 (\d+) 字/)[1])
  assert.ok(budget(requests[3]) < budget(requests[0]))
  assert.match(requests[4].上一次格式错误请修复, /放不下/)
  await fit()
  assert.equal(await page.locator('.exchange:visible').count(), 0)
  await shot('mobile-lesson')
  console.log('PASS 小屏讲解预算变短，拦截意外清屏和长篇回复，修订后才应用板书')
  await page.getByLabel('学习反馈', { exact: true }).fill('超长')
  await page.getByLabel('学习反馈', { exact: true }).press('Enter')
  await page.locator('.toast').filter({ hasText: '沿用当前板书' }).waitFor()
  assert.equal(requests.length, 7)
  await see('eq')
  await see('second')
  await round(4)
  assert.equal(await page.getByLabel('学习反馈', { exact: true }).inputValue(), '超长')
  assert.deepEqual(errors, [])
  console.log('PASS 修订仍失败时不改板、不丢问题、不反复请求')
  await browser.close()
  model.close()
  process.exit(0)
} catch (e) {
  console.error(e)
  if (page) {
    await page.screenshot({ path: '../qa/teach-fail.png' }).catch(() => {})
    console.error((await page.locator('body').innerText()).slice(-750))
  }
  await browser?.close()
  process.exit(1)
}
