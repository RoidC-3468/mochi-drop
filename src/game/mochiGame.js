import {
  MOCHI_TIERS,
  MAX_TIER,
  KAGAMI_CLEAR_BONUS,
  getMochiConfig,
  getMochiHalfExtents,
  pickRandomSpawnTier,
} from './mochiConfig.js';
import { drawMochiBody } from './mochiRenderer.js';
import { EffectsManager } from './effects.js';
import {
  FIELD_WIDTH,
  FIELD_HEIGHT,
  BOX_LEFT,
  BOX_RIGHT,
  BOX_BOTTOM,
  DANGER_LINE_Y,
  DROP_ORIGIN_Y,
  OVERFLOW_LIMIT_SEC,
  drawBoxBackdrop,
  drawDropAimAndMochi,
  drawBoxForeground,
} from './boxRenderer.js';

const FIXED_DT_MS = 1000 / 60;
const DROP_COOLDOWN_MS = 380;
const COMBO_WINDOW_MS = 1250;
const MERGE_MIN_AGE_MS = 55;
const OVERFLOW_GRACE_MS = 1400;
const NUDGE_MERGES_PER_CHARGE = 8;
const NUDGE_MAX_CHARGES = 2;

export class MochiGame {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;
    this.effects = new EffectsManager();

    this.Matter = window.Matter;
    if (!this.Matter) {
      throw new Error('Matter.js が読み込まれていません。');
    }

    this.engine = null;
    this.mochiBodies = [];
    this.isDark = false;
    this.state = 'title'; // 'title' | 'playing' | 'gameover'

    this.score = 0;
    this.bestScore = 0;
    this.kagamiCount = 0;
    this.mergeCount = 0;
    this.maxTierReached = 0;
    this.discoveredTiers = new Set([0, 1, 2, 3]);

    this.currentTier = 0;
    this.nextTier = 1;
    this.holdTier = null;
    this.hasSwappedThisTurn = false;

    this.nudgeCharges = 1;
    this.nudgeProgress = 0;
    this.nudgeAnimTime = 0;

    this.aimX = FIELD_WIDTH / 2;
    this.targetAimX = FIELD_WIDTH / 2;
    this.keysHeld = { left: false, right: false };
    this.isDragging = false;
    this.activePointerId = null;
    this.activePointerType = null;
    this.pointerStartX = 0;
    this.pointerStartY = 0;
    this.pointerMoved = false;
    this.isCancelZone = false;
    this.inputPaused = false;

    this.lastDropTime = 0;
    this.lastMergeTime = 0;
    this.comboCount = 0;
    this.maxCombo = 1;
    this.dangerTimer = 0;
    this.lastWarnBeepSec = 0;

    this.accumulator = 0;
    this.lastFrameTime = 0;
    this.rafId = null;

