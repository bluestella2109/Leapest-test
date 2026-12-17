import React, { useState, useEffect } from 'react';
import { X, User, Check, Dices } from 'lucide-react';
import { getUserProfile, updateUserNickname } from '../utils/history';
import { SiteLogo } from './SiteLogo';

const NICKNAME_SUGGESTIONS = [
  '古文単語マスター',
  '共通テスト古文満点',
  '源氏物語読破中',
  '音読リズム王',
  '毎朝の古文ルーティン',
  '敬語完全制覇',
  '和歌と枕草子',
  '平安ことのは',
];

function generateRandomNickname(): string {
  const base = NICKNAME_SUGGESTIONS[Math.floor(Math.random() * NICKNAME_SUGGESTIONS.length)];
  const num = Math.floor(Math.random() * 90) + 10;
  return `${base}#${num}`;
}

interface NicknameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (nickname: string) => void;
}

export const NicknameModal: React.FC<NicknameModalProps> = ({
  isOpen,
  onClose,
  onSaved,
}) => {
  const [nicknameInput, setNicknameInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const profile = getUserProfile();
      setNicknameInput(profile.nickname || '');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleRandomize = () => {
    setNicknameInput(generateRandomNickname());
    setError(null);
  };

  const handleSave = () => {
    const trimmed = nicknameInput.trim();
    if (!trimmed) {
      setError('お名前を入力してください');
      return;
    }
    if (trimmed.length > 20) {
      setError('お名前は20文字以内で入力してください');
      return;
    }

    updateUserNickname(trimmed);
    onSaved(trimmed);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1614]/65 backdrop-blur-xs animate-backdrop-fade">
      <div className="w-full max-w-md bg-[#FCF9F2] border border-[#D4CBB8] rounded-xl shadow-2xl overflow-hidden flex flex-col text-[#1F1B18] animate-modal-slide">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5DEC9] bg-[#F5F0E6]">
          <div className="flex items-center gap-3">
            <SiteLogo className="w-8 h-8" />
            <div>
              <h2 className="font-mincho text-base font-bold text-[#1F1B18]">学習者名の登録・変更</h2>
              <p className="text-xs text-[#6B635B]">学習記録に記されるお名前です</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#EAE3D2] text-[#6B635B] hover:text-[#1F1B18] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-[#57534E] flex items-center justify-between">
              <span>お名前（雅号）</span>
              <span className="font-mono tabular-nums">{nicknameInput.length}/20文字</span>
            </label>
            <div className="relative flex items-center">
              <input
                type="text"
                value={nicknameInput}
                onChange={e => {
                  setNicknameInput(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSave();
                  }
                }}
                placeholder="例: 古文単語マスター"
                maxLength={20}
                className="w-full bg-[#F5F0E6] border border-[#D4CBB8] rounded-lg px-4 py-3 text-[#1F1B18] placeholder-[#8C8378] text-sm focus:outline-none focus:border-[#1E3F5A] pr-24"
                autoFocus
              />
              <button
                type="button"
                onClick={handleRandomize}
                className="absolute right-2 px-2.5 py-1.5 rounded-md bg-[#FCF9F2] border border-[#D4CBB8] hover:bg-[#EAE3D2] text-[#1F1B18] text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <Dices className="w-3.5 h-3.5" />
                <span>生成</span>
              </button>
            </div>
            {error && <p className="text-xs text-[#B83B2A] font-medium">{error}</p>}
          </div>

          <div className="space-y-2">
            <span className="text-xs text-[#6B635B]">候補から選ぶ</span>
            <div className="flex flex-wrap gap-1.5">
              {NICKNAME_SUGGESTIONS.map(sug => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => {
                    setNicknameInput(sug);
                    setError(null);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer ${
                    nicknameInput === sug
                      ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18] font-semibold'
                      : 'bg-[#F5F0E6] border-[#E5DEC9] text-[#57534E] hover:text-[#1F1B18]'
                  }`}
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#E5DEC9] bg-[#F5F0E6]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#D4CBB8] bg-[#FCF9F2] hover:bg-[#EAE3D2] text-[#57534E] text-xs font-medium cursor-pointer"
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 rounded-lg bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>登録して保存</span>
          </button>
        </div>
      </div>
    </div>
  );
};
