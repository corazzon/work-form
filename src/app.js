import { MODULES, getExampleRecords, normalizeRecord, validateRecord, parseCSV, serializeCSV, mapImportRows, prepareBatch } from './domain.js';

const STORE_NAMES = ['meetings', 'products', 'expenses'];
const DB_NAME = 'workform-local-v1';
const MAX_IMPORT_SIZE = 12 * 1024 * 1024;
const workspace = document.querySelector('#workspace');
const state = {
  kind: STORE_NAMES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'meetings',
  mode: 'single', records: [], selected: new Set(), query: '', draft: {}, editingId: null,
  bulkText: '', batch: null, result: '', busy: false, attachmentBusy: false,
};
let database;
let modalResolver;
let modalFocus;
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('workform-changes') : null;
const icons = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 11h18m-13 5h2m4 0h2"/>',
  box: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 5v9l9 5 9-5V8M12 13v9M7.5 5.5l9 5"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6m-6 4h3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  edit: '<path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15v5Z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  spark: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.layers}</svg>`;
const escape = (value = '') => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const number = value => new Intl.NumberFormat('ko-KR').format(Number(value) || 0);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const config = () => MODULES[state.kind];
const moduleIcon = kind => ({ meetings: 'calendar', products: 'box', expenses: 'receipt' })[kind];

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      for (const name of STORE_NAMES) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: 'id' });
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('다른 실습 탭을 닫고 새로고침해 주세요.'));
  });
}

function readRecords(kind = state.kind) {
  return new Promise((resolve, reject) => {
    const tx = database.transaction(kind, 'readonly');
    const request = tx.objectStore(kind).getAll();
    request.onsuccess = () => resolve(request.result.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '') || a.id.localeCompare(b.id)));
    request.onerror = () => reject(request.error);
  });
}

function saveRecords(kind, rows, editingId = null) {
  return new Promise((resolve, reject) => {
    const tx = database.transaction(kind, 'readwrite');
    const store = tx.objectStore(kind);
    const request = store.getAll();
    let saved;
    let failure;
    request.onsuccess = () => {
      try {
        const existing = request.result;
        if (editingId && !existing.some(r => r.id === editingId)) throw new Error('이미 삭제된 항목입니다. 목록을 새로 확인해 주세요.');
        const checked = prepareBatch(kind, rows, existing.filter(r => r.id !== editingId));
        if (checked.errors.length) {
          const details = checked.errors.map(e => `${e.row}행: ${Object.values(e.errors).join(' ')}`).join('\n');
          throw new Error(details);
        }
        saved = checked.validRecords.map((record, index) => ({
          ...record, id: editingId || crypto.randomUUID(),
          createdAt: editingId ? existing.find(r => r.id === editingId).createdAt : new Date(Date.now() + index).toISOString(),
          updatedAt: new Date().toISOString(),
        }));
        for (const record of saved) store.put(record);
      } catch (error) { failure = error; tx.abort(); }
    };
    tx.oncomplete = () => { channel?.postMessage({ kind }); resolve(saved); };
    tx.onerror = () => reject(failure || tx.error);
    tx.onabort = () => reject(failure || tx.error || new Error('저장을 완료하지 못했습니다.'));
  });
}

