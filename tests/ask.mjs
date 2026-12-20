import { chromium } from 'playwright-core'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import http from 'node:http'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import './fixtures.mjs'
process.env.BOARD_PORT = '18763'
const origin = 'http://127.0.0.1:18763'
await import(pathToFileURL(resolve(process.env.BOARD_ROOT || '.', 'server.mjs')))
await mkdir('../qa', { recursive: true })
let browser, page
const history = [],
  errors = []
let reject = false
http
  .createServer(async (req, res) => {
    const buf = []
    for await (const c of req) buf.push(c)
    const request = JSON.parse(Buffer.concat(buf))
    history.push(request)
    if (reject) {
      res.writeHead(400)
      res.end('{}')
      return
    }
    const last = request.messages.at(-1).content
    const payload = JSON.parse(typeof last === 'string' ? last : last.find((p) => p.type === 'text').text)
    const n = payload.当前课堂.items.find((n) => n.owner === 'me' && n.type === 'text')
    const reply = {
      draw: n ? [{ type: 'mark', id: 'checked', target: n.id, shape: 'underline', color: 'red' }] : [],
      say: [{ focus: n?.id, text: '负号在平方外面。先算括号，再乘 −2。' }],
      suggest: ['再试一次'],
    }
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply) } }] }))
  })
  .listen(18764, '127.0.0.1')
