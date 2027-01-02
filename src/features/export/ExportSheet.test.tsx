// §6.4 내보내기 진입점 — 시트가 **정말로** 4.1/4.4/4.5 의 함수를 부르는가.
//
// 이 파일이 지키는 것 세 가지:
//   ① 닫힌 시트는 DOM 에 표적을 0개 남긴다(첫 화면 표적 예산 ≤40 의 전제).
//   ② 세 항목이 각각 **다른** 경로를 정확히 1회 부른다 — 스파이 호출 횟수 + "누르기 전에는
//      0회" 대조군을 항상 짝으로 둔다("0회라서 통과" 방지).
//   ③ 인쇄는 순서 계약을 지킨다 — window.print 가 불릴 **그 순간** 인쇄 페이지가 DOM 에
//      실재해야 한다(features/print/index.ts 머리말의 "조용한 사고").
//
// rasterize.ts 는 jsdom 에서 돌 수 없다(캔버스·Image 디코딩 없음 — 그 파일 머리말 ⚠️).
// 그래서 **그 모듈만** 모킹한다 — 그림 경로에서 검증할 수 있는 것은 "부르는가 · 무엇을 넘기는가
// · 결과 Blob 을 파일로 떨구는가" 이고, 픽셀은 실기 항목이다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Shape } from '../../model/shape.ts';
import type { NoteId } from '../../core/ids.ts';

vi.mock('./rasterize.ts', () => ({
  rasterizeFrameToPng: vi.fn(async () => ({ blob: new Blob(['png'], { type: 'image/png' }), widthPx: 2048, heightPx: 1400 })),
}));
// 영상 엔진도 jsdom 에서 못 돈다(VideoEncoder·캔버스 없음 — 그 파일 머리말). 모킹해서 **시트가
// 지는 계약**만 본다: 미지원 표시 · 엔진에 무엇을 넘기는가 · 저장은 클릭에서 · 끊기는가.
// 실제 인코딩(치수·길이·프레임 수)은 헤드리스 크롬 검수와 실기 항목이다(PLAN-VIDEO-EXPORT §4).
const { engineMock, encodeMock } = vi.hoisted(() => ({ engineMock: vi.fn(), encodeMock: vi.fn() }));
vi.mock('./video/encodeDrillVideo.ts', () => ({
  videoExportEngine: engineMock,
  encodeDrillVideo: encodeMock,
}));
vi.mock('../../storage/files.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../storage/files.ts')>();
  return { ...actual, downloadBlob: vi.fn() };
});

import { ExportSheet } from './ExportSheet.tsx';
import { backupFileName, sceneFileName, videoFileName } from './exportNames.ts';
import type { VideoExportHooks, VideoExportOpts, VideoExportResult } from './video/encodeDrillVideo.ts';
import { rasterizeFrameToPng } from './rasterize.ts';
import { COURT_COLORS } from '../../core/colors.ts';
import { makeDefaultPrefs, resetPrefs, savePrefs } from '../../storage/prefs.ts';
import { downloadBlob } from '../../storage/files.ts';
import { createDrill } from '../../model/defaults.ts';
import { ToastProvider, useToast } from '../../store/toast/ToastProvider.tsx';
import { PRINT_PAGE_SELECTOR } from '../print/index.ts';
import { SettingsProvider } from '../../store/settings/SettingsProvider.tsx';

const rasterMock = vi.mocked(rasterizeFrameToPng);
const downloadMock = vi.mocked(downloadBlob);

// ExportSheet 가 여는 인쇄 트리(PrintDrillSheet)가 useT()/useLocale()(→ SettingsProvider)을
// 쓴다(C8) — ToastProvider 와 함께 감싼다.
const wrapper = ({ children }: { children: ReactNode }) => (
  <SettingsProvider>
    <ToastProvider>{children}</ToastProvider>
  </SettingsProvider>
);

const drill = createDrill({ courtMode: 'full', title: '자유 전술판', empty: true });

function renderSheet(open: boolean) {
  return render(<ExportSheet open={open} onClose={() => {}} drill={drill} stepIndex={0} showGrid={false} showGridLabels showRuleZones />, { wrapper });
}

/** 토스트는 프로바이더 **상태**에만 있다 — 호스트가 없으면 화면에 안 뜬다(BoardScreen.test 와
 *  같은 프로브 패턴). 버튼을 만들지 않으므로 항목 수 단언과 간섭하지 않는다. */
