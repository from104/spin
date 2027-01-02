# AGENTS.md

이 저장소에서 일하는 에이전트가 지켜야 할 규칙 가운데, 특정 파일 하나에 딸리지 않는 저장소
공통 규칙을 모은다. **코드 규율은 각 파일 머리말 주석이 정본**이고, 이 문서는 파일들에 흩어진
관행을 귀납한 것이다. 2026-09-04 기현 지시: *"지금까지의 코딩 스타일, 관행 등을 분석 후
AGENTS.md 에 기록하여 일관된 결과물 나오게"* — 아래 §1~§9 는 실제 트리(`.ts`/`.tsx` 592개,
커밋 460여 개)에서 센 것이지 바람이 아니다.

이 문서가 자라는 법: 절 제목에 `(YYYY-MM-DD 기현 지시)` 를 달고, 지시 원문을 인용 블록으로
앞세우고, 근거와 금지·허용 목록을 적는다. **규칙은 그 규칙을 처음 적용한 커밋과 같은 커밋에서
넣는다** — 규칙만 따로 커밋하지 않는다.

## 작업 규칙 (2027-01-03 기현 지시)

> * 로컬 폴더에서 작업하고, 병합하면 로컬도 바로 최신으로 맞춘다.
> * 내 작업에는 PR을 만들지 않는다. 내가 승인하면 개발 가지에 병합하고 푸시한다.
> * 빌드는 이어서 하고, 시험은 바뀐 곳에 걸리는 것만 돌린다. 전체 CI는 릴리스 직전에만 돌린다.
> * 커밋 전에 다른 AI 모델로 검증한다.
> * 설치, 삭제, 공개, 릴리스는 내가 그 일을 직접 말했을 때만 한다.
> * 비밀 열쇠, 암호, 개인정보는 저장소, 로그, 대화에 남기지 않는다.

"나"는 저장소 주인 기현, 개발 가지는 `devel` 이다. 외부 기여자의 PR 절차는 `CONTRIBUTING.md` 그대로다.
`CLAUDE.md` 는 이 문서를 불러오기만 한다. 규칙은 여기 한 곳에서만 고친다.

아래 절과 어긋나면 나중에 나온 이 절을 따른다. 지금 어긋나는 곳:

- §6 "전체 `npm test` 는 커밋 직전 한 번", §7·「E2E 시나리오 규칙」의 전체 통과 수를 적는 커밋 끝줄:
  커밋 전에는 걸리는 시험만 돌리고, 끝줄에는 실제로 돌린 범위를 적는다.
- §7 "push 는 명시적 지시가 있을 때만": 병합 승인에는 그 병합의 푸시가 들어 있다. 그 밖의 push 는 그대로다.
- 머리말 "규칙만 따로 커밋하지 않는다", §7 "문서만 따로 커밋하지 않는다": 기현이 규칙 자체를 지시한 커밋은 예외다.

## 0. 정본 지도 — 어디를 먼저 읽나

| 알고 싶은 것 | 정본 |
|---|---|
| 앞으로 할 일 | `ROADMAP.md` |
| 요구사항·숫자 | `docs/REQUIREMENTS.md` (숫자는 `src/test/docsMatchCode.test.ts` 가 지킨다) |
| 좌표·상수·시그니처·파일 소유권·색 토큰·접근성 계약 | `docs/DESIGN.md` §0 읽는 법 → §0.1 정정 색인 → §2 상수표 → §2.8 색 토큰 → §3 데이터 모델 |
| 깨져도 되는 테스트 · 절대 안 되는 단언 | `docs/FALSIFICATION-BASELINE.md` §1·§3·§4 |
| 실기에서 볼 것 | `docs/FIELD-TEST.md`, 각 계획서의 「실기 확인」 절 |
| 기능 하나의 설계·결정·착수 순서 | `docs/PLAN-<주제>.md` |
| 안드로이드 셸·빌드·서명·플랫폼 분기 | `docs/PLAN-ANDROID.md` (상위 정본은 `ROADMAP.md` §0.7) |
| 규칙 조문 | `docs/RULES-FIPFA-2025.md` (+ `.en.md`) |
| 단위·각도·색·id·단축키 | `src/core/*` |
| 저장소 규율 3개(주석은 테스트가 확인 / 좁혀 돌리기 / 뒤집은 결정은 근거를 남긴다) | `docs/DEVELOPMENT.md` §1 |
| 프로젝트 개요·설계 서사 | `docs/OVERVIEW.md` (공개 독자용 요약은 `README.md`) |
| 외부 기여자 절차 | `CONTRIBUTING.md` (이 문서가 그 정본이고 CONTRIBUTING 은 요약이다) |

읽는 순서를 하나만 고른다면 `src/core/constants.ts` → `src/model/court.ts` → `src/render/CourtStage.tsx`.

## 1. 코드 관행

### 1.1 파일 머리말 주석 — 전 파일 (94%)

- 모든 소스·테스트 파일은 **1행부터 `//` 주석**으로 시작한다. 중앙값 7줄. 담는 것은 "무엇을
  하는가"가 아니라 **왜 이 파일이 존재하는가, 무엇을 하면 안 되는가**다.
- 계획서 절 번호(`§6.2`), 지시 인용(`(2026-08-27 기현 지시: *"…"*)`), 심사관 번호(`심사관 1 [치명]
  2번`), 관련 문서 경로를 적는다. 인용문은 이탤릭 큰따옴표 `*"…"*`.
- `⚠️` 는 **깨면 안 되는 계약**에만 붙인다. 장식으로 쓰지 않는다.
- 긴 머리말은 `// ── 제목 ──────` 구획선으로 나눈다. 예: `src/render/renderPaths.ts`,
  `src/render/objects/GoalPost.tsx`, `src/core/keymap.ts`.

### 1.2 인라인 근거 주석

