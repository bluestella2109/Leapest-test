import React, { useMemo } from 'react';
import { KanbunToken, parseKanbunMarkup } from '../utils/kanbunParser';

export type KanbunGlyphSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface KanbunGlyphTextProps {
  markup: string;
  size?: KanbunGlyphSize;
  /** 赤シートモード時、送り仮名・読み仮名を隠す */
  hideOkurigana?: boolean;
  /** 返点も隠す */
  hideKaeriten?: boolean;
  /** 句点などで複数列に自動分割するか（デフォルト false：訓点を途中で改行・折り返ししない） */
  allowWrap?: boolean;
  className?: string;
}

const SIZE_CONFIG: Record<
  KanbunGlyphSize,
  {
    cellW: string;
    cellMinH: string;
    punctH: string;
    baseText: string;
    okuriText: string;
    okuriLongText: string;
    kaeriText: string;
    furiText: string;
    gapY: string;
    gapCol: string;
    wordGap: string;
    longWordGap: string;
  }
> = {
  xs: {
    cellW: 'w-[2.25rem]',
    cellMinH: 'min-h-[1.85rem]',
    punctH: 'h-[0.95rem]',
    baseText: 'text-[14.5px]',
    okuriText: 'text-[8px]',
    okuriLongText: 'text-[7.5px]',
    kaeriText: 'text-[8px]',
    furiText: 'text-[7.5px]',
    gapY: 'gap-[2px]',
    gapCol: 'gap-1',
    wordGap: 'mt-1',
    longWordGap: 'mt-1.5',
  },
  sm: {
    cellW: 'w-[2.55rem]',
    cellMinH: 'min-h-[2.25rem]',
    punctH: 'h-[1.1rem]',
    baseText: 'text-[17px]',
    okuriText: 'text-[9px]',
    okuriLongText: 'text-[8px]',
    kaeriText: 'text-[9px]',
    furiText: 'text-[8px]',
    gapY: 'gap-0.5',
    gapCol: 'gap-1.5',
    wordGap: 'mt-1.5',
    longWordGap: 'mt-2',
  },
  md: {
    cellW: 'w-[3.2rem]',
    cellMinH: 'min-h-[2.85rem]',
    punctH: 'h-[1.35rem]',
    baseText: 'text-[21px]',
    okuriText: 'text-[10.5px]',
    okuriLongText: 'text-[9px]',
    kaeriText: 'text-[10.5px]',
    furiText: 'text-[9px]',
    gapY: 'gap-1',
    gapCol: 'gap-2.5',
    wordGap: 'mt-2',
    longWordGap: 'mt-2.5',
  },
  lg: {
    cellW: 'w-[3.85rem]',
    cellMinH: 'min-h-[3.4rem]',
    punctH: 'h-[1.55rem]',
    baseText: 'text-[25px] sm:text-[27px]',
    okuriText: 'text-[11.5px]',
    okuriLongText: 'text-[9.5px]',
    kaeriText: 'text-[11.5px]',
    furiText: 'text-[10px]',
    gapY: 'gap-1.5',
    gapCol: 'gap-3',
    wordGap: 'mt-2',
    longWordGap: 'mt-3',
  },
  xl: {
    cellW: 'w-[4.35rem]',
    cellMinH: 'min-h-[3.85rem]',
    punctH: 'h-[1.75rem]',
    baseText: 'text-[29px] sm:text-[33px]',
    okuriText: 'text-[12.5px]',
    okuriLongText: 'text-[10.5px]',
    kaeriText: 'text-[12.5px]',
    furiText: 'text-[10.5px]',
    gapY: 'gap-2',
    gapCol: 'gap-4',
    wordGap: 'mt-2.5',
    longWordGap: 'mt-3.5',
  },
};

function renderKaeritenChars(kaeriten: string) {
  const chars = Array.from(kaeriten);
  return (
    <span className="inline-flex flex-col items-center leading-[0.92] font-mincho font-bold">
      {chars.map((c, idx) => (
        <span key={idx}>{c}</span>
      ))}
    </span>
  );
}

