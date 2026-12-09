import React, { useState } from 'react';
import {
  Check,
  Coins,
  Download,
  Home,
  Play,
  RotateCcw,
  Share2,
  ShoppingBag,
  Trophy,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getTranslations, LanguageCode } from '../game/i18n';
import { generateShareCardBlob, shareGameResult } from '../game/shareCard';
import { RunResult, SkinId } from '../game/types';
import { HeroPreview } from './ShopModal';

interface PauseModalProps {
  lang: LanguageCode;
  onResume: () => void;
  onRestart: () => void;
  onOpenShop: () => void;
  onMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  lang,
  onResume,
  onRestart,
  onOpenShop,
  onMenu,
}) => {
  const t = getTranslations(lang);

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-zinc-950/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.pauseTitle}
    >
      <div className="w-full max-w-sm rounded-2xl border-2 border-zinc-900 bg-[#F7F6F2] p-6 text-zinc-900 shadow-2xl">
        <h2 className="font-display text-center text-2xl font-extrabold">{t.pauseTitle}</h2>
        <p className="mt-1 text-center text-sm font-medium text-zinc-600">{t.pauseSubtitle}</p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={() => {
              soundEngine.playButton();
              onResume();
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-zinc-900 bg-zinc-900 font-bold text-white transition-transform duration-150 hover:bg-zinc-800 active:scale-95"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{t.resume}</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playButton();
              onRestart();
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-zinc-900 bg-amber-400 font-bold text-zinc-900 transition-transform duration-150 hover:bg-amber-300 active:scale-95"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{t.restart}</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playButton();
              onOpenShop();
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white font-bold text-zinc-900 transition-transform duration-150 hover:bg-zinc-100 active:scale-95"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>{t.shop}</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playButton();
              onMenu();
            }}
            className="flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-bold text-zinc-600 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900"
          >
            <Home className="h-4 w-4" />
            <span>{t.mainMenu}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  lang: LanguageCode;
  result: RunResult;
  bestHeight: number;
  totalCoins: number;
  activeSkin: SkinId;
  onRestart: () => void;
  onOpenShop: () => void;
  onMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  lang,
  result,
  bestHeight,
  totalCoins,
  activeSkin,
  onRestart,
  onOpenShop,
  onMenu,
}) => {
  const t = getTranslations(lang);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const handleShare = async () => {
    soundEngine.playButton();
    const status = await shareGameResult(result, activeSkin, lang);
    if (status === 'copied') {
      setShareFeedback(t.shareCopied);
    } else if (status === 'downloaded') {
      setShareFeedback(t.shareDownloaded);
    } else {
      setShareFeedback(t.shareDone);
    }
    window.setTimeout(() => setShareFeedback(null), 2600);
  };

  const handleDownloadCard = async () => {
    soundEngine.playButton();
    const blob = await generateShareCardBlob(result, activeSkin, lang);
    if (!blob) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `boing-boom-${result.height}m.png`;
    link.click();
    URL.revokeObjectURL(link.href);
    setShareFeedback(t.shareDownloaded);
    window.setTimeout(() => setShareFeedback(null), 2600);
  };

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-zinc-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.runOver}
    >
      <div className="w-full max-w-md rounded-2xl border-2 border-zinc-900 bg-[#F7F6F2] p-6 text-zinc-900 shadow-2xl">
        {/* Header with hero & score */}
        <div className="flex items-center justify-between gap-4 border-b border-zinc-900/10 pb-4">
          <div>
            {result.isNewRecord ? (
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-600">
                <Trophy className="h-4 w-4" />
                <span>{t.newRecord}</span>
              </div>
            ) : (
              <div className="text-xs font-bold text-zinc-500">{t.runOver}</div>
            )}
            <div className="font-mono-tabular mt-1 text-4xl font-extrabold text-zinc-900">
              {result.height} {t.unitMeter}
            </div>
            <div className="mt-0.5 text-xs font-semibold text-zinc-500 font-mono-tabular">
              {t.bestResult}: {bestHeight} {t.unitMeter}
            </div>
          </div>

          <HeroPreview skin={activeSkin} size={68} />
        </div>

        {/* Rank & Funny Comment */}
        <div className="mt-4">
          <div className="font-display text-lg font-extrabold text-zinc-900">
            {result.rankTitle}
          </div>
          <p className="mt-1 text-sm text-zinc-600">{result.rankComment}</p>
        </div>

        {/* Run Stats Row */}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-y border-zinc-900/10 py-3 text-sm font-semibold text-zinc-700">
          <span className="font-mono-tabular flex items-center gap-1 text-amber-700">
            <Coins className="h-4 w-4 text-amber-500" />+{result.runCoins} ({t.totalCoinsWord} {totalCoins})
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            {t.stompedLabel}: {result.stomps}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            {t.maxComboLabel}: x{result.maxCombo}
          </span>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            onClick={() => {
              soundEngine.playButton();
              onRestart();
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-zinc-900 bg-zinc-900 text-base font-extrabold text-white shadow-[0_3px_0_#F59E0B] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{t.playAgain}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleShare}
              className="flex h-11 items-center justify-center gap-2 rounded-xl border-2 border-zinc-900 bg-amber-400 px-3 text-sm font-bold text-zinc-900 transition-transform duration-150 hover:bg-amber-300 active:scale-95"
            >
              {shareFeedback ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
              <span className="truncate">{shareFeedback || t.share}</span>
            </button>

            <button
              onClick={() => {
                soundEngine.playButton();
                onOpenShop();
              }}
              className="flex h-11 items-center justify-center gap-2 rounded-xl border-2 border-zinc-900 bg-white px-3 text-sm font-bold text-zinc-900 transition-transform duration-150 hover:bg-zinc-100 active:scale-95"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{t.shop}</span>
            </button>
          </div>

          <div className="mt-1 flex items-center justify-between text-xs font-bold text-zinc-500">
            <button
              onClick={handleDownloadCard}
              className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.downloadCard}</span>
            </button>

            <button
              onClick={() => {
                soundEngine.playButton();
                onMenu();
              }}
              className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900"
            >
              <Home className="h-3.5 w-3.5" />
              <span>{t.toMenu}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
