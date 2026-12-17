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
    kanjiBoxH: string;
    baseHeadPx: number;
    punctH: string;
    baseText: string;
    okuriText: string;
    okuriLongText: string;
    kaeriText: string;
    furiText: string;
    furiCharPx: number;
    tailOverlapPx: number;
    gapY: string;
    gapCol: string;
    wordGap: string;
    longWordGap: string;
  }
> = {
  xs: {
    cellW: 'w-[2.55rem]',
    kanjiBoxH: 'min-h-[1.5rem]',
    baseHeadPx: 24,
    punctH: 'h-[0.95rem]',
    baseText: 'text-[14.5px]',
    okuriText: 'text-[8.5px]',
    okuriLongText: 'text-[8px]',
    kaeriText: 'text-[8px]',
    furiText: 'text-[7.5px]',
    furiCharPx: 8,
    tailOverlapPx: 4,
    gapY: 'gap-[3px]',
    gapCol: 'gap-1',
    wordGap: 'mt-1',
    longWordGap: 'mt-1.5',
  },
  sm: {
    cellW: 'w-[2.9rem]',
    kanjiBoxH: 'min-h-[1.75rem]',
    baseHeadPx: 28,
    punctH: 'h-[1.1rem]',
    baseText: 'text-[17px]',
    okuriText: 'text-[9.5px]',
    okuriLongText: 'text-[8.5px]',
    kaeriText: 'text-[9px]',
    furiText: 'text-[8px]',
    furiCharPx: 9,
    tailOverlapPx: 5,
    gapY: 'gap-1',
    gapCol: 'gap-1.5',
    wordGap: 'mt-1.5',
    longWordGap: 'mt-2',
  },
  md: {
    cellW: 'w-[3.45rem]',
    kanjiBoxH: 'min-h-[2.15rem]',
    baseHeadPx: 34,
    punctH: 'h-[1.35rem]',
    baseText: 'text-[21px]',
    okuriText: 'text-[10.5px]',
    okuriLongText: 'text-[9.5px]',
    kaeriText: 'text-[10.5px]',
    furiText: 'text-[9px]',
    furiCharPx: 10,
    tailOverlapPx: 6,
    gapY: 'gap-1',
    gapCol: 'gap-2.5',
    wordGap: 'mt-2',
    longWordGap: 'mt-2.5',
  },
  lg: {
    cellW: 'w-[4.05rem]',
    kanjiBoxH: 'min-h-[2.5rem]',
    baseHeadPx: 40,
    punctH: 'h-[1.55rem]',
    baseText: 'text-[25px] sm:text-[27px]',
    okuriText: 'text-[11.5px]',
    okuriLongText: 'text-[10px]',
    kaeriText: 'text-[11.5px]',
    furiText: 'text-[10px]',
    furiCharPx: 11,
    tailOverlapPx: 7,
    gapY: 'gap-1.5',
    gapCol: 'gap-3',
    wordGap: 'mt-2',
    longWordGap: 'mt-3',
  },
  xl: {
    cellW: 'w-[4.65rem]',
    kanjiBoxH: 'min-h-[2.95rem]',
    baseHeadPx: 48,
    punctH: 'h-[1.75rem]',
    baseText: 'text-[29px] sm:text-[33px]',
    okuriText: 'text-[12.5px]',
    okuriLongText: 'text-[11px]',
    kaeriText: 'text-[12.5px]',
    furiText: 'text-[10.5px]',
    furiCharPx: 12,
    tailOverlapPx: 8,
    gapY: 'gap-2',
    gapCol: 'gap-4',
    wordGap: 'mt-2.5',
    longWordGap: 'mt-3.5',
  },
};

