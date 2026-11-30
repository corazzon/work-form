import test from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, COURSE_CAPACITIES, getExampleRecords, normalizeRecord, validateRecord, parseCSV, serializeCSV, mapImportRows, prepareBatch, calculateLeaveDays, calculateTotal, validateTaskGraph } from '../src/domain.js';

const sample = (kind) => getExampleRecords(kind, '2026-11-26')[0];

test('열 가지 업무의 예시 데이터는 모두 검증을 통과한다', () => {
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

test('열 가지 업무의 CSV 내보내기와 가져오기가 원래 필드 값을 보존한다', () => {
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

test('신규 일곱 업무는 필요한 메타데이터와 고정 필드 키를 제공한다', () => {
  assert.equal(Object.keys(MODULES).length, 10);
  for (const kind of ['leaves', 'purchases', 'participants', 'inquiries', 'orders', 'assets', 'tasks']) {
    const module = MODULES[kind];
    assert.ok(module.label && module.singular && module.description && module.icon);
    assert.equal(module.practice.length, 3);
    assert.ok(module.columns.length <= 6);
    assert.equal(new Set(module.fields.map(item => item.key)).size, module.fields.length);
    const records = getExampleRecords(kind, '2026-11-30');
    for (const record of records) for (const definition of module.fields.filter(item => item.type === 'date')) assert.equal(record[definition.key], '2026-11-30');
  }
  assert.equal(normalizeRecord('leaves', { ...sample('leaves'), halfDay: '' }).halfDay, '해당 없음');
});

test('신규 폼의 필수값·실제 날짜·문자열 길이를 검증한다', () => {
  const dateFields = { leaves: 'startDate', purchases: 'neededDate', participants: 'date', orders: 'deliveryDate', assets: 'endDate', tasks: 'dueDate' };
  for (const [kind, key] of Object.entries(dateFields)) assert.ok(validateRecord(kind, { ...sample(kind), [key]: '2026-02-30' }).errors[key], kind);
  for (const kind of ['leaves', 'purchases', 'participants', 'inquiries', 'orders', 'assets', 'tasks']) {
    const required = MODULES[kind].fields.find(item => item.required);
    assert.ok(validateRecord(kind, { ...sample(kind), [required.key]: '' }).errors[required.key], kind);
  }
  assert.ok(validateRecord('purchases', { ...sample('purchases'), reason: '가'.repeat(2001) }).errors.reason);
  assert.ok(validateRecord('orders', { ...sample('orders'), deliveryRequest: '가'.repeat(2001) }).errors.deliveryRequest);
});

test('휴가 사용 일수는 주말을 제외하고 반차·윤년·기간 한도를 계산한다', () => {
  assert.equal(calculateLeaveDays({ leaveType: '연차', startDate: '2026-11-27', endDate: '2026-11-30' }), 2);
  assert.equal(calculateLeaveDays({ leaveType: '연차', startDate: '2026-11-28', endDate: '2026-11-29' }), 0);
  assert.equal(calculateLeaveDays({ leaveType: '반차', halfDay: '오전', startDate: '2026-11-30', endDate: '2026-11-30' }), 0.5);
  assert.equal(calculateLeaveDays({ leaveType: '반차', halfDay: '오후', startDate: '2026-11-28', endDate: '2026-11-28' }), 0);
  assert.equal(calculateLeaveDays({ leaveType: '연차', startDate: '2024-02-28', endDate: '2024-03-01' }), 3);
  assert.equal(calculateLeaveDays({ leaveType: '연차', startDate: '2024-01-01', endDate: '2024-12-31' }), 262);
  assert.equal(calculateLeaveDays({ leaveType: '연차', startDate: '2024-01-01', endDate: '2025-01-01' }), 0);
  assert.equal(calculateLeaveDays({ leaveType: '연차', startDate: '잘못된 날짜', endDate: '2026-11-30' }), 0);
  assert.equal(calculateLeaveDays(null), 0);
});

test('반차·기타 휴가의 조건부 필수값과 날짜 순서를 검사한다', () => {
  const leave = { ...sample('leaves'), startDate: '2026-11-30', endDate: '2026-11-30' };
  assert.ok(validateRecord('leaves', { ...leave, leaveType: '반차' }).errors.halfDay);
  assert.ok(validateRecord('leaves', { ...leave, leaveType: '반차', halfDay: '오전', endDate: '2026-12-01' }).errors.endDate);
  assert.equal(validateRecord('leaves', { ...leave, leaveType: '반차', halfDay: '오전' }).valid, true);
  assert.ok(validateRecord('leaves', { ...leave, halfDay: '오후' }).errors.halfDay);
  assert.ok(validateRecord('leaves', { ...leave, leaveType: '기타', reason: '' }).errors.reason);
  assert.ok(validateRecord('leaves', { ...leave, endDate: '2026-11-29' }).errors.endDate);
  assert.ok(validateRecord('leaves', { ...leave, endDate: '2027-12-01' }).errors.endDate);
});

test('같은 신청자의 겹치는 휴가는 막고 서로 다른 반차는 허용한다', () => {
  const leave = { ...sample('leaves'), id: '휴가-1', startDate: '2026-11-30', endDate: '2026-12-01' };
  assert.ok(validateRecord('leaves', { ...leave, startDate: '2026-12-01', endDate: '2026-12-02' }, [leave]).errors.startDate);
  assert.equal(validateRecord('leaves', { ...leave, startDate: '2026-12-02', endDate: '2026-12-02' }, [leave]).valid, true);
  assert.equal(validateRecord('leaves', { ...leave, employee: '다른 신청자' }, [leave]).valid, true);
  assert.equal(validateRecord('leaves', leave, [leave], leave.id).valid, true);
  const morning = { ...leave, leaveType: '반차', halfDay: '오전', endDate: '2026-11-30' };
  assert.equal(validateRecord('leaves', { ...morning, halfDay: '오후' }, [morning]).valid, true);
  assert.ok(validateRecord('leaves', morning, [morning]).errors.startDate);
  assert.ok(validateRecord('leaves', { ...leave, endDate: '2026-11-30' }, [morning]).errors.startDate);
  const batch = prepareBatch('leaves', [morning, { ...morning, halfDay: '오후' }, morning]);
  assert.equal(batch.validRecords.length, 2);
  assert.equal(batch.errors[0].row, 3);
});

test('구매·주문 수량과 단가는 정수이며 총액은 1조원을 넘지 못한다', () => {
  for (const kind of ['purchases', 'orders']) {
    const record = sample(kind);
    for (const quantity of [0, -1, 1.5, Infinity, '숫자 아님']) assert.ok(validateRecord(kind, { ...record, quantity }).errors.quantity);
    for (const unitPrice of [-1, 1.5, Infinity, NaN]) assert.ok(validateRecord(kind, { ...record, unitPrice }).errors.unitPrice);
    assert.equal(validateRecord(kind, { ...record, quantity: 1, unitPrice: 0 }).valid, true);
    assert.equal(validateRecord(kind, { ...record, quantity: 1, unitPrice: 1000000000000 }).valid, true);
    assert.ok(validateRecord(kind, { ...record, quantity: 2, unitPrice: 1000000000000 }).errors.unitPrice);
  }
  assert.equal(calculateTotal({ quantity: '3', unitPrice: '250000' }), 750000);
  assert.equal(calculateTotal({ quantity: 3, unitPrice: 0 }), 0);
  assert.equal(calculateTotal({ quantity: 0.5, unitPrice: 1000 }), 0);
  assert.equal(calculateTotal({ quantity: Infinity, unitPrice: 1000 }), 0);
  assert.equal(calculateTotal(null), 0);
});

test('구매 총액 100만원부터 사유가 필수이며 요청명은 중복 가능하다', () => {
  const purchase = { ...sample('purchases'), quantity: 1, unitPrice: 999999, reason: '' };
  assert.equal(validateRecord('purchases', purchase).valid, true);
  assert.ok(validateRecord('purchases', { ...purchase, unitPrice: 1000000 }).errors.reason);
  assert.equal(validateRecord('purchases', { ...purchase, unitPrice: 1000000, reason: '업무용 장비 구입' }).valid, true);
  assert.equal(prepareBatch('purchases', [purchase, purchase]).validRecords.length, 2);
});

test('교육 이메일은 형식과 같은 과정·날짜·시간의 대소문자 중복을 검사한다', () => {
  const attendee = { ...sample('participants'), id: '참가-1' };
  for (const email of ['메일주소', 'a@b', 'a b@example.com', 'a@@example.com']) assert.ok(validateRecord('participants', { ...attendee, email }).errors.email);
  assert.ok(validateRecord('participants', { ...attendee, email: ' MINJI@EXAMPLE.COM ' }, [attendee]).errors.email);
  assert.equal(validateRecord('participants', { ...attendee, session: '오후' }, [attendee]).valid, true);
  assert.equal(validateRecord('participants', { ...attendee, date: '2026-11-27' }, [attendee]).valid, true);
  assert.equal(validateRecord('participants', { ...attendee, course: '데이터 처리 실습' }, [attendee]).valid, true);
  assert.equal(validateRecord('participants', attendee, [attendee], attendee.id).valid, true);
});

test('교육 과정별 정원을 기존 목록과 일괄 입력 전체에 적용한다', () => {
  assert.deepEqual(Object.values(COURSE_CAPACITIES), [20, 15, 10]);
  for (const [course, capacity] of Object.entries(COURSE_CAPACITIES)) {
    const records = Array.from({ length: capacity }, (_, index) => ({ ...sample('participants'), course, email: `attendee${index}@example.com`, id: `참가-${index}` }));
    const additional = { ...sample('participants'), course, email: 'additional@example.com' };
    assert.ok(validateRecord('participants', additional, records).errors.course);
    assert.equal(validateRecord('participants', records[0], records, records[0].id).valid, true);
    const batch = prepareBatch('participants', [...records, additional]);
    assert.equal(batch.validRecords.length, capacity);
    assert.equal(batch.errors[0].row, capacity + 1);
  }
});

test('고객 문의는 이메일·전화 연락처와 수리·교환의 주문 번호를 검증한다', () => {
  const inquiry = sample('inquiries');
  for (const contact of ['minji@example.com', '010-1234-5678', '02-123-4567', '+82 10 1234 5678']) assert.equal(validateRecord('inquiries', { ...inquiry, contact }).valid, true);
  for (const contact of ['잘못된 연락처', '123', '010-ABCD-1234']) assert.ok(validateRecord('inquiries', { ...inquiry, contact }).errors.contact);
  for (const inquiryType of ['수리 요청', '교환·환불']) assert.ok(validateRecord('inquiries', { ...inquiry, inquiryType }).errors.orderNumber);
  assert.equal(validateRecord('inquiries', { ...inquiry, inquiryType: '수리 요청', orderNumber: 'ORD-001' }).valid, true);
  assert.ok(validateRecord('inquiries', { ...inquiry, description: '' }).errors.description);
  assert.equal(prepareBatch('inquiries', [inquiry, inquiry]).validRecords.length, 2);
});

test('배송 주문 번호·우편번호·전화번호를 검증하고 앞자리 0을 보존한다', () => {
  const order = { ...sample('orders'), id: '주문-1' };
  assert.ok(validateRecord('orders', { ...order, orderNumber: ' ord-2026-001 ' }, [order]).errors.orderNumber);
  assert.equal(validateRecord('orders', order, [order], order.id).valid, true);
  for (const postalCode of ['1234', '123456', '12A45']) assert.ok(validateRecord('orders', { ...order, postalCode }).errors.postalCode);
  for (const phone of ['123', '전화번호', '010-ABCD-5678']) assert.ok(validateRecord('orders', { ...order, phone }).errors.phone);
  const withInternationalPhone = { ...order, phone: '+82 10 1234 5678', postalCode: '01234' };
  const restored = mapImportRows('orders', parseCSV(serializeCSV('orders', [withInternationalPhone])).rows)[0];
  assert.equal(restored.phone, withInternationalPhone.phone);
  assert.equal(restored.postalCode, '01234');
  assert.equal(validateRecord('orders', restored).valid, true);
  const batch = prepareBatch('orders', [order, { ...order, orderNumber: order.orderNumber.toLowerCase() }]);
  assert.equal(batch.validRecords.length, 1);
  assert.equal(batch.errors[0].row, 2);
});

test('자산은 대여 중인 기간만 겹침을 막고 반납 완료와 다른 자산은 허용한다', () => {
  const asset = { ...sample('assets'), id: '대여-1', startDate: '2026-11-30', endDate: '2026-12-01' };
  assert.ok(validateRecord('assets', { ...asset, assetNumber: ' laptop-001 ', startDate: '2026-12-01', endDate: '2026-12-02' }, [asset]).errors.assetNumber);
  assert.equal(validateRecord('assets', { ...asset, startDate: '2026-12-02', endDate: '2026-12-02' }, [asset]).valid, true);
  assert.equal(validateRecord('assets', { ...asset, assetNumber: 'LAPTOP-002' }, [asset]).valid, true);
  assert.equal(validateRecord('assets', { ...asset, status: '반납 완료' }, [asset]).valid, true);
  assert.equal(validateRecord('assets', asset, [{ ...asset, status: '반납 완료' }]).valid, true);
  assert.equal(validateRecord('assets', asset, [asset], asset.id).valid, true);
  assert.ok(validateRecord('assets', { ...asset, endDate: '2026-11-29' }).errors.endDate);
  assert.equal(prepareBatch('assets', [asset, asset]).errors[0].row, 2);
});

test('프로젝트별 작업 코드 중복·선행 작업 존재·자기 참조를 검사한다', () => {
  const task = { ...sample('tasks'), id: '업무-1' };
  assert.ok(validateRecord('tasks', { ...task, taskCode: ' task-001 ' }, [task]).errors.taskCode);
  assert.equal(validateRecord('tasks', { ...task, project: '다른 프로젝트' }, [task]).valid, true);
  assert.equal(validateRecord('tasks', task, [task], task.id).valid, true);
  assert.ok(validateRecord('tasks', { ...task, taskCode: 'TASK-002', predecessor: '없는 코드' }, [task]).errors.predecessor);
  assert.ok(validateRecord('tasks', { ...task, taskCode: 'TASK-002', project: '다른 프로젝트', predecessor: 'TASK-001' }, [task]).errors.predecessor);
  assert.ok(validateRecord('tasks', { ...task, predecessor: 'task-001' }).errors.predecessor);
  assert.equal(validateRecord('tasks', { ...task, taskCode: 'TASK-002', predecessor: 'task-001' }, [task]).valid, true);
});

test('선행 업무를 참조하는 기존 업무가 있으면 코드·프로젝트 변경을 막는다', () => {
  const first = { ...sample('tasks'), id: '업무-1' };
  const second = { ...getExampleRecords('tasks', '2026-11-26')[1], id: '업무-2' };
  assert.ok(validateRecord('tasks', { ...first, taskCode: 'TASK-NEW' }, [first, second], first.id).errors.taskCode);
  assert.ok(validateRecord('tasks', { ...first, project: '새 프로젝트' }, [first, second], first.id).errors.project);
  assert.equal(validateRecord('tasks', { ...first, title: '변경된 업무명' }, [first, second], first.id).valid, true);
  assert.ok(prepareBatch('tasks', [{ ...first, taskCode: 'TASK-NEW' }], [second]).errors.length);
  assert.equal(validateTaskGraph([second]).valid, false);
  assert.equal(validateTaskGraph([first, second]).valid, true);
});

test('일괄 업무 입력은 행 순서와 무관하게 선행 연결을 검증한다', () => {
  const tasks = getExampleRecords('tasks', '2026-11-26');
  const batch = prepareBatch('tasks', [...tasks].reverse());
  assert.equal(batch.errors.length, 0);
  assert.deepEqual(batch.validRecords, [...tasks].reverse());
  const missing = prepareBatch('tasks', [tasks[1]]);
  assert.ok(missing.errors[0].errors.predecessor);
  const duplicate = prepareBatch('tasks', [tasks[0], { ...tasks[0], id: '동일 코드의 다른 식별자' }]);
  assert.equal(duplicate.validRecords.length, 0);
  assert.equal(duplicate.errors.length, 2);
});

test('일괄 업무의 직접·간접 순환을 막고 정상 연결은 허용한다', () => {
  const tasks = getExampleRecords('tasks', '2026-11-26');
  const twoCycle = [{ ...tasks[0], predecessor: 'TASK-002' }, tasks[1]];
  assert.equal(validateTaskGraph(twoCycle).errors.length, 2);
  assert.equal(prepareBatch('tasks', twoCycle).errors.length, 2);
  const threeCycle = [{ ...tasks[0], predecessor: 'TASK-003' }, tasks[1], tasks[2]];
  assert.equal(validateTaskGraph(threeCycle).errors.length, 3);
  assert.equal(prepareBatch('tasks', threeCycle).validRecords.length, 0);
  assert.equal(validateTaskGraph(tasks).valid, true);
  assert.ok(validateRecord('tasks', { ...tasks[0], predecessor: 'TASK-003' }, tasks.slice(1)).errors.predecessor);
});

test('일괄 업무 1000행의 역순 연결을 빠짐없이 검증한다', () => {
  const tasks = Array.from({ length: 1000 }, (_, index) => ({ ...sample('tasks'), taskCode: `T-${index}`, predecessor: index ? `T-${index - 1}` : '' })).reverse();
  const batch = prepareBatch('tasks', tasks);
  assert.equal(batch.total, 1000);
  assert.equal(batch.validRecords.length, 1000);
  assert.equal(batch.errors.length, 0);
});

test('CSV 수식 보호 접두어를 가져올 때 복원하고 일반 작은따옴표는 보존한다', () => {
  const product = { ...sample('products'), name: '=자동 계산 아님', description: "'일반 인용문" };
  const restored = mapImportRows('products', parseCSV(serializeCSV('products', [product])).rows)[0];
  assert.equal(restored.name, product.name);
  assert.equal(restored.description, product.description);
});
