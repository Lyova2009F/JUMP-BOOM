import { getTranslations, LanguageCode } from './i18n';

export interface BiomeTheme {
  minHeight: number;
  name: string;
  bgTop: string;
  bgBottom: string;
  gridColor: string;
  shapeColor: string;
  isDark: boolean;
}

export const BIOMES: BiomeTheme[] = [
  {
    minHeight: 0,
    name: 'Paper Morning',
    bgTop: '#F7F6F2',
    bgBottom: '#ECE9DF',
    gridColor: 'rgba(24, 24, 27, 0.05)',
    shapeColor: 'rgba(24, 24, 27, 0.06)',
    isDark: false,
  },
  {
    minHeight: 500,
    name: 'Mint Breeze',
    bgTop: '#ECFDF5',
    bgBottom: '#D1FAE5',
    gridColor: 'rgba(6, 78, 59, 0.06)',
    shapeColor: 'rgba(16, 185, 129, 0.12)',
    isDark: false,
  },
  {
    minHeight: 1000,
    name: 'Sunset Peach',
    bgTop: '#FFF1F2',
    bgBottom: '#FFE4E6',
    gridColor: 'rgba(136, 19, 55, 0.06)',
    shapeColor: 'rgba(244, 63, 94, 0.11)',
    isDark: false,
  },
  {
    minHeight: 1600,
    name: 'Twilight Neon',
    bgTop: '#1E1B4B',
    bgBottom: '#312E81',
    gridColor: 'rgba(255, 255, 255, 0.06)',
    shapeColor: 'rgba(165, 180, 252, 0.12)',
    isDark: true,
  },
  {
    minHeight: 2400,
    name: 'Deep Space',
    bgTop: '#090D16',
    bgBottom: '#131B2E',
    gridColor: 'rgba(255, 255, 255, 0.05)',
    shapeColor: 'rgba(148, 163, 184, 0.14)',
    isDark: true,
  },
  {
    minHeight: 3400,
    name: 'Singularity',
    bgTop: '#1A0B2E',
    bgBottom: '#2E1065',
    gridColor: 'rgba(233, 213, 255, 0.07)',
    shapeColor: 'rgba(192, 132, 252, 0.14)',
    isDark: true,
  },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function lerpRgb(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

export function getBiomeVisuals(
  height: number,
  lang: LanguageCode = 'en'
): {
  name: string;
  bgTop: string;
  bgBottom: string;
  gridColor: string;
  shapeColor: string;
  isDark: boolean;
} {
  const biomeNames = getTranslations(lang).biomes;
  let idx = 0;
  for (let i = 0; i < BIOMES.length; i++) {
    if (height >= BIOMES[i].minHeight) idx = i;
  }
  const current = BIOMES[idx];
  const next = BIOMES[idx + 1];
  if (!next) {
    return {
      ...current,
      name: biomeNames[idx] || current.name,
    };
  }

  const transitionBand = 140;
  const distToNext = next.minHeight - height;
  if (distToNext < transitionBand) {
    const t = Math.max(0, Math.min(1, 1 - distToNext / transitionBand));
    const activeIdx = t > 0.5 ? idx + 1 : idx;
    return {
      name: biomeNames[activeIdx] || (t > 0.5 ? next.name : current.name),
      bgTop: lerpRgb(current.bgTop, next.bgTop, t),
      bgBottom: lerpRgb(current.bgBottom, next.bgBottom, t),
      gridColor: t > 0.5 ? next.gridColor : current.gridColor,
      shapeColor: t > 0.5 ? next.shapeColor : current.shapeColor,
      isDark: t > 0.5 ? next.isDark : current.isDark,
    };
  }
  return {
    ...current,
    name: biomeNames[idx] || current.name,
  };
}
