import React from 'react';
import { Plus, Trash2, GitBranch } from 'lucide-react';
import { RelatedWordEntry, RELATION_TYPE_PRESETS } from '../types';
import { PosConjugationWizard } from './PosConjugationWizard';
import { MeaningListEditor } from './MeaningListEditor';

interface RelatedFormsEditorProps {
  forms: RelatedWordEntry[];
  onChange: (next: RelatedWordEntry[]) => void;
}

const createEmptyRelatedForm = (): RelatedWordEntry => ({
  relationType: '派生語',
  word: '',
  kanji: '',
  partOfSpeech: '',
  conjugation: '',
  meanings: [{ text: '', isBold: false }],
  notes: '',
});

export const RelatedFormsEditor: React.FC<RelatedFormsEditorProps> = ({
  forms,
  onChange,
}) => {
  const handleAddForm = () => {
    onChange([...forms, createEmptyRelatedForm()]);
  };

  const handleRemoveForm = (idx: number) => {
    onChange(forms.filter((_, i) => i !== idx));
  };

  const updateForm = (idx: number, patch: Partial<RelatedWordEntry>) => {
    onChange(forms.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5C544B]">
          <GitBranch className="w-3.5 h-3.5 text-[#1E3F5A]" />
          <span>派生語・同音異義語などの追加枠（任意 · {forms.length}件）</span>
        </div>
        <button
          type="button"
          onClick={handleAddForm}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1E3F5A]/40 bg-[#FCF9F2] hover:bg-[#EFE8D8] text-xs font-semibold text-[#1E3F5A] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>派生語・同音異義語などの枠を追加</span>
        </button>
      </div>

      {forms.map((form, idx) => (
        <div
          key={idx}
          className="p-4 rounded-xl border border-[#CFC5B0] bg-[#FCF9F2] space-y-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFE8D8]">
            <span className="text-xs font-bold text-[#1E3F5A]">
              追加枠 #{idx + 1}（{form.relationType || '種類未指定'}）
            </span>
            <button
              type="button"
              onClick={() => handleRemoveForm(idx)}
              className="px-2 py-1 rounded-md text-[11px] text-[#8C2A1C] hover:bg-[#FDF2F0] flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>この枠を削除</span>
            </button>
          </div>

          {/* どういう形か (Relation type buttons + free input) */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-[#5C544B] block">
              この語の関係・形（例：派生語、同音異義語、敬語形 など）
            </label>
            <div className="flex flex-wrap gap-1.5 mb-1.5">
              {RELATION_TYPE_PRESETS.map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateForm(idx, { relationType: preset })}
                  className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors cursor-pointer ${
                    form.relationType === preset
                      ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A] font-semibold'
                      : 'bg-[#F5F0E6] border-[#D4CBB8] text-[#5C544B] hover:text-[#1F1B18]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={form.relationType}
              onChange={e => updateForm(idx, { relationType: e.target.value })}
              placeholder="自由入力可（例: 派生語 / 同音異義語 / 他動詞形）"
              className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-3 text-xs text-[#1E3F5A] font-medium focus:outline-none focus:border-[#1E3F5A]"
            />
          </div>

          {/* 単語 + 漢字等 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#5C544B] block">単語</label>
              <input
                type="text"
                value={form.word}
                onChange={e => updateForm(idx, { word: e.target.value })}
                placeholder="例: をかしげなり"
                className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-3 text-xs font-bold text-[#1F1B18]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#5C544B] block">漢字等（任意）</label>
              <input
                type="text"
                value={form.kanji}
                onChange={e => updateForm(idx, { kanji: e.target.value })}
                placeholder="例: 可笑し気なり"
                className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-3 text-xs text-[#1F1B18]"
              />
            </div>
          </div>

          {/* 品詞・活用の種類（ボタン選択） */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[#5C544B] block">品詞・活用の種類</label>
            <PosConjugationWizard
              partOfSpeech={form.partOfSpeech}
              conjugation={form.conjugation}
              compact
              onChange={(nextPos, nextConj) =>
                updateForm(idx, { partOfSpeech: nextPos, conjugation: nextConj })
              }
            />
          </div>

          {/* 番号付き意味 + 太字チェック */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[#5C544B] block">意味（丸付き番号・太字指定）</label>
            <MeaningListEditor
              meanings={form.meanings}
              compact
              onChange={nextMeanings => updateForm(idx, { meanings: nextMeanings })}
            />
          </div>

          {/* 備考・補足 */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[#5C544B] block">備考・補足（任意）</label>
            <input
              type="text"
              value={form.notes}
              onChange={e => updateForm(idx, { notes: e.target.value })}
              placeholder="補足があれば入力..."
              className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-3 text-xs text-[#5C544B]"
            />
          </div>
        </div>
      ))}
    </div>
  );
};
