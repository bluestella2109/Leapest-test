import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  CheckCircle2,
  AlertTriangle,
  RotateCw,
  Save,
  RotateCcw,
  Database,
  Code2,
  FileSpreadsheet,
  Check,
  Cpu,
  Layers,
} from 'lucide-react';
import { WordItem, MeaningEntry, RelatedWordEntry, getKobunPart } from '../types';
import { WordOverrideMap } from '../utils/admin';
import { parseCsv } from '../utils/csv';
import { formatMeaningsPlain, parseMeaningEntries } from '../utils/meaning';
import { PartOfSpeechBadge } from './PartOfSpeechBadge';
import { PosConjugationWizard } from './PosConjugationWizard';
import { MeaningListEditor } from './MeaningListEditor';
import { RelatedFormsEditor } from './RelatedFormsEditor';

export interface WordOverridePatch {
  word?: string;
  kanji?: string;
  partOfSpeech?: string;
  conjugation?: string;
  meaning?: string;
  meanings?: MeaningEntry[];
  notes?: string;
  relatedForms?: RelatedWordEntry[];
}

interface AdminDebugPanelProps {
  masterWords: WordItem[];
  rawCsvText: string;
  sheetUrl: string;
  wordOverrides: WordOverrideMap;
  onSaveWordOverride: (id: number, patch: WordOverridePatch) => void;
  onRemoveWordOverride: (id: number) => void;
  onClearAllWordOverrides: () => void;
  onForceSyncWithCsv: () => Promise<void>;
  isSyncingSheet: boolean;
  lastSyncedTime: number | null;
}