const screen = async (name) => {
  await page.waitForTimeout(320)
  await page.screenshot({ path: '../qa/' + name + '.png' })
}
const preview = async (name) => {
  const img = page.locator('.shot-frame img')
  await img.waitFor()
  await page.waitForFunction(() => document.querySelector('.shot-frame img')?.naturalWidth > 0)
  const url = await img.getAttribute('src')
  const bytes = Buffer.from(url.split(',')[1], 'base64')
  await writeFile('../qa/' + name + '.png', bytes)
  assert.ok(bytes.length > 2000)
  return url
}
try {
  browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--no-first-run', '--disable-background-networking'],
  })
  page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  page.setDefaultTimeout(8500)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('Browser:', m.text().slice(0, 200))
  })
  const by = (label) => page.getByLabel(label, { exact: true })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const ask = () => click('带白板提问')
  await page.goto(origin, { waitUntil: 'networkidle' })
  await page.locator('.pen-mode').click()
  await ask()
  await preview('boardFull')
  await screen('beforeAsk')
  await click('返回白板')
  await click('白板指令')
  await by('JSON 白板指令').fill(
    JSON.stringify({
      draw: [
        { type: 'clear' },
        { type: 'text', id: 'title', slot: 'title', text: '二次函数 · 代入求值' },
        { type: 'math', id: 'eq', slot: 'formula', text: 'y=-2x^2' },
        {
          type: 'text',
          id: 'problem',
          x: 54,
          y: 219,
          w: 480,
          h: 75,
          size: 29,
          text: '当 $x=-1$ 时，$y$ 等于多少？',
        },
        { type: 'plot', id: 'curve', slot: 'right', fn: 'parabola', value: -2 },
      ],
      say: ['请先写出计算过程。'],
    }),
  )
  await click('执行指令')
  const surf = await page.locator('.surface').boundingBox()
  const xy = (x, y) => [surf.x + (x * surf.width) / 1120, surf.y + (y * surf.height) / 650]
  await click('文本框 (T)')
  await page.mouse.click(...xy(67, 391))
  const answer = 'y = −2 × (−1)² = 2'
  await page.locator('.edit-on-board').fill(answer)
  await page.locator('.edit-on-board').press('Enter')
  await click('画笔 (P)')
  const oval = (t) => xy(302 + 24 * Math.cos(t), 407 + 27 * Math.sin(t))
  await page.mouse.move(...oval(0))
  await page.mouse.down()
  for (let i = 1; i <= 52; i++) await page.mouse.move(...oval(i * 0.126))
  await page.mouse.up()
  await click('选择与移动 (V)')
  const question = '我圈出的结果对吗？如果错了，请标出出错的那一行。'
  await by('学习反馈').fill(question)
  await click('放大')
  await ask()
  const full = await preview('workFull')
  await screen('askPreview')
  assert.equal(await by('向 AI 提问').inputValue(), question)
  await click('仅我的草稿')
  const mine = await preview('myDraft')
  assert.notEqual(full, mine)
  await click('复制图片')
  await page.getByText(/已复制白板/).waitFor()
  const download = page.waitForEvent('download')
  await click('下载白板图片')
  const saved = await download
  assert.equal((await readFile(await saved.path())).toString('base64'), mine.split(',')[1])
  assert.equal(history.length, 0)
  console.log('PASS 整板/草稿预览、离线剪贴板、下载 PNG、未确认时没有访问模型')
  await click('连接模型')
  await click('本地模型')
  await page.locator('#addr').fill('http://127.0.0.1:18764/v1')
  await click('保存')
  const draftImage = await preview('draftSent')
  await click('发送图片和问题')
  await page.locator('[data-id="checked"]').waitFor()
  const req = history[0].messages.at(-1).content
  assert.equal(req[1].type, 'image_url')
  assert.equal(req[1].image_url.url, draftImage)
  const info = JSON.parse(req[0].text)
  assert.equal(info.学生反馈, question)
  const sent = info.当前课堂
  assert.equal(sent.scope, 'drafts')
  assert.ok(!sent.同板续讲 && !sent.progress)
  assert.match(history[0].messages[0].content, /多轮对话讲同一块板书/)
  assert.equal(sent.items.length, 2)
  assert.ok(sent.items.some((n) => n.type === 'text' && n.text === answer))
  assert.ok(sent.items.some((n) => n.type === 'stroke' && n.pts.length > 2))
  assert.ok(!sent.recent && !sent.topic && !sent.parts)
  assert.ok(!req[0].text.includes('代入求值'))
  assert.equal(await page.locator('.kind-stroke').count(), 1)
  assert.match(await page.locator('.speak').innerText(), /平方外面/)
  assert.equal(await page.locator('[data-id="curve"]').count(), 1)
  await click('适应窗口')
  await screen('teacherReply')
  console.log('PASS 发送的图片与预览逐字节一致，草稿范围没有其他内容，模型能标注学生文字而不删除它')
  await ask()
  await click('整块白板')
  const sentImage = await preview('boardSent')
  await screen('onlineAsk')
  await click('发送图片和问题')
  await page.locator('.send-board').waitFor({ state: 'hidden' })
  assert.equal(history[1].messages.at(-1).content[1].image_url.url, sentImage)
  assert.match(history[1].messages.at(-1).content[0].text, /代入求值/)
  await by('学习反馈').fill('我懂了')
  await by('学习反馈').press('Enter')
  await page.waitForFunction(() => document.querySelector('.last-question')?.textContent === '我懂了')
  assert.equal(typeof history[2].messages.at(-1).content, 'string')
  assert.ok(!JSON.stringify(history[2]).includes('data:image'))
  console.log('PASS 整板请求包含预览图，下一次普通提问不会重复发送图片')
  await ask()
  reject = true
  await click('发送图片和问题')
  await page.getByText(/拒绝图文请求/).waitFor()
  assert.equal(history.length, 4)
  reject = false
  await by('附上图片').uncheck()
  await click('发送数据和问题')
  await page.locator('.send-board').waitFor({ state: 'hidden' })
  assert.equal(typeof history[4].messages.at(-1).content, 'string')
  assert.ok(!JSON.stringify(history[4]).includes('data:image'))
  const bad = await fetch(origin + '/api/teach', {
    method: 'POST',
    headers: { Origin: origin, 'X-Zhihui': '1' },
    body: JSON.stringify({
      engine: 'local',
      url: 'http://127.0.0.1:18764/v1',
      model: 'demo',
      question: 'x',
      boardImage: 'https://example.org/other.png',
    }),
  })
  assert.equal(bad.status, 400)
  assert.equal(history.length, 5)
  console.log('PASS 拒绝图片时明确提示，可手动切换为数据模式，拒收外部图片地址')
  await click('隐藏草稿')
  await ask()
  await preview('hidden')
  await click('仅我的草稿')
  await page.getByText(/当前没有可见草稿/).waitFor()
  await click('返回白板')
  assert.equal(history.length, 5)
  await click('显示草稿')
  await page.locator('.import-btn').click()
  await page.locator('input[type=file]').setInputFiles('tests/tmp/test.pdf')
  await click('作为整幅底图')
  await click('导入白板')
  await page.locator('.kind-image').waitFor({ timeout: 13000 })
  await ask()
  const isolated = await preview('draftOnPdf')
  assert.equal(isolated, draftImage, 'A background must not affect a drafts-only image.')
  await click('整块白板')
  const withPage = await preview('askPdf')
  assert.notEqual(withPage, isolated)
  await click('发送图片和问题')
  await page.locator('.send-board').waitFor({ state: 'hidden' })
  const sentPdf = history.at(-1).messages.at(-1).content
  assert.equal(sentPdf[1].image_url.url, withPage)
  assert.match(sentPdf[0].text, /Find y/)
  assert.ok(!sentPdf[0].text.includes('test.pdf'))
  console.log('PASS PDF 底图只在整板模式中出现，草稿图像保持不变，未发送文件名')
  await page.setViewportSize({ width: 390, height: 844 })
  await ask()
  await click('仅我的草稿')
  await preview('mobileDraft')
  await screen('mobileAsk')
  assert.equal(
    await page.locator('.send-board').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    true,
  )
  assert.deepEqual(errors, [])
  console.log('PASS 隐藏的草稿不会进入预览，小屏可提问')
  await browser.close()
  process.exit(0)
} catch (e) {
  console.error(String(e).slice(0, 1200), errors)
  if (page) {
    await screen('askFailure').catch(() => {})
    console.log((await page.locator('body').innerText()).slice(-680))
  }
  await browser?.close()
  process.exit(1)
}
