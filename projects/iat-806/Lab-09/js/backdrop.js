// Little Traveler: the sky behind the whole page. Three layers of stars drift at different speeds,
// a soft glow takes on the colour of the world you're in, and now and then a star falls.
// For players who prefer reduced motion it's drawn once and stays still.
"use strict";

window.Backdrop = (() => {
  const canvas = document.createElement("canvas");
  canvas.id = "backdrop";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const g = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // the glow colour for each mood, as [r, g, b]
  const TINTS = {
    rose: [214, 112, 150],
    sad: [70, 92, 140],
    fox: [72, 170, 140],
    rider: [226, 146, 72],
    king: [160, 82, 176],
    vain: [110, 200, 225],
    drinker: [176, 112, 58],
  };
  const tint = [...TINTS.rose];
  let target = TINTS.rose;

  let w = 0;
  let h = 0;
  let stars = [];
  let comet = null;
  let nextComet = 4;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round((w * h) / 2600);
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      z: Math.random() ** 2 * 0.9 + 0.1, // depth: near stars are bigger, brighter and faster
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 1.5 + 0.5,
      hue: Math.random() < 0.15 ? "255,226,190" : Math.random() < 0.2 ? "200,220,255" : "255,255,255",
    }));
    if (still) frame(0, 0);
  }

  function glow(x, y, r, alpha) {
    const [cr, cg, cb] = tint.map(Math.round);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${cr},${cg},${cb},${alpha})`);
    grad.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }

  function frame(time, dt) {
    for (let i = 0; i < 3; i++) tint[i] += (target[i] - tint[i]) * Math.min(1, dt * 0.8);
    g.clearRect(0, 0, w, h);
    glow(w * 0.5, -h * 0.1, Math.max(w, h) * 0.75, 0.22);
    glow(w * 0.1, h * 1.05, Math.max(w, h) * 0.5, 0.12);
    glow(w * 0.92, h * 0.6, Math.max(w, h) * 0.4, 0.08);

    for (const s of stars) {
      s.x -= s.z * dt * 5;
      s.y -= s.z * dt * 1.5;
      if (s.x < -2) s.x += w + 4;
      if (s.y < -2) s.y += h + 4;
      const twinkle = 0.65 + 0.35 * Math.sin(time * s.speed + s.phase);
      g.fillStyle = `rgba(${s.hue},${(0.25 + s.z * 0.7) * twinkle})`;
      g.beginPath();
      g.arc(s.x, s.y, 0.3 + s.z * 1.3, 0, Math.PI * 2);
      g.fill();
    }

    // a shooting star every so often
    if (!still) {
      nextComet -= dt;
      if (!comet && nextComet <= 0) {
        comet = { x: Math.random() * w * 0.8 + w * 0.2, y: Math.random() * h * 0.4, life: 0 };
        nextComet = 6 + Math.random() * 10;
      }
      if (comet) {
        comet.life += dt;
        const p = comet.life / 1.1;
        const x = comet.x - p * 260;
        const y = comet.y + p * 110;
        const a = Math.sin(Math.min(1, p) * Math.PI);
        const trail = g.createLinearGradient(x, y, x + 70, y - 30);
        trail.addColorStop(0, `rgba(255,255,255,${a})`);
        trail.addColorStop(1, "rgba(255,255,255,0)");
        g.strokeStyle = trail;
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 70, y - 30);
        g.stroke();
        if (p >= 1) comet = null;
      }
    }
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    frame(now / 1000, dt);
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  resize();
  if (!still) requestAnimationFrame(loop);

  return {
    setMood(mood) {
      target = TINTS[mood] || TINTS.rose;
      if (still) {
        tint.splice(0, 3, ...target);
        frame(0, 0);
      }
    },
  };
})();
