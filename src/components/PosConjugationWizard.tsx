import React, { useState, useEffect } from 'react';
import { ArrowLeft, Check, Edit3 } from 'lucide-react';
import {
  POS_WIZARD_OPTIONS,
  VERB_ROW_PREFIXES,
  PosOptionConfig,
  getPartOfSpeechInfo,
} from '../utils/pos';
import { PartOfSpeechBadge } from './PartOfSpeechBadge';

interface PosConjugationWizardProps {
  partOfSpeech: string;
  conjugation: string;
  onChange: (nextPos: string, nextConjugation: string) => void;
  compact?: boolean;
}

export const PosConjugationWizard: React.FC<PosConjugationWizardProps> = ({
  partOfSpeech,
  conjugation,
  onChange,
  compact = false,
}) => {
  const findConfig = (posStr: string): PosOptionConfig | null => {
    const trimmed = posStr.trim();
    if (!trimmed) return null;
    return (
      POS_WIZARD_OPTIONS.find(
        opt => opt.shortLabel === trimmed || opt.fullLabel === trimmed
      ) || null
    );
  };

  const [step, setStep] = useState<'pos' | 'conjugation' | 'done'>(() => {
    if (partOfSpeech && conjugation) return 'done';
    if (partOfSpeech) return 'conjugation';
    return 'pos';
  });
  const [selectedRowPrefix, setSelectedRowPrefix] = useState<string>('');
  const [showManualEdit, setShowManualEdit] = useState(false);

  useEffect(() => {
    if (!partOfSpeech && !conjugation) {
      setStep('pos');
      setSelectedRowPrefix('');
      setShowManualEdit(false);
    }
  }, [partOfSpeech, conjugation]);

  const activeConfig = findConfig(partOfSpeech);

  const handleSelectPos = (opt: PosOptionConfig) => {
    setSelectedRowPrefix('');
    setShowManualEdit(false);
    if (opt.needsConjugationStep) {
      onChange(opt.shortLabel, '');
      setStep('conjugation');
    } else {
      onChange(opt.shortLabel, opt.defaultConjugation);
      setStep('done');
    }
  };

  const handleSelectConjugation = (conj: string) => {
    const combined =
      activeConfig?.allowRowPrefix &&
      selectedRowPrefix &&
      !conj.endsWith('変')
        ? `${selectedRowPrefix}${conj}`
        : conj;
    onChange(partOfSpeech || activeConfig?.shortLabel || '', combined);
    setStep('done');
  };

  return (
    <div className="rounded-xl border border-[#D4CBB8] bg-[#FCF9F2] p-3.5 space-y-3">
      {/* Step Progress Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EFE8D8] text-[11px]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStep('pos')}
            className={`px-2 py-0.5 rounded font-semibold transition-colors cursor-pointer ${
              step === 'pos'
                ? 'bg-[#B83B2A] text-[#FCF9F2]'
                : 'bg-[#F5F0E6] text-[#5C544B] hover:text-[#1F1B18]'
            }`}
          >
            1. 品詞を選ぶ
          </button>
          <span className="text-[#B8AFA0]">→</span>
          <button
            type="button"
            disabled={!partOfSpeech}
            onClick={() => partOfSpeech && setStep('conjugation')}
            className={`px-2 py-0.5 rounded font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
              step === 'conjugation'
                ? 'bg-[#B83B2A] text-[#FCF9F2]'
                : 'bg-[#F5F0E6] text-[#5C544B] hover:text-[#1F1B18]'
            }`}
          >
            2. 活用の種類を選ぶ
          </button>
          <span className="text-[#B8AFA0]">→</span>
          <span
            className={`px-2 py-0.5 rounded font-semibold ${
              step === 'done'
                ? 'bg-[#2F5D46] text-[#FCF9F2]'
                : 'bg-[#EFE8D8] text-[#8C8378]'
            }`}
          >
            3. 完了
          </span>
        </div>

        {(partOfSpeech || conjugation) && (
          <PartOfSpeechBadge partOfSpeech={partOfSpeech} conjugation={conjugation} size="sm" />
        )}
      </div>

      {/* STEP 1: Choose ③ 品詞 via buttons */}
      {step === 'pos' && (
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#5C544B]">
            品詞をボタンで選択してください：
          </div>
          <div className={`grid ${compact ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-6'} gap-1.5`}>
            {POS_WIZARD_OPTIONS.map(opt => {
              const info = getPartOfSpeechInfo(opt.shortLabel, opt.defaultConjugation);
              const isSelected = partOfSpeech === opt.shortLabel || partOfSpeech === opt.fullLabel;
              return (
                <button
                  key={opt.shortLabel}
                  type="button"
                  onClick={() => handleSelectPos(opt)}
                  className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-mincho transition-all cursor-pointer whitespace-nowrap ${
                    info.containerClass
                  } ${
                    isSelected
                      ? 'ring-2 ring-[#1F1B18]/45 font-bold'
                      : 'hover:brightness-95'
                  }`}
                >
                  <span className={`px-1.5 py-0.5 rounded-xs text-[10px] font-bold ${info.sealClass}`}>
                    {opt.shortLabel}
                  </span>
                  <span className="font-semibold">{opt.fullLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 2: Choose ④ 活用の種類 via buttons */}
      {step === 'conjugation' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[#5C544B]">
              活用の種類を選択（{activeConfig ? `${activeConfig.fullLabel}` : partOfSpeech}）：
            </div>
            <button
              type="button"
              onClick={() => setStep('pos')}
              className="px-2.5 py-1 rounded-md border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-[11px] font-medium text-[#5C544B] hover:text-[#1F1B18] flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>品詞に戻る</span>
            </button>
          </div>

          {/* Optional 行 prefix buttons for Verbs */}
          {activeConfig?.allowRowPrefix && (
            <div className="space-y-1.5">
              <div className="text-[11px] text-[#6B635B]">
                行（任意・先に選ぶと「カ行四段」のように結合されます）:
              </div>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedRowPrefix('')}
                  className={`px-2 py-1 rounded text-[11px] border cursor-pointer transition-colors ${
                    selectedRowPrefix === ''
                      ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A] font-semibold'
                      : 'bg-[#F5F0E6] border-[#D4CBB8] text-[#5C544B] hover:text-[#1F1B18]'
                  }`}
                >
                  行指定なし
                </button>
                {VERB_ROW_PREFIXES.map(row => (
                  <button
                    key={row}
                    type="button"
                    onClick={() => setSelectedRowPrefix(selectedRowPrefix === row ? '' : row)}
                    className={`px-2 py-1 rounded text-[11px] border cursor-pointer transition-colors ${
                      selectedRowPrefix === row
                        ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A] font-semibold'
                        : 'bg-[#F5F0E6] border-[#D4CBB8] text-[#5C544B] hover:text-[#1F1B18]'
                    }`}
                  >
                    {row}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Conjugation choice buttons */}
          <div className="flex flex-wrap gap-1.5">
            {(activeConfig?.conjugationChoices || ['活用なし']).map(choice => {
              const previewLabel =
                activeConfig?.allowRowPrefix && selectedRowPrefix && !choice.endsWith('変')
                  ? `${selectedRowPrefix}${choice}`
                  : choice;
              return (
                <button
                  key={choice}
                  type="button"
                  onClick={() => handleSelectConjugation(choice)}
                  className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    conjugation === previewLabel
                      ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18]'
                      : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#1F1B18] hover:bg-[#EFE8D8]'
                  }`}
                >
                  {previewLabel}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 3: Done / Review */}
      {step === 'done' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-[#2F5D46] font-semibold">
              <Check className="w-4 h-4 shrink-0" />
              <span>品詞・活用を選択しました</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setStep('pos')}
                className="px-2.5 py-1 rounded-md border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-[11px] font-medium text-[#1F1B18] cursor-pointer whitespace-nowrap"
              >
                品詞を変更
              </button>
              <button
                type="button"
                onClick={() => setStep('conjugation')}
                className="px-2.5 py-1 rounded-md border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-[11px] font-medium text-[#1F1B18] cursor-pointer whitespace-nowrap"
              >
                活用の種類を変更
              </button>
              <button
                type="button"
                onClick={() => setShowManualEdit(v => !v)}
                className="px-2 py-1 rounded-md border border-[#D4CBB8] text-[11px] text-[#6B635B] hover:text-[#1F1B18] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="手入力で微調整"
              >
                <Edit3 className="w-3 h-3" />
                <span>手入力</span>
              </button>
            </div>
          </div>

          {showManualEdit && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <input
                type="text"
                value={partOfSpeech}
                onChange={e => onChange(e.target.value, conjugation)}
                placeholder="品詞 (例: 動, 形, 名)"
                className="h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-md px-2.5 text-xs text-[#1F1B18]"
              />
              <input
                type="text"
                value={conjugation}
                onChange={e => onChange(partOfSpeech, e.target.value)}
                placeholder="活用の種類 (例: カ行四段)"
                className="h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-md px-2.5 text-xs text-[#1F1B18]"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