function ToastProbe() {
  const { toasts } = useToast();
  return (
    <ul>
      {toasts.map((t) => (
        <li key={t.id}>{t.message}</li>
      ))}
    </ul>
  );
}

/** ⚠️ open 을 **진짜 state 로** 든다. 상수 true 로 두면 항목이 onClose 를 불러도 시트가 닫히지
 *  않아, "닫힌 뒤에도 인쇄가 끝까지 간다"(PrintRoot 상주) 같은 계약이 통째로 검증되지 않는다 —
 *  실제로 그렇게 두었더니 PrintRoot 를 시트 안으로 되돌려도 이 파일이 전건 초록이었다. */
function Harness({ onClose, mode }: { onClose?: () => void; mode?: 'board' | 'drill' }) {
  const [open, setOpen] = useState(true);
  return (
    <SettingsProvider>
      <ToastProvider>
        <ExportSheet
          mode={mode}
          open={open}
          onClose={() => {
            setOpen(false);
            onClose?.();
          }}
          drill={drill}
          stepIndex={0}
          showGrid={false}
          showGridLabels
          showRuleZones
        />
        <ToastProbe />
      </ToastProvider>
    </SettingsProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe('닫힌 시트는 예산에 0을 더한다', () => {
  it('닫혀 있으면 세 항목도 인쇄 트리도 DOM 에 없다', () => {
    renderSheet(false);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelectorAll('button')).toHaveLength(0);
    expect(document.querySelectorAll(PRINT_PAGE_SELECTOR)).toHaveLength(0);
  });

  it('대조군: 열면 세 항목이 실제로 생긴다 — 위 it 이 "아무것도 못 찾는 선택자" 로 통과한 것이 아니다', () => {
    renderSheet(true);
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    for (const name of [/^그림 \(PNG\)/, /^인쇄 · PDF/, /^영상 만들기$/, /^링크로 공유/]) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
    // 2026-08-20 — [기기 이사 파일 (JSON)] 항목은 설정 화면으로 옮겼다(SettingsScreen.test.tsx).
    expect(screen.queryByRole('button', { name: /기기 이사 파일/ })).toBeNull();
    // 항목 4 + 닫기 1 = 5. 항목이 늘면 여기가 먼저 운다(§6.4 "큰 표적").
    // ⚠️ 2026-09-07: 2 → 3 (PLAN-SHARE-LINK 결정 11 의 [링크로 공유]). 옛 숫자를 지우지 않고
    //    적어 두는 이유는 이 단언의 뜻이 "항목이 몇 개냐" 가 아니라 **"몰래 늘지 않는다"** 라서다.
    // ⚠️ 2026-09-08: 3 → 4 ([영상 (MP4)], PLAN-VIDEO-EXPORT). 영상은 상태를 갖는 항목이지만
    //    **머리 버튼은 하나**다 — [취소]·[저장]·[다시] 는 그 단계에 들어가야 생긴다(여기는 idle).
    //    크기 라디오는 role=radio 라 이 수에 안 든다.
    // ⚠️ 2026-09-13: 영상의 그 버튼은 이제 **머리가 아니라 [영상 만들기]** 다(기현님 지시 —
    //    제목처럼 생긴 것을 눌러야 시작되는 것이 안 보였다). 수는 그대로 5 다.
    expect(screen.getAllByRole('button')).toHaveLength(5);
  });
});

// 2026-09-13 기현님 지시 — 자유 전술판에는 [영상]·[링크로 공유] 가 **아예 없다**. 근거는
// 전술판이 1스텝짜리 판이라는 것이다(storage/board.ts): 영상은 정지 화면 한 장, 링크는 저장도
// 안 된 판을 받는 쪽 라이브러리에 드릴로 앉힌다. 대조군(드릴 쪽 5개)은 위 "세 항목" it 이 진다.
describe('[보드] 시트에서 빠지는 두 칸', () => {
  it('자유 전술판에는 [영상]·[링크로 공유] 가 없고, 그림·인쇄는 그대로다', async () => {
    engineMock.mockResolvedValue('webcodecs');
    render(<Harness mode="board" />);
    expect(screen.getByRole('button', { name: /^그림 \(PNG\)/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^인쇄 · PDF/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^영상 만들기$/ }), '정지 화면 한 장짜리 영상을 권하지 않는다').toBeNull();
    expect(screen.queryByText(/^영상 \(MP4\)/), '항목 제목도 남으면 안 된다').toBeNull();
    expect(screen.queryByRole('button', { name: /^링크로 공유/ }), '저장도 안 된 판을 드릴로 넘기지 않는다').toBeNull();
    // 항목 2 + 닫기 1 = 3. 드릴 쪽 5와 짝을 이룬다.
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });
});

describe('[그림] → 4.4 의 래스터 어댑터를 부른다', () => {
  it('누르기 전 0회 · 누른 뒤 정확히 1회, 그리고 그 Blob 이 downloadBlob 으로 간다', async () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    expect(rasterMock).toHaveBeenCalledTimes(0); // 대조군 — 렌더만으로는 안 부른다
    expect(downloadMock).toHaveBeenCalledTimes(0);

    await userEvent.click(screen.getByRole('button', { name: /^그림 \(PNG\)/ }));
    await waitFor(() => expect(downloadMock).toHaveBeenCalledTimes(1));
    expect(rasterMock).toHaveBeenCalledTimes(1);

    const [frame, opts] = rasterMock.mock.calls[0]!;
    // 장면은 지금 판에서 나온다 — 코트·팀·규칙존 스위치가 화면 값 그대로 실린다.
    expect(opts.mode).toBe('full');
    expect(opts.teams).toBe(drill.teams);
    expect(opts.showRuleZones).toBe(true);
    expect(opts.showGrid).toBe(false);
    // step.name 은 과제⑦ 이후 로드 경로에서 항상 '' 다 — 여기 픽스처도 마찬가지라
    // stepName 이 ''로 찍히는 것 자체는 의미 있는 대조가 아니다. note 에서 뽑아오는
    // 실제 계약은 바로 아래 별도 it 이 진다(검증 결함 수정, 2026-08-17).
    expect(opts.caption).toEqual({ title: '자유 전술판', stepIndex: 0, stepCount: 1, stepName: '' });
    expect(frame.stepIndex).toBe(0);

    const [blob, filename] = downloadMock.mock.calls[0]!;
    expect(blob.type).toBe('image/png');
    expect(filename).toBe(sceneFileName('자유 전술판', 0));
    expect(filename).toMatch(/\.png$/);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('고른 코트 색이 옵션에 실린다 — 빠지면 화면은 나무색인데 그림·영상만 초록이다', async () => {
    savePrefs({ ...makeDefaultPrefs(), courtColor: 'wood' });
    renderSheet(true);
    await userEvent.click(screen.getByRole('button', { name: /^그림 \(PNG\)/ }));
    await waitFor(() => expect(rasterMock).toHaveBeenCalledTimes(1));
    expect(rasterMock.mock.calls[0]![1].courtBg).toBe(COURT_COLORS.wood);
    resetPrefs();
  });

  it('그 스텝의 작도 도형이 옵션에 실린다 — 화면에는 있고 PNG 에만 없던 사고(2026-08-17 기현님 신고)', async () => {
    // 도형은 `RenderFrame` 에 없다(보간하지 않는 **표시**라 스텝이 갖는다). 그래서 프레임만
    // 넘기면 조용히 빠진다 — 여기가 그 한 줄을 세는 자리다.
    const shape: Shape = { id: 'sh_1', kind: 'rect', x: 120, y: 90, w: 80, h: 60, rot: 15 };
    const withShape = { ...drill, steps: [{ ...drill.steps[0]!, shapes: [shape] }] };
    render(
      <SettingsProvider>
        <ToastProvider>
          <ExportSheet open onClose={() => {}} drill={withShape} stepIndex={0} showGrid={false} showGridLabels showRuleZones />
        </ToastProvider>
      </SettingsProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: /^그림 \(PNG\)/ }));
    await waitFor(() => expect(rasterMock).toHaveBeenCalledTimes(1));
    expect(rasterMock.mock.calls[0]![1].shapes).toEqual([shape]);
    // 대조군 — 도형이 없는 판은 빈 목록이다(위 단언이 "무엇이든 통과" 가 아니다).
    expect(drill.steps[0]!.shapes).toEqual([]);
  });

  it('그 스텝의 표시 순서가 4번째 인자로 실린다 — 판에서 올린 도형이 PNG 에서만 칩 뒤로 숨는 사고(2026-09-06)', async () => {
    // 순서도 도형처럼 `RenderFrame` 에 없다(스텝이 갖는다). 기본층은 도형→메모인데 여기서는
    // 메모→도형으로 뒤집어 두었으므로, 인자가 빠지거나 기본층으로 접히면 답이 갈린다.
    const shape: Shape = { id: 'sh_1', kind: 'rect', x: 120, y: 90, w: 80, h: 60, rot: 0 };
    const step = { ...drill.steps[0]!, shapes: [shape], notes: [{ id: 'nt_1' as NoteId, x: 120, y: 90, text: '메모' }], zOrder: ['nt_1', 'sh_1'] };
    render(
      <SettingsProvider>
        <ToastProvider>
          <ExportSheet open onClose={() => {}} drill={{ ...drill, steps: [step] }} stepIndex={0} showGrid={false} showGridLabels showRuleZones />
        </ToastProvider>
      </SettingsProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: /^그림 \(PNG\)/ }));
    await waitFor(() => expect(rasterMock).toHaveBeenCalledTimes(1));
    expect(rasterMock.mock.calls[0]![3]?.map((r) => r.id)).toEqual(['nt_1', 'sh_1']);
  });

  it('캡션 stepName 은 note 첫 줄에서 온다 — name 필드는 항상 비므로 note 가 유일한 통로다(검증 결함 수정, 2026-08-17)', async () => {
    const withNote = { ...drill, steps: [{ ...drill.steps[0]!, note: '어깨너비 확인\n두 번째 줄' }] };
    render(
      <SettingsProvider>
        <ToastProvider>
          <ExportSheet open onClose={() => {}} drill={withNote} stepIndex={0} showGrid={false} showGridLabels showRuleZones />
        </ToastProvider>
      </SettingsProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: /^그림 \(PNG\)/ }));
    await waitFor(() => expect(rasterMock).toHaveBeenCalledTimes(1));
    // 첫 줄만 — 둘째 줄(본문)은 PNG 에 그릴 자리가 없는 한 줄짜리 캡션이라 섞이면 안 된다.
    expect(rasterMock.mock.calls[0]![1]!.caption!.stepName).toBe('어깨너비 확인');
  });

  it('래스터가 실패하면 파일을 떨구지 않고 그 사유를 토스트로 말한다', async () => {
    rasterMock.mockRejectedValueOnce(new Error('이 브라우저에서는 그림으로 내보낼 수 없습니다.'));
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: /^그림 \(PNG\)/ }));
    await waitFor(() => expect(screen.getByText('이 브라우저에서는 그림으로 내보낼 수 없습니다.')).toBeTruthy());
    // 대조군의 반대편 — 실패 경로에서는 다운로드가 0회여야 한다(반쪽 파일이 떨어지면 안 된다).
    expect(downloadMock).toHaveBeenCalledTimes(0);
  });
});

