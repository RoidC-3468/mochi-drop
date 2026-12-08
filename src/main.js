import { MochiGame } from './game/mochiGame.js';
import { SoundEngine } from './audio/soundEngine.js';
import { HudController } from './ui/hudController.js';

const STORAGE_KEY = 'mochikasane_save_v1';

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

function savePrefs(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ストレージ無効環境では無視
  }
}

function bootstrap() {
  const prefs = loadPrefs();
  let isDark = Boolean(prefs.isDark);
  let seEnabled = prefs.seEnabled !== undefined ? Boolean(prefs.seEnabled) : true;
  let bgmEnabled = Boolean(prefs.bgmEnabled);
  let bestScore = Number(prefs.bestScore) || 0;
  let discovered = Array.isArray(prefs.discovered) ? prefs.discovered : [0, 1, 2, 3];
  let previousBestAtRunStart = bestScore;

  const sound = new SoundEngine();
  sound.setSeEnabled(seEnabled);

  const canvas = document.getElementById('game-canvas');
  let game = null;
  let hud = null;

  const persist = (extra = {}) => {
    savePrefs({
      isDark,
      seEnabled,
      bgmEnabled,
      bestScore,
      discovered,
      ...extra,
    });
  };

  const startRun = () => {
    sound.unlock();
    if (bgmEnabled) sound.setBgmEnabled(true);
    previousBestAtRunStart = bestScore;
    game.startNewGame();
  };

  hud = new HudController({
    onStart: startRun,
    onHold: () => {
      sound.unlock();
      game.swapHold();
    },
    onNudge: () => {
      sound.unlock();
      game.triggerNudge();
    },
    onToggleTheme: () => {
      isDark = !isDark;
      game.setDarkTheme(isDark);
      hud.updateThemeButton(isDark);
      persist();
    },
    onToggleSe: () => {
      seEnabled = !seEnabled;
      sound.unlock();
      sound.setSeEnabled(seEnabled);
      hud.updateAudioButtons(seEnabled, bgmEnabled);
      persist();
    },
    onToggleBgm: () => {
      bgmEnabled = !bgmEnabled;
      sound.setBgmEnabled(bgmEnabled);
      hud.updateAudioButtons(seEnabled, bgmEnabled);
      persist();
    },
    onHelpToggle: (isOpen) => {
      game?.setInputPaused(isOpen);
    },
  });

  game = new MochiGame(canvas, {
    onUserInteract: () => {
      sound.unlock();
    },
    onRequestRestart: startRun,
    onHudUpdate: (snapshot) => {
      hud.updateHud(snapshot);
      if (snapshot.bestScore > bestScore) {
        bestScore = snapshot.bestScore;
      }
      discovered = snapshot.discoveredTiers;
    },
    onStateChange: (state) => {
      if (state !== 'gameover') {
        hud.setStateOverlay(state);
      }
    },
    onDrop: (tier) => {
      sound.playDrop(tier);
    },
    onMochiImpact: (speed, tier) => {
      sound.playImpact(speed, tier);
    },
    onMerge: ({ cfg, combo, isFirstDiscovery, isKagami }) => {
      if (isKagami) {
        sound.playKagamiFanfare(false);
        hud.showToast('祝', '鏡餅が完成しました！', 3000);
      } else {
        sound.playMerge(cfg.tier, combo);
        if (isFirstDiscovery) {
          hud.showToast('初登場', `${cfg.name} が誕生！`, 2300);
        }
      }
      persist();
    },
    onKagamiClear: (gained) => {
      sound.playKagamiFanfare(true);
      hud.showToast('鏡開き', `鏡餅同士が昇華し +${gained.toLocaleString()}点！`, 3200);
      persist();
    },
    onHoldSwap: () => {
      sound.playHoldSwap();
    },
    onNudge: () => {
      sound.playNudge();
    },
    onNudgeCharged: () => {
      hud.showToast('準備完了', 'トントン枡が1回分たまりました', 2000);
    },
    onDangerTick: (ratio) => {
      sound.playDangerTick(ratio);
    },
    onGameOver: (summary) => {
      sound.playGameOver();
      const wasNewBest = summary.score > 0 && summary.score > previousBestAtRunStart;
      bestScore = Math.max(bestScore, summary.bestScore);
      persist();
      hud.setStateOverlay('gameover', summary, wasNewBest);
    },
  });

  game.setBestScore(bestScore);
  game.setDiscoveredTiers(discovered);
  game.setDarkTheme(isDark);
  hud.updateThemeButton(isDark);
  hud.updateAudioButtons(seEnabled, bgmEnabled);
  hud.setStateOverlay('title');

  // 初期状態で現在の見た目とHUDを同期
  game._emitHudUpdate();
  game.start();

  document.addEventListener('visibilitychange', () => {
    sound.setPageHidden(document.hidden);
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      hud.refreshIcons();
    }, 150);
  });
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
