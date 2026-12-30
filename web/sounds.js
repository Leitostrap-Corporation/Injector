window.SOUNDS = (() => {
  let ctx = null;
  let master = null;
  let lastPlay = 0;
  let activeVoices = 0;
  let suspendTimer = 0;

  function scheduleSuspend() {
    if (suspendTimer) clearTimeout(suspendTimer);
    suspendTimer = setTimeout(() => {
      suspendTimer = 0;
      if (ctx && ctx.state === "running" && activeVoices === 0) {
        ctx.suspend().catch(() => {});
      }
    }, 500);
  }

  function getBus() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC({ latencyHint: "playback" });
      master = ctx.createGain();
      master.gain.value = 0.85;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return { ctx, master };
  }

  function isEnabled() {
    return window.APP ? window.APP.get("setting_buttonSound") : true;
  }

  function playTone({ freq = 420, endFreq = 420, duration = 0.06, gain = 0.028, type = "sine", delay = 0 }) {
    if (!isEnabled() || activeVoices >= 4) return;
    const bus = getBus();
    if (!bus) return;
    const ac = bus.ctx;
    const now = Math.max(ac.currentTime, ac.currentTime + delay);
    const osc = ac.createOscillator();
    const amp = ac.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.linearRampToValueAtTime(Math.max(60, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(bus.master);

    activeVoices++;
    osc.onended = () => {
      activeVoices = Math.max(0, activeVoices - 1);
      try { osc.disconnect(); amp.disconnect(); } catch {}
      if (activeVoices === 0) scheduleSuspend();
    };
    osc.start(now);
    osc.stop(now + duration + 0.015);
    scheduleSuspend();
  }

  function play(kind) {
    if (!isEnabled()) return;
    const t = performance.now();
    if (t - lastPlay < 45) return;
    lastPlay = t;

    if (kind === "tab") {
      playTone({ freq: 392, endFreq: 494, duration: 0.07, gain: 0.024, type: "sine" });
    } else if (kind === "subtab") {
      playTone({ freq: 340, endFreq: 405, duration: 0.055, gain: 0.02, type: "sine" });
    } else if (kind === "toggleOn") {
      playTone({ freq: 440, endFreq: 554, duration: 0.06, gain: 0.022, type: "sine" });
    } else if (kind === "toggleOff") {
      playTone({ freq: 440, endFreq: 330, duration: 0.06, gain: 0.02, type: "sine" });
    } else if (kind === "modal") {
      playTone({ freq: 330, endFreq: 440, duration: 0.07, gain: 0.02, type: "triangle" });
    } else if (kind === "success") {
      playTone({ freq: 440, endFreq: 440, duration: 0.065, gain: 0.02, type: "sine", delay: 0 });
      playTone({ freq: 587, endFreq: 587, duration: 0.08, gain: 0.022, type: "sine", delay: 0.055 });
    } else {
      playTone({ freq: 360, endFreq: 320, duration: 0.04, gain: 0.016, type: "sine" });
    }
  }

  return { play };
})();
