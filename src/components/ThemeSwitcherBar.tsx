import React from 'react';
import { Moon, Sun, Sparkles } from 'lucide-react';
import {
  SEASON_ORDER,
  SEASON_THEMES,
  SeasonThemeId,
  useAppTheme,
} from '../utils/theme';

interface ThemeSwitcherBarProps {
  compact?: boolean;
  showEffectsToggle?: boolean;
}

export const ThemeSwitcherBar: React.FC<ThemeSwitcherBarProps> = ({
  compact = false,
  showEffectsToggle = false,
}) => {
  const {
    theme,
    isDark,
    setSeason,
    toggleColorMode,
    setEffectsIntensity,
    setTimeMoodMode,
  } = useAppTheme();

  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        <div
          className="inline-flex items-center p-0.5 rounded-lg border border-[#D4CBB8] dark:border-[#3E362E] bg-[#F5F0E6] dark:bg-[#25201C]"
          role="group"
          aria-label="季節テーマ切替"
        >
          {SEASON_ORDER.map(seasonId => {
            const meta = SEASON_THEMES[seasonId];
            const active = theme.season === seasonId;
            return (
              <button
                key={seasonId}
                type="button"
                onClick={() => setSeason(seasonId)}
                title={meta.name}
                aria-pressed={active}
                className={`min-h-[30px] px-2 rounded-md text-[11px] font-mincho font-bold transition-all cursor-pointer wa-btn-spring ${
                  active
                    ? 'text-[#FCF9F2] shadow-xs'
                    : 'text-[#5C544B] dark:text-[#C2B8AA] hover:text-[#1F1B18] dark:hover:text-[#F4EFE6]'
                }`}
                style={
                  active
                    ? { backgroundColor: isDark ? meta.accentDark : meta.accentLight }
                    : undefined
                }
              >
                {meta.sealChar}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={toggleColorMode}
          aria-label={isDark ? '和紙昼モードへ切替' : '墨色ダーク和風モードへ切替'}
          title={isDark ? '昼（和紙モード）へ切替' : '夜（墨色ダーク和風）へ切替'}
          className="min-h-[34px] min-w-[34px] px-2 rounded-lg border border-[#D4CBB8] dark:border-[#3E362E] bg-[#F5F0E6] dark:bg-[#25201C] text-[#1F1B18] dark:text-[#F4EFE6] hover:bg-[#EFE8D8] dark:hover:bg-[#322B24] flex items-center justify-center gap-1 text-xs font-semibold cursor-pointer transition-colors wa-btn-spring"
        >
          {isDark ? (
            <Sun className="w-3.5 h-3.5 text-[#E5B85C]" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-[#1E3F5A]" />
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="p-3.5 rounded-2xl border border-[#E5DEC9] dark:border-[#3E362E] bg-[#F5F0E6] dark:bg-[#25201C] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mincho text-xs font-bold text-[#1F1B18] dark:text-[#F4EFE6]">
          季節と夜の装い
        </span>
        <button
          type="button"
          onClick={toggleColorMode}
          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#CFC5B0] dark:border-[#4B4138] bg-[#FCF9F2] dark:bg-[#1E1A17] text-[11px] font-bold text-[#1F1B18] dark:text-[#F4EFE6] flex items-center gap-1.5 cursor-pointer transition-colors wa-btn-spring"
        >
          {isDark ? (
            <>
              <Moon className="w-3.5 h-3.5 text-[#E5B85C]" />
              <span>墨色・夜</span>
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-[#B46914]" />
              <span>和紙・昼</span>
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="季節の和風テーマ">
        {SEASON_ORDER.map((seasonId: SeasonThemeId) => {
          const meta = SEASON_THEMES[seasonId];
          const active = theme.season === seasonId;
          const chipColor = isDark ? meta.accentDark : meta.accentLight;
          return (
            <button
              key={seasonId}
              type="button"
              onClick={() => setSeason(seasonId)}
              aria-pressed={active}
              className={`min-h-[42px] px-1.5 py-1.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 wa-btn-spring ${
                active
                  ? 'text-[#FCF9F2] border-transparent shadow-sm scale-[1.03]'
                  : 'bg-[#FCF9F2] dark:bg-[#1E1A17] border-[#DDD4C0] dark:border-[#3E362E] text-[#1F1B18] dark:text-[#F4EFE6] hover:bg-[#EFE8D8] dark:hover:bg-[#322B24]'
              }`}
              style={active ? { backgroundColor: chipColor } : undefined}
            >
              <span className="font-mincho text-sm font-bold leading-none">{meta.sealChar}</span>
              <span className="text-[10px] font-medium leading-none opacity-90">
                {meta.shortName}
              </span>
            </button>
          );
        })}
      </div>

      {showEffectsToggle && (
        <div className="space-y-2 pt-2 border-t border-[#E5DEC9] dark:border-[#3E362E] text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[#5C544B] dark:text-[#C2B8AA]">
              <Sparkles className="w-3 h-3" />
              <span>季節・朱印演出</span>
            </span>
            <div className="inline-flex rounded-lg p-0.5 bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#DDD4C0] dark:border-[#3E362E]">
              {([
                { id: 'lively', label: '華やか' },
                { id: 'calm', label: '控えめ' },
              ] as const).map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEffectsIntensity(opt.id)}
                  className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer transition-colors ${
                    theme.effectsIntensity === opt.id
                      ? 'bg-[#B83B2A] text-[#FCF9F2]'
                      : 'text-[#6B635B] dark:text-[#9A8F82]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[#5C544B] dark:text-[#C2B8AA] shrink-0">刻（空模様）</span>
            <div className="inline-flex rounded-lg p-0.5 bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#DDD4C0] dark:border-[#3E362E]">
              {([
                { id: 'auto', label: '自動' },
                { id: 'morning', label: '朝' },
                { id: 'day', label: '昼' },
                { id: 'evening', label: '夕' },
                { id: 'night', label: '夜' },
              ] as const).map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimeMoodMode(opt.id)}
                  className={`px-1.5 py-0.5 rounded-md font-semibold cursor-pointer transition-colors ${
                    (theme.timeMoodMode || 'auto') === opt.id
                      ? 'bg-[#1E3F5A] text-[#FCF9F2]'
                      : 'text-[#6B635B] dark:text-[#9A8F82]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