const KanbunTokenBox: React.FC<{
  token: KanbunToken;
  size: KanbunGlyphSize;
  isLongPhrase: boolean;
  hideOkurigana?: boolean;
  hideKaeriten?: boolean;
}> = ({ token, size, isLongPhrase, hideOkurigana = false, hideKaeriten = false }) => {
  const cfg = SIZE_CONFIG[size];
  const wordGapClass = token.gapBefore
    ? isLongPhrase
      ? cfg.longWordGap
      : cfg.wordGap
    : '';

  if (token.isPunctuation) {
    return (
      <div
        className={`relative ${cfg.cellW} ${cfg.punctH} flex items-start justify-end pr-2 select-none shrink-0`}
        style={{ writingMode: 'horizontal-tb' }}
      >
        <span className="font-mincho font-bold text-sm leading-none text-[#1F1B18] dark:text-[#F4EFE6]">
          {token.base}
        </span>
      </div>
    );
  }

  const okuriLen = token.okurigana ? token.okurigana.length : 0;
  const extraPaddingBottom =
    okuriLen >= 5 ? 'pb-4 mb-0.5' : okuriLen >= 3 ? 'pb-2.5' : 'pb-0.5';

  return (
    <div
      className={`relative ${cfg.cellW} ${cfg.cellMinH} ${extraPaddingBottom} ${wordGapClass} flex items-center justify-center shrink-0`}
      style={{ writingMode: 'horizontal-tb' }}
    >
      {/* Furigana (top-right) */}
      {token.furigana && !hideOkurigana && (
        <span
          className={`absolute top-0 right-0.5 ${cfg.furiText} font-sans font-semibold text-[#5C544B] dark:text-[#C2B8AA] leading-none pointer-events-none select-none whitespace-nowrap`}
          style={{ writingMode: 'vertical-rl', textOrientation: 'upright' }}
        >
          {token.furigana}
        </span>
      )}

      {/* Main Character */}
      <span
        className={`font-mincho font-bold leading-none -translate-y-[2px] ${cfg.baseText} ${
          token.isPlaceholder
            ? 'text-[#1E3F5A] dark:text-[#93C5FD]'
            : 'text-[#1F1B18] dark:text-[#F4EFE6]'
        }`}
        style={
          token.base === '〜' || token.base === '～'
            ? { writingMode: 'vertical-rl', textOrientation: 'mixed' }
            : undefined
        }
      >
        {token.base}
      </span>

      {/* 返点：対象文字の左下 */}
      {token.kaeriten && !hideKaeriten && (
        <span
          aria-label={`返点 ${token.kaeriten}`}
          className={`absolute bottom-0.5 left-1 ${cfg.kaeriText} text-[#1E3F5A] dark:text-[#93C5FD] select-none pointer-events-none`}
        >
          {renderKaeritenChars(token.kaeriten)}
        </span>
      )}

      {/* 送り仮名：対象文字の右下 */}
      {token.okurigana && (
        <span
          aria-label={`送り仮名 ${token.okurigana}`}
          className={`absolute bottom-0.5 right-0.5 ${
            okuriLen >= 4 ? cfg.okuriLongText : cfg.okuriText
          } font-bold leading-[0.98] tracking-tight transition-opacity select-none whitespace-nowrap ${
            hideOkurigana
              ? 'opacity-0'
              : 'text-[#B83B2A] dark:text-[#FCA5A5]'
          }`}
          style={{ writingMode: 'vertical-rl', textOrientation: 'upright' }}
        >
          {token.okurigana}
        </span>
      )}
    </div>
  );
};

export const KanbunGlyphText: React.FC<KanbunGlyphTextProps> = ({
  markup,
  size = 'md',
  hideOkurigana = false,
  hideKaeriten = false,
  allowWrap = false,
  className = '',
}) => {
  const cfg = SIZE_CONFIG[size];

  // Keep each kunten phrase in a single continuous vertical column (never break mid-phrase unless explicit \n or ｜ is specified)
  const columns = useMemo(() => {
    const rawCols = (markup || '')
      .split(/\n|｜/)
      .map(s => s.trim())
      .filter(Boolean);

    if (rawCols.length > 1) {
      return rawCols.map(c => parseKanbunMarkup(c));
    }

    const tokens = parseKanbunMarkup(markup);
    if (!allowWrap) return [tokens];

    const groups: KanbunToken[][] = [];
    let current: KanbunToken[] = [];
    for (const tk of tokens) {
      current.push(tk);
      if (tk.base === '。' && current.length > 0) {
        groups.push(current);
        current = [];
      }
    }
    if (current.length > 0) groups.push(current);
    return groups.length > 0 ? groups : [[]];
  }, [markup, allowWrap]);

  return (
    <div
      className={`inline-flex flex-row-reverse items-start justify-center flex-nowrap whitespace-nowrap ${cfg.gapCol} ${className}`}
      style={{ direction: 'ltr' }}
    >
      {columns.map((colTokens, colIdx) => {
        const isLongPhrase = colTokens.length >= 4;
        return (
          <div key={colIdx} className={`flex flex-col items-center shrink-0 ${cfg.gapY}`}>
            {colTokens.map((tk, idx) => (
              <KanbunTokenBox
                key={`${colIdx}-${idx}-${tk.base}`}
                token={tk}
                size={size}
                isLongPhrase={isLongPhrase}
                hideOkurigana={hideOkurigana}
                hideKaeriten={hideKaeriten}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
};
