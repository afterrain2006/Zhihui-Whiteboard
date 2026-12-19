import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { mkdir } from 'node:fs/promises'
const port = 18752
process.env.BOARD_PORT = String(port)
await import('../server.mjs')
const path = process.env.BROWSER_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
let browser
try {
  browser = await chromium.launch({
    executablePath: path,
    headless: true,
    args: ['--disable-gpu', '--no-first-run', '--disable-background-networking'],
  })
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 }, deviceScaleFactor: 1 })
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 240))
  })
  page.on('pageerror', (e) => console.log(e))
  await page.goto('http://127.0.0.1:' + port + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  await mkdir('../qa', { recursive: true })
  const shot = async (name) => {
    await page.waitForTimeout(300)
    await page.screenshot({ path: '../qa/' + name + '.png' })
  }
  await shot('main')
  await page.setViewportSize({ width: 1280, height: 720 })
  await shot('small')
  await page.getByText('为什么会变窄？', { exact: true }).click({ timeout: 5000 })
  await page.waitForTimeout(700)
  if (await page.getByLabel('跳过动效').count()) await page.getByLabel('跳过动效').click()
  await shot('why')
  await page.setViewportSize({ width: 1536, height: 864 })
  await page.getByLabel('课堂设置', { exact: true }).click()
  await shot('settings')
  await browser.close()
  process.exit(0)
} catch (e) {
  console.error(e)
  await browser?.close()
  process.exit(1)
}