describe('[인쇄] → 4.5 의 인쇄 트리를 세운 뒤에 print() 한다', () => {
  it('print 가 불린 그 순간 인쇄 페이지가 DOM 에 실재한다 (순서가 계약이다)', async () => {
    const pagesAtPrint: number[] = [];
    const printSpy = vi.fn(() => {
      pagesAtPrint.push(document.querySelectorAll(PRINT_PAGE_SELECTOR).length);
    });
    const original = window.print;
    window.print = printSpy;
    try {
      render(<Harness />);
      // 대조군 — 누르기 전에는 페이지도 0장이고 print 도 0회다.
      expect(document.querySelectorAll(PRINT_PAGE_SELECTOR)).toHaveLength(0);
      expect(printSpy).toHaveBeenCalledTimes(0);

      await userEvent.click(screen.getByRole('button', { name: /^인쇄 · PDF/ }));
      await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
      // ★ 이 단언이 4.5 머리말의 "조용한 사고"(빈 문서 인쇄)를 막는 자리다.
      expect(pagesAtPrint).toEqual([drill.steps.length]);
      // ★ 그리고 그 일은 **시트가 닫힌 뒤에** 일어난다 — PrintRoot 가 시트 안에 살면 여기서 죽는다.
      expect(screen.queryByRole('dialog')).toBeNull();
    } finally {
      window.print = original;
    }
  });

  it('인쇄가 끝나면 인쇄 트리를 걷는다 — 화면에 60장짜리 사본이 남아 있으면 안 된다', async () => {
    const original = window.print;
    window.print = vi.fn();
    try {
      render(<Harness />);
      await userEvent.click(screen.getByRole('button', { name: /^인쇄 · PDF/ }));
      await waitFor(() => expect(document.querySelectorAll(PRINT_PAGE_SELECTOR)).toHaveLength(0));
    } finally {
      window.print = original;
    }
  });
});

