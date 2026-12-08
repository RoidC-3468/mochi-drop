import { MOCHI_TIERS, getMochiConfig } from './mochiConfig.js';

const spriteCache = new Map();
const SPRITE_SCALE = 2.5;

/**
 * 角丸矩形パス（Matter.js chamfer 形状と視覚を合わせる）
 */
function roundedRectPath(ctx, x, y, w, h, r) {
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

/**
 * 決定論的疑似乱数（テクスチャの斑点や粉を毎フレーム安定させる）
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 各段階の和菓子アートをオフスクリーン Canvas に描画
 */
function paintMochiArtwork(ctx, cfg) {
  const rand = mulberry32(cfg.tier * 977 + 131);

  switch (cfg.tier) {
    case 0: {
      // 薄い丸餅：平たい丸餅＋繊細な打ち粉と柔らかな影
      const w = cfg.width;
      const h = cfg.height;
      const hw = w / 2;
      const hh = h / 2;

      ctx.save();
      roundedRectPath(ctx, -hw, -hh, w, h, cfg.chamfer);
      const grad = ctx.createRadialGradient(-hw * 0.25, -hh * 0.35, 2, 0, 0, hw * 1.15);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.58, '#FAF4E8');
      grad.addColorStop(1, '#E6D9C3');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.clip();

      // 下部の柔らかな厚み影
      const bottomGrad = ctx.createLinearGradient(0, -hh, 0, hh);
      bottomGrad.addColorStop(0, 'rgba(255,255,255,0)');
      bottomGrad.addColorStop(0.68, 'rgba(218,198,169,0)');
      bottomGrad.addColorStop(1, 'rgba(182,155,121,0.35)');
      ctx.fillStyle = bottomGrad;
      ctx.fillRect(-hw, -hh, w, h);

      // 打ち粉の粒子
      for (let i = 0; i < 36; i++) {
        const px = (rand() - 0.5) * w * 0.85;
        const py = (rand() - 0.5) * h * 0.78;
        const pr = 0.6 + rand() * 1.3;
        ctx.fillStyle = rand() > 0.35 ? 'rgba(255,255,255,0.85)' : 'rgba(222,208,186,0.45)';
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 艶ハイライト
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(-hw * 0.22, -hh * 0.34, hw * 0.38, hh * 0.24, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#D1C1A7';
      ctx.lineWidth = 1.4;
      roundedRectPath(ctx, -hw + 0.6, -hh + 0.6, w - 1.2, h - 1.2, cfg.chamfer);
      ctx.stroke();
      break;
    }

    case 1: {
      // 白玉：ぷるんとみずみずしい象牙白の玉
      const r = cfg.radius;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.08, 0, 0, r);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.55, '#FAF4E7');
      grad.addColorStop(0.88, '#EDE2CF');
      grad.addColorStop(1, '#D8C7AE');
      ctx.fillStyle = grad;
      ctx.fill();

      // 艶やかな水光ハイライト
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 0.34, r * 0.28, r * 0.16, -0.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(-r * 0.48, -r * 0.1, r * 0.08, 0, Math.PI * 2);
      ctx.fill();

      // 小さなえくぼ影
      ctx.strokeStyle = 'rgba(189,169,141,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(r * 0.06, -r * 0.25, r * 0.18, 0.2, Math.PI - 0.3);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = '#D5C3AA';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.6, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 2: {
      // よもぎ餅：深い蓬グリーン＋刻みよもぎ葉の斑点
      const r = cfg.radius;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.1, 0, 0, r);
      grad.addColorStop(0, '#85B372');
      grad.addColorStop(0.55, '#598A4C');
      grad.addColorStop(1, '#365B2E');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.clip();

      // 練り込まれたよもぎの葉片
      for (let i = 0; i < 42; i++) {
        const ang = rand() * Math.PI * 2;
        const dist = Math.sqrt(rand()) * r * 0.88;
        const x = Math.cos(ang) * dist;
        const y = Math.sin(ang) * dist;
        const len = 1.5 + rand() * 3.2;
        const rot = rand() * Math.PI;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.fillStyle = rand() > 0.4 ? 'rgba(30, 56, 25, 0.55)' : 'rgba(176, 214, 152, 0.45)';
        ctx.beginPath();
        ctx.ellipse(0, 0, len, len * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 上部の打ち粉とハイライト
      ctx.fillStyle = 'rgba(244, 250, 236, 0.26)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.24, -r * 0.34, r * 0.36, r * 0.2, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#2E4E27';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.6, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 3: {
      // きなこ餅：黄金きなこをまとった角丸クッション餅
      const w = cfg.width;
      const h = cfg.height;
      const hw = w / 2;
      const hh = h / 2;

      ctx.save();
      roundedRectPath(ctx, -hw, -hh, w, h, cfg.chamfer);
      const grad = ctx.createRadialGradient(-hw * 0.25, -hh * 0.3, 4, 0, 0, hw * 1.25);
      grad.addColorStop(0, '#F5CE7B');
      grad.addColorStop(0.55, '#DCA448');
      grad.addColorStop(1, '#AC7221');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.clip();

      // きなこパウダーの繊細な粒感
      for (let i = 0; i < 120; i++) {
        const px = (rand() - 0.5) * w * 0.94;
        const py = (rand() - 0.5) * h * 0.94;
        const pr = 0.6 + rand() * 1.6;
        ctx.fillStyle =
          rand() > 0.5 ? 'rgba(255, 236, 184, 0.5)' : 'rgba(138, 86, 18, 0.28)';
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 中央のふっくら白い餅肌がうっすら覗く艶
      const innerGrad = ctx.createRadialGradient(-hw * 0.18, -hh * 0.22, 2, -hw * 0.18, -hh * 0.22, hw * 0.45);
      innerGrad.addColorStop(0, 'rgba(255, 248, 226, 0.55)');
      innerGrad.addColorStop(1, 'rgba(255, 248, 226, 0)');
      ctx.fillStyle = innerGrad;
      ctx.fillRect(-hw, -hh, w, h);
      ctx.restore();

      ctx.strokeStyle = '#996219';
      ctx.lineWidth = 1.6;
      roundedRectPath(ctx, -hw + 0.6, -hh + 0.6, w - 1.2, h - 1.2, cfg.chamfer);
      ctx.stroke();
      break;
    }

    case 4: {
      // 磯辺焼き：こんがり焼き目＋醤油照り＋焼き海苔の帯
      const w = cfg.width;
      const h = cfg.height;
      const hw = w / 2;
      const hh = h / 2;

      ctx.save();
      roundedRectPath(ctx, -hw, -hh, w, h, cfg.chamfer);
      const grad = ctx.createRadialGradient(-hw * 0.2, -hh * 0.25, 4, 0, 0, hw * 1.2);
      grad.addColorStop(0, '#FFF8EA');
      grad.addColorStop(0.55, '#F3DFB9');
      grad.addColorStop(0.84, '#CE8742');
      grad.addColorStop(1, '#984F1E');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.clip();

      // こんがり焼き網の焦げ目
      const toastSpots = [
        [-hw * 0.42, -hh * 0.4, 10, 6],
        [hw * 0.35, -hh * 0.35, 11, 6],
        [-hw * 0.38, hh * 0.42, 9, 6],
        [hw * 0.4, hh * 0.38, 10, 6],
      ];
      for (const [sx, sy, rx, ry] of toastSpots) {
        const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, rx * 1.4);
        sg.addColorStop(0, 'rgba(115, 52, 16, 0.72)');
        sg.addColorStop(1, 'rgba(115, 52, 16, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.ellipse(sx, sy, rx * 1.4, ry * 1.4, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 焼き海苔の帯（中央を縦に包む）
      const noriW = w * 0.42;
      const noriGrad = ctx.createLinearGradient(-noriW / 2, 0, noriW / 2, 0);
      noriGrad.addColorStop(0, '#1B271C');
      noriGrad.addColorStop(0.45, '#2A3B2B');
      noriGrad.addColorStop(1, '#141E15');
      ctx.fillStyle = noriGrad;
      ctx.fillRect(-noriW / 2, -hh, noriW, h);

      // 海苔の細かい繊維
      for (let i = 0; i < 45; i++) {
        const nx = (rand() - 0.5) * noriW * 0.88;
        const ny = (rand() - 0.5) * h * 0.92;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(62, 84, 58, 0.45)' : 'rgba(10, 16, 11, 0.5)';
        ctx.fillRect(nx, ny, 2.2, 1.1);
      }

      // 醤油の照りハイライト
      ctx.fillStyle = 'rgba(255, 240, 210, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-hw * 0.35, -hh * 0.42, 11, 5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#6E3916';
      ctx.lineWidth = 1.6;
      roundedRectPath(ctx, -hw + 0.6, -hh + 0.6, w - 1.2, h - 1.2, cfg.chamfer);
      ctx.stroke();
      break;
    }

    case 5: {
      // 桜餅：道明寺の粒感＋桜葉の塩漬け
      const r = cfg.radius;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.08, 0, 0, r);
      grad.addColorStop(0, '#FFE4EC');
      grad.addColorStop(0.55, '#F9AFC4');
      grad.addColorStop(1, '#DC7695');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.clip();

      // 道明寺粉のもち粒
      for (let i = 0; i < 75; i++) {
        const ang = rand() * Math.PI * 2;
        const dist = Math.sqrt(rand()) * r * 0.92;
        const px = Math.cos(ang) * dist;
        const py = Math.sin(ang) * dist;
        ctx.fillStyle = rand() > 0.45 ? 'rgba(255,255,255,0.45)' : 'rgba(225, 118, 150, 0.35)';
        ctx.beginPath();
        ctx.ellipse(px, py, 2.6, 1.8, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // 下部を包む桜の葉（深い抹茶緑＋葉脈）
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-r * 1.05, r * 0.08);
      ctx.quadraticCurveTo(0, -r * 0.14, r * 1.05, r * 0.04);
      ctx.lineTo(r * 1.05, r * 1.05);
      ctx.lineTo(-r * 1.05, r * 1.05);
      ctx.closePath();
      const leafGrad = ctx.createLinearGradient(0, -r * 0.1, 0, r);
      leafGrad.addColorStop(0, '#78A053');
      leafGrad.addColorStop(0.5, '#597F3A');
      leafGrad.addColorStop(1, '#3E5E27');
      ctx.fillStyle = leafGrad;
      ctx.fill();

      // 葉脈
      ctx.strokeStyle = 'rgba(186, 218, 146, 0.45)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, r * 0.45);
      ctx.quadraticCurveTo(0, r * 0.32, r * 0.9, r * 0.42);
      ctx.stroke();

      for (let v = -3; v <= 3; v++) {
        const vx = v * r * 0.22;
        ctx.beginPath();
        ctx.moveTo(vx, r * 0.38);
        ctx.lineTo(vx + r * 0.12, r * 0.12);
        ctx.moveTo(vx, r * 0.38);
        ctx.lineTo(vx + r * 0.14, r * 0.72);
        ctx.stroke();
      }
      ctx.restore();

      // 上部の艶
      ctx.fillStyle = 'rgba(255, 250, 252, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.44, r * 0.3, r * 0.15, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#B85A77';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.6, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 6: {
      // いちご大福：雪平白皮からほんのり透ける紅餡＋頂点からのぞく苺
      const r = cfg.radius;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(-r * 0.24, -r * 0.12, r * 0.1, 0, r * 0.08, r);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.55, '#FAF3EE');
      grad.addColorStop(0.84, '#F4D8DC');
      grad.addColorStop(1, '#DFC3BE');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.clip();

      // 内側から透けるあんこの影
      const innerAn = ctx.createRadialGradient(0, r * 0.22, r * 0.08, 0, r * 0.22, r * 0.65);
      innerAn.addColorStop(0, 'rgba(130, 56, 68, 0.18)');
      innerAn.addColorStop(1, 'rgba(130, 56, 68, 0)');
      ctx.fillStyle = innerAn;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      // 大福の打ち粉
      for (let i = 0; i < 48; i++) {
        const ang = rand() * Math.PI * 2;
        const dist = Math.sqrt(rand()) * r * 0.9;
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, 1 + rand() * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 頂点から顔を出す真っ赤な苺
      ctx.save();
      ctx.translate(0, -r * 0.38);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.44);
      ctx.bezierCurveTo(r * 0.48, -r * 0.42, r * 0.44, r * 0.22, 0, r * 0.34);
      ctx.bezierCurveTo(-r * 0.44, r * 0.22, -r * 0.48, -r * 0.42, 0, -r * 0.44);
      ctx.closePath();

      const berryGrad = ctx.createRadialGradient(-r * 0.12, -r * 0.18, 2, 0, 0, r * 0.48);
      berryGrad.addColorStop(0, '#FF6B79');
      berryGrad.addColorStop(0.55, '#DF293E');
      berryGrad.addColorStop(1, '#9E1226');
      ctx.fillStyle = berryGrad;
      ctx.fill();

      // 苺の種
      ctx.fillStyle = '#FFE49C';
      const seeds = [
        [-10, -8], [8, -10], [-14, 4], [0, -2], [13, 3], [-6, 12], [7, 11],
      ];
      for (const [sx, sy] of seeds) {
        ctx.beginPath();
        ctx.ellipse(sx * (r / 56), sy * (r / 56), 1.3, 2.0, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 苺の艶
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.14, -r * 0.2, r * 0.08, r * 0.05, -0.4, 0, Math.PI * 2);
      ctx.fill();

      // 大福皮の切れ込み縁
      ctx.strokeStyle = 'rgba(220, 195, 188, 0.8)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, r * 0.05, r * 0.36, 0.25, Math.PI - 0.25);
      ctx.stroke();

      // 苺のヘタ
      ctx.fillStyle = '#4B8E3B';
      for (let k = -2; k <= 2; k++) {
        ctx.save();
        ctx.translate(0, -r * 0.4);
        ctx.rotate(k * 0.42);
        ctx.beginPath();
        ctx.ellipse(0, 3, 3.2, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      ctx.restore();

      ctx.strokeStyle = '#CBB3AD';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.6, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 7: {
      // あんころ餅：艶やかな小豆あん＋粒あん tekstur＋頂点に金箔
      const r = cfg.radius;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.08, 0, 0, r);
      grad.addColorStop(0, '#8C4B4F');
      grad.addColorStop(0.55, '#622D31');
      grad.addColorStop(1, '#3A171B');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.clip();

      // 粒あんのぷっくり質感
      for (let i = 0; i < 65; i++) {
        const ang = rand() * Math.PI * 2;
        const dist = Math.sqrt(rand()) * r * 0.9;
        const x = Math.cos(ang) * dist;
        const y = Math.sin(ang) * dist;
        const rx = 3 + rand() * 3.5;
        const ry = 2 + rand() * 2.5;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rand() * Math.PI);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(42, 14, 18, 0.42)' : 'rgba(155, 86, 90, 0.32)';
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 艶やかな羊羹/あん光沢
      ctx.fillStyle = 'rgba(255, 224, 214, 0.25)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.34, r * 0.34, r * 0.17, -0.45, 0, Math.PI * 2);
      ctx.fill();

      // 頂点の金箔飾り
      ctx.fillStyle = '#F6CE5E';
      ctx.beginPath();
      ctx.moveTo(-6, -r * 0.44);
      ctx.lineTo(7, -r * 0.5);
      ctx.lineTo(11, -r * 0.36);
      ctx.lineTo(-2, -r * 0.31);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFF0AA';
      ctx.beginPath();
      ctx.arc(8, -r * 0.53, 2.2, 0, Math.PI * 2);
      ctx.arc(-9, -r * 0.34, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#311216';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.7, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 8: {
      // 紅白祝餅：紅白の半円が美しく合わさる祝餅＋紅白水引リボン
      const r = cfg.radius;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.clip();

      // 左半分：紅
      const redGrad = ctx.createRadialGradient(-r * 0.35, -r * 0.3, 4, -r * 0.2, 0, r);
      redGrad.addColorStop(0, '#FF8F88');
      redGrad.addColorStop(0.55, '#DF4A43');
      redGrad.addColorStop(1, '#A62724');
      ctx.fillStyle = redGrad;
      ctx.fillRect(-r, -r, r * 1.05, r * 2);

      // 右半分：白（S字カーブの合わせ目）
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.bezierCurveTo(r * 0.14, -r * 0.35, -r * 0.14, r * 0.35, 0, r);
      ctx.lineTo(r, r);
      ctx.lineTo(r, -r);
      ctx.closePath();
      const whiteGrad = ctx.createRadialGradient(r * 0.2, -r * 0.3, 4, r * 0.2, 0, r);
      whiteGrad.addColorStop(0, '#FFFFFF');
      whiteGrad.addColorStop(0.6, '#FAF3E7');
      whiteGrad.addColorStop(1, '#DFD0BA');
      ctx.fillStyle = whiteGrad;
      ctx.fill();

      // 合わせ目の繊細な影
      ctx.strokeStyle = 'rgba(140, 62, 54, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.bezierCurveTo(r * 0.14, -r * 0.35, -r * 0.14, r * 0.35, 0, r);
      ctx.stroke();

      // 紅白・金の水引紐
      ctx.strokeStyle = '#D9B14A';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-r, r * 0.06);
      ctx.quadraticCurveTo(0, r * 0.22, r, r * 0.06);
      ctx.stroke();

      ctx.strokeStyle = '#C9342D';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-r, r * 0.02);
      ctx.quadraticCurveTo(0, r * 0.18, r, r * 0.02);
      ctx.stroke();

      // 水引の梅結び風リボン
      ctx.save();
      ctx.translate(0, r * 0.13);
      const loops = [
        [-14, -6, -0.45, '#D93B34'],
        [14, -6, 0.45, '#FFFDF9'],
        [-11, 8, 0.45, '#E4BD55'],
        [11, 8, -0.45, '#D93B34'],
      ];
      for (const [lx, ly, rot, col] of loops) {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        ctx.strokeStyle = col;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 6.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#E8C258';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 全体艶
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 0.38, r * 0.28, r * 0.15, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#9E3831';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.7, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 9: {
      // 鏡餅：最終形態！二段の純白餅＋四方紅紙＋裏白＋橙（だいだい）
      const r = cfg.radius;
      ctx.save();

      // 1. 柔らかな黄金の福輪（背景円盤）
      const halo = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r);
      halo.addColorStop(0, 'rgba(255, 244, 210, 0.96)');
      halo.addColorStop(0.75, 'rgba(247, 223, 165, 0.85)');
      halo.addColorStop(1, 'rgba(229, 173, 76, 0.42)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
      ctx.fill();

      // 内側の金縁
      ctx.strokeStyle = 'rgba(218, 159, 54, 0.75)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r - 2.5, 0, Math.PI * 2);
      ctx.stroke();

      // 2. 四方紅（しほうべに）和紙台座
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-r * 0.74, r * 0.42);
      ctx.lineTo(r * 0.74, r * 0.42);
      ctx.lineTo(r * 0.64, r * 0.64);
      ctx.lineTo(-r * 0.64, r * 0.64);
      ctx.closePath();
      ctx.fillStyle = '#D63D2E';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-r * 0.68, r * 0.42);
      ctx.lineTo(r * 0.68, r * 0.42);
      ctx.lineTo(r * 0.63, r * 0.52);
      ctx.lineTo(-r * 0.63, r * 0.52);
      ctx.closePath();
      ctx.fillStyle = '#FFFDF7';
      ctx.fill();
      ctx.restore();

      // 3. 裏白の葉（左右に広がるシダの葉）
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(dir * r * 0.36, r * 0.36);
        ctx.rotate(dir * -0.25);
        ctx.fillStyle = '#4B823E';
        ctx.beginPath();
        ctx.ellipse(dir * 16, 0, 24, 9, dir * 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#89BA76';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(dir * 32, 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4. 下段の餅（ふっくら大玉）
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, r * 0.24, r * 0.62, r * 0.3, 0, 0, Math.PI * 2);
      const botGrad = ctx.createRadialGradient(-r * 0.18, r * 0.12, 4, 0, r * 0.24, r * 0.65);
      botGrad.addColorStop(0, '#FFFFFF');
      botGrad.addColorStop(0.68, '#FAF4E7');
      botGrad.addColorStop(1, '#DFD2BC');
      ctx.fillStyle = botGrad;
      ctx.fill();
      ctx.strokeStyle = '#CFC0A7';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // 5. 上段の餅
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.08, r * 0.45, r * 0.24, 0, 0, Math.PI * 2);
      const topGrad = ctx.createRadialGradient(-r * 0.14, -r * 0.18, 3, 0, -r * 0.08, r * 0.48);
      topGrad.addColorStop(0, '#FFFFFF');
      topGrad.addColorStop(0.68, '#FAF4E7');
      topGrad.addColorStop(1, '#DFD2BC');
      ctx.fillStyle = topGrad;
      ctx.fill();
      ctx.strokeStyle = '#CFC0A7';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // 上段の艶
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.16, -r * 0.17, r * 0.16, r * 0.07, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 6. 橙（だいだい）と緑の葉
      ctx.save();
      ctx.translate(0, -r * 0.4);
      // 葉
      ctx.save();
      ctx.translate(r * 0.12, -r * 0.12);
      ctx.rotate(-0.42);
      ctx.fillStyle = '#4B8E3D';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.17, r * 0.075, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#84C172';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.12, 0);
      ctx.lineTo(r * 0.12, 0);
      ctx.stroke();
      ctx.restore();

      // 橙の実
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.19, r * 0.17, 0, 0, Math.PI * 2);
      const daidaiGrad = ctx.createRadialGradient(-r * 0.06, -r * 0.06, 2, 0, 0, r * 0.2);
      daidaiGrad.addColorStop(0, '#FFD265');
      daidaiGrad.addColorStop(0.55, '#F48A1E');
      daidaiGrad.addColorStop(1, '#BD5207');
      ctx.fillStyle = daidaiGrad;
      ctx.fill();
      ctx.strokeStyle = '#9D4306';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // 橙のつや
      ctx.fillStyle = 'rgba(255, 245, 210, 0.78)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.06, -r * 0.06, r * 0.055, r * 0.032, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
      break;
    }
  }
}

/**
 * オフスクリーンスプライトを事前生成・キャッシュ取得
 */
export function getMochiSprite(tier) {
  if (spriteCache.has(tier)) {
    return spriteCache.get(tier);
  }
  const cfg = getMochiConfig(tier);
  const baseW = cfg.shape === 'circle' ? cfg.radius * 2 : cfg.width;
  const baseH = cfg.shape === 'circle' ? cfg.radius * 2 : cfg.height;
  const pad = 6;
  const logicalW = baseW + pad * 2;
  const logicalH = baseH + pad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(logicalW * SPRITE_SCALE);
  canvas.height = Math.ceil(logicalH * SPRITE_SCALE);

  const ctx = canvas.getContext('2d');
  ctx.scale(SPRITE_SCALE, SPRITE_SCALE);
  ctx.translate(logicalW / 2, logicalH / 2);
  paintMochiArtwork(ctx, cfg);

  const sprite = { canvas, logicalW, logicalH, cfg };
  spriteCache.set(tier, sprite);
  return sprite;
}

/**
 * 物理ボディをメインキャンバスに描画（ぷにゅスクワッシュ・鏡餅オーラ・危険警告リング対応）
 */
export function drawMochiBody(ctx, body, timeSec, dangerRatio = 0) {
  const { tier, squash = 0 } = body.mochiData;
  const sprite = getMochiSprite(tier);

  // 面積保存型のスクワッシュ＆ストレッチ
  const clampedSquash = Math.max(-0.32, Math.min(0.32, squash));
  const sx = 1 + clampedSquash;
  const sy = 1 / sx;

  ctx.save();
  ctx.translate(body.position.x, body.position.y);

  // 鏡餅（Tier 9）の穏やかな黄金オーラ
  if (tier === MOCHI_TIERS.length - 1) {
    const pulse = 0.85 + Math.sin(timeSec * 3.2) * 0.15;
    const auraR = sprite.cfg.radius * (1.22 + Math.sin(timeSec * 2.4) * 0.04);
    const auraGrad = ctx.createRadialGradient(0, 0, sprite.cfg.radius * 0.7, 0, 0, auraR);
    auraGrad.addColorStop(0, `rgba(255, 214, 102, ${0.32 * pulse})`);
    auraGrad.addColorStop(1, 'rgba(255, 214, 102, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.rotate(body.angle);
  ctx.scale(sx, sy);

  // 柔らかなドロップシャドウ
  ctx.shadowColor = 'rgba(42, 26, 12, 0.2)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 3;

  ctx.drawImage(
    sprite.canvas,
    -sprite.logicalW / 2,
    -sprite.logicalH / 2,
    sprite.logicalW,
    sprite.logicalH
  );
  ctx.restore();

  // 危険ライン超過中の警告パルスリング
  if (dangerRatio > 0.02) {
    const r = (sprite.cfg.shape === 'circle' ? sprite.cfg.radius : Math.max(sprite.cfg.width, sprite.cfg.height) / 2) + 4;
    const alpha = 0.35 + 0.5 * Math.abs(Math.sin(timeSec * 10));
    ctx.strokeStyle = `rgba(216, 60, 46, ${alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, dangerRatio));
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 投下待機中やプレビュー用の静止描画
 */
export function drawMochiAt(ctx, tier, x, y, alpha = 1, scale = 1) {
  const sprite = getMochiSprite(tier);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.shadowColor = 'rgba(42, 26, 12, 0.16)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(
    sprite.canvas,
    -sprite.logicalW / 2,
    -sprite.logicalH / 2,
    sprite.logicalW,
    sprite.logicalH
  );
  ctx.restore();
}

/**
 * HUD（つぎ・とりおき・図鑑リスト）の Canvas アイコン描画
 */
export function renderMochiIcon(canvas, tier) {
  if (!canvas) return;
  if (!canvas.dataset.iconSize) {
    canvas.dataset.iconSize = String(parseInt(canvas.getAttribute('width'), 10) || 64);
  }
  const cssW = canvas.getBoundingClientRect().width;
  const rectSize = cssW > 0 ? cssW : Number(canvas.dataset.iconSize) || 64;
  const dpr = Math.min(2.5, window.devicePixelRatio || 2);
  canvas.width = Math.max(1, Math.round(rectSize * dpr));
  canvas.height = Math.max(1, Math.round(rectSize * dpr));

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rectSize, rectSize);

  const sprite = getMochiSprite(tier);
  const maxDim = Math.max(sprite.logicalW, sprite.logicalH);
  const fitScale = (rectSize * 0.86) / maxDim;

  ctx.save();
  ctx.translate(rectSize / 2, rectSize / 2);
  ctx.scale(fitScale, fitScale);
  ctx.drawImage(
    sprite.canvas,
    -sprite.logicalW / 2,
    -sprite.logicalH / 2,
    sprite.logicalW,
    sprite.logicalH
  );
  ctx.restore();
}
