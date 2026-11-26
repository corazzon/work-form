# 브라우저 자동화 실습 안내

워크폼은 실제 업무와 비슷한 입력·검증·조회 과정을 연습하기 위한 사이트입니다. 모든 데이터 변경은 현재 브라우저의 IndexedDB에 반영됩니다.

## 실습을 시작하기 전에

한 실습에서는 같은 브라우저 프로필과 같은 사이트 주소를 사용하세요. 로컬 주소와 배포 주소, 다른 브라우저 프로필은 각각 별도 저장소를 사용합니다. 기본값 채우기는 비어 있는 필드만 채우고, 예시 채우기는 현재 폼을 유효한 예시 한 건으로 채웁니다. 등록 버튼으로 저장 결과를 확인합니다. 일괄 삭제는 선택한 항목을 확인한 다음 실행합니다.

화면 요소를 찾을 때는 보이는 이름과 연결된 라벨을 우선 사용하세요. 반복 실행에서 이름으로 구별하기 어려운 요소는 `data-testid`를 사용할 수 있습니다. 시간 지연을 고정하기보다 오류 메시지, 행 표시, 성공 알림 등 화면 상태를 기다리는 방식이 좋습니다.

## 안정적으로 사용할 수 있는 선택자

| 기능 | `data-testid` |
| --- | --- |
| 회의실 예약으로 이동 | `nav-meetings` |
| 제품 등록으로 이동 | `nav-products` |
| 경비 정산으로 이동 | `nav-expenses` |
| 업무별 입력 폼 | `form-meetings`, `form-products`, `form-expenses` |
| 업무별 입력 필드 | `field-업무키-필드키` |
| 기본값 채우기 | `fill-defaults` |
| 예시 채우기 | `fill-example` |
| 한 건 저장 | `submit-record` |
| 직접 입력 모드 | `mode-single` |
| 일괄 입력 모드 | `mode-bulk` |
| 일괄 입력 영역 | `bulk-input` |
| 일괄 입력 예시 | `bulk-example` |
| 일괄 입력 검증 | `bulk-preview` |
| 일괄 저장 | `bulk-save` |
| 목록 검색 | `search-records` |
| 표시된 목록 전체 선택 | `select-all` |
| 선택 항목 삭제 | `delete-selected` |
| 가져올 파일 선택 | `import-file` |
| CSV 내보내기 | `export-csv` |
| JSON 내보내기 | `export-json` |
| 등록 행 | `record-레코드ID` |
| 행 수정 | `edit-레코드ID` |
| 행 삭제 | `delete-레코드ID` |
| 확인창에서 실행 | `confirm-action` |

레코드 ID는 저장할 때 생성됩니다. 수업용 코드에서 특정 ID를 고정하지 말고, 등록한 제목이나 상품명으로 행을 찾은 다음 그 행 안에서 수정·삭제 버튼을 선택하세요.

## 입력 필드와 파일 열

CSV와 일괄 입력에는 다음 필드 키를 사용할 수 있습니다. CSV의 첫 행은 열 이름이며, 화면에 표시되는 한국어 필드 이름도 지원합니다. 열 순서는 바꿀 수 있습니다.

### 회의실 예약 · `meetings`

| 필드 키 | 내용 |
| --- | --- |
| `title` | 회의 제목 |
| `organizer` | 예약자 |
| `room` | 소회의실 A, 소회의실 B, 대회의실 |
| `date` | 날짜, `YYYY-MM-DD` |
| `startTime` | 시작 시간, `HH:mm` |
| `endTime` | 종료 시간, `HH:mm` |
| `attendees` | 참석 인원, 양의 정수 |
| `equipment` | 필요한 장비 |
| `notes` | 추가 메모 |

```csv
title,organizer,room,date,startTime,endTime,attendees,equipment,notes
주간 업무 회의,김민수,소회의실 A,2026-12-01,10:00,11:00,5,화상회의 장비,주간 진행 사항 공유
기획 검토,이서연,소회의실 B,2026-12-01,14:00,15:00,3,모니터,초안 검토
```

같은 회의실에서 날짜와 시간이 겹치면 오류가 표시됩니다. 앞 회의의 종료 시간과 다음 회의의 시작 시간이 같은 경우에는 등록할 수 있습니다.

### 제품 등록 · `products`

| 필드 키 | 내용 |
| --- | --- |
| `sku` | 상품 코드 |
| `name` | 제품명 |
| `category` | 전자기기, 생활용품, 사무용품, 식품, 기타 |
| `price` | 가격, 0 이상의 정수 |
| `stock` | 재고, 0 이상의 정수 |
| `status` | 판매 중, 품절, 판매 중지 |
| `description` | 제품 설명 |

```csv
sku,name,category,price,stock,status,description
OFFICE-001,업무용 노트,사무용품,4500,30,판매 중,줄 노트
OFFICE-002,데스크 정리함,사무용품,12000,12,판매 중,책상 위 소품 보관
```

상품 코드는 대소문자를 구분하지 않고 중복을 검사합니다. 숫자에 천 단위 쉼표를 넣지 않으면 파일 작성과 자동화가 간단해집니다.

### 경비 정산 · `expenses`

| 필드 키 | 내용 |
| --- | --- |
| `title` | 지출 제목 |
| `claimant` | 신청자 |
| `date` | 사용일, `YYYY-MM-DD` |
| `category` | 교통비, 식비, 숙박비, 비품비, 기타 |
| `amount` | 금액, 양의 정수 |
| `payment` | 법인카드, 개인카드, 현금 |
| `receiptNumber` | 영수증 번호 |
| `memo` | 사용 목적·메모 |

