import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const rows = page => page.locator('[data-testid^="record-"]');
const field = (page, kind, key) => page.getByTestId(`field-${kind}-${key}`);
const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPuoAAAAASUVORK5CYII=', 'base64');

async function open(page, kind = 'meetings') {
  await page.goto(`/#${kind}`);
  await expect(page.getByTestId(`form-${kind}`)).toBeVisible();
}

async function deleteAll(page) {
  await page.getByTestId('select-all').check();
  await page.getByTestId('delete-selected').click();
  await page.getByTestId('confirm-action').click();
  await expect(rows(page)).toHaveCount(0);
}

async function downloadText(page, format) {
  const pending = page.waitForEvent('download');
  await page.getByTestId(`export-${format}`).click();
  const download = await pending;
  return readFile(await download.path(), 'utf8');
}

test('기본값은 기존 입력을 보존하고 등록·수정·새로고침이 동작한다', async ({ page }) => {
  await open(page);
  await field(page, 'meetings', 'title').fill('내가 입력한 회의');
  await page.getByTestId('fill-defaults').click();
  await expect(field(page, 'meetings', 'title')).toHaveValue('내가 입력한 회의');
  await expect(field(page, 'meetings', 'organizer')).not.toHaveValue('');
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toHaveCount(1);
  await page.reload();
  await expect(rows(page)).toHaveCount(1);
  await rows(page).first().getByRole('button', { name: '내가 입력한 회의 수정' }).click();
  await field(page, 'meetings', 'title').fill('수정한 회의');
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toContainText('수정한 회의');
  await expect(rows(page)).toHaveCount(1);
});

test('회의 시간 충돌은 거절하고 맞닿은 시간은 허용한다', async ({ page }) => {
  await open(page);
  await page.getByTestId('fill-defaults').click();
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toHaveCount(1);
  await page.getByTestId('fill-defaults').click();
  await page.getByTestId('submit-record').click();
  await expect(field(page, 'meetings', 'startTime')).toHaveAttribute('aria-invalid', 'true');
  await expect(rows(page)).toHaveCount(1);
  await field(page, 'meetings', 'startTime').fill('10:00');
  await field(page, 'meetings', 'endTime').fill('11:00');
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toHaveCount(2);
});

test('일괄 예시를 검증·등록하고 검색 결과만 선택 삭제한다', async ({ page }) => {
  await open(page);
  await page.getByTestId('mode-bulk').click();
  await page.getByTestId('bulk-example').click();
  await page.getByTestId('bulk-preview').click();
  await expect(page.getByTestId('bulk-result')).toContainText('정상 3행');
  await page.getByTestId('bulk-save').click();
  await expect(rows(page)).toHaveCount(3);
  await page.getByTestId('search-records').fill('주간');
  await expect(rows(page)).toHaveCount(1);
  await page.getByTestId('select-all').check();
  await page.getByTestId('delete-selected').click();
  await page.getByRole('button', { name: '취소', exact: true }).click();
  await expect(rows(page)).toHaveCount(1);
  await page.getByTestId('delete-selected').click();
  await page.getByTestId('confirm-action').click();
  await expect(rows(page)).toHaveCount(0);
  await page.getByTestId('search-records').fill('');
  await expect(rows(page)).toHaveCount(2);
});

test('일괄 오류가 있으면 정상 행도 저장하지 않는다', async ({ page }) => {
  await open(page, 'products');
  await page.getByTestId('mode-bulk').click();
  const data = [
    { sku: 'A', name: '정상 제품', category: '사무용품', price: 1000, stock: 1, status: '판매 중' },
    { sku: 'A', name: '중복 제품', category: '사무용품', price: 1000, stock: 1, status: '판매 중' },
  ];
  await page.getByTestId('bulk-input').fill(JSON.stringify(data));
  await page.getByTestId('bulk-preview').click();
  await expect(page.getByTestId('bulk-result')).toContainText('오류 1행');
  await expect(page.getByTestId('bulk-save')).toBeDisabled();
  await expect(rows(page)).toHaveCount(0);
});

