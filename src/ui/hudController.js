import { MOCHI_TIERS, getMochiConfig } from '../game/mochiConfig.js';
import { renderMochiIcon } from '../game/mochiRenderer.js';
import { ICONS } from './icons.js';

export class HudController {
  constructor(handlers) {
    this.handlers = handlers;

    this.el = {
      scoreValue: document.getElementById('score-value'),
      bestValue: document.getElementById('best-value'),
      kagamiValue: document.getElementById('kagami-value'),
      comboBadge: document.getElementById('combo-badge'),
      comboText: document.getElementById('combo-text'),
      discoveredCount: document.getElementById('discovered-count'),
      evolutionList: document.getElementById('evolution-list'),
      evolutionDetail: document.getElementById('evolution-detail'),
      nextCanvas: document.getElementById('next-canvas'),
      nextName: document.getElementById('next-name'),
      holdCanvas: document.getElementById('hold-canvas'),
      holdEmptyLabel: document.getElementById('hold-empty-label'),
      holdName: document.getElementById('hold-name'),
      btnHold: document.getElementById('btn-hold'),
      nudgePips: document.getElementById('nudge-pips'),
      nudgeMeterFill: document.getElementById('nudge-meter-fill'),
      nudgeCountText: document.getElementById('nudge-count-text'),
      btnNudge: document.getElementById('btn-nudge'),
      btnTheme: document.getElementById('btn-theme'),
      iconTheme: document.getElementById('icon-theme'),
      labelTheme: document.getElementById('label-theme'),
      btnSe: document.getElementById('btn-se'),
      iconSe: document.getElementById('icon-se'),
      labelSe: document.getElementById('label-se'),
      btnBgm: document.getElementById('btn-bgm'),
      iconBgm: document.getElementById('icon-bgm'),
      labelBgm: document.getElementById('label-bgm'),
      btnHelp: document.getElementById('btn-help'),
      iconHelp: document.getElementById('icon-help'),
      btnRestart: document.getElementById('btn-restart'),
      iconRestart: document.getElementById('icon-restart'),
      titleOverlay: document.getElementById('title-overlay'),
      titleKagamiIcon: document.getElementById('title-kagami-icon'),
      btnStart: document.getElementById('btn-start'),
      btnTitleHelp: document.getElementById('btn-title-help'),
      gameoverOverlay: document.getElementById('gameover-overlay'),
      newRecordPill: document.getElementById('new-record-pill'),
      resultScore: document.getElementById('result-score'),
      resultBest: document.getElementById('result-best'),
      resultKagami: document.getElementById('result-kagami'),
      resultCombo: document.getElementById('result-combo'),
      resultMaxIcon: document.getElementById('result-max-icon'),
      resultMaxName: document.getElementById('result-max-name'),
      btnRetry: document.getElementById('btn-retry'),
      btnShareX: document.getElementById('btn-share-x'),
      btnGameoverHelp: document.getElementById('btn-gameover-help'),
      helpModal: document.getElementById('help-modal'),
      btnCloseHelp: document.getElementById('btn-close-help'),
      guideGrid: document.getElementById('guide-grid'),
      stageToast: document.getElementById('stage-toast'),
      stageToastBadge: document.getElementById('stage-toast-badge'),
      stageToastText: document.getElementById('stage-toast-text'),
      btnMoveLeft: document.getElementById('btn-move-left'),
      btnMoveRight: document.getElementById('btn-move-right'),
      mobileSlider: document.getElementById('mobile-slider'),
      mobileSliderThumb: document.getElementById('mobile-slider-thumb'),
      btnMobileDrop: document.getElementById('btn-mobile-drop'),
    };

    this.displayedScore = 0;
    this.targetScore = 0;
    this.scoreAnimRaf = null;
    this.selectedTier = 0;
    this.toastTimer = null;
    this.lastNextTier = null;
    this.lastHoldTier = undefined;
    this.lastMaxTierReached = 0;
    this.lastSummary = null;
    this.evoRows = [];
    this.evoCanvases = [];
    this.guideCanvases = [];

    this._initStaticUi();
    this._bindEvents();
  }

