import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { MODULES, getExampleRecords } from '../src/domain.js';

const modules = [
  { kind: 'leaves', label: '휴가·근태 신청', primary: 'title' },
  { kind: 'purchases', label: '비품 구매 요청', primary: 'title' },
  { kind: 'participants', label: '교육·행사 참가자', primary: 'name' },
  { kind: 'inquiries', label: '고객 문의·수리 접수', primary: 'title' },
  { kind: 'orders', label: '배송 주문', primary: 'orderNumber' },
  { kind: 'assets', label: '자산 대여·반납', primary: 'assetNumber' },
  { kind: 'tasks', label: '프로젝트 업무', primary: 'title' },
];

const rows = page => page.locator('[data-testid^="record-"]');
const field = (page, kind, key) => page.getByTestId(`field-${kind}-${key}`);

async function open(page, kind) {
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

function businessFields(kind, record) {
  return Object.fromEntries(MODULES[kind].fields.map(({ key }) => [key, record[key] ?? '']));
}

async function importText(page, kind, format, text) {
  await page.getByTestId('import-file').setInputFiles({
    name: `${kind}.${format}`,
    mimeType: format === 'json' ? 'application/json' : 'text/csv',
    buffer: Buffer.from(text),
  });
  await expect(page.getByTestId('bulk-result')).toContainText('정상 1행');
  await page.getByTestId('bulk-save').click();
  await expect(rows(page)).toHaveCount(1);
}

for (const { kind, label, primary } of modules) {
  test(`${label}: 기본값은 입력을 보존하고 예시 등록·수정·새로고침이 동작한다`, async ({ page }) => {
    await open(page, kind);
    const original = `CLASS-${kind.toUpperCase()}`;
    await field(page, kind, primary).fill(original);
    await page.getByTestId('fill-defaults').click();
    await expect(field(page, kind, primary)).toHaveValue(original);
    for (const definition of MODULES[kind].fields.filter(definition => definition.required)) {
      await expect(field(page, kind, definition.key)).not.toHaveValue('');
    }
    await page.getByTestId('fill-example').click();
    await page.getByTestId('submit-record').click();
    await expect(rows(page)).toHaveCount(1);
    await rows(page).first().getByRole('button', { name: /수정$/ }).click();
    const changed = `EDIT-${kind.toUpperCase()}`;
    await field(page, kind, primary).fill(changed);
    await page.getByTestId('submit-record').click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText(changed);
    await page.reload();
    await expect(page.getByTestId(`form-${kind}`)).toBeVisible();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText(changed);
  });

  test(`${label}: 예시 3행을 일괄 검증·저장하고 확인 후 선택 삭제한다`, async ({ page }) => {
    await open(page, kind);
    await page.getByTestId('mode-bulk').click();
    await page.getByTestId('bulk-example').click();
    await page.getByTestId('bulk-preview').click();
    await expect(page.getByTestId('bulk-result')).toContainText('정상 3행');
    await expect(page.getByTestId('bulk-result')).toContainText('오류 0행');
    await page.getByTestId('bulk-save').click();
    await expect(rows(page)).toHaveCount(3);
    await page.getByTestId('select-all').check();
    await page.getByTestId('delete-selected').click();
    await expect(page.getByRole('dialog')).toContainText('3건');
    await page.getByRole('button', { name: '취소', exact: true }).click();
    await expect(rows(page)).toHaveCount(3);
    await page.getByTestId('delete-selected').click();
    await page.getByTestId('confirm-action').click();
    await expect(rows(page)).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId(`form-${kind}`)).toBeVisible();
    await expect(rows(page)).toHaveCount(0);
  });

  test(`${label}: CSV와 JSON 내보내기·가져오기로 입력값을 보존한다`, async ({ page }) => {
    await open(page, kind);
    await page.getByTestId('fill-example').click();
    await page.getByTestId('submit-record').click();
    await expect(rows(page)).toHaveCount(1);
    const csv = await downloadText(page, 'csv');
    const json = await downloadText(page, 'json');
    const source = JSON.parse(json);
    expect(source).toMatchObject({ format: 'workform', version: 1, module: kind });
    expect(source.records).toHaveLength(1);

    await deleteAll(page);
    await importText(page, kind, 'csv', csv);
    const csvResult = JSON.parse(await downloadText(page, 'json'));
    expect(businessFields(kind, csvResult.records[0])).toEqual(businessFields(kind, source.records[0]));

    await deleteAll(page);
    await importText(page, kind, 'json', json);
    const jsonResult = JSON.parse(await downloadText(page, 'json'));
    expect(businessFields(kind, jsonResult.records[0])).toEqual(businessFields(kind, source.records[0]));
    await page.reload();
    await expect(rows(page)).toHaveCount(1);
  });
}

