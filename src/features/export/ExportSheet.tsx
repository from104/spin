// §6.4 내보내기 진입점 — **큰 표적으로만 묻는다.**
//
// 계획서 §6.4: *"[보드] 하단 바에 [내보내기] 1개 → 큰 항목 시트(인쇄 / 그림 / 파일).
// 헤더가 아니라 하단 바인 이유는 narrow 헤더를 52px 한 줄로 강제하기 때문이다(5.2)."*
// 그리고 같은 절의 *"큰 타깃이 작은 타깃 1개보다 싸다"* — 발 마우스·입 젓가락 사용자에게
// 케밥 2단계 정밀 조작은 기능 추가가 아니라 결함 추가다.
//
// ⚠️ 2026-08-20 (기현님 지시 — "드릴 편집에서 json 내보내기 삭제하고 설정 밑 부분에 데이터
// 내보내기로 넣기") — **세 항목이 두 항목(그림·인쇄)으로 줄었다.** 옛 [기기 이사 파일
// (JSON)] 항목은 설정 화면의 [데이터] 구역으로 옮겼다(SettingsScreen.tsx) — 그 파일이 담는
// 것(드릴·세션·설정·전술판 전체)이 "지금 이 판을 어떻게 꺼낼까" 라는 이 시트의 질문과
// 성격이 달라서다(이 시트는 **지금 보는 판** 하나를 그림·인쇄로 꺼내는 곳이지, 앱 전체를
// 백업하는 곳이 아니다). 2026-08-12(4.7)에 정반대 방향(설정→여기로 모으기)이었던 결정을
// 다시 뒤집은 것이다 — 그 경위는 SettingsScreen.tsx §데이터 섹션 주석에 남겨 뒀다.
//
// ── 왜 시트 안 항목은 예산(§3 ≤40)에 안 드는가 ────────────────────────────────────
// 시트는 **닫혀 있으면 DOM 에 없다**(Modal 이 `if (!open) return null`). boardTargetBudget 의
// "초기 상태" 정의가 그것이고, 그래서 이 파일이 화면에 더하는 표적은 **하단 바의 [내보내기]
// 1개뿐**이다. 그 1개의 자리는 [골대 원위치]를 확인 모달 안으로 옮겨 만들었다 — 근거는
// BoardBar.tsx 의 ⚠️ 주석에 있다. 여기에 배경(흰/투명)·해상도 같은 옵션 컨트롤을 **화면에
// 상주시키지 마라.** 옵션을 늘리려면 시트 안(=예산 밖)에서 늘려야 한다.
//
// ── 항목 순서 ─────────────────────────────────────────────────────────────────────
// 계획서가 항목을 "인쇄 / 그림" 순으로 나열하지만 **그림을 첫 칸에 둔다.** 같은 절이
// 판 걸이 카드에 대해 *"[공유] 1개(= PNG, 코치가 실제로 하는 행위)"* 라고 못박았기 때문이다 —
// 가장 자주 하는 일이 가장 가까운 칸(시트 상단 = 손가락이 올라오는 방향)에 온다.
//
// ── 포커스 계약 (§7.6) ────────────────────────────────────────────────────────────
// 이 시트는 `ui/Modal.tsx` 를 쓴다 = `role="dialog" aria-modal="true"` + Tab 트랩 + Esc 닫기
// + **트리거로 포커스 복귀**. InspectorHost 의 시트 계약(aria-modal="false", 트랩 없음)과
// 다른 것은 의도다: 인스펙터는 *판의 동반자*(고치면서 코트로 Tab 해 나가야 한다)지만 이 시트는
// **한 번 고르고 사라지는 갈림길**이다. 세 항목 중 하나를 고르는 동안 뒤의 판으로 새어 나갈
// 이유가 없고, 새어 나가면 시트가 열린 채 남는다.
//
// ── 인쇄의 순서가 계약이다 ────────────────────────────────────────────────────────
// `features/print/index.ts` 머리말: 상태에 doc 을 넣고 **곧바로** `window.print()` 를 부르면
// 아직 아무것도 없는 문서가 인쇄된다(예외도 경고도 없는 조용한 사고). 반드시 PrintRoot 의
// `onReady`(useLayoutEffect = 커밋 직후) 안에서 `printWhenReady()` 를 부른다.
// ⚠️ 그래서 `<PrintRoot>` 는 시트가 **닫혀 있어도 마운트된 채**여야 한다 — 인쇄를 고르는
//    순간 시트는 닫히기 때문이다. PrintRoot 는 doc 이 null 이면 null 을 렌더하므로(표적 0개)
//    상주시켜도 예산에 한 개도 안 든다.
//
// ── 영상(MP4) 항목만 시트 안에 상태를 갖는다 (2026-09-08, PLAN-VIDEO-EXPORT) ───────────
// 다른 세 항목은 "누르면 끝나는" 갈림길이지만 영상은 수 초~수십 초 걸린다. 그래서 이 항목만
// 시트 안에 3단 상태(진행 → 완료 → 오류)를 그린다(결정 9). 지켜야 할 것 넷:
//   ① 엔진은 **동적 import 로만** 부른다(결정 3) — `import('./video/encodeDrillVideo.ts')`.
//      최상단에 값(value) import 를 두면 mediabunny 가 메인 청크로 딸려 들어와, 영상을 한 번도
//      안 만드는 사람까지 인코더를 내려받는다. 타입은 `import type` 이라 지워진다.
//   ② **저장은 완료 뒤 [저장] 클릭에서** 한다 — iOS `navigator.share`(storage/files.ts) 는
//      사용자 제스처 안에서만 열리는데, 인코딩이 끝나는 시점엔 그 제스처가 이미 만료돼 있다.
//   ③ **시트를 닫으면 인코딩을 끊는다.** 보이지 않는 곳에서 계속 돌면 배터리·메모리를 말없이
//      먹고, 끝나도 [저장]을 누를 화면이 없다(= 만든 파일이 증발한다).
//   ④ 미지원 브라우저에서는 `disabled` 가 아니라 **`aria-disabled` + 사유 문구**다(결정 2).
//      `disabled` 버튼은 초점을 못 받아 화면리더가 "왜 못 누르는지"를 영영 못 읽는다.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import type { Drill } from '../../model/drill.ts';
import type { StepId } from '../../core/ids.ts';
import { interpolateSteps } from '../../model/playback.ts';
import { LIMITS, noteFirstLine } from '../../model/validate.ts';
import { namedRosterOf } from '../../model/chairLabel.ts';
import { Modal } from '../../ui/Modal.tsx';
import { downloadBlob } from '../../storage/files.ts';
import { buildZip } from '../../storage/zip.ts';
import { sceneFileName, sceneZipName, videoFileName } from './exportNames.ts';
// ⚠️ 값이 아니라 **타입만** 가져온다(결정 3) — verbatimModuleSyntax 라 이 줄은 컴파일에서
//    통째로 지워지고, 엔진 모듈은 아래 `import(...)` 로만 실린다.
import type { VideoSize } from './video/encodeDrillVideo.ts';
import type { VideoEngine } from './video/videoEngine.ts';
import { Button } from '../../ui/Button.tsx';
import { useToast } from '../../store/toast/ToastProvider.tsx';
import { PrintRoot, printWhenReady } from '../print/index.ts';
import type { PrintDoc } from '../print/index.ts';
import { rasterizeFrameToPng } from './rasterize.ts';
import type { StaticSceneOpts } from './staticSceneLayout.ts';
import { sceneOrder } from '../../model/zOrder.ts';
import { ShareLinkModal } from '../library/ShareLinkModal.tsx';
import { useT } from '../../i18n/useT.ts';
import { useLocale } from '../../i18n/useLocale.ts';
import { useCourtBg } from '../../render/courtBg.ts';
import { storageErrorText } from '../../i18n/storageError.ts';