function removeRecords(kind, ids) {
  return new Promise((resolve, reject) => {
    const tx = database.transaction(kind, 'readwrite');
    for (const id of ids) tx.objectStore(kind).delete(id);
    tx.oncomplete = () => { channel?.postMessage({ kind }); resolve(); };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function notify(message, type = 'success') {
  const container = document.querySelector('#toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  toast.innerHTML = `${icon(type === 'error' ? 'close' : 'check')}<span>${escape(message)}</span>`;
  container.append(toast);
  setTimeout(() => toast.remove(), 5000);
}

function storageStatus(text = '이 브라우저에 저장', error = false) {
  const status = document.querySelector('#storage-status');
  status.textContent = text;
  status.classList.toggle('storage-error', error);
}

function stats() {
  const records = state.records;
  if (state.kind === 'meetings') return [
    ['등록된 예약', `${number(records.length)}건`, '이 브라우저의 전체 예약', 'calendar'],
    ['오늘의 예약', `${number(records.filter(r => r.date === today()).length)}건`, today().replaceAll('-', '.'), 'check'],
    ['예약된 회의실', `${new Set(records.map(r => r.room)).size}개`, '사용 가능한 회의실 3개', 'layers'],
  ];
  if (state.kind === 'products') return [
    ['등록된 제품', `${number(records.length)}개`, '이 브라우저의 전체 제품', 'box'],
    ['전체 재고', `${number(records.reduce((sum, r) => sum + r.stock, 0))}개`, '등록된 제품의 재고 합계', 'layers'],
    ['재고 금액', `${number(records.reduce((sum, r) => sum + r.price * r.stock, 0))}원`, '판매가 × 재고 수량', 'receipt'],
  ];
  return [
    ['등록된 경비', `${number(records.length)}건`, '이 브라우저의 전체 경비', 'receipt'],
    ['전체 정산 금액', `${number(records.reduce((sum, r) => sum + r.amount, 0))}원`, '등록된 경비의 합계', 'layers'],
    ['이번 달 경비', `${number(records.filter(r => r.date.startsWith(today().slice(0, 7))).reduce((sum, r) => sum + r.amount, 0))}원`, today().slice(0, 7).replace('-', '년 ') + '월 기준', 'calendar'],
  ];
}

function renderField(field) {
  const kind = state.kind;
  const value = state.draft[field.key] ?? '';
  const id = `${kind}-${field.key}`;
  const attrs = `id="${id}" name="${field.key}" data-testid="field-${kind}-${field.key}" aria-describedby="${id}-error" ${field.required ? 'required' : ''}`;
  const optional = field.required ? '<span class="required" aria-hidden="true">*</span>' : '<span class="optional">선택</span>';
  let input;
  if (field.key === 'equipment') {
    const choices = ['모니터', '화이트보드', '화상회의'];
    input = `<fieldset class="equipment-options"><legend class="sr-only">사용 장비</legend>${choices.map(item => `<label class="checkbox-label"><input type="checkbox" name="equipment" value="${item}" ${String(value).includes(item) ? 'checked' : ''} data-testid="field-meetings-equipment-${choices.indexOf(item)}"> ${item}</label>`).join('')}</fieldset>`;
  } else if (field.type === 'select') {
    input = `<select ${attrs}><option value="">선택해 주세요</option>${field.options.map(option => `<option value="${escape(option)}" ${value === option ? 'selected' : ''}>${escape(option)}</option>`).join('')}</select>`;
  } else if (field.type === 'textarea') {
    input = `<textarea ${attrs} rows="3" maxlength="5000" placeholder="${escape(field.placeholder || '내용을 입력해 주세요')}">${escape(value)}</textarea>`;
  } else {
    input = `<input ${attrs} type="${field.type}" value="${escape(value)}" ${field.min != null ? `min="${field.min}"` : ''} ${field.max != null ? `max="${field.max}"` : ''} ${field.step != null ? `step="${field.step}"` : ''} ${field.type === 'text' ? 'maxlength="500"' : ''} placeholder="${escape(field.placeholder || '')}">`;
  }
  return `<div class="field ${field.full || ['title', 'name', 'description', 'memo', 'notes', 'equipment'].includes(field.key) ? 'full' : ''}" data-field="${field.key}"><label ${field.key !== 'equipment' ? `for="${id}"` : ''}>${escape(field.label)} ${optional}</label>${input}<span class="field-error" id="${id}-error"></span></div>`;
}

function attachmentField() {
  if (state.kind === 'meetings') return '';
  const product = state.kind === 'products';
  const key = product ? 'image' : 'receipt';
  const data = state.draft[`${key}Data`];
  const name = state.draft[`${key}Name`];
  return `<div class="field full"><label for="attachment-file">${product ? '제품 이미지' : '영수증 첨부'} <span class="optional">선택</span></label><div class="file-upload"><input id="attachment-file" type="file" data-testid="attachment-file" accept="${product ? 'image/png,image/jpeg,image/gif,image/webp' : 'image/png,image/jpeg,image/gif,image/webp,application/pdf'}"><span class="field-hint">${product ? '이미지 최대 2MB' : '이미지 또는 PDF 최대 3MB'} · 파일도 이 브라우저에 저장됩니다.</span></div>${data ? `<div class="attachment-preview">${data.startsWith('data:image/') ? `<img src="${escape(data)}" alt="${escape(name || '첨부 이미지')}">` : icon('receipt')}<span>${escape(name || '첨부파일')}</span><button class="button ghost small" type="button" data-action="remove-attachment">첨부 해제</button></div>` : ''}</div>`;
}

function singleForm() {
  return `<div class="panel-header"><div><h2 class="panel-title">${state.editingId ? `${config().singular} 수정` : `새 ${config().singular} 등록`}</h2><p class="panel-description">필수 항목을 입력하고 등록해 주세요. <span class="required">*</span> 필수</p></div><span class="badge neutral">직접 입력</span></div>
  <form id="record-form" data-testid="form-${state.kind}" novalidate>
    <div id="form-result" role="status" aria-live="polite">${state.result ? `<div class="alert success">${icon('check')}${escape(state.result)}</div>` : ''}</div>
    <div class="form-helper-actions"><button type="button" class="button secondary small" data-action="fill-defaults" data-testid="fill-defaults">${icon('layers')}기본값 채우기</button><button type="button" class="button secondary small" data-action="fill-example" data-testid="fill-example">${icon('spark')}예시 데이터 채우기</button></div>
    <div class="form-grid">${config().fields.map(renderField).join('')}${attachmentField()}</div>
    <div class="form-actions"><button type="button" class="button ghost" data-action="reset-form">${state.editingId ? '수정 취소' : '입력 초기화'}</button><button type="submit" class="button primary" data-testid="submit-record" ${state.busy || state.attachmentBusy ? 'disabled' : ''}>${icon(state.editingId ? 'check' : 'plus')}${state.editingId ? '수정 내용 저장' : `${config().singular} 등록`}</button></div>
  </form>`;
}

function batchResult() {
  if (!state.batch) return '';
  const { errors, validRecords, total } = state.batch;
  return `<div class="bulk-result" data-testid="bulk-result"><div class="alert ${errors.length ? 'error' : 'success'}" role="status">${icon(errors.length ? 'close' : 'check')}총 ${number(total)}행 · 정상 ${number(validRecords.length)}행 · 오류 ${number(errors.length)}행</div>${errors.length ? `<p class="field-hint">오류를 수정한 뒤 다시 검증해 주세요. 오류가 있으면 전체를 저장하지 않습니다.</p><ul class="validation-list">${errors.slice(0, 30).map(e => `<li><strong>${e.row}행</strong> ${escape(Object.values(e.errors).join(' '))}</li>`).join('')}</ul>${errors.length > 30 ? '<p>처음 30개 오류를 표시합니다.</p>' : ''}` : `<div class="table-wrap"><table><caption class="sr-only">일괄 입력 미리보기</caption><thead><tr>${config().columns.slice(0, 4).map(key => `<th scope="col">${escape(fieldLabel(key))}</th>`).join('')}</tr></thead><tbody>${validRecords.slice(0, 5).map(record => `<tr>${config().columns.slice(0, 4).map(key => `<td>${escape(formatCell(key, record[key]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${total > 5 ? `<p class="field-hint">처음 5행을 미리 표시합니다. 저장 대상은 전체 ${number(total)}행입니다.</p>` : ''}`}</div>`;
}

function bulkForm() {
  return `<div class="panel-header"><div><h2 class="panel-title">${config().singular} 일괄 입력</h2><p class="panel-description">스프레드시트에서 복사하거나 CSV·JSON 내용을 붙여넣으세요.</p></div><span class="badge neutral">일괄 입력</span></div>
  <div class="bulk-description"><p>첫 행에 항목 이름을 포함해 주세요. 파일을 가져온 경우에도 먼저 검증하고 저장합니다.</p><button class="button secondary small" data-action="bulk-example" data-testid="bulk-example">${icon('spark')}예시 3행 채우기</button></div>
  <div class="bulk-editor"><label for="bulk-input" class="sr-only">일괄 입력 데이터</label><textarea id="bulk-input" data-testid="bulk-input" rows="12" spellcheck="false" placeholder="예시 3행 채우기를 눌러 입력 형식을 확인하세요.">${escape(state.bulkText)}</textarea></div>
  <p class="field-hint">일반 입력 최대 1,000행 · 워크폼 JSON 백업은 전체 복원 지원</p>
  <div id="batch-result">${batchResult()}</div>
  <div class="form-actions"><button class="button secondary" data-action="bulk-preview" data-testid="bulk-preview">${icon('search')}입력값 검증</button><button class="button primary" data-action="bulk-save" data-testid="bulk-save" ${!state.batch || state.batch.errors.length || !state.batch.total || state.busy ? 'disabled' : ''}>${icon('plus')}일괄 등록</button></div>`;
}

function illustration() {
  return `<svg class="practice-illustration" viewBox="0 0 280 150" fill="none" aria-hidden="true"><rect x="52" y="14" width="172" height="118" rx="12" fill="#fff" stroke="#d9e5df"/><rect x="52" y="14" width="172" height="27" rx="12" fill="#edf5f0"/><path d="M52 31h172v10H52z" fill="#edf5f0"/><circle cx="67" cy="27" r="3" fill="#94b6a5"/><circle cx="78" cy="27" r="3" fill="#bed2c7"/><circle cx="89" cy="27" r="3" fill="#d3e0d8"/><rect x="68" y="56" width="64" height="7" rx="3.5" fill="#dce8e1"/><rect x="68" y="72" width="140" height="19" rx="4" fill="#f4f7f5" stroke="#e4ece7"/><rect x="68" y="100" width="88" height="17" rx="4" fill="#f4f7f5" stroke="#e4ece7"/><rect x="164" y="100" width="44" height="17" rx="4" fill="#147d58"/><rect x="190" y="64" width="45" height="45" rx="12" fill="#d9f5e7" stroke="#c0e6d2"/><path d="m202 86 7 7 13-15" stroke="#147d58" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="m39 63 3-8 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="#a2cdb6"/><circle cx="240" cy="39" r="4" fill="#c2d8c9"/></svg>`;
}

function practiceCard() {
  const steps = {
    meetings: ['날짜·시간·회의실을 선택해 예약하세요.', '같은 시간에 다시 예약해 충돌을 확인하세요.', '예약 여러 건을 선택해 한 번에 삭제하세요.'],
    products: ['예시 제품으로 입력과 등록을 연습하세요.', '같은 상품 코드를 넣어 중복을 확인하세요.', 'CSV로 여러 제품을 한 번에 등록하세요.'],
    expenses: ['경비 정보와 영수증 파일을 입력하세요.', '기타 항목을 선택해 필수 사유를 확인하세요.', 'JSON으로 내보내고 다시 가져오세요.'],
  };
  return `<aside class="practice-card">${illustration()}<span class="practice-label">작게 시작하는 자동화</span><h2 class="practice-title">반복 업무를<br>자동화하는 첫걸음</h2><p class="practice-description">입력부터 검증, 등록, 삭제까지.<br>실제 업무처럼 차근차근 연습해 보세요.</p><ol class="practice-steps">${steps[state.kind].map(step => `<li>${escape(step)}</li>`).join('')}</ol><button class="button secondary" data-action="guide">실습 가이드 보기 ${icon('arrow')}</button><div class="tip-box">${icon('shield')}<span>입력한 데이터와 첨부파일은<br><strong>지금 사용하는 브라우저에만</strong> 저장됩니다.</span></div></aside>`;
}

function fieldLabel(key) { return config().fields.find(f => f.key === key)?.label || key; }
function formatCell(key, value) {
  if (['price', 'amount'].includes(key)) return `${number(value)}원`;
  if (key === 'stock') return `${number(value)}개`;
  if (key === 'attendees') return `${number(value)}명`;
  return value ?? '';
}
function filteredRecords() {
  const query = state.query.trim().toLocaleLowerCase();
  return state.records.filter(record => !query || config().fields.some(field => String(record[field.key] ?? '').toLocaleLowerCase().includes(query)));
}
function recordsTable() {
  const records = filteredRecords();
  const columns = config().columns;
  const allSelected = records.length && records.every(record => state.selected.has(record.id));
  return `<div class="table-wrap"><table><caption class="sr-only">등록된 ${escape(config().singular)} 목록</caption><thead><tr><th class="checkbox-cell" scope="col"><input type="checkbox" data-action="select-all" data-testid="select-all" aria-label="검색 결과 전체 선택" ${allSelected ? 'checked' : ''} ${!records.length ? 'disabled' : ''}></th>${columns.map(key => `<th scope="col">${escape(fieldLabel(key))}</th>`).join('')}<th scope="col" class="actions-heading">관리</th></tr></thead><tbody>${records.map(record => `<tr data-testid="record-${escape(record.id)}" ${state.selected.has(record.id) ? 'class="selected"' : ''}><td class="checkbox-cell"><input type="checkbox" data-action="select-row" data-id="${escape(record.id)}" aria-label="${escape(record.title || record.name)} 선택" ${state.selected.has(record.id) ? 'checked' : ''}></td>${columns.map((key, index) => `<td>${key === 'status' ? `<span class="badge ${record[key] === '판매 중' ? 'success' : record[key] === '품절' ? 'warning' : 'neutral'}">${escape(record[key])}</span>` : `<span class="${index === 0 ? 'cell-primary' : ''}">${escape(formatCell(key, record[key]))}</span>`}${index === 0 && (record.imageName || record.receiptName) ? '<span class="cell-secondary">첨부파일 포함</span>' : ''}</td>`).join('')}<td><div class="row-actions"><button class="icon-button" type="button" data-action="edit" data-id="${escape(record.id)}" data-testid="edit-${escape(record.id)}" aria-label="${escape(record.title || record.name)} 수정">${icon('edit')}</button><button class="icon-button danger" type="button" data-action="delete" data-id="${escape(record.id)}" data-testid="delete-${escape(record.id)}" aria-label="${escape(record.title || record.name)} 삭제">${icon('trash')}</button></div></td></tr>`).join('')}</tbody></table>${!records.length ? `<div class="empty-state"><div class="empty-icon">${icon(moduleIcon(state.kind))}</div><h3>${state.query ? '검색 결과가 없습니다' : `아직 등록된 ${config().singular}이 없습니다`}</h3><p>${state.query ? '다른 검색어로 다시 찾아보세요.' : '예시 데이터 채우기로 첫 번째 항목을 등록해 보세요.'}</p></div>` : ''}</div><div class="table-footer"><span>전체 ${number(state.records.length)}건${state.query ? ` · 검색 ${number(records.length)}건` : ''}</span><span>선택 ${number(state.selected.size)}건 · 이 브라우저의 데이터</span></div>`;
}

function recordsPanel() {
  return `<section class="panel records-panel" aria-labelledby="records-title"><div class="panel-header"><div class="section-heading"><h2 class="panel-title" id="records-title">등록된 ${config().singular}</h2><span class="count-badge">${number(state.records.length)}</span></div><div class="panel-tools"><button class="button secondary small" data-action="export-csv" data-testid="export-csv">${icon('download')}CSV 내보내기</button><button class="button secondary small" data-action="export-json" data-testid="export-json">${icon('download')}JSON 내보내기</button></div></div><div class="table-toolbar"><div class="search-box">${icon('search')}<input type="search" placeholder="${config().singular} 검색" aria-label="등록 목록 검색" value="${escape(state.query)}" data-testid="search-records"></div><div class="table-actions"><button class="button danger small" data-action="delete-selected" data-testid="delete-selected" ${!state.selected.size ? 'disabled' : ''}>${icon('trash')}선택 삭제<span id="selected-count">${state.selected.size ? ` (${state.selected.size})` : ''}</span></button></div></div><div id="records-content">${recordsTable()}</div></section>`;
}

function render() {
  workspace.setAttribute('aria-busy', 'false');
  for (const item of document.querySelectorAll('[data-module]')) {
    const active = item.dataset.module === state.kind;
    item.classList.toggle('active', active);
    item.setAttribute('data-testid', `nav-${item.dataset.module}`);
    if (active) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
  }
  document.title = `${config().label} · 워크폼`;
  workspace.innerHTML = `<div class="page-heading"><div><div class="eyebrow">업무 자동화 실습실 <span>/</span> ${escape(config().label)}</div><h1 class="page-title">${escape(config().label)}<span class="title-dot">.</span></h1><p class="page-description">${escape(config().description)}</p></div><div class="heading-actions"><button class="button secondary" data-action="import">${icon('upload')}데이터 가져오기</button><input type="file" id="import-file" data-testid="import-file" class="sr-only" accept=".csv,.tsv,.json,text/csv,application/json"></div></div>
  <section class="stats-grid" aria-label="등록 현황">${stats().map(([label, value, note, symbol]) => `<div class="stat-card"><div><span class="stat-label">${label}</span><strong class="stat-value">${value}</strong><span class="stat-note">${note}</span></div><div class="stat-icon">${icon(symbol)}</div></div>`).join('')}</section>
  <div class="workspace-grid"><section class="panel form-panel" aria-label="${escape(config().label)} 입력"><div class="mode-tabs" role="tablist" aria-label="입력 방식"><button class="mode-tab ${state.mode === 'single' ? 'active' : ''}" type="button" role="tab" aria-selected="${state.mode === 'single'}" data-action="mode-single" data-testid="mode-single">${icon('edit')}직접 입력</button><button class="mode-tab ${state.mode === 'bulk' ? 'active' : ''}" type="button" role="tab" aria-selected="${state.mode === 'bulk'}" data-action="mode-bulk" data-testid="mode-bulk">${icon('layers')}일괄 입력</button></div><div class="form-panel-body">${state.mode === 'single' ? singleForm() : bulkForm()}</div></section>${practiceCard()}</div>
  ${recordsPanel()}<div class="local-banner">${icon('shield')}<span>나만의 실습 공간입니다. 모든 변경은 이 브라우저에만 반영됩니다.</span><button class="button ghost small" data-action="storage-guide">저장 방식 알아보기 ${icon('arrow')}</button></div><footer class="page-footer"><span>워크폼 · 업무 자동화 실습실</span><span>매일의 반복을, 더 간단하게.</span></footer>`;
  updateConditionalFields();
}

function renderRecords() {
  document.querySelector('#records-content').innerHTML = recordsTable();
  const button = document.querySelector('[data-testid="delete-selected"]');
  button.disabled = !state.selected.size;
  document.querySelector('#selected-count').textContent = state.selected.size ? ` (${state.selected.size})` : '';
}

function readForm() {
  const form = document.querySelector('#record-form');
  if (!form) return state.draft;
  const result = { ...state.draft };
  const formData = new FormData(form);
  for (const field of config().fields) result[field.key] = field.key === 'equipment' ? formData.getAll('equipment').join(', ') : formData.get(field.key) ?? '';
  return result;
}

function updateConditionalFields() {
  if (state.kind !== 'expenses' || state.mode !== 'single') return;
  const category = document.querySelector('[name="category"]');
  const memo = document.querySelector('[name="memo"]');
  const required = category?.value === '기타';
  if (memo) {
    memo.required = required;
    memo.placeholder = required ? '기타 비용의 사용 사유를 입력해 주세요.' : '추가 설명을 입력해 주세요.';
    const label = memo.closest('.field').querySelector('label');
    label.innerHTML = `${escape(fieldLabel('memo'))} ${required ? '<span class="required">*</span>' : '<span class="optional">선택</span>'}`;
  }
}

function setErrors(errors) {
  document.querySelectorAll('.field-error').forEach(el => el.textContent = '');
  document.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  let first;
  for (const [key, message] of Object.entries(errors)) {
    const field = document.getElementById(`${state.kind}-${key}`);
    const target = document.getElementById(`${state.kind}-${key}-error`);
    if (target) target.textContent = message;
    if (field) { field.setAttribute('aria-invalid', 'true'); first ||= field; }
  }
  first?.focus();
  const result = document.querySelector('#form-result');
  result.innerHTML = Object.keys(errors).length ? '<div class="alert error" role="alert">입력값을 확인해 주세요. 표시된 항목을 수정한 뒤 다시 등록할 수 있습니다.</div>' : '';
}

async function submitForm(event) {
  event.preventDefault();
  if (state.busy || state.attachmentBusy) return;
  state.draft = readForm();
  const record = normalizeRecord(state.kind, state.draft);
  const checked = validateRecord(state.kind, record, state.records, state.editingId);
  setErrors(checked.errors);
  if (!checked.valid) return;
  const kind = state.kind;
  const editingId = state.editingId;
  state.busy = true;
  document.querySelector('[data-testid="submit-record"]').disabled = true;
  try {
    await saveRecords(kind, [record], editingId);
    if (kind !== state.kind) return;
    state.records = await readRecords();
    state.draft = {}; state.editingId = null;
    state.result = `${config().singular} ${editingId ? '수정' : '등록'} 내용을 이 브라우저에 저장했습니다.`;
    storageStatus();
    notify(state.result);
  } catch (error) {
    notify(storageError(error), 'error');
  } finally { state.busy = false; if (kind === state.kind) render(); }
}

function storageError(error) {
  if (error?.name === 'QuotaExceededError') return '브라우저 저장 공간이 부족합니다. 데이터를 내보낸 뒤 불필요한 첨부파일을 정리해 주세요.';
  return error?.message || '로컬 저장소에 접근하지 못했습니다. 브라우저 저장소 설정을 확인해 주세요.';
}

function parseInput(text) {
  const source = text.replace(/^\uFEFF/, '');
  const trimmed = source.trim();
  if (!trimmed) throw new Error('입력할 데이터가 없습니다. 예시를 채우거나 데이터를 붙여넣어 주세요.');
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    let parsed;
    try { parsed = JSON.parse(trimmed); } catch { throw new Error('JSON 문법을 확인해 주세요.'); }
    if (!parsed || typeof parsed !== 'object') throw new Error('JSON은 레코드 배열 또는 워크폼 백업 객체여야 합니다.');
    const backup = !Array.isArray(parsed);
    if (backup) {
      if (parsed.format !== 'workform' || parsed.version !== 1 || !STORE_NAMES.includes(parsed.module) || !Array.isArray(parsed.records)) throw new Error('지원하는 워크폼 JSON 파일이 아닙니다.');
      if (parsed.module !== state.kind) throw new Error(`이 파일은 ${MODULES[parsed.module].label} 데이터입니다. 해당 화면에서 가져와 주세요.`);
      parsed = parsed.records;
    }
    if (parsed.some(row => !row || typeof row !== 'object' || Array.isArray(row))) throw new Error('JSON의 각 항목은 필드 이름과 값을 가진 객체여야 합니다.');
    return { rows: parsed, backup };
  }
  return { rows: mapImportRows(state.kind, parseCSV(source).rows), backup: false };
}

async function previewBatch() {
  try {
    const { rows, backup } = parseInput(state.bulkText);
    if (!rows.length) throw new Error('입력할 데이터 행이 없습니다.');
    if (rows.length > 1000 && !backup) throw new Error('일반 입력은 최대 1,000행까지 지원합니다. 파일을 나누어 주세요. 워크폼 JSON 백업은 전체 복원을 지원합니다.');
    state.records = await readRecords();
    state.batch = prepareBatch(state.kind, rows, state.records);
    render();
    if (state.batch.errors.length) notify('오류가 있는 행을 수정해 주세요. 아직 저장되지 않았습니다.', 'error');
    else notify(`${number(rows.length)}행 검증 완료. 일괄 등록을 눌러 저장하세요.`);
  } catch (error) { state.batch = null; render(); notify(error.message, 'error'); }
}

async function saveBatch() {
  if (state.busy || !state.batch || state.batch.errors.length || !state.batch.total) return;
  const kind = state.kind;
  state.busy = true;
  render();
  try {
    const saved = await saveRecords(kind, state.batch.validRecords);
    state.records = await readRecords(kind);
    state.batch = null; state.bulkText = ''; state.selected.clear();
    notify(`${number(saved.length)}건을 이 브라우저에 일괄 저장했습니다.`);
    storageStatus();
  } catch (error) { state.batch = null; notify(storageError(error), 'error'); }
  finally { state.busy = false; render(); }
}

async function importFile(file) {
  if (!file) return;
  if (file.size > MAX_IMPORT_SIZE && !file.name.toLowerCase().endsWith('.json')) { notify('CSV·TSV 가져오기는 최대 12MB까지 지원합니다. 첨부를 포함한 백업은 JSON 파일로 가져와 주세요.', 'error'); return; }
  const kind = state.kind;
  try {
    const text = await file.text();
    if (kind !== state.kind) return;
    state.draft = readForm();
    state.bulkText = text; state.batch = null; state.mode = 'bulk';
    render();
    await previewBatch();
  } catch (error) { notify(error.message, 'error'); }
}

function download(contents, type, extension) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = `워크폼_${config().label.replaceAll(' ', '_')}_${today()}.${extension}`;
  document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportData(format) {
  try {
    const records = await readRecords();
    if (format === 'csv') download(serializeCSV(state.kind, records), 'text/csv;charset=utf-8', 'csv');
    else download(JSON.stringify({ format: 'workform', version: 1, module: state.kind, exportedAt: new Date().toISOString(), records }, null, 2), 'application/json;charset=utf-8', 'json');
    notify(`${number(records.length)}건을 ${format.toUpperCase()} 파일로 내보냈습니다.${format === 'csv' ? ' 첨부파일은 JSON 백업에 포함됩니다.' : ''}`);
  } catch (error) { notify(storageError(error), 'error'); }
}

function closeModal(answer = false) {
  document.querySelector('#modal-root').innerHTML = '';
  document.body.classList.remove('modal-open');
  modalResolver?.(answer); modalResolver = null;
  modalFocus?.focus();
}

function showModal(title, body, actions = '', wide = false) {
  modalFocus = document.activeElement;
  document.body.classList.add('modal-open');
  document.querySelector('#modal-root').innerHTML = `<div class="modal-backdrop"><section class="modal ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1"><div class="modal-header"><h2 id="modal-title">${escape(title)}</h2><button type="button" class="icon-button" aria-label="닫기" data-modal-close>${icon('close')}</button></div><div class="modal-body">${body}</div>${actions ? `<div class="modal-actions">${actions}</div>` : ''}</section></div>`;
  document.querySelector('.modal [data-modal-close]')?.focus();
}

function confirmDelete(count) {
  showModal('선택한 데이터를 삭제할까요?', `<div class="delete-confirm-icon">${icon('trash')}</div><p><strong>${escape(config().label)} ${number(count)}건</strong>을 이 브라우저의 로컬 저장소에서 삭제합니다.</p><p class="field-hint">필요한 데이터는 먼저 CSV·JSON으로 내보내 주세요.</p>`, '<button class="button secondary" data-modal-close>취소</button><button class="button danger" data-confirm data-testid="confirm-action">삭제하기</button>');
  return new Promise(resolve => { modalResolver = resolve; });
}

async function deleteItems(ids) {
  if (!ids.length || state.busy) return;
  state.draft = readForm();
  const kind = state.kind;
  if (!await confirmDelete(ids.length)) return;
  state.busy = true;
  try {
    await removeRecords(kind, ids);
    if (kind === state.kind) {
      state.records = await readRecords();
      ids.forEach(id => state.selected.delete(id));
      if (ids.includes(state.editingId)) { state.editingId = null; state.draft = {}; }
      state.batch = null;
      render();
    }
    notify(`${number(ids.length)}건을 이 브라우저에서 삭제했습니다.`);
  } catch (error) { notify(storageError(error), 'error'); }
  finally { state.busy = false; }
}

function showGuide(storageOnly = false) {
  const storage = `<section class="guide-section"><h3>데이터는 어디에 저장되나요?</h3><p>등록한 데이터와 첨부파일은 현재 브라우저의 IndexedDB에 저장됩니다. 데이터 입력·수정·가져오기·삭제는 모두 이 저장소에만 반영됩니다.</p><p>다른 기기나 브라우저에는 별도의 실습 공간이 만들어집니다. 같은 브라우저의 다른 탭에는 변경 사항이 반영됩니다. 브라우저 데이터를 지우면 저장 내용도 사라지므로 JSON 파일로 백업해 주세요.</p><p>CSV는 표 데이터를 옮길 때, JSON은 첨부파일을 포함해 백업할 때 사용하세요. 같은 상품 코드나 겹치는 회의 예약을 가져오면 검증 오류가 표시됩니다.</p><div class="alert info">회의실 충돌, 상품 코드 중복 검사는 각 사용자의 로컬 데이터 기준으로 동작합니다.</div></section>`;
  const code = `await page.getByTestId('nav-meetings').click();\nawait page.getByTestId('fill-example').click();\nawait page.getByTestId('submit-record').click();\nawait page.getByTestId('select-all').check();\nawait page.getByTestId('delete-selected').click();\nawait page.getByTestId('confirm-action').click();`;
  showModal(storageOnly ? '브라우저 로컬 저장 안내' : '브라우저 자동화 실습 가이드', `${!storageOnly ? `<section class="guide-section"><span class="practice-label">입력부터 삭제까지</span><h3>세 가지 업무로 자동화를 연습하세요</h3><div class="scenario-grid"><div class="scenario-card"><strong>01 · 회의실 예약</strong><p>날짜·시간 입력과 예약 충돌 검증</p></div><div class="scenario-card"><strong>02 · 제품 등록</strong><p>선택 목록·이미지 첨부와 중복 검증</p></div><div class="scenario-card"><strong>03 · 경비 정산</strong><p>조건부 필수값·영수증과 금액 계산</p></div></div></section><section class="guide-section"><h3>기본값과 예시 데이터</h3><p>기본값 채우기는 비어 있는 필드만 채웁니다. 예시 데이터 채우기는 폼 전체를 새로운 예시로 채우고, 일괄 입력의 예시 버튼은 3행을 채웁니다. 등록 버튼을 누르면 로컬 저장소에 반영됩니다.</p><h3>안정적인 자동화 선택자</h3><p>모든 주요 버튼과 입력 항목에 고정된 data-testid가 있습니다. Playwright에서 다음처럼 사용할 수 있습니다.</p><pre class="guide-code"><code>${escape(code)}</code></pre><p class="field-hint">입력 항목: field-업무키-필드키 · 업무키: meetings, products, expenses</p></section>` : ''}${storage}`, '<button class="button primary" data-modal-close>확인했어요</button>', true);
}

function defaults() {
  const example = getExampleRecords(state.kind, today())[0];
  if (state.kind === 'meetings') return { ...example, title: '팀 정기 회의', organizer: '김민수', date: today(), startTime: '09:00', endTime: '10:00', attendees: 4, notes: '' };
  if (state.kind === 'products') return { ...example, sku: 'PRACTICE-001', name: '예시 제품', category: '사무용품', price: 10000, stock: 10, status: '판매 중' };
  return { ...example, title: '업무 경비', claimant: '김민수', date: today(), category: '식비', amount: 12000, payment: '법인카드', memo: '' };
}

function uniqueExample() {
  const example = { ...getExampleRecords(state.kind, today())[0] };
  if (state.kind === 'products') {
    let index = 1;
    const base = example.sku;
    while (state.records.some(r => r.sku.toLowerCase() === example.sku.toLowerCase() && r.id !== state.editingId)) example.sku = `${base}-${++index}`;
  }
  if (state.kind === 'meetings') {
    let offset = 0;
    while (!validateRecord('meetings', example, state.records, state.editingId).valid && offset < 365) {
      const date = new Date(`${today()}T12:00:00`); date.setDate(date.getDate() + ++offset);
      example.date = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }
  }
  return example;
}

async function handleAction(action, target) {
  if (state.busy && !['guide', 'storage-guide'].includes(action)) return;
  switch (action) {
    case 'mode-single': case 'mode-bulk':
      state.draft = readForm(); state.mode = action === 'mode-single' ? 'single' : 'bulk'; render(); break;
    case 'fill-defaults': {
      const current = readForm();
      const base = defaults();
      for (const [key, value] of Object.entries(base)) if (current[key] === '' || current[key] == null) current[key] = value;
      state.draft = current; state.result = ''; render(); notify('비어 있는 입력 항목에 기본값을 채웠습니다.'); break;
    }
    case 'fill-example': state.draft = uniqueExample(); state.result = ''; render(); notify('예시 데이터를 채웠습니다. 등록을 눌러 저장하세요.'); break;
    case 'reset-form': state.draft = {}; state.editingId = null; state.result = ''; render(); break;
    case 'bulk-example': state.bulkText = serializeCSV(state.kind, getExampleRecords(state.kind, today())).replace(/^\uFEFF/, ''); state.batch = null; render(); break;
    case 'bulk-preview': await previewBatch(); break;
    case 'bulk-save': await saveBatch(); break;
    case 'import': document.querySelector('#import-file').click(); break;
    case 'export-csv': await exportData('csv'); break;
    case 'export-json': await exportData('json'); break;
    case 'delete': await deleteItems([target.dataset.id]); break;
    case 'delete-selected': await deleteItems([...state.selected]); break;
    case 'edit': {
      const record = state.records.find(r => r.id === target.dataset.id);
      if (!record) return;
      state.draft = { ...record }; state.editingId = record.id; state.mode = 'single'; state.result = ''; render();
      document.querySelector('#record-form input:not([type="checkbox"])')?.focus();
      document.querySelector('.form-panel').scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
    }
    case 'remove-attachment': {
      state.draft = readForm(); const key = state.kind === 'products' ? 'image' : 'receipt';
      delete state.draft[`${key}Data`]; delete state.draft[`${key}Name`]; render(); break;
    }
    case 'guide': showGuide(); break;
    case 'storage-guide': showGuide(true); break;
  }
}

async function loadAttachment(file) {
  if (!file) return;
  const kind = state.kind;
  const product = kind === 'products';
  const allowed = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', ...(!product ? ['application/pdf'] : [])];
  if (!allowed.includes(file.type) || file.size > (product ? 2 : 3) * 1024 * 1024) {
    notify(product ? '2MB 이하의 PNG·JPEG·GIF·WebP 이미지를 선택해 주세요.' : '3MB 이하의 이미지 또는 PDF를 선택해 주세요.', 'error');
    document.querySelector('#attachment-file').value = ''; return;
  }
  state.draft = readForm(); state.attachmentBusy = true;
  document.querySelector('[data-testid="submit-record"]').disabled = true;
  try {
    const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); });
    if (kind !== state.kind) return;
    state.draft = readForm();
    const key = product ? 'image' : 'receipt';
    state.draft[`${key}Data`] = data; state.draft[`${key}Name`] = file.name;
  } catch { notify('첨부파일을 읽지 못했습니다. 다시 선택해 주세요.', 'error'); }
  finally { state.attachmentBusy = false; if (kind === state.kind) render(); }
}

workspace.addEventListener('click', event => {
  const target = event.target.closest('[data-action]');
  if (!target || ['select-all', 'select-row'].includes(target.dataset.action)) return;
  void handleAction(target.dataset.action, target).catch(error => notify(storageError(error), 'error'));
});
workspace.addEventListener('submit', event => { if (event.target.id === 'record-form') void submitForm(event); });
workspace.addEventListener('keydown', event => {
  const tab = event.target.closest('[role="tab"]');
  if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const action = event.key === 'Home' ? 'mode-single' : event.key === 'End' ? 'mode-bulk' : state.mode === 'single' ? 'mode-bulk' : 'mode-single';
  void handleAction(action, tab).then(() => document.querySelector(`[data-testid="${action}"]`)?.focus());
});
workspace.addEventListener('input', event => {
  if (event.target.matches('[data-testid="search-records"]')) { state.query = event.target.value; renderRecords(); }
  if (event.target.matches('[data-testid="bulk-input"]')) {
    state.bulkText = event.target.value; state.batch = null;
    document.querySelector('#batch-result').innerHTML = '';
    document.querySelector('[data-testid="bulk-save"]').disabled = true;
  }
  if (event.target.name === 'category') updateConditionalFields();
});
workspace.addEventListener('change', event => {
  const target = event.target;
  if (target.dataset.action === 'select-row') {
    if (target.checked) state.selected.add(target.dataset.id); else state.selected.delete(target.dataset.id);
    renderRecords();
  }
  if (target.dataset.action === 'select-all') {
    for (const record of filteredRecords()) if (target.checked) state.selected.add(record.id); else state.selected.delete(record.id);
    renderRecords();
  }
  if (target.id === 'import-file') void importFile(target.files[0]);
  if (target.id === 'attachment-file') void loadAttachment(target.files[0]);
  if (target.name === 'category') updateConditionalFields();
});

document.querySelector('#modal-root').addEventListener('click', event => {
  if (event.target.closest('[data-modal-close]') || event.target.classList.contains('modal-backdrop')) closeModal();
  if (event.target.closest('[data-confirm]')) closeModal(true);
});
document.addEventListener('keydown', event => {
  const modal = document.querySelector('.modal');
  if (!modal) return;
  if (event.key === 'Escape') { event.preventDefault(); closeModal(); }
  if (event.key === 'Tab') {
    const focusable = [...modal.querySelectorAll('button, a[href], input, select, textarea, [tabindex="0"]')].filter(el => !el.disabled);
    const first = focusable[0]; const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }
});
for (const element of document.querySelectorAll('#guide-button, #guide-open, [data-guide]')) element.addEventListener('click', event => { event.preventDefault(); showGuide(); });
window.addEventListener('hashchange', async () => {
  const kind = location.hash.slice(1);
  if (!STORE_NAMES.includes(kind)) return;
  if (!database) return;
  if (state.busy || state.attachmentBusy) { history.replaceState(null, '', `#${state.kind}`); notify('저장 작업이 끝난 뒤 이동해 주세요.', 'error'); return; }
  state.kind = kind; state.mode = 'single'; state.draft = {}; state.editingId = null; state.result = '';
  state.selected.clear(); state.query = ''; state.bulkText = ''; state.batch = null;
  try { state.records = await readRecords(kind); render(); window.scrollTo(0, 0); }
  catch (error) { notify(storageError(error), 'error'); }
});
if (channel) channel.onmessage = async event => {
  if (event.data.kind !== state.kind || !database || state.busy) return;
  try {
    state.draft = readForm(); state.records = await readRecords();
    state.selected = new Set([...state.selected].filter(id => state.records.some(r => r.id === id)));
    state.batch = null; render(); notify('다른 탭에서 변경한 로컬 데이터를 반영했습니다.');
  } catch (error) { notify(storageError(error), 'error'); }
};

try {
  database = await openDatabase();
  state.records = await readRecords();
  render(); storageStatus();
} catch (error) {
  workspace.setAttribute('aria-busy', 'false');
  storageStatus('로컬 저장소 확인 필요', true);
  workspace.innerHTML = `<div class="panel storage-failure"><h1>브라우저 저장소를 열 수 없습니다</h1><p>${escape(storageError(error))}</p><p>브라우저의 사이트 데이터 저장을 허용한 뒤 새로고침해 주세요.</p><button class="button primary" onclick="location.reload()">다시 시도</button></div>`;
}
