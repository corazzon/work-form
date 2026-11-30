const field = (key, label, type = 'text', settings = {}) => ({ key, label, type, required: false, ...settings });

export const MODULES = {
  meetings: {
    label: '회의실 예약',
    singular: '예약',
    description: '회의 일정과 참석 인원을 입력하고 회의실을 예약하세요.',
    icon: 'calendar',
    practice: ['날짜·시간·회의실을 선택해 예약하세요.', '같은 시간에 다시 예약해 충돌을 확인하세요.', '예약 여러 건을 선택해 한 번에 삭제하세요.'],
    fields: [
      field('title', '회의 제목', 'text', { required: true, placeholder: '예: 다음 주 프로젝트 킥오프', full: true }),
      field('organizer', '예약자', 'text', { required: true, placeholder: '예: 김민지' }),
      field('room', '회의실', 'select', { required: true, options: ['소회의실 A', '소회의실 B', '대회의실'] }),
      field('date', '예약 날짜', 'date', { required: true }),
      field('attendees', '참석 인원', 'number', { required: true, min: 1, max: 1000, step: 1, placeholder: '예: 6' }),
      field('startTime', '시작 시간', 'time', { required: true }),
      field('endTime', '종료 시간', 'time', { required: true }),
      field('equipment', '필요 장비', 'text', { placeholder: '예: 모니터, 화이트보드', full: true }),
      field('notes', '추가 요청', 'textarea', { placeholder: '회의에 필요한 내용을 입력하세요.', full: true }),
    ],
    columns: ['title', 'room', 'date', 'startTime', 'endTime', 'organizer', 'attendees'],
  },
  products: {
    label: '제품 등록',
    singular: '제품',
    description: '상품 정보와 판매 상태를 입력하고 제품 목록을 관리하세요.',
    icon: 'box',
    practice: ['예시 제품으로 입력과 등록을 연습하세요.', '같은 상품 코드를 넣어 중복을 확인하세요.', 'CSV로 여러 제품을 한 번에 등록하세요.'],
    fields: [
      field('name', '제품명', 'text', { required: true, placeholder: '예: 무선 블루투스 키보드', full: true }),
      field('sku', '상품 코드', 'text', { required: true, placeholder: '예: KEY-001' }),
      field('category', '카테고리', 'select', { required: true, options: ['전자기기', '생활용품', '사무용품', '식품', '기타'] }),
      field('price', '판매 가격', 'number', { required: true, min: 0, max: 1000000000000, step: 1, placeholder: '원 단위로 입력' }),
      field('stock', '재고 수량', 'number', { required: true, min: 0, max: 1000000000, step: 1, placeholder: '예: 30' }),
      field('status', '판매 상태', 'select', { required: true, options: ['판매 중', '품절', '판매 중지'], full: true }),
      field('description', '제품 설명', 'textarea', { placeholder: '제품의 특징과 상세 정보를 입력하세요.', full: true }),
    ],
    columns: ['sku', 'name', 'category', 'price', 'stock', 'status'],
  },
  expenses: {
    label: '경비 정산',
    singular: '경비',
    description: '사용 내역과 증빙 자료를 입력하고 경비를 정리하세요.',
    icon: 'receipt',
    practice: ['경비 정보와 영수증 파일을 입력하세요.', '기타 항목을 선택해 필수 사유를 확인하세요.', 'JSON으로 내보내고 다시 가져오세요.'],
    conditionalRequired: { memo: { field: 'category', value: '기타' } },
    fields: [
      field('title', '사용 내역', 'text', { required: true, placeholder: '예: 고객사 방문 교통비', full: true }),
      field('claimant', '신청자', 'text', { required: true, placeholder: '예: 이준호' }),
      field('date', '사용 날짜', 'date', { required: true }),
      field('category', '경비 구분', 'select', { required: true, options: ['교통비', '식비', '숙박비', '비품비', '기타'] }),
      field('payment', '결제 수단', 'select', { required: true, options: ['법인카드', '개인카드', '현금'] }),
      field('amount', '사용 금액', 'number', { required: true, min: 1, max: 1000000000000, step: 1, placeholder: '원 단위로 입력' }),
      field('receiptNumber', '증빙 번호', 'text', { placeholder: '예: RCP-2026-001' }),
      field('memo', '상세 사유', 'textarea', { placeholder: '기타 경비는 상세 사유를 입력하세요.', full: true }),
    ],
    columns: ['title', 'claimant', 'date', 'category', 'amount', 'payment'],
  },
  leaves: {
    label: '휴가·근태 신청',
    singular: '휴가',
    description: '휴가 기간과 종류를 입력하고 근무일 기준 사용 일수를 확인하세요.',
    icon: 'clock',
    practice: ['연차와 반차를 선택해 사용 일수를 비교하세요.', '같은 신청자의 겹치는 휴가를 확인하세요.', '기타 휴가를 선택해 필수 사유를 입력하세요.'],
    conditionalRequired: { reason: { field: 'leaveType', value: '기타' }, halfDay: { field: 'leaveType', value: '반차' } },
    fields: [
      field('title', '신청명', 'text', { required: true, placeholder: '예: 개인 일정 연차 신청', full: true }),
      field('employee', '신청자', 'text', { required: true, placeholder: '예: 김민지' }),
      field('leaveType', '휴가 종류', 'select', { required: true, options: ['연차', '반차', '병가', '기타'] }),
      field('startDate', '시작 날짜', 'date', { required: true }),
      field('endDate', '종료 날짜', 'date', { required: true }),
      field('halfDay', '반차 구분', 'select', { required: true, options: ['해당 없음', '오전', '오후'], default: '해당 없음', full: true }),
      field('reason', '신청 사유', 'textarea', { placeholder: '기타 휴가는 신청 사유를 입력하세요.', full: true }),
    ],
    columns: ['title', 'employee', 'leaveType', 'startDate', 'endDate', 'days'],
  },
  purchases: {
    label: '비품 구매 요청',
    singular: '구매 요청',
    description: '필요한 비품과 수량을 입력하고 구매 합계를 확인하세요.',
    icon: 'cart',
    practice: ['수량과 단가를 입력해 구매 합계를 확인하세요.', '100만원 이상 요청에 구매 사유를 입력하세요.', '여러 부서의 요청을 CSV로 일괄 등록하세요.'],
    conditionalRequired: { reason: { field: 'total', value: 1000000, operator: 'gte' } },
    fields: [
      field('title', '요청명', 'text', { required: true, placeholder: '예: 신규 입사자 업무 비품 구매', full: true }),
      field('requester', '요청자', 'text', { required: true, placeholder: '예: 김민지' }),
      field('department', '부서', 'select', { required: true, options: ['기획팀', '개발팀', '운영팀', '인사팀', '기타'] }),
      field('item', '구매 품목', 'text', { required: true, placeholder: '예: 사무용 모니터', full: true }),
      field('quantity', '구매 수량', 'number', { required: true, min: 1, max: 1000000, step: 1, placeholder: '예: 3' }),
      field('unitPrice', '품목 단가', 'number', { required: true, min: 0, max: 1000000000000, step: 1, placeholder: '원 단위로 입력' }),
      field('neededDate', '필요 날짜', 'date', { required: true, full: true }),
      field('reason', '구매 사유', 'textarea', { placeholder: '총액 100만원 이상은 구매 사유를 입력하세요.', full: true }),
    ],
    columns: ['title', 'requester', 'item', 'quantity', 'total', 'neededDate'],
  },
  participants: {
    label: '교육·행사 참가자 등록',
    singular: '참가자',
    description: '참가자와 교육 일정을 등록하고 과정별 정원을 확인하세요.',
    icon: 'users',
    practice: ['참가자 이메일과 교육 일정을 입력하세요.', '같은 과정·일정의 이메일 중복을 확인하세요.', '정원을 넘는 참가자 묶음을 검증하세요.'],
    fields: [
      field('name', '참가자 이름', 'text', { required: true, placeholder: '예: 김민지' }),
      field('email', '이메일', 'email', { required: true, placeholder: '예: minji@example.com' }),
      field('department', '소속 부서', 'text', { required: true, placeholder: '예: 기획팀' }),
      field('course', '교육 과정', 'select', { required: true, options: ['브라우저 자동화 입문', '데이터 처리 실습', '업무 자동화 워크숍'] }),
      field('date', '참가 날짜', 'date', { required: true }),
      field('session', '참가 시간', 'select', { required: true, options: ['오전', '오후', '종일'] }),
      field('program', '선택 프로그램', 'select', { required: true, options: ['기본 과정', '심화 실습', '질의응답'], full: true }),
      field('notes', '추가 요청', 'textarea', { placeholder: '교육 참가에 필요한 요청을 입력하세요.', full: true }),
    ],
    columns: ['name', 'email', 'course', 'date', 'session', 'program'],
  },
  inquiries: {
    label: '고객 문의·수리 접수',
    singular: '문의',
    description: '고객 문의와 수리 요청을 접수하고 처리 상태를 관리하세요.',
    icon: 'message',
    practice: ['문의 유형과 고객 연락처를 입력하세요.', '수리·교환 요청에 주문 번호를 입력하세요.', '접수한 문의를 처리 중·완료로 변경하세요.'],
    conditionalRequired: { orderNumber: { field: 'inquiryType', value: ['수리 요청', '교환·환불'] } },
    fields: [
      field('title', '문의 제목', 'text', { required: true, placeholder: '예: 키보드 연결 방법 문의', full: true }),
      field('customer', '고객명', 'text', { required: true, placeholder: '예: 김민지' }),
      field('contact', '고객 연락처', 'text', { required: true, placeholder: '이메일 또는 전화번호' }),
      field('product', '문의 제품', 'text', { required: true, placeholder: '예: 무선 키보드' }),
      field('inquiryType', '문의 유형', 'select', { required: true, options: ['사용 문의', '수리 요청', '교환·환불', '기타'] }),
      field('orderNumber', '주문 번호', 'text', { placeholder: '수리·교환 요청 시 필수' }),
      field('priority', '처리 우선순위', 'select', { required: true, options: ['보통', '긴급'] }),
      field('status', '처리 상태', 'select', { required: true, options: ['접수', '처리 중', '완료'], full: true }),
      field('description', '문의 내용', 'textarea', { required: true, placeholder: '증상이나 문의 내용을 자세히 입력하세요.', full: true }),
    ],
    columns: ['title', 'customer', 'inquiryType', 'priority', 'status', 'contact'],
  },
  orders: {
    label: '배송 주문 등록',
    singular: '주문',
    description: '주문 상품과 배송지를 입력하고 주문 금액을 확인하세요.',
    icon: 'truck',
    practice: ['주문 번호와 배송지 주소를 입력하세요.', '같은 주문 번호로 등록해 중복을 확인하세요.', '여러 주문의 수량·금액을 일괄 입력하세요.'],
    fields: [
      field('orderNumber', '주문 번호', 'text', { required: true, placeholder: '예: ORD-2026-001', full: true }),
      field('recipient', '수령인', 'text', { required: true, placeholder: '예: 김민지' }),
      field('phone', '수령인 전화번호', 'text', { required: true, placeholder: '예: 010-1234-5678' }),
      field('postalCode', '우편번호', 'text', { required: true, placeholder: '예: 04524' }),
      field('deliveryDate', '배송 희망일', 'date', { required: true }),
      field('address', '기본 주소', 'text', { required: true, placeholder: '예: 서울특별시 중구 세종대로 110', full: true }),
      field('addressDetail', '상세 주소', 'text', { placeholder: '예: 3층 운영팀', full: true }),
      field('item', '주문 품목', 'text', { required: true, placeholder: '예: 무선 키보드', full: true }),
      field('quantity', '주문 수량', 'number', { required: true, min: 1, max: 1000000, step: 1, placeholder: '예: 2' }),
      field('unitPrice', '품목 단가', 'number', { required: true, min: 0, max: 1000000000000, step: 1, placeholder: '원 단위로 입력' }),
      field('deliveryRequest', '배송 요청', 'textarea', { placeholder: '예: 부재 시 안내 데스크에 맡겨 주세요.', full: true }),
    ],
    columns: ['orderNumber', 'recipient', 'item', 'quantity', 'total', 'deliveryDate'],
  },
  assets: {
    label: '사내 자산 대여·반납',
    singular: '자산 대여',
    description: '자산 대여 기간을 등록하고 반납 상태를 관리하세요.',
    icon: 'monitor',
    practice: ['자산 번호와 대여 기간을 입력하세요.', '같은 자산의 겹치는 대여 기간을 확인하세요.', '반납 완료로 변경하고 다시 대여하세요.'],
    fields: [
      field('assetNumber', '자산 번호', 'text', { required: true, placeholder: '예: LAPTOP-001', full: true }),
      field('user', '사용자', 'text', { required: true, placeholder: '예: 김민지' }),
      field('condition', '자산 상태', 'select', { required: true, options: ['양호', '점검 필요', '파손'] }),
      field('startDate', '대여 날짜', 'date', { required: true }),
      field('endDate', '반납 예정일', 'date', { required: true }),
      field('status', '대여 상태', 'select', { required: true, options: ['대여 중', '반납 완료'], full: true }),
      field('notes', '추가 메모', 'textarea', { placeholder: '대여 목적이나 자산 상태를 기록하세요.', full: true }),
    ],
    columns: ['assetNumber', 'user', 'startDate', 'endDate', 'status', 'condition'],
  },
  tasks: {
    label: '프로젝트 업무 등록',
    singular: '업무',
    description: '프로젝트 업무를 등록하고 선행 업무와 진행 상태를 관리하세요.',
    icon: 'tasks',
    practice: ['프로젝트와 담당자를 입력해 업무를 등록하세요.', '같은 프로젝트의 선행 업무를 연결하세요.', '완료 상태 변경과 여러 업무 일괄 생성을 연습하세요.'],
    fields: [
      field('title', '업무명', 'text', { required: true, placeholder: '예: 자동화 요구사항 정리', full: true }),
      field('taskCode', '작업 코드', 'text', { required: true, placeholder: '예: TASK-001' }),
      field('project', '프로젝트', 'text', { required: true, placeholder: '예: 업무 자동화 도입' }),
      field('assignee', '담당자', 'text', { required: true, placeholder: '예: 김민지' }),
      field('dueDate', '마감일', 'date', { required: true }),
      field('priority', '우선순위', 'select', { required: true, options: ['낮음', '보통', '높음'] }),
      field('status', '진행 상태', 'select', { required: true, options: ['할 일', '진행 중', '완료'] }),
      field('predecessor', '선행 작업 코드', 'text', { placeholder: '같은 프로젝트의 기존 작업 코드', full: true }),
      field('description', '업무 설명', 'textarea', { placeholder: '업무의 목표와 필요한 작업을 입력하세요.', full: true }),
    ],
    columns: ['taskCode', 'project', 'title', 'assignee', 'dueDate', 'status'],
  },
};

