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
