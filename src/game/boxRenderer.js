import { getMochiConfig, getMochiHalfExtents } from './mochiConfig.js';
import { drawMochiAt } from './mochiRenderer.js';

export const FIELD_WIDTH = 420;
export const FIELD_HEIGHT = 620;
export const BOX_LEFT = 26;
export const BOX_RIGHT = 394;
export const BOX_TOP = 92;
export const BOX_BOTTOM = 594;
export const DANGER_LINE_Y = 122;
export const DROP_ORIGIN_Y = 50;
export const OVERFLOW_LIMIT_SEC = 2.6;

let lightWoodPattern = null;
let darkWoodPattern = null;

function drawRoundedRectPath(ctx, x, y, w, h, radii) {
  let tl;
  let tr;
  let br;
  let bl;
  if (Array.isArray(radii)) {
    [tl = 0, tr = 0, br = 0, bl = 0] = radii;
  } else {
    tl = tr = br = bl = radii || 0;
  }
  const maxR = Math.min(w / 2, h / 2);
  tl = Math.min(tl, maxR);
  tr = Math.min(tr, maxR);
  br = Math.min(br, maxR);
  bl = Math.min(bl, maxR);

  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

function createWoodGrainPattern(isDark) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const g = c.getContext('2d');

  g.fillStyle = isDark ? '#27201C' : '#E7C99E';
  g.fillRect(0, 0, 160, 160);

  for (let i = 0; i < 38; i++) {
    const y = (i / 38) * 160;
    g.strokeStyle = isDark
      ? i % 3 === 0
        ? 'rgba(255, 214, 145, 0.045)'
        : 'rgba(10, 7, 5, 0.25)'
      : i % 3 === 0
        ? 'rgba(255, 248, 232, 0.35)'
        : 'rgba(175, 132, 76, 0.14)';
    g.lineWidth = 1 + (i % 2) * 0.6;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(50, y + Math.sin(i) * 3, 110, y - Math.cos(i) * 3, 160, y);
    g.stroke();
  }
  return c;
}

function getWoodPattern(ctx, isDark) {
  if (isDark) {
    if (!darkWoodPattern) darkWoodPattern = createWoodGrainPattern(true);
    return ctx.createPattern(darkWoodPattern, 'repeat');
  }
  if (!lightWoodPattern) lightWoodPattern = createWoodGrainPattern(false);
  return ctx.createPattern(lightWoodPattern, 'repeat');
}

/**
 * 現在の落下予定Xから真下に落とした場合の着地予測Yを算出
 */
export function predictLandingY(aimX, tier, bodies) {
  const { halfW, halfH } = getMochiHalfExtents(tier);
  let bestY = BOX_BOTTOM - halfH;

  for (const b of bodies) {
    const bCfg = getMochiConfig(b.mochiData.tier);
    const bExt = getMochiHalfExtents(b.mochiData.tier);

    if (bCfg.shape === 'circle' && getMochiConfig(tier).shape === 'circle') {
      const dx = Math.abs(aimX - b.position.x);
      const sumR = halfW + bExt.halfW;
      if (dx < sumR) {
        const dy = Math.sqrt(Math.max(0, sumR * sumR - dx * dx));
        const candY = b.position.y - dy;
        if (candY < bestY) bestY = candY;
      }
    } else {
      // 角丸餅や楕円餅との近似判定（水平重複範囲を見て安全に着地予測）
      const dx = Math.abs(aimX - b.position.x);
      const combinedW = halfW + bExt.halfW * 0.92;
      if (dx < combinedW) {
        const ratio = dx / combinedW;
        const factor = Math.sqrt(Math.max(0.15, 1 - ratio * ratio * 0.72));
        const candY = b.position.y - (halfH + bExt.halfH) * factor;
        if (candY < bestY) bestY = candY;
      }
    }
  }

  return Math.max(DROP_ORIGIN_Y + halfH + 8, bestY);
}

/**
 * 檜の枡（ダークモード時は黒漆の重箱）の背景・内部を描画
 */