export const COURSE_CAPACITIES = Object.freeze({ '브라우저 자동화 입문': 20, '데이터 처리 실습': 15, '업무 자동화 워크숍': 10 });

const MAX_TEXT_LENGTH = 2000;
const LONG_FIELDS = new Set(['notes', 'memo', 'description', 'reason', 'deliveryRequest']);
const ATTACHMENTS = {
  products: { data: 'imageData', name: 'imageName', mime: 'image\\/(?:png|jpeg|gif|webp)', maxBytes: 2 * 1024 * 1024 },
  expenses: { data: 'receiptData', name: 'receiptName', mime: '(?:image\\/(?:png|jpeg|gif|webp)|application\\/pdf)', maxBytes: 3 * 1024 * 1024 },
};

function moduleFor(kind) {
  const config = Object.hasOwn(MODULES, kind) && MODULES[kind];
  if (!config) throw new Error('지원하지 않는 업무 유형입니다.');
  return config;
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isEmpty(value) {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
}

export function normalizeRecord(kind, raw) {
  const config = moduleFor(kind);
  if (!isRecord(raw)) return raw;
  const normalized = { ...raw };
  for (const definition of config.fields) {
    let value = raw[definition.key] ?? '';
    if (typeof value === 'string') value = value.trim();
    if (value === '' && definition.default !== undefined) value = definition.default;
    if (definition.type === 'number' && typeof value === 'string' && value !== '') value = Number(value);
    if (definition.type !== 'number' && typeof value === 'number') value = String(value);
    normalized[definition.key] = value;
  }
  return normalized;
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1900 || month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function validTime(value) {
  return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function folded(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function dateValue(value) {
  if (!validDate(value)) return NaN;
  const [year, month, day] = value.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function validEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function validPhone(value) {
  if (typeof value !== 'string' || !/^\+?[0-9][0-9 ()-]{6,20}$/.test(value)) return false;
  const digits = value.replace(/\D/g, '').length;
  return digits >= 8 && digits <= 15;
}

export function calculateTotal(record) {
  if (!isRecord(record)) return 0;
  const quantity = Number(record.quantity);
  const unitPrice = Number(record.unitPrice);
  const total = quantity * unitPrice;
  return Number.isSafeInteger(quantity) && quantity > 0 && Number.isSafeInteger(unitPrice) && unitPrice >= 0 && Number.isSafeInteger(total) ? total : 0;
}

export function calculateLeaveDays(record) {
  if (!isRecord(record)) return 0;
  const start = dateValue(record.startDate);
  const end = dateValue(record.endDate);
  const duration = (end - start) / 86400000 + 1;
  if (!Number.isInteger(duration) || duration < 1 || duration > 366) return 0;
  if (record.leaveType === '반차') {
    if (duration !== 1 || !['오전', '오후'].includes(record.halfDay)) return 0;
    return [0, 6].includes(new Date(start).getUTCDay()) ? 0 : 0.5;
  }
  let days = 0;
  for (let value = start; value <= end; value += 86400000) if (![0, 6].includes(new Date(value).getUTCDay())) days += 1;
  return days;
}

function taskIdentity(record, code = record.taskCode) {
  return JSON.stringify([folded(record.project), folded(code)]);
}

export function validateTaskGraph(records) {
  if (!Array.isArray(records)) throw new Error('업무 목록은 행의 배열이어야 합니다.');
  const normalized = records.map(record => isRecord(record) ? normalizeRecord('tasks', record) : null);
  const byIdentity = new Map();
  const edges = new Map();
  const messages = new Map();
  const mark = (index, fieldKey, message) => messages.set(index, { ...(messages.get(index) || {}), [fieldKey]: message });
  normalized.forEach((record, index) => {
    if (!record || !folded(record.project) || !folded(record.taskCode)) return;
    const identity = taskIdentity(record);
    if (byIdentity.has(identity)) {
      mark(index, 'taskCode', '같은 프로젝트에 이미 등록된 작업 코드입니다.');
      mark(byIdentity.get(identity), 'taskCode', '같은 프로젝트에 이미 등록된 작업 코드입니다.');
    } else byIdentity.set(identity, index);
  });
  normalized.forEach((record, index) => {
    if (!record || !folded(record.project) || !folded(record.taskCode) || isEmpty(record.predecessor)) return;
    if (typeof record.predecessor !== 'string') { mark(index, 'predecessor', '선행 작업 코드는 문자열로 입력하세요.'); return; }
    const ownIdentity = taskIdentity(record);
    const predecessorIdentity = taskIdentity(record, record.predecessor);
    if (ownIdentity === predecessorIdentity) { mark(index, 'predecessor', '자기 자신을 선행 업무로 지정할 수 없습니다.'); return; }
    if (!byIdentity.has(predecessorIdentity)) { mark(index, 'predecessor', '같은 프로젝트에 존재하는 작업 코드를 입력하세요.'); return; }
    edges.set(ownIdentity, predecessorIdentity);
  });
  const settled = new Set();
  for (const identity of byIdentity.keys()) {
    if (settled.has(identity)) continue;
    const path = [];
    const positions = new Map();
    let current = identity;
    while (byIdentity.has(current) && !settled.has(current)) {
      if (positions.has(current)) {
        for (const member of path.slice(positions.get(current))) mark(byIdentity.get(member), 'predecessor', '선행 업무를 순환하도록 연결할 수 없습니다.');
        break;
      }
      positions.set(current, path.length);
      path.push(current);
      current = edges.get(current);
    }
    for (const member of path) settled.add(member);
  }
  const errors = [...messages].sort(([left], [right]) => left - right).map(([index, errors]) => ({ index, taskCode: normalized[index]?.taskCode || '', project: normalized[index]?.project || '', errors }));
  return { valid: errors.length === 0, errors };
}

export function validateRecord(kind, raw, existing = [], ignoreId = null, options = {}) {
  const config = moduleFor(kind);
  const errors = {};
  if (!isRecord(raw)) return { valid: false, errors: { _record: '각 행은 필드와 값으로 이루어진 객체여야 합니다.' } };
  const record = normalizeRecord(kind, raw);
  for (const definition of config.fields) {
    const value = record[definition.key];
    if (isEmpty(value)) {
      if (definition.required) errors[definition.key] = `${definition.label} 항목을 입력하세요.`;
      continue;
    }
    if (definition.type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        errors[definition.key] = `${definition.label} 항목에 유효한 숫자를 입력하세요.`;
      } else if (!Number.isInteger(value)) {
        errors[definition.key] = `${definition.label} 항목은 정수로 입력하세요.`;
      } else if (value < definition.min || value > definition.max) {
        errors[definition.key] = `${definition.label} 항목은 ${definition.min.toLocaleString('ko-KR')} 이상 ${definition.max.toLocaleString('ko-KR')} 이하로 입력하세요.`;
      }
      continue;
    }
    if (typeof value !== 'string') {
      errors[definition.key] = `${definition.label} 항목의 입력 형식을 확인하세요.`;
      continue;
    }
    const maxLength = LONG_FIELDS.has(definition.key) ? MAX_TEXT_LENGTH : definition.key === 'equipment' ? 500 : 120;
    if (value.length > maxLength) errors[definition.key] = `${definition.label} 항목은 ${maxLength}자 이내로 입력하세요.`;
    else if (definition.type === 'date' && !validDate(value)) errors[definition.key] = '올바른 날짜를 입력하세요. 연도는 1900년 이상이어야 합니다.';
    else if (definition.type === 'time' && !validTime(value)) errors[definition.key] = '올바른 시간을 시:분 형식으로 입력하세요.';
    else if (definition.type === 'email' && !validEmail(value)) errors[definition.key] = '올바른 이메일 주소를 입력하세요.';
    else if (definition.options && !definition.options.includes(value)) errors[definition.key] = `${definition.label} 항목에서 제공하는 값을 선택하세요.`;
  }

  const otherRecords = Array.isArray(existing) ? existing.filter((item) => isRecord(item) && (ignoreId === null || item.id !== ignoreId)) : [];
  if (kind === 'meetings') {
    if (!errors.startTime && !errors.endTime && record.startTime && record.endTime) {
      if (record.startTime >= record.endTime) errors.endTime = '종료 시간은 시작 시간보다 늦어야 합니다.';
      else if (!errors.room && !errors.date && otherRecords.some((item) => item.room === record.room && item.date === record.date && record.startTime < item.endTime && record.endTime > item.startTime)) {
        errors.startTime = '같은 회의실의 예약 시간과 겹칩니다. 다른 시간이나 회의실을 선택하세요.';
      }
    }
  }
  if (kind === 'products' && !errors.sku && record.sku && otherRecords.some((item) => typeof item.sku === 'string' && item.sku.trim().toLowerCase() === record.sku.toLowerCase())) {
    errors.sku = '이미 등록된 상품 코드입니다. 다른 상품 코드를 입력하세요.';
  }
  if (kind === 'expenses' && record.category === '기타' && isEmpty(record.memo)) errors.memo = '기타 경비는 상세 사유를 입력하세요.';

  if (kind === 'leaves') {
    if (!errors.startDate && !errors.endDate && record.startDate && record.endDate) {
      const duration = (dateValue(record.endDate) - dateValue(record.startDate)) / 86400000 + 1;
      if (duration < 1) errors.endDate = '종료 날짜는 시작 날짜와 같거나 늦어야 합니다.';
      else if (duration > 366) errors.endDate = '휴가 기간은 한 번에 최대 366일까지 입력할 수 있습니다.';
      else if (record.leaveType === '반차' && record.startDate !== record.endDate) errors.endDate = '반차는 시작 날짜와 종료 날짜가 같아야 합니다.';
    }
    if (record.leaveType === '반차' && !['오전', '오후'].includes(record.halfDay)) errors.halfDay = '반차는 오전 또는 오후를 선택하세요.';
    else if (record.leaveType !== '반차' && !errors.leaveType && record.halfDay !== '해당 없음') errors.halfDay = '반차가 아니면 반차 구분에서 해당 없음을 선택하세요.';
    if (record.leaveType === '기타' && isEmpty(record.reason)) errors.reason = '기타 휴가는 신청 사유를 입력하세요.';
    if (!errors.startDate && !errors.endDate && !errors.employee && otherRecords.some(item => {
      if (folded(item.employee) !== folded(record.employee) || item.startDate > record.endDate || item.endDate < record.startDate) return false;
      return !(record.leaveType === '반차' && item.leaveType === '반차' && record.startDate === record.endDate && item.startDate === item.endDate && record.startDate === item.startDate && ['오전', '오후'].includes(record.halfDay) && ['오전', '오후'].includes(item.halfDay) && record.halfDay !== item.halfDay);
    })) errors.startDate = '같은 신청자의 휴가 기간과 겹칩니다. 날짜나 반차 구분을 확인하세요.';
  }

  if (kind === 'purchases' || kind === 'orders') {
    if (!errors.quantity && !errors.unitPrice && !isEmpty(record.quantity) && !isEmpty(record.unitPrice)) {
      const total = record.quantity * record.unitPrice;
      if (!Number.isSafeInteger(total) || total > 1000000000000) errors.unitPrice = '수량과 단가로 계산한 총액은 1조원 이하의 안전한 정수여야 합니다.';
      else if (kind === 'purchases' && total >= 1000000 && isEmpty(record.reason)) errors.reason = '총액 100만원 이상인 구매 요청은 구매 사유를 입력하세요.';
    }
  }

  if (kind === 'participants' && !errors.course && !errors.date && !errors.session) {
    const sameSession = otherRecords.filter(item => item.course === record.course && item.date === record.date && item.session === record.session);
    if (!errors.email && sameSession.some(item => folded(item.email) === folded(record.email))) errors.email = '같은 교육 과정과 일정에 이미 등록된 이메일입니다.';
    if (sameSession.length >= COURSE_CAPACITIES[record.course]) errors.course = `선택한 과정과 일정의 정원 ${COURSE_CAPACITIES[record.course]}명이 가득 찼습니다.`;
  }

  if (kind === 'inquiries') {
    if (!errors.contact && record.contact && !validEmail(record.contact) && !validPhone(record.contact)) errors.contact = '연락처는 올바른 이메일 또는 전화번호로 입력하세요.';
    if (['수리 요청', '교환·환불'].includes(record.inquiryType) && isEmpty(record.orderNumber)) errors.orderNumber = '수리 또는 교환·환불 요청은 주문 번호를 입력하세요.';
  }

  if (kind === 'orders') {
    if (!errors.orderNumber && record.orderNumber && otherRecords.some(item => folded(item.orderNumber) === folded(record.orderNumber))) errors.orderNumber = '이미 등록된 주문 번호입니다. 다른 번호를 입력하세요.';
    if (!errors.phone && record.phone && !validPhone(record.phone)) errors.phone = '올바른 수령인 전화번호를 입력하세요.';
    if (!errors.postalCode && record.postalCode && !/^\d{5}$/.test(record.postalCode)) errors.postalCode = '우편번호는 숫자 5자리로 입력하세요.';
  }

  if (kind === 'assets') {
    if (!errors.startDate && !errors.endDate && record.startDate && record.endDate && record.endDate < record.startDate) errors.endDate = '반납 예정일은 대여 날짜와 같거나 늦어야 합니다.';
    if (record.status === '대여 중' && !errors.startDate && !errors.endDate && !errors.assetNumber && otherRecords.some(item => item.status === '대여 중' && folded(item.assetNumber) === folded(record.assetNumber) && item.startDate <= record.endDate && item.endDate >= record.startDate)) errors.assetNumber = '같은 자산의 대여 중인 기간과 겹칩니다. 다른 기간을 선택하거나 반납 처리하세요.';
  }

  if (kind === 'tasks' && !options.skipTaskGraph) {
    if (!errors.taskCode && !errors.project && record.taskCode && record.project) {
      const graph = validateTaskGraph([...otherRecords, record]);
      const ownErrors = graph.errors.find(item => item.index === otherRecords.length);
      if (ownErrors) Object.assign(errors, ownErrors.errors);
      const original = ignoreId === null || !Array.isArray(existing) ? null : existing.find(item => isRecord(item) && item.id === ignoreId);
      if (original && taskIdentity(original) !== taskIdentity(record) && otherRecords.some(item => folded(item.project) === folded(original.project) && folded(item.predecessor) === folded(original.taskCode))) {
        errors[folded(original.project) !== folded(record.project) ? 'project' : 'taskCode'] = '이 업무를 선행 업무로 사용하는 항목이 있습니다. 연결을 해제한 뒤 변경하세요.';
      }
    }
  }

  const attachment = ATTACHMENTS[kind];
  if (attachment && !isEmpty(record[attachment.data])) {
    const data = record[attachment.data];
    const pattern = new RegExp(`^data:${attachment.mime};base64,[A-Za-z0-9+/]+={0,2}$`, 'i');
    let valid = typeof data === 'string' && data.length <= 7 * 1024 * 1024 && pattern.test(data);
    if (valid) {
      const content = data.slice(data.indexOf(',') + 1);
      const padding = content.endsWith('==') ? 2 : content.endsWith('=') ? 1 : 0;
      const size = (content.length / 4) * 3 - padding;
      valid = content.length % 4 === 0 && size > 0 && size <= attachment.maxBytes;
    }
    if (!valid) {
      errors[attachment.data] = kind === 'products' ? '첨부 이미지는 2MB 이하의 PNG, JPG, GIF, WebP 파일이어야 합니다.' : '증빙 자료는 3MB 이하의 이미지 또는 PDF 파일이어야 합니다.';
    }
  }
  if (attachment && !isEmpty(record[attachment.name]) && (typeof record[attachment.name] !== 'string' || record[attachment.name].length > 255)) {
    errors[attachment.name] = '첨부파일 이름은 255자 이내의 문자열이어야 합니다.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function getExampleRecords(kind, date = today()) {
  moduleFor(kind);
  const examples = {
    meetings: [
      { title: '주간 프로젝트 회의', organizer: '김민지', room: '소회의실 A', date, startTime: '09:00', endTime: '10:00', attendees: 6, equipment: '모니터, 화이트보드', notes: '다음 주 업무 일정과 진행 상황을 공유합니다.' },
      { title: '신규 서비스 기획 회의', organizer: '이준호', room: '소회의실 B', date, startTime: '13:00', endTime: '14:30', attendees: 4, equipment: '모니터', notes: '기획안 초안을 검토합니다.' },
      { title: '분기 성과 공유회', organizer: '박서연', room: '대회의실', date, startTime: '15:00', endTime: '16:00', attendees: 18, equipment: '모니터, 화상회의', notes: '부서별 주요 성과를 공유합니다.' },
    ],
    products: [
      { sku: 'KEY-001', name: '무선 블루투스 키보드', category: '전자기기', price: 59000, stock: 35, status: '판매 중', description: '여러 기기를 연결할 수 있는 저소음 키보드입니다.' },
      { sku: 'MUG-002', name: '스테인리스 텀블러', category: '생활용품', price: 24000, stock: 60, status: '판매 중', description: '보온과 보냉이 가능한 500ml 텀블러입니다.' },
      { sku: 'NOTE-003', name: '업무용 노트 세트', category: '사무용품', price: 12000, stock: 0, status: '품절', description: '회의 기록에 적합한 노트 3권 세트입니다.' },
    ],
    expenses: [
      { title: '고객사 방문 교통비', claimant: '김민지', date, category: '교통비', amount: 18500, payment: '법인카드', receiptNumber: 'RCP-001', memo: '고객사 방문 후 사무실 복귀 택시비입니다.' },
      { title: '프로젝트 회의 식비', claimant: '이준호', date, category: '식비', amount: 48000, payment: '법인카드', receiptNumber: 'RCP-002', memo: '프로젝트 회의 참석자 4명의 식비입니다.' },
      { title: '외부 워크숍 참가비', claimant: '박서연', date, category: '기타', amount: 75000, payment: '개인카드', receiptNumber: 'RCP-003', memo: '업무 자동화 실습 워크숍 참가비입니다.' },
    ],
    leaves: [
      { title: '개인 일정 연차 신청', employee: '김민지', leaveType: '연차', startDate: date, endDate: date, halfDay: '해당 없음', reason: '개인 일정으로 연차를 신청합니다.' },
      { title: '오후 반차 신청', employee: '이준호', leaveType: '반차', startDate: date, endDate: date, halfDay: '오후', reason: '오후 개인 일정을 위한 반차입니다.' },
      { title: '가족 행사 휴가 신청', employee: '박서연', leaveType: '기타', startDate: date, endDate: date, halfDay: '해당 없음', reason: '가족 행사 참석을 위한 휴가입니다.' },
    ],
    purchases: [
      { title: '신규 입사자 모니터 구매', requester: '김민지', department: '인사팀', item: '사무용 모니터', quantity: 3, unitPrice: 250000, neededDate: date, reason: '신규 입사자 업무 환경을 준비합니다.' },
      { title: '회의 기록용 노트 구매', requester: '이준호', department: '기획팀', item: '업무용 노트', quantity: 20, unitPrice: 5000, neededDate: date, reason: '팀 회의와 업무 기록에 사용합니다.' },
      { title: '개발 장비 구매', requester: '박서연', department: '개발팀', item: '개발용 노트북', quantity: 2, unitPrice: 1500000, neededDate: date, reason: '프로젝트에 배정된 개발자 2명의 업무 장비가 필요합니다.' },
    ],
    participants: [
      { name: '김민지', email: 'minji@example.com', department: '기획팀', course: '브라우저 자동화 입문', date, session: '오전', program: '기본 과정', notes: '브라우저 자동화를 처음 실습합니다.' },
      { name: '이준호', email: 'junho@example.com', department: '개발팀', course: '데이터 처리 실습', date, session: '오후', program: '심화 실습', notes: 'CSV 데이터 처리 사례를 실습하고 싶습니다.' },
      { name: '박서연', email: 'seoyeon@example.com', department: '운영팀', course: '업무 자동화 워크숍', date, session: '종일', program: '질의응답', notes: '현업 적용 방법을 질문할 예정입니다.' },
    ],
    inquiries: [
      { title: '키보드 연결 방법 문의', customer: '김민지', contact: 'minji@example.com', product: '무선 블루투스 키보드', inquiryType: '사용 문의', orderNumber: '', priority: '보통', status: '접수', description: '노트북과 키보드를 연결하는 방법을 알려 주세요.' },
      { title: '텀블러 뚜껑 수리 요청', customer: '이준호', contact: '010-2345-6789', product: '스테인리스 텀블러', inquiryType: '수리 요청', orderNumber: 'ORD-2026-002', priority: '긴급', status: '처리 중', description: '뚜껑 잠금 장치가 작동하지 않아 수리를 요청합니다.' },
      { title: '노트 세트 교환 요청', customer: '박서연', contact: 'seoyeon@example.com', product: '업무용 노트 세트', inquiryType: '교환·환불', orderNumber: 'ORD-2026-003', priority: '보통', status: '완료', description: '배송 중 손상된 노트 세트의 교환을 요청합니다.' },
    ],
    orders: [
      { orderNumber: 'ORD-2026-001', recipient: '김민지', phone: '010-1234-5678', postalCode: '04524', address: '서울특별시 중구 세종대로 110', addressDetail: '3층 기획팀', item: '무선 블루투스 키보드', quantity: 2, unitPrice: 59000, deliveryDate: date, deliveryRequest: '안내 데스크에 맡겨 주세요.' },
      { orderNumber: 'ORD-2026-002', recipient: '이준호', phone: '010-2345-6789', postalCode: '06236', address: '서울특별시 강남구 테헤란로 152', addressDetail: '5층 개발팀', item: '스테인리스 텀블러', quantity: 5, unitPrice: 24000, deliveryDate: date, deliveryRequest: '도착 전 연락 부탁드립니다.' },
      { orderNumber: 'ORD-2026-003', recipient: '박서연', phone: '010-3456-7890', postalCode: '48058', address: '부산광역시 해운대구 센텀중앙로 97', addressDetail: '2층 운영팀', item: '업무용 노트 세트', quantity: 10, unitPrice: 12000, deliveryDate: date, deliveryRequest: '부재 시 사무실 앞에 놓아 주세요.' },
    ],
    assets: [
      { assetNumber: 'LAPTOP-001', user: '김민지', startDate: date, endDate: date, status: '대여 중', condition: '양호', notes: '외부 교육 참석용 노트북입니다.' },
      { assetNumber: 'CAMERA-002', user: '이준호', startDate: date, endDate: date, status: '대여 중', condition: '양호', notes: '프로젝트 기록 영상 촬영에 사용합니다.' },
      { assetNumber: 'TABLET-003', user: '박서연', startDate: date, endDate: date, status: '반납 완료', condition: '점검 필요', notes: '화면 보호필름 교체가 필요합니다.' },
    ],
    tasks: [
      { taskCode: 'TASK-001', project: '업무 자동화 도입', title: '자동화 요구사항 정리', assignee: '김민지', dueDate: date, priority: '높음', status: '완료', predecessor: '', description: '반복 업무와 자동화 대상 폼을 정리합니다.' },
      { taskCode: 'TASK-002', project: '업무 자동화 도입', title: '입력 자동화 구현', assignee: '이준호', dueDate: date, priority: '보통', status: '진행 중', predecessor: 'TASK-001', description: '정리된 요구사항을 바탕으로 자동화 코드를 작성합니다.' },
      { taskCode: 'TASK-003', project: '업무 자동화 도입', title: '자동화 결과 검증', assignee: '박서연', dueDate: date, priority: '보통', status: '할 일', predecessor: 'TASK-002', description: '입력 결과와 오류 처리 동작을 확인합니다.' },
    ],
  };
  return examples[kind].map((record) => ({ ...record }));
}

function detectDelimiter(text) {
  let quoted = false;
  let commas = 0;
  let tabs = 0;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') index += 1;
      else quoted = !quoted;
    } else if (!quoted) {
      if (character === '\r' || character === '\n') break;
      if (character === ',') commas += 1;
      if (character === '\t') tabs += 1;
    }
  }
  return tabs > commas ? '\t' : ',';
}

export function parseCSV(input) {
  if (typeof input !== 'string') throw new Error('가져올 내용은 문자열이어야 합니다.');
  const text = input.replace(/^\uFEFF/, '');
  if (!text.trim()) throw new Error('가져올 데이터가 비어 있습니다.');
  const delimiter = detectDelimiter(text);
  const table = [];
  let row = [];
  let cell = '';
  let quoted = false;
  let closed = false;
  const appendRow = () => {
    row.push(cell);
    if (!(row.length === 1 && row[0].trim() === '')) table.push(row);
    row = [];
    cell = '';
    closed = false;
  };
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character !== '"') cell += character;
      else if (text[index + 1] === '"') { cell += '"'; index += 1; }
      else { quoted = false; closed = true; }
      continue;
    }
    if (character === delimiter) { row.push(cell); cell = ''; closed = false; }
    else if (character === '\r' || character === '\n') {
      appendRow();
      if (character === '\r' && text[index + 1] === '\n') index += 1;
    } else if (character === '"') {
      if (cell !== '' || closed) throw new Error('따옴표로 감싼 값의 형식이 올바르지 않습니다.');
      quoted = true;
    } else if (closed) {
      if (character !== ' ' && character !== '\t') throw new Error('닫는 따옴표 뒤에는 구분자나 줄바꿈만 입력할 수 있습니다.');
    } else cell += character;
  }
  if (quoted) throw new Error('닫히지 않은 따옴표가 있습니다. CSV 내용을 확인하세요.');
  if (row.length || cell !== '' || closed) appendRow();
  if (!table.length) throw new Error('가져올 데이터가 비어 있습니다.');
  const headers = table.shift().map((header) => header.trim());
  if (headers.some((header) => !header)) throw new Error('모든 열에 항목 이름을 입력하세요.');
  if (new Set(headers).size !== headers.length) throw new Error('중복된 항목 이름이 있습니다. 헤더를 확인하세요.');
  const rows = table.map((values, index) => {
    if (values.length !== headers.length) throw new Error(`${index + 2}번째 줄의 열 수가 항목 이름의 개수와 다릅니다.`);
    return Object.fromEntries(headers.map((header, cellIndex) => [header, values[cellIndex]]));
  });
  return { headers, rows };
}

