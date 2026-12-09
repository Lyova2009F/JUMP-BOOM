import React, { useEffect, useRef } from 'react';
import { Check, Coins, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getTranslations, LanguageCode } from '../game/i18n';
import { drawHeroShape } from '../game/renderer';
import { getUpgradeCost, SKIN_DEFS, UPGRADE_DEFS } from '../game/storage';
import { PlayerProgress, SkinId, UpgradeId } from '../game/types';

interface HeroPreviewProps {
  skin: SkinId;
  size?: number;
}

export const HeroPreview: React.FC<HeroPreviewProps> = ({ skin, size = 56 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const box = size + 28;
    canvas.width = box * dpr;
    canvas.height = box * dpr;
    canvas.style.width = `${box}px`;
    canvas.style.height = `${box}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, box, box);

    drawHeroShape(ctx, {
      x: box / 2,
      y: box / 2 + 7,
      size: size * 0.66,
      skin,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      mood: 'happy',
      lookX: 0.2,
      lookY: -0.1,
      blink: false,
      hasShield: false,
      hasJetpack: false,
      hitFlash: 0,
      time: 0,
    });
  }, [skin, size]);

  return <canvas ref={canvasRef} className="shrink-0" aria-hidden="true" />;
};

interface ShopModalProps {
  lang: LanguageCode;
  progress: PlayerProgress;
  onBuyUpgrade: (id: UpgradeId) => void;
  onSelectOrBuySkin: (id: SkinId) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  lang,
  progress,
  onBuyUpgrade,
  onSelectOrBuySkin,
  onClose,
}) => {
  const t = getTranslations(lang);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.shopTitle}
    >
      <div className="relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 border-zinc-900 bg-[#F7F6F2] text-zinc-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-900/10 bg-white px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-zinc-900">
              {t.shopTitle}
            </h2>
            <p className="text-sm text-zinc-600">{t.shopSubtitle}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 font-mono-tabular text-base font-bold text-amber-600">
              <Coins className="h-5 w-5 text-amber-500" />
              <span>{progress.coins}</span>
            </div>
            <button
              onClick={() => {
                soundEngine.playButton();
                onClose();
              }}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-300 bg-white text-zinc-700 transition-transform duration-150 hover:bg-zinc-100 active:scale-95"
              aria-label={t.closeShop}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Upgrades */}
          <section>
            <h3 className="mb-3 text-sm font-bold text-zinc-500">{t.upgradesHeading}</h3>
            <div className="divide-y divide-zinc-900/10 rounded-xl border border-zinc-900/15 bg-white">
              {UPGRADE_DEFS.map((def) => {
                const level = progress.upgrades[def.id] || 0;
                const isMax = level >= def.maxLevel;
                const cost = getUpgradeCost(def, level);
                const canAfford = !isMax && progress.coins >= cost;
                const localized = t.upgrades[def.id];

                return (
                  <div
                    key={def.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <span className="font-bold text-zinc-900">{localized.name}</span>
                        <span className="font-mono-tabular text-xs font-semibold text-zinc-500">
                          {t.levelShort} {level}/{def.maxLevel} · {localized.effect(level)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm text-zinc-600">{localized.description}</p>
                      <div className="mt-2 flex gap-1.5">
                        {Array.from({ length: def.maxLevel }).map((_, idx) => (
                          <div
                            key={idx}
                            className={`h-2 w-7 rounded-sm transition-colors ${
                              idx < level ? 'bg-amber-400 border border-zinc-900/40' : 'bg-zinc-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      disabled={!canAfford}
                      onClick={() => onBuyUpgrade(def.id)}
                      className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold transition-transform duration-150 active:scale-95 ${
                        isMax
                          ? 'bg-emerald-50 text-emerald-700 cursor-default'
                          : canAfford
                            ? 'border-2 border-zinc-900 bg-amber-400 text-zinc-900 hover:bg-amber-300'
                            : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? (
                        <span className="flex items-center gap-1.5">
                          <Check className="h-4 w-4" />
                          {t.maxLevel}
                        </span>
                      ) : (
                        <span className="font-mono-tabular flex items-center gap-1.5">
                          <Coins className="h-4 w-4" />
                          {cost}
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Skins */}
          <section>
            <h3 className="mb-3 text-sm font-bold text-zinc-500">{t.charactersHeading}</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {SKIN_DEFS.map((skin) => {
                const unlocked = progress.unlockedSkins.includes(skin.id);
                const active = progress.activeSkin === skin.id;
                const canAfford = !unlocked && progress.coins >= skin.cost;
                const localizedSkin = t.skins[skin.id];

                return (
                  <div
                    key={skin.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border-2 p-3.5 transition-colors ${
                      active
                        ? 'border-zinc-900 bg-amber-50'
                        : 'border-zinc-900/15 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <HeroPreview skin={skin.id} size={50} />
                      <div className="min-w-0">
                        <div className="truncate font-bold text-zinc-900">{localizedSkin.name}</div>
                        <div className="line-clamp-2 text-xs text-zinc-600">{localizedSkin.tagline}</div>
                      </div>
                    </div>

                    <button
                      disabled={!unlocked && !canAfford}
                      onClick={() => onSelectOrBuySkin(skin.id)}
                      className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition-transform duration-150 active:scale-95 ${
                        active
                          ? 'bg-zinc-900 text-white'
                          : unlocked
                            ? 'border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100'
                            : canAfford
                              ? 'border-2 border-zinc-900 bg-emerald-400 text-zinc-900 hover:bg-emerald-300'
                              : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                      }`}
                    >
                      {active ? (
                        t.equipped
                      ) : unlocked ? (
                        t.equip
                      ) : (
                        <span className="font-mono-tabular flex items-center gap-1">
                          <Sparkles className="h-3.5 w-3.5" />
                          {skin.cost}
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-zinc-900/10 bg-white px-6 py-3.5">
          <button
            onClick={() => {
              soundEngine.playButton();
              onClose();
            }}
            className="rounded-xl border-2 border-zinc-900 bg-zinc-900 px-6 py-2.5 text-sm font-bold text-white transition-transform duration-150 hover:bg-zinc-800 active:scale-95"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
};
