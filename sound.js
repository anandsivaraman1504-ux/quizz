// ENERGY CONNEXION — Broadcast TV Quiz Sound Engine (Web Audio API)
// Studio-grade multi-voice synthesis with DynamicsCompressor — 100% offline.

(function () {
  let ctx = null;
  let masterGain = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-14, ctx.currentTime);
      comp.knee.setValueAtTime(18, ctx.currentTime);
      comp.ratio.setValueAtTime(6, ctx.currentTime);
      comp.attack.setValueAtTime(0.003, ctx.currentTime);
      comp.release.setValueAtTime(0.18, ctx.currentTime);

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.9, ctx.currentTime);
      masterGain.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  // Auto-unlock Web Audio on first user interaction anywhere on the page
  ["pointerdown", "keydown"].forEach((evt) => {
    window.addEventListener(evt, () => {
      if (!muted) ensureCtx();
    }, { passive: true });
  });

  function outNode() {
    return masterGain || ctx.destination;
  }

  function tone(freq, dur, type = "sine", vol = 0.25, delay = 0, slideTo = null, attack = 0.012) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + Math.min(attack, dur * 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(outNode());
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  // Rich chord helper
  function chord(freqs, dur, type = "triangle", vol = 0.16, delay = 0) {
    freqs.forEach((f) => tone(f, dur, type, vol, delay));
  }

  // Filtered noise burst (whooshes, claps, drumrolls, electric sizzle)
  function noise(dur = 0.2, vol = 0.16, delay = 0, filterType = "bandpass", freqStart = 1200, freqEnd = null, q = 1.2) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((Math.PI * i) / len); // smooth swell-fade
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(freqStart, now);
    if (freqEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(outNode());
    src.start(now);
  }

  const teamFreqs = [440, 493.88, 554.37, 622.25, 698.46, 783.99];

  window.SFX = {
    isMuted: () => muted,
    setMuted: (m) => { muted = !!m; },
    toggleMute: () => {
      muted = !muted;
      if (!muted) ensureCtx();
      return muted;
    },

    // Quick speaker / audio check chime
    soundCheck() {
      tone(523.25, 0.16, "triangle", 0.3, 0);
      tone(659.25, 0.16, "triangle", 0.3, 0.1);
      tone(783.99, 0.28, "triangle", 0.34, 0.2);
      tone(1046.5, 0.42, "sine", 0.28, 0.3);
    },

    // Energetic prime-time TV show theme sting
    intro() {
      // Bass punch
      tone(130.81, 0.22, "sawtooth", 0.28, 0, 65);
      tone(130.81, 0.45, "triangle", 0.3, 0.42);
      // Rising brassy arpeggio
      const arp = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
      arp.forEach((n, i) => {
        tone(n, 0.26, "sawtooth", 0.14, i * 0.065);
        tone(n, 0.3, "triangle", 0.22, i * 0.065);
      });
      // Finale chord hit + shimmer
      chord([523.25, 659.25, 783.99, 1046.5], 0.75, "triangle", 0.2, 0.42);
      noise(0.35, 0.16, 0.4, "highpass", 2400, 5000, 0.8);
    },

    // Escalating Next Round Launch Fanfare (roundId 1..3)
    nextRound(roundId = 1) {
      const pitchShift = roundId === 3 ? 1.18 : roundId === 2 ? 1.08 : 1.0;
      const notes = [329.63, 392.0, 493.88, 659.25].map((f) => f * pitchShift);
      noise(0.28, 0.2, 0, "bandpass", 400, 2600, 1.5);
      notes.forEach((n, i) => {
        tone(n, 0.22, "sawtooth", 0.16, 0.05 + i * 0.08);
        tone(n * 0.5, 0.24, "triangle", 0.22, 0.05 + i * 0.08);
      });
      chord(notes.slice(1), 0.65, "triangle", 0.22, 0.38);
      tone(notes[3] * 1.5, 0.7, "sine", 0.25, 0.38);
    },

    // Card reveal flip
    flip() {
      noise(0.14, 0.2, 0, "bandpass", 700, 2800, 1.8);
      tone(330, 0.14, "sine", 0.22, 0, 720);
    },

    // Elastic Power Stretch reveal!
    stretch() {
      noise(0.16, 0.16, 0.04, "bandpass", 900, 3200, 2.0);
      tone(210, 0.24, "triangle", 0.32, 0, 660);
      tone(660, 0.16, "sine", 0.26, 0.18, 520);
      tone(880, 0.22, "triangle", 0.2, 0.24);
    },

    // Timer Start "GO!" pip
    timerStart() {
      tone(660, 0.09, "triangle", 0.26, 0);
      tone(990, 0.16, "sine", 0.28, 0.07);
    },

    // Normal timer tick
    tick() {
      tone(1050, 0.045, "triangle", 0.16, 0, 780, 0.004);
    },

    // Urgent final-5-second double heartbeat pulse
    urgent() {
      tone(1320, 0.085, "square", 0.16, 0, null, 0.005);
      tone(1320, 0.085, "square", 0.14, 0.11, null, 0.005);
      tone(220, 0.12, "sine", 0.22, 0, 140);
    },

    // Time's up game-show horn
    timeout() {
      tone(220, 0.65, "sawtooth", 0.24, 0, 145);
      tone(165, 0.65, "sawtooth", 0.24, 0.03, 110);
      tone(110, 0.7, "triangle", 0.26, 0.05, 82);
    },

    // Distinct team buzzer lock-in (teamId 1..6)
    buzz(teamId = 1) {
      const f = teamFreqs[(teamId - 1) % 6];
      noise(0.08, 0.18, 0, "highpass", 2000, null, 1);
      tone(f, 0.14, "sawtooth", 0.24, 0);
      tone(f * 1.5, 0.32, "triangle", 0.32, 0.05);
      tone(f * 2, 0.26, "sine", 0.22, 0.08);
    },

    // CORRECT ANSWER — Iconic Game-Show "DING-DING!" + Victory Chord + Sparkle
    correct() {
      // Bright bell ding-ding
      tone(1046.5, 0.26, "sine", 0.34, 0);
      tone(2093.0, 0.2, "sine", 0.15, 0);
      tone(1318.51, 0.45, "sine", 0.36, 0.11);
      tone(2637.02, 0.35, "sine", 0.16, 0.11);
      // Warm ascending triad
      tone(523.25, 0.28, "triangle", 0.24, 0);
      tone(659.25, 0.32, "triangle", 0.26, 0.08);
      tone(783.99, 0.42, "triangle", 0.28, 0.16);
      chord([523.25, 659.25, 783.99, 1046.5], 0.65, "triangle", 0.18, 0.22);
      // Light celebratory applause burst
      for (let i = 0; i < 6; i++) {
        noise(0.18, 0.12, 0.18 + i * 0.07, "bandpass", 1400 + i * 220, 900, 1.0);
      }
    },

    // WRONG ANSWER — Classic TV "BUH-BUMM!" Dual Buzzer
    wrong() {
      tone(185, 0.22, "sawtooth", 0.26, 0, 165);
      tone(175, 0.22, "square", 0.14, 0, 155);
      tone(138, 0.48, "sawtooth", 0.3, 0.2, 105);
      tone(103.8, 0.48, "triangle", 0.28, 0.2, 82);
    },

    // PASS / STEAL — Fast Swoosh + Alert Double-Ping!
    pass() {
      noise(0.22, 0.22, 0, "bandpass", 500, 3400, 1.8);
      tone(440, 0.14, "triangle", 0.26, 0.02, 740);
      tone(880, 0.18, "sine", 0.28, 0.14);
      tone(1174.66, 0.24, "sine", 0.26, 0.23);
    },

    // HINT — Lightbulb "Aha!" Sparkle
    hint() {
      tone(880, 0.14, "sine", 0.26, 0);
      tone(1318.51, 0.28, "sine", 0.3, 0.09);
      tone(1760, 0.3, "sine", 0.16, 0.16);
    },

    // REVEAL ANSWER — Dramatic Swoosh + Big Major Resolution
    reveal() {
      noise(0.28, 0.24, 0, "bandpass", 400, 3600, 1.4);
      tone(392.0, 0.22, "triangle", 0.24, 0.04, 783.99);
      chord([523.25, 659.25, 783.99], 0.55, "triangle", 0.2, 0.16);
      tone(1046.5, 0.6, "sine", 0.28, 0.2);
    },

    // STANDINGS / LEADERBOARD — Scoreboard Fanfare
    standings() {
      const notes = [392.0, 493.88, 587.33, 783.99];
      notes.forEach((n, i) => tone(n, 0.24, "triangle", 0.25, i * 0.08));
      chord([392.0, 587.33, 783.99, 987.77], 0.6, "triangle", 0.18, 0.32);
    },

    // MEGA VOLT (2x) — Electric Surge + High-Stakes Sting
    megaVolt() {
      noise(0.42, 0.28, 0, "bandpass", 2800, 700, 1.2);
      [220, 329.63, 440, 659.25, 880, 1318.5].forEach((n, i) => {
        tone(n, 0.26, "sawtooth", 0.18, i * 0.048);
        tone(n * 0.5, 0.26, "triangle", 0.22, i * 0.048);
      });
      chord([440, 659.25, 880, 1318.5], 0.6, "sawtooth", 0.12, 0.3);
    },

    // GRAND FINALE VICTORY FANFARE + Crowd Applause
    victory() {
      const melody = [
        [523.25, 0, 0.17], [523.25, 0.17, 0.17], [523.25, 0.34, 0.17],
        [659.25, 0.51, 0.36], [587.33, 0.89, 0.18], [659.25, 1.09, 0.18],
        [783.99, 1.3, 0.75], [1046.5, 1.3, 0.85]
      ];
      melody.forEach(([f, d, l]) => {
        tone(f, l, "triangle", 0.28, d);
        tone(f * 0.5, l, "sawtooth", 0.12, d);
      });
      chord([523.25, 659.25, 783.99, 1046.5], 0.9, "triangle", 0.18, 1.3);
      for (let i = 0; i < 16; i++) {
        noise(0.24, 0.14, 0.8 + i * 0.1, "bandpass", 1200 + (i % 4) * 350, 900, 0.9);
      }
    },

    // --- CROWD / HOST SOUNDBOARD EFFECTS ---
    applause() {
      for (let i = 0; i < 18; i++) {
        noise(0.22, 0.16, i * 0.085, "bandpass", 1100 + (i % 5) * 280, 850, 0.9);
      }
      chord([523.25, 659.25, 783.99], 0.5, "sine", 0.14, 0.1);
    },

    drumroll() {
      for (let i = 0; i < 18; i++) {
        const vol = 0.08 + (i / 18) * 0.18;
        noise(0.06, vol, i * 0.065, "bandpass", 350 + i * 25, 220, 1.8);
        tone(110 + i * 2, 0.05, "triangle", vol * 0.9, i * 0.065, 80);
      }
      noise(0.28, 0.28, 1.2, "highpass", 1800, 4200, 0.7);
      tone(130.81, 0.35, "triangle", 0.35, 1.2, 65);
    },

    sadTrombone() {
      const notes = [
        [293.66, 0, 0.32, 285],
        [277.18, 0.34, 0.32, 268],
        [261.63, 0.68, 0.32, 252],
        [246.94, 1.02, 0.75, 205]
      ];
      notes.forEach(([f, d, l, sl]) => {
        tone(f, l, "sawtooth", 0.2, d, sl);
        tone(f, l, "triangle", 0.22, d, sl);
      });
    },

    airhorn() {
      const freqs = [370, 466.16, 554.37];
      freqs.forEach((f) => {
        tone(f, 0.18, "sawtooth", 0.18, 0);
        tone(f, 0.18, "sawtooth", 0.18, 0.22);
        tone(f, 0.48, "sawtooth", 0.22, 0.44);
      });
    }
  };
})();
