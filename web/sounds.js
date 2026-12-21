window.SOUNDS = (() => {
  let ctx = null;
  let lastPlay = 0;

  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function isEnabled() {
    return window.APP ? window.APP.get("setting_buttonSound") : true;
  }

  function playTone({ freq = 420, endFreq = 420, duration = 0.065, gain = 0.032, type = "sine", delay = 0 }) {
    if (!isEnabled()) return;
    const ac = getCtx();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    const filter = ac.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1400, now);

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(amp);
    amp.connect(ac.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  function play(kind) {
    if (!isEnabled()) return;
    const t = performance.now();
    if (t - lastPlay < 28) return;
    lastPlay = t;

    if (kind === "tab") {
      playTone({ freq: 392, endFreq: 494, duration: 0.075, gain: 0.028, type: "sine" });
    } else if (kind === "subtab") {
      playTone({ freq: 340, endFreq: 405, duration: 0.06, gain: 0.022, type: "sine" });
    } else if (kind === "toggleOn") {
      playTone({ freq: 440, endFreq: 554, duration: 0.065, gain: 0.024, type: "sine" });
    } else if (kind === "toggleOff") {
      playTone({ freq: 440, endFreq: 330, duration: 0.065, gain: 0.022, type: "sine" });
    } else if (kind === "modal") {
      playTone({ freq: 330, endFreq: 440, duration: 0.08, gain: 0.022, type: "triangle" });
    } else if (kind === "success") {
      playTone({ freq: 440, endFreq: 440, duration: 0.07, gain: 0.022, type: "sine", delay: 0 });
      playTone({ freq: 587, endFreq: 587, duration: 0.09, gain: 0.024, type: "sine", delay: 0.055 });
    } else {
      playTone({ freq: 360, endFreq: 320, duration: 0.045, gain: 0.018, type: "sine" });
    }
  }

  return { play };
})();