// 2026-08-20 — [기기 이사 파일 (JSON)] 항목 자체가 이 시트에서 은퇴했다(SettingsScreen.tsx
// [데이터] 구역으로 이사). backup 봉투가 실제로 만들어지는지는 이제
// SettingsScreen.test.tsx '데이터 내보내기' 절이 본다 — 그 화면이 유일한 소비처다.

describe('파일 이름 조립 (4.1 이 "4.7 이 조립한다" 고 남긴 자리)', () => {
  it('백업은 날짜가 붙은 .spin.backup.json 이고, 이름 세그먼트는 언어 중립이다', () => {
    expect(backupFileName(new Date(2026, 7, 12, 9, 30).getTime())).toBe('SPIN_backup_20260812.spin.backup.json');
  });

  it('그림은 1-based 스텝 번호가 붙는다 — 캡션의 n/N 과 같은 숫자여야 짝이 지어진다', () => {
    expect(sceneFileName('측면 돌파', 0)).toBe('SPIN_측면 돌파_01.png');
    expect(sceneFileName('측면 돌파', 4)).toBe('SPIN_측면 돌파_05.png');
    // ★ 두 자리 패딩이 없으면 탐색기가 1, 10, 11, 2 로 정렬한다(2026-08-27).
    expect(sceneFileName('측면 돌파', 9)).toBe('SPIN_측면 돌파_10.png');
    expect(sceneFileName('측면 돌파', 59)).toBe('SPIN_측면 돌파_60.png');
  });

  it('파일 이름에 쓸 수 없는 글자는 slugify 가 막는다', () => {
    expect(sceneFileName('a/b:c', 0)).toBe('SPIN_a-b-c_01.png');
  });
});

