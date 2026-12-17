import React, { useState, useEffect } from 'react';
import { X, FileSpreadsheet, AlertCircle, Check, ExternalLink } from 'lucide-react';
import { WordItem } from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';
import {
  extractSpreadsheetId,
  isPublishedWebOnlyUrl,
} from '../utils/googleSheets';
import { formatMeaningsPlain, parseMeaningEntries } from '../utils/meaning';
import { SiteLogo } from './SiteLogo';

interface SheetWriteConfirmModalProps {
  isOpen: boolean;
  word: WordItem | null;
  actionLabel: '追加' | '更新';
  isGoogleAuthenticated: boolean;
  googleUserEmail?: string | null;
  editSheetUrl: string;
  isWriting: boolean;
  writeError?: string | null;
  onSignInGoogle: () => Promise<void>;
  onSaveEditSheetUrl: (url: string) => void;
  onConfirmWrite: (targetSheetUrl: string) => Promise<void>;
  onCancel: () => void;
}

export const SheetWriteConfirmModal: React.FC<SheetWriteConfirmModalProps> = ({
  isOpen,
  word,
  actionLabel,
  isGoogleAuthenticated,
  googleUserEmail,
  editSheetUrl,
  isWriting,
  writeError,
  onSignInGoogle,
  onSaveEditSheetUrl,
  onConfirmWrite,
  onCancel,
}) => {
  const [urlInput, setUrlInput] = useState(editSheetUrl);
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setUrlInput(editSheetUrl);
    }
  }, [isOpen, editSheetUrl]);

  if (!isOpen || !word) return null;

  const spreadsheetId = extractSpreadsheetId(urlInput);
  const isPubOnly = isPublishedWebOnlyUrl(urlInput);
  const meaningEntries =
    word.meanings && word.meanings.length > 0
      ? word.meanings
      : parseMeaningEntries(word.meaning);
  const meaningPreview = formatMeaningsPlain(meaningEntries) || word.meaning;

  const handleLoginClick = async () => {
    setAuthBusy(true);
    try {
      await onSignInGoogle();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!spreadsheetId) return;
    onSaveEditSheetUrl(urlInput.trim());
    await onConfirmWrite(urlInput.trim());
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#1A1614]/70 backdrop-blur-xs animate-backdrop-fade">
      <div className="w-full max-w-lg bg-[#FCF9F2] border border-[#D4CBB8] rounded-xl shadow-2xl overflow-hidden text-[#1F1B18] animate-modal-slide">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5DEC9] bg-[#F5F0E6]">
          <div className="flex items-center gap-2.5">
            <SiteLogo className="w-8 h-8" />
            <div>
              <h3 className="font-mincho text-base font-bold text-[#1F1B18]">
                Googleスプレッドシートへ{actionLabel}しますか？
              </h3>
              <p className="text-[11px] text-[#5C544B]">
                以下の内容をスプレッドシートの該当行に反映します
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isWriting}
            className="p-1.5 rounded-lg hover:bg-[#EAE3D2] text-[#5C544B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-xs">
          {/* Preview of Word Mutation */}
          <div className="p-3.5 rounded-lg bg-[#F5F0E6] border border-[#DDD4C0] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-[#B83B2A]">No.{word.id}（{actionLabel}）</span>
              {word.partOfSpeech && (
                <span className="text-[#5C544B] font-medium">
                  {word.partOfSpeech}{word.conjugation ? `・${word.conjugation}` : ''}
                </span>
              )}
            </div>
            <div className="font-mincho text-base font-bold text-[#1F1B18]">
              {word.word}
              {word.kanji && <span className="text-xs font-normal text-[#5C544B] ml-1.5">【{word.kanji}】</span>}
            </div>
            <div className="text-[#2F2824]">{meaningPreview}</div>
            {word.notes && <div className="text-[11px] text-[#6B635B]">備考: {word.notes}</div>}
            {word.relatedForms && word.relatedForms.length > 0 && (
              <div className="text-[11px] text-[#1E3F5A] font-medium">
                ＋ 関連語枠: {word.relatedForms.map(r => `${r.relationType}「${r.word}」`).join('、')}
              </div>
            )}
          </div>

          {/* Step 1: Google Sign-in */}
          <div className="p-3.5 rounded-lg bg-[#FCF9F2] border border-[#DDD4C0] space-y-2">
            <div className="font-semibold text-[#1F1B18] flex items-center justify-between">
              <span>1. Googleアカウント認証（編集権限）</span>
              {isGoogleAuthenticated && (
                <span className="text-[#2F5D46] flex items-center gap-1 text-[11px]">
                  <Check className="w-3.5 h-3.5" />
                  <span>{googleUserEmail || '連携済み'}</span>
                </span>
              )}
            </div>
            {!isGoogleAuthenticated && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] text-[#5C544B]">
                  スプレッドシートへの書き込みを行うため、編集権限のあるGoogleアカウントでログインしてください。
                </p>
                <GoogleSignInButton
                  onClick={handleLoginClick}
                  disabled={authBusy}
                  label={authBusy ? 'ログイン中...' : 'Googleでログインして連携'}
                />
              </div>
            )}
          </div>

          {/* Step 2: Editable Spreadsheet URL */}
          <div className="p-3.5 rounded-lg bg-[#FCF9F2] border border-[#DDD4C0] space-y-2">
            <label className="font-semibold text-[#1F1B18] block">
              2. 書き込み先スプレッドシートURL（編集用 /edit URL）
            </label>
            <input
              type="url"
              value={urlInput}
              onChange={e => setUrlInput(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/〇〇〇/edit"
              className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-3 text-xs text-[#1F1B18] placeholder-[#8C8378] focus:outline-none focus:border-[#1E3F5A]"
            />
            {isPubOnly ? (
              <p className="text-[11px] text-[#B83B2A] flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  「/d/e/2PACX-...」はウェブ公開専用のURLのため書き込めません。通常の編集画面URL（<code className="font-mono">/spreadsheets/d/〇〇〇/edit</code>）を貼り付けてください。
                </span>
              </p>
            ) : spreadsheetId ? (
              <p className="text-[11px] text-[#2F5D46] flex items-center gap-1">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>スプレッドシートID認識済み（書き込み可能）</span>
              </p>
            ) : (
              <p className="text-[11px] text-[#6B635B] flex items-start gap-1">
                <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>スプレッドシートのアドレスバーのURLを貼り付けてください（次回から自動記憶されます）。</span>
              </p>
            )}
          </div>

          {writeError && (
            <div className="p-3 rounded-lg bg-[#FDF2F0] border border-[#B83B2A]/40 text-[#8C2A1C] text-[11px] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B83B2A]" />
              <span>{writeError}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-[#E5DEC9] bg-[#F5F0E6]">
          <button
            type="button"
            onClick={onCancel}
            disabled={isWriting}
            className="px-4 py-2 rounded-lg border border-[#CFC5B0] bg-[#FCF9F2] hover:bg-[#EFE8D8] text-xs font-medium text-[#5C544B] cursor-pointer"
          >
            サイト内のみ保存（シート更新しない）
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!isGoogleAuthenticated || !spreadsheetId || isWriting}
            className="px-5 py-2 rounded-lg bg-[#2F5D46] hover:bg-[#234735] disabled:opacity-45 disabled:pointer-events-none text-[#FCF9F2] text-xs font-bold cursor-pointer"
          >
            {isWriting ? '書き込み中...' : `スプレッドシートに${actionLabel}`}
          </button>
        </div>
      </div>
    </div>
  );
};
