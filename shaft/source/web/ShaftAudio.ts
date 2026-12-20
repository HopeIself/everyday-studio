import type { GameEvent } from '../assets/scripts/core/ShaftGame';

type AudioWindow = Window & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
};

/** Short mineral, air and radio cues. All samples are synthesized locally. */
export class ShaftAudio {
    private context: AudioContext | null = null;
    private output: GainNode | null = null;
    private grit: AudioBuffer | null = null;
    private enabled = true;
    private burstAt = -1;
    private voices = new Map<AudioScheduledSourceNode, GainNode>();

    unlock(): void {
        if (typeof window === 'undefined') return;
        try {
            if (!this.context || this.context.state === 'closed') {
                const host = window as AudioWindow;
                const Audio = host.AudioContext || host.webkitAudioContext;
                if (!Audio) return;
                const ctx = new Audio();
                this.context = ctx;
                this.output = ctx.createGain();
                this.output.gain.value = 0.68;
                this.output.connect(ctx.destination);
                this.grit = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.35), ctx.sampleRate);
                const samples = this.grit.getChannelData(0);
                let seed = 211;
                for (let i = 0; i < samples.length; i++) {
                    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
                    samples[i] = seed / 2147483648 - 1;
                }
            }
            if (this.context.state !== 'running') void this.context.resume().catch(() => {});
        } catch {
            // Visual and touch feedback also work on devices that omit Web Audio.
        }
    }

    setEnabled(enabled: boolean): void {
        this.enabled = enabled;
        if (!enabled) this.silence();
    }

    silence(): void {
        const ctx = this.context;
        if (!ctx) return;
        this.burstAt = -1;
        const now = ctx.currentTime;
        for (const [source, envelope] of this.voices) {
            envelope.gain.cancelScheduledValues(now);
            envelope.gain.setTargetAtTime(0, now, 0.003);
            source.stop(now + 0.015);
        }
    }

    play(event: GameEvent, combo: number): void {
        const ctx = this.context;
        if (!this.enabled || !ctx || ctx.state !== 'running' || this.voices.size > 36) return;
        const now = ctx.currentTime;
        switch (event.type) {
            case 'break': {
                // A burst emits its three individual fracture events in the
                // same step. The sequenced impact below already sounds them.
                if (now - this.burstAt < 0.08) return;
                const note = [587.33, 739.99, 880][Math.max(0, Math.min(2, combo - 1))];
                const wall = Math.hypot(event.x, event.y) > 0.58;
                const pitch = wall ? note * 0.96 : note;
                this.grains(now, wall ? 1530 : 4200, 0.076, wall ? 0.22 : 0.12);
                this.tone(now, pitch, pitch * 0.985, 0.17, 0.16);
                this.tone(now + 0.009, pitch * 2.71, pitch * 2.66, 0.11, 0.055);
                if (wall) this.tone(now, 142, 83, 0.13, 0.12, 'triangle');
                break;
            }
            case 'burst':
                this.burstAt = now;
                this.grains(now, 3400, 0.07, 0.23);
                this.tone(now, 440, 230, 0.075, 0.18, 'triangle');
                this.grains(now + 0.085, 2650, 0.085, 0.25);
                this.tone(now + 0.085, 380, 180, 0.09, 0.2, 'triangle');
                this.grains(now + 0.19, 1320, 0.24, 0.27);
                this.tone(now + 0.19, 172, 48, 0.43, 0.32, 'triangle');
                this.tone(now + 0.21, 472, 430, 0.34, 0.075);
                break;
            case 'ready':
                this.tone(now + 0.055, 1108.73, 1108.73, 0.18, 0.085);
                this.tone(now + 0.125, 1318.51, 1318.51, 0.28, 0.09);
                break;
            case 'shot':
                this.tone(now, 1420, 470, 0.085, 0.12);
                if (event.gateId) {
                    this.grains(now + 0.065, 2700, 0.047, 0.15);
                    this.tone(now + 0.072, 760, 805, 0.18, 0.11, 'triangle');
                }
                break;
            case 'miss':
                this.grains(now, 1700, 0.125, 0.095);
                break;
            case 'hit':
                this.grains(now, 730, 0.18, 0.34);
                this.tone(now, 119, 47, 0.26, 0.31, 'triangle');
                break;
            case 'net':
                this.tone(now, 177, 113, 0.11, 0.16, 'triangle');
                this.tone(now + 0.10, 121, 283, 0.19, 0.13);
                break;
            case 'record':
                this.grains(now, 2200, 0.09, 0.09);
                this.tone(now + 0.065, 698.46, 698.46, 0.12, 0.075);
                this.tone(now + 0.22, 1046.5, 1046.5, 0.22, 0.085);
                break;
            case 'station':
                this.tone(now, 440, 440, 0.18, 0.13);
                this.tone(now + 0.14, 554.37, 554.37, 0.20, 0.14);
                this.tone(now + 0.31, 659.25, 659.25, 0.41, 0.14);
                this.tone(now + 0.31, 329.63, 329.63, 0.44, 0.095);
                break;
        }
    }

    private tone(at: number, fromHz: number, toHz: number, duration: number, volume: number,
                 type: OscillatorType = 'sine'): void {
        const ctx = this.context!;
        const source = ctx.createOscillator();
        source.type = type;
        source.frequency.setValueAtTime(fromHz, at);
        source.frequency.exponentialRampToValueAtTime(toHz, at + duration);
        this.voice(source, at, duration, volume);
    }

    private grains(at: number, hz: number, duration: number, volume: number): void {
        if (!this.grit) return;
        const ctx = this.context!;
        const source = ctx.createBufferSource();
        source.buffer = this.grit;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 0.72;
        filter.frequency.setValueAtTime(hz, at);
        filter.frequency.exponentialRampToValueAtTime(hz * 0.52, at + duration);
        this.voice(source, at, duration, volume, filter);
    }

    private voice(source: AudioScheduledSourceNode, at: number, duration: number, volume: number,
                  filter?: BiquadFilterNode): void {
        const envelope = this.context!.createGain();
        envelope.gain.setValueAtTime(0.0001, at);
        envelope.gain.exponentialRampToValueAtTime(volume, at + 0.004);
        envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration);
        if (filter) source.connect(filter).connect(envelope);
        else source.connect(envelope);
        envelope.connect(this.output!);
        this.voices.set(source, envelope);
        source.onended = () => {
            this.voices.delete(source);
            source.disconnect();
            filter?.disconnect();
            envelope.disconnect();
        };
        source.start(at);
        source.stop(at + duration + 0.006);
    }
}