- 값·분기·순서가 "왜 그런지" 자명하지 않으면 그 줄 옆에 한 줄 근거를 단다(`// ★ index 가 아니라 id`).
- **근거는 일반 원리로 쓴다.** 한 사람의 입력장치("발 마우스는 흔들리므로")로 대지 않는다 —
  "누른 채 미세하게 흔들리는 입력이 흔하므로", "표적이 움직이면 공간 기억이 깨진다"로 쓴다
  (2026-08-15 기현 지시: *"발 마우스 타령은 그만, 범용 앱을 만들고 있다."*). 접근성 규율 자체는
  그대로다 — 바뀌는 것은 누구를 위한 것이라고 쓰느냐뿐이다. 주석·커밋·CHANGELOG 전부에 적용된다.
- 사고 기록을 지우지 않는다. 정의가 네 곳에 흩어져 도움말과 어긋났던 일이 `src/core/keymap.ts`
  머리말에, 좌표 리터럴 사고가 `docsMatchCode.test.ts` 머리말에 남아 있는 식이다.

### 1.3 TypeScript

- 상대 import 에 **`.ts`/`.tsx` 확장자를 붙인다**(`allowImportingTsExtensions` + `verbatimModuleSyntax`).
  예외는 `?raw` 쿼리뿐.
- `import type` 은 별도 줄. `enum` 은 쓰지 않는다 — 문자열 유니언 + `as const` 배열
  (`RENDER_PATH_IDS = [...] as const`).
- 배열 속성은 `readonly`. 객체 모양은 `export interface`, 유니언·별칭은 `export type`.
- `export default` 는 앱 진입점(`App.tsx`) 하나뿐. 나머지는 named export.
- non-null `!` 는 테스트에서는 자유, 제품 코드에서는 절제한다.
- `tsconfig.app.json` 이 `noUnusedLocals`·`noUnusedParameters`·`noFallthroughCasesInSwitch`·
  `erasableSyntaxOnly` 를 켠다 — 안 쓰는 것은 컴파일 에러다.

### 1.4 React

- 컴포넌트는 예외 없이 `export function Name()`. 훅은 `useX.ts` 로 파일을 나눈다.
- **스타일은 인라인 `style={{}}` 이 기본.** CSS 파일 7개(`src/index.css`,
  `src/styles/{tokens,contrast,a11y,appShell,print,fonts}.css`)는 토큰·접근성·인쇄 같은 전역만 맡는다.
- 색은 리터럴을 쓰지 않고 `var(--…)` 토큰만 쓴다. 정의처 `src/styles/tokens.css`. 토큰은
  **추가만 한다**(DESIGN §2.8). `--border-strong` 은 테두리 토큰이지 굵은 선이 아니다 — 뜻이 있는
  선은 `--muted`, 후광은 `--panel-2`(2026-09-03 도해 작업에서 배운 것, PLAN-RULES-9CARDS §11.5).
- **글자 크기는 rem, 표적·간격은 px.** 표적 크기는 `var(--hit)` 하나로만(기본 44, 큰 터치 56).
- 상태는 `store/<도메인>/XProvider.tsx` + `reducer.ts` + `actions.ts`(+ `history.ts`). 상태 훅과
  동작 훅을 가른다: `useEditorState`/`useEditorDispatch`, `useSettingsState`/`useSettingsActions`.
- 내비는 편집기 상태에 결합되지 않는다(`AppNavSegment` 도 StageTarget 을 모른다).

### 1.5 상태·모델

- 문서 종류마다 **스키마 상수 · migrate · validate** 3종 세트(`CURRENT_DRILL_SCHEMA`,
  `src/model/migrate.ts`, `src/model/validate.ts`; 세션·로스터도 같은 꼴). 마이그레이션 체인의
  마지막 `to` 는 스키마 상수와 같아야 하고, 데이터가 실제로 안 변하는 상승은 `⚠️ 적을 참말이 없는
  상승이다` 로 표시한다. 옛 기기가 새 문서를 받으면 조용히 깨지지 않고 **거절**한다.
- 액션 타입은 대문자 스네이크 문자열 유니언(`'TOOL_SET'`, `'STEP_DUPLICATE'`).
- id 는 두 글자 접두 + 밑줄(`src/core/ids.ts`: `dr se st ch bl cn ar nt sh it ph pl fh`),
  `newId('ch')`/`isId(id,'fh')`. 새 접두를 고르면 왜 안 겹치는지 주석에 적는다.
- 불변 갱신은 스프레드 + `structuredClone`.
- 검증 한계(스텝당 획 40, 점 400 등)는 `validate.ts` 에만 둔다.

### 1.6 명명·배치

- 컴포넌트 파일 PascalCase, 로직·유틸 camelCase, 상수 대문자 스네이크.
- 테스트는 대상과 같은 이름 + `.test`. 관점이 갈리면 `X.facet.test.tsx`(`CourtStage.framePan`,
  `AppShell.wiring`, `hitTest.contract`).
- `src/{app,core,model,store,render,physics,features,ui,i18n,styles,storage,sync,seo,test,assets}`.
  `features/*` 는 화면 단위, `ui/` 는 화면 독립 위젯, `core/` 는 단위·각도·색·상수·id·단축키 정본.
- 문자열은 컴포넌트에 박지 않고 `src/i18n/{ko,en,ja}.ts` → `useT()`.

### 1.7 접근성 — 핵심 기능이다

- `aria-label` 과 `title` 을 **짝**으로, 둘 다 `t()` 를 거친다.
- 표적은 `--hit`. 코트 위 히트 반경도 그 값에 매단다(`src/render/hitRadius.ts`). 표적 예산(40개)을
  넘기지 않는다.
- 단축키는 `src/core/keymap.ts` 가 정본이고 배선·도움말이 거기서 나온다.
  `keymap.contract.test.ts` 가 일치를 묶는다.
- 고대비는 스위치 없이 `prefers-contrast`/`forced-colors` 미디어쿼리로만. `forced-colors` 블록에
  hex 를 두지 않는다.
