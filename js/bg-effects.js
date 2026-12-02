/**
 * EXECUTORS JR — Lightweight Render-Style Ambient Particle Canvas
 * Optimized for budget phones: low particle count on mobile, 30fps cap,
 * pauses when tab is hidden, and shuts down cleanly in Reduce Animations mode.
 */

window.EXJRBgFX = (function () {
  const canvas = document.getElementById("bg-canvas");
  if (!canvas) return { setEnabled() {} };

  const ctx = canvas.getContext("2d");
  let rafId = null;
  let enabled = true;
  let particles = [];
  let lastFrame = 0;
  const FRAME_INTERVAL = 1000 / 32; // Smooth ~30fps cap for battery & budget phones

  function getAccentColor() {
    const styles = getComputedStyle(document.documentElement);
    return styles.getPropertyValue("--accent").trim() || "#facc15";
  }

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    initParticles();
  }

  function initParticles() {
    const isMobile = window.innerWidth < 768;
    const count = isMobile ? 22 : 44;
    particles = [];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 2.1 + 0.8,
        vx: (Math.random() - 0.5) * 0.38,
        vy: -(Math.random() * 0.45 + 0.15),
        alpha: Math.random() * 0.55 + 0.18
      });
    }
  }

  function draw(now) {
    if (!enabled) return;
    rafId = requestAnimationFrame(draw);

    if (document.hidden || now - lastFrame < FRAME_INTERVAL) return;
    lastFrame = now;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const color = getAccentColor();

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;

      if (p.y < -10) {
        p.y = canvas.height + 10;
        p.x = Math.random() * canvas.width;
      }
      if (p.x < -10) p.x = canvas.width + 10;
      if (p.x > canvas.width + 10) p.x = -10;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = p.alpha;
      ctx.fill();
    }

    // Subtle constellation links on desktop only
    if (window.innerWidth >= 900) {
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = color;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 13500) {
            ctx.globalAlpha = (1 - distSq / 13500) * 0.14;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function setEnabled(flag) {
    enabled = Boolean(flag);
    if (!enabled) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    } else if (!rafId) {
      resize();
      rafId = requestAnimationFrame(draw);
    }
  }

  window.addEventListener("resize", () => {
    if (enabled) resize();
  });

  resize();
  rafId = requestAnimationFrame(draw);

  return { setEnabled };
})();
