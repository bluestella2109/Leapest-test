import React, { useState } from 'react';
import { Download, Share, PlusSquare, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { SiteLogo } from './SiteLogo';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="p-2 rounded-lg border border-[#CFC5B0] bg-[#FCF9F2] hover:bg-[#EFE8D8] text-[#1F1B18] flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="ホーム画面・アプリとして追加"
      >
        <Download className="w-3.5 h-3.5 text-[#B83B2A]" />
        <span className="hidden lg:inline">アプリ追加</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="p-2 rounded-lg border border-[#CFC5B0] bg-[#FCF9F2] hover:bg-[#EFE8D8] text-[#1F1B18] flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="iPad・スマホのホーム画面に追加する方法"
      >
        <Smartphone className="w-3.5 h-3.5 text-[#B83B2A]" />
        <span className="hidden lg:inline">{isIOS ? 'iPad追加' : 'ホーム追加'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1614]/65 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-[#FCF9F2] border border-[#D4CBB8] rounded-xl shadow-2xl overflow-hidden text-[#1F1B18]">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E5DEC9] bg-[#F5F0E6]">
              <div className="flex items-center gap-2.5">
                <SiteLogo className="w-8 h-8" />
                <h3 className="font-mincho text-sm font-bold">iPad・iPhone ホーム画面に追加</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 rounded-lg hover:bg-[#EAE3D2] text-[#5C544B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs leading-relaxed text-[#5C544B]">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-[#F5F0E6] border border-[#DDD4C0]">
                <img
                  src="/apple-touch-icon-v3.png"
                  alt="アプリアイコン"
                  className="w-12 h-12 rounded-xl border border-[#D4CBB8] shadow-xs shrink-0"
                />
                <div>
                  <div className="font-mincho font-bold text-sm text-[#1F1B18]">ことのは時計</div>
                  <div className="text-[11px] text-[#6B635B]">
                    ホーム画面に追加すると全画面アプリのように起動できます。
                  </div>
                </div>
              </div>

              <ol className="space-y-2.5 text-[#1F1B18]">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#B83B2A]">1.</span>
                  <span className="flex items-center gap-1 flex-wrap">
                    Safariの共有ボタン <Share className="w-3.5 h-3.5 text-[#1E3F5A] inline" /> をタップします。
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#B83B2A]">2.</span>
                  <span className="flex items-center gap-1 flex-wrap">
                    メニューから <PlusSquare className="w-3.5 h-3.5 text-[#1E3F5A] inline" /> <strong>「ホーム画面に追加」</strong> を選びます。
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#B83B2A]">3.</span>
                  <span>右上の「追加」を押すとロゴアイコンがホーム画面に配置されます。</span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2.5 rounded-lg bg-[#1F1B18] hover:bg-[#322C27] text-[#FCF9F2] font-bold text-xs cursor-pointer"
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
