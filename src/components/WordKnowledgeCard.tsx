import React, { useState, useEffect } from 'react';
import { Lightbulb, GitCompareArrows, ScrollText, Pencil, Check, X, ArrowUpRight } from 'lucide-react';
import { WordItem } from '../types';
import { getWordKnowledge, saveUserMnemonic } from '../utils/wordKnowledge';
import { playCardFlipSound } from '../utils/audio';

interface WordKnowledgeCardProps {
  word: WordItem;
  allWords: WordItem[];
  onJumpToWord?: (target: WordItem) => void;
  compact?: boolean;
}

export const WordKnowledgeCard: React.FC<WordKnowledgeCardProps> = ({
  word,
  allWords,
  onJumpToWord,
  compact = false,
}) => {
  const [knowledge, setKnowledge] = useState(() => getWordKnowledge(word, allWords));
  const [isEditingMnemonic, setIsEditingMnemonic] = useState(false);
  const [mnemonicDraft, setMnemonicDraft] = useState(knowledge.mnemonic);
  const [showExcerpt, setShowExcerpt] = useState(!compact);

  useEffect(() => {
    const next = getWordKnowledge(word, allWords);
    setKnowledge(next);
    setMnemonicDraft(next.mnemonic);
    setIsEditingMnemonic(false);
    setShowExcerpt(!compact);
  }, [word, allWords, compact]);

  const handleSaveMnemonic = () => {
    saveUserMnemonic(word.id, mnemonicDraft);
    const updated = getWordKnowledge(word, allWords);
    setKnowledge(updated);
    setIsEditingMnemonic(false);
  };

  const renderHighlightedExcerpt = (excerpt: string, targetForm: string) => {
    if (!targetForm) return excerpt;
    const idx = excerpt.indexOf(targetForm);
    if (idx < 0) return excerpt;
    return (
      <>
        <span>{excerpt.slice(0, idx)}</span>
        <mark className="px-1 py-0.5 rounded bg-[#B83B2A]/15 dark:bg-[#F06D52]/25 text-[#8C2A1C] dark:text-[#F7A394] font-bold underline decoration-[#B83B2A]/60 underline-offset-2">
          {targetForm}
        </mark>
        <span>{excerpt.slice(idx + targetForm.length)}</span>
      </>
    );
  };

  if (compact) {
    const hasAnything = knowledge.mnemonic || knowledge.relations.length > 0;
    return (
      <div className="pt-2 space-y-1.5">
        {knowledge.mnemonic && (
          <div className="px-2.5 py-1.5 rounded-lg bg-[#FEF8EC] dark:bg-[#2B2418] border border-[#E5DEC9] dark:border-[#4B3E2B] text-[11px] text-[#6B4A12] dark:text-[#EBB862] flex items-start gap-1.5 leading-snug">
            <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#B46914] dark:text-[#EBB862]" />
            <span className="line-clamp-2">{knowledge.mnemonic}</span>
          </div>
        )}
        {knowledge.relations.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            {knowledge.relations.slice(0, 3).map((rel, idx) => {
              const isAnt = rel.kind === '対義語';
              return (
                <button
                  key={`${rel.word}-${idx}`}
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    if (rel.linkedWordItem && onJumpToWord) {
                      playCardFlipSound(0.35);
                      onJumpToWord(rel.linkedWordItem);
                    }
                  }}
                  disabled={!rel.linkedWordItem}
                  title={rel.note || `${rel.kind}：${rel.word}`}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-medium inline-flex items-center gap-1 transition-colors ${
                    rel.linkedWordItem
                      ? 'cursor-pointer hover:brightness-95'
                      : 'cursor-default opacity-85'
                  } ${
                    isAnt
                      ? 'bg-[#FDF2F0] dark:bg-[#2C1D1B] border-[#B83B2A]/30 text-[#8C2A1C] dark:text-[#F28B7B]'
                      : 'bg-[#F0F4F8] dark:bg-[#1A2632] border-[#1E3F5A]/25 text-[#1E3F5A] dark:text-[#82B9E6]'
                  }`}
                >
                  <span className="font-bold">{isAnt ? '対' : rel.kind === '類義語' ? '類' : '関'}</span>
                  <span className="font-mincho font-bold">{rel.word}</span>
                  {rel.linkedWordItem && <ArrowUpRight className="w-2.5 h-2.5 opacity-75" />}
                </button>
              );
            })}
          </div>
        )}
        {!hasAnything && null}
      </div>
    );
  }

  return (
    <div className="space-y-3 pt-2 animate-tanzaku-unfold">
      {/* 1. 語呂合わせ・コアイメージメモ */}
      <div className="p-3.5 rounded-xl bg-[#FEF8EC] dark:bg-[#2B2418] border border-[#E5DEC9] dark:border-[#4B3E2B] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#92400E] dark:text-[#EBB862]">
            <Lightbulb className="w-4 h-4 shrink-0" />
            <span>語呂合わせ・覚え方メモ</span>
            {knowledge.isUserMnemonic && (
              <span className="px-1.5 py-0.5 rounded bg-[#B46914] text-[#FCF9F2] text-[10px]">
                自作メモ
              </span>
            )}
          </div>
          {!isEditingMnemonic ? (
            <button
              type="button"
              onClick={() => setIsEditingMnemonic(true)}
              className="px-2 py-1 rounded-lg bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#CFC5B0] dark:border-[#4B4138] text-[11px] font-semibold text-[#1F1B18] dark:text-[#F4EFE6] flex items-center gap-1 cursor-pointer hover:bg-[#EFE8D8]"
            >
              <Pencil className="w-3 h-3" />
              <span>{knowledge.mnemonic ? '編集' : 'メモを書く'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleSaveMnemonic}
                className="px-2 py-1 rounded-lg bg-[#2F5D46] text-[#FCF9F2] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3 h-3" />
                <span>保存</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMnemonicDraft(knowledge.mnemonic);
                  setIsEditingMnemonic(false);
                }}
                className="p-1 rounded-lg bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#CFC5B0] text-[#5C544B] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {isEditingMnemonic ? (
          <textarea
            value={mnemonicDraft}
            onChange={e => setMnemonicDraft(e.target.value)}
            rows={2}
            placeholder="例：語呂合わせやイメージ、テストで迷いやすいポイントを記録..."
            className="w-full px-3 py-2 rounded-lg border border-[#CFC5B0] dark:border-[#4B4138] bg-[#FCF9F2] dark:bg-[#1E1A17] text-xs text-[#1F1B18] dark:text-[#F4EFE6] focus:outline-none focus:ring-2 focus:ring-[#B46914]"
          />
        ) : knowledge.mnemonic ? (
          <div className="space-y-1 text-xs text-[#3F3831] dark:text-[#EFE4D2] leading-relaxed">
            <p className="font-medium">{knowledge.mnemonic}</p>
            {knowledge.coreImage && (
              <p className="text-[11px] text-[#6B635B] dark:text-[#C2B8AA]">
                核のイメージ：{knowledge.coreImage}
              </p>
            )}
          </div>
        ) : (
          <p className="text-[11px] text-[#8C8378] dark:text-[#9A8F82]">
            まだ語呂合わせメモはありません。「メモを書く」から覚え方を残せます。
          </p>
        )}
      </div>

      {/* 2. 類義語・対義語・関連語つながり */}
      {knowledge.relations.length > 0 && (
        <div className="p-3.5 rounded-xl bg-[#F5F0E6] dark:bg-[#25201C] border border-[#E5DEC9] dark:border-[#3E362E] space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E3F5A] dark:text-[#82B9E6]">
            <GitCompareArrows className="w-4 h-4 shrink-0" />
            <span>類義語・対義語のつながり</span>
          </div>
          <div className="space-y-1.5">
            {knowledge.relations.map((rel, idx) => {
              const isAnt = rel.kind === '対義語';
              return (
                <div
                  key={`${rel.word}-${idx}`}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#E5DEC9] dark:border-[#3E362E]"
                >
                  <div className="min-w-0 flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        isAnt
                          ? 'bg-[#B83B2A] text-[#FCF9F2]'
                          : rel.kind === '類義語'
                          ? 'bg-[#1E3F5A] text-[#FCF9F2]'
                          : 'bg-[#2F5D46] text-[#FCF9F2]'
                      }`}
                    >
                      {rel.kind}
                    </span>
                    <span className="font-mincho font-bold text-sm text-[#1F1B18] dark:text-[#F4EFE6]">
                      {rel.word}
                    </span>
                    {rel.note && (
                      <span className="text-[11px] text-[#5C544B] dark:text-[#C2B8AA]">
                        — {rel.note}
                      </span>
                    )}
                  </div>
                  {rel.linkedWordItem && onJumpToWord && (
                    <button
                      type="button"
                      onClick={() => {
                        playCardFlipSound(0.4);
                        onJumpToWord(rel.linkedWordItem!);
                      }}
                      className="px-2 py-1 rounded-md bg-[#EFE8D8] dark:bg-[#2E2722] hover:bg-[#E2D8C2] text-[10px] font-bold text-[#1E3F5A] dark:text-[#82B9E6] flex items-center gap-0.5 shrink-0 cursor-pointer"
                    >
                      <span>No.{rel.linkedWordItem.id}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. 古文の一節・例文 */}
      {knowledge.examples.length > 0 && (
        <div className="p-3.5 rounded-xl bg-[#FDF8F6] dark:bg-[#231D1A] border border-[#DDD4C0] dark:border-[#3E362E] space-y-2">
          <button
            type="button"
            onClick={() => setShowExcerpt(s => !s)}
            className="w-full flex items-center justify-between text-xs font-bold text-[#8C2A1C] dark:text-[#F28B7B] cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <ScrollText className="w-4 h-4 shrink-0" />
              <span>古文の一節・文脈例（{knowledge.examples.length}件）</span>
            </span>
            <span className="text-[10px] underline">{showExcerpt ? '閉じる' : '開く'}</span>
          </button>

          {showExcerpt && (
            <div className="space-y-2 pt-1 animate-tanzaku-unfold">
              {knowledge.examples.map((ex, i) => (
                <div
                  key={i}
                  className="p-2.5 rounded-lg bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#E5DEC9] dark:border-[#3E362E] space-y-1.5 text-xs"
                >
                  <p className="font-mincho text-sm leading-relaxed text-[#1F1B18] dark:text-[#F4EFE6]">
                    {renderHighlightedExcerpt(ex.excerpt, ex.targetForm)}
                  </p>
                  <div className="text-[11px] text-[#5C544B] dark:text-[#C2B8AA] flex items-center justify-between flex-wrap gap-1 pt-1 border-t border-[#E5DEC9]/70 dark:border-[#3E362E]">
                    <span>現代語訳：{ex.contextMeaning}</span>
                    <span className="font-mincho text-[10px] opacity-80">【{ex.source}】</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
