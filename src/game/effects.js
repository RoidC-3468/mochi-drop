/**
 * パーティクル・波紋・スコアポップアップ・画面シェイク・ヒットストップ管理
 */
export class EffectsManager {
  constructor() {
    this.particles = [];
    this.ripples = [];
    this.popups = [];
    this.shakeTime = 0;
    this.shakeDuration = 0;
    this.shakeIntensity = 0;
    this.hitstopRemaining = 0;
  }

  reset() {
    this.particles.length = 0;
    this.ripples.length = 0;
    this.popups.length = 0;
    this.shakeTime = 0;
    this.shakeDuration = 0;
    this.shakeIntensity = 0;
    this.hitstopRemaining = 0;
  }

  triggerShake(intensity = 6, duration = 0.22) {
    if (intensity >= this.shakeIntensity || this.shakeTime <= 0) {
      this.shakeIntensity = intensity;
      this.shakeDuration = duration;
      this.shakeTime = duration;
    }
  }

  triggerHitstop(ms) {
    this.hitstopRemaining = Math.max(this.hitstopRemaining, ms);
  }

  consumeHitstop(dtMs) {
    if (this.hitstopRemaining <= 0) return false;
    this.hitstopRemaining -= dtMs;
    return true;
  }

  /**
   * 打ち粉の小さな煙（着地・衝突時）
   */
  spawnFlourPuff(x, y, count = 6, color = 'rgba(255, 250, 240, 0.85)') {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI + Math.random() * Math.PI;
      const spd = 24 + Math.random() * 65;
      this.particles.push({
        type: 'dust',
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 12,
        size: 2.5 + Math.random() * 4,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.25,
        color,
        gravity: 35,
      });
    }
  }

  /**
   * 合体時の豪華な飛沫＋和柄波紋
   */
  spawnMergeBurst(x, y, cfg, combo = 1, isKagami = false, isKagamiClear = false) {
    const colors = cfg.particleColors || ['#FFF7E6', '#F2C97D'];
    const count = isKagamiClear ? 52 : isKagami ? 38 : Math.min(24, 10 + cfg.tier * 2);

    // 同心円リップル
    this.ripples.push({
      x,
      y,
      radius: 10,
      maxRadius: isKagamiClear ? 190 : isKagami ? 145 : 46 + cfg.tier * 8,
      life: 0,
      maxLife: isKagamiClear ? 0.72 : 0.45,
      color: isKagami || isKagamiClear ? '#E7AF3C' : cfg.accentColor,
      lineWidth: isKagami || isKagamiClear ? 4.5 : 3,
    });

    if (isKagami || isKagamiClear) {
      this.ripples.push({
        x,
        y,
        radius: 4,
        maxRadius: isKagamiClear ? 235 : 175,
        life: -0.08,
        maxLife: 0.75,
        color: '#D94B38',
        lineWidth: 2.5,
      });
    }

    // テーマカラー飛沫
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = (isKagamiClear ? 110 : 65) + Math.random() * (95 + cfg.tier * 10);
      const col = colors[i % colors.length];
      const isFoil = isKagami || isKagamiClear || (cfg.tier >= 7 && i % 3 === 0);
      const isSakura = cfg.tier === 5 && i % 2 === 0;

      this.particles.push({
        type: isFoil ? 'foil' : isSakura ? 'petal' : 'mochi',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isKagamiClear ? 70 : 35),
        size: isFoil ? 4 + Math.random() * 4 : 3.5 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 10,
        life: 0,
        maxLife: isFoil ? 0.85 + Math.random() * 0.55 : 0.48 + Math.random() * 0.35,
        color: col,
        gravity: isFoil ? 110 : 240,
      });
    }

    // 湯気ウィスプ（上位お餅や磯辺焼き）
    if (cfg.tier >= 4) {
      for (let s = 0; s < 4; s++) {
        this.particles.push({
          type: 'steam',
          x: x + (Math.random() - 0.5) * 28,
          y: y - 10,
          vx: (Math.random() - 0.5) * 18,
          vy: -32 - Math.random() * 24,
          size: 8 + Math.random() * 7,
          life: 0,
          maxLife: 0.7 + Math.random() * 0.3,
          color: 'rgba(255, 252, 245, 0.45)',
          gravity: -12,
        });
      }
    }

    if (combo >= 2) {
      this.triggerShake(Math.min(10, 3 + combo * 1.6), 0.22);
    }
  }

  /**
   * 鏡餅完成・鏡開き用の金箔シャワー
   */
  spawnGoldShower(fieldWidth, count = 42) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        type: 'foil',
        x: 32 + Math.random() * (fieldWidth - 64),
        y: 60 + Math.random() * 70,
        vx: (Math.random() - 0.5) * 90,
        vy: 30 + Math.random() * 110,
        size: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 9,
        life: 0,
        maxLife: 1.4 + Math.random() * 0.9,
        color: i % 4 === 0 ? '#E85342' : i % 2 === 0 ? '#FFD966' : '#F3B43F',
        gravity: 95,
      });
    }
  }

  /**
   * スコア・連鎖ポップアップ
   */
  spawnPopup(x, y, text, subText = '', accent = '#C84B31', large = false) {
    this.popups.push({
      x,
      y,
      text,
      subText,
      accent,
      large,
      life: 0,
      maxLife: large ? 1.35 : 0.95,
    });
  }

  update(dtSec) {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dtSec);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dtSec;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dtSec;
      p.vx *= 1 - 1.6 * dtSec;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      if (p.rotSpeed) {
        p.rot += p.rotSpeed * dtSec;
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life += dtSec;
      if (r.life >= r.maxLife) {
        this.ripples.splice(i, 1);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life += dtSec;
      if (pop.life >= pop.maxLife) {
        this.popups.splice(i, 1);
      }
    }
  }

  getShakeOffset() {
    if (this.shakeTime <= 0 || this.shakeDuration <= 0) {
      return { x: 0, y: 0 };
    }
    const progress = this.shakeTime / this.shakeDuration;
    const mag = this.shakeIntensity * progress * progress;
    return {
      x: (Math.random() - 0.5) * 2 * mag,
      y: (Math.random() - 0.5) * 2 * mag,
    };
  }

  draw(ctx) {
    // 1. 波紋
    for (const r of this.ripples) {
      if (r.life < 0) continue;
      const t = r.life / r.maxLife;
      const ease = 1 - Math.pow(1 - t, 3);
      const radius = r.radius + (r.maxRadius - r.radius) * ease;
      const alpha = (1 - t) * 0.72;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. パーティクル
    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      const alpha = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(p.x, p.y);

      if (p.type === 'foil') {
        ctx.rotate(p.rot || 0);
        const flutter = Math.cos(p.life * 14);
        ctx.scale(1, Math.max(0.25, Math.abs(flutter)));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.85);
      } else if (p.type === 'petal') {
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.85, p.size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'steam') {
        const s = p.size * (0.7 + t * 0.8);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, s, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1 - t * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // 3. スコア・連鎖ポップアップ
    for (const pop of this.popups) {
      const t = pop.life / pop.maxLife;
      const rise = Math.pow(t, 0.7) * (pop.large ? 48 : 34);
      const alpha = t < 0.15 ? t / 0.15 : t > 0.7 ? (1 - t) / 0.3 : 1;
      const scale = t < 0.14 ? 0.75 + (t / 0.14) * 0.35 : t < 0.28 ? 1.1 - ((t - 0.14) / 0.14) * 0.1 : 1;

      const drawX = Math.max(76, Math.min(344, pop.x));
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(drawX, pop.y - rise);
      ctx.scale(scale, scale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = pop.large
        ? '800 22px "Zen Maru Gothic", "Hiragino Maru Gothic ProN", sans-serif'
        : '800 17px "Zen Maru Gothic", "Hiragino Maru Gothic ProN", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255, 251, 242, 0.94)';
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.accent;
      ctx.fillText(pop.text, 0, 0);

      if (pop.subText) {
        ctx.font = '700 12px "Zen Maru Gothic", "Hiragino Maru Gothic ProN", sans-serif';
        ctx.lineWidth = 3;
        ctx.strokeText(pop.subText, 0, 18);
        ctx.fillStyle = '#B86A14';
        ctx.fillText(pop.subText, 0, 18);
      }

      ctx.restore();
    }
  }
}
