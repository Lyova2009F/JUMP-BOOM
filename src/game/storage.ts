import { getTranslations, LanguageCode } from './i18n';
import { PlayerProgress, SkinId, UpgradeId } from './types';

const STORAGE_KEY = 'pryg_bum_progress_v1';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  effectLabel: (level: number) => string;
}

export interface SkinDef {
  id: SkinId;
  name: string;
  tagline: string;
  cost: number;
  fill: string;
  accent: string;
  trail: string;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    id: 'jumpPower',
    name: 'Пружинные пятки',
    description: 'Увеличивает силу каждого отскока вверх.',
    maxLevel: 5,
    baseCost: 100,
    costMultiplier: 1.75,
    effectLabel: (lvl) => `+${lvl * 6}% к высоте`,
  },
  {
    id: 'dashCooldown',
    name: 'Турбо-рывок',
    description: 'Ускоряет перезарядку воздушного рывка (Пробел).',
    maxLevel: 5,
    baseCost: 120,
    costMultiplier: 1.75,
    effectLabel: (lvl) => `${(9.6 - lvl * 1.05).toFixed(1)} сек откат`,
  },
  {
    id: 'magnetDuration',
    name: 'Магнитное поле',
    description: 'Продлевает действие магнита монет и увеличивает радиус.',
    maxLevel: 5,
    baseCost: 80,
    costMultiplier: 1.7,
    effectLabel: (lvl) => `${5 + lvl * 2} сек работы`,
  },
  {
    id: 'jetpackDuration',
    name: 'Ракетное топливо',
    description: 'Реактивный ранец несёт вверх заметно дольше.',
    maxLevel: 5,
    baseCost: 140,
    costMultiplier: 1.8,
    effectLabel: (lvl) => `${(2.4 + lvl * 0.45).toFixed(1)} сек полёта`,
  },
  {
    id: 'startBoost',
    name: 'Мощный старт',
    description: 'Запускает героя в супер-прыжке в начале каждого забега.',
    maxLevel: 4,
    baseCost: 200,
    costMultiplier: 1.9,
    effectLabel: (lvl) => (lvl === 0 ? 'Обычный старт' : `+${lvl * 90} м с ходу`),
  },
];

export const SKIN_DEFS: SkinDef[] = [
  {
    id: 'cube',
    name: 'Кубик Боинг',
    tagline: 'Классический оптимист с квадратной харизмой',
    cost: 0,
    fill: '#FACC15',
    accent: '#F59E0B',
    trail: '#FDE047',
  },
  {
    id: 'cat',
    name: 'Кот-Квадрат',
    tagline: 'Ушки на макушке, усы наготове — прыгает за вкусняшкой',
    cost: 320,
    fill: '#FB923C',
    accent: '#EA580C',
    trail: '#FDBA74',
  },
  {
    id: 'triangle',
    name: 'Пик-Ниндзя',
    tagline: 'В боевой повязке: режет воздух и не боится шипов',
    cost: 480,
    fill: '#FB7185',
    accent: '#E11D48',
    trail: '#FDA4AF',
  },
  {
    id: 'alien',
    name: 'Желе-Трёхглазик',
    tagline: 'Прилетел с орбиты, моргает тремя глазами и ловит сигнал антенной',
    cost: 720,
    fill: '#A3E635',
    accent: '#65A30D',
    trail: '#D9F99D',
  },
  {
    id: 'circle',
    name: 'Джентль-Круг',
    tagline: 'В цилиндре и монокле — покоряет стратосферу с манерами',
    cost: 960,
    fill: '#34D399',
    accent: '#059669',
    trail: '#6EE7B7',
  },
  {
    id: 'star',
    name: 'Рок-Звезда',
    tagline: 'Пятиконечный хулиган со звёздным шлейфом',
    cost: 1280,
    fill: '#FBBF24',
    accent: '#D97706',
    trail: '#FEF08A',
  },
  {
    id: 'crown',
    name: 'Король-Ромб',
    tagline: 'Венценосный властелин всех многоугольников и комбо',
    cost: 1800,
    fill: '#A78BFA',
    accent: '#7C3AED',
    trail: '#DDD6FE',
  },
];

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  if (currentLevel >= def.maxLevel) return Infinity;
  return Math.round((def.baseCost * Math.pow(def.costMultiplier, currentLevel)) / 5) * 5;
}

export function getDefaultProgress(): PlayerProgress {
  return {
    bestHeight: 0,
    coins: 0,
    upgrades: {
      jumpPower: 0,
      dashCooldown: 0,
      magnetDuration: 0,
      jetpackDuration: 0,
      startBoost: 0,
    },
    unlockedSkins: ['cube'],
    activeSkin: 'cube',
    muted: false,
    totalRuns: 0,
    totalStomps: 0,
  };
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const defaults = getDefaultProgress();
    const validSkinIds = new Set(SKIN_DEFS.map((s) => s.id));
    const mapSkin = (id: string): SkinId => (id === 'diamond' ? 'crown' : (validSkinIds.has(id as SkinId) ? (id as SkinId) : 'cube'));
    const unlockedSkins =
      Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0
        ? Array.from(new Set(parsed.unlockedSkins.map((s) => mapSkin(String(s)))))
        : defaults.unlockedSkins;
    const activeSkin = parsed.activeSkin ? mapSkin(String(parsed.activeSkin)) : defaults.activeSkin;

    return {
      bestHeight: typeof parsed.bestHeight === 'number' ? Math.max(0, parsed.bestHeight) : defaults.bestHeight,
      coins: typeof parsed.coins === 'number' ? Math.max(0, parsed.coins) : defaults.coins,
      upgrades: {
        ...defaults.upgrades,
        ...(parsed.upgrades || {}),
      },
      unlockedSkins,
      activeSkin,
      muted: Boolean(parsed.muted),
      totalRuns: typeof parsed.totalRuns === 'number' ? parsed.totalRuns : 0,
      totalStomps: typeof parsed.totalStomps === 'number' ? parsed.totalStomps : 0,
    };
  } catch {
    return getDefaultProgress();
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function getRankForHeight(
  height: number,
  lang: LanguageCode = 'en'
): { title: string; comment: string } {
  const ranks = getTranslations(lang).ranks;
  if (height < 120) return ranks[0];
  if (height < 350) return ranks[1];
  if (height < 700) return ranks[2];
  if (height < 1200) return ranks[3];
  if (height < 2000) return ranks[4];
  if (height < 3200) return ranks[5];
  return ranks[6];
}