```csv
title,claimant,date,category,amount,payment,receiptNumber,memo
거래처 방문 교통비,김민수,2026-12-01,교통비,18000,법인카드,R-001,거래처 방문
교육 자료 출력,이서연,2026-12-01,기타,8000,개인카드,R-002,실습 교재 출력
```

경비 종류가 기타이면 메모를 입력해야 합니다.

## CSV와 JSON 사용

- CSV는 UTF-8을 사용합니다. 내보낸 파일에는 한글을 인식하기 위한 BOM이 포함됩니다.
- 쉼표, 줄바꿈, 큰따옴표가 들어간 값은 CSV 따옴표 규칙에 따라 처리됩니다.
- 표에서 복사한 탭 구분 내용도 일괄 입력에 사용할 수 있습니다.
- 일괄 입력은 저장 전에 모든 행을 검증합니다. 오류가 있으면 표시된 행을 수정한 뒤 다시 검증하세요.
- 가져온 내용도 필수값·중복·업무 규칙을 검사합니다. 현재 저장된 데이터와 충돌하는 행은 오류로 표시됩니다.
- 일반 일괄 입력과 일반 JSON 배열은 한 번에 최대 1,000행을 지원합니다. CSV·TSV 파일은 최대 12MB까지 가져올 수 있습니다.
- 사이트에서 내보낸 워크폼 JSON 백업은 전체 데이터를 복원할 수 있도록 행 수와 파일 크기 제한을 적용하지 않습니다. 필수값·첨부파일·중복·충돌 검사는 다른 가져오기와 동일하게 수행합니다.
- JSON은 사이트에서 내보낸 형식을 그대로 백업·복원하는 데 사용하세요. 첨부파일이 있는 데이터는 JSON으로 보관하면 편리합니다. CSV에는 첨부파일이 포함되지 않습니다.
- 스프레드시트에서 수식으로 실행될 수 있는 CSV 값은 내보낼 때 문자로 취급하도록 보호합니다.

JSON은 화면별 데이터를 아래 구조로 내보냅니다. 가져올 때는 이 구조 또는 레코드 배열 자체를 사용할 수 있습니다. `module`은 현재 화면과 일치해야 합니다.

```json
{
  "format": "workform",
  "version": 1,
  "module": "products",
  "exportedAt": "2026-12-01T00:00:00.000Z",
  "records": [
    {
      "sku": "CLASS-001",
      "name": "실습용 노트",
      "category": "사무용품",
      "price": 4500,
      "stock": 20,
      "status": "판매 중",
      "description": "수업용 예시 제품"
    }
  ]
}
```

제품 이미지와 경비 영수증은 선택적으로 첨부할 수 있습니다. 제품 이미지는 2MB 이하의 PNG·JPEG·GIF·WebP, 경비 영수증은 3MB 이하의 같은 이미지 형식 또는 PDF를 지원합니다. JSON 백업에는 파일의 이름과 데이터 URL이 함께 포함됩니다.

## 실습 시나리오

| 단계 | 실습 | 확인할 결과 |
| --- | --- | --- |
| 1 | 기본값 채우기 후 필수값을 완성해 등록 | 목록에 한 행이 추가됨 |
| 2 | 같은 상품 코드로 다시 등록 | 상품 코드 필드에 중복 오류 표시 |
| 3 | 같은 회의실의 겹치는 시간으로 예약 | 시간 충돌 오류 표시 |
| 4 | 경비 종류를 기타로 바꾸고 메모를 비움 | 메모 입력 요구 |
| 5 | 여러 행을 붙여넣고 검증 | 전체 행 수와 오류 행 확인 |
| 6 | CSV 내보내기 후 다른 브라우저에 가져오기 | 각 브라우저에 독립적으로 데이터 저장 |
| 7 | 검색 결과를 선택하고 일괄 삭제 | 선택한 로컬 데이터만 삭제됨 |
| 8 | 데이터 등록 후 새로고침 | 같은 출처의 저장 내용 유지 |

## 브라우저 자동화 코드 예시

이 저장소에는 Playwright 브라우저 테스트가 포함되어 있습니다. 다음 명령으로 개발 의존성과 Chromium을 설치한 뒤 실행합니다.

```sh
npm ci
npx playwright install chromium
npm run test:e2e
```

테스트는 로컬 서버를 자동 실행합니다. 개발 서버가 이미 실행 중이면 재사용합니다. 테스트마다 분리된 브라우저 환경을 사용하므로 수업 전에 직접 입력한 데이터와 구분해 검증할 수 있습니다.

등록·조회·수정·삭제, 기존 입력을 유지하는 기본값 채우기, 예약 충돌, CSV·JSON과 첨부파일 왕복, 선택 항목 일괄 삭제, 브라우저별 로컬 데이터 격리, 외부 전송 여부, 모바일 화면을 확인합니다.

다음은 별도 수업용 코드를 작성할 때 활용할 수 있는 예시입니다.

```js
await page.goto('http://127.0.0.1:4173/#products');
await page.getByTestId('field-products-sku').fill('CLASS-001');
await page.getByTestId('field-products-name').fill('실습용 노트');
await page.getByTestId('field-products-category').selectOption('사무용품');
await page.getByTestId('field-products-price').fill('4500');
await page.getByTestId('field-products-stock').fill('20');
await page.getByTestId('field-products-status').selectOption('판매 중');
await page.getByTestId('submit-record').click();
await page.getByRole('row').filter({ hasText: 'CLASS-001' }).waitFor();
```

다운로드 실습에서는 다운로드 이벤트를 먼저 기다리고 내보내기 버튼을 누릅니다.

```js
const downloadPromise = page.waitForEvent('download');
await page.getByTestId('export-json').click();
const download = await downloadPromise;
await download.saveAs('제품-백업.json');
```
