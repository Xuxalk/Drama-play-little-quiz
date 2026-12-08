import { expect, test, type Page } from '@playwright/test'
import { questions } from '../src/data.ts'
import { calculateDistance } from '../src/distance.ts'
import { resultGraphic } from '../src/graphics.ts'
import { newSession, STORAGE_KEY, type Session } from '../src/session.ts'
import { answersFor } from './fixtures.ts'

async function enterQuiz(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: '开始测量' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('在心里想象一个人')
  await page.getByRole('button', { name: '进入答题' }).click()
}

async function assertFits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  const numberFits = await page.locator('.distance-number').evaluateAll(numbers => numbers.every(element => (
    element.scrollWidth <= element.clientWidth + 1
  )))
  expect(numberFits).toBe(true)
}

async function restore(page: Page, session: Session) {
  await page.goto('/')
  await page.evaluate(({ key, session }) => localStorage.setItem(key, JSON.stringify(session)), { key: STORAGE_KEY, session })
  await page.reload()
}

test('390px complete journey, fast clicks, edits, refresh, automatic reveal and PNG', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const externalRequests: string[] = []
  page.on('request', request => {
    if (!request.url().startsWith('http://127.0.0.1:4173/')) externalRequests.push(request.url())
  })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))

  await page.goto('/')
  await expect(page.getByRole('heading', { name: '爱的标准距离', exact: true })).toBeVisible()
  await page.screenshot({ path: info.outputPath('cover.png'), fullPage: true })
  await enterQuiz(page)
  await expect(page.getByRole('heading', { name: questions[0].prompt })).toBeVisible()
  await page.screenshot({ path: info.outputPath('question.png'), fullPage: true })

  const answers = answersFor('R20')
  const other = questions[0].options.find(option => option.id !== answers.Q01)!
  await page.getByRole('button', { name: other.text, exact: true }).evaluate(button => {
    for (let i = 0; i < 12; i++) (button as HTMLButtonElement).click()
  })
  await expect(page.getByRole('heading', { name: questions[1].prompt })).toBeVisible()
  const before = await page.locator('.option').allTextContents()
  await page.reload()
  expect(await page.locator('.option').allTextContents()).toEqual(before)
  await page.getByRole('button', { name: '上一题' }).click()
  await expect(page.locator('.option[aria-pressed="true"]')).toHaveCount(1)
  await page.getByRole('button', { name: '返回引导' }).click()
  await page.getByRole('button', { name: '继续答题' }).click()

  for (const q of questions) {
    await expect(page.getByRole('heading', { name: q.prompt, exact: true })).toBeVisible()
    const optionTexts = await page.locator('.option > span:nth-child(2)').allTextContents()
    expect(optionTexts.sort()).toEqual(q.options.map(option => option.text).sort())
    const button = page.getByRole('button', { name: q.options.find(o => o.id === answers[q.id])!.text, exact: true })
    await expect(button).not.toHaveAttribute('aria-disabled', 'true')
    await button.click()
  }

  const expected = calculateDistance(answers)!
  await page.getByRole('button', { name: '开始测量' }).click()
  await expect(page.getByRole('button', { name: '跳过动画' })).toBeVisible()
  await page.screenshot({ path: info.outputPath('measurement.png'), fullPage: true })
  await expect(page.locator('.result h1')).toContainText(expected.number)
  await expect(page.locator('.description')).toHaveText(expected.band.description)
  await page.reload()
  await expect(page.locator('.result h1')).toContainText(expected.number)
  await page.screenshot({ path: info.outputPath('result.png'), fullPage: true })
  await page.getByRole('button', { name: '保存结果海报' }).click()
  const modal = page.getByRole('dialog', { name: '结果海报' })
  const image = modal.getByRole('img')
  await expect(image).toHaveAttribute('src', /^data:image\/png;base64,/)
  const dimensions = await image.evaluate(async (element: HTMLImageElement) => {
    await element.decode()
    return [element.naturalWidth, element.naturalHeight]
  })
  expect(dimensions).toEqual([1080, 1920])
  await modal.screenshot({ path: info.outputPath('poster-preview.png') })
  const download = page.waitForEvent('download')
  await modal.getByRole('link', { name: '下载 PNG' }).click()
  await (await download).saveAs(info.outputPath('poster.png'))
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: '保存结果海报' })).toBeFocused()
  await page.getByRole('button', { name: '重新测量' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: '爱的标准距离', exact: true })).toBeVisible()
  expect(await page.evaluate(key => localStorage.getItem(key), STORAGE_KEY)).toBeNull()
  expect(externalRequests).toEqual([])
  expect(errors).toEqual([])
})

