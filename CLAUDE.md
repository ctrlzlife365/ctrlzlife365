# CLAUDE.md

이 파일은 이 저장소에서 작업하는 Claude Code(claude.ai/code)를 위한 안내 문서입니다.

## 명령어

- 계산기(정적+동적) 의존성 설치: `npm install`
- 계산기 서버 실행: `npm start` (또는 `node server.js`) — `http://localhost:3000` (또는 `$PORT`)에서 서비스됩니다
- Todo 앱 의존성 설치 및 실행: `cd todo && npm install && npm start` — `http://localhost:3001` (또는 `$TODO_PORT`/`$PORT`)에서 서비스됩니다

이 저장소에는 빌드 단계, 린터, 테스트 스위트가 별도로 구성되어 있지 않습니다.

## 아키텍처

이 저장소에는 **서로 코드를 공유하지 않는 세 개의 독립적인 앱**이 존재하며, 모두 한국어(`lang="ko"`)로 되어 있습니다: 계산기 UI의 두 가지 구현체, 그리고 별도의 할 일 관리(Todo) 앱입니다.

1. **정적(static) 계산기** — 저장소 루트의 `index.html`, `script.js`, `style.css`. 순수 클라이언트 사이드 연산이며, 기록(history) 기능이나 백엔드 호출이 없습니다. 독립적인 정적 사이트입니다.
2. **동적(dynamic) 계산기** — `dynamic/index.html`, `dynamic/script.js`, `dynamic/style.css`이며, `server.js`(Express)가 서빙합니다. 연산은 서버 사이드에서 처리되며, 프론트엔드는 입력 상태만 관리하다가 `=` 입력 시 `/api/calculate`를 호출합니다. 계산 기록을 보여주는 히스토리 패널도 포함되어 있습니다.
3. **할 일 관리(Todo) 앱** — `todo/` 디렉토리 전체가 자기완결적인 별도 앱입니다. 자세한 내용은 아래 [Todo 앱](#todo-앱-todo) 절 참고.

두 버전은 **코드를 공유하지 않습니다** — 각각 자체적인 계산기 상태 머신(`firstOperand`/`operator`/`currentInput`/`awaitingSecondOperand`)을 갖고 있습니다. 계산기 로직 버그를 수정할 때는 그 버그가 한쪽 구현에만 해당하는지, 양쪽 모두에 해당하는지 확인해야 합니다.

### 서버 (`server.js`)

- Express 앱이며, 정적 파일은 저장소 루트가 아니라 `dynamic/` 디렉토리에서 서빙됩니다.
- `POST /api/calculate` — 요청 본문은 `{ a: number, b: number, operator: "add"|"subtract"|"multiply"|"divide" }` 형식입니다. 결과를 계산하고, 히스토리 맨 앞에 항목을 추가한 뒤 저장하고, `{ result, history }`를 반환합니다. 0으로 나누기 또는 잘못된 요청 본문은 `400`을 반환합니다.
- `GET /api/history` — 저장된 히스토리 배열을 반환합니다.
- `DELETE /api/history` — 히스토리를 초기화합니다.
- 히스토리는 `data/history.json`에 JSON 형태로 저장됩니다(필요 시 자동 생성되며, 최근 50개 항목까지만 최신순으로 유지됩니다). 이 파일은 `.gitignore`에 포함되어 있으므로 `data/`는 소스 코드가 아니라 런타임 상태로 취급해야 합니다.

### 프론트엔드 상태 머신 (양쪽 버전 공통)

두 `script.js` 파일 모두 동일한 계산기 흐름을 구현합니다. 숫자/소수점 입력은 문자열인 `currentInput`에 누적되고, 연산자를 누르면 `currentInput`을 `firstOperand`에 확정한 뒤 두 번째 피연산자 입력을 기다립니다(`awaitingSecondOperand`). `=` 또는 Enter를 누르면 계산이 실행됩니다. 동적 버전의 `handleEquals`는 비동기 함수로(`/api/calculate` fetch를 await), 요청이 진행되는 동안 equals 버튼을 비활성화하고 상태 메시지(`#status`)를 표시합니다. 연산자가 연속으로 입력되는 경우(예: `5 + 3 +`)에는 다음 연산자를 적용하기 전에 암묵적으로 `handleEquals`가 먼저 호출됩니다.

### Todo 앱 (`todo/`)

계산기와 완전히 분리된 자기완결적 앱입니다. 자체 `package.json`/`node_modules`를 가지며, 계산기의 `server.js`와 동일한 아키텍처 패턴(Express + JSON 파일 영속성, 프레임워크 없는 순수 HTML/CSS/JS)을 따르지만 코드는 공유하지 않습니다.

- `todo/server.js` — 포트는 `process.env.TODO_PORT || process.env.PORT || 3001`로 결정되며, 계산기 서버(3000)와 동시에 실행할 수 있도록 기본값을 다르게 잡았습니다. 정적 파일은 `todo/public/`에서 서빙됩니다.
- 데이터 모델: `{ id, title, category("업무"|"개인"|"공부"|"기타"), priority("low"|"medium"|"high"), dueDate(YYYY-MM-DD|null), completed, order, createdAt }`
- API:
  - `GET /api/tasks` — order순 정렬 반환
  - `POST /api/tasks` — title 필수, category/priority는 화이트리스트 검증(미지정 시 기본값), dueDate 형식 검증. `completed`(기본 false)도 optional로 허용 — 프론트엔드의 삭제 실행취소(undo)가 완료 상태를 복원할 때 사용합니다.
  - `DELETE /api/tasks/completed` — 완료된 항목 일괄 삭제. **`DELETE /api/tasks/:id`보다 먼저 라우트가 등록되어 있어야 합니다** (그렇지 않으면 Express가 "completed"를 `:id`로 오인식합니다).
  - `POST /api/tasks/reorder` — `{ order: string[] }`로 전체 순서 재배정
  - `PATCH /api/tasks/:id` — 부분 업데이트, 404 처리
  - `DELETE /api/tasks/:id` — 삭제, 삭제된 task를 반환(프론트엔드 undo용)
- `todo/data/tasks.json`은 런타임 상태이며 필요 시 자동 생성됩니다. 루트 `.gitignore`의 `data/` 규칙이 슬래시 없이 작성되어 있어 저장소 어디의 `data/` 디렉토리든 매칭되므로 별도 gitignore 설정 없이 이미 커버됩니다.
- 프론트엔드(`todo/public/app.js`)는 매번 `state.tasks` 전체를 다시 렌더링하는 단순한 방식이며(DOM diff 없음), 체크박스 토글·삭제는 낙관적 업데이트 후 서버 응답으로 재동기화합니다. 드래그앤드롭 순서 변경은 네이티브 HTML5 DnD로 구현되어 있고, **검색/상태/카테고리 필터가 모두 초기값("전체")일 때만 활성화**됩니다 — 필터가 걸린 상태에서는 화면에 보이는 목록이 전체 순서와 일치하지 않기 때문입니다.

## 배포

`render.yaml`은 Render.com 블루프린트를 정의하며, 서로 독립적인 두 개의 웹 서비스를 배포합니다.

- `calculator-dynamic` — 저장소 루트에서 `npm install` + `node server.js`로 **동적(Express) 계산기**를 실행합니다.
- `todo-app` — `rootDir: todo`로 지정되어 `todo/` 디렉토리를 빌드/실행 컨텍스트로 사용하며, 그 안에서 `npm install` + `node server.js`로 **Todo 앱**을 실행합니다. Render가 자동 주입하는 `PORT` 환경변수를 그대로 사용합니다(`todo/server.js`의 `process.env.TODO_PORT || process.env.PORT || 3001` 순서).

두 서비스는 별도의 URL로 배포되며 서로 영향을 주지 않습니다.
