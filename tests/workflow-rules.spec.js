import { test, expect } from '@playwright/test';
import { getExampleRecords } from '../src/domain.js';

const field = (page, kind, key) => page.getByTestId(`field-${kind}-${key}`);
const rows = page => page.locator('[data-testid^="record-"]');

async function open(page, kind) {
  await page.goto(`/#${kind}`);
  await page.getByTestId(`form-${kind}`).waitFor();
}

async function preview(page, records) {
  await page.getByTestId('mode-bulk').click();
  await page.getByTestId('bulk-input').fill(JSON.stringify(records));
  await page.getByTestId('bulk-preview').click();
}

test('반차 일수와 기타 휴가의 필수 사유가 즉시 바뀐다', async ({ page }) => {
  await open(page, 'leaves');
  await page.getByTestId('fill-defaults').click();
  await field(page, 'leaves', 'startDate').fill('2026-11-30');
  await field(page, 'leaves', 'endDate').fill('2026-11-30');
  await field(page, 'leaves', 'leaveType').selectOption('반차');
  await field(page, 'leaves', 'halfDay').selectOption('오전');
  await expect(page.locator('#computed-summary')).toContainText('0.5일');
  await field(page, 'leaves', 'leaveType').selectOption('기타');
  await field(page, 'leaves', 'halfDay').selectOption('해당 없음');
  await field(page, 'leaves', 'reason').fill('');
  await expect(field(page, 'leaves', 'reason')).toHaveAttribute('required', '');
  await page.getByTestId('submit-record').click();
  await expect(field(page, 'leaves', 'reason')).toHaveAttribute('aria-invalid', 'true');
  await expect(rows(page)).toHaveCount(0);
});

test('구매 합계와 금액에 따른 필수 사유를 계산한다', async ({ page }) => {
  await open(page, 'purchases');
  await page.getByTestId('fill-defaults').click();
  await field(page, 'purchases', 'quantity').fill('2');
  await field(page, 'purchases', 'unitPrice').fill('600000');
  await field(page, 'purchases', 'reason').fill('');
  await expect(page.locator('#computed-summary')).toContainText('1,200,000원');
  await expect(field(page, 'purchases', 'reason')).toHaveAttribute('required', '');
  await page.getByTestId('submit-record').click();
  await expect(field(page, 'purchases', 'reason')).toHaveAttribute('aria-invalid', 'true');
  await field(page, 'purchases', 'reason').fill('신규 입사자 업무 장비 구매');
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toContainText('1,200,000원');
});

test('수리 접수에서는 주문 번호를 필수로 검증한다', async ({ page }) => {
  await open(page, 'inquiries');
  await page.getByTestId('fill-defaults').click();
  await field(page, 'inquiries', 'inquiryType').selectOption('수리 요청');
  await field(page, 'inquiries', 'orderNumber').fill('');
  await expect(field(page, 'inquiries', 'orderNumber')).toHaveAttribute('required', '');
  await page.getByTestId('submit-record').click();
  await expect(field(page, 'inquiries', 'orderNumber')).toHaveAttribute('aria-invalid', 'true');
  await field(page, 'inquiries', 'orderNumber').fill('ORD-CLASS-001');
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toHaveCount(1);
});

test('교육 정원을 초과한 묶음은 전체를 저장하지 않는다', async ({ page }) => {
  await open(page, 'participants');
  const example = getExampleRecords('participants', '2026-11-30')[0];
  const records = Array.from({ length: 21 }, (_, index) => ({ ...example, course: '브라우저 자동화 입문', email: `student${index}@example.com`, name: `실습자${index}` }));
  await preview(page, records);
  await expect(page.getByTestId('bulk-result')).toContainText('정원');
  await expect(page.getByTestId('bulk-save')).toBeDisabled();
  await expect(rows(page)).toHaveCount(0);
});

test('자산 반납 후 같은 기간에 다시 대여할 수 있다', async ({ page }) => {
  await open(page, 'assets');
  await page.getByTestId('fill-defaults').click();
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toHaveCount(1);
  await page.getByTestId('fill-defaults').click();
  await page.getByTestId('submit-record').click();
  await expect(page.locator('#form-result')).toContainText('입력값을 확인');
  await expect(rows(page)).toHaveCount(1);
  await rows(page).getByRole('button', { name: /수정$/ }).click();
  await field(page, 'assets', 'status').selectOption('반납 완료');
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toContainText('반납 완료');
  await page.getByTestId('fill-defaults').click();
  await page.getByTestId('submit-record').click();
  await expect(rows(page)).toHaveCount(2);
});

test('선행 업무 삭제는 연결을 보호하며 전체 선택 삭제는 허용한다', async ({ page }) => {
  await open(page, 'tasks');
  const records = getExampleRecords('tasks', '2026-11-30');
  await preview(page, records);
  await expect(page.getByTestId('bulk-result')).toContainText('정상 3행');
  await page.getByTestId('bulk-save').click();
  await expect(rows(page)).toHaveCount(3);
  const predecessor = rows(page).filter({ hasText: records[0].title });
  await predecessor.getByRole('button', { name: /삭제$/ }).click();
  await page.getByTestId('confirm-action').click();
  await expect(page.getByRole('alert')).toContainText('선행');
  await expect(rows(page)).toHaveCount(3);
  await page.getByTestId('select-all').check();
  await page.getByTestId('delete-selected').click();
  await page.getByTestId('confirm-action').click();
  await expect(rows(page)).toHaveCount(0);
});
