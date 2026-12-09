import { SKIN_DEFS } from './storage';
import { EnemyType, FaceMood, PlatformType, PowerUpType, SkinId } from './types';

export interface RenderPlatform {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  type: PlatformType;
  vx: number;
  broken: boolean;
  breakTimer: number;
  springCompression: number;
  ghostPhase: number;
  ghostVisible: boolean;
  bounceFlash: number;
}

export interface RenderEnemy {
  id: number;
  x: number;
  y: number;
  r: number;
  type: EnemyType;
  vx: number;
  baseY: number;
  phase: number;
  squished: boolean;
  squishTimer: number;
}

export interface RenderItem {
  id: number;
  x: number;
  y: number;
  type: PowerUpType;
  collected: boolean;
  bobPhase: number;
}

export interface RenderParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'square' | 'star';
  rotation: number;
  vRot: number;
}

export function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function drawHeroShape(
  ctx: CanvasRenderingContext2D,
  options: {
    x: number;
    y: number;
    size: number;
    skin: SkinId;
    scaleX: number;
    scaleY: number;
    rotation: number;
    mood: FaceMood;
    lookX: number; // -1 to 1
    lookY: number; // -1 to 1
    blink: boolean;
    hasShield: boolean;
    hasJetpack: boolean;
    hitFlash: number;
    time: number;
  }
): void {
  const skinDef = SKIN_DEFS.find((s) => s.id === options.skin) || SKIN_DEFS[0];
  const r = options.size / 2;

  ctx.save();
  ctx.translate(options.x, options.y);

  // Jetpack on back
  if (options.hasJetpack) {
    ctx.save();
    ctx.rotate(options.rotation * 0.5);
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 2.5;
    drawRoundedRectPath(ctx, -r - 8, -r * 0.45, 11, r * 1.1, 4);
    ctx.fill();
    ctx.stroke();
    drawRoundedRectPath(ctx, r - 3, -r * 0.45, 11, r * 1.1, 4);
    ctx.fill();
    ctx.stroke();

    // Flame
    const flicker = 0.8 + Math.sin(options.time * 45) * 0.25;
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.moveTo(-r - 6, r * 0.65);
    ctx.lineTo(-r - 2.5, r * 0.65 + 18 * flicker);
    ctx.lineTo(-r + 1, r * 0.65);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(r - 1, r * 0.65);
    ctx.lineTo(r + 2.5, r * 0.65 + 18 * flicker);
    ctx.lineTo(r + 6, r * 0.65);
    ctx.fill();
    ctx.restore();
  }

  ctx.rotate(options.rotation);
  ctx.scale(options.scaleX, options.scaleY);

  // Character-specific back/top accessories before main body
  if (options.skin === 'cat') {
    // Pointy cat ears
    for (const side of [-1, 1]) {
      ctx.fillStyle = options.hitFlash > 0 ? '#FFFFFF' : skinDef.fill;
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(side * (r * 0.85), -r * 0.45);
      ctx.lineTo(side * (r * 0.95), -r * 1.42);
      ctx.lineTo(side * (r * 0.18), -r * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FDA4AF';
      ctx.beginPath();
      ctx.moveTo(side * (r * 0.74), -r * 0.7);
      ctx.lineTo(side * (r * 0.82), -r * 1.2);
      ctx.lineTo(side * (r * 0.34), -r * 0.9);
      ctx.closePath();
      ctx.fill();
    }
  } else if (options.skin === 'alien') {
    // Bouncy alien antenna
    const sway = Math.sin(options.time * 7) * 4;
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.9);
    ctx.quadraticCurveTo(sway * 0.6, -r * 1.35, sway, -r * 1.55);
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(sway, -r * 1.62, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (options.skin === 'triangle') {
    // Fluttering ninja headband tails
    const wave = Math.sin(options.time * 12) * 4;
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, -r * 0.25);
    ctx.lineTo(-r * 1.45, -r * 0.48 + wave);
    ctx.lineTo(-r * 1.25, -r * 0.1 + wave * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Body geometry
  ctx.fillStyle = options.hitFlash > 0 ? '#FFFFFF' : skinDef.fill;
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  if (options.skin === 'cube' || options.skin === 'cat') {
    drawRoundedRectPath(ctx, -r, -r, options.size, options.size, options.skin === 'cat' ? 13 : 10);
    ctx.fill();
    ctx.stroke();
  } else if (options.skin === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (options.skin === 'alien') {
    // Squishy rounded octagon/jelly blob
    ctx.beginPath();
    const lobes = 8;
    for (let i = 0; i <= lobes * 6; i++) {
      const ang = (i / (lobes * 6)) * Math.PI * 2;
      const rad = r * (0.98 + Math.sin(ang * 4 + options.time * 4) * 0.05);
      const ax = Math.cos(ang) * rad;
      const ay = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(ax, ay);
      else ctx.lineTo(ax, ay);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (options.skin === 'star') {
    // 5-pointed star body
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 1.32 : r * 0.68;
      const sx = Math.cos(ang) * rad;
      const sy = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (options.skin === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.quadraticCurveTo(r * 0.2, -r * 1.15, r * 1.12, r * 0.85);
    ctx.quadraticCurveTo(r * 1.18, r, r * 0.9, r);
    ctx.lineTo(-r * 0.9, r);
    ctx.quadraticCurveTo(-r * 1.18, r, -r * 1.12, r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ninja headband strap across forehead
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(-r * 0.56, -r * 0.25);
    ctx.lineTo(r * 0.56, -r * 0.25);
    ctx.lineTo(r * 0.72, 0.5);
    ctx.lineTo(-r * 0.72, 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Crown Diamond
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(r * 1.1, 0);
    ctx.lineTo(0, r * 1.15);
    ctx.lineTo(-r * 1.1, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Top hat for Джентль-Круг, Golden Crown for Король-Ромб
  if (options.skin === 'circle') {
    ctx.save();
    ctx.translate(r * 0.12, -r * 0.92);
    ctx.rotate(0.14);
    ctx.fillStyle = '#18181B';
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, -r * 0.72, -3, r * 1.44, 6, 3);
    ctx.fill();
    drawRoundedRectPath(ctx, -r * 0.45, -r * 0.78, r * 0.9, r * 0.78, 3);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-r * 0.45, -7, r * 0.9, 3.5);
    ctx.restore();
  } else if (options.skin === 'crown') {
    const floatY = Math.sin(options.time * 5) * 2;
    ctx.save();
    ctx.translate(0, -r * 1.24 + floatY);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, 4);
    ctx.lineTo(-r * 0.62, -11);
    ctx.lineTo(-r * 0.22, -3);
    ctx.lineTo(0, -15);
    ctx.lineTo(r * 0.22, -3);
    ctx.lineTo(r * 0.62, -11);
    ctx.lineTo(r * 0.55, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Subtle top highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  if (options.skin === 'circle') {
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, -r * 0.42, r * 0.32, r * 0.16, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (options.skin === 'cube' || options.skin === 'cat') {
    drawRoundedRectPath(ctx, -r + 5, -r + 5, options.size - 10, 6, 3);
    ctx.fill();
  }

  // Face offset follows look direction
  const fx = options.lookX * 3.5;
  const fy = (options.skin === 'triangle' ? 6 : options.skin === 'star' ? 1 : -1) + options.lookY * 2.5;
  const eyeSpread = options.skin === 'triangle' ? 7.5 : options.skin === 'star' ? 7 : 9;

  ctx.save();
  ctx.translate(fx, fy);

  // Cheeks (or cat whiskers)
  if (options.skin === 'cat') {
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 1.8;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * (eyeSpread + 2), 3);
      ctx.lineTo(side * (eyeSpread + 10), 1.5);
      ctx.moveTo(side * (eyeSpread + 2), 6);
      ctx.lineTo(side * (eyeSpread + 10), 7);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.beginPath();
    ctx.arc(-eyeSpread - 3, 4.5, 3.2, 0, Math.PI * 2);
    ctx.arc(eyeSpread + 3, 4.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes & Brows based on mood
  ctx.strokeStyle = '#18181B';
  ctx.fillStyle = '#18181B';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.4;

  // Alien 3rd eye above center
  if (options.skin === 'alien' && options.mood !== 'cool') {
    if (options.blink) {
      ctx.beginPath();
      ctx.moveTo(-3, -10);
      ctx.lineTo(3, -10);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -10, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(options.lookX * 1.2, -10 + options.lookY, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Effective mood: Rock-Star wears shades during high mood or normal cool flair!
  const effectiveMood = options.skin === 'star' && options.mood === 'happy' ? 'cool' : options.mood;

  if (effectiveMood === 'cool') {
    // Cool shades
    ctx.fillStyle = '#18181B';
    drawRoundedRectPath(ctx, -eyeSpread - 5, -5, 11, 7, 2);
    ctx.fill();
    drawRoundedRectPath(ctx, eyeSpread - 6, -5, 11, 7, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-eyeSpread + 5, -2.5);
    ctx.lineTo(eyeSpread - 5, -2.5);
    ctx.stroke();
    // Smirk
    ctx.beginPath();
    ctx.arc(1, 5, 5.5, 0.1, Math.PI * 0.85);
    ctx.stroke();
  } else if (effectiveMood === 'dizzy') {
    // X_X eyes
    for (const side of [-1, 1]) {
      const ex = side * eyeSpread;
      ctx.beginPath();
      ctx.moveTo(ex - 3, -4);
      ctx.lineTo(ex + 3, 2);
      ctx.moveTo(ex + 3, -4);
      ctx.lineTo(ex - 3, 2);
      ctx.stroke();
    }
    // Wavy mouth
    ctx.beginPath();
    ctx.arc(0, 8, 3.5, 0, Math.PI * 2);
    ctx.stroke();
  } else if (effectiveMood === 'excited') {
    // ^ ^ happy eyes
    for (const side of [-1, 1]) {
      const ex = side * eyeSpread;
      ctx.beginPath();
      ctx.arc(ex, 0, 4, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    // Open D mouth
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.arc(0, 4, 6, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(0, 8.2, 3, Math.PI, Math.PI * 2);
    ctx.fill();
  } else if (effectiveMood === 'panic') {
    // Big O_O eyes
    for (const side of [-1, 1]) {
      const ex = side * eyeSpread;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex, -2, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(ex + options.lookX * 1.2, -1.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Screaming O mouth
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.ellipse(0, 7, 4.2, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Happy or Focused
    if (options.blink) {
      for (const side of [-1, 1]) {
        const ex = side * eyeSpread;
        ctx.beginPath();
        ctx.moveTo(ex - 3.5, -1);
        ctx.lineTo(ex + 3.5, -1);
        ctx.stroke();
      }
    } else {
      for (const side of [-1, 1]) {
        const ex = side * eyeSpread;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex, -2, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        ctx.arc(ex + options.lookX * 1.5, -2 + options.lookY * 1.2, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      if (effectiveMood === 'focused') {
        ctx.beginPath();
        ctx.moveTo(-eyeSpread - 4, -8);
        ctx.lineTo(-eyeSpread + 3, -6);
        ctx.moveTo(eyeSpread + 4, -8);
        ctx.lineTo(eyeSpread - 3, -6);
        ctx.stroke();
      }
    }
    // Mouth
    ctx.beginPath();
    if (effectiveMood === 'focused') {
      ctx.moveTo(-4, 6);
      ctx.quadraticCurveTo(0, 4.5, 4, 6);
    } else if (options.skin === 'cat') {
      // Cute :3 cat mouth
      ctx.arc(-2.5, 4.5, 2.5, 0.1, Math.PI - 0.1);
      ctx.moveTo(0, 4.5);
      ctx.arc(2.5, 4.5, 2.5, 0.1, Math.PI - 0.1);
    } else {
      ctx.arc(0, 4, 5, 0.15, Math.PI - 0.15);
    }
    ctx.stroke();
  }

  // Gentleman monocle on right eye
  if (options.skin === 'circle' && effectiveMood !== 'cool') {
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(eyeSpread, -2, 6.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(eyeSpread + 6, 0);
    ctx.quadraticCurveTo(eyeSpread + 8, 7, eyeSpread + 4, 12);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();

  // Bubble shield overlay
  if (options.hasShield) {
    ctx.save();
    ctx.translate(options.x, options.y);
    const pulse = 1 + Math.sin(options.time * 7) * 0.04;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 7, -Math.PI * 0.78, -Math.PI * 0.45);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawPlatform(
  ctx: CanvasRenderingContext2D,
  p: RenderPlatform,
  time: number
): void {
  if (p.type === 'ghost' && !p.ghostVisible) {
    // Draw faint dashed ghost outline so player can read timing
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    drawRoundedRectPath(ctx, p.x, p.y, p.w, p.h, 8);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();
  let alpha = 1;
  if (p.broken) {
    alpha = Math.max(0, 1 - p.breakTimer * 2.4);
  } else if (p.type === 'ghost') {
    const cycle = p.ghostPhase % 3.2;
    if (cycle > 1.7) {
      alpha = 0.4 + Math.sin(time * 28) * 0.3;
    }
  }
  ctx.globalAlpha = alpha;

  const yOffset = p.bounceFlash > 0 ? Math.sin(p.bounceFlash * Math.PI) * 5 : 0;
  const px = p.x;
  const py = p.y + yOffset;

  let fill = '#34D399';
  let bottomShade = '#059669';
  if (p.type === 'moving') {
    fill = '#38BDF8';
    bottomShade = '#0284C7';
  } else if (p.type === 'crumbly') {
    fill = '#FDBA74';
    bottomShade = '#EA580C';
  } else if (p.type === 'ghost') {
    fill = '#C4B5FD';
    bottomShade = '#7C3AED';
  } else if (p.type === 'spring') {
    fill = '#34D399';
    bottomShade = '#059669';
  } else if (p.type === 'portal') {
    fill = '#22D3EE';
    bottomShade = '#A855F7';
  }

  // Spring coil on top
  if (p.type === 'spring') {
    const springH = 12 * (1 - p.springCompression * 0.55);
    const sx = px + p.w / 2 - 14;
    const sy = py - springH;
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 2.5;
    drawRoundedRectPath(ctx, sx, sy, 28, springH + 2, 4);
    ctx.fill();
    ctx.stroke();
    // Pad on spring
    ctx.fillStyle = '#EF4444';
    drawRoundedRectPath(ctx, sx - 3, sy - 4, 34, 7, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Main platform body
  ctx.fillStyle = bottomShade;
  drawRoundedRectPath(ctx, px, py + 3, p.w, p.h, 8);
  ctx.fill();

  ctx.fillStyle = fill;
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 2.5;
  drawRoundedRectPath(ctx, px, py, p.w, p.h, 8);
  ctx.fill();
  ctx.stroke();

  // Character details on platforms
  const cx = px + p.w / 2;
  const cy = py + p.h / 2;
  ctx.fillStyle = '#18181B';
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';

  if (p.type === 'crumbly') {
    // Crack line + worried face
    ctx.beginPath();
    ctx.moveTo(cx - 4, py + 1);
    ctx.lineTo(cx + 2, cy);
    ctx.lineTo(cx - 3, py + p.h - 1);
    ctx.stroke();
    // Little nervous eyes
    ctx.beginPath();
    ctx.arc(cx - 12, cy - 1, 1.8, 0, Math.PI * 2);
    ctx.arc(cx + 12, cy - 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.type === 'moving') {
    const dir = p.vx >= 0 ? 1 : -1;
    // Determined eyes looking in direction of motion
    ctx.beginPath();
    ctx.arc(cx - 6 + dir * 2, cy, 2, 0, Math.PI * 2);
    ctx.arc(cx + 6 + dir * 2, cy, 2, 0, Math.PI * 2);
    ctx.fill();
    // Side chevrons
    ctx.beginPath();
    ctx.moveTo(px + 10, cy - 3);
    ctx.lineTo(px + 6, cy);
    ctx.lineTo(px + 10, cy + 3);
    ctx.moveTo(px + p.w - 10, cy - 3);
    ctx.lineTo(px + p.w - 6, cy);
    ctx.lineTo(px + p.w - 10, cy + 3);
    ctx.stroke();
  } else if (p.type === 'portal') {
    // Glowing upward warp chevrons & orbiting neon ring
    const pulse = 0.7 + Math.sin(time * 9 + p.id) * 0.3;
    ctx.strokeStyle = `rgba(34, 211, 238, ${0.45 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, py - 4, p.w * 0.44, 7, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 2;
    for (const dx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx - 4, cy + 2);
      ctx.lineTo(cx + dx, cy - 3);
      ctx.lineTo(cx + dx + 4, cy + 2);
      ctx.stroke();
    }
  } else {
    // Cute calm eyes
    ctx.beginPath();
    ctx.arc(cx - 7, cy, 1.8, 0, Math.PI * 2);
    ctx.arc(cx + 7, cy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  e: RenderEnemy,
  time: number
): void {
  ctx.save();
  ctx.translate(e.x, e.y);

  if (e.squished) {
    const alpha = Math.max(0, 1 - e.squishTimer * 3);
    ctx.globalAlpha = alpha;
    ctx.scale(1.4, 0.35);
  } else {
    const wobble = Math.sin(time * 8 + e.phase) * 0.06;
    ctx.scale(1 + wobble, 1 - wobble);
  }

  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';

  if (e.type === 'spiky') {
    // Spiky grumpy hexagon
    ctx.fillStyle = '#EF4444';
    const spikes = 10;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i * Math.PI) / spikes + time * 1.4;
      const rad = i % 2 === 0 ? e.r + 5 : e.r - 3;
      const sx = Math.cos(ang) * rad;
      const sy = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Sleepy wobbly purple blob
    ctx.fillStyle = '#8B5CF6';
    ctx.beginPath();
    ctx.ellipse(0, 2, e.r + 2, e.r - 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Stompable crown hint arrow on top so player knows jumping ON top is good!
  if (!e.squished) {
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, -e.r - 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grumpy face
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-7, -2, 4.5, 0, Math.PI * 2);
  ctx.arc(7, -2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.arc(-6.5, -1.5, 2, 0, Math.PI * 2);
  ctx.arc(6.5, -1.5, 2, 0, Math.PI * 2);
  ctx.fill();

  // Angry eyebrows
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-12, -8);
  ctx.lineTo(-3, -5);
  ctx.moveTo(12, -8);
  ctx.lineTo(3, -5);
  // Grumpy mouth
  ctx.moveTo(-6, 7);
  ctx.quadraticCurveTo(0, 3, 6, 7);
  ctx.stroke();

  ctx.restore();
}

export function drawItem(
  ctx: CanvasRenderingContext2D,
  item: RenderItem,
  time: number
): void {
  if (item.collected) return;
  const bob = Math.sin(time * 5 + item.bobPhase) * 4;
  ctx.save();
  ctx.translate(item.x, item.y + bob);
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 2.4;

  if (item.type === 'coin') {
    const spin = Math.max(0.35, Math.abs(Math.cos(time * 4 + item.bobPhase)));
    ctx.scale(spin, 1);
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(0, 4.5);
    ctx.stroke();
  } else if (item.type === 'jetpack') {
    ctx.fillStyle = '#EF4444';
    drawRoundedRectPath(ctx, -11, -13, 22, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    drawRoundedRectPath(ctx, -6, -7, 12, 10, 3);
    ctx.fill();
  } else if (item.type === 'shield') {
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-4, -4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.type === 'magnet') {
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 1, 6, Math.PI, 0);
    ctx.stroke();
  }

  ctx.restore();
}
