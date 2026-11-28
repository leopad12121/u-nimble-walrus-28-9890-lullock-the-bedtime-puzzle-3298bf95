// The night's own hum: a soft pad built from oscillators alone — no audio
// files, no network. Two low sines a fifth apart, a third voice an octave up
// breathing almost inaudibly, all through one low-pass filter and one master
// gain. The gain is the sound's volume, and it falls as the rings settle.
import { HUM_LOUDEST } from './settings.js';

export function createHum() {
  const hum = {
    context: null,
    master: null,
    started: false,
    /** The gain the pad is playing at right now (0 when it never started). */
    gain: 0,
  };

  /** Build the graph. Safe to call before any gesture; the context may sit suspended until one. */
  function ensure() {
    if (hum.context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      const context = new AudioContext();
      const master = context.createGain();
      master.gain.value = 0;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      filter.connect(master);
      master.connect(context.destination);
      const voices = [
        { type: 'sine', frequency: 98, level: 0.5 },
        { type: 'sine', frequency: 147, level: 0.32 },
        { type: 'sine', frequency: 196, level: 0.14 },
      ];
      for (const voice of voices) {
        const osc = context.createOscillator();
        osc.type = voice.type;
        osc.frequency.value = voice.frequency;
        const level = context.createGain();
        level.gain.value = voice.level;
        osc.connect(level);
        level.connect(filter);
        osc.start();
      }
      // A slow swell, one rise and fall a minute, so the pad never sits dead flat.
      const swell = context.createOscillator();
      swell.type = 'sine';
      swell.frequency.value = 1 / 60;
      const swellGain = context.createGain();
      swellGain.gain.value = 0.05;
      swell.connect(swellGain);
      swellGain.connect(master.gain);
      swell.start();
      hum.context = context;
      hum.master = master;
      return true;
    } catch {
      return false;
    }
  }

  /** Wake the pad after a gesture and let it fade up to its opening level. */
  function wake() {
    if (!ensure() || hum.started) return;
    hum.started = true;
    hum.context.resume();
    hum.master.gain.setTargetAtTime(HUM_LOUDEST, hum.context.currentTime, 1.2);
    hum.gain = HUM_LOUDEST;
  }

  /** Follow the puzzle's quieting: ease the master gain toward `level`. */
  function setLevel(level) {
    hum.gain = level;
    if (!hum.context || !hum.master) return;
    hum.master.gain.setTargetAtTime(level, hum.context.currentTime, 0.8);
  }

  return { ensure, wake, setLevel, state: hum };
}
