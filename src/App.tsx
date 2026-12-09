/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/GameModals';
import { ShopModal } from './components/ShopModal';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import { GameEngine } from './game/engine';
import {
  detectInitialLanguage,
  getTranslations,
  LanguageCode,
  saveLanguage,
} from './game/i18n';
import {
  getUpgradeCost,
  loadProgress,
  saveProgress,
  SKIN_DEFS,
  UPGRADE_DEFS,
} from './game/storage';
import {
  GameState,
  HudSnapshot,
  PlayerProgress,
  RunResult,
  SkinId,
  UpgradeId,
} from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [lang, setLang] = useState<LanguageCode>(() => detectInitialLanguage());
  const langRef = useRef(lang);
  langRef.current = lang;

  const [progress, setProgress] = useState<PlayerProgress>(() => {
    const loaded = loadProgress();
    soundEngine.setMuted(loaded.muted);
    return loaded;
  });

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [returnAfterShop, setReturnAfterShop] = useState<'TITLE_MENU' | 'PAUSED' | 'GAME_OVER'>(
    'TITLE_MENU'
  );
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    height: 0,
    bestHeight: loadProgress().bestHeight,
    runCoins: 0,
    combo: 1,
    dashCharge: 1,
    activeShield: false,
    jetpackRatio: 0,
    magnetRatio: 0,
    biomeName: getTranslations(detectInitialLanguage()).biomes[0],
    isDarkBiome: false,
    cosmicWind: 0,
    lowGravityActive: false,
  }));
  const [lastResult, setLastResult] = useState<RunResult | null>(null);

  const progressRef = useRef(progress);
  progressRef.current = progress;

  // Keep <title>, <html lang>, canonical, and og:url synced
  useEffect(() => {
    const t = getTranslations(lang);
    document.title = t.pageTitle;
    document.documentElement.lang = lang;

    const currentUrl = window.location.origin + window.location.pathname;
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.setAttribute('href', currentUrl);
    }
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) {
      ogUrl.setAttribute('content', currentUrl);
    }
  }, [lang]);

  const handleChangeLanguage = useCallback((nextLang: LanguageCode) => {
    setLang(nextLang);
    langRef.current = nextLang;
    saveLanguage(nextLang);
    engineRef.current?.setLanguage(nextLang);
  }, []);

  const commitProgress = useCallback((next: PlayerProgress) => {
    setProgress(next);
    progressRef.current = next;
    saveProgress(next);
    engineRef.current?.updateProgress(next);
  }, []);

  // Mount isolated 60fps Canvas engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(
      canvas,
      progressRef.current,
      langRef.current,
      (snapshot) => {
        setHud(snapshot);
      },
      (result) => {
        const curr = progressRef.current;
        const updated: PlayerProgress = {
          ...curr,
          bestHeight: Math.max(curr.bestHeight, result.height),
          coins: curr.coins + result.runCoins,
          totalRuns: curr.totalRuns + 1,
          totalStomps: curr.totalStomps + result.stomps,
        };
        commitProgress(updated);
        setLastResult(result);
        setGameState('GAME_OVER');
      }
    );

    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [commitProgress]);

  const startGame = useCallback(() => {
    soundEngine.unlock();
    setLastResult(null);
    setGameState('PLAYING');
    engineRef.current?.startNewRun();
  }, []);

  const pauseGame = useCallback(() => {
    setGameState('PAUSED');
    engineRef.current?.setMode('PAUSED');
  }, []);

  const resumeGame = useCallback(() => {
    setGameState('PLAYING');
    engineRef.current?.setMode('PLAYING');
  }, []);

  const returnToMenu = useCallback(() => {
    setGameState('TITLE_MENU');
    engineRef.current?.setMode('IDLE_DEMO');
  }, []);

  const openShop = useCallback((from: 'TITLE_MENU' | 'PAUSED' | 'GAME_OVER') => {
    setReturnAfterShop(from);
    setGameState('SHOP');
  }, []);

  const closeShop = useCallback(() => {
    setGameState(returnAfterShop);
  }, [returnAfterShop]);

  const toggleMute = useCallback(() => {
    const nextMuted = !progressRef.current.muted;
    soundEngine.setMuted(nextMuted);
    if (!nextMuted) {
      soundEngine.unlock();
      soundEngine.playButton();
    }
    commitProgress({
      ...progressRef.current,
      muted: nextMuted,
    });
  }, [commitProgress]);

  const handleBuyUpgrade = useCallback(
    (id: UpgradeId) => {
      const def = UPGRADE_DEFS.find((u) => u.id === id);
      if (!def) return;
      const curr = progressRef.current;
      const level = curr.upgrades[id] || 0;
      if (level >= def.maxLevel) return;
      const cost = getUpgradeCost(def, level);
      if (curr.coins < cost) return;

      soundEngine.playPurchase();
      commitProgress({
        ...curr,
        coins: curr.coins - cost,
        upgrades: {
          ...curr.upgrades,
          [id]: level + 1,
        },
      });
    },
    [commitProgress]
  );

  const handleSelectOrBuySkin = useCallback(
    (id: SkinId) => {
      const skinDef = SKIN_DEFS.find((s) => s.id === id);
      if (!skinDef) return;
      const curr = progressRef.current;
      const unlocked = curr.unlockedSkins.includes(id);

      if (unlocked) {
        soundEngine.playButton();
        commitProgress({
          ...curr,
          activeSkin: id,
        });
        return;
      }

      if (curr.coins < skinDef.cost) return;
      soundEngine.playSkinUnlock();
      commitProgress({
        ...curr,
        coins: curr.coins - skinDef.cost,
        unlockedSkins: [...curr.unlockedSkins, id],
        activeSkin: id,
      });
    },
    [commitProgress]
  );

  // Global keyboard shortcuts (Enter/Space on Title/GameOver, Esc/P for Pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (gameState === 'PLAYING') {
          e.preventDefault();
          pauseGame();
        } else if (gameState === 'PAUSED') {
          e.preventDefault();
          resumeGame();
        } else if (gameState === 'SHOP') {
          e.preventDefault();
          closeShop();
        }
      } else if (e.code === 'Enter' || e.code === 'Space') {
        if (document.activeElement instanceof HTMLButtonElement) {
          return;
        }
        if (gameState === 'TITLE_MENU' || gameState === 'GAME_OVER') {
          e.preventDefault();
          startGame();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, pauseGame, resumeGame, closeShop, startGame]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden select-none">
      {/* Isolated 60fps Canvas container */}
      <div className="fixed inset-0 z-0">
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>

      {gameState === 'TITLE_MENU' && (
        <TitleScreen
          progress={progress}
          lang={lang}
          onChangeLanguage={handleChangeLanguage}
          onStart={startGame}
          onOpenShop={() => openShop('TITLE_MENU')}
          onToggleMute={toggleMute}
        />
      )}

      {gameState === 'PLAYING' && (
        <GameHud
          hud={hud}
          lang={lang}
          muted={progress.muted}
          onPause={pauseGame}
          onToggleMute={toggleMute}
          onTouchMove={(dir) => engineRef.current?.setTouchMove(dir)}
          onTriggerDash={() => engineRef.current?.triggerDash()}
        />
      )}

      {gameState === 'PAUSED' && (
        <PauseModal
          lang={lang}
          onResume={resumeGame}
          onRestart={startGame}
          onOpenShop={() => openShop('PAUSED')}
          onMenu={returnToMenu}
        />
      )}

      {gameState === 'GAME_OVER' && lastResult && (
        <GameOverModal
          lang={lang}
          result={lastResult}
          bestHeight={progress.bestHeight}
          totalCoins={progress.coins}
          activeSkin={progress.activeSkin}
          onRestart={startGame}
          onOpenShop={() => openShop('GAME_OVER')}
          onMenu={returnToMenu}
        />
      )}

      {gameState === 'SHOP' && (
        <ShopModal
          lang={lang}
          progress={progress}
          onBuyUpgrade={handleBuyUpgrade}
          onSelectOrBuySkin={handleSelectOrBuySkin}
          onClose={closeShop}
        />
      )}
    </main>
  );
}

