import React from 'react';
import { Eye, Lightbulb } from 'lucide-react';
import { WordItem } from '../types';
import { PartOfSpeechBadge } from './PartOfSpeechBadge';
import { MeaningDisplay } from './MeaningDisplay';

interface WordWithRelatedDisplayProps {
  word: WordItem;
  showKanji?: boolean;
  showConjugation?: boolean;
  /** Whether the main headword text is shown (false when Red-Sheet targets headword) */
  showWordHeading?: boolean;
  onRevealWordHeading?: () => void;
  /** Whether meanings & notes should be displayed right now. Words themselves are ALWAYS visible side-by-side! */
  showMeanings?: boolean;
  /** Whether to render the meaning area at all (e.g., false in Karuta quiz prompt before answering) */
  includeMeaningArea?: boolean;
  showNotes?: boolean;
  /** Optional mnemonic to show under main word when meanings are visible */
  mnemonic?: string;
  boldOnly?: boolean;
  centered?: boolean;
  size?: 'lg' | 'md' | 'sm';
  compactMeaning?: boolean;
  /** Optional reveal action when showMeanings is false */
  onRevealMeanings?: () => void;
  revealPromptText?: string;
  /** Optional click handler on the word headline (e.g. open detail modal) */
  onWordClick?: () => void;
  /** Optional override slot below main word's meaning (e.g. WordKnowledgeCard) */
  mainExtraSlot?: React.ReactNode;
}

