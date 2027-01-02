// 코트 바닥색 고르기. [보드 설정] 모달과 설정 화면이 같은 부품·같은 값(prefs.courtColor)을 쓴다.
// 색만 보여 주는 견본은 이름을 `ariaLabel` 로 갖는다 — 색은 혼자서 정보를 나르지 않는다(§7.1).
import { COURT_COLORS, COURT_COLOR_KEYS } from '../core/colors.ts';
import { useT } from '../i18n/useT.ts';
import { useSettingsActions, useSettingsState } from '../store/settings/SettingsProvider.tsx';
import { Segmented } from './Segmented.tsx';

/** `showNames` — 견본 옆에 이름까지 적는다. 좁은 모달 단(220px)에는 네 이름이 안 들어가 끈다. */
export function CourtColorPicker({ showNames = false }: { showNames?: boolean }) {
  const { prefs } = useSettingsState();
  const { setPrefs } = useSettingsActions();
  const t = useT();
  return (
    <Segmented
      ariaLabel={t('courtColor.title')}
      value={prefs.courtColor}
      onChange={(v) => setPrefs({ courtColor: v })}
      options={COURT_COLOR_KEYS.map((key) => ({
        value: key,
        ariaLabel: t(`courtColor.${key}`),
        label: (
          <>
            <span
              aria-hidden
              style={{
                width: 20,
                height: 20,
                borderRadius: 5,
                background: COURT_COLORS[key],
                border: '2px solid #ffffff',
                boxShadow: '0 0 0 1px rgba(0,0,0,.6)',
                // 강제색 모드가 배경을 지우면 견본 넷이 같은 네모가 된다.
                forcedColorAdjust: 'none',
              }}
            />
            {showNames && t(`courtColor.${key}`)}
          </>
        ),
      }))}
    />
  );
}