- 모달은 `returnFocusRef` 로 여는 버튼에 초점을 돌려준다. 좁은 창에서 기능이 사라지면 안 된다
  (레일이 접혀도 언어·도움말·테마·버전은 헤더에 남는다).

## 2. 결정을 뒤집을 때 (docs/DEVELOPMENT.md §1 규율 3)

이 저장소는 결정의 근거를 코드 주석과 `DESIGN.md` 의 D-번호·R-번호 표에 쥐고 있다. 지시는 그
결정을 자주 뒤집는다. 뒤집을 때 세 가지를 한다.

1. **옛 근거를 지우지 않는다.** 원문을 그대로 두고 아래에
   `── ⚠️ 2026-08-13: 위 문단은 … 지시로 뒤집혔다 ──` 를 붙인다. 표본 `src/render/courtLines/HalfCourtLines.tsx`.
2. **전제가 언제 죽었는지 찾는다.** 옛 근거의 전제가 이미 소멸해 있으면 그 사실과 날짜를 함께 적는다.
3. **대가를 숫자로 적는다.** 무엇이 한 칸 밀리고 몇 px 줄었는지.

폐기(deprecate)도 같다 — 지우는 대신 왜 죽었는지를 남기고, 근거가 딴 파일에 있으면 그 파일이
바뀐 것을 아무도 모르므로 근거를 **쓰는 자리 옆**으로 옮긴다.

## 3. 정본 우선 — 두 벌 두지 않는다

- 규칙 사실의 정본은 `docs/RULES-FIPFA-2025.md`. 앱 상수(`src/features/rules/ruleConstants.ts`)는
  값마다 정본 줄 번호를 주석에 달고, **정본이 먼저 바뀌고 앱이 따른다.**
- 도해·컴포넌트에 치수를 리터럴로 적지 않는다. 상수에서 파생한다.
- 물리 상수(`src/core/constants.ts`)와 규정 상수(`ruleConstants.ts`)는 일부러 가른다 — 섞으면
  "이것도 계산에 들어가나"를 헷갈리게 한다.
- CHANGELOG 는 앱이 직접 파싱한다. REQUIREMENTS 의 숫자는 테스트가 텍스트로 읽어 대조한다.
  **검사표에 손으로 적은 숫자를 넣지 마라** — 그 파일이 다음 드리프트의 발원지가 된다.
- 파생시킬 코드 상수가 없는 도메인(사람이 쓴 두 텍스트)만 `CORE_FACTS` 토큰 대조 같은 예외를
  쓰고, 예외 사유를 머리말에 적는다.

## 4. i18n

- `src/i18n/ko.ts` 가 키의 단일 출처(`DictKey = keyof typeof ko`). `en.ts`·`ja.ts` 는
  `Record<DictKey,string>` 이라 키 하나가 빠지면 컴파일 에러다 — 세 파일을 **같은 커밋**에서 갱신한다.
- 키는 `'화면영역.요소'` 점 표기 평면 구조. 치환은 `{{var}}`, 호출은 `t('key', { var })`.
- **파일-당-로케일** 갈래: `ruleTopics.ts/.en.ts/.ja.ts`, `ruleContent.*`, `figures/text.ts`,
  `CHANGELOG.md/.en.md/.ja.md`, `docs/RULES-FIPFA-2025.md/.en.md`. 그림의 부품인 문자열은 그림
  코드 옆에서 함께 봐야 하기 때문이다.
- 도해 다국어에서 `aria-label` 누락이 최악이다(화면은 영어인데 읽어 주는 말이 한국어). 소스 grep
  은 이걸 못 잡는다 — **렌더 결과를 DOM 에서 재는** 검사(`figures/figureLocale.test.tsx`)로 잡는다.
- 화면·버튼 이름은 대괄호 `[규칙]`. 번역본에서는 그 언어의 실제 UI 문자열(`[Rules]`/`[ルール]`).
- 영어·일본어 라벨은 한국어보다 길다 — 도해·버튼 폭은 셋 다 실기에서 본다.

## 5. 콘텐츠 — 시연은 편집기로 만든다 (2026-08-23 기현 판정)

> *"네가 만든 규칙 내 시연은 미묘하게 조악하다. 다 내가 만들거다."*

- 체어·공 위치, 스텝 이동, 타이밍 같은 연출 콘텐츠는 **손코딩하지 않는다.** 기현님이 드릴
  편집기로 만들고, 에이전트는 export JSON 을 저장소에 앉히는 파이프라인만 맡는다.
- 옮길 때 좌표를 손으로 적지 않는다 — `scripts/import-rule-scene.mjs` 가 `.scene.ts` 를 통째로
  찍는다. 찍힌 파일을 손으로 고치지 않는다(`--check` 드리프트 탐지가 영구 불일치로 죽는다).
  값을 갈아야 하면 찍는 단계(`--situation` 등)에서 갈고 무엇을 갈았는지 적는다.
- 도해는 `src/features/rules/figures/` 아래 컴포넌트 1개 = 도해 1개, 공용 부품 `FigureCard`·
  `Callout`·`Verdict`, 식별자는 `ids.ts`. 카드당 도해는 3개까지.
- 시드 드릴·초안 문서는 제목에 승인 상태를 적는다(`SEED-DRILLS-DRAFT.md` — "기현님 승인 대기").
  - ⚠️ 2026-09-06: 이 줄이 가리키던 초안은 아래 문단의 지시로 폐기됐다(문서 삭제). **승인 대기라는
    상태 자체가 사라졌다** — 시드는 이제 승인받을 별도 콘텐츠가 아니라 규칙 화면 장면의 사본이다.
    다른 초안 문서에 승인 상태를 적는 관행은 그대로 산다.