test('이전 버전의 세 업무 데이터를 유지하며 저장소를 확장한다', async ({ page }) => {
  const originalKinds = ['meetings', 'products', 'expenses'];
  const oldRecords = Object.fromEntries(originalKinds.map(kind => [kind, {
    ...getExampleRecords(kind, '2026-11-30')[0],
    id: `old-${kind}`,
    createdAt: '2026-11-26T00:00:00.000Z',
    updatedAt: '2026-11-26T00:00:00.000Z',
  }]));
  oldRecords.meetings.title = '이전 버전에서 저장한 회의';
  oldRecords.products.sku = 'OLD-PRODUCT-001';
  oldRecords.expenses.title = '이전 버전에서 저장한 경비';
  const imageData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPuoAAAAASUVORK5CYII=';
  oldRecords.products.imageData = imageData;
  oldRecords.products.imageName = '이전 제품 이미지.png';
  oldRecords.expenses.receiptData = imageData;
  oldRecords.expenses.receiptName = '이전 영수증.png';

  await page.route('**/__migration_seed__', route => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><html lang="ko"><title>이전 버전 저장소 준비</title><body>이전 버전 데이터를 준비합니다.</body></html>',
  }));
  await page.goto('/__migration_seed__');
  await page.evaluate(async ({ records, kinds }) => {
    await new Promise((resolve, reject) => {
      const request = indexedDB.open('workform-local-v1', 1);
      request.onupgradeneeded = () => {
        for (const kind of kinds) request.result.createObjectStore(kind, { keyPath: 'id' });
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const database = request.result;
        const transaction = database.transaction(kinds, 'readwrite');
        for (const kind of kinds) transaction.objectStore(kind).put(records[kind]);
        transaction.oncomplete = () => { database.close(); resolve(); };
        transaction.onerror = () => { database.close(); reject(transaction.error); };
      };
    });
  }, { records: oldRecords, kinds: originalKinds });
  await page.unroute('**/__migration_seed__');

  for (const kind of originalKinds) {
    await open(page, kind);
    await expect(rows(page)).toHaveCount(1);
    await expect(page.getByTestId(`record-old-${kind}`)).toBeVisible();
    const backup = JSON.parse(await downloadText(page, 'json'));
    expect(businessFields(kind, backup.records[0])).toEqual(businessFields(kind, oldRecords[kind]));
    expect(backup.records[0].createdAt).toBe(oldRecords[kind].createdAt);
    for (const key of ['imageData', 'imageName', 'receiptData', 'receiptName']) {
      if (oldRecords[kind][key]) expect(backup.records[0][key]).toBe(oldRecords[kind][key]);
    }
  }

  const databaseState = await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('workform-local-v1');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const state = { version: database.version, stores: [...database.objectStoreNames] };
      database.close();
      resolve(state);
    };
  }));
  expect(databaseState.version).toBe(2);
  expect(databaseState.stores.sort()).toEqual([...originalKinds, ...modules.map(({ kind }) => kind)].sort());

  await open(page, 'leaves');
  await page.getByTestId('fill-example').click();
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toHaveCount(1);
  await page.reload();
  await expect(rows(page)).toHaveCount(1);
  await open(page, 'products');
  await expect(page.getByTestId('record-old-products')).toContainText('OLD-PRODUCT-001');
});

test('모바일에서도 추가된 일곱 업무를 입력하고 저장할 수 있다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const { kind } of modules) {
    await open(page, kind);
    const active = await page.getByTestId(`nav-${kind}`).boundingBox();
    expect(active.x).toBeGreaterThanOrEqual(0);
    expect(active.x + active.width).toBeLessThanOrEqual(390);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByTestId('fill-example').click();
    await page.getByTestId('submit-record').click();
    await expect(rows(page)).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
