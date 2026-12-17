import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { MeaningEntry } from '../types';
import { getCircledNumber } from '../utils/meaning';

interface MeaningListEditorProps {
  meanings: MeaningEntry[];
  onChange: (next: MeaningEntry[]) => void;
  compact?: boolean;
}

export const MeaningListEditor: React.FC<MeaningListEditorProps> = ({
  meanings,
  onChange,
  compact = false,
}) => {
  const safeList: MeaningEntry[] =
    meanings.length > 0 ? meanings : [{ text: '', isBold: false }];

  const handleTextChange = (idx: number, text: string) => {
    const cleaned = text.replace(/[*＊]+/g, '');
    const next = safeList.map((item, i) => (i === idx ? { ...item, text: cleaned } : item));
    onChange(next);
  };

  const handleToggleBold = (idx: number) => {
    const next = safeList.map((item, i) =>
      i === idx ? { ...item, isBold: !item.isBold } : item
    );
    onChange(next);
  };

  const handleAddRow = () => {
    onChange([...safeList, { text: '', isBold: false }]);
  };

  const handleRemoveRow = (idx: number) => {
    if (safeList.length <= 1) {
      onChange([{ text: '', isBold: false }]);
      return;
    }
    onChange(safeList.filter((_, i) => i !== idx));
  };

  const nextCircled = getCircledNumber(safeList.length);

  return (
    <div className="space-y-2">
      <div className="space-y-2">
        {safeList.map((entry, idx) => {
          const numBadge = getCircledNumber(idx);
          return (
            <div
              key={idx}
              className={`flex items-center gap-2 rounded-lg border border-[#D4CBB8] bg-[#FCF9F2] ${
                compact ? 'p-1.5' : 'p-2'
              }`}
            >
              <span
                className="w-7 h-7 rounded-md bg-[#F5F0E6] border border-[#D4CBB8] text-[#B83B2A] font-mincho font-bold text-sm flex items-center justify-center shrink-0 select-none"
                aria-label={`意味 ${numBadge}`}
              >
                {numBadge}
              </span>

              <input
                type="text"
                value={entry.text}
                onChange={e => handleTextChange(idx, e.target.value)}
                placeholder={`${numBadge} の意味を入力...`}
                className={`flex-1 min-w-0 bg-transparent px-2 text-xs text-[#1F1B18] placeholder-[#8C8378] focus:outline-none ${
                  entry.isBold ? 'font-bold' : 'font-normal'
                } ${compact ? 'h-8' : 'h-9'}`}
              />

              <label
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] cursor-pointer shrink-0 select-none transition-colors ${
                  entry.isBold
                    ? 'bg-[#FDF2F0] border-[#B83B2A] text-[#B83B2A] font-bold'
                    : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
                }`}
                title="この番号の意味を太字で強調表示"
              >
                <input
                  type="checkbox"
                  checked={!!entry.isBold}
                  onChange={() => handleToggleBold(idx)}
                  className="w-3.5 h-3.5 accent-[#B83B2A] cursor-pointer"
                />
                <span>太字</span>
              </label>

              {safeList.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveRow(idx)}
                  className="p-1.5 rounded-md text-[#8C8378] hover:text-[#B83B2A] hover:bg-[#FDF2F0] cursor-pointer shrink-0"
                  title={`${numBadge} を削除`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={handleAddRow}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-[#B8AFA0] bg-[#FCF9F2] hover:bg-[#EFE8D8] text-xs font-medium text-[#1E3F5A] transition-colors cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>意味 {nextCircled} の枠を追加</span>
      </button>
    </div>
  );
};