- **명시적 예외 — UI 크롬 애니메이션은 코드로 만든다**(2026-09-04, `docs/PLAN-0-6-3-LOADER-NOTICE.md`
  결정 34). 화면 로더 마크·트레이 드롭인·카드 등장처럼 **코트 위 장면이 아닌** 움직임은 드릴
  편집기로 만들 수 없다 — 편집기의 어휘는 코트·체어·공·스텝뿐이라 크롬을 표현할 말이 없다.
  이 예외는 좌표·타이밍을 손으로 적어도 된다는 뜻이고, 대신 값의 정본을 한 곳에 모아 둔다
  (상수는 `src/app/loader/appLoaderTiming.ts`, 백분율은 `src/styles/a11y.css` 의 `@keyframes`,
  타임라인 표는 계획서). 코트 위에서 벌어지는 일은 예외 없이 위 규칙대로 편집기로 만든다.

**첫 실행 시드의 정본은 규칙 화면 장면 목록 하나다** (2026-09-06 기현 지시: *"첫 실행시 기본
저장되어있는 드릴을 규칙에 있는 드릴로 교체 (앞으로 쭉 그 정책 유지"*). 심는 드릴은
`RULE_SCENE_IDS` 에서만 나온다 — 규칙에 장면을 넣으면 시드에도 들어가고, 빼면 시드에서도
빠진다. 시드 전용 드릴 목록도, 시드 전용 손코딩도 앞으로 없다(이 절의 연장이다: 시드도 코트 위
장면이므로 편집기로 만든 것만 심는다). 심는 **id 와 시각은 고정**한다 — 기기마다 새 id 를
발급하면 동기화 뒤 기기 수만큼 사본이 생기고, 심는 시각이 매번 새로우면 LWW 가 다른 기기에서
고친 것·지운 것을 시드로 덮어쓴다. 이미 쓰던 기기(`prefs.seeded` 도장이 찍힌)에는 **소급하지
않는다** — 재시드 장치를 만들지 않는다. 정본은 `docs/PLAN-SEED-FROM-RULES.md`.

## 6. 작업 절차 — 검증

- 평소에는 좁혀서 돈다: `npm run test:rel <파일>`(2~5초), `npm run lint:rel`. 전체 `npm test`·
  `npm run lint` 는 **커밋 직전 한 번.** 타입체크는 **`npm run typecheck`** 만 — `npx tsc --noEmit -p .`
  은 루트 tsconfig 이 references 뿐이라 0개를 검사하고 조용히 exit 0 이다.
- 저장소에 스크립트가 있으면 도구를 직접 부르지 않는다. 새 스크립트를 넣으면 `package.json` 에
  짝이 되는 `_comment:<script>` 키를 함께 넣는다.
- 오랜 린트 경고(약 40건, 거의 `only-export-components`)는 고칠 계획이 없다. 전체 린트에 새 경고가
  묻히므로 `lint:rel` 로 방금 만든 것을 본다. 빈 목록으로 `oxlint` 를 부르면 전체가 돈다.
- 새 단언은 **돌연변이**(구현을 일부러 망가뜨려 빨간불 확인)로 값을 증명한 뒤 남기고, 커밋 본문에
  "돌연변이 N건으로 실효 확인"이라 적는다.
- 전체 스위트가 부하에 약하다. 실패 집합이 회차마다 바뀌면 회귀가 아니라 경쟁이다 — 잔여
  헤드리스 크롬·vitest 프로세스를 pid 로 죽이고(`pkill -f` 는 셸 자신을 죽인다) 단독으로 재확인한다.
- **인위적 최소 표시 시간은 테스트 환경에서 0 이다**(`import.meta.env.MODE === 'test'`, 2026-09-04,
  `docs/PLAN-0-6-3-LOADER-NOTICE.md` 결정 34). 화면 로더처럼 일부러 기다리게 하는 장치는 판정
  함수 한 곳(`loaderMinMs()`)에서 0 으로 접히므로 **기존 렌더 테스트가 fake timer 를 몰라도
  그대로 통과한다.** 대가는 배송 경로가 사각지대가 되는 것이라, 그 스위치를 끄고 실제 경로를
  도는 파일을 하나 둔다 — `src/app/loader/appLoader.test.tsx` 가 `vi.stubEnv('MODE','production')`
  으로 그 자격을 산다. 새 지연을 넣는 사람은 둘을 같이 넣는다: 0 스위치와, 그 스위치를 끄는 테스트.
- **jsdom 이 못 재는 것은 실기로 간다**(`getBoundingClientRect` 가 전부 0). 화면에 보이는 것을
  바꿨으면 "테스트 통과"로 끝내지 말고 보고에 **실기에서 볼 항목**을 짚는다. 개발 서버는
  `http://100.75.15.13:5173/`(태블릿). 헤드리스 크롬 스크린샷은 검수 보조이지 실기 대체가 아니다.
- **`src/core/keymap.ts` 는 NUL 바이트(중복 제거 키 구분자)가 있어 `rg` 가 바이너리로 건너뛴다
  — 그 파일을 훑을 땐 `rg -a`.**(2026-09-08, `docs/PLAN-HELP-OVERHAUL.md` F9)

## 7. 커밋 · 푸시 · 릴리스 · 배포

- 제목 `type(scope): 한국어 설명 — 부연`. type: `feat fix docs content refactor chore test style
  build`. scope 는 기능 폴더 이름(`rules editor app sync settings present library sessions board ui
  physics render export i18n seo …`), 두 곳이면 쉼표(`feat(editor,present)`), 저장소 전체면 생략
  (`chore:`, `test:`). 계획서가 있으면 제목 끝 괄호에 절 번호(`(PLAN-FREEHAND-ERASER §3 3·4단계)`).
- 본문 첫 줄은 **지시 원문 인용** `기현 지시(2026-09-03): "…"`, 지시가 없으면 문제 제기 문장.
  가운데는 `- ` 글머리로 무엇/왜 + 함정 기록. **마지막 줄은 검증 결과 한 줄**:
  `typecheck 0 · lint 경고 47(기존) · vitest 278 파일 3621 통과.` 그 아래 세션이 지정한 트레일러.
- 커밋 하나 = 기능 하나 + 그 기능이 건드린 문서·테스트 전부. 문서만·테스트만 따로 커밋하지 않는다.
- **push 는 명시적 지시가 있을 때만.** 커밋은 쌓아 두되 올리지 않는다.
- 릴리스 커밋은 한 꼴: `chore: 버전 a.b.c → a.b.d · CHANGELOG [Unreleased] 를 [a.b.d] 로 확정`.
  건드리는 파일은 `CHANGELOG.md`(+`.en`·`.ja`) · `ROADMAP.md` · `package.json` · `package-lock.json`
  뿐, 기능 변경을 섞지 않는다. 태그는 주석 태그(`v0.6.1 — 그 회차 요약`).
- 태그 푸시의 `desktop-release.yml` 에는 `artifact-check` 잡이 있다 — 초안의 AppImage 를 실제로 띄우고 latest.json·서명을 공개 키로
  확인한다(`scripts/test-suite.sh --layer app --artifact <태그>`, PLAN-TEST-SUITE §12). **빨가면 초안을 공개하지 않는다.** 손으로도 같은
  것을 돈다: `--artifact draft`(가장 새 초안) 또는 `--artifact v0.6.13`.
- 배포는 **`npm run deploy:aws` 하나**(spin.atit.app). `npm run deploy`(spin.atit.dev)는 돌리지
  않는다 — dev 는 app 으로 리다이렉트된다. 테스트를 방금 돌렸으면 `-- --no-test`.
- **번들에 인라인되는 값이 CI 에서 비면 아무 표시도 안 난다.** 없는 시크릿을 GitHub 은 빈
  문자열로 넘기고, Vite 는 그 빈 값을 그대로 굽고, 앱은 그 기능을 조용히 비활성으로 그린다 —
  빌드도 테스트도 초록이다. 0.6.9·0.6.10 의 설치본 전부가 구글 동기화 없이 나간 사고가 그것이다
  (`SPIN_DESKTOP_GOOGLE_CLIENT_ID` 가 저장소에 등록조차 안 돼 있었다 — 2026-09-16 기현님 MSI 실기
  제보로 발각). 새 `SPIN_DESKTOP_*`·`SPIN_ANDROID_*`·`VITE_*` 를 빌드에 붙일 때는
  `desktop-release.yml` 의 「주입할 환경변수 확인」 단계에 그 이름을 **같이 넣는다** — 데스크톱
  잡은 `SPIN_DESKTOP_GOOGLE_CLIENT_ID`·`_CLIENT_SECRET`, 안드로이드 잡은
  `SPIN_ANDROID_GOOGLE_CLIENT_ID`·`SPIN_ANDROID_WEB_ORIGIN` 과 서명 시크릿 넷
  (`SPIN_ANDROID_KEYSTORE_BASE64`·`_KEYSTORE_PASSWORD`·`SPIN_ANDROID_KEY_ALIAS`·`_KEY_PASSWORD`).
  비밀이 아닌 값(공개 도메인·안드로이드 클라이언트 ID 등)은 시크릿으로 두지 않고 워크플로에
  그대로 적는다 — 빠졌을 때 눈에 보인다. **다만 리터럴은 「등록을 깜빡한다」가 아니라
  「자리표시자인 채로 지나간다」로 실패한다** — 값이 아직 없으면 빈 문자열이 아니라 `TODO-` 로
  시작하는 자리표시자를 적고, 확인 단계가 그것도 실패로 본다(2026-09-17 안드로이드 클라이언트 ID).

## 8. 계획 문서

- 기능 하나 = `docs/PLAN-<주제>.md` 하나. 뼈대(표본 `PLAN-FREEHAND-ERASER.md`): 제목에 날짜 →
  지시 원문 인용 → `## 0. 한 줄 원칙` → `## 1. 결정`(`| # | 결정 | 근거 |` 표, 뒤집기 쉽게) →
  `## 2. 손대는 곳` → `## 3. 착수 순서` → `## 4. 실기 확인(jsdom 이 못 재는 것)`.
- 계획서는 머리말에 자기 **정본 지위**와 상위 정본을 선언한다.
- 랜딩 뒤 검수가 잡은 것은 계획서 안에 **교훈 절**로 남긴다(`PLAN-RULES-9CARDS.md` §11.5 「검수
  워크플로우가 잡은 것」, §11.6).
- 기능이 랜딩하면 `DESIGN.md`(계약) · `FALSIFICATION-BASELINE.md`(반증선) · 해당 `PLAN-*.md` ·
  필요하면 `REQUIREMENTS.md` 를 **같은 커밋**에서 옮긴다.

## 9. 죽은 코드를 지울 때 (2026-08-31 교훈)

1. **감사 목록은 낡는다.** 옛 감사가 "죽었다"고 적은 것도 지우기 전에 `rg` 로 현재 참조 수를 다시 센다.
2. **호출자 0 ≠ 지워도 됨.** 결과표를 하드코딩해서 호출자가 없어진 생성 함수는 `scripts/` 로
   이관하고 `--check` 로 일치를 확인한다. 읽기 계약이 살아 있는 형식의 생성기는 남기고 주석에 못박는다.
3. **옛 결정의 전제가 먼저 죽는 경우**를 찾는다(§2).
4. LSP 의 "참조 0" 은 확장자별 서버가 갈려 교차 언어 사용처를 못 본다 — 반드시 `rg` 로 교차 검증.

## 10. 모델 사용 — 일을 맡길 때 (2026-09-06 기현 지시)

> *"fable: 계획, 난이도 판단, 어려운 검증 / opus: 쉬운 검증, 어려운 구현 / sonnet: 쉬운 구현,
> 어려운 검색·조사 / haiku: 쉬운 검색·조사"*

하위 에이전트(`Agent` 의 `model`, 워크플로우 `agent(…, { model })`)를 띄울 때 일의 종류와
난이도로 모델을 고른다. 세션 모델(fable)은 **계획을 세우고 난이도를 판정하는 자리**이지
검색을 직접 도는 자리가 아니다.

| 일 | 쉬움 | 어려움 |
|---|---|---|
| 계획 · 난이도 판단 | fable | fable |
| 검증(검수·반박·실증) | opus | fable |
| 구현 | sonnet | opus |
| 검색 · 조사 | haiku | sonnet |

- 난이도는 띄우는 쪽(fable)이 정하고 프롬프트에 근거를 한 줄 적는다 — "파일 3개 안의 rg
  한 번" 은 쉬움, "코드·env·문서를 대조해 원인 하나로 특정" 은 어려움.
- 검증이 구현보다 한 단계 위다: 구현을 opus 가 했으면 검증은 fable, sonnet 이 했으면 opus.
- 결과가 부실하면 같은 모델로 되묻지 말고 한 단계 올려 다시 띄운다.
- 첫 적용: 2026-09-06 데스크톱 OAuth `access_denied` 원인 조사를 sonnet(어려운 조사)에 맡기고,
  콘솔 확인과 원인 확정은 fable 이 했다.

## CHANGELOG.md 작성 규칙 (2026-09-03 기현 지시)

> *"일단 현재의 체인지로그는 초기부터 너무 길었다. 단문으로 핵심만. 명사형 어미, 개발자가
> 아닌 철저한 이용자 관점으로."*

`CHANGELOG.md` 는 앱 화면의 [버전 번호]를 누르면 뜨는 변경 내역 모달이 그대로 읽어서 보여준다
(`src/app/changelog.ts` 가 `## [version]` 절을 파싱한다 — 별도 데이터로 옮겨 적지 않는다).
이용자가 직접 읽는 문서이므로 항목을 쓸 때마다 다음을 지킨다.

- **한 항목 = 한 줄.** 이어지는 설명 줄도, 하위 글머리(`  - `)도 두지 않는다.
- **명사형 어미로 끝맺는다.** "~습니다/합니다/됩니다" 로 끝나는 문장을 쓰지 않는다. "지원"·
  "추가"·"개선"·"수정"·"변경"·"제거"·"이동" 같은 명사로 끝낸다.
  예: "다크모드 지원", "로그인 오류 수정", "규칙 해설 검색엔진 노출 지원".
- **철저히 이용자 관점.** 왜 그렇게 만들었는지, 내부 구현이 어땠는지, 누가 무슨 지시를
  했는지, 어느 테스트를 고쳤는지, 어느 계획 문서 몇 절인지는 적지 않는다. **무엇이 달라졌는지**
  만 남긴다. 이용자가 마주치는 화면·버튼 이름은 대괄호로 표기한다(`[규칙]`, `[설정]` 처럼 —
  기존 관례).
- **핵심만.** 세부 사례를 나열하지 않는다. 한 덩어리 변경(예: 화면 하나를 전면 재작성)은 한
  줄로 뭉친다 — 서로 다른 변경이라 뜻이 갈릴 때만 줄을 나눈다.
- **굵게(`**...**`)·강조 기호(★) 를 쓰지 않는다.** 문장이 이미 짧아 강조가 필요 없다.
- 형식은 그대로 유지한다: `## [x.y.z] YYYY-MM-DD`(미배포는 `## [Unreleased]`, 날짜 없음) →
  `### 소제목`([Keep a Changelog] 범주 — 추가됨·변경됨·제거됨·고쳐짐 등) → `- 한 줄` 항목.
  `src/app/changelog.ts` 가 이 형식을 정규식으로 파싱하므로 헤딩 한 글자도 어긋나면 안 된다.
  한 버전 안에서 같은 소제목을 두 번 쓰지 않는다 — 추가됨·변경됨·제거됨·고쳐짐이 여럿 필요하면
  그때그때 하나로 합친다(0.6.0 절에 추가됨이 두 번 나뉘어 있던 것을 이번에 합쳤다).
- 파일 맨 끝의 `<!-- Links -->` 참조 링크 각주는 항상 모든 버전 절 **바깥**에 둔다 — 파서가
  그 줄부터 잘라내고 파싱한다(`changelog.ts` 의 `footerAt` 처리). 새 각주를 추가할 이유가
  생기면 이 각주 블록 하나에 더한다.

새 버전을 기록할 때마다 이 규칙을 따른다. 옛 항목의 문체를 참고해 옮겨 적지 않는다 — 옛 것이
이 규칙을 어기고 있으면 그건 아직 못 고친 것이지 본받을 스타일이 아니다.

### 세 언어를 함께 간다 (2026-09-03 기현 지시)

`CHANGELOG.md`(한국어, 정본) 옆에 `CHANGELOG.en.md`·`CHANGELOG.ja.md` 가 있다. 셋은 같은
구조(버전 헤딩·소제목·항목 수)를 유지하는 **번역본**이지 별개 문서가 아니다 — 모달이
`useLocale()` 로 셋 중 하나를 골라 그대로 보여준다(`ChangelogModal.tsx`).

- **새 버전을 기록할 때 세 파일을 같은 커밋에서 함께 채운다.** 한국어만 쓰고 영어·일본어를
  나중으로 미루지 않는다 — 미루는 순간 다른 언어로 쓰는 사람 눈에는 "달라진 게 없다"로 보인다.
- 번역은 그 언어의 **명사형 어미 관례**를 따른다 — 한국어를 그대로 옮기지 않는다.
  - 영어: Keep a Changelog 의 표준 소제목(Added/Changed/Removed/Fixed 등)을 쓰고, 항목은
    "Added dark mode", "Fixed login error" 처럼 짧은 명사구/과거분사로 끝낸다.
  - 일본어: 소제목은 追加/変更/削除/修正, 항목은 "ダークモード対応", "ログインエラー修正"
    처럼 명사(또는 名詞+する 앞의 어간)로 끝맺는다. "〜しました/です" 로 끝나는 문장을 쓰지
    않는다.
- 화면·버튼 이름(대괄호 표기)은 **그 언어의 실제 UI 문자열**을 쓴다 — 한국어 이름을 그대로
  옮기지 않는다. 정본은 `src/i18n/en.ts`·`src/i18n/ja.ts` 다(예: `[규칙]` → 영어는 `[Rules]`,
  일본어는 `[ルール]` — 각각 그 화면의 실제 레일 라벨).
- 세 파일의 버전 헤딩(`## [x.y.z] YYYY-MM-DD`)과 각 절의 항목 **개수**는 서로 같아야 한다 —
  한쪽에만 있는 사실은 없다. 개수가 다르면 번역이 빠졌거나 한쪽에 정보가 새로 끼어든 것이다.

## 테스트 작성 규칙 (2026-09-04 기현 지시)

> *"정말 테스트 코드가 코드 원문의 45%까지 필요해?"* → 감사 결과 테스트 코드는 앱 코드와 1:1 이었고,
> 렌더·문자열 테스트 2.9만 줄의 상당수가 버그가 아니라 **의도한 변경**에만 반응하는 감지기였다.
> 같은 날 139 파일을 감사관·반박관·실행관 3단으로 걸러 케이스 460개(줄 4,400)를 지우거나 합쳤다.

새 테스트를 쓰기 전에 한 문장으로 답한다: **"이 테스트를 지우면 어떤 실기 버그가 새는가?"** 답이
없으면 쓰지 않는다. 초록은 지킨다는 뜻이 아니다.

쓰지 않는 것(변경 감지기 · 자기증명):
- 라벨 문자열·항목 개수·순서만 보고 동작(상태 변화, 이벤트 결과)은 안 보는 것.
- 화면 DOM 의 스냅샷·해시·outerHTML 비교. 내보내기 SVG·인쇄 **출력물**의 골든만 예외다 — 그건
  이용자가 받는 파일이다.
- 소스의 상수·표·i18n 문자열을 베껴 와 같은지 보는 것.
- 다른 파일이 이미 검사하는 시나리오의 재검사(전술판 화면에서 편집기 키보드·드래그를 한 번 더 도는
  식). 의심되면 `rg` 로 먼저 찾는다.
- React·라이브러리 자체 동작(리렌더 횟수, setState 베일아웃)과 인라인 스타일 값(px·색 토큰 문자열).

쓰는 것:
- 구체적 회귀 — 실기에서 본 버그, 스키마 마이그레이션, 저장·복원, 되돌리기, 주소↔화면 매핑, 게이트.
- 접근성 계약 — aria 역할·이름, 포커스 이동, 키보드 조작, 라이브리전, 강제색·대비. 이 앱에서 a11y 는
  핵심 기능이다.
- 물리·좌표·판정 결과를 수치로 보는 것. 레이아웃 모드 전환(좁은 창·세로 창)에서 기능이 사라지지
  않는다는 것.
- `docs/FALSIFICATION-BASELINE.md` §4 수호 단언은 건드리지 않는다.

같은 render 설정에서 단언만 조금 다른 케이스는 하나로 합친다. 새 단언은 돌연변이(구현을 일부러
망가뜨려 빨간불 확인)로 값을 증명한 뒤 남긴다.

## E2E 시나리오 규칙 (2026-11-15 기현 지시)

> *"qcalc 최신 세션의 테스트 슈트 파악하고 도입."*

설계 정본은 `docs/PLAN-TEST-SUITE.md`. 한 명령은 `npm run test:all`(code 층 + web 층)이고 결과는
`test-results/summary.md`(30줄 이하)부터 읽는다 — 실패한 시험만 trace 를 연다. 위 「테스트 작성 규칙」이
E2E 에도 그대로 적용되고, 아래는 E2E 에만 있는 것이다.

- **jsdom 이 못 재는 것만 E2E 로 간다** — 진짜 포인터·레이아웃·IndexedDB·라우팅·WebKit·운영 빌드
  (프리렌더·청크·fallback). 시나리오마다 머리말에 "지우면 어떤 실기 버그가 새는가" 를 한 문단으로 적는다.
  vitest 가 이미 보는 산술·리듀서를 E2E 로 다시 재지 않는다.
- **시나리오는 드라이버 중립**이다. `e2e/scenarios/*.ts` 는 `SpinApp`(e2e/drivers/SpinApp.ts)만 알고
  `@playwright/test` 를 import 하지 않는다 — 뒤 단계의 Tauri·Android 어댑터가 그대로 재사용한다. 필요한
  능력은 `needs` 로 밝히고, 없는 프로젝트는 실행기가 이유를 남기고 건너뛴다. 스펙(`e2e/web/*.spec.ts`)은
  `runGroup(group)` 3줄뿐이다.
- **선택자**는 `data-testid`·기존 투어 닻(`data-tut`)·개체 id(`#obj-<id>`)만. aria-label·보이는 문구는
  번역되므로 선택자로 쓰지 않는다. 앱 상수(`PX_PER_M`·여백 등)를 테스트에 베끼지 않는다.
- **고정 sleep 금지.** 조건을 기다린다(`eventually`·드라이버의 준비/정착 판정). `retries` 는 0 이고
  `test.fixme`·무조건 `skip` 은 쓰지 않는다 — 흔들림은 숨기지 않고 드러낸다.
- **잡음은 기능을 끄지 않고 상태를 심어서** 없앤다(`e2e/fixtures/seed.ts` 의 prefs 프로필). 테스트만을 위한
  "끄는 스위치" 를 앱에 새로 만들지 않는다 — 배송 경로가 사각지대가 된다(§6 `loaderMinMs` 의 교훈).
- **앱 버그를 찾으면** 시험을 약하게 고치지 않는다. 옳은 동작을 단언하는 시나리오에 `knownBug`(버그 설명)
  와 `symptom`(그 버그가 내는 오류 메시지의 정규식)을 붙여 둔다 — 증상이 다른 실패는 진짜 실패로 남고,
  고쳐지면 "bug fixed — remove the known-bug mark" 로 빨개진다. 고치는 커밋이 그 표시를 지운다.
- **새 단언은 돌연변이로 증명한다** — 앱 동작이나 닻을 일부러 망가뜨려(운영 재빌드 약 15초) 빨간불을 본
  뒤 되돌린다. 커밋 끝줄에 `e2e N 통과(4프로젝트) · 돌연변이 N건으로 실효 확인`.
- **시나리오를 추가하면** 4프로젝트에서 `--repeat-each=3`(좌표·타이밍을 다루면 5)으로 흔들림이 없는지 본다:
  `npm run test:e2e -- --repeat-each=3`.
- **시나리오 제목은 짧게**(한글 20자 안팎, `S4 놓은 자리가 손끝 아래` 꼴) — 제목이 실패 산출물 디렉터리 이름이 되는데,
  gofu 의 ZFS 는 `normalization=formD` 라 한글 음절이 자모로 풀려(1자 = 6~9바이트) 이름 255바이트를 넘기 쉽고,
  넘으면 `mkdir` 이 ENOTSUP 로 죽는다(한글 29자 제목에서 실측). "무엇을 보는가" 는 제목이 아니라 머리말 주석에 쓴다.
- **린트 기준선**은 `scripts/test-suite.sh` 의 `LINT_BASELINE`(경고 48) 한 곳이다 — 넘으면 code 층이 빨갛다. 경고를 실제로 줄였을 때만 낮춘다.
  같은 작업 트리에서 스위트를 두 번 동시에 돌리지 않는다(`test-results/.run.lock`, 종료 코드 3). 커밋 안 된 수정이 있는 파일을
  돌연변이로 건드릴 때 `git checkout` 으로 되돌리면 그 수정까지 지워진다 — 복사본으로 되돌린다.
- 포트는 `E2E_PORT`(기본 4179). 서버는 Playwright `webServer` 가 띄우고 거두며, 낡은 `dist/` 는
  `e2e/support/serve.mjs` 가 입력 지문(경로·mtime·크기 해시, `dist/.e2e-inputs`)으로 판정해 다시 빌드한다. 남은
  서버는 pid 파일로만 정리한다.
- **실제 앱 층(`--layer app`, PLAN-TEST-SUITE §11)은 사용자의 진짜 프로필을 절대 건드리지 않는다** — `~/.local/share/app.atit.spin`
  에는 구글 갱신 토큰과 IndexedDB 가 있다. HOME·XDG 다섯은 임시 폴더로(env-linux.ts 가 확인), 비밀·파일을 쓰는 시나리오는 쓰기 **전에**
  앱에게 그 자리를 물어 격리 프로필이 아니면 멈춘다(N6). 업데이터는 `check` 만 — 받기·설치는 부르지 않는다(deb 판 설치는 `pkexec` 로
  사용자 세션에 암호 창을 띄운다). 프로세스는 실행 표지(`SPIN_E2E_RUN`)·PID 로만 끝낸다. 기대값을 `tauri.conf.json` 에서 읽는 단언은
  설정을 망가뜨리면 기대도 같이 바뀌어 초록이다 — 그 돌연변이는 앱 코드로 낸다.
- **`knownBug` 는 벽시계 경주에 기대지 않는다** — 증상이 "두 입력 사이가 N ms 안" 일 때만 나면, 기계가 느린 날
  증상이 사라져 "bug fixed" 로 거짓 빨강이 된다. 그런 버그는 간격을 재서 전제로 단언하거나(전제가 깨지면 증상과
  다른 메시지로 실패) vitest 의 가짜 시계로 옮긴다. 지금 예외는 S5b 하나다(350ms 창, 실측 간격 30~120ms).

<!-- graft:start -->
## Graft — repo context graph

This repo is indexed in `graft/`: small linked markdown nodes that explain each
system and carry exact file:line spans, kept in sync with the code through git.

For ANY task here — understanding how something works, finding where code lives,
or scoping a change — get context from the graph before grepping or opening
source files. Re-ask freely (it's cheap) and reuse literal identifiers you
already have (symbol, error string, file name) as the query. New to this repo?
Run `graft map` first — a token-budgeted orientation (dir clusters, hubs,
hotspots), no LLM, no key.

- Run `graft ask "<your question>" --source` → ranked nodes with the relevant
  code spans inlined (each hit's ≤8-line crux by default; `--full` for whole
  definitions when the crux isn't enough). Match the tool to the task shape:
  for understanding or editing, the top node IS the answer — cite its
  `covers:` file:line spans and edit straight from `--source`. For
  exhaustive tasks ("every occurrence / every caller of this pattern"), ranked
  results are top-N, not complete — run `graft grep "<literal>"` instead
  (exhaustive over indexed files, grouped by enclosing symbol), falling back
  to raw `grep -rn` only for unindexed files.
- `graft skeleton <file>` → every definition's signature + span, ~10× cheaper
  than reading the file; use it to skim an API surface.
- `graft callers <symbol>` gives precomputed, exact edges — who calls this.
  Add `--direction out` for what it calls, or `--depth N` to walk
  transitively for the full blast radius. For structural questions, skip
  ranking and use this directly.
- Or browse: `graft/INDEX.md` lists every node; follow the links.
- Monorepos and folders of multiple repos rank fairly across sub-projects —
  hits carry `[scope/]` labels naming which one they're from. Narrow with
  `graft ask "<task>" --in <scope>/` once you know where you're working.

If a returned span is truncated ("+N more lines"), open the file at that exact
range before finalizing. Only open source files when a node genuinely lacks a
needed detail, and then at the exact file:line the node points to — never
re-read whole files.

After big code changes, refresh the graph with `graft build` (deterministic,
no API key, $0).
<!-- graft:end -->
