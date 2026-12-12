export function ambience() {
  const ctx = new AudioContext(),
    buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
    data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
  const wind = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    level = ctx.createGain();
  wind.buffer = buffer;
  wind.loop = true;
  filter.frequency.value = 420;
  level.gain.value = 0.1;
  wind.connect(filter).connect(level).connect(ctx.destination);
  const spray = ctx.createBiquadFilter(),
    roar = ctx.createGain();
  spray.type = "lowpass";
  roar.gain.value = 0;
  wind.connect(spray).connect(roar).connect(ctx.destination);
  wind.start();
  let enabled = false,
    nextHoof = 0,
    hoof = 0,
    nextBird = 0,
    nextBell = 0,
    nextCall = 0;
  function note(freq, end, duration, volume, delay = 0) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      start = ctx.currentTime + delay;
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(end, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration);
  }
  return {
    toggle() {
      enabled = !enabled;
      if (enabled) ctx.resume();
      else ctx.suspend();
      return enabled;
    },
    update(t, town, air, speed, p) {
      if (!enabled) return;
      const distance = Math.hypot(
        Math.max(0, Math.abs(p.x - 105) - 38),
        p.z + 42,
        p.y - 15,
      );
      const nearFalls = 1 / (1 + (distance / 39) ** 2);
      const wet = p.y < 0.08;
      spray.frequency.value = 680 + 3200 * nearFalls + 120 * Math.sin(t * 1.7);
      roar.gain.setTargetAtTime(
        0.36 * nearFalls + (wet ? 0.09 : 0),
        ctx.currentTime,
        0.24,
      );
      if (speed > 0.15 && t >= nextHoof) {
        const gallop = speed >= 7.6;
        nextHoof =
          t +
          (gallop
            ? [0.071, 0.097, 0.071, 0.192]
            : speed >= 3.4
              ? [0.086, 0.256, 0.086, 0.256]
              : [0.24, 0.28, 0.24, 0.28])[hoof++ % 4];
        const hit = ctx.createBufferSource(),
          eq = ctx.createBiquadFilter(),
          gain = ctx.createGain(),
          now = ctx.currentTime;
        hit.buffer = buffer;
        eq.type = "bandpass";
        eq.frequency.value = wet ? 2600 : town ? 1450 : 530;
        gain.gain.setValueAtTime(0.24, now);
        gain.gain.exponentialRampToValueAtTime(
          0.0001,
          now + (wet ? 0.37 : 0.09),
        );
        hit.connect(eq).connect(gain).connect(ctx.destination);
        hit.start(now, Math.random());
        hit.stop(now + (wet ? 0.38 : 0.1));
        note((town ? 320 : 185) + Math.random() * 40, 65, 0.112, 0.085);
        if (town) note(640, 335, 0.091, 0.034, 0.023);
      }
      filter.frequency.value = (air ? 750 : 360) + 110 * Math.sin(t * 0.8);
      if (t > nextBird) {
        nextBird = t + 3 + Math.random() * 6;
        note(1700, 3100, 0.27, 0.016);
        note(2300, 1750, 0.2, 0.012, 0.22);
      }
      if (t > nextBell) {
        nextBell = t + 14;
        for (const n of [1, 2, 3.01, 4.14])
          note(293 * n, 293 * n, 6 / n, 0.042 / n);
      }
      if (town && t > nextCall) {
        nextCall = t + 0.1 + Math.random() * 0.26;
        const f = 125 + Math.random() * 130;
        for (let i = 0; i < 4; i++)
          note(f * (1 + Math.random() * 0.3), f, 0.3, 0.018, i * 0.14);
      }
    },
  };
}
