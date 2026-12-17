import React from 'react';
import { JodoshiConjugations, JodoshiEntry, JodoshiMeaningItem } from '../data/jodoshiData';

export interface ConjugationRowDef {
  key: keyof JodoshiConjugations;
  label: string;
}

export const CONJUGATION_ROWS: ConjugationRowDef[] = [
  { key: 'mizen', label: '未然形' },
  { key: 'renyo', label: '連用形' },
  { key: 'shushi', label: '終止形' },
  { key: 'rentai', label: '連体形' },
  { key: 'izen', label: '已然形' },
  { key: 'meirei', label: '命令形' },
];

/**
 * Convert ASCII parentheses to fullwidth for uniform vertical CJK bracket orientation,
 * without mutating underlying stored data.
 */
function toVerticalGlyphText(raw: string): string {
  const cleaned = (raw || '')
    .replace(/\(/g, '（')
    .replace(/\)/g, '）')
    .trim();
  return cleaned === '◯' || cleaned === '○' ? '―' : cleaned;
}

/**
 * Split conjugation values into RIGHT and LEFT vertical columns:
 * 1) '/' separated: left of '/' -> RIGHT track, right of '/' -> LEFT track (preserving blank side)
 * 2) '〈...〉' alternate form (e.g. む〈ん〉, むず〈んず〉, けむ〈けん〉): base -> RIGHT track, 〈...〉 -> LEFT track
 * Both sides enforce `wa-vertical-nowrap` so vertical text NEVER wraps mid-word.
 */
function splitConjugationSides(raw: string): {
  isSplit: boolean;
  rightText: string;
  leftText: string;
} {
  const val = (raw || '').trim();
  if (val.includes('/')) {
    const slashIdx = val.indexOf('/');
    return {
      isSplit: true,
      rightText: toVerticalGlyphText(val.slice(0, slashIdx)),
      leftText: toVerticalGlyphText(val.slice(slashIdx + 1)),
    };
  }

  const angleMatch = val.match(/^([^〈]+)(〈[^〉]+〉.*)$/);
  if (angleMatch) {
    return {
      isSplit: true,
      rightText: toVerticalGlyphText(angleMatch[1]),
      leftText: toVerticalGlyphText(angleMatch[2]),
    };
  }

  return {
    isSplit: false,
    rightText: toVerticalGlyphText(val),
    leftText: '',
  };
}

/**
 * Renders a conjugation cell vertically without arbitrary mid-word line breaks.
 * - '/' left side -> RIGHT column, '/' right side -> LEFT column (empty side kept blank)
 * - '〈...〉' variant -> main form on RIGHT column, '〈...〉' on LEFT column
 */
export const VerticalConjugationCell: React.FC<{
  value: string;
  compact?: boolean;
}> = ({ value, compact = false }) => {
  const { isSplit, rightText, leftText } = splitConjugationSides(value);
  const singleTextCls = compact
    ? 'text-[11px] sm:text-xs'
    : 'text-[12px] sm:text-[13px]';
  const splitTextCls = compact
    ? 'text-[10px] sm:text-[11px]'
    : 'text-[11px] sm:text-xs';

  if (!isSplit) {
    return (
      <div className="w-full text-center py-0.5">
        <span
          className={`wa-vertical-nowrap inline-block font-mincho font-semibold leading-none tracking-normal align-middle ${singleTextCls}`}
        >
          {rightText}
        </span>
      </div>
    );
  }

  return (
    <div className="wa-jodoshi-split-grid w-fit mx-auto items-center gap-0.5 py-0.5">
      {/* Visual LEFT track: right of '/' OR 〈...〉 */}
      <div className="text-center min-w-[0.9rem]">
        {leftText ? (
          <span
            className={`wa-vertical-nowrap inline-block font-mincho font-semibold leading-none tracking-normal align-middle ${splitTextCls}`}
          >
            {leftText}
          </span>
        ) : (
          <span className="invisible select-none text-[10px]" aria-hidden="true">
            あ
          </span>
        )}
      </div>

      {/* Visual RIGHT track: left of '/' OR main form before 〈...〉 */}
      <div className="text-center min-w-[0.9rem]">
        {rightText ? (
          <span
            className={`wa-vertical-nowrap inline-block font-mincho font-semibold leading-none tracking-normal align-middle ${splitTextCls}`}
          >
            {rightText}
          </span>
        ) : (
          <span className="invisible select-none text-[10px]" aria-hidden="true">
            あ
          </span>
        )}
      </div>
    </div>
  );
};

/**
 * Strictly VERTICAL conjugation table used across Detail Modal, Flashcard, and Timer:
 * Top-to-bottom order: 基本形 → 未然形 → 連用形 → 終止形 → 連体形 → 已然形 → 命令形
 * Labels sit on the right column, matching traditional vertical Japanese charts.
 */