export function drawBoxBackdrop(
  ctx,
  isDark,
  timeSec,
  dangerRatio,
  nudgeOffsetY = 0,
  overflowLimitSec = OVERFLOW_LIMIT_SEC
) {
  ctx.save();
  ctx.translate(0, nudgeOffsetY);

  const innerW = BOX_RIGHT - BOX_LEFT;
  const innerH = BOX_BOTTOM - BOX_TOP;

  // 外枠の柔らかい影
  ctx.save();
  ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.55)' : 'rgba(92, 62, 31, 0.22)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = isDark ? '#1A1412' : '#D5AF7A';
  drawRoundedRectPath(ctx, BOX_LEFT - 14, BOX_TOP - 4, innerW + 28, innerH + 22, 16);
  ctx.fill();
  ctx.restore();

  // 器の背面和紙・漆ボード
  const backGrad = ctx.createLinearGradient(0, BOX_TOP, 0, BOX_BOTTOM);
  if (isDark) {
    backGrad.addColorStop(0, '#221B18');
    backGrad.addColorStop(0.6, '#1B1513');
    backGrad.addColorStop(1, '#140F0E');
  } else {
    backGrad.addColorStop(0, '#FCF8F0');
    backGrad.addColorStop(0.65, '#F6ECD9');
    backGrad.addColorStop(1, '#EAD9BC');
  }
  ctx.fillStyle = backGrad;
  ctx.fillRect(BOX_LEFT, BOX_TOP, innerW, innerH);

  // さりげない和柄透かし（七宝風の薄い格子）
  ctx.save();
  ctx.beginPath();
  ctx.rect(BOX_LEFT, BOX_TOP, innerW, innerH);
  ctx.clip();
  ctx.strokeStyle = isDark ? 'rgba(226, 184, 107, 0.035)' : 'rgba(182, 131, 79, 0.065)';
  ctx.lineWidth = 1;
  const step = 36;
  for (let gx = BOX_LEFT + 18; gx < BOX_RIGHT; gx += step) {
    for (let gy = BOX_TOP + 24; gy < BOX_BOTTOM; gy += step) {
      ctx.beginPath();
      ctx.arc(gx, gy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 危険ライン（紅白水引風の警告ライン）
  const isWarning = dangerRatio > 0.02;
  const lineAlpha = isWarning
    ? 0.45 + 0.55 * Math.abs(Math.sin(timeSec * (6 + dangerRatio * 8)))
    : isDark
      ? 0.28
      : 0.34;

  ctx.save();
  ctx.strokeStyle = isWarning
    ? `rgba(224, 65, 50, ${lineAlpha})`
    : isDark
      ? `rgba(226, 124, 104, ${lineAlpha})`
      : `rgba(200, 75, 49, ${lineAlpha})`;
  ctx.lineWidth = isWarning ? 2.6 : 1.8;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(BOX_LEFT + 6, DANGER_LINE_Y);
  ctx.lineTo(BOX_RIGHT - 6, DANGER_LINE_Y);
  ctx.stroke();
  ctx.setLineDash([]);

  // 危険ライン小ラベル
  ctx.font = '700 10px "Zen Maru Gothic", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = isWarning
    ? `rgba(224, 65, 50, ${Math.min(1, lineAlpha + 0.2)})`
    : isDark
      ? 'rgba(226, 184, 107, 0.48)'
      : 'rgba(160, 78, 56, 0.52)';
  const remainingSec = Math.max(1, Math.ceil((1 - dangerRatio) * overflowLimitSec));
  ctx.fillText(
    isWarning ? `あふれ注意 ${remainingSec}` : 'あふれライン',
    BOX_RIGHT - 10,
    DANGER_LINE_Y - 7
  );
  ctx.restore();

  ctx.restore();
}

/**
 * 落下ガイドと待機中のお餅を描画
 */
export function drawDropAimAndMochi(
  ctx,
  {
    aimX,
    currentTier,
    bodies,
    canDrop,
    cooldownProgress,
    isPlaying,
    isDark,
    timeSec,
    isDragging = false,
    isCancelZone = false,
  }
) {
  if (!isPlaying || currentTier === null || currentTier === undefined) return;

  const landingY = predictLandingY(aimX, currentTier, bodies);
  const { halfW, halfH } = getMochiHalfExtents(currentTier);
  const bobY = DROP_ORIGIN_Y + Math.sin(timeSec * 3.5) * 2.5;

  ctx.save();
  if (!isCancelZone) {
    // 点線の落下ガイド（タッチドラッグ中は視認性を高める）
    const guideGrad = ctx.createLinearGradient(0, bobY + halfH, 0, landingY);
    if (isDragging) {
      guideGrad.addColorStop(0, isDark ? 'rgba(240, 200, 125, 0.78)' : 'rgba(200, 96, 54, 0.72)');
      guideGrad.addColorStop(1, isDark ? 'rgba(240, 200, 125, 0.22)' : 'rgba(200, 96, 54, 0.18)');
    } else {
      guideGrad.addColorStop(0, isDark ? 'rgba(226, 184, 107, 0.45)' : 'rgba(182, 131, 79, 0.45)');
      guideGrad.addColorStop(1, isDark ? 'rgba(226, 184, 107, 0.08)' : 'rgba(182, 131, 79, 0.08)');
    }
    ctx.strokeStyle = guideGrad;
    ctx.lineWidth = isDragging ? 2.4 : 1.8;
    ctx.setLineDash(isDragging ? [5, 5] : [4, 6]);
    ctx.beginPath();
    ctx.moveTo(aimX, bobY + halfH + 4);
    ctx.lineTo(aimX, landingY);
    ctx.stroke();
    ctx.setLineDash([]);

    // 着地予想シルエットリング
    ctx.strokeStyle = isDragging
      ? isDark
        ? 'rgba(240, 200, 125, 0.62)'
        : 'rgba(200, 96, 54, 0.58)'
      : isDark
        ? 'rgba(226, 184, 107, 0.34)'
        : 'rgba(194, 114, 62, 0.34)';
    ctx.lineWidth = isDragging ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.ellipse(aimX, landingY, halfW * 0.92, halfH * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 待機中のお餅
  const alpha = isCancelZone ? 0.35 : canDrop ? 1 : 0.42;
  const scale = isCancelZone ? 0.92 : canDrop ? 1 : 0.88 + 0.12 * cooldownProgress;
  drawMochiAt(ctx, currentTier, aimX, bobY, alpha, scale);

  // キャンセルゾーン表示ピル
  if (isCancelZone) {
    const pillW = 148;
    const pillH = 24;
    const pillX = Math.max(82, Math.min(FIELD_WIDTH - 82, aimX));
    const pillY = bobY + halfH + 18;
    ctx.fillStyle = isDark ? 'rgba(40, 28, 25, 0.9)' : 'rgba(58, 38, 24, 0.85)';
    drawRoundedRectPath(ctx, pillX - pillW / 2, pillY - pillH / 2, pillW, pillH, 12);
    ctx.fill();
    ctx.font = '700 11px "Zen Maru Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFF8EE';
    ctx.fillText('指を離すとキャンセル', pillX, pillY + 0.5);
  } else if (!canDrop && cooldownProgress < 1) {
    // 投下クールダウン中の繊細なリング
    ctx.strokeStyle = isDark ? 'rgba(226, 184, 107, 0.65)' : 'rgba(200, 75, 49, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(
      aimX,
      bobY,
      Math.max(halfW, halfH) + 7,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * cooldownProgress
    );
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 檜の枡（前面木枠・あられ組・ガラス光沢）の前景フレームを描画
 */
export function drawBoxForeground(ctx, isDark, nudgeOffsetY = 0) {
  ctx.save();
  ctx.translate(0, nudgeOffsetY);

  const woodPattern = getWoodPattern(ctx, isDark);
  const frameThick = 14;
  const bottomThick = 18;

  // 左側壁
  ctx.fillStyle = woodPattern;
  drawRoundedRectPath(ctx, BOX_LEFT - frameThick, BOX_TOP - 4, frameThick, BOX_BOTTOM - BOX_TOP + bottomThick + 4, [
    6,
    0,
    0,
    12,
  ]);
  ctx.fill();

  // 右側壁
  drawRoundedRectPath(ctx, BOX_RIGHT, BOX_TOP - 4, frameThick, BOX_BOTTOM - BOX_TOP + bottomThick + 4, [
    0,
    6,
    12,
    0,
  ]);
  ctx.fill();

  // 底板
  drawRoundedRectPath(
    ctx,
    BOX_LEFT - frameThick,
    BOX_BOTTOM,
    BOX_RIGHT - BOX_LEFT + frameThick * 2,
    bottomThick,
    [0, 0, 12, 12]
  );
  ctx.fill();

  // 枡のあられ組（角の組み木ディテール）
  const jointColor = isDark ? 'rgba(226, 184, 107, 0.25)' : 'rgba(161, 114, 59, 0.42)';
  ctx.fillStyle = jointColor;
  for (let j = 0; j < 2; j++) {
    const jy = BOX_BOTTOM - 2 + j * 8;
    ctx.fillRect(BOX_LEFT - frameThick + 2, jy, frameThick - 3, 4);
    ctx.fillRect(BOX_RIGHT + 1, jy, frameThick - 3, 4);
  }

  // 内側縁の輪郭線とハイライト
  ctx.strokeStyle = isDark ? 'rgba(226, 184, 107, 0.36)' : 'rgba(145, 101, 51, 0.48)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(BOX_LEFT, BOX_TOP - 4);
  ctx.lineTo(BOX_LEFT, BOX_BOTTOM);
  ctx.lineTo(BOX_RIGHT, BOX_BOTTOM);
  ctx.lineTo(BOX_RIGHT, BOX_TOP - 4);
  ctx.stroke();

  // 前面ガラス風のほのかな斜め反射
  const glassGrad = ctx.createLinearGradient(BOX_LEFT, BOX_TOP, BOX_RIGHT, BOX_BOTTOM);
  glassGrad.addColorStop(0, isDark ? 'rgba(255, 255, 255, 0.035)' : 'rgba(255, 255, 255, 0.14)');
  glassGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0)');
  glassGrad.addColorStop(0.85, 'rgba(255, 255, 255, 0)');
  glassGrad.addColorStop(1, isDark ? 'rgba(255, 232, 190, 0.03)' : 'rgba(255, 250, 240, 0.08)');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(BOX_LEFT, BOX_TOP, BOX_RIGHT - BOX_LEFT, BOX_BOTTOM - BOX_TOP);

  ctx.restore();
}