const variants = [
  { ids: ['N1', 'R00', 'R40'], width: 320, height: 640 },
  { ids: ['R13', 'R20'], width: 375, height: 667 },
  { ids: ['R24', 'R29'], width: 390, height: 844 },
  { ids: ['R34', 'R40'], width: 430, height: 932 },
]
for (const { ids, width, height } of variants) {
  test(`${width}px layouts and ${ids.join('/')} result artwork`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await enterQuiz(page)
    await assertFits(page)
    const view = { ...newSession(12), stage: 'quiz', index: 9, answers: answersFor('R20') } as const
    await restore(page, view)
    await expect(page.getByRole('heading', { name: questions[9].prompt, exact: true })).toBeVisible()
    await expect(page.locator('.option')).toHaveCount(5)
    await assertFits(page)
    for (const id of ids) {
      const answers = answersFor(id)
      const expected = calculateDistance(answers)!
      await restore(page, { ...newSession(12), stage: 'quiz', index: 15, answers })
      await page.getByRole('button', { name: '开始测量' }).click()
      await page.getByRole('button', { name: '跳过动画' }).click()
      await expect(page.locator('.description')).toHaveText(expected.band.description)
      await expect(page.locator('.result h1')).toContainText(expected.number)
      expect(await page.locator('.result-art').evaluate((element, markup) => {
        const template = document.createElement('template')
        template.innerHTML = markup
        return element.firstElementChild?.isEqualNode(template.content.firstElementChild)
      }, resultGraphic(expected))).toBe(true)
      await assertFits(page)
      await page.screenshot({ path: info.outputPath(`result-${id}.png`), fullPage: true })
      if (id === 'R40' || id === 'N1') {
        await page.getByRole('button', { name: '保存结果海报' }).click()
        await expect(page.locator('.poster-image')).toHaveAttribute('src', /^data:image\/png;base64,/)
        await page.getByRole('dialog').screenshot({ path: info.outputPath(`poster-${id}.png`) })
        await page.getByRole('button', { name: '关闭' }).click()
      }
    }
  })
}

test('desktop centering and reduced-motion reveal', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const answers = answersFor('R40')
  await restore(page, { ...newSession(12), stage: 'quiz', index: 15, answers })
  await page.getByRole('button', { name: '开始测量' }).click()
  await expect(page.locator('.result h1')).toContainText(calculateDistance(answers)!.number)
  await expect(page.locator('.measure')).toHaveCount(0)
  const result = (await page.locator('.shell').boundingBox())!
  expect(result.x + result.width / 2).toBe(640)
})

test('rapid taps on Next advance only one of the already answered questions', async ({ page }) => {
  await restore(page, { ...newSession(12), stage: 'quiz', answers: answersFor('R20') })
  await page.getByRole('button', { name: '下一题' }).evaluate(async button => {
    (button as HTMLButtonElement).click()
    await Promise.resolve()
    const next = document.querySelector<HTMLButtonElement>('.quiz-actions .next')!
    next.click()
  })
  await expect(page.getByRole('heading', { name: questions[1].prompt, exact: true })).toBeVisible()
  await page.getByRole('button', { name: '下一题' }).click()
  await expect(page.getByRole('heading', { name: questions[2].prompt, exact: true })).toBeVisible()
})

test('storage exceptions still let users answer', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage unavailable') } })
  })
  await enterQuiz(page)
  await page.locator('.option').first().click()
  await expect(page.getByRole('heading', { name: questions[1].prompt })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: '爱的标准距离', exact: true })).toBeVisible()
})

test('malformed saved data opens the cover instead of a partial result', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(key => localStorage.setItem(key, '{invalid'), STORAGE_KEY)
  await page.reload()
  await expect(page.getByRole('heading', { name: '爱的标准距离', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '开始测量' }).click()
  await expect(page.getByRole('button', { name: '进入答题' })).toBeVisible()
})