export const VerticalConjugationTable: React.FC<{
  entry: JodoshiEntry;
  compact?: boolean;
}> = ({ entry, compact = false }) => {
  const rowPad = compact ? 'py-1 px-1.5' : 'py-1.5 px-2';
  const labelCls = compact ? 'text-[10px]' : 'text-[11px]';

  return (
    <div className="inline-block w-full rounded-xl overflow-hidden border border-[#BFB5A2] dark:border-[#4A3F37] bg-[#FCF9F2] dark:bg-[#211C18]">
      <table className="w-full border-collapse text-center" style={{ direction: 'ltr' }}>
        <tbody>
          <tr>
            <td className={`border-b border-r border-[#BFB5A2] dark:border-[#4A3F37] wa-jodoshi-rose ${rowPad} align-middle`}>
              <VerticalConjugationCell value={entry.word} compact={compact} />
            </td>
            <th
              className={`border-b border-[#BFB5A2] dark:border-[#4A3F37] bg-[#E3D4CD] dark:bg-[#412826] ${rowPad} ${labelCls} font-mincho font-bold whitespace-nowrap w-14 align-middle`}
            >
              基本形
            </th>
          </tr>
          {CONJUGATION_ROWS.map((r, idx) => (
            <tr key={r.key}>
              <td
                className={`${
                  idx < CONJUGATION_ROWS.length - 1 ? 'border-b ' : ''
                }border-r border-[#BFB5A2] dark:border-[#4A3F37] bg-[#FCF9F2] dark:bg-[#211C18] ${rowPad} align-middle`}
              >
                <VerticalConjugationCell value={entry.conjugations[r.key]} compact={compact} />
              </td>
              <th
                className={`${
                  idx < CONJUGATION_ROWS.length - 1 ? 'border-b ' : ''
                }border-[#BFB5A2] dark:border-[#4A3F37] bg-[#EAE2D0] dark:bg-[#2B241C] ${rowPad} ${labelCls} font-mincho font-bold whitespace-nowrap w-14 align-middle`}
              >
                {r.label}
              </th>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/**
 * Renders a classical sentence with the target auxiliary verb clearly underlined.
 */
export const UnderlinedSentence: React.FC<{
  sentence: string;
  underlineText: string;
  underlineIndex?: number;
  className?: string;
}> = ({ sentence, underlineText, underlineIndex, className = '' }) => {
  if (!underlineText || !sentence.includes(underlineText)) {
    return <span className={className}>{sentence}</span>;
  }

  const targetIdx =
    typeof underlineIndex === 'number' &&
    sentence.slice(underlineIndex, underlineIndex + underlineText.length) === underlineText
      ? underlineIndex
      : sentence.indexOf(underlineText);

  const before = sentence.slice(0, targetIdx);
  const after = sentence.slice(targetIdx + underlineText.length);

  return (
    <span className={className}>
      {before}
      <span className="inline-block px-0.5 mx-0.5 rounded-xs bg-[#FDF2F0] dark:bg-[#4A2522] text-[#B83B2A] dark:text-[#FFA39E] font-bold underline decoration-[#B83B2A] dark:decoration-[#FF7875] decoration-[3px] underline-offset-[5px]">
        {underlineText}
      </span>
      {after}
    </span>
  );
};

/**
 * Renders every meaning strictly one per line with larger legible typography,
 * per-meaning bold emphasis (isBold), optional per-meaning identification tip (tip),
 * and optional per-meaning mnemonic (mnemonic).
 */
export const JodoshiMeaningLines: React.FC<{
  meanings: JodoshiMeaningItem[];
  size?: 'sm' | 'md' | 'lg';
  showTips?: boolean;
  showMnemonics?: boolean;
  boldOnly?: boolean;
}> = ({ meanings, size = 'md', showTips = false, showMnemonics = true, boldOnly = false }) => {
  const boldFiltered = meanings.filter(m => m.isBold);
  const list = boldOnly && boldFiltered.length > 0 ? boldFiltered : meanings;

  const titleCls =
    size === 'lg'
      ? 'text-base sm:text-lg'
      : size === 'sm'
      ? 'text-xs sm:text-sm'
      : 'text-sm sm:text-base';
  const glossCls =
    size === 'lg'
      ? 'text-xs sm:text-sm'
      : size === 'sm'
      ? 'text-[11px] sm:text-xs'
      : 'text-xs sm:text-sm';

  return (
    <div className="space-y-1.5 text-left">
      {list.map((m, idx) => (
        <div
          key={idx}
          className={`leading-relaxed ${
            m.isBold
              ? 'px-2 py-0.5 rounded-md border border-[#B83B2A]/25 bg-[#FDF2F0]/70 dark:bg-[#3A201E]/60'
              : ''
          }`}
        >
          <div>
            <span
              className={`${titleCls} ${
                m.isBold
                  ? 'font-extrabold text-[#B83B2A] dark:text-[#FF9E8E]'
                  : 'font-bold text-[#8C2A1C] dark:text-[#F09A8C]'
              }`}
            >
              {m.number}
              {m.label}
            </span>
            {m.gloss && (
              <span
                className={`${glossCls} ml-1 ${
                  m.isBold
                    ? 'font-semibold text-[#1F1B18] dark:text-[#F5EFE6]'
                    : 'text-[#5C544B] dark:text-[#C5B9AB]'
                }`}
              >
                （{m.gloss}）
              </span>
            )}
          </div>
          {showTips && m.tip && (
            <div className="text-[11px] text-[#1E3F5A] dark:text-[#82B9E6] mt-0.5 leading-snug">
              <span className="font-bold">見分け方：</span>
              {m.tip}
            </div>
          )}
          {showMnemonics && m.mnemonic && (
            <div className="text-[11px] text-[#6E471B] dark:text-[#F5C686] bg-[#FBF4E6] dark:bg-[#352817] border border-[#E7D3B0] dark:border-[#5D4627] rounded-md px-2 py-0.5 mt-0.5 leading-snug">
              <span className="font-bold">覚え方：</span>
              {m.mnemonic}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
