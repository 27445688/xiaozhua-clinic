type SoundName =
  | 'doorbell'
  | 'write'
  | 'lab'
  | 'tab'
  | 'stampOk'
  | 'stampBad'
  | 'coin'
  | 'alert'
  | 'fanfare';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(m: boolean): void {
    this.muted = m;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    ctx: AudioContext,
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    endFreq?: number,
  ): void {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  play(name: SoundName): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    switch (name) {
      case 'doorbell':
        this.tone(ctx, 784, 0, 0.22, 'triangle', 0.08);
        this.tone(ctx, 1046.5, 0.12, 0.32, 'triangle', 0.07);
        break;
      case 'write':
        this.tone(ctx, 520, 0, 0.06, 'sine', 0.04, 680);
        break;
      case 'lab':
        this.tone(ctx, 587, 0, 0.1, 'sine', 0.06);
        this.tone(ctx, 880, 0.08, 0.18, 'sine', 0.06);
        break;
      case 'tab':
        this.tone(ctx, 340, 0, 0.045, 'triangle', 0.035, 420);
        break;
      case 'stampOk':
        this.tone(ctx, 180, 0, 0.08, 'square', 0.05, 90);
        this.tone(ctx, 523.25, 0.07, 0.18, 'triangle', 0.07);
        this.tone(ctx, 659.25, 0.16, 0.26, 'triangle', 0.07);
        break;
      case 'stampBad':
        this.tone(ctx, 195, 0, 0.16, 'sawtooth', 0.05, 130);
        this.tone(ctx, 150, 0.14, 0.22, 'sawtooth', 0.045, 110);
        break;
      case 'coin':
        this.tone(ctx, 988, 0, 0.1, 'sine', 0.07);
        this.tone(ctx, 1318.5, 0.07, 0.22, 'sine', 0.07);
        break;
      case 'alert':
        this.tone(ctx, 440, 0, 0.12, 'triangle', 0.08, 390);
        this.tone(ctx, 440, 0.16, 0.14, 'triangle', 0.08, 370);
        break;
      case 'fanfare':
        this.tone(ctx, 523.25, 0, 0.15, 'triangle', 0.07);
        this.tone(ctx, 659.25, 0.12, 0.15, 'triangle', 0.07);
        this.tone(ctx, 783.99, 0.24, 0.18, 'triangle', 0.07);
        this.tone(ctx, 1046.5, 0.38, 0.35, 'triangle', 0.08);
        break;
    }
  }
}

export const sfx = new SoundEngine();
