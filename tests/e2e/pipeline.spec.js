import { readFile } from 'node:fs/promises'
import {
  test,
  expect,
  FAKE_KEY,
  createClientViaUi,
  goToStage,
  waitForSaved,
} from './support/fixtures.js'

/** Reload, then re-select the client (the active client is not persisted across reloads). */
async function reloadAndSelect(page, clientName) {
  await page.reload()
  await page.getByTestId('client-row').filter({ hasText: clientName }).getByRole('button').first().click()
  await expect(page.getByRole('navigation', { name: 'שלבים' })).toBeVisible()
}

async function saveApiKey(page, key = FAKE_KEY) {
  await page.getByRole('button', { name: 'הגדרות' }).click()
  await page.getByLabel('Anthropic API Key').fill(key)
  await page.getByRole('button', { name: 'שמור' }).click()
  await expect(page.getByText('נשמר בהצלחה!')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test('unknown email is rejected at login', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('אימייל').fill('nobody-e2e@example.com')
  await page.getByRole('button', { name: 'שלח קישור התחברות' }).click()
  await expect(page.getByText('המשתמש לא מורשה. פנה למנהל המערכת.')).toBeVisible()
})

test('invited user can request a magic link', async ({ page, user }) => {
  await page.goto('/')
  await page.getByLabel('אימייל').fill(user.email)
  await page.getByRole('button', { name: 'שלח קישור התחברות' }).click()
  await expect(page.getByText('נשלח קישור התחברות למייל שלך')).toBeVisible()
})

test('stage 1 field, scale and ROI row persist after reload', async ({ page, login }) => {
  await login(page)
  await createClientViaUi(page, 'דנה כהן', 'סטודיו דנה')

  await page.getByLabel('ספר/י בקצרה על העסק — מה עושים ולמי?').fill('סטודיו לעיצוב פנים')
  await page.getByRole('button', { name: 'ב. פגישות ושיחות' }).click()
  await page
    .getByRole('group', { name: 'חשיבות לשיפור ההתנהלות סביב פגישות (1–5)' })
    .getByRole('button', { name: '4' })
    .click()
  await page.getByLabel('פגישות ושיחות — תיאור').fill('סיכומי פגישות ידניים')
  await page.getByLabel('פגישות ושיחות — שעות/שבוע').fill('6')
  await page.getByRole('group', { name: 'פגישות ושיחות — חשיבות' }).getByRole('button', { name: '5' }).click()
  await page.getByRole('group', { name: 'פגישות ושיחות — פוטנציאל' }).getByRole('button', { name: '3' }).click()
  await waitForSaved(page)

  await reloadAndSelect(page, 'דנה כהן')
  await expect(page.getByLabel('ספר/י בקצרה על העסק — מה עושים ולמי?')).toHaveValue('סטודיו לעיצוב פנים')
  await expect(
    page
      .getByRole('group', { name: 'חשיבות לשיפור ההתנהלות סביב פגישות (1–5)' })
      .getByRole('button', { name: '4' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('פגישות ושיחות — תיאור')).toHaveValue('סיכומי פגישות ידניים')
  await expect(page.getByLabel('פגישות ושיחות — שעות/שבוע')).toHaveValue('6')
  await expect(
    page.getByRole('group', { name: 'פגישות ושיחות — חשיבות' }).getByRole('button', { name: '5' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(
    page.getByRole('group', { name: 'פגישות ושיחות — פוטנציאל' }).getByRole('button', { name: '3' }),
  ).toHaveAttribute('aria-pressed', 'true')
})

test('stage 2 pills persist and שילוב drives the stage 4 track', async ({ page, login }) => {
  await login(page)
  await createClientViaUi(page, 'יוסי לוי')
  await goToStage(page, '2. פתרון')

  const timelessCard = page.getByRole('group', { name: 'Timeless' })
  await timelessCard.getByRole('button', { name: 'חלקית' }).click()

  await page.getByRole('button', { name: 'שילוב' }).click()
  const dialog = page.getByRole('dialog', { name: 'בחר את המסלול העיקרי לאפיון' })
  await dialog.getByRole('button', { name: 'Google Workspace' }).click()
  await expect(page.getByText('מסלול עיקרי: Google Workspace')).toBeVisible()
  await waitForSaved(page)

  await reloadAndSelect(page, 'יוסי לוי')
  await goToStage(page, '2. פתרון')
  await expect(
    page.getByRole('group', { name: 'Timeless' }).getByRole('button', { name: 'חלקית' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'שילוב' })).toHaveAttribute('aria-pressed', 'true')

  await goToStage(page, '4. אפיון')
  await expect(page.getByRole('tab', { name: 'Google Workspace' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
})

test('BPMN template and actor names persist after reload', async ({ page, login }) => {
  await login(page)
  await createClientViaUi(page, 'מיכל אברהם')
  await goToStage(page, '3. תהליך עסקי')
  await expect(page.locator('.bpmn-editor__canvas svg').first()).toBeVisible()

  await page.getByLabel('ערוץ 2').fill('מוקד')
  await page.getByRole('button', { name: 'ערוץ', exact: true }).click()
  await page.getByLabel('ערוץ 5').fill('מחסן')
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'צור תבנית על הקנבס' }).click()
  const canvas = page.locator('.bpmn-editor__canvas')
  await expect(canvas.getByText('מחסן', { exact: true })).toBeVisible()
  await page.waitForTimeout(600) // 500 ms commandStack debounce
  await waitForSaved(page)

  await reloadAndSelect(page, 'מיכל אברהם')
  await goToStage(page, '3. תהליך עסקי')
  await expect(page.getByLabel('ערוץ 2')).toHaveValue('מוקד')
  await expect(page.getByLabel('ערוץ 5')).toHaveValue('מחסן')
  await expect(page.locator('.bpmn-editor__canvas').getByText('מחסן', { exact: true })).toBeVisible()
  await expect(page.locator('.bpmn-editor__canvas').getByText('מוקד', { exact: true })).toBeVisible()
})

test('stage 5 checklist persists after reload', async ({ page, login }) => {
  await login(page)
  await createClientViaUi(page, 'רון שמש')
  await goToStage(page, '5. מסירה')

  await page.getByRole('button', { name: '1. הכרתי את העסק ואת אופן הפעילות' }).click()
  await page.getByRole('button', { name: '9. בחרתי פתרון מרכזי אחד עם נימוק' }).click()
  await expect(page.getByText('2 / 15 הושלמו')).toBeVisible()
  await waitForSaved(page)

  await reloadAndSelect(page, 'רון שמש')
  await goToStage(page, '5. מסירה')
  await expect(page.getByText('2 / 15 הושלמו')).toBeVisible()
  await expect(
    page.getByRole('button', { name: '9. בחרתי פתרון מרכזי אחד עם נימוק' }),
  ).toHaveAttribute('aria-pressed', 'true')
})

test('generated doc (stubbed function) persists after reload', async ({ page, login }) => {
  let requestHeaders
  await page.route('**/api/generate', async (route) => {
    requestHeaders = route.request().headers()
    await route.fulfill({ json: { content: 'סיכום שיחת היכרות לדוגמה' } })
  })
  await login(page)
  await saveApiKey(page)
  await createClientViaUi(page, 'נועה פרץ')

  await page.getByRole('button', { name: 'ייצר סיכום שיחת היכרות' }).click()
  await expect(page.getByText('סיכום שיחת היכרות לדוגמה')).toBeVisible()
  expect(requestHeaders['x-anthropic-api-key']).toBe(FAKE_KEY)
  expect(requestHeaders.authorization).toMatch(/^Bearer /)

  await reloadAndSelect(page, 'נועה פרץ')
  await expect(page.getByText('סיכום שיחת היכרות לדוגמה')).toBeVisible()
})

test('generate without a key shows the settings banner', async ({ page, login }) => {
  await login(page)
  await createClientViaUi(page, 'אבי מזרחי')
  await page.getByRole('button', { name: 'ייצר סיכום שיחת היכרות' }).click()
  const banner = page.getByRole('alert')
  await expect(banner).toContainText('לא הוגדר מפתח API. הגדר אותו בהגדרות.')
  await banner.getByRole('button', { name: 'פתח הגדרות' }).click()
  await expect(page.getByLabel('Anthropic API Key')).toBeVisible()
})

test('real /api/generate function round trip (mocked Anthropic)', async ({ page, login }) => {
  await login(page)
  await saveApiKey(page)
  await createClientViaUi(page, 'תמר גולן', 'גולן ייעוץ')
  await page.getByRole('button', { name: 'ייצר סיכום שיחת היכרות' }).click()
  await expect(page.locator('.output-doc')).toContainText('MOCK-ANTHROPIC:')
})

test('export downloads valid JSON for the client', async ({ page, login }) => {
  await login(page)
  await createClientViaUi(page, 'שירן דוד')
  await page.getByLabel('ספר/י בקצרה על העסק — מה עושים ולמי?').fill('מאפייה')
  await waitForSaved(page)

  const row = page.getByTestId('client-row').filter({ hasText: 'שירן דוד' })
  await row.hover()
  const downloadPromise = page.waitForEvent('download')
  await row.getByRole('button', { name: 'יצוא נתוני לקוח שירן דוד' }).click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/^שירן דוד_\d{4}-\d{2}-\d{2}\.json$/)
  const json = JSON.parse(await readFile(await download.path(), 'utf8'))
  expect(json.client.name).toBe('שירן דוד')
  expect(json.stageData['1'].biz_desc).toBe('מאפייה')
  expect(json).toHaveProperty('completedStages')
})

test('delete client removes it and returns to the empty state', async ({ page, login }) => {
  await login(page)
  await createClientViaUi(page, 'לקוח למחיקה')
  const row = page.getByTestId('client-row').filter({ hasText: 'לקוח למחיקה' })
  await row.hover()
  await row.getByRole('button', { name: 'מחק לקוח לקוח למחיקה' }).click()
  await page.getByRole('button', { name: 'מחק', exact: true }).click()

  await expect(page.getByTestId('client-row')).toHaveCount(0)
  await expect(page.getByText('ברוכים הבאים')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'לקוח חדש' })).toBeVisible()
  await expect(page.getByTestId('client-row')).toHaveCount(0)
})

test('settings: save and remove the API key', async ({ page, login }) => {
  await login(page)
  await saveApiKey(page)
  expect(await page.evaluate(() => localStorage.getItem('bizz.anthropicApiKey'))).toBe(FAKE_KEY)

  await page.getByRole('button', { name: 'הגדרות' }).click()
  await expect(page.getByLabel('Anthropic API Key')).toHaveValue(FAKE_KEY)
  await page.getByRole('button', { name: 'הסר מפתח מהדפדפן' }).click()
  await expect(page.getByLabel('Anthropic API Key')).toHaveValue('')
  expect(await page.evaluate(() => localStorage.getItem('bizz.anthropicApiKey'))).toBeNull()
})

test('sign out returns to the login screen', async ({ page, login }) => {
  await login(page)
  await page.getByRole('button', { name: 'התנתק' }).click()
  await expect(page.getByRole('button', { name: 'שלח קישור התחברות' })).toBeVisible()
})
