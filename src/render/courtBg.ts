// 코트 바닥색 — 판을 그리는 자리 전부가 읽는 값 하나(2027-01-03 기현 지시 "코트 색 선택 가능하게").
//
// prop 이 아니라 컨텍스트인 이유: 그리는 자리가 넷(CourtStage · CourtThumbnail · PresentStage ·
// PrintCourt)이고 부르는 화면은 그보다 많다. 한 곳에서 prop 을 빠뜨리면 그 화면만 초록으로 남는다.
// 값은 SettingsProvider 가 넣는다. Provider 밖(렌더 단위 시험)에서는 기본 초록이다.
// PNG·영상은 React 밖에서 굽는 문자열이라 ExportSheet 가 이 값을 `StaticSceneOpts.courtBg` 로 넘긴다.
import { createContext, useContext } from 'react';
import { COURT_BG } from '../core/colors.ts';

export const CourtBgContext = createContext<string>(COURT_BG);
export const useCourtBg = (): string => useContext(CourtBgContext);