  _initStaticUi() {
    renderMochiIcon(this.el.titleKagamiIcon, MOCHI_TIERS.length - 1);
    this.el.iconHelp.innerHTML = ICONS.book;
    if (this.el.iconRestart) {
      this.el.iconRestart.innerHTML = ICONS.restart;
    }

    // 進化順リスト（全10段階）
    this.el.evolutionList.innerHTML = '';
    this.evoCanvases = [];
    this.evoRows = MOCHI_TIERS.map((cfg) => {
      const li = document.createElement('li');
      li.className = 'evo-item';
      li.dataset.tier = String(cfg.tier);

      const icon = document.createElement('canvas');
      icon.className = 'evo-icon';
      icon.width = 28;
      icon.height = 28;

      const meta = document.createElement('div');
      meta.className = 'evo-meta';
      meta.innerHTML = `<span class="evo-step">${cfg.tier + 1}段階</span><span class="evo-name">${cfg.name}</span>`;

      li.appendChild(icon);
      li.appendChild(meta);
      li.addEventListener('click', () => {
        this.selectedTier = cfg.tier;
        this._renderEvolutionDetail(cfg.tier);
        this._refreshEvoSelection();
      });

      this.el.evolutionList.appendChild(li);
      renderMochiIcon(icon, cfg.tier);
      this.evoCanvases.push(icon);
      return li;
    });

    this._renderEvolutionDetail(0);

    // 遊び方モーダル内のお餅図鑑
    this.el.guideGrid.innerHTML = '';
    this.guideCanvases = [];
    for (const cfg of MOCHI_TIERS) {
      const card = document.createElement('div');
      card.className = 'guide-card';
      const c = document.createElement('canvas');
      c.width = 48;
      c.height = 48;
      const info = document.createElement('div');
      info.innerHTML = `
        <div class="guide-card-title">
          <span>${cfg.tier + 1}. ${cfg.name}</span>
          <span class="guide-card-score">+${cfg.score}点</span>
        </div>
        <p class="guide-card-desc">${cfg.tagline}</p>
      `;
      card.appendChild(c);
      card.appendChild(info);
      this.el.guideGrid.appendChild(card);
      renderMochiIcon(c, cfg.tier);
      this.guideCanvases.push(c);
    }
  }

  _bindEvents() {
    this.el.btnStart.addEventListener('click', () => this.handlers.onStart?.());
    this.el.btnRetry.addEventListener('click', () => this.handlers.onStart?.());
    this.el.btnShareX?.addEventListener('click', () => this._shareResultToX());
    this.el.btnRestart.addEventListener('click', () => this.handlers.onStart?.());
    this.el.btnHold.addEventListener('click', () => this.handlers.onHold?.());
    this.el.btnNudge.addEventListener('click', () => this.handlers.onNudge?.());
    this.el.btnTheme.addEventListener('click', () => this.handlers.onToggleTheme?.());
    this.el.btnSe.addEventListener('click', () => this.handlers.onToggleSe?.());
    this.el.btnBgm.addEventListener('click', () => this.handlers.onToggleBgm?.());

    const openHelp = () => {
      this.el.helpModal.classList.remove('hidden');
      this.handlers.onHelpToggle?.(true);
      this.refreshIcons();
    };
    const closeHelp = () => {
      if (this.el.helpModal.classList.contains('hidden')) return;
      this.el.helpModal.classList.add('hidden');
      this.handlers.onHelpToggle?.(false);
    };
    this.el.btnHelp.addEventListener('click', openHelp);
    this.el.btnTitleHelp.addEventListener('click', openHelp);
    this.el.btnGameoverHelp.addEventListener('click', openHelp);
    this.el.btnCloseHelp.addEventListener('click', closeHelp);
    this.el.helpModal.addEventListener('click', (e) => {
      if (e.target === this.el.helpModal) closeHelp();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && !this.el.helpModal.classList.contains('hidden')) {
        e.preventDefault();
        closeHelp();
      }
    });