test('제품 중복을 검증하고 이미지가 포함된 JSON 백업을 복원한다', async ({ page }) => {
  await open(page, 'products');
  await page.getByTestId('fill-example').click();
  await page.getByTestId('attachment-file').setInputFiles({ name: '제품.png', mimeType: 'image/png', buffer: image });
  await expect(page.locator('.attachment-preview img')).toBeVisible();
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toHaveCount(1);
  const backup = await downloadText(page, 'json');
  expect(JSON.parse(backup).records[0].imageData).toMatch(/^data:image\/png;base64,/);
  await page.getByTestId('fill-defaults').click();
  await field(page, 'products', 'sku').fill(JSON.parse(backup).records[0].sku.toLowerCase());
  await page.getByTestId('submit-record').click();
  await expect(field(page, 'products', 'sku')).toHaveAttribute('aria-invalid', 'true');
  await deleteAll(page);
  await page.getByTestId('import-file').setInputFiles({ name: '제품.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await expect(page.getByTestId('bulk-result')).toContainText('정상 1행');
  await page.getByTestId('bulk-save').click();
  await expect(rows(page)).toHaveCount(1);
  await rows(page).first().getByRole('button', { name: /수정$/ }).click();
  await expect(page.locator('.attachment-preview img')).toBeVisible();
});

test('CSV는 한글·쉼표·따옴표·개행을 보존하여 왕복한다', async ({ page }) => {
  await open(page, 'products');
  await page.getByTestId('fill-defaults').click();
  await field(page, 'products', 'name').fill('제품, "한글"');
  await field(page, 'products', 'description').fill('첫 번째 줄\n두 번째 줄, 쉼표');
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toHaveCount(1);
  const csv = await downloadText(page, 'csv');
  expect(csv).toContain('제품명');
  await deleteAll(page);
  await page.getByTestId('import-file').setInputFiles({ name: '제품.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(page.getByTestId('bulk-result')).toContainText('정상 1행');
  await page.getByTestId('bulk-save').click();
  await expect(rows(page)).toHaveCount(1);
  await rows(page).first().getByRole('button', { name: /수정$/ }).click();
  await expect(field(page, 'products', 'description')).toHaveValue('첫 번째 줄\n두 번째 줄, 쉼표');
});

test('경비의 기타 사유와 양수 금액을 검증하고 증빙을 저장한다', async ({ page }) => {
  await open(page, 'expenses');
  await page.getByTestId('fill-defaults').click();
  await field(page, 'expenses', 'category').selectOption('기타');
  await field(page, 'expenses', 'memo').fill('');
  await field(page, 'expenses', 'amount').fill('0');
  await page.getByTestId('submit-record').click();
  await expect(field(page, 'expenses', 'memo')).toHaveAttribute('aria-invalid', 'true');
  await expect(field(page, 'expenses', 'amount')).toHaveAttribute('aria-invalid', 'true');
  await field(page, 'expenses', 'memo').fill('수업 자료 인쇄');
  await field(page, 'expenses', 'amount').fill('25000');
  await page.getByTestId('attachment-file').setInputFiles({ name: '영수증.png', mimeType: 'image/png', buffer: image });
  await expect(page.locator('.attachment-preview')).toContainText('영수증.png');
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toContainText('25,000원');
  await expect(page.locator('.stat-value').nth(1)).toHaveText('25,000원');
});

test('TSV의 마지막 빈 열을 유지하고 잘못된 업무 백업을 거절한다', async ({ page }) => {
  await open(page, 'expenses');
  await page.getByTestId('mode-bulk').click();
  await page.getByTestId('bulk-input').fill('title\tclaimant\tdate\tcategory\tamount\tpayment\tmemo\n교통비\t김민수\t2026-11-26\t교통비\t1000\t현금\t');
  await page.getByTestId('bulk-preview').click();
  await expect(page.getByTestId('bulk-result')).toContainText('정상 1행');
  await page.getByTestId('import-file').setInputFiles({ name: '다른업무.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'workform', version: 1, module: 'products', records: [] })) });
  await expect(page.getByRole('alert')).toContainText('제품 등록 데이터');
  await expect(rows(page)).toHaveCount(0);
});

test('로컬 저장소는 브라우저별로 격리되고 서버에 변경 요청을 보내지 않는다', async ({ page, browser }) => {
  const mutations = [];
  const remote = [];
  page.on('request', request => {
    if (!['GET', 'HEAD'].includes(request.method())) mutations.push(request.url());
    if (!request.url().startsWith('http://127.0.0.1:4173') && !request.url().startsWith('data:')) remote.push(request.url());
  });
  await open(page);
  await page.getByTestId('fill-example').click();
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toHaveCount(1);
  const isolated = await browser.newContext();
  const isolatedPage = await isolated.newPage();
  await isolatedPage.goto('http://127.0.0.1:4173');
  await expect(isolatedPage.getByTestId('form-meetings')).toBeVisible();
  await expect(rows(isolatedPage)).toHaveCount(0);
  await isolated.close();
  await deleteAll(page);
  expect(mutations).toEqual([]);
  expect(remote).toEqual([]);
});

test('다른 항목을 삭제해도 작성 중인 폼 내용은 유지한다', async ({ page }) => {
  await open(page);
  await page.getByTestId('fill-example').click();
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toHaveCount(1);
  await field(page, 'meetings', 'title').fill('아직 저장하지 않은 회의');
  await deleteAll(page);
  await expect(field(page, 'meetings', 'title')).toHaveValue('아직 저장하지 않은 회의');
});

test('모바일에서 세 폼과 모달이 화면 너비 안에 표시된다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const kind of ['meetings', 'products', 'expenses']) {
    await open(page, kind);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByTestId('fill-example').click();
    await page.getByTestId('submit-record').click();
    await expect(rows(page)).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await page.locator('#guide-open').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('워크폼 JSON 백업은 일반 입력의 1,000행 제한 없이 복원한다', async ({ page }) => {
  await open(page, 'expenses');
  const records = Array.from({ length: 1001 }, (_, index) => ({ title: `백업 경비 ${index + 1}`, claimant: '김민수', date: '2026-11-26', category: '교통비', amount: 1000, payment: '현금' }));
  const backup = JSON.stringify({ format: 'workform', version: 1, module: 'expenses', records });
  await page.getByTestId('import-file').setInputFiles({ name: '전체백업.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await expect(page.getByTestId('bulk-result')).toContainText('정상 1,001행');
  await page.getByTestId('bulk-save').click();
  await expect(rows(page)).toHaveCount(1001);
});

test('같은 브라우저의 다른 탭에서 로컬 변경을 반영한다', async ({ page, context }) => {
  await open(page);
  const second = await context.newPage();
  await open(second);
  await field(second, 'meetings', 'title').fill('작성 중인 별도 회의');
  await page.getByTestId('fill-example').click();
  await page.getByTestId('submit-record').click();
  await expect(rows(second)).toHaveCount(1);
  await expect(field(second, 'meetings', 'title')).toHaveValue('작성 중인 별도 회의');
  await deleteAll(page);
  await expect(rows(second)).toHaveCount(0);
});
