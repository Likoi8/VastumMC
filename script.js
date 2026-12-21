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
  const cardStatus = document.getElementById("server-card-status");

  function setStatus(state, text) {
    if (headerStatus) {
      headerStatus.classList.remove("online", "offline");
      if (state) headerStatus.classList.add(state);
    }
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
        if (cardStatus) cardStatus.textContent = "Офлайн";
        return;
      }

      const online = Number(data.players && data.players.online) || 0;
      const max = Number(data.players && data.players.max) || 50;

      setStatus("online", `Онлайн: ${online}/${max}`);
      if (playersOnline) playersOnline.textContent = String(online);
      if (cardStatus) cardStatus.textContent = `${online} / ${max}`;
    } catch (e) {
      setStatus("", "Статус недоступен");
      if (playersOnline) playersOnline.textContent = "—";
      if (cardStatus) cardStatus.textContent = "Нет данных";
    } finally {
      clearTimeout(timeout);
    }
  }

  loadServerStatus();
  setInterval(loadServerStatus, 60000);

  /* ---------- Footer year ---------- */

  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
