(() => {
  const hiddenKey = "nequi-usa:info-panels-hidden";
  const loginSelector = '[data-testid="input-celular"]';
  const movistarSelector = 'img[src="/movistar.svg"], img[src$="/movistar.svg"]';
  let panel = null;
  let step = 0;
  let dismissedForSession = false;
  let previousFocus = null;
  let previousRootInert = false;
  let previousOverflow = "";

  function refreshMovistarImage(image) {
    if (!(image instanceof HTMLImageElement)) return;
    try {
      const url = new URL(image.getAttribute("src") || "", document.baseURI);
      if (url.origin !== location.origin || !url.pathname.endsWith("/movistar.svg") || url.searchParams.get("asset") === "v23") return;
      url.searchParams.set("asset", "v23");
      image.setAttribute("src", `${url.pathname}${url.search}`);
    } catch {}
  }

  function refreshMovistarImages(node = document) {
    if (node.matches?.(movistarSelector)) refreshMovistarImage(node);
    node.querySelectorAll?.(movistarSelector).forEach(refreshMovistarImage);
  }

  refreshMovistarImages();
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes") refreshMovistarImages(record.target);
      else for (const addedNode of record.addedNodes) refreshMovistarImages(addedNode);
    }
  }).observe(document.body, { attributes: true, attributeFilter: ["src"], childList: true, subtree: true });

  const styles = `
    #nequi-usa-info-overlay {
      position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center;
      padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom));
      background: rgba(14, 4, 15, .84); backdrop-filter: blur(5px);
      -webkit-backdrop-filter: blur(5px); font-family: Manrope, Arial, sans-serif;
      color: #fff; -webkit-tap-highlight-color: transparent;
    }
    #nequi-usa-info-overlay *, #nequi-usa-info-overlay *::before, #nequi-usa-info-overlay *::after { box-sizing: border-box; }
    #nequi-usa-info-overlay .nusa-card {
      width: min(100%, 420px); max-height: min(90dvh, 760px); min-height: min(600px, 82dvh);
      display: flex; flex-direction: column; overflow: hidden; position: relative;
      border: 1px solid rgba(255,255,255,.35); border-radius: 18px;
      background:
        linear-gradient(180deg, rgba(24, 5, 17, .58), rgba(18, 2, 18, .88)),
        url("/assets/info-background.webp") center / cover no-repeat;
      box-shadow: 0 24px 72px rgba(0,0,0,.55);
    }
    #nequi-usa-info-overlay .nusa-close {
      position: absolute; top: 12px; right: 12px; z-index: 2; width: 38px; height: 38px;
      border: 1px solid rgba(255,255,255,.52); border-radius: 50%; background: rgba(20,0,20,.45);
      color: #fff; font-size: 25px; line-height: 1; cursor: pointer;
    }
    #nequi-usa-info-overlay .nusa-scroll { overflow-y: auto; overscroll-behavior: contain; padding: 26px 22px 12px; }
    #nequi-usa-info-overlay .nusa-rocket { display: block; width: 62px; height: 62px; margin: 4px auto 15px; }
    #nequi-usa-info-overlay h1 { margin: 0 30px 12px; text-align: center; font-size: 25px; line-height: 1.2; font-weight: 750; }
    #nequi-usa-info-overlay .nusa-note {
      margin: 0 auto 15px; max-width: 310px; padding: 8px 10px; border: 1px solid rgba(255,255,255,.3);
      border-radius: 9px; background: rgba(21,4,20,.53); color: #fff; text-align: center; font-size: 12px; line-height: 1.45;
    }
    #nequi-usa-info-overlay .nusa-copy { margin: 0 auto 17px; max-width: 330px; color: rgba(255,255,255,.9); text-align: center; font-size: 15px; line-height: 1.5; }
    #nequi-usa-info-overlay .nusa-links { display: grid; gap: 10px; margin: 0 auto; width: 100%; max-width: 340px; }
    #nequi-usa-info-overlay .nusa-link {
      display: flex; min-height: 58px; align-items: center; justify-content: center; padding: 12px 18px;
      border-radius: 9px; color: #fff; text-decoration: none; font-size: 17px; font-weight: 700;
      box-shadow: 0 4px 16px rgba(0,0,0,.22);
    }
    #nequi-usa-info-overlay .nusa-link-owner { background: linear-gradient(110deg, #df0782, #f23e9b); }
    #nequi-usa-info-overlay .nusa-link-group { background: linear-gradient(110deg, #145fe2, #2e83ff); }
    #nequi-usa-info-overlay .nusa-link-reference { background: linear-gradient(110deg, #6125ad, #8948dc); }
    #nequi-usa-info-overlay .nusa-link-admin { background: linear-gradient(110deg, #922e45, #c5485b); }
    #nequi-usa-info-overlay .nusa-link-reference-two { background: linear-gradient(110deg, #4e4098, #7863c7); }
    #nequi-usa-info-overlay .nusa-platform {
      margin: 11px 0 0; padding: 13px 14px; border: 1px solid rgba(255,255,255,.32);
      border-radius: 11px; background: rgba(16, 5, 18, .62);
    }
    #nequi-usa-info-overlay .nusa-platform h2 { margin: 0 0 7px; font-size: 17px; line-height: 1.25; }
    #nequi-usa-info-overlay .nusa-platform ol { margin: 0; padding-left: 20px; color: rgba(255,255,255,.92); font-size: 13px; line-height: 1.45; }
    #nequi-usa-info-overlay .nusa-platform li + li { margin-top: 4px; }
    #nequi-usa-info-overlay .nusa-footer {
      display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; align-items: center;
      padding: 10px 14px max(14px, env(safe-area-inset-bottom)); border-top: 1px solid rgba(255,255,255,.23);
      background: rgba(12, 3, 15, .44);
    }
    #nequi-usa-info-overlay .nusa-secondary, #nequi-usa-info-overlay .nusa-primary {
      min-height: 42px; border: 0; border-radius: 22px; padding: 8px 13px; cursor: pointer;
      font: 600 13px Manrope, Arial, sans-serif;
    }
    #nequi-usa-info-overlay .nusa-secondary { justify-self: start; background: rgba(255,255,255,.18); color: #fff; }
    #nequi-usa-info-overlay .nusa-primary { justify-self: end; min-width: 104px; background: #e40082; color: #fff; font-size: 15px; }
    #nequi-usa-info-overlay .nusa-dots { color: rgba(255,255,255,.68); font-size: 16px; letter-spacing: 4px; white-space: nowrap; }
    #nequi-usa-info-overlay button:focus-visible, #nequi-usa-info-overlay a:focus-visible {
      outline: 3px solid #fff; outline-offset: 3px;
    }
    @media (max-height: 700px) {
      #nequi-usa-info-overlay .nusa-card { min-height: 0; max-height: 92dvh; }
      #nequi-usa-info-overlay .nusa-scroll { padding-top: 17px; }
      #nequi-usa-info-overlay .nusa-rocket { width: 48px; height: 48px; margin-bottom: 9px; }
      #nequi-usa-info-overlay h1 { font-size: 22px; }
      #nequi-usa-info-overlay .nusa-platform { padding: 9px 12px; margin-top: 8px; }
    }
    @media (prefers-reduced-motion: no-preference) {
      #nequi-usa-info-overlay .nusa-card { animation: nusa-rise .2s ease-out; }
      @keyframes nusa-rise { from { opacity: .65; transform: translateY(8px) scale(.99); } to { opacity: 1; transform: none; } }
    }
  `;

  const rocket = `
    <svg class="nusa-rocket" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M32 6c10 7 15 18 15 31v8H17v-8C17 24 22 13 32 6Z" stroke="#fff" stroke-width="2.2"/>
      <path d="M17 31 8 38v13l9-5m30-15 9 7v13l-9-5M24 45v8h16v-8" stroke="#ff8fc8" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="32" cy="26" r="6" stroke="#ff8fc8" stroke-width="2.2"/>
      <path d="M26 53v5m6-5v7m6-7v5" stroke="#ff8fc8" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;

  function addStyles() {
    if (document.getElementById("nequi-usa-info-styles")) return;
    const style = document.createElement("style");
    style.id = "nequi-usa-info-styles";
    style.textContent = styles;
    document.head.append(style);
  }

  function render() {
    const intro = step === 0
      ? `
        <h1 id="nusa-title">Comunidad 『𝕯𝖊𝖒𝖔𝖓𝕷𝖔𝖗𝖉⁶⁶⁶』</h1>
        <p class="nusa-note">Nequi USA es un sitio independiente; no es la app oficial de Nequi.</p>
        <p class="nusa-copy">Encuentra nuestros canales de contacto y referencias en Telegram.</p>
        <div class="nusa-links">
          <a class="nusa-link nusa-link-owner" href="https://t.me/SatanAntiCristos" target="_blank" rel="noopener noreferrer">DUEÑO SATAN</a>
          <a class="nusa-link nusa-link-group" href="https://t.me/OrgSatanasMuerte" target="_blank" rel="noopener noreferrer">Grupo</a>
          <a class="nusa-link nusa-link-reference" href="https://t.me/referenciassatanas" target="_blank" rel="noopener noreferrer">Canal de referencias</a>
          <a class="nusa-link nusa-link-admin" href="https://t.me/ice_cubeOP" target="_blank" rel="noopener noreferrer">Administrador</a>
          <a class="nusa-link nusa-link-reference-two" href="https://t.me/icecubeOP" target="_blank" rel="noopener noreferrer">Referencias 2</a>
        </div>`
      : `
        <h1 id="nusa-title">¿Cómo instalar Nequi USA?</h1>
        <p class="nusa-note">Nequi USA es un sitio independiente; no es la app oficial de Nequi.</p>
        <section class="nusa-platform" aria-labelledby="nusa-android-title">
          <h2 id="nusa-android-title">Pasos (Android)</h2>
          <ol>
            <li>Abre este sitio en Chrome.</li>
            <li>Toca ⋮ y elige “Instalar app” o “Añadir a pantalla principal”.</li>
            <li>Confirma la instalación.</li>
          </ol>
        </section>
        <section class="nusa-platform" aria-labelledby="nusa-iphone-title">
          <h2 id="nusa-iphone-title">Pasos (iPhone)</h2>
          <ol>
            <li>Abre este sitio en Safari.</li>
            <li>Toca Compartir y luego “Añadir a pantalla de inicio”.</li>
            <li>Toca “Añadir” para terminar.</li>
          </ol>
        </section>`;

    panel.innerHTML = `
      <section class="nusa-card" role="dialog" aria-modal="true" aria-labelledby="nusa-title" aria-describedby="nusa-description" tabindex="-1">
        <button class="nusa-close" type="button" data-nusa-action="close" aria-label="Cerrar">×</button>
        <div class="nusa-scroll">
          ${rocket}
          ${intro}
          <span id="nusa-description" hidden>Información y pasos para instalar el sitio en el teléfono.</span>
        </div>
        <footer class="nusa-footer">
          <button class="nusa-secondary" type="button" data-nusa-action="never">No mostrar más</button>
          <span class="nusa-dots" aria-label="Pantalla ${step + 1} de 2">${step === 0 ? "● ○" : "○ ●"}</span>
          <button class="nusa-primary" type="button" data-nusa-action="${step === 0 ? "next" : "close"}">${step === 0 ? "Siguiente" : "Cerrar"}</button>
        </footer>
      </section>`;
  }

  function closePanel(permanent = false) {
    if (!panel) return;
    if (permanent) {
      try { localStorage.setItem(hiddenKey, "1"); } catch {}
    }
    dismissedForSession = true;
    panel.remove();
    panel = null;
    const root = document.getElementById("root");
    if (root) root.inert = previousRootInert;
    document.body.style.overflow = previousOverflow;
    if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
  }

  function openPanel() {
    if (panel) {
      step = 0;
      render();
      return;
    }
    addStyles();
    step = 0;
    previousFocus = document.activeElement;
    previousOverflow = document.body.style.overflow;
    const root = document.getElementById("root");
    previousRootInert = root?.inert || false;
    if (root) root.inert = true;
    document.body.style.overflow = "hidden";
    panel = document.createElement("div");
    panel.id = "nequi-usa-info-overlay";
    panel.addEventListener("click", (event) => {
      const button = event.target.closest("[data-nusa-action]");
      if (!button) return;
      const action = button.dataset.nusaAction;
      if (action === "never") closePanel(true);
      else if (action === "close") closePanel(false);
      else if (action === "next") { step = 1; render(); }
    });
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closePanel(false);
    });
    document.body.append(panel);
    render();
    panel.querySelector(".nusa-card")?.focus({ preventScroll: true });
  }

  function hasHiddenPreference() {
    try { return localStorage.getItem(hiddenKey) === "1"; } catch { return false; }
  }

  function maybeOpenBeforeLogin() {
    const path = window.location.pathname.replace(/\/+$/, "") || "/";
    if (!["/", "/ingresar"].includes(path) || !document.querySelector(loginSelector)) return;
    if (panel || dismissedForSession || hasHiddenPreference()) return;
    openPanel();
  }

  document.addEventListener("click", (event) => {
    const control = event.target.closest?.("button, a, [role='button']");
    if (!control) return;
    const label = [
      control.innerText || "",
      control.getAttribute("aria-label") || "",
      control.getAttribute("title") || "",
    ].join(" ").replace(/\s+/g, " ").trim();
    if (!/\bayuda\b/i.test(label)) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    openPanel();
  }, true);

  const observer = new MutationObserver(maybeOpenBeforeLogin);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  maybeOpenBeforeLogin();
  window.addEventListener("pageshow", maybeOpenBeforeLogin);
})();
