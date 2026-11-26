import test from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, getExampleRecords, normalizeRecord, validateRecord, parseCSV, serializeCSV, mapImportRows, prepareBatch } from '../src/domain.js';

const sample = (kind) => getExampleRecords(kind, '2026-11-26')[0];

test('세 업무의 예시 데이터는 모두 검증을 통과한다', () => {
  for (const kind of Object.keys(MODULES)) {
    const result = prepareBatch(kind, getExampleRecords(kind, '2026-11-26'));
    assert.equal(result.total, 3);
    assert.deepEqual(result.errors, []);
    assert.equal(result.validRecords.length, 3);
  }
});

test('문자열을 정리하고 숫자를 변환하되 빈 숫자와 첨부는 보존한다', () => {
  const record = normalizeRecord('products', { ...sample('products'), name: '  제품명  ', price: ' 12000 ', stock: '', imageData: '첨부 데이터', id: '유지할 식별자' });
  assert.equal(record.name, '제품명');
  assert.equal(record.price, 12000);
  assert.equal(record.stock, '');
  assert.equal(record.imageData, '첨부 데이터');
  assert.equal(record.id, '유지할 식별자');
});

test('필수값과 잘못된 숫자·선택지·입력 형식을 거절한다', () => {
  const invalid = validateRecord('products', { ...sample('products'), sku: ' ', price: '무한대', stock: 1.5, category: '존재하지 않는 분류', description: {} });
  assert.equal(invalid.valid, false);
  for (const key of ['sku', 'price', 'stock', 'category', 'description']) assert.ok(invalid.errors[key]);
  for (const price of [Infinity, NaN, -1, 1000000000001]) assert.ok(validateRecord('products', { ...sample('products'), price }).errors.price);
  assert.equal(validateRecord('products', { ...sample('products'), price: 0, stock: 0 }).valid, true);
  assert.ok(validateRecord('expenses', { ...sample('expenses'), amount: 0 }).errors.amount);
  assert.ok(validateRecord('meetings', { ...sample('meetings'), attendees: 0 }).errors.attendees);
});

test('존재하지 않는 날짜와 잘못된 시간을 거절하고 윤년을 구분한다', () => {
  for (const date of ['2026-02-29', '2026-04-31', '2026-13-01', '2026-00-01', '2026-11-00', '26-11-26', '0000-01-01']) {
    assert.ok(validateRecord('meetings', { ...sample('meetings'), date }).errors.date, date);
  }
  assert.equal(validateRecord('meetings', { ...sample('meetings'), date: '2028-02-29' }).valid, true);
  for (const startTime of ['24:00', '9:00', '09:60', '임의 문자열']) assert.ok(validateRecord('meetings', { ...sample('meetings'), startTime }).errors.startTime);
  assert.ok(validateRecord('meetings', { ...sample('meetings'), endTime: '08:00' }).errors.endTime);
  assert.ok(validateRecord('meetings', { ...sample('meetings'), endTime: '09:00' }).errors.endTime);
});

test('회의 시간 겹침을 검증하고 맞닿은 시간·다른 방·수정 중인 자신은 허용한다', () => {
  const booked = { ...sample('meetings'), id: 'meeting-1' };
  assert.ok(validateRecord('meetings', { ...booked, startTime: '09:30', endTime: '10:30' }, [booked]).errors.startTime);
  assert.ok(validateRecord('meetings', { ...booked, startTime: '08:00', endTime: '11:00' }, [booked]).errors.startTime);
  assert.equal(validateRecord('meetings', { ...booked, startTime: '10:00', endTime: '11:00' }, [booked]).valid, true);
  assert.equal(validateRecord('meetings', { ...booked, room: '소회의실 B' }, [booked]).valid, true);
  assert.equal(validateRecord('meetings', { ...booked, date: '2026-11-27' }, [booked]).valid, true);
  assert.equal(validateRecord('meetings', booked, [booked], 'meeting-1').valid, true);
});

