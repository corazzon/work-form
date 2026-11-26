const field = (key, label, type = 'text', settings = {}) => ({ key, label, type, required: false, ...settings });

export const MODULES = {
  meetings: {
    label: '회의실 예약',
    singular: '예약',
    description: '회의 일정과 참석 인원을 입력하고 회의실을 예약하세요.',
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
};

const MAX_TEXT_LENGTH = 2000;
const LONG_FIELDS = new Set(['notes', 'memo', 'description']);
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

export function validateRecord(kind, raw, existing = [], ignoreId = null) {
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
    for (const [header, value] of Object.entries(row)) {
      const key = keyMap.get(header.trim());
      if (!key) continue;
      knownHeaders = true;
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