export const AdminDebugPanel: React.FC<AdminDebugPanelProps> = ({
  masterWords,
  rawCsvText,
  sheetUrl,
  wordOverrides,
  onSaveWordOverride,
  onRemoveWordOverride,
  onClearAllWordOverrides,
  onForceSyncWithCsv,
  isSyncingSheet,
  lastSyncedTime,
}) => {
  const [inspectId, setInspectId] = useState<number>(() => masterWords[0]?.id ?? 1);
  const [searchQuery, setSearchQuery] = useState('');

  const [editWordInput, setEditWordInput] = useState<string>('');
  const [editKanjiInput, setEditKanjiInput] = useState<string>('');
  const [editPosInput, setEditPosInput] = useState<string>('');
  const [editConjugationInput, setEditConjugationInput] = useState<string>('');
  const [editMeaningsInput, setEditMeaningsInput] = useState<MeaningEntry[]>([{ text: '', isBold: false }]);
  const [editNotesInput, setEditNotesInput] = useState<string>('');
  const [editRelatedForms, setEditRelatedForms] = useState<RelatedWordEntry[]>([]);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const authoritativeCsvWords = useMemo(() => {
    return parseCsv(rawCsvText);
  }, [rawCsvText]);

  const authoritativeMap = useMemo(() => {
    const map = new Map<number, WordItem>();
    for (const w of authoritativeCsvWords) {
      map.set(w.id, w);
    }
    return map;
  }, [authoritativeCsvWords]);

  const activeMasterMap = useMemo(() => {
    const map = new Map<number, WordItem>();
    for (const w of masterWords) {
      map.set(w.id, w);
    }
    return map;
  }, [masterWords]);

  const populateFields = (item: WordItem) => {
    setEditWordInput(item.word);
    setEditKanjiInput(item.kanji || '');
    setEditPosInput(item.partOfSpeech || '');
    setEditConjugationInput(item.conjugation || '');
    const m =
      item.meanings && item.meanings.length > 0
        ? item.meanings
        : parseMeaningEntries(item.meaning);
    setEditMeaningsInput(m.length > 0 ? m : [{ text: '', isBold: false }]);
    setEditNotesInput(item.notes || '');
    setEditRelatedForms(item.relatedForms || []);
  };

  useEffect(() => {
    const item = activeMasterMap.get(inspectId);
    if (item) {
      populateFields(item);
    } else if (masterWords.length > 0 && !activeMasterMap.has(inspectId)) {
      const first = masterWords[0];
      setInspectId(first.id);
    }
  }, [inspectId, activeMasterMap, masterWords]);

  const discrepancies = useMemo(() => {
    const diffList: Array<{
      id: number;
      appWord: string;
      appKanji: string;
      appPartOfSpeech: string;
      appConjugation: string;
      appMeaning: string;
      appNotes: string;
    }> = [];

    const allIds = new Set<number>([
      ...Array.from(authoritativeMap.keys()),
      ...Array.from(activeMasterMap.keys()),
    ]);

    for (const id of Array.from(allIds).sort((a, b) => a - b)) {
      const csvItem = authoritativeMap.get(id);
      const appItem = activeMasterMap.get(id);

      if (!csvItem && appItem) {
        diffList.push({
          id,
          appWord: appItem.word,
          appKanji: appItem.kanji,
          appPartOfSpeech: appItem.partOfSpeech,
          appConjugation: appItem.conjugation,
          appMeaning: appItem.meaning,
          appNotes: appItem.notes,
        });
        continue;
      }

      if (csvItem && appItem) {
        const wordDiff = csvItem.word.trim() !== appItem.word.trim();
        const kanjiDiff = (csvItem.kanji || '').trim() !== (appItem.kanji || '').trim();
        const posDiff = (csvItem.partOfSpeech || '').trim() !== (appItem.partOfSpeech || '').trim();
        const conjDiff = (csvItem.conjugation || '').trim() !== (appItem.conjugation || '').trim();
        const meaningDiff = csvItem.meaning.trim() !== appItem.meaning.trim();
        const notesDiff = (csvItem.notes || '').trim() !== (appItem.notes || '').trim();

        if (wordDiff || kanjiDiff || posDiff || conjDiff || meaningDiff || notesDiff) {
          diffList.push({
            id,
            appWord: appItem.word,
            appKanji: appItem.kanji,
            appPartOfSpeech: appItem.partOfSpeech,
            appConjugation: appItem.conjugation,
            appMeaning: appItem.meaning,
            appNotes: appItem.notes,
          });
        }
      }
    }

    return diffList;
  }, [authoritativeMap, activeMasterMap]);

  const currentAppWord = activeMasterMap.get(inspectId);
  const currentCsvWord = authoritativeMap.get(inspectId);
  const currentOverride = wordOverrides[inspectId];

  const handleSelectWord = (id: number) => {
    setInspectId(id);
    const item = activeMasterMap.get(id);
    if (item) {
      populateFields(item);
    }
  };

  const showFeedback = (msg: string) => {
    setStatusFeedback(msg);
    setTimeout(() => setStatusFeedback(null), 3500);
  };

  const handleSaveCurrentWord = () => {
    if (!currentAppWord) return;
    const validMeanings = editMeaningsInput.filter(m => m.text.trim().length > 0);
    const plainMeaning = formatMeaningsPlain(validMeanings) || currentAppWord.meaning;
    const validRelated = editRelatedForms.filter(r => r.word.trim().length > 0);

    onSaveWordOverride(inspectId, {
      word: editWordInput.trim() || currentAppWord.word,
      kanji: editKanjiInput.trim(),
      partOfSpeech: editPosInput.trim(),
      conjugation: editConjugationInput.trim(),
      meaning: plainMeaning,
      meanings: validMeanings,
      notes: editNotesInput.trim(),
      relatedForms: validRelated,
    });
    showFeedback(`単語 No.${inspectId} の修正を保存しました`);
  };

  const handleResetCurrentWordToCsv = () => {
    if (currentCsvWord) {
      onRemoveWordOverride(inspectId);
      populateFields(currentCsvWord);
      showFeedback(`単語 No.${inspectId} を元スプレッドシート表記に復元しました`);
    }
  };

  const handleFixAllDiscrepancies = async () => {
    if (confirm('すべての個別編集・追加をリセットし、スプレッドシートのデータと完全一致させますか？')) {
      onClearAllWordOverrides();
      await onForceSyncWithCsv();
      showFeedback('スプレッドシートと完全同期しました');
    }
  };

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return masterWords
      .filter(
        w =>
          String(w.id) === q ||
          w.word.toLowerCase().includes(q) ||
          (w.kanji || '').toLowerCase().includes(q) ||
          (w.partOfSpeech || '').toLowerCase().includes(q) ||
          (w.conjugation || '').toLowerCase().includes(q) ||
          w.meaning.toLowerCase().includes(q) ||
          (w.notes || '').toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [searchQuery, masterWords]);

  const rawCsvLine = useMemo(() => {
    if (!rawCsvText) return '（CSVデータなし）';
    const lines = rawCsvText.split(/\r?\n/);
    for (const l of lines) {
      const trimmed = l.trim();
      if (trimmed.startsWith(`${inspectId},`)) {
        return trimmed;
      }
    }
    return currentAppWord?.rawCsvLine || `No.${inspectId} は管理者追加単語または生行未一致です`;
  }, [rawCsvText, inspectId, currentAppWord]);

  const quickJumpIds = useMemo(() => {
    return masterWords.slice(0, 10).map(w => w.id);
  }, [masterWords]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-5 text-[#1F1B18]">
      {statusFeedback && (
        <div className="bg-[#ECFDF5] border border-[#2F5D46]/40 rounded-xl px-4 py-2.5 text-xs text-[#2F5D46] font-semibold flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusFeedback}</span>
        </div>
      )}

      {/* Header Info */}
      <div className="bg-[#F5F0E6] border border-[#DDD4C0] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#1E3F5A]" />
              <h3 className="text-sm font-bold text-[#1F1B18]">
                単語データ構造インスペクター（番号意味・派生語対応）
              </h3>
            </div>
            <p className="text-xs text-[#5C544B]">
              Googleスプレッドシート生データと現在表示中のデータ（番号付き意味・太字・派生語枠を含む）を照合・編集できます。
            </p>
          </div>

          <button
            onClick={() => onForceSyncWithCsv()}
            disabled={isSyncingSheet}
            className="h-9 px-4 rounded-lg bg-[#1E3F5A] hover:bg-[#162F44] disabled:opacity-50 text-[#FCF9F2] font-semibold text-xs flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isSyncingSheet ? 'animate-spin' : ''}`} />
            <span>{isSyncingSheet ? '同期中...' : '最新シート再読込'}</span>
          </button>
        </div>

        <div className="p-3 rounded-lg bg-[#FCF9F2] border border-[#DDD4C0] font-mono text-[11px] text-[#5C544B] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 truncate">
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#2F5D46] shrink-0" />
            <span className="truncate">{sheetUrl || 'Googleスプレッドシート未設定'}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0 tabular-nums">
            {lastSyncedTime && <span>最終同期: {new Date(lastSyncedTime).toLocaleTimeString()}</span>}
            <span>CSVサイズ: {Math.round((rawCsvText?.length || 0) / 1024)} KB</span>
          </div>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0] space-y-1">
          <div className="text-[11px] font-medium text-[#5C544B]">総単語数</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#1F1B18]">
            {masterWords.length} <span className="text-xs font-normal text-[#5C544B]">語</span>
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0] space-y-1">
          <div className="text-[11px] font-medium text-[#5C544B]">データ構造</div>
          <div className="text-base font-bold font-mono text-[#1E3F5A]">8列対応</div>
          <div className="text-[10px] text-[#6B635B] font-mono truncate">意味太字・派生語枠対応</div>
        </div>
        <div className="p-4 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0] space-y-1">
          <div className="text-[11px] font-medium text-[#5C544B]">シートとの差分</div>
          <div className={`text-2xl font-bold font-mono tabular-nums ${discrepancies.length > 0 ? 'text-[#B46914]' : 'text-[#2F5D46]'}`}>
            {discrepancies.length} <span className="text-xs font-normal text-[#5C544B]">件</span>
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0] space-y-1">
          <div className="text-[11px] font-medium text-[#5C544B]">個別編集数</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#B83B2A]">
            {Object.keys(wordOverrides).length} <span className="text-xs font-normal text-[#5C544B]">件</span>
          </div>
        </div>
      </div>

      {/* Discrepancy Check */}
      <div className="bg-[#F5F0E6] border border-[#DDD4C0] rounded-xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {discrepancies.length === 0 ? (
              <CheckCircle2 className="w-4 h-4 text-[#2F5D46]" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[#B46914]" />
            )}
            <h4 className="text-sm font-bold text-[#1F1B18]">
              スプレッドシート生データとの差分チェック（{discrepancies.length}件）
            </h4>
          </div>
          {discrepancies.length > 0 && (
            <button
              onClick={handleFixAllDiscrepancies}
              className="px-3 py-1.5 rounded-lg bg-[#1F1B18] hover:bg-[#322C27] text-[#FCF9F2] font-semibold text-xs cursor-pointer"
            >
              すべてスプレッドシートに統一
            </button>
          )}
        </div>

        {discrepancies.length === 0 ? (
          <p className="text-xs text-[#2F5D46]">
            {masterWords.length === 0
              ? '現在、単語は登録されていません。スプレッドシートに行を追加するとリアルタイムに反映されます。'
              : '表示されているすべてのデータはスプレッドシートのデータと一致しています。'}
          </p>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {discrepancies.map(diff => (
              <div
                key={diff.id}
                className="p-3 rounded-lg bg-[#FCF9F2] border border-[#DDD4C0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="font-mono font-bold text-[#B46914]">No.{diff.id}</span>
                  <strong className="text-[#1F1B18]">{diff.appWord}</strong>
                  {diff.appKanji && <span className="text-[#5C544B]">【{diff.appKanji}】</span>}
                  {(diff.appPartOfSpeech || diff.appConjugation) && (
                    <PartOfSpeechBadge partOfSpeech={diff.appPartOfSpeech} conjugation={diff.appConjugation} size="sm" />
                  )}
                  <span className="text-[#5C544B] truncate">{diff.appMeaning}</span>
                </div>
                <button
                  onClick={() => handleSelectWord(diff.id)}
                  className="px-2.5 py-1 rounded bg-[#F5F0E6] border border-[#CFC5B0] text-[#1F1B18] font-medium shrink-0 cursor-pointer"
                >
                  検証する
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Single-Word Inspector & Structured Editor */}
      <div className="bg-[#F5F0E6] border border-[#DDD4C0] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#1E3F5A]" />
            <h4 className="text-sm font-bold text-[#1F1B18]">1単語ずつの詳細インスペクタ</h4>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {quickJumpIds.map(id => (
              <button
                key={id}
                onClick={() => handleSelectWord(id)}
                className={`px-2 py-1 rounded font-mono text-[11px] font-semibold cursor-pointer ${
                  inspectId === id
                    ? 'bg-[#1F1B18] text-[#FCF9F2]'
                    : 'bg-[#FCF9F2] border border-[#CFC5B0] text-[#5C544B]'
                }`}
              >
                #{id}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#5C544B] shrink-0">検証ID:</span>
            <input
              type="number"
              min={1}
              value={inspectId}
              onChange={e => handleSelectWord(Math.max(1, Number(e.target.value) || 1))}
              className="w-24 h-9 bg-[#FCF9F2] border border-[#CFC5B0] rounded-lg px-3 text-center text-sm font-bold font-mono text-[#1F1B18]"
            />
          </div>

          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B635B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="単語・漢字等・品詞・活用・意味・備考で検索..."
              className="w-full h-9 bg-[#FCF9F2] border border-[#CFC5B0] rounded-lg pl-9 pr-4 text-xs text-[#1F1B18]"
            />
            {searchResults.length > 0 && (
              <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-[#FCF9F2] border border-[#CFC5B0] rounded-lg p-1.5 shadow-lg max-h-48 overflow-y-auto space-y-1">
                {searchResults.map(res => (
                  <button
                    key={res.id}
                    onClick={() => {
                      handleSelectWord(res.id);
                      setSearchQuery('');
                    }}
                    className="w-full p-2 rounded hover:bg-[#F5F0E6] text-left flex items-center justify-between text-xs cursor-pointer"
                  >
                    <span>
                      <strong className="font-mono text-[#6B635B] mr-2">No.{res.id}</strong>
                      <strong className="text-[#1F1B18]">{res.word}</strong>
                      {res.kanji && <span className="text-[#5C544B] ml-1">【{res.kanji}】</span>}
                    </span>
                    <span className="text-[#5C544B] truncate max-w-xs">{res.meaning}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {currentAppWord ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#FCF9F2] border border-[#DDD4C0] space-y-2 flex flex-col">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#5C544B]">
                  <Database className="w-3.5 h-3.5 text-[#2F5D46]" />
                  <span>1. 生CSVテキスト行</span>
                </div>
                <div className="p-3 rounded-lg bg-[#F5F0E6] font-mono text-xs text-[#1F1B18] break-all">
                  {rawCsvLine}
                </div>
                <div className="text-[11px] text-[#6B635B]">
                  章: {getKobunPart(inspectId, masterWords.length)?.name || '一般'}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#FCF9F2] border border-[#DDD4C0] space-y-2 flex flex-col">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#5C544B]">
                  <Code2 className="w-3.5 h-3.5 text-[#1E3F5A]" />
                  <span>2. パース後オブジェクト</span>
                </div>
                <pre className="p-3 rounded-lg urushi-surface font-mono text-[11px] text-[#FCF9F2] overflow-x-auto max-h-72">
{JSON.stringify(
  {
    id: currentAppWord.id,
    word: currentAppWord.word,
    kanji: currentAppWord.kanji,
    partOfSpeech: currentAppWord.partOfSpeech,
    conjugation: currentAppWord.conjugation,
    meanings: currentAppWord.meanings,
    notes: currentAppWord.notes,
    relatedForms: currentAppWord.relatedForms,
    isCustomEdited: !!currentOverride,
  },
  null,
  2
)}
                </pre>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FCF9F2] border border-[#CFC5B0] space-y-3 flex flex-col">
              <div className="text-xs font-bold text-[#1F1B18]">3. 詳細編集フォーム</div>

              <div className="space-y-3 flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-semibold text-[#5C544B] block mb-1">単語</label>
                    <input
                      type="text"
                      value={editWordInput}
                      onChange={e => setEditWordInput(e.target.value)}
                      className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-2.5 text-xs font-bold text-[#1F1B18]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-[#5C544B] block mb-1">漢字等</label>
                    <input
                      type="text"
                      value={editKanjiInput}
                      onChange={e => setEditKanjiInput(e.target.value)}
                      placeholder="例: 好く"
                      className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-2.5 text-xs text-[#1F1B18]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[#5C544B] block mb-1">
                    品詞・活用の種類（ボタンで選択）
                  </label>
                  <PosConjugationWizard
                    partOfSpeech={editPosInput}
                    conjugation={editConjugationInput}
                    compact
                    onChange={(nextPos, nextConj) => {
                      setEditPosInput(nextPos);
                      setEditConjugationInput(nextConj);
                    }}
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[#5C544B] block mb-1">
                    意味（番号別入力・太字チェック）
                  </label>
                  <MeaningListEditor
                    meanings={editMeaningsInput}
                    onChange={setEditMeaningsInput}
                    compact
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[#5C544B] block mb-1">備考・補足</label>
                  <input
                    type="text"
                    value={editNotesInput}
                    onChange={e => setEditNotesInput(e.target.value)}
                    className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-2.5 text-xs text-[#5C544B]"
                  />
                </div>

                <div>
                  <RelatedFormsEditor
                    forms={editRelatedForms}
                    onChange={setEditRelatedForms}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[#EFE8D8]">
                <button
                  onClick={handleSaveCurrentWord}
                  className="flex-1 h-9 rounded-lg bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>保存（スプレッドシート反映確認）</span>
                </button>
                {currentOverride && currentCsvWord && (
                  <button
                    onClick={handleResetCurrentWordToCsv}
                    className="h-9 px-3 rounded-lg border border-[#CFC5B0] text-xs text-[#5C544B] hover:text-[#1F1B18] flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>復元</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 rounded-xl bg-[#FCF9F2] border border-[#DDD4C0] text-center text-xs text-[#5C544B]">
            検査対象の単語が見つかりません。スプレッドシートから単語を読み込むか、単語を追加してください。
          </div>
        )}
      </div>
    </div>
  );
};