// ── 내보내기 범위 (기현 지시 2026-08-27) ────────────────────────────────────────────────
// *"드릴 편집 화면에서 png,인쇄 내보내기에서 어떤 스텝을 내보낼건가 라는 기준이 없음.
//  선택한것만, 또는 전체를 고르게 해야함"* / *"호환성 때문에 여러개면 zip으로 가자 한개면 png고."*
describe('내보내기 범위', () => {
  /** 스텝 n 장짜리 드릴. 각 스텝 id 가 달라야 체크 목록을 만들 수 있다. */
  const drillOf = (n: number) => {
    const base = createDrill({ courtMode: 'full', title: '범위 드릴', empty: true });
    const s0 = base.steps[0]!;
    return { ...base, steps: Array.from({ length: n }, (_, i) => ({ ...s0, id: `st_${i}` as typeof s0.id })) };
  };
  const sheetOf = (d: ReturnType<typeof drillOf>, stepIndex = 0, checked?: ReadonlySet<string>) =>
    render(
      <ExportSheet
        open
        onClose={() => {}}
        drill={d}
        stepIndex={stepIndex}
        checkedStepIds={checked as ReadonlySet<never> | undefined}
        showGrid={false}
        showGridLabels
        showRuleZones
      />,
      { wrapper },
    );

  it('스텝이 여럿이면 [이 스텝]·[전체] 가 뜨고, 체크가 없으면 [선택한 N장] 은 안 뜬다', () => {
    sheetOf(drillOf(4));
    expect(screen.getByRole('button', { name: /이 스텝/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /전체 4장/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /선택한/ }), '고를 수 없는 것을 보여 주지 않는다').toBeNull();
    // 대조군 — 스텝이 1장이면 범위 컨트롤이 아예 없다(보드에는 고를 것이 없다).
    cleanup();
    sheetOf(drillOf(1));
    // ⚠️ 2026-09-08: 패턴을 `/전체/` 에서 칩 문구 전체(`전체 N장`)로 좁혔다 — [영상] 항목의
    //    설명("드릴 전체를 30fps…")이 느슨한 패턴에 걸려 이 단언이 거짓 실패를 냈다.
    expect(screen.queryByRole('button', { name: /전체 \d+장/ })).toBeNull();
  });

  it('★ 사이드바 체크가 있으면 그것이 기본값이다', () => {
    sheetOf(drillOf(4), 0, new Set(['st_1', 'st_2']));
    const chip = screen.getByRole('button', { name: /선택한 2장/ });
    expect(chip.getAttribute('aria-pressed'), '열자마자 선택 범위가 잡혀 있어야 한다').toBe('true');
    expect(screen.getByRole('button', { name: /이 스텝/ }).getAttribute('aria-pressed')).toBe('false');
  });

  it('★ 지금 보고 있는 스텝을 굽는다 — stepIndex={0} 하드코딩 회귀 방지', async () => {
    // 2026-08-27 이전에는 FunctionBar 가 0 을 박아 두어 **3번 스텝을 보며 눌러도 1번**이
    // 구워졌다. 여기서 그 배선을 세운다.
    sheetOf(drillOf(4), 2);
    await userEvent.click(screen.getByRole('button', { name: /^그림 \(PNG\)/ }));
    await waitFor(() => expect(rasterMock).toHaveBeenCalledTimes(1));
    expect(rasterMock.mock.calls[0]![0].stepIndex, '보고 있던 3번 스텝(index 2)이어야 한다').toBe(2);
    expect(downloadMock.mock.calls[0]![1]).toBe('SPIN_범위 드릴_03.png'); // 1-based + 두 자리 패딩
    expect(downloadMock.mock.calls[0]![0].type).toBe('image/png');
  });

  it('★ 여러 장이면 ZIP 한 벌이다 — 낱개 순차 다운로드가 아니다', async () => {
    sheetOf(drillOf(4));
    await userEvent.click(screen.getByRole('button', { name: /전체 4장/ }));
    await userEvent.click(screen.getByRole('button', { name: /^그림 \(PNG\)/ }));
    await waitFor(() => expect(downloadMock).toHaveBeenCalledTimes(1));
    // 굽기는 4번, 다운로드는 **1번**이다.
    expect(rasterMock).toHaveBeenCalledTimes(4);
    const [blob, name] = downloadMock.mock.calls[0]!;
    expect(name).toMatch(/\.png\.zip$/);
    expect(blob.type).toBe('application/zip');
  });

  it('★ 선택한 스텝만 굽는다 — 체크한 것 그대로', async () => {
    sheetOf(drillOf(5), 0, new Set(['st_1', 'st_3']));
    await userEvent.click(screen.getByRole('button', { name: /^그림 \(PNG\)/ }));
    await waitFor(() => expect(downloadMock).toHaveBeenCalledTimes(1));
    expect(rasterMock).toHaveBeenCalledTimes(2);
    expect(rasterMock.mock.calls.map((c) => c[0].stepIndex)).toEqual([1, 3]);
  });

  it('★ 인쇄도 같은 범위를 쓴다 — 그림과 종이가 다른 스텝을 내면 안 된다', async () => {
    // 인쇄 페이지는 `window.print` 가 불리는 **그 순간에만** DOM 에 있다(끝나면 철거된다) —
    // 그래서 스파이 안에서 센다. 위 '순서가 계약이다' 와 같은 수법이다.
    const seen: (string | null)[] = [];
    const original = window.print;
    window.print = vi.fn(() => {
      seen.push(...[...document.querySelectorAll('[data-print-page="step"]')].map((e) => e.getAttribute('data-step-index')));
    });
    try {
      sheetOf(drillOf(5), 0, new Set(['st_1', 'st_3']));
      await userEvent.click(screen.getByRole('button', { name: /^인쇄 · PDF/ }));
      await waitFor(() => expect(seen.length).toBeGreaterThan(0));
      // 두 장만, 그리고 번호는 **원래 스텝 번호**를 유지한다(1,2 로 다시 매기지 않는다).
      expect(seen).toEqual(['1', '3']);
    } finally {
      window.print = original;
    }
  });
});