test('상품 코드의 대소문자·앞뒤 공백 중복을 검사하고 수정 중인 자신은 허용한다', () => {
  const product = { ...sample('products'), id: 'product-1' };
  assert.ok(validateRecord('products', { ...product, sku: '  key-001  ' }, [product]).errors.sku);
  assert.equal(validateRecord('products', product, [product], 'product-1').valid, true);
});

test('기타 경비의 상세 사유는 필수이며 긴 문자열을 거절한다', () => {
  assert.ok(validateRecord('expenses', { ...sample('expenses'), category: '기타', memo: '' }).errors.memo);
  assert.equal(validateRecord('expenses', { ...sample('expenses'), category: '기타', memo: '교육 참가비' }).valid, true);
  assert.ok(validateRecord('products', { ...sample('products'), name: '가'.repeat(121) }).errors.name);
  assert.ok(validateRecord('expenses', { ...sample('expenses'), memo: '가'.repeat(2001) }).errors.memo);
});

test('첨부파일은 허용된 이미지·증빙 형식만 인정한다', () => {
  assert.equal(validateRecord('products', { ...sample('products'), imageData: 'data:image/png;base64,YWJjZA==' }).valid, true);
  assert.ok(validateRecord('products', { ...sample('products'), imageData: 'data:image/svg+xml;base64,YWJjZA==' }).errors.imageData);
  assert.ok(validateRecord('products', { ...sample('products'), imageData: 'javascript:alert(1)' }).errors.imageData);
  assert.ok(validateRecord('products', { ...sample('products'), imageData: 'data:image/png;base64,a' }).errors.imageData);
  assert.equal(validateRecord('expenses', { ...sample('expenses'), receiptData: 'data:application/pdf;base64,YWJjZA==' }).valid, true);
  assert.ok(validateRecord('products', { ...sample('products'), imageData: 'data:application/pdf;base64,YWJjZA==' }).errors.imageData);
  assert.ok(validateRecord('expenses', { ...sample('expenses'), receiptName: '가'.repeat(256) }).errors.receiptName);
});

test('제품 이미지는 2MB, 경비 증빙은 3MB까지 허용한다', () => {
  const twoMB = Buffer.alloc(2 * 1024 * 1024).toString('base64');
  const threeMB = Buffer.alloc(3 * 1024 * 1024).toString('base64');
  const overTwoMB = Buffer.alloc(2 * 1024 * 1024 + 1).toString('base64');
  const overThreeMB = Buffer.alloc(3 * 1024 * 1024 + 1).toString('base64');
  assert.equal(validateRecord('products', { ...sample('products'), imageData: `data:image/png;base64,${twoMB}` }).valid, true);
  assert.ok(validateRecord('products', { ...sample('products'), imageData: `data:image/png;base64,${overTwoMB}` }).errors.imageData);
  assert.equal(validateRecord('expenses', { ...sample('expenses'), receiptData: `data:application/pdf;base64,${threeMB}` }).valid, true);
  assert.ok(validateRecord('expenses', { ...sample('expenses'), receiptData: `data:application/pdf;base64,${overThreeMB}` }).errors.receiptData);
});

test('CSV의 BOM·쉼표·따옴표·여러 줄·CRLF를 읽는다', () => {
  const csv = '\uFEFF제품명,제품 설명\r\n"무선, 키보드","첫 줄\r\n둘째 줄의 ""인용"""\r\n';
  const parsed = parseCSV(csv);
  assert.deepEqual(parsed.headers, ['제품명', '제품 설명']);
  assert.deepEqual(parsed.rows, [{ 제품명: '무선, 키보드', '제품 설명': '첫 줄\r\n둘째 줄의 "인용"' }]);
});

test('스프레드시트의 탭 구분 붙여넣기를 읽는다', () => {
  const parsed = parseCSV('상품 코드\t제품명\t판매 가격\nA-001\t"쉼표, 제품"\t1000\n');
  assert.deepEqual(parsed.rows, [{ '상품 코드': 'A-001', 제품명: '쉼표, 제품', '판매 가격': '1000' }]);
  assert.deepEqual(mapImportRows('products', parsed.rows)[0].price, 1000);
});

