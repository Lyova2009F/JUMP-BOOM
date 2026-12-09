import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Coins, Pause, Shield, Volume2, VolumeX, Zap } from 'lucide-react';
import { getTranslations, LanguageCode } from '../game/i18n';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  lang: LanguageCode;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onTouchMove: (dir: -1 | 0 | 1) => void;
  onTriggerDash: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  lang,
  muted,
  onPause,
  onToggleMute,
  onTouchMove,
  onTriggerDash,
}) => {
  const t = getTranslations(lang);
  const steerPointerIdRef = useRef<number | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const checkTouch = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches;
      setIsTouchDevice(Boolean(coarse || window.innerWidth < 1024));
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const textMain = hud.isDarkBiome ? 'text-white' : 'text-zinc-900';
  const textMuted = hud.isDarkBiome ? 'text-slate-300' : 'text-zinc-600';
  const btnSurface = hud.isDarkBiome
    ? 'border-white/25 bg-zinc-900/75 text-white hover:bg-zinc-800'
    : 'border-zinc-900 bg-white text-zinc-900 hover:bg-zinc-100';

  const dashReady = hud.dashCharge >= 0.99;

  const updateSteerFromX = (clientX: number) => {
    const dir = clientX < window.innerWidth / 2 ? -1 : 1;
    onTouchMove(dir);
  };

  const handleSteerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (steerPointerIdRef.current !== null) return;
    steerPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on unsupported browsers
    }
    updateSteerFromX(e.clientX);
  };

  const handleSteerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (steerPointerIdRef.current !== e.pointerId) return;
    updateSteerFromX(e.clientX);
  };

  const handleSteerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (steerPointerIdRef.current !== e.pointerId) return;
    steerPointerIdRef.current = null;
    onTouchMove(0);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Unified pointer-captured touch steering layer for mobile/tablet */}
      {isTouchDevice && (
        <div
          onPointerDown={handleSteerDown}
          onPointerMove={handleSteerMove}
          onPointerUp={handleSteerEnd}
          onPointerCancel={handleSteerEnd}
          className="pointer-events-auto fixed inset-x-0 bottom-0 top-20 z-0 touch-none"
          aria-label={t.touchSteerCue}
        />
      )}

      {/* Top HUD Bar */}
      <div className="relative z-10 flex items-start justify-between p-4 sm:p-6">
        {/* Left: Height, Best, Biome & Combo */}
        <div className="flex flex-col">
          <div className={`font-mono-tabular text-3xl font-extrabold leading-none sm:text-4xl ${textMain}`}>
            {hud.height} {t.unitMeter}
          </div>
          <div className={`mt-1.5 flex flex-wrap items-center gap-2 text-xs font-bold sm:text-sm ${textMuted}`}>
            <span className="font-mono-tabular">
              {t.bestLabel} {hud.bestHeight} {t.unitMeter}
            </span>
            <span aria-hidden="true">·</span>
            <span>{hud.biomeName}</span>
            {hud.combo > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-amber-500">
                  {t.comboLabel} x{hud.combo}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right: Run Coins, Mute & Pause */}
        <div className="flex items-center gap-2.5">
          <div
            className={`mr-1 flex items-center gap-1.5 font-mono-tabular text-base font-bold sm:text-lg ${
              hud.isDarkBiome ? 'text-amber-400' : 'text-amber-600'
            }`}
          >
            <Coins className="h-5 w-5 text-amber-500" />
            <span>+{hud.runCoins}</span>
          </div>

          <button
            onClick={onToggleMute}
            className={`pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border-2 transition-transform duration-150 active:scale-95 ${btnSurface}`}
            aria-label={muted ? t.unmuteLabel : t.muteLabel}
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>

          <button
            onClick={onPause}
            className={`pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border-2 transition-transform duration-150 active:scale-95 ${btnSurface}`}
            aria-label={t.pauseAria}
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Bottom HUD Bar: Dash Charge & Active Buffs */}
      <div className="relative z-10 flex items-end justify-between p-4 sm:p-6">
        <div className="flex flex-col gap-2">
          {/* Active buffs & 4000m+ cosmic anomalies */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold">
            {hud.lowGravityActive && (
              <span className="font-mono-tabular text-violet-300">
                {t.lowGravityLabel}
              </span>
            )}
            {Math.abs(hud.cosmicWind) > 0.15 && (
              <span className="font-mono-tabular text-cyan-300">
                {t.cosmicWindLabel} {hud.cosmicWind > 0 ? '→' : '←'}
              </span>
            )}
            {hud.activeShield && (
              <span className="flex items-center gap-1 text-emerald-500">
                <Shield className="h-4 w-4" />
                {t.shieldActive}
              </span>
            )}
            {hud.jetpackRatio > 0 && (
              <span className="font-mono-tabular text-rose-500">
                {t.jetpackLabel} {Math.ceil(hud.jetpackRatio * 100)}%
              </span>
            )}
            {hud.magnetRatio > 0 && (
              <span className="font-mono-tabular text-sky-500">
                {t.magnetLabel} {Math.ceil(hud.magnetRatio * 100)}%
              </span>
            )}
          </div>

          {/* Subtle touch steering cue + Air-dash gauge */}
          {isTouchDevice && (
            <div className={`flex items-center gap-2 text-xs font-bold opacity-75 ${textMuted}`}>
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>{t.touchSteerCue}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <span className={`text-xs font-bold ${textMuted}`}>
              {isTouchDevice ? t.dashShort : t.dashSpace}
            </span>
            <div
              className={`h-2.5 w-24 overflow-hidden rounded-full border ${
                hud.isDarkBiome ? 'border-white/25 bg-white/10' : 'border-zinc-900/30 bg-zinc-900/10'
              }`}
            >
              <div
                className={`h-full transition-transform duration-75 origin-left ${
                  dashReady ? 'bg-sky-400' : 'bg-amber-400'
                }`}
                style={{ transform: `scaleX(${hud.dashCharge})` }}
              />
            </div>
            <span className={`font-mono-tabular text-xs font-bold ${dashReady ? 'text-sky-500' : textMuted}`}>
              {dashReady ? t.dashReady : `${Math.round(hud.dashCharge * 100)}%`}
            </span>
          </div>
        </div>

        {/* Mobile/Tablet Dash Button */}
        {isTouchDevice && (
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              onTriggerDash();
            }}
            disabled={!dashReady}
            className={`pointer-events-auto flex h-14 items-center gap-1.5 rounded-2xl border-2 px-5 text-sm font-extrabold transition-transform duration-150 active:scale-95 ${
              dashReady
                ? 'border-zinc-900 bg-sky-400 text-zinc-900 shadow-[0_3px_0_#18181B]'
                : 'border-zinc-400 bg-zinc-200/70 text-zinc-500'
            }`}
            aria-label={t.dashShort}
          >
            <Zap className="h-4 w-4 fill-current" />
            <span>{t.dashShort}</span>
          </button>
        )}
      </div>
    </div>
  );
};
