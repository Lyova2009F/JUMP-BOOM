import React, { useEffect, useRef, useState } from 'react';
import { Check, Globe, Play, ShoppingBag, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getTranslations, LANGUAGE_OPTIONS, LanguageCode } from '../game/i18n';
import { PlayerProgress } from '../game/types';

interface TitleScreenProps {
  progress: PlayerProgress;
  lang: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  onStart: () => void;
  onOpenShop: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  progress,
  lang,
  onChangeLanguage,
  onStart,
  onOpenShop,
  onToggleMute,
}) => {
  const t = getTranslations(lang);
  const [langOpen, setLangOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const currentLangOption =
    LANGUAGE_OPTIONS.find((opt) => opt.code === lang) || LANGUAGE_OPTIONS[0];

  useEffect(() => {
    if (!langOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setLangOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [langOpen]);

  const titleFontSize = t.gameTitle.length > 10 ? 36 : 42;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5 sm:p-8">
      {/* Top bar: unboxed metadata + Language & Mute buttons */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-zinc-600 pt-2">
          {progress.bestHeight > 0 && (
            <>
              <span className="font-mono-tabular text-zinc-900">
                {t.bestLabel}: {progress.bestHeight} {t.unitMeter}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="font-mono-tabular text-amber-700">
            {t.coinsLabel}: {progress.coins}
          </span>
          {progress.totalRuns > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {t.runsLabel}: {progress.totalRuns}
              </span>
            </>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {/* Language Dropdown */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playButton();
                setLangOpen((prev) => !prev);
              }}
              className="flex h-11 items-center gap-1.5 rounded-xl border-2 border-zinc-900 bg-white px-3 text-xs font-extrabold text-zinc-900 shadow-sm transition-transform duration-150 hover:bg-zinc-100 active:scale-95"
              aria-label={t.languageLabel}
              aria-expanded={langOpen}
            >
              <Globe className="h-4 w-4" />
              <span>{currentLangOption.shortLabel}</span>
            </button>

            {langOpen && (
              <div
                className="absolute right-0 top-13 z-30 grid w-64 grid-cols-2 gap-1 rounded-2xl border-2 border-zinc-900 bg-white p-2 shadow-xl"
                role="menu"
                aria-label={t.languageLabel}
              >
                {LANGUAGE_OPTIONS.map((opt) => {
                  const selected = opt.code === lang;
                  return (
                    <button
                      key={opt.code}
                      onClick={() => {
                        soundEngine.playButton();
                        onChangeLanguage(opt.code);
                        setLangOpen(false);
                      }}
                      className={`flex items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-bold transition-colors ${
                        selected
                          ? 'bg-amber-300 text-zinc-900'
                          : 'text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900'
                      }`}
                      role="menuitem"
                    >
                      <span className="truncate">{opt.nativeName}</span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            onClick={onToggleMute}
            className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-zinc-900 bg-white text-zinc-900 shadow-sm transition-transform duration-150 hover:bg-zinc-100 active:scale-95"
            aria-label={progress.muted ? t.unmuteLabel : t.muteLabel}
            title={progress.muted ? t.unmuteLabel : t.muteLabel}
          >
            {progress.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Center bespoke Avatar + SVG Title Lockup + Primary CTA */}
      <div className="mx-auto flex max-w-lg flex-col items-center text-center -mt-10 sm:-mt-16">
        <img
          src="./avatar.jpg"
          alt={t.gameTitle}
          referrerPolicy="no-referrer"
          className="mb-3 h-16 w-16 rounded-2xl border-2 border-zinc-900 object-cover shadow-[0_4px_0_rgba(24,24,27,1)] sm:h-20 sm:w-20"
        />
        <svg
          viewBox="0 0 420 118"
          className="w-full max-w-[360px] sm:max-w-[420px] select-none drop-shadow-[0_4px_0_rgba(24,24,27,1)]"
          role="img"
          aria-label={t.gameTitle}
        >
          <rect
            x="10"
            y="10"
            width="400"
            height="92"
            rx="22"
            fill="#FACC15"
            stroke="#18181B"
            strokeWidth="5"
          />
          <circle cx="44" cy="36" r="7" fill="#FFFFFF" stroke="#18181B" strokeWidth="3" />
          <circle cx="45" cy="36" r="2.8" fill="#18181B" />
          <circle cx="376" cy="36" r="7" fill="#FFFFFF" stroke="#18181B" strokeWidth="3" />
          <circle cx="375" cy="36" r="2.8" fill="#18181B" />
          <text
            x="210"
            y="72"
            textAnchor="middle"
            fill="#18181B"
            fontFamily="Unbounded, system-ui, sans-serif"
            fontWeight="900"
            fontSize={titleFontSize}
            letterSpacing="-1"
          >
            {t.gameTitle}
          </text>
        </svg>

        <p className="mt-4 max-w-md text-balance text-base font-semibold text-zinc-700 sm:text-lg">
          {t.titleSubtitle}
        </p>

        <div className="pointer-events-auto mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playButton();
              onStart();
            }}
            className="flex h-13 items-center gap-2.5 rounded-2xl border-2 border-zinc-900 bg-zinc-900 px-8 text-base font-extrabold text-white shadow-[0_4px_0_#F59E0B] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>{t.play}</span>
          </button>

          <button
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playButton();
              onOpenShop();
            }}
            className="flex h-13 items-center gap-2 rounded-2xl border-2 border-zinc-900 bg-white px-6 text-base font-bold text-zinc-900 shadow-[0_4px_0_#18181B] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-amber-50 active:translate-y-0.5"
          >
            <ShoppingBag className="h-5 w-5" />
            <span>{t.shop}</span>
          </button>
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="text-center text-xs font-semibold text-zinc-600 sm:text-sm">
        <span className="hidden lg:inline">{t.desktopHint}</span>
        <span className="lg:hidden">{t.mobileHint}</span>
      </div>
    </div>
  );
};