    this._bindMobilePad();
  }

  _bindMobilePad() {
    const bindDirButton = (btn, dir) => {
      if (!btn) return;
      let activePid = null;
      const release = (e) => {
        if (activePid !== null && e && e.pointerId !== undefined && e.pointerId !== activePid) return;
        activePid = null;
        btn.classList.remove('is-pressed');
        this.handlers.onMoveInput?.(dir, false);
      };
      btn.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        activePid = e.pointerId;
        btn.classList.add('is-pressed');
        try {
          btn.setPointerCapture?.(e.pointerId);
        } catch {
          // 無視
        }
        this.handlers.onMoveInput?.(dir, true);
      });
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
    };

    bindDirButton(this.el.btnMoveLeft, 'left');
    bindDirButton(this.el.btnMoveRight, 'right');

    const slider = this.el.mobileSlider;
    if (slider) {
      let sliderPid = null;
      const updateFromClientX = (clientX) => {
        const rect = slider.getBoundingClientRect();
        const pad = 16;
        const usable = Math.max(1, rect.width - pad * 2);
        const norm = Math.max(0, Math.min(1, (clientX - (rect.left + pad)) / usable));
        this.setSliderNormalized(norm);
        this.handlers.onSliderAim?.(norm);
      };
      const endSlide = (e) => {
        if (sliderPid !== null && e && e.pointerId !== undefined && e.pointerId !== sliderPid) return;
        sliderPid = null;
        slider.classList.remove('is-active');
      };

      slider.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        sliderPid = e.pointerId;
        slider.classList.add('is-active');
        try {
          slider.setPointerCapture?.(e.pointerId);
        } catch {
          // 無視
        }
        updateFromClientX(e.clientX);
      });
      slider.addEventListener('pointermove', (e) => {
        if (sliderPid === null || e.pointerId !== sliderPid) return;
        updateFromClientX(e.clientX);
      });
      slider.addEventListener('pointerup', endSlide);
      slider.addEventListener('pointercancel', endSlide);
      slider.addEventListener('lostpointercapture', endSlide);
    }

    this.el.btnMobileDrop?.addEventListener('click', () => {
      this.handlers.onMobileDrop?.();
    });
  }

  setSliderNormalized(norm01) {
    const clamped = Math.max(0, Math.min(1, norm01));
    if (this.el.mobileSliderThumb) {
      this.el.mobileSliderThumb.style.left = `calc(16px + (100% - 32px) * ${clamped})`;
    }
    if (this.el.mobileSlider) {
      this.el.mobileSlider.setAttribute('aria-valuenow', String(Math.round(clamped * 100)));
    }
  }

  refreshIcons() {
    renderMochiIcon(this.el.titleKagamiIcon, MOCHI_TIERS.length - 1);
    if (this.lastNextTier !== null) {
      renderMochiIcon(this.el.nextCanvas, this.lastNextTier);
    }
    if (this.lastHoldTier !== null && this.lastHoldTier !== undefined) {
      renderMochiIcon(this.el.holdCanvas, this.lastHoldTier);
    }
    if (!this.el.gameoverOverlay.classList.contains('hidden')) {
      renderMochiIcon(this.el.resultMaxIcon, this.lastMaxTierReached);
    }
    this.evoCanvases.forEach((c, idx) => renderMochiIcon(c, idx));
    if (!this.el.helpModal.classList.contains('hidden')) {
      this.guideCanvases.forEach((c, idx) => renderMochiIcon(c, idx));
    }
  }

  _renderEvolutionDetail(tier) {
    const cfg = getMochiConfig(tier);
    this.el.evolutionDetail.textContent = `${cfg.name}（${cfg.score}点）：${cfg.tagline}`;
  }

  _refreshEvoSelection() {
    this.evoRows.forEach((row, idx) => {
      row.classList.toggle('selected-tier', idx === this.selectedTier);
    });
  }

  _animateScoreTo(target) {
    this.targetScore = target;
    if (this.scoreAnimRaf) return;
    const step = () => {
      const diff = this.targetScore - this.displayedScore;
      if (Math.abs(diff) < 1) {
        this.displayedScore = this.targetScore;
        this.el.scoreValue.textContent = Math.round(this.displayedScore).toLocaleString();
        this.scoreAnimRaf = null;
        return;
      }
      this.displayedScore += diff * 0.24;
      this.el.scoreValue.textContent = Math.round(this.displayedScore).toLocaleString();
      this.scoreAnimRaf = requestAnimationFrame(step);
    };
    this.scoreAnimRaf = requestAnimationFrame(step);
  }

  updateHud(snapshot) {
    if (snapshot.score === 0) {
      this.displayedScore = 0;
      this.targetScore = 0;
      this.el.scoreValue.textContent = '0';
    } else {
      this._animateScoreTo(snapshot.score);
    }

    this.el.bestValue.textContent = snapshot.bestScore.toLocaleString();
    this.el.kagamiValue.textContent = String(snapshot.kagamiCount);

    // 連鎖バッジ
    if (snapshot.comboCount >= 2) {
      const mult = Math.min(3, 1 + (snapshot.comboCount - 1) * 0.25).toFixed(2);
      this.el.comboText.textContent = `${snapshot.comboCount}連鎖 ×${mult}`;
      this.el.comboBadge.classList.remove('hidden');
    } else {
      this.el.comboBadge.classList.add('hidden');
    }

    // つぎのお餅
    if (snapshot.nextTier !== this.lastNextTier) {
      this.lastNextTier = snapshot.nextTier;
      renderMochiIcon(this.el.nextCanvas, snapshot.nextTier);
      this.el.nextName.textContent = getMochiConfig(snapshot.nextTier).name;
    }

    // とりおき小皿
    if (snapshot.holdTier !== this.lastHoldTier) {
      this.lastHoldTier = snapshot.holdTier;
      if (snapshot.holdTier === null) {
        const ctx = this.el.holdCanvas.getContext('2d');
        ctx.clearRect(0, 0, this.el.holdCanvas.width, this.el.holdCanvas.height);
        this.el.holdEmptyLabel.classList.remove('hidden');
        this.el.holdName.textContent = '空き';
        this.el.holdName.classList.add('muted');
      } else {
        this.el.holdEmptyLabel.classList.add('hidden');
        renderMochiIcon(this.el.holdCanvas, snapshot.holdTier);
        this.el.holdName.textContent = getMochiConfig(snapshot.holdTier).name;
        this.el.holdName.classList.remove('muted');
      }
    }
    this.el.btnHold.disabled = snapshot.state !== 'playing' || snapshot.hasSwappedThisTurn;
    if (this.el.btnMobileDrop) {
      this.el.btnMobileDrop.disabled = snapshot.state !== 'playing';
    }
    if (this.el.btnMoveLeft) {
      this.el.btnMoveLeft.disabled = snapshot.state !== 'playing';
    }
    if (this.el.btnMoveRight) {
      this.el.btnMoveRight.disabled = snapshot.state !== 'playing';
    }
    if (this.el.mobileSlider) {
      this.el.mobileSlider.classList.toggle('is-disabled', snapshot.state !== 'playing');
    }

    // トントン枡
    this.el.nudgeCountText.textContent = String(snapshot.nudgeCharges);
    this.el.btnNudge.disabled = snapshot.state !== 'playing' || snapshot.nudgeCharges <= 0;

    this.el.nudgePips.innerHTML = '';
    for (let i = 0; i < snapshot.nudgeMaxCharges; i++) {
      const pip = document.createElement('span');
      pip.className = `nudge-pip${i < snapshot.nudgeCharges ? ' filled' : ''}`;
      this.el.nudgePips.appendChild(pip);
    }
    const meterPct =
      snapshot.nudgeCharges >= snapshot.nudgeMaxCharges
        ? 100
        : Math.round((snapshot.nudgeProgress / snapshot.nudgeMaxPerCharge) * 100);
    this.el.nudgeMeterFill.style.width = `${meterPct}%`;

    // 進化順ハイライトと発見数
    const discovered = new Set(snapshot.discoveredTiers);
    this.el.discoveredCount.textContent = `${discovered.size} / ${MOCHI_TIERS.length}`;
    this.evoRows.forEach((row, idx) => {
      row.classList.toggle('active-tier', idx === snapshot.currentTier && snapshot.state === 'playing');
      row.classList.toggle('undiscovered', !discovered.has(idx));
    });
  }

  setStateOverlay(state, summary = null, wasNewBest = false) {
    this.el.titleOverlay.classList.toggle('hidden', state !== 'title');
    this.el.gameoverOverlay.classList.toggle('hidden', state !== 'gameover');

    if (state === 'gameover' && summary) {
      this.lastSummary = summary;
      this.lastMaxTierReached = summary.maxTierReached;
      this.el.resultScore.textContent = summary.score.toLocaleString();
      this.el.resultBest.textContent = summary.bestScore.toLocaleString();
      this.el.resultKagami.textContent = `${summary.kagamiCount}個`;
      this.el.resultCombo.textContent = `${summary.maxCombo}連鎖`;
      this.el.newRecordPill.classList.toggle('hidden', !wasNewBest);
      renderMochiIcon(this.el.resultMaxIcon, summary.maxTierReached);
      this.el.resultMaxName.textContent = getMochiConfig(summary.maxTierReached).name;
    }
  }

  _shareResultToX() {
    const s = this.lastSummary;
    if (!s) return;
    const maxName = getMochiConfig(s.maxTierReached).name;
    const kagamiText = s.kagamiCount > 0 ? `・鏡餅 ${s.kagamiCount}個完成！` : '';
    const text =
      `お餅落ちゲー「もちかさね」で ${s.score.toLocaleString()}点 獲得！\n` +
      `到達：${maxName}（最大${s.maxCombo}連鎖${kagamiText}）\n` +
      `#もちかさね #お餅ゲーム`;
    const params = new URLSearchParams({ text });
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      params.set('url', window.location.href.split('#')[0]);
    }
    window.open(`https://x.com/intent/tweet?${params.toString()}`, '_blank', 'noopener,noreferrer');
  }

  showToast(badge, text, durationMs = 2400) {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.el.stageToastBadge.textContent = badge;
    this.el.stageToastText.textContent = text;
    this.el.stageToast.classList.remove('hidden');
    this.toastTimer = setTimeout(() => {
      this.el.stageToast.classList.add('hidden');
    }, durationMs);
  }

  updateThemeButton(isDark) {
    document.body.classList.toggle('theme-dark', isDark);
    this.el.iconTheme.innerHTML = isDark ? ICONS.sun : ICONS.moon;
    this.el.labelTheme.textContent = isDark ? '昼の和紙' : '夜の漆器';
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? '#151110' : '#f5ede0');
    }
  }

  updateAudioButtons(seEnabled, bgmEnabled) {
    this.el.iconSe.innerHTML = seEnabled ? ICONS.volumeOn : ICONS.volumeOff;
    this.el.labelSe.textContent = seEnabled ? '効果音 ON' : '効果音 OFF';
    this.el.btnSe.classList.toggle('active', seEnabled);

    this.el.iconBgm.innerHTML = ICONS.music;
    this.el.labelBgm.textContent = bgmEnabled ? 'BGM ON' : 'BGM OFF';
    this.el.btnBgm.classList.toggle('active', bgmEnabled);
  }
}
