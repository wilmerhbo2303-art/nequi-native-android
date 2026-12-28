(() => {
  const buttonId = "nequi-install-cta";
  const dialogId = "nequi-install-guide";
  const iosDevice = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = () =>
    window.matchMedia?.("(display-mode: standalone)").matches ||
    navigator.standalone === true;
  let installPrompt = null;

  const style = document.createElement("style");
  style.textContent = `
    #${buttonId} {
      display: block; width: min(calc(100% - 40px), 360px); min-height: 48px;
      margin: 14px auto 20px; padding: 12px 18px; border: 0; border-radius: 999px;
      background: #e40082; color: #fff; font: 700 15px/1.2 Manrope, Arial, sans-serif;
      box-shadow: 0 3px 12px rgba(32,0,32,.2); cursor: pointer;
    }
    #${buttonId}:focus-visible, #${dialogId} button:focus-visible {
      outline: 3px solid #200020; outline-offset: 3px;
    }
    #${dialogId} {
      position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center;
      padding: max(18px, env(safe-area-inset-top)) 18px max(18px, env(safe-area-inset-bottom));
      background: rgba(20, 0, 24, .72); font-family: Manrope, Arial, sans-serif;
    }
    #${dialogId} .install-card {
      width: min(100%, 380px); padding: 24px; border-radius: 18px;
      background: #fff; color: #200020; box-shadow: 0 18px 50px rgba(0,0,0,.3);
    }
    #${dialogId} h2 { margin: 0 36px 12px 0; font-size: 21px; line-height: 1.25; }
    #${dialogId} p, #${dialogId} li { font-size: 15px; line-height: 1.5; }
    #${dialogId} p { margin: 10px 0; }
    #${dialogId} ol { margin: 12px 0 16px; padding-left: 23px; }
    #${dialogId} li + li { margin-top: 8px; }
    #${dialogId} .install-note {
      padding: 10px 12px; border-radius: 10px; background: #f8eff6; font-size: 13px;
    }
    #${dialogId} .install-close {
      float: right; width: 34px; height: 34px; border: 0; border-radius: 50%;
      background: #f2ebf1; color: #200020; font-size: 22px; cursor: pointer;
    }
    #${dialogId} .install-done {
      width: 100%; min-height: 46px; margin-top: 4px; border: 0; border-radius: 24px;
      background: #e40082; color: #fff; font: 700 15px Manrope, Arial, sans-serif; cursor: pointer;
    }
  `;
  document.head.append(style);

  function closeGuide() {
    document.getElementById(dialogId)?.remove();
  }

  function showGuide() {
    closeGuide();
    const dialog = document.createElement("div");
    dialog.id = dialogId;
    dialog.setAttribute("role", "presentation");
    const steps = iosDevice
      ? [
          "En Safari, toca el botón Compartir (el cuadro con la flecha hacia arriba).",
          "Desplázate por las opciones y toca “Añadir a pantalla de inicio”.",
          "Confirma tocando “Añadir”.",
        ]
      : [
          "Abre este sitio en Chrome.",
          "Toca ⋮ y elige “Instalar app” o “Añadir a pantalla principal”.",
          "Confirma la instalación.",
        ];
    dialog.innerHTML = `
      <section class="install-card" role="dialog" aria-modal="true" aria-labelledby="nequi-install-title" tabindex="-1">
        <button class="install-close" type="button" aria-label="Cerrar">×</button>
        <h2 id="nequi-install-title">Añadir a la pantalla de inicio</h2>
        <ol>${steps.map((step) => `<li>${step}</li>`).join("")}</ol>
        <p class="install-note">Este sitio es un simulador independiente; no es la aplicación oficial de Nequi.</p>
        <button class="install-done" type="button">Entendido</button>
      </section>`;
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog || event.target.closest(".install-close, .install-done")) closeGuide();
    });
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeGuide();
    });
    document.body.append(dialog);
    dialog.querySelector(".install-card")?.focus({ preventScroll: true });
  }

  function removeInstallButton() {
    document.getElementById(buttonId)?.remove();
  }

  function mountInstallButton() {
    if (isStandalone()) {
      removeInstallButton();
      return;
    }
    if (document.getElementById(buttonId)) return;
    const phoneField = document.querySelector('[data-testid="input-celular"]');
    const anchor = phoneField?.closest("form") ||
      phoneField?.closest('[data-testid="vista-ingreso"]') ||
      phoneField?.parentElement?.parentElement;
    if (!anchor) return;

    const button = document.createElement("button");
    button.id = buttonId;
    button.type = "button";
    button.textContent = iosDevice ? "Añadir a pantalla de inicio" : "Instalar simulador";
    button.setAttribute("aria-label", "Instalar este simulador en la pantalla de inicio");
    button.addEventListener("click", async () => {
      if (!installPrompt) {
        showGuide();
        return;
      }
      const prompt = installPrompt;
      installPrompt = null;
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        if (choice?.outcome === "accepted") removeInstallButton();
        else showGuide();
      } catch {
        showGuide();
      }
    });
    anchor.insertAdjacentElement("afterend", button);
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    mountInstallButton();
  });
  window.addEventListener("appinstalled", removeInstallButton);
  new MutationObserver(mountInstallButton).observe(document.body, { childList: true, subtree: true });
  mountInstallButton();
})();