    this._setupCanvasResolution();
    this._initPhysics();
    this._bindInputs();
    this._prepareInitialQueue();
  }

  _setupCanvasResolution() {
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    this.dpr = dpr;
    this.canvas.width = Math.round(FIELD_WIDTH * dpr);
    this.canvas.height = Math.round(FIELD_HEIGHT * dpr);
  }

  _initPhysics() {
    const { Engine, World, Bodies, Events } = this.Matter;
    this.engine = Engine.create({
      gravity: { x: 0, y: 1.35, scale: 0.001 },
      positionIterations: 10,
      velocityIterations: 8,
      constraintIterations: 4,
    });

    const wallThickness = 80;
    const wallOpts = {
      isStatic: true,
      restitution: 0.15,
      friction: 0.5,
      label: 'wall',
    };

    const leftWall = Bodies.rectangle(
      BOX_LEFT - wallThickness / 2,
      FIELD_HEIGHT / 2,
      wallThickness,
      FIELD_HEIGHT * 2,
      wallOpts
    );
    const rightWall = Bodies.rectangle(
      BOX_RIGHT + wallThickness / 2,
      FIELD_HEIGHT / 2,
      wallThickness,
      FIELD_HEIGHT * 2,
      wallOpts
    );
    const floor = Bodies.rectangle(
      FIELD_WIDTH / 2,
      BOX_BOTTOM + wallThickness / 2,
      FIELD_WIDTH * 2,
      wallThickness,
      wallOpts
    );

    World.add(this.engine.world, [leftWall, rightWall, floor]);

    const handlePairs = (event) => {
      if (this.state !== 'playing') return;
      for (const pair of event.pairs) {
        this._handleCollisionPair(pair);
      }
    };

    Events.on(this.engine, 'collisionStart', (event) => {
      if (this.state !== 'playing') return;
      for (const pair of event.pairs) {
        this._applyImpactSquash(pair);
        this._handleCollisionPair(pair);
      }
    });

    Events.on(this.engine, 'collisionActive', handlePairs);
  }

  _prepareInitialQueue() {
    this.currentTier = 0; // 最初の1個目は必ず「薄い丸餅」から始まる粋な演出
    this.nextTier = pickRandomSpawnTier();
    this.holdTier = null;
    this.hasSwappedThisTurn = false;
    this._clampAimX();
    this._emitHudUpdate();
  }

  setBestScore(best) {
    this.bestScore = Math.max(this.bestScore, best || 0);
  }

  setDiscoveredTiers(tiersArray) {
    if (Array.isArray(tiersArray)) {
      for (const t of tiersArray) {
        if (t >= 0 && t <= MAX_TIER) this.discoveredTiers.add(t);
      }
    }
  }

  setDarkTheme(isDark) {
    this.isDark = Boolean(isDark);
  }

  setInputPaused(paused) {
    this.inputPaused = Boolean(paused);
    if (this.inputPaused) {
      this.keysHeld.left = false;
      this.keysHeld.right = false;
      this._resetPointerState();
    }
  }

  _resetPointerState() {
    this.isDragging = false;
    this.activePointerId = null;
    this.activePointerType = null;
    this.pointerMoved = false;
    this.isCancelZone = false;
  }

  start() {
    if (!this.rafId) {
      this.lastFrameTime = performance.now();
      const loop = (now) => {
        this._tick(now);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }
  }

  destroy() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this._unbindInputs();
  }

  startNewGame() {
    const { World } = this.Matter;
    for (const b of this.mochiBodies) {
      World.remove(this.engine.world, b);
    }
    this.mochiBodies = [];
    this.effects.reset();
    this._resetPointerState();
    this.keysHeld.left = false;
    this.keysHeld.right = false;

    this.score = 0;
    this.kagamiCount = 0;
    this.mergeCount = 0;
    this.maxTierReached = 0;
    this.comboCount = 0;
    this.maxCombo = 1;
    this.dangerTimer = 0;
    this.nudgeCharges = 1;
    this.nudgeProgress = 0;
    this.nudgeAnimTime = 0;
    this.lastDropTime = 0;
    this.lastMergeTime = 0;
    this.aimX = FIELD_WIDTH / 2;
    this.targetAimX = FIELD_WIDTH / 2;

    this.state = 'playing';
    this._prepareInitialQueue();
    this.callbacks.onStateChange?.('playing');
    this._emitHudUpdate();
  }

  _clampAimX() {
    const { halfW } = getMochiHalfExtents(this.currentTier);
    const minX = BOX_LEFT + halfW + 4;
    const maxX = BOX_RIGHT - halfW - 4;
    this.targetAimX = Math.max(minX, Math.min(maxX, this.targetAimX));
    this.aimX = Math.max(minX, Math.min(maxX, this.aimX));
  }

  getAimNormalized() {
    const { halfW } = getMochiHalfExtents(this.currentTier);
    const minX = BOX_LEFT + halfW + 4;
    const maxX = BOX_RIGHT - halfW - 4;
    const span = maxX - minX;
    if (span <= 0) return 0.5;
    return Math.max(0, Math.min(1, (this.targetAimX - minX) / span));
  }

  setAimNormalized(norm01) {
    if (this.state !== 'playing' || this.inputPaused) return;
    const { halfW } = getMochiHalfExtents(this.currentTier);
    const minX = BOX_LEFT + halfW + 4;
    const maxX = BOX_RIGHT - halfW - 4;
    const clamped = Math.max(0, Math.min(1, norm01));
    this.targetAimX = minX + (maxX - minX) * clamped;
    this.aimX = this.targetAimX;
    this.callbacks.onAimChange?.(clamped);
  }

  setMoveInput(dir, active) {
    if (dir !== 'left' && dir !== 'right') return;
    const isPressed = Boolean(active);
    const wasPressed = this.keysHeld[dir];
    this.keysHeld[dir] = isPressed;
    if (isPressed && !wasPressed && this.state === 'playing' && !this.inputPaused) {
      this.targetAimX += dir === 'left' ? -10 : 10;
      this._clampAimX();
      this.callbacks.onAimChange?.(this.getAimNormalized());
    }
  }

  _canDropNow(now = performance.now()) {
    return (
      this.state === 'playing' &&
      this.currentTier !== null &&
      now - this.lastDropTime >= DROP_COOLDOWN_MS
    );
  }

  _createMochiBody(tier, x, y, options = {}) {
    const { Bodies } = this.Matter;
    const cfg = getMochiConfig(tier);
    const commonOpts = {
      density: cfg.density,
      restitution: cfg.restitution,
      friction: cfg.friction,
      frictionAir: cfg.frictionAir,
      slop: 0.015,
      label: `mochi_${cfg.id}`,
    };

    let body;
    if (cfg.shape === 'circle') {
      body = Bodies.circle(x, y, cfg.radius, commonOpts);
    } else {
      body = Bodies.rectangle(x, y, cfg.width, cfg.height, {
        ...commonOpts,
        chamfer: { radius: cfg.chamfer },
      });
    }

    body.mochiData = {
      tier,
      merged: false,
      createdAt: performance.now(),
      squash: options.initialSquash ?? 0,
      squashVel: options.initialSquashVel ?? 0,
    };

    return body;
  }

  dropCurrentMochi() {
    const now = performance.now();
    if (!this._canDropNow(now)) return false;

    const { World } = this.Matter;
    this._clampAimX();
    const tier = this.currentTier;
    const body = this._createMochiBody(tier, this.aimX, DROP_ORIGIN_Y, {
      initialSquash: -0.14,
      initialSquashVel: 1.6,
    });

    World.add(this.engine.world, body);
    this.mochiBodies.push(body);

    this.lastDropTime = now;
    this.currentTier = this.nextTier;
    this.nextTier = pickRandomSpawnTier();
    this.hasSwappedThisTurn = false;
    this._clampAimX();

    this.callbacks.onDrop?.(tier);
    this._emitHudUpdate();
    return true;
  }

  /**
   * とりおき小皿（Hold）交換：1投下につき1回まで
   */
  swapHold() {
    if (this.state !== 'playing' || this.hasSwappedThisTurn) return false;

    if (this.holdTier === null) {
      this.holdTier = this.currentTier;
      this.currentTier = this.nextTier;
      this.nextTier = pickRandomSpawnTier();
    } else {
      const temp = this.currentTier;
      this.currentTier = this.holdTier;
      this.holdTier = temp;
    }

    this.hasSwappedThisTurn = true;
    this._clampAimX();
    this.callbacks.onHoldSwap?.(this.currentTier, this.holdTier);
    this._emitHudUpdate();
    return true;
  }

  /**
   * トントン枡（Nudge）：器を軽く叩いて詰まりをほぐし連鎖を狙う
   */
  triggerNudge() {
    if (this.state !== 'playing' || this.nudgeCharges <= 0 || this.nudgeAnimTime > 0) return false;
    const { Body } = this.Matter;

    this.nudgeCharges -= 1;
    this.nudgeAnimTime = 0.28;
    this.effects.triggerShake(4.5, 0.22);

    for (const b of this.mochiBodies) {
      const jitterX = (Math.random() - 0.5) * 0.012 * b.mass;
      const liftY = -(0.042 + Math.random() * 0.018) * b.mass;
      Body.applyForce(b, b.position, { x: jitterX, y: liftY });
      b.mochiData.squashVel += 2.2;
    }

    this.effects.spawnPopup(
      FIELD_WIDTH / 2,
      BOX_BOTTOM - 46,
      'トントン！',
      '枡をゆすってほぐした',
      '#B66B2B',
      false
    );

    this.callbacks.onNudge?.();
    this._emitHudUpdate();
    return true;
  }

  _applyImpactSquash(pair) {
    const a = pair.bodyA;
    const b = pair.bodyB;
    const relVx = a.velocity.x - b.velocity.x;
    const relVy = a.velocity.y - b.velocity.y;
    const impactSpeed = Math.hypot(relVx, relVy);

    if (impactSpeed < 1.2) return;
    const impulse = Math.min(3.8, impactSpeed * 0.42);

    if (a.mochiData) {
      a.mochiData.squashVel += impulse;
    }
    if (b.mochiData) {
      b.mochiData.squashVel += impulse;
    }

    if (impactSpeed > 3.2 && (a.mochiData || b.mochiData)) {
      const mochiBody = a.mochiData ? a : b;
      const pos = pair.collision?.supports?.[0] || mochiBody.position;
      this.effects.spawnFlourPuff(pos.x, pos.y, 4);
      this.callbacks.onMochiImpact?.(impactSpeed, mochiBody.mochiData.tier);
    }
  }

  _handleCollisionPair(pair) {
    const a = pair.bodyA;
    const b = pair.bodyB;
    if (!a.mochiData || !b.mochiData) return;
    if (a.mochiData.merged || b.mochiData.merged) return;
    if (a.mochiData.tier !== b.mochiData.tier) return;

    const now = performance.now();
    if (now - a.mochiData.createdAt < MERGE_MIN_AGE_MS) return;
    if (now - b.mochiData.createdAt < MERGE_MIN_AGE_MS) return;

    a.mochiData.merged = true;
    b.mochiData.merged = true;

    const tier = a.mochiData.tier;
    const midX = (a.position.x + b.position.x) / 2;
    const midY = (a.position.y + b.position.y) / 2;

    const { World } = this.Matter;
    World.remove(this.engine.world, a);
    World.remove(this.engine.world, b);
    this.mochiBodies = this.mochiBodies.filter((item) => item !== a && item !== b);

    // 連鎖コンボ計算
    if (now - this.lastMergeTime <= COMBO_WINDOW_MS) {
      this.comboCount += 1;
    } else {
      this.comboCount = 1;
    }
    this.lastMergeTime = now;
    this.maxCombo = Math.max(this.maxCombo, this.comboCount);
    const multiplier = Math.min(3, 1 + (this.comboCount - 1) * 0.25);

    this.mergeCount += 1;
    if (this.nudgeCharges < NUDGE_MAX_CHARGES) {
      this.nudgeProgress += 1;
      if (this.nudgeProgress >= NUDGE_MERGES_PER_CHARGE) {
        this.nudgeProgress = 0;
        this.nudgeCharges += 1;
        this.callbacks.onNudgeCharged?.();
      }
    }

    // 最終段階（鏡餅同士の合体）→ 鏡開き昇華！
    if (tier === MAX_TIER) {
      const gained = Math.round(KAGAMI_CLEAR_BONUS * multiplier);
      this._addScore(gained);

      const cfg = getMochiConfig(MAX_TIER);
      this.effects.spawnMergeBurst(midX, midY, cfg, this.comboCount, false, true);
      this.effects.spawnGoldShower(FIELD_WIDTH, 55);
      this.effects.triggerShake(9, 0.35);
      this.effects.triggerHitstop(55);
      this.effects.spawnPopup(
        midX,
        midY - 12,
        `鏡開き +${gained.toLocaleString()}`,
        this.comboCount >= 2 ? `${this.comboCount}連鎖 ×${multiplier.toFixed(2)}` : '福をわかちあい昇華！',
        '#C84B31',
        true
      );

      this.callbacks.onKagamiClear?.(gained, this.comboCount);
      this._emitHudUpdate();
      return;
    }

    // 通常進化合体
    const nextTier = tier + 1;
    const nextCfg = getMochiConfig(nextTier);
    const ext = getMochiHalfExtents(nextTier);

    const safeX = Math.max(
      BOX_LEFT + ext.halfW + 4,
      Math.min(BOX_RIGHT - ext.halfW - 4, midX)
    );
    const safeY = Math.max(
      DANGER_LINE_Y - 10,
      Math.min(BOX_BOTTOM - ext.halfH - 3, midY)
    );

    const newBody = this._createMochiBody(nextTier, safeX, safeY, {
      initialSquash: -0.28,
      initialSquashVel: 3.6,
    });
    World.add(this.engine.world, newBody);
    this.mochiBodies.push(newBody);

    const gained = Math.round(nextCfg.score * multiplier);
    this._addScore(gained);
    this.maxTierReached = Math.max(this.maxTierReached, nextTier);

    const isFirstDiscovery = !this.discoveredTiers.has(nextTier);
    if (isFirstDiscovery) {
      this.discoveredTiers.add(nextTier);
    }

    const isKagami = nextTier === MAX_TIER;
    if (isKagami) {
      this.kagamiCount += 1;
      this.effects.spawnGoldShower(FIELD_WIDTH, 46);
      this.effects.triggerShake(8, 0.32);
      this.effects.triggerHitstop(50);
    } else if (nextTier >= 6) {
      this.effects.triggerHitstop(34);
    }

    this.effects.spawnMergeBurst(safeX, safeY, nextCfg, this.comboCount, isKagami, false);

    const subText =
      this.comboCount >= 2
        ? `${this.comboCount}連鎖 ×${multiplier.toFixed(2)}`
        : isKagami
          ? '祝・鏡餅完成！'
          : '';

    this.effects.spawnPopup(
      safeX,
      safeY - ext.halfH * 0.4,
      `+${gained.toLocaleString()}`,
      subText,
      isKagami ? '#C84B31' : '#8A4F1E',
      isKagami || this.comboCount >= 3
    );

    this.callbacks.onMerge?.({
      tier: nextTier,
      cfg: nextCfg,
      gained,
      combo: this.comboCount,
      isFirstDiscovery,
      isKagami,
    });

    this._emitHudUpdate();
  }

  _addScore(points) {
    this.score += points;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
  }

  _tick(now) {
    const rawDelta = Math.min(50, Math.max(0, now - this.lastFrameTime));
    this.lastFrameTime = now;
    const dtSec = rawDelta / 1000;

    // キーボード・モバイルボタン左右移動
    if (this.state === 'playing' && !this.inputPaused) {
      const moveSpeed = 310;
      const prevTarget = this.targetAimX;
      if (this.keysHeld.left) this.targetAimX -= moveSpeed * dtSec;
      if (this.keysHeld.right) this.targetAimX += moveSpeed * dtSec;
      this._clampAimX();
      this.aimX += (this.targetAimX - this.aimX) * Math.min(1, dtSec * 22);
      if (Math.abs(this.targetAimX - prevTarget) > 0.05) {
        this.callbacks.onAimChange?.(this.getAimNormalized());
      }
    }

    if (this.state === 'playing' && this.comboCount > 0 && now - this.lastMergeTime > COMBO_WINDOW_MS) {
      this.comboCount = 0;
      this._emitHudUpdate();
    }

    if (this.nudgeAnimTime > 0) {
      this.nudgeAnimTime = Math.max(0, this.nudgeAnimTime - dtSec);
    }

    // 物理ステップ（ヒットストップ中は一時的に溜めて気持ちよいタメを作る）
    const inHitstop = this.effects.consumeHitstop(rawDelta);
    if (!inHitstop && this.state === 'playing') {
      this.accumulator += rawDelta;
      while (this.accumulator >= FIXED_DT_MS) {
        this.Matter.Engine.update(this.engine, FIXED_DT_MS);
        this._updateSoftSprings(FIXED_DT_MS / 1000);
        this.accumulator -= FIXED_DT_MS;
      }
      this._checkOverflow(dtSec, now);
    } else if (!inHitstop && this.state !== 'playing') {
      this._updateSoftSprings(dtSec);
    }

    this.effects.update(dtSec);
    this._render(now / 1000, now);
  }

  _updateSoftSprings(dtSec) {
    const stiffness = 145;
    const damping = 12;
    for (const b of this.mochiBodies) {
      const m = b.mochiData;
      const force = -stiffness * m.squash - damping * m.squashVel;
      m.squashVel += force * dtSec;
      m.squash += m.squashVel * dtSec;
      if (Math.abs(m.squash) < 0.0005 && Math.abs(m.squashVel) < 0.0005) {
        m.squash = 0;
        m.squashVel = 0;
      }
    }
  }

  _checkOverflow(dtSec, now) {
    let anyAbove = false;
    for (const b of this.mochiBodies) {
      if (now - b.mochiData.createdAt < OVERFLOW_GRACE_MS) {
        b.mochiData.aboveDanger = false;
        continue;
      }
      if (b.bounds.min.y < DANGER_LINE_Y) {
        anyAbove = true;
        b.mochiData.aboveDanger = true;
      } else {
        b.mochiData.aboveDanger = false;
      }
    }

    if (anyAbove) {
      this.dangerTimer += dtSec;
      const ratio = this.dangerTimer / OVERFLOW_LIMIT_SEC;
      if (ratio > 0.3 && now / 1000 - this.lastWarnBeepSec > 0.72) {
        this.lastWarnBeepSec = now / 1000;
        this.callbacks.onDangerTick?.(ratio);
      }
      if (this.dangerTimer >= OVERFLOW_LIMIT_SEC) {
        this.state = 'gameover';
        this.callbacks.onGameOver?.({
          score: this.score,
          bestScore: this.bestScore,
          kagamiCount: this.kagamiCount,
          mergeCount: this.mergeCount,
          maxCombo: this.maxCombo,
          maxTierReached: this.maxTierReached,
        });
        this.callbacks.onStateChange?.('gameover');
        this._emitHudUpdate();
      }
    } else {
      this.dangerTimer = Math.max(0, this.dangerTimer - dtSec * 1.4);
    }
  }

  _render(timeSec, nowMs) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);

    const shake = this.effects.getShakeOffset();
    const nudgeOffsetY =
      this.nudgeAnimTime > 0
        ? -Math.sin((this.nudgeAnimTime / 0.28) * Math.PI) * 9
        : 0;

    ctx.save();
    ctx.translate(shake.x, shake.y);

    const dangerRatio = Math.min(1, this.dangerTimer / OVERFLOW_LIMIT_SEC);

    // 1. 枡の背景
    drawBoxBackdrop(ctx, this.isDark, timeSec, dangerRatio, nudgeOffsetY, OVERFLOW_LIMIT_SEC);

    // 2. 着地ガイド＆落下待機中のお餅
    const cooldownProgress = Math.min(1, (nowMs - this.lastDropTime) / DROP_COOLDOWN_MS);
    drawDropAimAndMochi(ctx, {
      aimX: this.aimX,
      currentTier: this.currentTier,
      bodies: this.mochiBodies,
      canDrop: this._canDropNow(nowMs),
      cooldownProgress,
      isPlaying: this.state === 'playing',
      isDark: this.isDark,
      timeSec,
      isDragging: this.isDragging,
      isCancelZone: this.isCancelZone,
    });

    // 3. 積み上がったお餅たち
    for (const body of this.mochiBodies) {
      const bodyDanger = body.mochiData.aboveDanger ? dangerRatio : 0;
      drawMochiBody(ctx, body, timeSec, bodyDanger);
    }

    // 4. 前面の木枠（檜の枡 / 黒漆の重箱）
    drawBoxForeground(ctx, this.isDark, nudgeOffsetY);

    // 5. パーティクル・波紋・スコアポップアップ
    this.effects.draw(ctx);

    ctx.restore();
  }

  _emitHudUpdate() {
    this.callbacks.onAimChange?.(this.getAimNormalized());
    this.callbacks.onHudUpdate?.({
      score: this.score,
      bestScore: this.bestScore,
      kagamiCount: this.kagamiCount,
      currentTier: this.currentTier,
      nextTier: this.nextTier,
      holdTier: this.holdTier,
      hasSwappedThisTurn: this.hasSwappedThisTurn,
      nudgeCharges: this.nudgeCharges,
      nudgeProgress: this.nudgeProgress,
      nudgeMaxPerCharge: NUDGE_MERGES_PER_CHARGE,
      nudgeMaxCharges: NUDGE_MAX_CHARGES,
      comboCount: this.comboCount,
      discoveredTiers: Array.from(this.discoveredTiers),
      state: this.state,
    });
  }

  _clientToFieldX(clientX) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width) return FIELD_WIDTH / 2;
    return ((clientX - rect.left) / rect.width) * FIELD_WIDTH;
  }

  _bindInputs() {
    this._onPointerDown = (e) => {
      if (this.state !== 'playing' || this.inputPaused) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.activePointerId !== null) return;

      this.callbacks.onUserInteract?.();
      this.activePointerId = e.pointerId;
      this.activePointerType = e.pointerType || 'mouse';
      this.pointerStartX = e.clientX;
      this.pointerStartY = e.clientY;
      this.pointerMoved = false;
      this.isCancelZone = false;
      this.isDragging = true;

      this.targetAimX = this._clientToFieldX(e.clientX);
      this._clampAimX();
      this.aimX = this.targetAimX;
      this.callbacks.onAimChange?.(this.getAimNormalized());
      try {
        this.canvas.setPointerCapture?.(e.pointerId);
      } catch {
        // 合成イベント等でキャプチャ不可の場合は無視
      }
    };

    this._onPointerMove = (e) => {
      if (this.state !== 'playing' || this.inputPaused) return;
      if (this.activePointerId === null) {
        if (e.pointerType === 'mouse') {
          this.targetAimX = this._clientToFieldX(e.clientX);
          this._clampAimX();
        }
        return;
      }
      if (e.pointerId !== this.activePointerId) return;

      if (
        !this.pointerMoved &&
        Math.hypot(e.clientX - this.pointerStartX, e.clientY - this.pointerStartY) >= 6
      ) {
        this.pointerMoved = true;
      }

      if (this.activePointerType === 'touch') {
        const rect = this.canvas.getBoundingClientRect();
        this.isCancelZone = e.clientY < rect.top - 12;
      } else {
        this.isCancelZone = false;
      }

      if (!this.isCancelZone) {
        this.targetAimX = this._clientToFieldX(e.clientX);
        this._clampAimX();
        this.aimX = this.targetAimX;
        this.callbacks.onAimChange?.(this.getAimNormalized());
      }
    };

    this._onPointerUp = (e) => {
      if (e.pointerId !== this.activePointerId) return;
      const wasCancel = this.isCancelZone;
      const hadMoved = this.pointerMoved;
      const pType = this.activePointerType || e.pointerType;

      this._resetPointerState();
      try {
        if (this.canvas.hasPointerCapture?.(e.pointerId)) {
          this.canvas.releasePointerCapture?.(e.pointerId);
        }
      } catch {
        // 無視
      }

      if (this.state !== 'playing' || this.inputPaused || wasCancel) return;

      if (!(pType === 'touch' && hadMoved)) {
        this.targetAimX = this._clientToFieldX(e.clientX);
        this._clampAimX();
        this.aimX = this.targetAimX;
      }
      this.dropCurrentMochi();
    };

    this._onPointerCancel = (e) => {
      if (e.pointerId === this.activePointerId) {
        this._resetPointerState();
      }
    };

    this._onTouchMove = (e) => {
      if (this.state === 'playing' && !this.inputPaused) {
        e.preventDefault();
      }
    };

    this._onKeyDown = (e) => {
      if (this.inputPaused) return;
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        this.keysHeld.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        this.keysHeld.right = true;
      } else if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'Enter') {
        if (this.state === 'playing') {
          e.preventDefault();
          this.dropCurrentMochi();
        }
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC') {
        if (e.repeat) return;
        if (this.state === 'playing') {
          e.preventDefault();
          this.swapHold();
        }
      } else if (e.code === 'KeyE') {
        if (e.repeat) return;
        if (this.state === 'playing') {
          e.preventDefault();
          this.triggerNudge();
        }
      } else if (e.code === 'KeyR') {
        if (e.repeat) return;
        if (this.state === 'playing' || this.state === 'gameover') {
          e.preventDefault();
          if (this.callbacks.onRequestRestart) {
            this.callbacks.onRequestRestart();
          } else {
            this.startNewGame();
          }
        }
      }
    };

    this._onKeyUp = (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        this.keysHeld.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        this.keysHeld.right = false;
      }
    };

    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', this._onPointerCancel);
    this.canvas.addEventListener('lostpointercapture', this._onPointerCancel);
    this.canvas.addEventListener('touchmove', this._onTouchMove, { passive: false });
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  _unbindInputs() {
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointercancel', this._onPointerCancel);
    this.canvas.removeEventListener('lostpointercapture', this._onPointerCancel);
    this.canvas.removeEventListener('touchmove', this._onTouchMove, { passive: false });
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
  }
}
