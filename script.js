(() => {
  "use strict";

  const SERVER_HOST = "vastum-mc.duckdns.org";
  const SERVER_PORT = 25565;

  /* ---------- Copy address ---------- */

  const toast = document.getElementById("toast");
  let toastTimer = null;

  function showToast(text) {
    if (!toast) return;
    toast.textContent = text;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) {
      /* fall back below */
    }

    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch (e) {
      return false;
    }
  }

  document.querySelectorAll(".copy-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      const value = button.dataset.copy || SERVER_HOST;
      const ok = await copyText(value);
      showToast(ok ? `Адрес скопирован: ${value}` : `Не удалось скопировать. Адрес: ${value}`);
    });
  });

  /* ---------- Server status ---------- */

  const headerStatus = document.getElementById("header-status");
  const headerStatusText = document.getElementById("header-status-text");
  const playersOnline = document.getElementById("players-online");

  function setStatus(state, text) {
    if (!headerStatus) return;
    headerStatus.classList.remove("online", "offline");
    if (state) headerStatus.classList.add(state);
    if (headerStatusText) headerStatusText.textContent = text;
  }

  async function loadServerStatus() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(
        `https://api.mcstatus.io/v2/status/java/${SERVER_HOST}:${SERVER_PORT}`,
        { signal: controller.signal, cache: "no-store" }
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const data = await response.json();
      if (!data || !data.online) {
        setStatus("offline", "Сервер офлайн");
        if (playersOnline) playersOnline.textContent = "0";
        return;
      }

      const online = Number(data.players && data.players.online) || 0;
      const max = Number(data.players && data.players.max) || 50;

      setStatus("online", `Онлайн: ${online}/${max}`);
      if (playersOnline) playersOnline.textContent = String(online);
    } catch (e) {
      setStatus("", "Статус недоступен");
      if (playersOnline) playersOnline.textContent = "—";
    } finally {
      clearTimeout(timeout);
    }
  }

  loadServerStatus();
  setInterval(loadServerStatus, 60000);

  /* ---------- Footer year ---------- */

  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Creeper overlay ---------- */

  (() => {
    const canvas = document.getElementById("creeper-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const statsStrip = document.querySelector(".stats-strip");

    const GRID_W = 8;
    const GRID_H = 26;

    const HEAD = [
      "LGGDGGDL",
      "GGDLGGDG",
      "GBBGGBBG",
      "GBBGGBBG",
      "GGGBBGGG",
      "GGBBBBGG",
      "GGBBBBGG",
      "GGBGGBGG"
    ];
    const BODY = [
      "DGGGLGGD",
      "GGDLGGDG",
      "GLGGGDGG",
      "GGDGGGLG",
      "DGGGLGGD",
      "GGLGGDGG",
      "GGDGLGGG",
      "LGGGGDLG",
      "GGDLGGDG",
      "DGGGLGGD",
      "GDGGLGGD",
      "GGDGGDLG"
    ];
    const LEG_LEFT = [
      "DGLG",
      "GLGD",
      "GDGL",
      "LGDG",
      "DGDD",
      "SDGD"
    ];
    const LEG_RIGHT = [
      "GLGD",
      "LGDG",
      "DGLG",
      "GDGL",
      "DDGD",
      "DGDS"
    ];

    const PALETTE = {
      L: "#6cc564",
      G: "#4ea551",
      D: "#3a8241",
      S: "#214a2b",
      B: "#09120c"
    };
    const CHUNK_COLORS = ["#66bd5f", "#4ea551", "#3a8241", "#2a6334", "#8bd77e", "#1d4b29"];
    const SMOKE_COLORS = ["188, 205, 196", "150, 170, 160", "120, 140, 130"];

    const SPEED = 60;
    const STEP_SPEED = 6.6;
    const RESPAWN_DELAY = 3.1;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const state = {
      w: 0,
      h: 0,
      dpr: 1,
      scale: 118 / GRID_H,
      last: 0,
      now: 0,
      respawnAt: 0,
      shake: 0,
      flash: 0,
      flashX: 0,
      flashY: 0,
      particles: [],
      rings: [],
      creeper: { x: 0, dir: 1, turn: 1, phase: 0, alive: true }
    };

    let hoverCursor = false;

    function setHoverCursor(on) {
      if (on === hoverCursor && !on) return;
      hoverCursor = on;
      document.documentElement.style.cursor = on ? "pointer" : "";
    }

    function groundY() {
      if (!statsStrip) return state.h - 48;
      return statsStrip.getBoundingClientRect().top;
    }

    function spriteSize() {
      const sw = GRID_W * state.scale;
      const sh = GRID_H * state.scale;
      return { sw, sh };
    }

    function measure() {
      const doc = document.documentElement;
      const w = Math.max(1, doc.clientWidth || window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      state.w = w;
      state.h = h;
      state.dpr = dpr;
      state.scale = w <= 860 ? 92 / GRID_H : 118 / GRID_H;

      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function snapPx(v) {
      const d = state.dpr;
      return Math.round(v * d) / d;
    }

    function drawGrid(rows, col0, row0, originX, originY, scale) {
      const ox = snapPx(originX);
      const oy = snapPx(originY);
      for (let r = 0; r < rows.length; r++) {
        const line = rows[r];
        const y1 = oy + snapPx((row0 + r) * scale);
        const y2 = oy + snapPx((row0 + r + 1) * scale);
        const h = Math.max(1, y2 - y1);
        for (let c = 0; c < line.length; c++) {
          const ch = line[c];
          if (ch === ".") continue;
          const x1 = ox + snapPx((col0 + c) * scale);
          const x2 = ox + snapPx((col0 + c + 1) * scale);
          ctx.fillStyle = PALETTE[ch] || PALETTE.G;
          ctx.fillRect(x1, y1, Math.max(1, x2 - x1), h);
        }
      }
    }

    function smoothEase(v) {
      return v * v * (3 - 2 * v);
    }

    function drawCreeper(ground) {
      const c = state.creeper;
      if (!c.alive) return;

      const { sw, sh } = spriteSize();
      const s = state.scale;
      const base = ground - 2;
      const top = base - sh;
      if (base < -24 || top > state.h + 24) return;

      const cx = snapPx(c.x + sw / 2);

      ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
      ctx.beginPath();
      ctx.ellipse(cx, base - 0.5, sw * 0.72, Math.max(2.4, s * 0.5), 0, 0, Math.PI * 2);
      ctx.fill();

      const swing = reduceMotion ? 0 : Math.sin(c.phase);
      const easeLeft = smoothEase(Math.max(0, swing));
      const easeRight = smoothEase(Math.max(0, -swing));
      const liftLeft = easeLeft * 1.35 * s;
      const liftRight = easeRight * 1.35 * s;
      const stride = (easeLeft - easeRight) * 0.45 * s * c.turn;
      const bob = (easeLeft + easeRight) * 0.2 * s;

      drawGrid(LEG_LEFT, 0, 20, c.x + stride, top - liftLeft, s);
      drawGrid(LEG_RIGHT, 4, 20, c.x - stride, top - liftRight, s);
      drawGrid(BODY, 0, 8, c.x, top + bob, s);
      drawGrid(HEAD, 0, 0, c.x, top + bob, s);
    }

    function spawnExplosion(cx, cy) {
      for (let i = 0; i < 46; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 55 + Math.random() * 235;
        const life = 0.6 + Math.random() * 0.85;
        state.particles.push({
          kind: "chunk",
          x: cx + (Math.random() - 0.5) * 10,
          y: cy + (Math.random() - 0.5) * 26,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 70,
          gravity: 430,
          drag: 0.985,
          size: 3 + Math.random() * 4,
          color: CHUNK_COLORS[(Math.random() * CHUNK_COLORS.length) | 0],
          life,
          maxLife: life
        });
      }

      for (let i = 0; i < 18; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 18 + Math.random() * 80;
        const life = 0.5 + Math.random() * 0.75;
        state.particles.push({
          kind: "smoke",
          x: cx + (Math.random() - 0.5) * 12,
          y: cy + (Math.random() - 0.5) * 26,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 26,
          gravity: -16,
          drag: 0.975,
          size: 7 + Math.random() * 8,
          grow: 10 + Math.random() * 9,
          color: SMOKE_COLORS[(Math.random() * SMOKE_COLORS.length) | 0],
          life,
          maxLife: life
        });
      }

      for (let i = 0; i < 14; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 160 + Math.random() * 260;
        const life = 0.22 + Math.random() * 0.28;
        state.particles.push({
          kind: "spark",
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 90,
          drag: 0.97,
          size: 2 + Math.random() * 2,
          color: i % 2 ? "#d7ffe6" : "#8ff0b4",
          life,
          maxLife: life
        });
      }

      state.rings.push({ x: cx, y: cy, life: 0.38, maxLife: 0.38, start: 8, grow: 96 });
      state.rings.push({ x: cx, y: cy, life: 0.52, maxLife: 0.52, start: 4, grow: 120 });
    }

    function explode() {
      const c = state.creeper;
      if (!c.alive) return;

      const { sw, sh } = spriteSize();
      const cx = c.x + sw / 2;
      const cy = groundY() - 2 - sh * 0.52;

      c.alive = false;
      state.respawnAt = state.now + RESPAWN_DELAY;
      state.flash = 1;
      state.flashX = cx;
      state.flashY = cy;
      state.shake = 1;
      spawnExplosion(cx, cy);
      setHoverCursor(false);
    }

    function hitTest(clientX, clientY) {
      const c = state.creeper;
      if (!c.alive) return false;

      const { sw, sh } = spriteSize();
      const base = groundY() - 2;
      const top = base - sh;
      const padX = 12;
      const padY = 8;

      return (
        clientX >= c.x - padX &&
        clientX <= c.x + sw + padX &&
        clientY >= top - padY &&
        clientY <= base + 2
      );
    }

    function overUi(clientX, clientY) {
      const el = document.elementFromPoint(clientX, clientY);
      return !!(el && el.closest("a, button, summary, input, textarea, select, label, .site-header"));
    }

    function isCreeperHit(clientX, clientY) {
      return !overUi(clientX, clientY) && hitTest(clientX, clientY);
    }

    function update(dt, now) {
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 4.5);
      if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 4.8);

      const c = state.creeper;
      const { sw } = spriteSize();

      if (!c.alive && now >= state.respawnAt) {
        c.alive = true;
        c.phase = 0;
        if (reduceMotion) {
          const maxX = Math.max(8, state.w - sw - 8);
          c.x = Math.min(maxX, Math.max(20, state.w * 0.18));
        } else {
          c.x = c.dir > 0 ? -sw - 6 : state.w + 6;
        }
      }

      if (c.alive) {
        if (!reduceMotion) {
          c.phase += dt * STEP_SPEED;
          c.x += c.dir * SPEED * dt;
        }
        c.turn += (c.dir - c.turn) * (1 - Math.exp(-dt * 12));

        const minX = 8;
        const maxX = Math.max(minX, state.w - sw - 8);

        if (c.dir > 0 && c.x >= maxX) {
          c.x = maxX;
          c.dir = -1;
        } else if (c.dir < 0 && c.x <= minX) {
          c.x = minX;
          c.dir = 1;
        }
      }

      for (let i = state.rings.length - 1; i >= 0; i--) {
        state.rings[i].life -= dt;
        if (state.rings[i].life <= 0) state.rings.splice(i, 1);
      }

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.life -= dt;
        if (p.life <= 0 || p.y > state.h + 60) {
          state.particles.splice(i, 1);
          continue;
        }
        const drag = Math.pow(p.drag, dt * 60);
        p.vx *= drag;
        p.vy = p.vy * drag + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    function draw(ground) {
      ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
      ctx.clearRect(0, 0, state.w, state.h);

      ctx.save();
      if (state.shake > 0) {
        const amp = state.shake * 5;
        ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
      }

      drawCreeper(ground);

      for (const r of state.rings) {
        const k = 1 - r.life / r.maxLife;
        const radius = r.start + k * r.grow;
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(1, 3.5 * (1 - k));
        ctx.strokeStyle = `rgba(210, 255, 225, ${(1 - k) * 0.55})`;
        ctx.stroke();
      }

      for (const p of state.particles) {
        const t = Math.max(0, p.life / p.maxLife);
        if (p.kind === "smoke") {
          const size = p.size + (1 - t) * p.grow;
          ctx.globalAlpha = Math.min(1, p.life * 4) * 0.26;
          ctx.fillStyle = `rgb(${p.color})`;
          ctx.fillRect(
            Math.round(p.x - size / 2),
            Math.round(p.y - size / 2),
            Math.max(1, Math.round(size)),
            Math.max(1, Math.round(size))
          );
        } else {
          const size = Math.max(1, Math.round(p.size * (0.6 + 0.4 * t)));
          ctx.globalAlpha = Math.min(1, p.life * 5);
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x - size / 2), Math.round(p.y - size / 2), size, size);
        }
      }
      ctx.globalAlpha = 1;

      if (state.flash > 0) {
        const radius = 26 + (1 - state.flash) * 64;
        const glow = ctx.createRadialGradient(
          state.flashX, state.flashY, 0,
          state.flashX, state.flashY, radius
        );
        glow.addColorStop(0, `rgba(225, 255, 235, ${state.flash * 0.8})`);
        glow.addColorStop(0.4, `rgba(140, 240, 180, ${state.flash * 0.35})`);
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(state.flashX - radius, state.flashY - radius, radius * 2, radius * 2);
      }

      ctx.restore();
    }

    function frame(timestamp) {
      const now = timestamp / 1000;
      const dt = state.last ? Math.min(0.05, Math.max(0, now - state.last)) : 0.016;
      state.last = now;
      state.now = now;
      update(dt, now);
      draw(groundY());
      requestAnimationFrame(frame);
    }

    function handleResize() {
      measure();
      const c = state.creeper;
      if (c.alive) {
        const { sw } = spriteSize();
        c.x = Math.min(state.w + 8, Math.max(-sw - 8, c.x));
      }
    }

    window.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (!isCreeperHit(event.clientX, event.clientY)) return;
      event.preventDefault();
      explode();
    }, { passive: false });

    window.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      setHoverCursor(isCreeperHit(event.clientX, event.clientY));
    }, { passive: true });

    document.addEventListener("mouseleave", () => setHoverCursor(false));

    let resizeRaf = 0;
    function scheduleResize() {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(handleResize);
    }

    window.addEventListener("resize", scheduleResize);
    window.addEventListener("orientationchange", scheduleResize);

    measure();
    const { sw } = spriteSize();
    const maxStartX = Math.max(20, state.w - sw - 8);
    state.creeper.x = Math.min(maxStartX, Math.max(20, state.w * 0.18));
    requestAnimationFrame(frame);
  })();

  /* ---------- Floating pixel particles ---------- */

  const canvas = document.getElementById("particles");
  if (!canvas) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const colors = ["75, 214, 160", "75, 214, 160", "75, 214, 160", "130, 232, 183", "217, 195, 126"];
  let width = 0;
  let height = 0;
  let particles = [];
  let rafId = null;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.max(12, Math.min(32, Math.floor((width * height) / 45000)));
    particles = Array.from({ length: count }, () => makeParticle(true));
  }

  function makeParticle(randomY) {
    const size = Math.random() < 0.82 ? 2 : 4;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + 10,
      size,
      speed: 0.15 + Math.random() * 0.5,
      drift: (Math.random() - 0.5) * 0.22,
      alpha: 0.07 + Math.random() * 0.18,
      phase: Math.random() * Math.PI * 2,
      color: colors[Math.floor(Math.random() * colors.length)]
    };
  }

  function draw(time) {
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!reduceMotion) {
        p.y -= p.speed;
        p.x += p.drift + Math.sin(time * 0.0005 + p.phase) * 0.08;
        if (p.y < -10) particles[i] = makeParticle(false);
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;
      }

      ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }

    if (!reduceMotion) {
      rafId = requestAnimationFrame(draw);
    }
  }

  function start() {
    resize();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(draw);
  }

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(start, 150);
  });

  start();
})();
