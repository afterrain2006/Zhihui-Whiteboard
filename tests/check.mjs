import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import http from 'node:http'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
await import('./fixtures.mjs')
const root = process.env.BOARD_ROOT || '.'
process.env.BOARD_PORT = '18756'
const origin = 'http://127.0.0.1:18756'
await import(pathToFileURL(resolve(root, 'server.mjs')))
const fake = []
const model = http
  .createServer(async (req, res) => {
    let body = ''
    for await (const buf of req) body += buf
    fake.push({ body: JSON.parse(body), url: req.url, auth: req.headers.authorization })
    res.setHeader('Content-Type', 'application/json')
    const content =
      fake.length === 1
        ? '{}'
        : JSON.stringify({
            draw: [
              { type: 'write', id: 'local-answer', slot: 'note', text: '新的重点' },
              { type: 'mark', id: 'formRing', shape: 'ellipse', target: 'formula' },
            ],
            say: [{ text: '根据你的问题，先看系数。', focus: 'local-answer' }],
            suggest: ['讲慢一点'],
          })
    res.end(JSON.stringify({ choices: [{ message: { content } }] }))
  })
  .listen(18757, '127.0.0.1')
let browser, page
const errs = [],
  rec = []
await mkdir('../qa', { recursive: true })
const screen = async (name) => {
  await page.waitForTimeout(280)
  await page.screenshot({ path: '../qa/' + name + '.png' })
}
const check = (s) => {
  console.log('PASS ' + s)
  rec.push(s)
}
try {
  browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--no-first-run', '--disable-background-networking'],
  })
  page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  page.setDefaultTimeout(5500)
  page.on('pageerror', (e) => errs.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log('browser:', m.text().slice(0, 190))
  })
  const by = (label) => page.getByLabel(label, { exact: true }),
    btn = (name) => page.getByRole('button', { name, exact: true }),
    tx = (s) => page.getByText(s, { exact: true })
  const write = async (q) => {
    await by('学习反馈').fill(q)
    await by('学习反馈').press('Enter')
    await page.waitForTimeout(490)
  }
  const click = async (t) => btn(t).click()
  const stop = async () => {
    if (await by('跳过动效').count()) await by('跳过动效').click()
  }
  const seek = async (v) => {
    const range = page.locator('input[type=range]').first()
    await range.fill(String(v))
    await range.press('Tab')
  }
  const dialogUpload = async (name) => {
    await page.locator('.import-btn').click()
    await page.locator('input[type=file]').setInputFiles(name)
  }
  const loaded = async () => {
    await page.locator('[data-id="formula"]').waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(250)
  }
  await page.goto(origin, { waitUntil: 'networkidle' })
  await loaded()
  assert.equal(await page.locator('.item').count(), 21)
  assert.ok((await page.locator('[data-id=width] svg path').count()) > 23)
  await screen('start')
  check('中文笔画、首屏数学公式及 21 个独立板书对象')
  await page.locator('.part').first().click()
  assert.ok(await page.locator('[data-id=formula].focused').count())
  const knob = page.locator('[data-control=knob]'),
    box = await knob.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y - 44, { steps: 5 })
  await page.mouse.up()
  assert.ok(+(await page.locator('input[type=range]').inputValue()) > 1)
  await seek(-2)
  await write('这一步我没看懂')
  await page.locator('[data-id=focusCoeff]').waitFor()
  await page.locator('[data-id=plug]').waitFor()
  assert.ok(
    (await page.locator('.speak').innerText()).includes('-2') ||
      (await page.locator('.speak').innerText()).includes('−2'),
  )
  await page.waitForTimeout(1200)
  await screen('feedback')
  assert.equal(await page.locator('input[type=range]').inputValue(), '-2')
  check('定位、拖拽曲线、输入学习反馈、保留学生参数和原板书')
  await page.locator('.pen-mode').click()
  await by('画笔 (P)').click()
  const surf = await page.locator('.surface').boundingBox()
  const x = surf.x + surf.width * 0.04,
    y = surf.y + surf.height * 0.31
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 67, y + 19, { steps: 22 })
  await page.mouse.up()
  assert.equal(await page.locator('.kind-stroke').count(), 1)
  await by('撤销').click()
  assert.equal(await page.locator('.kind-stroke').count(), 0)
  await by('重做').click()
  assert.equal(await page.locator('.kind-stroke').count(), 1)
  await by('文本框 (T)').click()
  await page.mouse.click(x + 85, y)
  await page.locator('.edit-on-board').fill('学生文字')
  await page.locator('.edit-on-board').press('Enter')
  await tx('学生文字').waitFor()
  await write('为什么开口会变窄？')
  const guide = page.locator('[data-guide=level]')
  const d = await guide.getAttribute('d')
  await seek(-2.5)
  assert.equal(await guide.getAttribute('d'), d)
  assert.equal(await page.locator('.kind-stroke').count(), 1)
  await tx('学生文字').waitFor()
  check('绘制和撤销重做、编辑文本框、重新讲解保留学生层、固定比较高度')
  await write('出道题考我')
  await by('显示草稿').waitFor()
  assert.equal(await page.locator('.kind-stroke').count(), 0)
  await by('显示草稿').click()
  assert.equal(await page.locator('.kind-stroke').count(), 1)
  await by('隐藏草稿').click()
  await page.locator('.quiz-box button').first().click()
  assert.equal(await page.locator('.incorrect').count(), 1)
  await page.locator('.quiz-box button').nth(1).click()
  assert.ok((await page.locator('.speak').innerText()).includes('答对了'))
  await screen('quiz')
  await by('讲解记录').click()
  assert.ok((await page.locator('.log-line').count()) >= 4)
  await by('关闭').click()
  check('出题、等待、判错、重选、讲解记录')
  await by('切换课堂').click()
  await click('一阶系统的阶跃响应')
  await seek(2.3)
  await write('为什么是 63.2%？')
  await screen('step')
  assert.match(await page.locator('.speak').innerText(), /2\.3/)
  await by('切换课堂').click()
  await click('认识分数')
  await write('演示一半')
  assert.equal(await page.locator('input[type=range]').inputValue(), '4')
  await screen('fraction')
  check('一阶系统与分数教学')
  await by('白板指令').click()
  await click('自定义单摆')
  await click('执行指令')
  await click('运行组件')
  const pixels = () =>
    page
      .locator('.custom-result canvas')
      .evaluate(
        (c) =>
          [...c.getContext('2d').getImageData(0, 0, c.width, c.height).data].filter((v) => v > 0).length,
      )
  await page.waitForTimeout(800)
  await screen('custom')
  assert.ok((await pixels()) > 1000)
  await seek(0)
  await page.waitForTimeout(280)
  const center = await page
    .locator('.custom-result canvas')
    .evaluate((c) => c.getContext('2d').getImageData(500, 580, 1, 1).data[3])
  assert.equal(center, 255)
  check('确认后运行自定义单摆、滑动计算与图元渲染')
  await by('白板指令').click()
  await by('JSON 白板指令').fill(
    '{"draw":[{"type":"custom","id":"pendulum","code":"while(true){}"}],"say":["超时测试"]}',
  )
  await click('执行指令')
  await click('运行组件')
  await tx('绘图超时').waitFor()
  check('耗时过长的组件会终止')
  await dialogUpload('tests/tmp/test.pdf')
  await click('作为整幅底图')
  await click('导入白板')
  await page.locator('.kind-image').waitFor({ timeout: 13000 })
  await screen('pdf')
  check('PDF 渲染与导入')
  if (!process.env.SKIP_PPT) {
    await dialogUpload('tests/tmp/test.pptx')
    await page.locator('input[type=number]').fill('2')
    await click('叠加到白板')
    await click('导入白板')
    await page.locator('.kind-image').nth(1).waitFor({ timeout: 62000 })
    await screen('ppt')
    check('PowerPoint 读取指定页与文字区域')
  }
  const img = page.locator('.kind-image').last(),
    imageId = await img.getAttribute('data-id')
  await by('白板指令').click()
  await by('JSON 白板指令').fill(JSON.stringify({ draw: [{ type: 'remove', id: imageId }] }))
  await click('执行指令')
  await page.locator('.form-error').waitFor()
  assert.equal(await img.getAttribute('data-id'), imageId)
  await by('JSON 白板指令').fill(
    JSON.stringify({
      draw: [{ type: 'mark', id: 'm1', target: imageId, ref: 0, shape: 'ellipse' }],
      say: ['圈出第一处文字'],
    }),
  )
  await click('执行指令')
  await page.locator('[data-id=m1]').waitFor()
  await screen('marked')
  check('保护导入资料，允许用 ref 批注')
  await page.waitForTimeout(480)
  await page.reload({ waitUntil: 'networkidle' })
  await page.locator('[data-id=m1]').waitFor()
  await by('保存与导出').click()
  const event = page.waitForEvent('download')
  await page.locator('.export-item').first().click()
  const exported = await event
  await exported.saveAs('../qa/export.zhihui')
  const exportedData = JSON.parse(await readFile('../qa/export.zhihui', 'utf8'))
  assert.ok(exportedData.scene.items.some((n) => n.sourceText?.includes('Find y')))
  if (!process.env.SKIP_PPT)
    assert.ok(exportedData.scene.items.some((n) => n.sourceText?.includes('一次函数练习 2')))
  await by('切换课堂').click()
  await click('新建空白课堂')
  assert.equal(await page.locator('.kind-image').count(), 0)
  await dialogUpload('../qa/export.zhihui')
  await click('导入白板')
  await page.locator('[data-id=m1]').waitFor()
  check('刷新恢复、本机保存、课堂文件往返、提取课件文字')
  await by('切换课堂').click()
  await click('二次函数的图像与性质')
  await loaded()
  await by('课堂设置').click()
  await click('本地模型')
  await page.locator('#addr').fill('http://127.0.0.1:18757/v1')
  await page.locator('#key').fill('test-only')
  await click('保存')
  await seek(1.9)
  await write('我不明白系数')
  await page.locator('[data-id=local-answer]').waitFor()
  assert.equal(fake.length, 2)
  assert.equal(fake[0].url, '/v1/chat/completions')
  assert.equal(fake[0].auth, 'Bearer test-only')
  assert.ok(fake[0].body.messages[0].content.includes('plot'))
  const received = JSON.parse(fake[0].body.messages[1].content)
  assert.equal(received.学生反馈, '我不明白系数')
  assert.equal(received.当前课堂.items.find((n) => n.id === 'graph').value, 1.9)
  assert.ok(fake[1].body.messages[1].content.includes('上一次格式错误'))
  assert.ok((await page.locator('.speak').innerText()).includes('先看系数'))
  await page.waitForTimeout(440)
  await page.reload({ waitUntil: 'networkidle' })
  await by('课堂设置').click()
  assert.equal(await page.locator('#key').inputValue(), '')
  await by('关闭').click()
  check('本地模拟接口含上下文、自动修复一次、更新板书和右栏、刷新不留密钥')
  await page.setViewportSize({ width: 390, height: 844 })
  await screen('mobile')
  await by('学习反馈').click()
  await by('学习反馈').fill('小屏输入')
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.pdf({ path: '../qa/print.pdf', printBackground: true, preferCSSPageSize: true })
  assert.equal(errs.length, 0, errs.join('\n'))
  check('移动端输入、打印版生成、全程无未捕获的页面异常')
  await writeFile('../qa/passed.json', JSON.stringify(rec, null, 2))
  await browser.close()
  process.exit(0)
} catch (e) {
  console.error('FAIL', e, errs)
  if (page) {
    await screen('failure').catch(() => {})
    console.log((await page.locator('body').innerText()).slice(-1100))
  }
  await browser?.close()
  process.exit(1)
}
