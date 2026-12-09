import { getBiomeVisuals } from './biomes';
import { getTranslations, LanguageCode } from './i18n';
import { drawHeroShape, drawRoundedRectPath } from './renderer';
import { SKIN_DEFS } from './storage';
import { RunResult, SkinId } from './types';

export function generateShareCardBlob(
  result: RunResult,
  skin: SkinId,
  lang: LanguageCode = 'en'
): Promise<Blob | null> {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 420;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(null);
      return;
    }

    const t = getTranslations(lang);
    const biome = getBiomeVisuals(result.height, lang);
    const skinDef = SKIN_DEFS.find((s) => s.id === skin) || SKIN_DEFS[0];

    // Background
    const grad = ctx.createLinearGradient(0, 0, 720, 420);
    grad.addColorStop(0, biome.bgTop);
    grad.addColorStop(1, biome.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 720, 420);

    // Subtle geometric grid
    ctx.strokeStyle = biome.gridColor;
    ctx.lineWidth = 1;
    for (let x = 0; x < 720; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 420);
      ctx.stroke();
    }
    for (let y = 0; y < 420; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(720, y);
      ctx.stroke();
    }

    // Main card surface
    ctx.fillStyle = biome.isDark ? 'rgba(24, 24, 27, 0.88)' : 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = biome.isDark ? 'rgba(255, 255, 255, 0.16)' : '#18181B';
    ctx.lineWidth = 3;
    drawRoundedRectPath(ctx, 32, 32, 656, 356, 20);
    ctx.fill();
    ctx.stroke();

    const textPrimary = biome.isDark ? '#F8FAFC' : '#18181B';
    const textMuted = biome.isDark ? '#94A3B8' : '#52525B';

    // Brand header
    ctx.fillStyle = textPrimary;
    ctx.font = '800 22px "Unbounded", system-ui, sans-serif';
    ctx.fillText(t.gameTitle, 64, 82);

    if (result.isNewRecord) {
      ctx.fillStyle = '#F59E0B';
      ctx.font = '700 15px "Manrope", system-ui, sans-serif';
      ctx.fillText(t.newRecord, 64, 110);
    } else {
      ctx.fillStyle = textMuted;
      ctx.font = '600 15px "Manrope", system-ui, sans-serif';
      ctx.fillText(`${t.cardLocation}: ${result.biomeName}`, 64, 110);
    }

    // Giant height score
    ctx.fillStyle = skinDef.accent;
    ctx.font = '900 68px "JetBrains Mono", monospace';
    ctx.fillText(`${result.height} ${t.unitMeter}`, 64, 198);

    // Rank title & stats
    ctx.fillStyle = textPrimary;
    ctx.font = '800 24px "Unbounded", system-ui, sans-serif';
    ctx.fillText(result.rankTitle, 64, 250);

    ctx.fillStyle = textMuted;
    ctx.font = '600 16px "Manrope", system-ui, sans-serif';
    ctx.fillText(t.cardStats(result.stomps, result.maxCombo), 64, 294);

    // Call to action footer
    ctx.fillStyle = textPrimary;
    ctx.font = '700 16px "Manrope", system-ui, sans-serif';
    ctx.fillText(t.cardChallenge, 64, 348);

    // Draw expressive hero on right side
    drawHeroShape(ctx, {
      x: 575,
      y: 205,
      size: 112,
      skin,
      scaleX: 1,
      scaleY: 1,
      rotation: -0.08,
      mood: result.isNewRecord ? 'cool' : 'excited',
      lookX: -0.25,
      lookY: -0.1,
      blink: false,
      hasShield: false,
      hasJetpack: result.height >= 1000,
      hitFlash: 0,
      time: 1.2,
    });

    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function shareGameResult(
  result: RunResult,
  skin: SkinId,
  lang: LanguageCode = 'en'
): Promise<'shared' | 'copied' | 'downloaded'> {
  const t = getTranslations(lang);
  const url = window.location.href;
  const text = t.shareText(result.height, result.rankTitle, url);

  try {
    const blob = await generateShareCardBlob(result, skin, lang);
    if (navigator.share) {
      if (blob) {
        const file = new File([blob], `boing-boom-${result.height}m.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: t.shareTitle,
            text,
            files: [file],
          });
          return 'shared';
        }
      }
      await navigator.share({
        title: t.shareTitle,
        text,
        url,
      });
      return 'shared';
    }
  } catch {
    // Fall back to clipboard if user cancels native share or it fails
  }

  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    const blob = await generateShareCardBlob(result, skin, lang);
    if (blob) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `boing-boom-${result.height}m.png`;
      link.click();
      URL.revokeObjectURL(link.href);
    }
    return 'downloaded';
  }
}
