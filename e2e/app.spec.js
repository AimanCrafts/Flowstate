import { readFile } from 'node:fs/promises';
import { test as base, expect } from '@playwright/test';

// Every test also fails on an uncaught exception, console error or console warning.
const test = base.extend({
  problems: [
    async ({ page }, use) => {
      const problems = [];
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) problems.push(message.text());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

const builder = (page) => page.getByRole('region', { name: 'Builder' });
const runPanel = (page) => page.getByRole('region', { name: 'Test run' });
const sidebar = (page) => page.getByRole('complementary', { name: 'Workflows' });
const nameField = (page) => page.getByRole('textbox', { name: 'Name', exact: true });
const openTemplate = (page, name) =>
  sidebar(page)
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .click();
const run = (page) =>
  runPanel(page)
    .getByRole('button', { name: /^Run workflow/ })
    .click();

async function importJson(page, workflow) {
  await page.getByRole('button', { name: 'Import JSON' }).click();
  const dialog = page.getByRole('dialog', { name: 'Import workflow' });
  await dialog.getByLabel('Or paste JSON').fill(JSON.stringify(workflow));
  await dialog.getByRole('button', { name: 'Import' }).click();
  await expect(dialog).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'FlowState', level: 1 })).toBeVisible();
});

test('runs a template, then saves it and keeps it after a reload', async ({ page }) => {
  await openTemplate(page, 'Note to task');
  await run(page);
  await expect(runPanel(page)).toContainText('All 3 steps ran.');
  await expect(page.getByRole('checkbox', { name: 'Review Meeting Notes' })).toBeVisible();

  await page.keyboard.press('Control+s');
  await expect(builder(page).getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(nameField(page)).toHaveValue('Note to task');
});

test('stops at an unmet condition and flags outdated results', async ({ page }) => {
  await openTemplate(page, 'Urgent filter');
  await page.getByRole('button', { name: 'Run with "weekly report"' }).click();
  await expect(runPanel(page)).toContainText('Stopped at step 1');
  await expect(runPanel(page).getByText('Skipped', { exact: true })).toHaveCount(2);

  await page.getByLabel(/^Input text/).fill('urgent bug');
  await expect(runPanel(page)).toContainText('Steps or input changed since this run.');
  await page.keyboard.press('Control+Enter');
  await expect(runPanel(page)).toContainText('All 3 steps ran.');
});

test('lists validation errors and links each one to its field', async ({ page }) => {
  await run(page);
  await expect(runPanel(page)).toContainText('Nothing ran. Fix 2 issues');
  await page.getByRole('button', { name: 'Workflow name is required.' }).click();
  await expect(nameField(page)).toBeFocused();
});

test('moves focus with steps as they are added, moved and removed', async ({ page }) => {
  await openTemplate(page, 'Note to task');
  await page.getByRole('button', { name: 'Show notification', exact: true }).click();
  const message = page.getByRole('textbox', { name: 'Message' }).last();
  await expect(message).toBeFocused();

  await page.getByRole('button', { name: 'Insert {{title}} into Message' }).last().click();
  await expect(message).toHaveValue('{{title}}');
  await page.getByRole('button', { name: 'Move step 4 up' }).click();
  await expect(page.getByRole('button', { name: 'Move step 3 up' })).toBeFocused();
  await page.getByRole('button', { name: 'Remove step 3' }).click();
  await expect(builder(page).locator('li:focus')).toContainText('Show notification');
});

test('asks before discarding unsaved changes', async ({ page }) => {
  await nameField(page).fill('Draft');
  page.once('dialog', (dialog) => dialog.dismiss());
  await openTemplate(page, 'Note to task');
  await expect(nameField(page)).toHaveValue('Draft');

  page.once('dialog', (dialog) => dialog.accept());
  await openTemplate(page, 'Note to task');
  await expect(nameField(page)).toHaveValue('Note to task');
});

test('restores a deleted workflow with undo', async ({ page }) => {
  await openTemplate(page, 'Note to task');
  await page.keyboard.press('Control+s');
  const remove = page.getByRole('button', { name: 'Delete Note to task' });
  await remove.click();
  await expect(remove).toBeHidden();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(remove).toBeVisible();
});

test('syncs saved workflows between tabs', async ({ page, context }) => {
  const other = await context.newPage();
  await other.goto('./');
  await openTemplate(page, 'Urgent filter');
  await page.keyboard.press('Control+s');
  await expect(other.getByRole('button', { name: 'Delete Urgent filter' })).toBeVisible();
});

test('exports JSON from a dialog that closes with Escape and returns focus', async ({ page }) => {
  await openTemplate(page, 'Note to task');
  const open = builder(page).getByRole('button', { name: 'Export' });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Export workflow' });
  const downloading = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Download .json' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('note-to-task.json');
  const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(exported.workflow.steps).toHaveLength(3);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});

test('shows imported HTML as plain text and caps placeholder expansion', async ({ page }) => {
  const name = '<img src=x onerror="window.injected=true">';
  await importJson(page, {
    name,
    triggerType: 'sample_record',
    steps: Array.from({ length: 20 }, () => ({
      actionType: 'create_task',
      config: { taskName: '{{body}}'.repeat(600) },
    })),
  });
  await expect(nameField(page)).toHaveValue(name);
  await expect(page.locator('img')).toHaveCount(0);
  expect(await page.evaluate(() => window.injected)).toBeUndefined();

  await page.getByLabel(/^Record body/).fill('b'.repeat(5000));
  await run(page);
  await expect(runPanel(page)).toContainText('over the 10,000-character limit');
});

test('blocks inline scripts and cross-origin requests', async ({ page, problems }) => {
  const result = await page.evaluate(async () => {
    const script = document.createElement('script');
    script.textContent = 'window.inlineRan = true';
    document.body.append(script);
    const violation = new Promise((resolve) => {
      document.addEventListener('securitypolicyviolation', (event) => {
        if (event.effectiveDirective === 'connect-src') resolve(true);
      });
    });
    await fetch('https://example.com/').catch(() => {});
    return { inlineRan: Boolean(window.inlineRan), fetchBlocked: await violation };
  });
  expect(result).toEqual({ inlineRan: false, fetchBlocked: true });

  expect(problems.filter((text) => !text.includes('Content Security Policy'))).toEqual([]);
  problems.length = 0;
});

test('draws every icon', async ({ page }) => {
  await openTemplate(page, 'Note to task');
  await run(page);
  await expect(runPanel(page)).toContainText('All 3 steps ran.');
  const icons = await page
    .locator('svg')
    .evaluateAll((elements) =>
      elements
        .filter((svg) => svg.checkVisibility())
        .map((svg) => ({ shapes: svg.childElementCount, width: svg.getBoundingClientRect().width }))
    );
  expect(icons.length).toBeGreaterThan(20);
  expect(icons.filter((icon) => icon.shapes === 0 || icon.width < 8)).toEqual([]);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('stacks the panels without sideways scrolling', async ({ page }) => {
    await expect(page.getByRole('navigation', { name: 'Sections' })).toBeVisible();
    await openTemplate(page, 'Note to task');
    await run(page);
    await expect(runPanel(page)).toContainText('All 3 steps ran.');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390
    );
  });
});
