export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'SHOP' | 'GAME_OVER';

export type SkinId = 'cube' | 'cat' | 'triangle' | 'alien' | 'circle' | 'star' | 'crown';

export type UpgradeId =
  | 'jumpPower'
  | 'dashCooldown'
  | 'magnetDuration'
  | 'jetpackDuration'
  | 'startBoost';

export interface PlayerProgress {
  bestHeight: number;
  coins: number;
  upgrades: Record<UpgradeId, number>;
  unlockedSkins: SkinId[];
  activeSkin: SkinId;
  muted: boolean;
  totalRuns: number;
  totalStomps: number;
}

export type PlatformType = 'static' | 'spring' | 'crumbly' | 'moving' | 'ghost' | 'portal';

export type EnemyType = 'spiky' | 'blob';

export type PowerUpType = 'jetpack' | 'magnet' | 'shield' | 'coin';

export interface HudSnapshot {
  height: number;
  bestHeight: number;
  runCoins: number;
  combo: number;
  dashCharge: number; // 0 to 1
  activeShield: boolean;
  jetpackRatio: number; // 0 to 1
  magnetRatio: number; // 0 to 1
  biomeName: string;
  isDarkBiome: boolean;
  cosmicWind: number; // -1 to 1
  lowGravityActive: boolean;
}

export interface RunResult {
  height: number;
  isNewRecord: boolean;
  runCoins: number;
  stomps: number;
  maxCombo: number;
  biomeName: string;
  rankTitle: string;
  rankComment: string;
}

export type FaceMood = 'happy' | 'focused' | 'panic' | 'cool' | 'dizzy' | 'excited';
