// A fresh document must authenticate again. Never clear remembered phone,
// device binding, or the account's registered public-key credentials.
const continuationKey = "nequi-pruebas:session-navigation";
let continueVerifiedNavigation = false;
try {
  const saved = JSON.parse(sessionStorage.getItem(continuationKey) || "null");
  sessionStorage.removeItem(continuationKey);
  continueVerifiedNavigation = !!saved &&
    saved.path === window.location.pathname &&
    Date.now() - saved.at >= 0 && Date.now() - saved.at < 10_000;
} catch {
  // Missing storage means a fresh authentication, never an unlocked fallback.
}

window.addEventListener("pageshow", (event) => {
  if (event.persisted) window.location.reload();
});

try {
  if (!continueVerifiedNavigation) {
    try {
      sessionStorage.removeItem("nequi-pruebas:transaction-pin-required");
    } catch {
      // An unknown requirement will fail closed and ask for the PIN.
    }
    const response = await fetch("/api/test/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: "{}",
      cache: "no-store",
    });
    if (!response.ok) throw new Error("No se pudo cerrar el acceso anterior.");
  }
  await import("/assets/pwa-enhancements.js?v=transaction-pin-23");
  await import("/assets/install-prompt.js?v=install-prompt-1");
  await import("/assets/home-service-flows.js?v=home-flow-3");
  await import("/assets/key-recipient-bank.mjs?v=key-bank-3");
  const { importQrBridgedApp } = await import("/assets/qr-scan-bridge.js?v=qr-bridge-6");
  await importQrBridgedApp();
} catch (error) {
  const root = document.getElementById("root");
  const message = document.createElement("p");
  message.textContent = "No se pudo abrir la app de forma segura. Revisa la conexión y vuelve a intentar.";
  const retry = document.createElement("button");
  retry.textContent = "Reintentar";
  retry.onclick = () => window.location.reload();
  root.replaceChildren(message, retry);
  root.style.cssText = "padding:32px;color:white;background:#200020;min-height:100dvh;font-family:Arial,sans-serif";
  console.error("No se pudo iniciar la aplicación:", error);
}