export interface ExportSheetProps {
  open: boolean;
  onClose(): void;
  /** 어느 화면의 시트인가. `board`(자유 전술판)에서는 **[영상]·[링크로 공유]가 아예 없다**
   *  (2026-09-13 기현님 지시). 근거는 전술판이 **1스텝짜리 판**이라는 데 있다(storage/board.ts
   *  머리말): 영상은 정지 화면 한 장이 30fps 로 흐르는 파일이 되고, 링크는 저장도 되지 않은
   *  판을 받는 쪽 라이브러리에 **드릴로** 앉힌다. 둘 다 기능이 아니라 함정이다.
   *  기본값이 `drill` 인 이유: 빠뜨렸을 때 **덜 감추는** 쪽이 안전하다. */
  mode?: 'board' | 'drill';
  /** 지금 판(자유 전술판 또는 드릴 편집본). 그림·인쇄 둘 다 이 한 벌에서 굽는다. */
  drill: Drill;
  /** 그림으로 구울 스텝(0-based). 자유 전술판은 언제나 0 이다. */
  stepIndex: number;
  /** 화면의 격자·규칙존 스위치를 그대로 넘긴다 — "보이는 대로 나온다" 가 §6.2 표의 규칙이다. */
  /** 사이드바에서 체크한 스텝(2026-08-27). 비어 있으면 시트가 [선택한 스텝] 선택지를 감춘다 —
   *  고를 수 없는 것을 보여 주지 않는다. 상태의 원본은 StepSidebar 로컬이고 여기는 사본이다. */
  checkedStepIds?: ReadonlySet<StepId>;
  showGrid: boolean;
  /** 격자 **번호**(prefs.showGridLabels). 인쇄와 PNG 가 **둘 다** 쓴다 — 종이에서든 그림에서든
   *  "b4 로 가라" 가 통하려면 칸 이름이 찍혀야 한다(2026-08-27 인쇄 · 2026-09-06 PNG).
   *  ⚠️ 옛 문장은 *"PNG 는 <text> 0개 규약이라 안 쓴다"* 였다. 규약은 그대로지만 번호는
   *  SVG 가 아니라 캔버스 어댑터가 그리므로 그 규약의 대상이 아니다. */
  showGridLabels: boolean;
  showRuleZones: boolean;
  /** 심플 모드(prefs.board.simple) — PNG·영상·인쇄도 휠체어를 원으로 굽는다("보이는 것 = 내보내지는 것"). */
  chairDisc?: boolean;
  /** 닫을 때 포커스를 되돌릴 트리거(하단 바의 [내보내기]) — §7.6. */
  returnFocusRef?: RefObject<HTMLElement | null>;
}

/** 무엇을 내보낼 것인가. **보드에는 이 개념이 없다**(스텝이 한 장뿐이라 셋이 같은 답을 낸다) —
 *  그래서 스텝이 2장 이상일 때만 컨트롤이 뜬다. */
export type ExportScope = 'this' | 'selected' | 'all';

/** 영상 항목의 3단 상태(결정 9). `cancelled` 는 오류가 아니라 **idle 로 돌아온 자리**다 —
 *  머리 버튼이 다시 눌리고, 무슨 일이 있었는지만 한 줄 남는다(말없이 사라지면 취소가 먹혔는지
 *  모른다). 오류는 사유를 나누지 않는다 — 인코더가 못 하는 이유는 코치가 고칠 수 있는 것이
 *  아니라서(코덱·메모리·기기) 처방이 언제나 [다시] 하나다. */
type VideoState =
  | { phase: 'idle' }
  | { phase: 'cancelled' }
  | { phase: 'running'; done: number; total: number }
  | { phase: 'done'; blob: Blob; name: string; bytes: number }
  | { phase: 'error' };

/** 완료 줄에 찍는 파일 크기. 단위(KB·MB)는 세 언어가 같은 글자라 사전 키를 두지 않는다.
 *  1 MB 미만을 `0.4 MB` 로 적으면 "0" 이 먼저 읽혀 파일이 비어 보인다 — 그 구간만 KB 로 쓴다. */
function formatBytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return mb < 1 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${mb.toFixed(1)} MB`;
}

/** 취소인가 — 결정 10 이 취소를 `DOMException('AbortError')` 로 못박았다. `instanceof
 *  DOMException` 으로 좁히지 않는 이유는 엔진이 어느 층에서 던지든(fetch·WebCodecs·자체 루프)
 *  이름이 같기 때문이다. */
function isAbortError(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { name?: unknown }).name === 'AbortError';
}

export function ExportSheet({ open, onClose, mode = 'drill', drill, stepIndex, checkedStepIds, showGrid, showGridLabels, showRuleZones, chairDisc = false, returnFocusRef }: ExportSheetProps) {
  const titleId = useId();
  const toast = useToast();
  const t = useT();
  const locale = useLocale();
  const courtBg = useCourtBg();
  const [printDoc, setPrintDoc] = useState<PrintDoc | null>(null);
  // 공유 링크 모달(PLAN-SHARE-LINK 결정 11). PrintRoot 와 **같은 이유**로 시트 밖에 산다:
  // 링크를 고르는 순간 시트는 닫히기 때문이다(모달 둘을 겹쳐 세우면 포커스 트랩이 둘이 된다).
  const [shareOpen, setShareOpen] = useState(false);
  // 같은 동작을 연타하면 파일이 두 벌 떨어진다(래스터는 수백 ms 걸린다). 화면에서 버튼을
  // 지우지는 않는다 — 표적이 사용 중에 사라지면 그게 더 나쁘다(§3 불변식 1 의 정신).
  const busyRef = useRef(false);

  const run = useCallback(
    async (fn: () => Promise<void>, fallback: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      try {
        await fn();
      } catch (e) {
        toast.show(storageErrorText(e, locale, fallback));
      } finally {
        busyRef.current = false;
      }
    },
    [toast, locale],
  );

  // 기본값은 사이드바에서 체크한 것이 있으면 그것, 없으면 지금 스텝이다(기현 결정 2026-08-27:
  // *"사이드바 체크를 기본값으로, 시트에서 변경 가능"*). 시트를 **열 때마다** 다시 잡는다 —
  // 체크를 바꾸고 다시 열었는데 옛 범위가 남아 있으면 그게 더 놀랍다.
  const hasChecked = (checkedStepIds?.size ?? 0) > 0;
  const [scope, setScope] = useState<ExportScope>('this');
  useEffect(() => {
    if (open) setScope(hasChecked ? 'selected' : 'this');
  }, [open, hasChecked]);

  /** 범위 → 실제로 구울 스텝 인덱스들(문서 순서 그대로). */
  // 공유 모달에 넘기는 문서(S1 — 종류는 부르는 쪽이 말한다). ⚠️ 렌더마다 새 객체를 지으면 모달의
  // effect 가 링크를 무한히 새로 만든다(ShareLinkModal props 주석) — drill 이 바뀔 때만 새로 짓는다.
  const shareDoc = useMemo(() => ({ kind: 'drill' as const, drill }), [drill]);
  const targetIndexes = useMemo((): number[] => {
    if (scope === 'all') return drill.steps.map((_, i) => i);
    if (scope === 'selected' && checkedStepIds) {
      const picked = drill.steps.map((st, i) => (checkedStepIds.has(st.id) ? i : -1)).filter((i) => i >= 0);
      if (picked.length > 0) return picked;
    }
    return [stepIndex];
  }, [scope, drill.steps, checkedStepIds, stepIndex]);

  // ── 영상(MP4) 상태 ───────────────────────────────────────────────────────────────────
  const videoTitleId = useId();
  const videoDescId = useId();
  const sizeGroupName = useId();
  /** null = 아직 안 물어봤다. 물어보는 데 await 이 필요해(canEncode) 첫 렌더에는 답이 없다 —
   *  그동안 항목을 비활성으로 그리면 열자마자 깜빡인다. 모르는 동안은 **누를 수 있게** 두고,
   *  못 하는 기기라면 그 사실이 몇 ms 뒤 문구로 도착한다. */
  // null = 못 굽는다, undefined = 아직 안 물어봤다, 그 밖 = 그 엔진으로 굽는다.
  const [videoEngine, setVideoEngine] = useState<VideoEngine | null | undefined>(undefined);
  const videoSupported = videoEngine === undefined ? null : videoEngine !== null;
  const [videoSize, setVideoSize] = useState<VideoSize>(720);
  const [video, setVideo] = useState<VideoState>({ phase: 'idle' });
  const videoAbortRef = useRef<AbortController | null>(null);
  /** 마지막으로 화면에 올린 퍼센트. 프레임마다(30fps × 수십 초) setState 하면 리렌더도 리렌더지만
   *  `role="status"` 가 그 횟수만큼 낭독한다 — 5% 눈금으로만 올린다. */
  const videoPctRef = useRef(-1);

  // 지원 여부는 **시트를 열 때** 묻는다(결정 2). 앱 시작 때 묻지 않는 이유는 그 물음이 곧
  // 엔진 청크를 내려받는 일이라서다(결정 3: 안 쓰는 사람은 1바이트도 안 받는다).
  useEffect(() => {
    if (!open) return;
    let alive = true;
    void (async () => {
      try {
        const { videoExportEngine } = await import('./video/encodeDrillVideo.ts');
        // 되나/안 되나가 아니라 **무엇으로 되나** 를 묻는다(2026-09-13) — 소프트웨어 길이면
        // 눌러 놓고 한참 기다리게 되므로 미리 말해 준다.
        const picked = await videoExportEngine();
        if (alive) setVideoEngine(picked);
      } catch {
        // 청크를 못 받았거나(오프라인·차단) 물음 자체가 던졌다 = 이 기기에서는 못 만든다.
        if (alive) setVideoEngine(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, [open]);

  // 열 때마다 720p 로 시작한다(결정 5 — 옵션을 저장하지 않는다: prefs 스키마 불변).
  // ⚠️ 정리(cleanup)가 **인코딩을 끊는 자리**다 — 시트를 닫아도, 화면이 통째로 언마운트돼도
  //    여기를 지난다(머리말 ③).
  useEffect(() => {
    if (!open) return;
    setVideoSize(720);
    setVideo({ phase: 'idle' });
    videoPctRef.current = -1;
    return () => {
      videoAbortRef.current?.abort();
      videoAbortRef.current = null;
    };
  }, [open]);

  const onPrintReady = useCallback(() => {
    // 0장이면 print() 를 부르지 않고 false 를 준다 — 그때 조용히 끝내면 코치는 인쇄 대화상자가
    // 안 뜬 이유를 영영 모른다.
    if (!printWhenReady()) toast.show(t('export.noPrintContent'));
    setPrintDoc(null);
  }, [toast, t]);

  // §7 3.4 선수 실명(§0.5 미배송 빚, 2026-08-20) — 안 적었으면 undefined(캡션 띠 두 줄
  // 그대로), 적었으면 시연 범례와 같은 값을 한 줄로 이어 붙이고 captionRosterLen 에서 자른다.
  const rosterCaptionText = (d: Drill): string | undefined => {
    const joined = namedRosterOf(locale, d.cast.chairs).join(' · ');
    return joined.length > 0 ? joined.slice(0, LIMITS.captionRosterLen) : undefined;
  };

  /** 장면 옵션의 공통분모 — 코트·팀·진영·보기 스위치.
   *
   *  ⚠️ **PNG 와 영상이 한 칸도 다르면 안 된다.** 2026-09-08 까지는 이 값들을 아래 bakeOne 이
   *  혼자 조립했는데, 영상 경로가 생기면서 같은 목록을 두 벌 적을 뻔했다 — 그러면 다음에 한
   *  칸이 늘 때 한쪽만 늘고, 카톡으로 보낸 **영상만** 코트가 다른 사고가 난다(아래 각 줄의
   *  주석은 전부 "그 한 줄이 빠져서" 실제로 났던 사고 기록이다). 영상 엔진이 옵션을 통째로
   *  받는 것(`VideoExportOpts.scene`)도 같은 이유다 — PLAN-VIDEO-EXPORT 결정 10.
   *
   *  여기 없는 셋(`shapes`·`caption`·`resolution`)은 **장면마다 달라지는 것**이라 부르는 쪽이 채운다. */
  const sceneBase: Omit<StaticSceneOpts, 'shapes' | 'caption' | 'resolution'> = {
    mode: drill.courtMode,
    // §6.4 — 그림도 판과 **같은 코트**여야 한다. 이 한 줄이 없으면 28×15 로 그린 판이
    // 30×18 캔버스에 구워져, 카톡으로 보낸 그림만 코트가 다르다.
    size: drill.courtSize,
    teams: drill.teams,
    // 진영 — 골 지역 3인 반칙이 **수비 팀만** 세므로(2026-08-15) 이 한 줄이 없으면
    // 카톡으로 보낸 그림만 다른 팀을 붉게 칠한다(위 courtSize 와 같은 부류의 사고다).
    defense: drill.defense,
    showGrid,
    // 격자 **번호**(2026-09-06). 그 전에는 이 한 줄이 없었고 사유가 *"PNG 는 <text> 0개
    // 규약이라 안 쓴다"* 였는데, 번호는 이제 SVG 가 아니라 캔버스 어댑터가 그린다
    // (staticSceneLayout ★[A-9] 아래 ⚠️) — 기현 지시: *"png 에 격자는 나오는데 격자 번호는
    // 안 나옴"*. 안 넘기면 화면·종이에는 있는 칸 이름이 그림에만 없다.
    showGridLabels,
    showRuleZones,
    // 심플 모드 — 이 한 줄이 빠지면 화면은 원인데 카톡으로 보낸 그림·영상만 차체다(위 목록과 같은 부류의 사고).
    chairDisc,
    courtBg,
  };

  /** 스텝 하나 → PNG 한 장. 옵션 조립이 길어 따로 뺀다 — 루프 안에 두면 "무엇이 스텝마다
   *  달라지는가" 가 안 보인다(달라지는 것은 step·stepIndex 둘뿐이다). */
  const bakeOne = async (i: number): Promise<{ blob: Blob; name: string }> => {
    const step = drill.steps[i] ?? drill.steps[0];
    if (!step) throw new Error(t('export.noFrameToExport'));
    // 한 스텝을 그대로 굽는다 — from=to, e=1 이면 보간이 항등이다(트윈 중간을 굽지 않는다).
    const frame = { ...interpolateSteps(drill, step, step, 1), stepIndex: i };
    const { blob } = await rasterizeFrameToPng(frame, {
      ...sceneBase,
      // 작도 도형 — 프레임에는 없다(보간하지 않는 **표시**라 스텝이 갖는다). 이 한 줄이
      // 없으면 그림에만 도형이 통째로 빠진다(2026-08-17 기현님 신고).
      shapes: step.shapes,
      // step.name 은 과제⑦ 이후 로드된 드릴에서 항상 '' 다(validate.ts 정화기가 이름을
      // note 로 이관하며 비운다) — 그대로 두면 PNG 캡션은 번호만 찍는 죽은 기능이 된다.
      // PNG 는 note 본문을 어디에도 그리지 않아(코트 위 자유 메모(NOTE)와는 다른 필드다)
      // 이 캡션 서브라인이 스텝 텍스트가 이미지에 실리는 유일한 통로다 — note 첫 줄을
      // 이름표 후계로 삼아 caption 에 이어준다(검증 결함 수정, 2026-08-17).
      caption: {
        title: drill.title,
        stepIndex: i,
        stepCount: drill.steps.length,
        stepName: noteFirstLine(step.note).slice(0, LIMITS.stepNameLen),
        // §7 3.4 선수 실명(§0.5 미배송 빚, 2026-08-20) — 시연 범례와 같은 값. 캡션 띠는
        // 고정 폭이라 줄바꿈이 없어(staticSceneLayout) 여기서 미리 자른다.
        roster: rosterCaptionText(drill),
      },
      // 개체 표시 순서(2026-09-06, PLAN-Z-ORDER 결정 12) — 판·시연·인쇄와 **같은 함수**다. 이 인자가
      // 빠지면 판에서 도형을 맨 앞으로 올린 스텝이 카톡으로 보낸 그림에서만 옛 순서가 된다.
    }, locale, sceneOrder(step, drill.cast));
    return { blob, name: sceneFileName(drill.title, i) };
  };

  const exportPng = () =>
    run(async () => {
      // ⚠️ **순차로 굽는다.** 병렬(Promise.all)로 하면 60장짜리 드릴이 캔버스 60개를 동시에
      // 물어 모바일에서 메모리로 죽는다. 몇 초 더 걸리는 쪽이 낫다.
      const baked: { blob: Blob; name: string }[] = [];
      for (const i of targetIndexes) baked.push(await bakeOne(i));
      if (baked.length === 0) throw new Error(t('export.noFrameToExport'));

      // 한 장이면 PNG 그대로, 여러 장이면 ZIP 한 벌(기현 결정 2026-08-27: *"호환성 때문에
      // 여러개면 zip으로 가자 한개면 png고"*). 낱개 순차 다운로드는 브라우저마다 막는 방식이
      // 다르고(iOS 는 share 제스처가 await 를 못 넘긴다 — storage/files.ts 머리말), ZIP 은
      // 어디서나 한 번에 끝난다. 압축은 하지 않는다 — PNG 는 이미 압축된 포맷이다(storage/zip.ts).
      const name = baked.length === 1 ? baked[0]!.name : sceneZipName(drill.title);
      const outcome =
        baked.length === 1
          ? await downloadBlob(baked[0]!.blob, name)
          : await downloadBlob(
              buildZip(
                await Promise.all(
                  baked.map(async (b) => ({ name: b.name, bytes: new Uint8Array(await b.blob.arrayBuffer()) })),
                ),
              ),
              name,
            );
      // 취소는 성공이 아니다(2026-09-13) — 물린 사람에게 저장했다고 말하지 않고, 다시 누를
      // 자리를 남긴다(시트를 닫지 않는다).
      if (outcome === 'cancelled') return;
      toast.show(t('export.savedToast', { name }));
      onClose();
    }, t('export.pngFailed'));

  /** 영상 저장. **동기 구간이 계약이다**(storage/files.ts 머리말): `downloadBlob` 을 클릭과
   *  같은 틱에서 불러야 iOS 공유 시트가 열린다 — 이 함수가 `async` 여도 첫 `await` 전까지는
   *  동기로 돌므로 그 호출이 먼저다. 닫기는 저장이 **끝난 뒤**이고, 사람이 물렸으면 닫지 않는다. */
  const saveVideo = async () => {
    if (video.phase !== 'done') return;
    try {
      const outcome = await downloadBlob(video.blob, video.name);
      if (outcome === 'cancelled') return;
      toast.show(t('export.savedToast', { name: video.name }));
      onClose();
    } catch (e) {
      // 대화상자에서 자리를 고른 뒤 쓰다가 실패하면 여기로 온다(2026-09-13). 시트는 닫지
      // 않는다 — 다시 누를 자리가 있어야 한다.
      toast.show(storageErrorText(e, locale, t('export.saveFailed')));
    }
  };

  /** 영상 인코딩 시작(그리고 [다시]). `run()` 을 쓰지 않는 이유는 저 헬퍼가 **끝날 때까지
   *  기다렸다가 토스트를 띄우는** 짧은 동작용이라서다 — 영상은 수 초~수십 초라 진행·취소를
   *  시트 안에 그려야 한다(결정 9). 대신 `busyRef` 는 공유한다: 인코딩 중에 PNG 60장을
   *  같이 굽기 시작하면 모바일에서 메모리로 죽는다. */
  const startVideo = () => {
    if (busyRef.current || video.phase === 'running') return;
    const controller = new AbortController();
    videoAbortRef.current = controller;
    videoPctRef.current = -1;
    busyRef.current = true;
    setVideo({ phase: 'running', done: 0, total: 0 });
    // ★ 이 컨트롤러가 아직 "지금 것" 인가. 시트가 닫히면(cleanup) ref 가 비워지므로, 늦게
    //   도착한 진행·완료·오류가 사라진 화면을 되살리지 않는다.
    const mine = () => videoAbortRef.current === controller;
    void (async () => {
      try {
        // ⚠️ 동적 import — 머리말 ①.
        const { encodeDrillVideo } = await import('./video/encodeDrillVideo.ts');
        const result = await encodeDrillVideo(
          drill,
          {
            size: videoSize,
            locale,
            // 캡션 **형태**만 준다(결정 7): 제목과 실명 줄의 유무가 띠 높이를 정하고, 띠 높이가
            // 곧 해상도라 프레임마다 흔들리면 안 된다. n/N·스텝 이름은 엔진이 도착 스텝에서
            // 프레임마다 채우므로 여기 값(0·'')은 자리를 채우는 껍데기다.
            caption: { title: drill.title, stepIndex: 0, stepCount: drill.steps.length, stepName: '', roster: rosterCaptionText(drill) },
            scene: sceneBase,
          },
          {
            signal: controller.signal,
            onProgress: (done, total) => {
              if (!mine()) return;
              const pct = total > 0 ? Math.floor((done / total) * 100) : 0;
              // 첫 보고는 언제나 올린다 — 그때 처음으로 **총 프레임 수**를 알기 때문이다
              // (그 전 화면은 `0/…`). 그 뒤로는 5% 눈금과 마지막 프레임만.
              if (videoPctRef.current >= 0 && done < total && pct - videoPctRef.current < 5) return;
              videoPctRef.current = pct;
              setVideo({ phase: 'running', done, total });
            },
          },
        );
        if (!mine()) return;
        videoAbortRef.current = null;
        setVideo({ phase: 'done', blob: result.blob, bytes: result.bytes, name: videoFileName(drill) });
      } catch (e) {
        if (!mine()) return;
        videoAbortRef.current = null;
        setVideo(isAbortError(e) ? { phase: 'cancelled' } : { phase: 'error' });
      } finally {
        busyRef.current = false;
      }
    })();
  };

  const startPrint = () => {
    // 시트를 먼저 닫는다: 인쇄 대화상자 뒤에 열린 시트가 남아 있으면 돌아왔을 때 판이 가려져
    // 있다. PrintRoot 는 시트 밖에 상주하므로(머리말 ⚠️) 닫아도 인쇄는 진행된다.
    onClose();
    // 인쇄도 **같은 범위**를 쓴다 — 그림과 종이가 다른 스텝을 내면 그게 더 놀랍다.
    // 전체일 때는 필터를 안 실어 옛 동작(전 스텝) 그대로 간다.
    setPrintDoc({ kind: 'drill', drill, ...(scope === 'all' ? {} : { stepIndexes: targetIndexes }) });
  };

  /** 머리 버튼을 누를 수 있는 단계 — 여기서만 인코딩이 **시작**된다. 진행 중에는 두 번 시작할 수
   *  없고, 완료·오류 단계에서는 그 아래 [저장]·[다시] 가 다음 행동을 쥔다(표적이 뜻마다 하나다). */
  // 자유 전술판인가. 여기서만 [영상]·[링크로 공유] 두 칸이 사라진다(prop 주석 참조).
  const isBoard = mode === 'board';
  const videoIdle = video.phase === 'idle' || video.phase === 'cancelled';
  const videoBlocked = videoSupported === false || !videoIdle;
  /** 크기는 **다음 인코딩**의 입력이다 — 오류 뒤에도 보인다(1080p 가 무거워 실패했다면 720p 로
   *  낮춰서 [다시] 를 눌러야 한다). 도는 중·끝난 뒤에만 감춘다: 그때 바꿔도 지금 파일은 안 바뀐다. */
  const videoCanPickSize = video.phase !== 'running' && video.phase !== 'done';

  return (
    <>
      <Modal open={open} onClose={onClose} titleId={titleId} title={t('export.sheetTitle')} closeLabel={t('export.closeLabel')} returnFocusRef={returnFocusRef}>
        <p style={{ fontSize: '0.78125rem', color: 'var(--muted)', lineHeight: 1.6, marginBottom: 14 }}>{t('export.sheetDesc')}</p>
        {/* 범위 — **스텝이 2장 이상일 때만** 뜬다. 보드는 한 장뿐이라 셋이 같은 답을 내므로
            고를 것이 없다(기현님: *"보드에서는 고민할 것이 없다"*). ExportSheet 머리말이
            *"옵션을 늘리려면 시트 안에서 늘려야 한다"* 고 허가한 자리다 — 기능바 표적 예산 밖이다. */}
        {drill.steps.length > 1 && (
          <fieldset style={SCOPE_FIELDSET}>
            <legend style={SCOPE_LEGEND}>{t('export.scope.legend')}</legend>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <ScopeChip active={scope === 'this'} onClick={() => setScope('this')} label={t('export.scope.this', { n: stepIndex + 1 })} />
              {hasChecked && (
                <ScopeChip active={scope === 'selected'} onClick={() => setScope('selected')} label={t('export.scope.selected', { n: checkedStepIds?.size ?? 0 })} />
              )}
              <ScopeChip active={scope === 'all'} onClick={() => setScope('all')} label={t('export.scope.all', { n: drill.steps.length })} />
            </div>
          </fieldset>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <SheetItem
            testId="export-png"
            title={t('export.png.title')}
            desc={targetIndexes.length > 1 ? t('export.png.descZip', { n: targetIndexes.length }) : t('export.png.desc')}
            onClick={() => void exportPng()}
          />
          <SheetItem title={t('export.print.title')} desc={t('export.print.desc')} onClick={startPrint} />
          {/* 영상 (MP4) — 2026-09-08, PLAN-VIDEO-EXPORT. **이 시트에서 상태를 갖는 유일한 항목**이라
              SheetItem 한 줄로 접히지 않는다(머리말 「영상(MP4) 항목만…」). 자리가 [인쇄] 다음인
              이유: 코치가 가장 자주 하는 일 순서다(그림 › 종이 › 영상). 영상은 만드는 데 수 초~수십
              초가 들어 "지금 이 판을 빨리 꺼내는" 행위가 아니다. */}
          {/* 자유 전술판에는 영상이 없다(2026-09-13) — 1스텝짜리 판이라 정지 화면 한 장짜리
              파일이 나온다. 만들 수 있다는 것과 만들 뜻이 있다는 것은 다르다. */}
          {!isBoard && (
          <div style={VIDEO_BOX}>
            {/* 머리는 **글**이다(2026-09-13). 예전에는 이 줄 전체가 시작 버튼이었는데, 기현님
                실기에서 "생성 시작 버튼이 명확했으면" 으로 물렸다 — 제목처럼 생긴 것을 눌러야
                시작된다는 것은 아무 데도 적혀 있지 않았다. 시작은 아래 버튼 하나가 진다. */}
            <div style={VIDEO_HEAD}>
              <span id={videoTitleId} style={ITEM_TITLE}>
                {t('export.video.title')}
              </span>
              <span id={videoDescId} style={ITEM_DESC}>
                {videoSupported === false
                  ? t('export.video.unsupported')
                  : videoEngine === 'wasm'
                    ? t('export.video.software')
                    : t('export.video.desc')}
              </span>
            </div>
            {videoSupported !== false && (
              <>
                {videoCanPickSize && (
                  // 크기 — 720p 기본, 저장하지 않는다(결정 5). 라디오 그룹의 이름은 항목 제목을
                  // 그대로 빌린다(aria-labelledby): "영상 (MP4)" 안의 720p/1080p 라는 말이
                  // legend 를 새로 지어 붙이는 것보다 정확하고, 시트에 글자 한 줄을 덜 얹는다.
                  <fieldset style={SIZE_FIELDSET} aria-labelledby={videoTitleId}>
                    {VIDEO_SIZES.map((s) => (
                      <label key={s} style={SIZE_LABEL}>
                        <input
                          type="radio"
                          name={sizeGroupName}
                          checked={videoSize === s}
                          onChange={() => setVideoSize(s)}
                          style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
                        />
                        {t(s === 720 ? 'export.video.size720' : 'export.video.size1080')}
                      </label>
                    ))}
                  </fieldset>
                )}
                {/* 결정 8 — 범위 칩은 영상에 안 걸린다. 칩이 떠 있을 때(스텝 2장 이상)만 말한다:
                    고를 것이 없는 판에서 "적용되지 않습니다" 는 없는 기능을 설명하는 소음이다. */}
                {drill.steps.length > 1 && <p style={VIDEO_NOTE}>{t('export.video.wholeDrill')}</p>}
              </>
            )}
            {/* 시작 버튼 — **지원 분기 밖**이다. 못 하는 기기에서도 이 버튼만은 남아야
                위 사유 문구(aria-describedby)를 읽어 줄 초점 자리가 있다.
                ⚠️ `disabled` 가 아니라 `aria-disabled` 인 이유가 그것이다(머리말 ④) — 그래서
                클릭 차단은 손으로 한다. 굽는 중·끝난 뒤에는 감춘다: 그 자리는 [취소]·[저장] 이 진다. */}
            {(videoIdle || videoSupported === false) && (
              <div style={VIDEO_STATUS_ROW}>
                <Button
                  variant="primary"
                  aria-disabled={videoBlocked}
                  aria-describedby={videoDescId}
                  onClick={() => {
                    if (!videoBlocked) startVideo();
                  }}
                >
                  {t('export.video.start')}
                </Button>
              </div>
            )}
            {videoSupported !== false && (
              <>
                {video.phase === 'running' && (
                  <div style={VIDEO_STATUS_ROW}>
                    <p role="status" style={VIDEO_STATUS_TEXT}>
                      {/* 첫 onProgress 전에는 프레임 수를 모른다 — `0/0` 은 고장 난 것처럼 보이므로
                          모르는 칸만 '…' 로 둔다(재지 않는 숫자를 지어내지 않는다). */}
                      {t('export.video.progress', {
                        done: video.done,
                        total: video.total > 0 ? video.total : '…',
                        pct: video.total > 0 ? Math.floor((video.done / video.total) * 100) : 0,
                      })}
                    </p>
                    {/* 취소 표시는 엔진이 **실제로 멈춘 뒤**에 뜬다(catch → cancelled). 누르자마자
                        "취소됨" 을 그려 놓고 인코더가 계속 돌면 그 화면은 거짓말이다. */}
                    <Button onClick={() => videoAbortRef.current?.abort()}>{t('export.video.cancel')}</Button>
                  </div>
                )}
                {video.phase === 'done' && (
                  <div style={VIDEO_STATUS_ROW}>
                    <p role="status" style={VIDEO_STATUS_TEXT}>
                      {t('export.video.done', { name: video.name, size: formatBytes(video.bytes) })}
                    </p>
                    {/* ⚠️ 저장은 **여기 클릭에서만** 한다(머리말 ②). 인코딩 직후 자동 저장으로
                        옮기면 iOS 공유 시트가 제스처 만료로 안 열린다.
                        ── ⚠️ 2026-09-13: *"시트는 닫지 않는다 — 공유 시트를 취소한 사람이 다시
                        누를 자리가 있어야 한다"* 를 뒤집는다(기현님 지시). 근거는 지우지 않고
                        **좁힌다**: 그 걱정은 «취소» 에만 해당하는데, 그때는 지금도 열어 둔다.
                        저장이 실제로 끝났을 때만 닫으며, 이는 PNG·ZIP 이 하던 것과 같다. */}
                    <Button variant="primary" onClick={() => void saveVideo()}>
                      {t('export.video.save')}
                    </Button>
                  </div>
                )}
                {video.phase === 'error' && (
                  <div style={VIDEO_STATUS_ROW}>
                    <p role="alert" style={VIDEO_STATUS_TEXT}>
                      {t('export.video.failed')}
                    </p>
                    <Button onClick={startVideo}>{t('export.video.retry')}</Button>
                  </div>
                )}
                {video.phase === 'cancelled' && (
                  <p role="status" style={VIDEO_STATUS_TEXT}>
                    {t('export.video.cancelled')}
                  </p>
                )}
              </>
            )}
          </div>
          )}
          {/* 마지막 칸 — 링크(2026-09-07, PLAN-SHARE-LINK 결정 11).
              ⚠️ 계획서는 이 항목을 "시트 4번째" 라고 적었지만 이 시트의 항목은 지금 **둘**이라
              실제로는 세 번째다. 4번이었던 시절(그림·인쇄·기기 이사 파일)의 [기기 이사 파일]은
              2026-08-20 에 설정 화면으로 옮겨 갔다(이 파일 머리말 ⚠️). 자리는 맨 끝이 맞다 —
              **범위(scope) 컨트롤이 안 걸리는 유일한 항목**이라(링크는 드릴 통째로 간다)
              위 두 칸과 성격이 다르고, 서버·인터넷을 요구하는 쪽이기도 하다.
              범위를 안 보는 것이 왜 결함이 아닌가: 링크로 받는 쪽이 여는 것은 그림이 아니라
              **드릴**이라 스텝 한 장만 잘라 보내면 그건 다른 드릴이다.
              ── ⚠️ 2026-09-08: 위 문단의 *"범위 컨트롤이 안 걸리는 **유일한** 항목"* 은 더 이상
              참이 아니다 — [영상] 도 언제나 드릴 전체다(PLAN-VIDEO-EXPORT 결정 8). 자리 근거는
              뒤 문장 하나로 좁혀졌다: **서버·인터넷을 요구하는 유일한 항목**이라 맨 끝이다
              (영상은 기기 안에서 끝난다). ── */}
          {!isBoard && (
            <SheetItem
              title={t('export.link')}
              desc={t('export.link.desc')}
              onClick={() => {
                onClose();
                setShareOpen(true);
              }}
            />
          )}
        </div>
      </Modal>
      <PrintRoot doc={printDoc} onReady={onPrintReady} view={{ showGrid, showGridLabels, showRuleZones, chairDisc }} />
      <ShareLinkModal open={shareOpen} doc={shareDoc} onClose={() => setShareOpen(false)} returnFocusRef={returnFocusRef} />
    </>
  );
}

const SCOPE_FIELDSET: CSSProperties = { border: 'none', padding: 0, margin: '0 0 14px' };
const SCOPE_LEGEND: CSSProperties = { fontSize: '0.75rem', color: 'var(--faint-text)', fontWeight: 700, padding: 0, marginBottom: 6 };

/** 범위 칩. `aria-pressed` 토글 버튼이다 — 라디오로 만들면 이름·그룹 배선이 늘고, 시트가
 *  "한 번 고르고 사라지는 갈림길"(이 파일 머리말)이라 눌린 상태만 읽히면 충분하다.
 *  표적은 `--hit`(44/56px) 하한을 지킨다(§5.4). */
function ScopeChip({ active, onClick, label }: { active: boolean; onClick(): void; label: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      style={{
        minHeight: 'var(--hit)',
        padding: '0 14px',
        borderRadius: 999,
        fontSize: '0.8125rem',
        fontWeight: 600,
        border: active ? '1.5px solid var(--accent)' : '1px solid var(--border)',
        background: active ? 'color-mix(in srgb, var(--accent) 12%, var(--panel))' : 'var(--panel)',
        color: active ? 'var(--accent-text)' : 'var(--text)',
      }}
    >
      {label}
    </button>
  );
}

const ITEM_STYLE: CSSProperties = {
  display: 'block',
  width: '100%',
  textAlign: 'left',
  // 큰 표적 — §5.4 의 --hit(44/56) 두 줄분. 세 항목이 시트를 꽉 채우는 것이 이 설계의 요점이다.
  minHeight: 'calc(var(--hit) + 18px)',
  padding: '12px 14px',
  borderRadius: 12,
  border: '1px solid var(--border-strong)',
  background: 'transparent',
  color: 'var(--text)',
};

/** 항목 제목·설명 — [영상] 머리 버튼도 같은 글자를 쓴다(항목 넷이 한 눈에 같은 줄로 읽혀야 한다). */
const ITEM_TITLE: CSSProperties = { display: 'block', fontSize: '0.875rem', fontWeight: 700 };
const ITEM_DESC: CSSProperties = { display: 'block', fontSize: '0.71875rem', color: 'var(--muted)', marginTop: 4, lineHeight: 1.5 };

function SheetItem({ title, desc, onClick, testId }: { title: string; desc: ReactNode; onClick: () => void; testId?: string }) {
  return (
    <button type="button" onClick={onClick} style={ITEM_STYLE} data-testid={testId}>
      <span style={ITEM_TITLE}>{title}</span>
      <span style={ITEM_DESC}>{desc}</span>
    </button>
  );
}

// ── 영상 항목의 껍데기 ────────────────────────────────────────────────────────────────
// 다른 셋과 **같은 상자**(ITEM_STYLE)를 쓰되 상자 자신은 버튼이 아니다 — 안에 [취소]·[저장]
// 같은 버튼이 들어오는데 버튼 안에 버튼은 못 넣는다(HTML 이 금지하고, 화면리더도 못 읽는다).
const VIDEO_BOX: CSSProperties = { ...ITEM_STYLE, cursor: 'default' };
/** 상자 안의 머리 버튼 — 테두리·바탕은 상자가 이미 그렸으므로 여기서는 지운다. */
const VIDEO_HEAD: CSSProperties = {
  display: 'block',
  width: '100%',
  textAlign: 'left',
  minHeight: 'var(--hit)',
  padding: 0,
  border: 'none',
  background: 'transparent',
  color: 'var(--text)',
};
const VIDEO_SIZES = [720, 1080] as const satisfies readonly VideoSize[];
const SIZE_FIELDSET: CSSProperties = { display: 'flex', gap: 14, flexWrap: 'wrap', border: 'none', padding: 0, margin: '10px 0 0' };
/** 라디오 한 칸 — 글자까지가 표적이라 `--hit` 하한은 라벨이 진다(§5.4). */
const SIZE_LABEL: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  minHeight: 'var(--hit)',
  fontSize: '0.8125rem',
  fontWeight: 600,
  cursor: 'pointer',
};
const VIDEO_NOTE: CSSProperties = { margin: '6px 0 0', fontSize: '0.6875rem', color: 'var(--faint-text)', lineHeight: 1.5 };
const VIDEO_STATUS_ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 10 };
/** 진행·완료 줄. 파일 이름이 길어도 상자를 밀어내지 않게 줄바꿈을 허용한다(`minWidth: 0`). */
const VIDEO_STATUS_TEXT: CSSProperties = {
  flex: 1,
  minWidth: 0,
  margin: 0,
  fontSize: '0.75rem',
  color: 'var(--text)',
  lineHeight: 1.5,
  overflowWrap: 'anywhere',
};