function renderKaeritenChars(kaeriten: string) {
  const chars = Array.from(kaeriten);
  return (
    <span className="inline-flex flex-col items-center leading-[0.94] font-mincho font-bold">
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
        style={{ writingMode: 'horizontal-tb', textAlign: 'left' }}
      >
        <span className="font-mincho font-bold text-sm leading-none text-[#1F1B18] dark:text-[#F4EFE6]">
          {token.base}
        </span>
      </div>
    );
  }

  const okuriLen = token.okurigana ? Array.from(token.okurigana).length : 0;
  const furiLen = token.furigana ? Array.from(token.furigana).length : 0;
  const hasVisibleKaeri = Boolean(token.kaeriten && !hideKaeriten);
  const hasOkuri = Boolean(token.okurigana);
  const hasTail = hasVisibleKaeri || hasOkuri;

  // 振り仮名が長い場合も下の送り仮名と重ならないよう見出し漢字枠の最小高さを確保
  const headExtraStyle =
    furiLen >= 2
      ? { minHeight: `${Math.max(cfg.baseHeadPx, furiLen * cfg.furiCharPx + 5)}px` }
      : undefined;

  // 振り仮名がない場合のみ漢字の右下・左下の肩へ少し寄せて配置し、振り仮名がある場合は下に余白をとる
  const tailTopOffsetPx = furiLen > 0 ? 1 : -cfg.tailOverlapPx;
  const tailBottomPadClass = okuriLen >= 3 ? 'pb-1.5' : hasTail ? 'pb-1' : '';

  return (
    <div
      className={`relative ${cfg.cellW} ${wordGapClass} ${tailBottomPadClass} flex flex-col items-stretch shrink-0`}
      style={{ writingMode: 'horizontal-tb', textAlign: 'left' }}
    >
      {/* 1. 白文（本文漢字）＋ 右上振り仮名 */}
      <div
        className={`relative w-full ${cfg.kanjiBoxH} flex items-center justify-center shrink-0`}
        style={headExtraStyle}
      >
        {token.furigana && (
          <span
            className={`absolute top-0 right-0.5 ${cfg.furiText} font-sans font-semibold leading-[1.02] pointer-events-none select-none whitespace-nowrap transition-opacity ${
              hideOkurigana
                ? 'opacity-0'
                : 'text-[#5C544B] dark:text-[#C2B8AA]'
            }`}
            style={{
              writingMode: 'vertical-rl',
              textOrientation: 'mixed',
              textAlign: 'left',
              height: 'max-content',
            }}
          >
            {token.furigana}
          </span>
        )}

        <span
          className={`font-mincho font-bold leading-none ${cfg.baseText} ${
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
      </div>

      {/* 2. 返点（左下・上揃え）＆ 送り仮名（右下・上揃えで通常フローに配置し、長さに応じて次の漢字との間隔を自動拡大） */}
      {hasTail && (
        <div
          className="w-full flex items-start justify-between px-0.5 shrink-0"
          style={{ marginTop: `${tailTopOffsetPx}px` }}
        >
          <div className="min-w-[0.75em] flex flex-col items-start justify-start pl-0.5 shrink-0">
            {hasVisibleKaeri && token.kaeriten && (
              <span
                aria-label={`返点 ${token.kaeriten}`}
                className={`${cfg.kaeriText} text-[#1E3F5A] dark:text-[#93C5FD] select-none pointer-events-none`}
              >
                {renderKaeritenChars(token.kaeriten)}
              </span>
            )}
          </div>

          <div className="flex-1 flex justify-end items-start pr-0.5 min-w-0">
            {token.okurigana && (
              <span
                aria-label={`送り仮名 ${token.okurigana}`}
                className={`inline-block ${
                  okuriLen >= 4 ? cfg.okuriLongText : cfg.okuriText
                } font-bold leading-[1.04] tracking-tight transition-opacity select-none whitespace-nowrap ${
                  hideOkurigana
                    ? 'opacity-0'
                    : 'text-[#B83B2A] dark:text-[#FCA5A5]'
                }`}
                style={{
                  writingMode: 'vertical-rl',
                  textOrientation: 'mixed',
                  textAlign: 'left',
                  height: 'max-content',
                }}
              >
                {token.okurigana}
              </span>
            )}
          </div>
        </div>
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
