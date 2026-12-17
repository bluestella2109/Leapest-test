import React, { useState, useEffect } from 'react';
import { X, KeyRound, Shield, ArrowRight } from 'lucide-react';
import { loginAdmin } from '../utils/admin';
import { SiteLogo } from './SiteLogo';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: () => void;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  onClose,
  onAuthenticated,
}) => {
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPasswordInput('');
      setLoginError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (loginAdmin(passwordInput)) {
      setPasswordInput('');
      setLoginError(null);
      onAuthenticated();
    } else {
      setLoginError('パスワードが正しくありません。');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1614]/65 backdrop-blur-xs animate-backdrop-fade">
      <div className="w-full max-w-md bg-[#FCF9F2] border border-[#D4CBB8] rounded-2xl shadow-2xl overflow-hidden text-[#1F1B18] animate-modal-slide">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5DEC9] bg-[#F5F0E6]">
          <div className="flex items-center gap-2.5">
            <SiteLogo className="w-8 h-8" />
            <div>
              <h2 className="font-mincho text-base font-bold text-[#1F1B18]">
                管理者・編集者ログイン
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[#EAE3D2] text-[#5C544B] hover:text-[#1F1B18] cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 flex flex-col items-center text-center space-y-5 relative">
          <div className="relative w-14 h-14 rounded-2xl bg-[#F5F0E6] border border-[#DDD4C0] flex items-center justify-center text-[#B83B2A]">
            <KeyRound className="w-6 h-6" />
          </div>

          <div className="space-y-1">
            <h3 className="font-mincho text-base font-bold text-[#1F1B18]">
              編集者ページへの認証
            </h3>
            <p className="text-xs text-[#5C544B] leading-relaxed">
              単語の追加・修正やスプレッドシート連携（Google Apps Script）、ロゴ変更を行うには管理者パスワードを入力してください。
            </p>
          </div>

          <form onSubmit={handleLogin} className="w-full space-y-4">
            <div>
              <input
                type="password"
                value={passwordInput}
                onChange={e => {
                  setPasswordInput(e.target.value);
                  if (loginError) setLoginError(null);
                }}
                placeholder="管理者パスワードを入力"
                aria-label="管理者パスワード"
                autoComplete="current-password"
                className="w-full h-12 bg-[#F5F0E6] border border-[#CFC5B0] rounded-xl px-4 text-center text-[#1F1B18] text-sm placeholder-[#8C8378] focus:outline-none focus:border-[#1E3F5A]"
                autoFocus
              />
              {loginError && (
                <p className="text-xs text-[#B83B2A] mt-2 font-medium">{loginError}</p>
              )}
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.98]"
            >
              <span>認証して編集者ページを開く</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