function csvCell(value) {
  let text = value === undefined || value === null ? '' : String(value);
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) text = `'${text}`;
  return /[",\r\n\t]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function serializeCSV(kind, records) {
  const { fields } = moduleFor(kind);
  const lines = [fields.map((definition) => csvCell(definition.label)).join(',')];
  for (const record of records) lines.push(fields.map((definition) => csvCell(record[definition.key])).join(','));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function mapImportRows(kind, rows) {
  const { fields } = moduleFor(kind);
  if (!Array.isArray(rows)) throw new Error('가져올 데이터는 행의 배열이어야 합니다.');
  if (!rows.length) return [];
  const keyMap = new Map(fields.flatMap((definition) => [[definition.key, definition.key], [definition.label, definition.key]]));
  let knownHeaders = false;
  const mapped = rows.map((row, index) => {
    if (!isRecord(row)) throw new Error(`${index + 1}번째 행은 객체여야 합니다.`);
    const result = {};
    for (const [header, importedValue] of Object.entries(row)) {
      const key = keyMap.get(header.trim());
      if (!key) continue;
      knownHeaders = true;
      const value = typeof importedValue === 'string' && /^'(?=[\s\u0000-\u001f]*[=+\-@]|[\t\r\n])/.test(importedValue) ? importedValue.slice(1) : importedValue;
      if (Object.hasOwn(result, key) && result[key] !== value) throw new Error(`${index + 1}번째 행에 같은 항목의 값이 두 번 지정되어 있습니다.`);
      result[key] = value;
    }
    return normalizeRecord(kind, result);
  });
  if (!knownHeaders) throw new Error('현재 업무와 일치하는 항목 이름이 없습니다. CSV 양식의 헤더를 사용하세요.');
  return mapped;
}

export function prepareBatch(kind, rows, existing = []) {
  moduleFor(kind);
  if (!Array.isArray(rows)) throw new Error('일괄 입력 데이터는 행의 배열이어야 합니다.');
  if (!Array.isArray(existing)) throw new Error('기존 데이터는 행의 배열이어야 합니다.');
  if (kind === 'tasks') {
    const records = rows.map(raw => normalizeRecord(kind, raw));
    const issues = new Map();
    records.forEach((record, index) => {
      const validation = validateRecord(kind, record, existing, null, { skipTaskGraph: true });
      if (!validation.valid) issues.set(index, validation.errors);
    });
    const graph = validateTaskGraph([...existing, ...records]);
    for (const issue of graph.errors) {
      if (issue.index >= existing.length) {
        const index = issue.index - existing.length;
        issues.set(index, { ...(issues.get(index) || {}), ...issue.errors });
      } else if (records.length) {
        issues.set(0, { ...(issues.get(0) || {}), predecessor: `기존 업무 ${issue.taskCode}의 연결이 끊어지거나 순환합니다. 선행 업무 연결을 먼저 수정하세요.` });
      }
    }
    return {
      validRecords: records.filter((_, index) => !issues.has(index)),
      errors: [...issues].sort(([left], [right]) => left - right).map(([index, errors]) => ({ row: index + 1, errors })),
      total: rows.length,
    };
  }
  const validRecords = [];
  const errors = [];
  rows.forEach((raw, index) => {
    const record = normalizeRecord(kind, raw);
    const validation = validateRecord(kind, record, [...existing, ...validRecords]);
    if (validation.valid) validRecords.push(record);
    else errors.push({ row: index + 1, errors: validation.errors });
  });
  return { validRecords, errors, total: rows.length };
}
