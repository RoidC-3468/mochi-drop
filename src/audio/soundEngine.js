/**
 * 和風プロシージャル音響エンジン（Web Audio API）
 * 外部音声ファイル不要でゼロ遅延の和菓子・和楽器サウンドを合成する
 */
const RITSU_SCALE_HZ = [
  293.66, // D4 (薄い丸餅)
  329.63, // E4 (白玉)
  392.0,  // G4 (よもぎ餅)
  440.0,  // A4 (きなこ餅)
  493.88, // B4 (磯辺焼き)
  587.33, // D5 (桜餅)
  659.25, // E5 (いちご大福)
  783.99, // G5 (あんころ餅)
  880.0,  // A5 (紅白祝餅)
  1174.66 // D6 (鏡餅)
];

const BGM_NOTES_HZ = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.seEnabled = true;
    this.bgmEnabled = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.lastImpactTime = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setSeEnabled(enabled) {
    this.seEnabled = Boolean(enabled);
  }

  setBgmEnabled(enabled) {
    this.bgmEnabled = Boolean(enabled);
    if (this.bgmEnabled) {
      this.unlock();
      this._startBgmLoop();
    } else {
      this._stopBgmLoop();
    }
  }

  setPageHidden(hidden) {
    if (!this.ctx) return;
    if (hidden) {
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if ((this.bgmEnabled || this.seEnabled) && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _startBgmLoop() {
    if (this.bgmTimer) return;
    const pattern = [0, 2, 3, 5, 4, 2, 1, 3, 5, 7, 6, 4, 3, 2, 0, -1];
    const tick = () => {
      if (!this.bgmEnabled) return;
      const ctx = this.ctx;
      if (ctx && ctx.state === 'running') {
        const idx = pattern[this.bgmStep % pattern.length];
        this.bgmStep += 1;
        if (idx >= 0) {
          const freq = BGM_NOTES_HZ[idx];
          this._playKotoPluck(freq, 0.045, 1.35, true);
        }
      }
      this.bgmTimer = setTimeout(tick, 950 + Math.random() * 260);
    };
    this.bgmTimer = setTimeout(tick, 350);
  }

  _stopBgmLoop() {
    if (this.bgmTimer) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  _playKotoPluck(freq, volume = 0.16, duration = 0.55, gentle = false) {
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = gentle ? 'sine' : 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(gentle ? freq * 3 : freq * 4.5, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.2), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = gentle ? 0.18 : 0.28;

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.03);
    osc2.stop(now + duration + 0.03);
  }

  playDrop(tier = 0) {
    if (!this.seEnabled) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const baseFreq = 320 - tier * 18;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.58, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playImpact(speed = 4, tier = 0) {
    if (!this.seEnabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastImpactTime < 55) return;
    this.lastImpactTime = nowMs;

    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;

    const vol = Math.min(0.11, Math.max(0.02, (speed - 2.5) * 0.014));
    const baseFreq = Math.max(95, 220 - tier * 13);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 0.78, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playMerge(tier, combo = 1) {
    if (!this.seEnabled) return;
    const idx = Math.max(0, Math.min(RITSU_SCALE_HZ.length - 1, tier));
    const freq = RITSU_SCALE_HZ[idx] * (1 + Math.min(4, combo - 1) * 0.03);
    this._playKotoPluck(freq, 0.17, 0.48 + tier * 0.03);

    if (combo >= 2) {
      setTimeout(() => {
        if (!this.seEnabled) return;
        this._playKotoPluck(freq * 1.5, 0.11, 0.42);
      }, 55);
    }
  }

  playHoldSwap() {
    if (!this.seEnabled) return;
    this._playKotoPluck(740, 0.1, 0.22, true);
    setTimeout(() => {
      if (!this.seEnabled) return;
      this._playKotoPluck(987.77, 0.09, 0.25, true);
    }, 45);
  }

  playNudge() {
    if (!this.seEnabled) return;
    const tap = (delay, pitch) => {
      setTimeout(() => {
        if (!this.seEnabled) return;
        const ctx = this.unlock();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(pitch, now);
        osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + 0.08);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.1);
      }, delay);
    };
    tap(0, 220);
    tap(95, 250);
  }

  playDangerTick(ratio = 0.5) {
    if (!this.seEnabled) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420 + ratio * 180, now);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playKagamiFanfare(isClear = false) {
    if (!this.seEnabled) return;
    const notes = isClear
      ? [587.33, 659.25, 783.99, 880.0, 1174.66, 1567.98]
      : [440.0, 587.33, 659.25, 880.0, 1174.66];
    notes.forEach((hz, i) => {
      setTimeout(() => {
        if (!this.seEnabled) return;
        this._playKotoPluck(hz, 0.16, 0.85);
      }, i * 75);
    });

    // 柔らかな和太鼓の低音アクセント
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    const drum = ctx.createOscillator();
    const dGain = ctx.createGain();
    drum.type = 'sine';
    drum.frequency.setValueAtTime(125, now);
    drum.frequency.exponentialRampToValueAtTime(48, now + 0.45);
    dGain.gain.setValueAtTime(0.24, now);
    dGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    drum.connect(dGain);
    dGain.connect(this.masterGain);
    drum.start(now);
    drum.stop(now + 0.5);
  }

  playGameOver() {
    if (!this.seEnabled) return;
    const notes = [587.33, 493.88, 440.0, 293.66];
    notes.forEach((hz, i) => {
      setTimeout(() => {
        if (!this.seEnabled) return;
        this._playKotoPluck(hz, 0.13, 0.72);
      }, i * 140);
    });
  }
}