test('열 수·중복 헤더·빈 헤더·잘못된 따옴표·빈 입력을 거절한다', () => {
  for (const text of ['a,b\n1', 'a,a\n1,2', 'a,\n1,2', 'a\n"미종결', 'a\n"값"뒤문자', 'a\n중간"따옴표', '']) {
    assert.throws(() => parseCSV(text), Error, text);
  }
});

test('세 업무의 CSV 내보내기와 가져오기가 원래 필드 값을 보존한다', () => {
  for (const kind of Object.keys(MODULES)) {
    const records = getExampleRecords(kind, '2026-11-26');
    const csv = serializeCSV(kind, records);
    assert.ok(csv.startsWith('\uFEFF'));
    const restored = mapImportRows(kind, parseCSV(csv).rows);
    assert.deepEqual(restored, records);
  }
});

test('CSV 내보내기는 스프레드시트 수식 실행을 방지한다', () => {
  for (const name of ['=SUM(1,2)', '+CMD', '-CMD', '@SUM(1)', '  =SUM(1)', '\t=SUM(1)']) {
    const exported = parseCSV(serializeCSV('products', [{ ...sample('products'), name }])).rows;
    assert.equal(exported[0].제품명, `'${name}`);
  }
});

test('한국어와 필드 키 헤더를 매핑하고 모르는 헤더는 무시한다', () => {
  const mapped = mapImportRows('products', [{ sku: ' AA-001 ', 제품명: '키보드', 알수없음: '무시', price: '2000' }]);
  assert.equal(mapped[0].sku, 'AA-001');
  assert.equal(mapped[0].price, 2000);
  assert.equal(Object.hasOwn(mapped[0], '알수없음'), false);
  assert.throws(() => mapImportRows('products', [{ 알수없음: '값' }]), /항목 이름/);
  assert.throws(() => mapImportRows('products', [{ sku: 'A', '상품 코드': 'B' }]), /두 번/);
});

test('일괄 입력은 기존 목록과 같은 묶음 안의 상품 중복을 찾는다', () => {
  const product = sample('products');
  const batch = prepareBatch('products', [product, { ...product, sku: product.sku.toLowerCase() }]);
  assert.equal(batch.total, 2);
  assert.equal(batch.validRecords.length, 1);
  assert.equal(batch.errors[0].row, 2);
  assert.ok(batch.errors[0].errors.sku);
  assert.equal(prepareBatch('products', [product], [product]).errors.length, 1);
});

test('일괄 입력은 같은 묶음의 회의 겹침과 잘못된 행을 찾는다', () => {
  const meeting = sample('meetings');
  const batch = prepareBatch('meetings', [meeting, { ...meeting, title: '겹치는 회의' }, null]);
  assert.equal(batch.validRecords.length, 1);
  assert.equal(batch.errors.length, 2);
  assert.equal(batch.errors[0].row, 2);
  assert.equal(batch.errors[1].row, 3);
  assert.ok(batch.errors[1].errors._record);
});

test('가져온 행의 기존 식별자는 상품 중복과 예약 겹침 검증을 우회하지 못한다', () => {
  for (const kind of ['products', 'meetings']) {
    const record = { ...sample(kind), id: '기존-식별자' };
    const existingCollision = prepareBatch(kind, [record], [record]);
    assert.equal(existingCollision.validRecords.length, 0);
    assert.equal(existingCollision.errors.length, 1);
    const internalCollision = prepareBatch(kind, [record, { ...record }]);
    assert.equal(internalCollision.validRecords.length, 1);
    assert.equal(internalCollision.errors.length, 1);
  }
});

test('지원하지 않는 업무 유형과 잘못된 일괄 입력 형식을 거절한다', () => {
  assert.throws(() => getExampleRecords('잘못된 유형'), /업무 유형/);
  assert.throws(() => getExampleRecords('__proto__'), /업무 유형/);
  assert.throws(() => prepareBatch('products', {}), /배열/);
  assert.throws(() => mapImportRows('products', [null]), /객체/);
});