// ── 영상 (MP4) — 2026-09-08, PLAN-VIDEO-EXPORT 결정 2·5·7·9·10 ─────────────────────────
// 시트가 지는 계약 넷만 본다(엔진은 위에서 모킹했다). 이 절을 지우면 새는 것: 미지원 기기에서
// 사유를 못 듣고 누르는 헛수고, 영상만 다른 코트로 구워지는 사고(장면 옵션 드리프트), 인코딩이
// 끝나자마자 저장해 iOS 공유 시트가 안 열리는 회귀, 시트를 닫아도 계속 도는 인코더.
describe('[영상] 미지원 · 인코딩 · 저장 · 끊기', () => {
  const RESULT: VideoExportResult = {
    engine: 'webcodecs',
    blob: new Blob(['mp4'], { type: 'video/mp4' }),
    bytes: 1234567,
    frames: 90,
    durationMs: 3000,
    width: 1280,
    height: 720,
  };

  beforeEach(() => {
    engineMock.mockResolvedValue('webcodecs');
    encodeMock.mockResolvedValue(RESULT);
  });

  /** 시작 버튼 — **미지원일 때도 DOM 에 남는다**(disabled 가 아니라 aria-disabled 라서).
   *  2026-09-13 이전에는 항목 머리(제목 줄) 자체가 이 버튼이었다. */
  const head = () => screen.getByRole('button', { name: /^영상 만들기$/ });
  const describedText = () => document.getElementById(head().getAttribute('aria-describedby') ?? '')?.textContent ?? '';

  it('미지원 브라우저: aria-disabled 이고 사유가 설명으로 걸리며, 눌러도 인코딩이 시작되지 않는다', async () => {
    engineMock.mockResolvedValue(null);
    render(<Harness />);
    await waitFor(() => expect(head().getAttribute('aria-disabled')).toBe('true'));
    const reason = describedText();
    await userEvent.click(head());
    expect(encodeMock, '못 하는 기기에서 누르면 아무 일도 안 일어나야 한다').toHaveBeenCalledTimes(0);

    // ★ 대조군 — 지원되는 기기에서는 같은 자리의 **설명이 달라진다.** 이 짝이 없으면 위 단언은
    //   "설명이 늘 같은 글자" 여도 통과한다(사유를 안 갈아 끼우는 회귀를 못 잡는다).
    cleanup();
    engineMock.mockResolvedValue('webcodecs');
    render(<Harness />);
    await waitFor(() => expect(head().getAttribute('aria-disabled')).toBe('false'));
    expect(describedText()).not.toBe(reason);
  });

  it('720p 기본 · PNG 와 같은 장면 옵션 · 캡션 틀이 엔진으로 가고, 저장은 [저장] 클릭에서만 한다', async () => {
    render(<Harness />);
    await waitFor(() => expect(head().getAttribute('aria-disabled')).toBe('false'));
    expect(encodeMock).toHaveBeenCalledTimes(0); // 대조군 — 렌더만으로는 안 부른다

    await userEvent.click(head());
    await waitFor(() => expect(encodeMock).toHaveBeenCalledTimes(1));
    const opts = encodeMock.mock.calls[0]![1] as VideoExportOpts;
    expect(encodeMock.mock.calls[0]![0], '지금 판 그대로 간다').toBe(drill);
    expect(opts.size, '열 때마다 720p 로 시작한다(결정 5 — 저장하지 않는다)').toBe(720);
    // ★ 장면 옵션은 PNG 가 넘기는 것과 **같은 값**이어야 한다(결정 10). 한 칸이 갈리면 카톡으로
    //   보낸 영상만 코트·진영이 다르다 — PNG 쪽에서 실제로 났던 사고들이다(bakeOne 주석).
    expect(opts.scene).toMatchObject({
      mode: 'full',
      size: drill.courtSize,
      defense: drill.defense,
      showGrid: false,
      showGridLabels: true,
      showRuleZones: true,
    });
    expect(opts.caption?.title).toBe('자유 전술판');

    // ★ 인코딩이 끝난 것만으로는 파일이 떨어지지 않는다 — iOS 공유 시트는 사용자 제스처
    //   안에서만 열린다(결정 9).
    const save = await screen.findByRole('button', { name: '저장' });
    expect(downloadMock).toHaveBeenCalledTimes(0);
    expect(screen.getByRole('status').textContent, '완료 줄은 파일 크기를 사람 단위로 읽어 준다').toMatch(/1\.2 MB/);

    await userEvent.click(save);
    expect(downloadMock).toHaveBeenCalledTimes(1);
    const [blob, name] = downloadMock.mock.calls[0]!;
    expect(blob.type).toBe('video/mp4');
    expect(name).toBe(videoFileName(drill));
    expect(name).toMatch(/\.mp4$/);
  });

  // 2026-09-13 기현님 지시: 저장하면 시트를 닫는다. 그런데 **취소했을 때는 닫지 않는다** —
  // 옛 주석이 지키던 것이 그것이고(공유 시트를 물린 사람이 다시 누를 자리), 그 걱정은 아직 참이다.
  // 둘을 한 it 에서 보는 이유: 한쪽만 있으면 "늘 닫는다"·"늘 안 닫는다" 가 통과한다.
  it('저장이 끝나면 시트가 닫히고, 사람이 물리면 열린 채로 남는다', async () => {
    downloadMock.mockResolvedValue('saved');
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    await waitFor(() => expect(head().getAttribute('aria-disabled')).toBe('false'));
    await userEvent.click(head());
    await userEvent.click(await screen.findByRole('button', { name: '저장' }));
    await waitFor(() => expect(onClose, '저장했으면 닫는다').toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/저장했습니다/), '저장했다고 말해 준다').toBeTruthy();

    cleanup();
    downloadMock.mockResolvedValue('cancelled');
    const onClose2 = vi.fn();
    render(<Harness onClose={onClose2} />);
    await waitFor(() => expect(head().getAttribute('aria-disabled')).toBe('false'));
    await userEvent.click(head());
    const save = await screen.findByRole('button', { name: '저장' });
    await userEvent.click(save);
    await waitFor(() => expect(downloadMock).toHaveBeenCalledTimes(2));
    expect(onClose2, '물렸으면 다시 누를 자리를 남긴다').toHaveBeenCalledTimes(0);
    expect(save.isConnected, '[저장] 버튼이 그대로 있어야 다시 누른다').toBe(true);
    expect(screen.queryByText(/저장했습니다/), '물렸는데 저장했다고 말하면 거짓말이다').toBeNull();
  });

  /** 끝나지 않는 인코딩 — signal 을 붙잡아 두고 abort 될 때만 취소로 끝난다. */
  const hangingEncode = () => {
    const box: { signal?: AbortSignal } = {};
    encodeMock.mockImplementation(
      (_d: unknown, _o: unknown, hooks: VideoExportHooks) =>
        new Promise((_resolve, reject) => {
          box.signal = hooks.signal;
          hooks.onProgress?.(3, 90);
          hooks.signal?.addEventListener('abort', () => reject(new DOMException('취소', 'AbortError')));
        }),
    );
    return box;
  };

  it('[취소] 는 엔진에 준 signal 을 실제로 끊고, 화면은 다시 시작할 수 있는 자리로 돌아온다', async () => {
    const box = hangingEncode();
    render(<Harness />);
    await waitFor(() => expect(head().getAttribute('aria-disabled')).toBe('false'));
    await userEvent.click(head());

    const cancel = await screen.findByRole('button', { name: '취소' });
    // 진행 줄은 엔진이 보고한 n/N 을 그대로 읽는다(결정 9) — 지어낸 숫자가 아니다.
    expect(screen.getByRole('status').textContent).toMatch(/3\/90/);
    expect(box.signal!.aborted, '대조군 — 누르기 전에는 안 끊겨 있다').toBe(false);

    await userEvent.click(cancel);
    expect(box.signal!.aborted).toBe(true);
    // 취소는 오류가 아니다 — 머리 버튼이 다시 눌린다.
    await waitFor(() => expect(head().getAttribute('aria-disabled')).toBe('false'));
  });

  it('시트를 닫으면 인코딩을 끊는다 — 화면 없는 곳에서 계속 도는 인코더는 배터리·메모리만 먹는다', async () => {
    const box = hangingEncode();
    render(<Harness />);
    await waitFor(() => expect(head().getAttribute('aria-disabled')).toBe('false'));
    await userEvent.click(head());
    await waitFor(() => expect(box.signal).toBeTruthy());
    expect(box.signal!.aborted).toBe(false); // 대조군

    await userEvent.click(screen.getByRole('button', { name: '내보내기 닫기' }));
    await waitFor(() => expect(box.signal!.aborted).toBe(true));
  });
});