export const WordWithRelatedDisplay: React.FC<WordWithRelatedDisplayProps> = ({
  word,
  showKanji = true,
  showConjugation = true,
  showWordHeading = true,
  onRevealWordHeading,
  showMeanings = true,
  includeMeaningArea = true,
  showNotes = true,
  mnemonic,
  boldOnly = false,
  centered = true,
  size = 'lg',
  compactMeaning = false,
  onRevealMeanings,
  revealPromptText = 'タップして意味を表示',
  onWordClick,
  mainExtraSlot,
}) => {
  const related = word.relatedForms || [];
  const hasRelated = related.length > 0;

  const wordTextClass =
    size === 'lg'
      ? hasRelated
        ? 'font-mincho text-2xl sm:text-3xl font-bold tracking-wide text-[#1F1B18] break-words max-w-full leading-tight'
        : 'font-mincho text-2xl sm:text-4xl font-bold tracking-wide text-[#1F1B18] break-words max-w-full leading-tight'
      : size === 'md'
      ? 'font-mincho text-xl sm:text-2xl font-bold tracking-tight text-[#1F1B18] break-words max-w-full leading-snug'
      : 'font-mincho text-base sm:text-lg font-bold tracking-tight text-[#1F1B18] break-words max-w-full leading-snug';

  const kanjiTextClass =
    size === 'lg'
      ? 'mt-0.5 text-xs sm:text-sm font-mincho text-[#5C544B] tracking-wider'
      : 'mt-0.5 text-xs font-mincho text-[#5C544B]';

  const badgeSize = size === 'lg' && !hasRelated ? 'md' : 'sm';

  if (!hasRelated) {
    return (
      <div className={`w-full flex flex-col ${centered ? 'items-center text-center' : 'items-start text-left'}`}>
        <div className={`py-1 flex flex-col ${centered ? 'items-center' : 'items-start'} justify-center w-full`}>
          {!showWordHeading ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onRevealWordHeading?.();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FDF2F0] border border-[#B83B2A]/35 text-xs font-semibold text-[#B83B2A] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>タップして古語を表示</span>
            </button>
          ) : onWordClick ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onWordClick();
              }}
              className={`${wordTextClass} hover:text-[#B83B2A] transition-colors cursor-pointer ${
                centered ? 'text-center' : 'text-left'
              }`}
              title="詳細を見る"
            >
              {word.word}
            </button>
          ) : (
            <div className={wordTextClass}>{word.word}</div>
          )}
          {showWordHeading && showKanji && word.kanji && (
            <div className={kanjiTextClass}>【{word.kanji}】</div>
          )}
          {showConjugation && (word.partOfSpeech || word.conjugation) && (
            <div className={`mt-1.5 flex ${centered ? 'justify-center' : 'justify-start'}`}>
              <PartOfSpeechBadge
                partOfSpeech={word.partOfSpeech}
                conjugation={word.conjugation}
                size={badgeSize}
              />
            </div>
          )}
        </div>

        {includeMeaningArea && (
          <div
            className={`w-full pt-2 mt-1.5 border-t border-[#E5DEC9] min-h-[2.25rem] flex flex-col ${
              centered ? 'items-center' : 'items-stretch'
            } justify-center gap-1.5`}
          >
            {showMeanings ? (
              <div className={`w-full flex flex-col ${centered ? 'items-center' : 'items-start'} gap-1.5 animate-tanzaku-unfold`}>
                <MeaningDisplay
                  meaning={word.meaning}
                  meanings={word.meanings}
                  compact={compactMeaning}
                  centered={centered}
                  boldOnly={boldOnly}
                />
                {showNotes && word.notes && (
                  <p className="text-[11px] text-[#6B635B] leading-snug max-w-lg">
                    備考：{word.notes}
                  </p>
                )}
                {showNotes && mnemonic && (
                  <div className="w-full max-w-lg px-2.5 py-1.5 rounded-lg bg-[#FEF8EC] dark:bg-[#2B2418] border border-[#E5DEC9] dark:border-[#4B3E2B] text-[11px] text-[#6B4A12] dark:text-[#EBB862] flex items-start gap-1.5 text-left leading-snug">
                    <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#B46914] dark:text-[#EBB862]" />
                    <span>{mnemonic}</span>
                  </div>
                )}
                {mainExtraSlot}
              </div>
            ) : (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  onRevealMeanings?.();
                }}
                disabled={!onRevealMeanings}
                className="flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#F5F0E6] hover:bg-[#EFE8D8] border border-[#CFC5B0] text-xs font-medium text-[#5C544B] hover:text-[#1F1B18] transition-colors cursor-pointer disabled:cursor-default"
              >
                <Eye className="w-3.5 h-3.5 text-[#B83B2A]" />
                <span>{revealPromptText}</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // Horizontal side-by-side 2-row aligned grid:
  // Row 1 = Main Word (col 1) + Related Words (col 2..N) side-by-side
  // Row 2 = Main Meanings (col 1) + Related Meanings (col 2..N) aligned side-by-side on the exact same row
  const totalCols = 1 + related.length;
  const colMinWidth =
    size === 'sm'
      ? '112px'
      : size === 'md'
      ? '128px'
      : totalCols >= 3
      ? '140px'
      : '132px';
  const gridStyle: React.CSSProperties = {
    gridTemplateColumns: `repeat(${totalCols}, minmax(${colMinWidth}, 1fr))`,
  };

  return (
    <div className="w-full min-w-0 max-w-full overflow-x-auto">
      <div className="grid w-full min-w-0 items-start" style={gridStyle}>
        {/* Row 1, Col 1: Main Word Header */}
        <div
          style={{ gridColumn: 1, gridRow: 1 }}
          className={`px-2.5 sm:px-3.5 py-1 flex flex-col ${
            centered ? 'items-center text-center' : 'items-start text-left'
          } min-w-0 h-full`}
        >
          <span className="text-[10px] font-semibold tracking-wider text-[#6B635B] mb-1">
            見出し語
          </span>
          {!showWordHeading ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onRevealWordHeading?.();
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FDF2F0] border border-[#B83B2A]/35 text-xs font-semibold text-[#B83B2A] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>タップして古語を表示</span>
            </button>
          ) : onWordClick ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onWordClick();
              }}
              className={`${wordTextClass} hover:text-[#B83B2A] transition-colors cursor-pointer ${
                centered ? 'text-center' : 'text-left'
              }`}
              title="詳細を見る"
            >
              {word.word}
            </button>
          ) : (
            <div className={wordTextClass}>{word.word}</div>
          )}
          {showWordHeading && showKanji && word.kanji && (
            <div className={kanjiTextClass}>【{word.kanji}】</div>
          )}
          {showConjugation && (word.partOfSpeech || word.conjugation) && (
            <div className={`mt-1.5 flex ${centered ? 'justify-center' : 'justify-start'}`}>
              <PartOfSpeechBadge
                partOfSpeech={word.partOfSpeech}
                conjugation={word.conjugation}
                size={badgeSize}
              />
            </div>
          )}
        </div>

        {/* Row 1, Cols 2..N: Related / Derived Word Headers Side-by-Side */}
        {related.map((rel, rIdx) => (
          <div
            key={`head-${rIdx}`}
            style={{ gridColumn: rIdx + 2, gridRow: 1 }}
            className={`px-2.5 sm:px-3.5 py-1 border-l border-[#D4CBB8] flex flex-col ${
              centered ? 'items-center text-center' : 'items-start text-left'
            } min-w-0 h-full`}
          >
            <span className="text-[10px] font-semibold tracking-wider text-[#1E3F5A] mb-1">
              {rel.relationType || '関連語'}
            </span>
            {!showWordHeading ? (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  onRevealWordHeading?.();
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FDF2F0] border border-[#B83B2A]/35 text-xs font-semibold text-[#B83B2A] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span>タップして古語を表示</span>
              </button>
            ) : onWordClick ? (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  onWordClick();
                }}
                className={`${wordTextClass} hover:text-[#B83B2A] transition-colors cursor-pointer ${
                  centered ? 'text-center' : 'text-left'
                }`}
                title="詳細を見る"
              >
                {rel.word}
              </button>
            ) : (
              <div className={wordTextClass}>{rel.word}</div>
            )}
            {showWordHeading && showKanji && rel.kanji && (
              <div className={kanjiTextClass}>【{rel.kanji}】</div>
            )}
            {showConjugation && (rel.partOfSpeech || rel.conjugation) && (
              <div className={`mt-1.5 flex ${centered ? 'justify-center' : 'justify-start'}`}>
                <PartOfSpeechBadge
                  partOfSpeech={rel.partOfSpeech}
                  conjugation={rel.conjugation}
                  size={badgeSize}
                />
              </div>
            )}
          </div>
        ))}

        {/* Row 2: Aligned Meanings Area Side-by-Side Across All Columns */}
        {includeMeaningArea && (
          <>
            <div
              style={{ gridColumn: 1, gridRow: 2 }}
              className={`px-2.5 sm:px-3.5 pt-2 mt-2 border-t border-[#E5DEC9] flex flex-col ${
                centered ? 'items-center text-center' : 'items-stretch text-left'
              } gap-1.5 min-w-0 h-full`}
            >
              {showMeanings ? (
                <div
                  className={`w-full flex flex-col ${
                    centered ? 'items-center' : 'items-start'
                  } gap-1.5 animate-tanzaku-unfold`}
                >
                  <MeaningDisplay
                    meaning={word.meaning}
                    meanings={word.meanings}
                    compact={compactMeaning}
                    centered={centered}
                    boldOnly={boldOnly}
                  />
                  {showNotes && word.notes && (
                    <p className="text-[11px] text-[#6B635B] leading-snug">
                      備考：{word.notes}
                    </p>
                  )}
                  {showNotes && mnemonic && (
                    <div className="w-full px-2 py-1.5 rounded-lg bg-[#FEF8EC] dark:bg-[#2B2418] border border-[#E5DEC9] dark:border-[#4B3E2B] text-[11px] text-[#6B4A12] dark:text-[#EBB862] flex items-start gap-1 text-left leading-snug">
                      <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#B46914] dark:text-[#EBB862]" />
                      <span>{mnemonic}</span>
                    </div>
                  )}
                  {mainExtraSlot}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    onRevealMeanings?.();
                  }}
                  disabled={!onRevealMeanings}
                  className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F5F0E6] hover:bg-[#EFE8D8] border border-[#CFC5B0] text-[11px] font-medium text-[#5C544B] hover:text-[#1F1B18] transition-colors cursor-pointer disabled:cursor-default"
                >
                  <Eye className="w-3.5 h-3.5 text-[#B83B2A] shrink-0" />
                  <span className="truncate">{revealPromptText}</span>
                </button>
              )}
            </div>

            {related.map((rel, rIdx) => (
              <div
                key={`mean-${rIdx}`}
                style={{ gridColumn: rIdx + 2, gridRow: 2 }}
                className={`px-2.5 sm:px-3.5 pt-2 mt-2 border-t border-l border-[#E5DEC9] border-l-[#D4CBB8] flex flex-col ${
                  centered ? 'items-center text-center' : 'items-stretch text-left'
                } gap-1.5 min-w-0 h-full`}
              >
                {showMeanings ? (
                  <div
                    className={`w-full flex flex-col ${
                      centered ? 'items-center' : 'items-start'
                    } gap-1.5 animate-tanzaku-unfold`}
                  >
                    <MeaningDisplay
                      meaning=""
                      meanings={rel.meanings}
                      compact={compactMeaning}
                      centered={centered}
                      boldOnly={boldOnly}
                    />
                    {showNotes && rel.notes && (
                      <p className="text-[11px] text-[#6B635B] leading-snug">
                        備考：{rel.notes}
                      </p>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      onRevealMeanings?.();
                    }}
                    disabled={!onRevealMeanings}
                    className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F5F0E6] hover:bg-[#EFE8D8] border border-[#CFC5B0] text-[11px] font-medium text-[#5C544B] hover:text-[#1F1B18] transition-colors cursor-pointer disabled:cursor-default"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#B83B2A] shrink-0" />
                    <span className="truncate">{revealPromptText}</span>
                  </button>
                )}
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
};
