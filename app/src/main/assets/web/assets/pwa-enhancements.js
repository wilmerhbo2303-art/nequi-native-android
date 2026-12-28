const rememberedPhoneKey = "nequi-pruebas:login-phone";
const loginPhoneSelector = '[data-testid="input-celular"]';
const restoredPhoneInputs = new WeakSet();
const sendResumeAfterAuthKey = "nequi-pruebas:resume-send-after-auth";

function markSendForResumeAfterAuth() {
  try {
    sessionStorage.setItem(sendResumeAfterAuthKey, String(Date.now()));
  } catch {}
}

function consumePendingSendResume(pathname) {
  if (pathname.replace(/\/+$/, "") !== "/inicio") return false;
  try {
    const savedRequest = sessionStorage.getItem(sendResumeAfterAuthKey);
    if (savedRequest === null) return false;
    const requestedAt = Number(savedRequest);
    sessionStorage.removeItem(sendResumeAfterAuthKey);
    return Number.isFinite(requestedAt) &&
      requestedAt <= Date.now() &&
      Date.now() - requestedAt <= 5 * 60 * 1000;
  } catch {
    return false;
  }
}

function rememberPhone(value) {
  const phone = String(value || "").replace(/\D/g, "").slice(0, 10);
  if (!/^3\d{9}$/.test(phone)) return;
  try { localStorage.setItem(rememberedPhoneKey, phone); } catch {}
}

document.addEventListener("click", (event) => {
  const accessButton = event.target?.closest?.('[data-testid="button-adquirir-acceso"]');
  if (!accessButton) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  window.location.assign("https://t.me/SatanAntiCristos");
}, true);

function continueSessionNavigation(path) {
  const target = new URL(path, window.location.href);
  if (target.pathname === "/ajustes/usuarios") {
    sessionStorage.setItem("nequi-pruebas:recipients-return-path", window.location.pathname || "/inicio");
  }
  sessionStorage.setItem("nequi-pruebas:session-navigation", JSON.stringify({
    path: target.pathname, at: Date.now(),
  }));
  window.location.replace(`${target.pathname}${target.search}${target.hash}`);
}

function navigateTransferReceipt(path) {
  const target = new URL(path, window.location.href);
  if (target.origin !== window.location.origin) return false;
  try {
    window.history.pushState(
      window.history.state,
      "",
      `${target.pathname}${target.search}${target.hash}`,
    );
    window.dispatchEvent?.(new Event("popstate"));
    return true;
  } catch {
    return false;
  }
}

function navigateBackInApp(path) {
  const target = new URL(path, window.location.href);
  if (target.origin !== window.location.origin) return false;
  try {
    window.history.replaceState(
      window.history.state,
      "",
      `${target.pathname}${target.search}${target.hash}`,
    );
    window.dispatchEvent?.(new Event("popstate"));
    return true;
  } catch {
    return false;
  }
}

function formatRememberedPhone(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 10);
  return digits.length === 10
    ? `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`
    : digits;
}

function restoreRememberedPhone() {
  const input = document.querySelector(loginPhoneSelector);
  if (!(input instanceof HTMLInputElement)) return;
  input.autocomplete = "tel-national";
  if (restoredPhoneInputs.has(input)) return;
  restoredPhoneInputs.add(input);
  if (input.value) rememberPhone(input.value);
  if (input.value) return;

  try {
    const saved = localStorage.getItem(rememberedPhoneKey);
    if (!saved) return;
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    setter?.call(input, formatRememberedPhone(saved));
    input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertReplacementText" }));
    // The supplied app is a precompiled controlled React input. Synchronize its
    // onChange too when restoration happens during a client-side route mount.
    const propsKey = Object.keys(input).find((key) => key.startsWith("__reactProps$"));
    input[propsKey]?.onChange?.({ target: input, currentTarget: input });
  } catch {
    // If browser storage is disabled, keep the login screen usable.
  }
}

document.addEventListener(
    "input",
    (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || !input.matches(loginPhoneSelector)) return;
      const digits = input.value.replace(/\D/g, "").slice(0, 10);
      try {
        if (!digits) localStorage.removeItem(rememberedPhoneKey);
        else rememberPhone(digits);
      } catch {
        // The login still works when browser storage is disabled.
      }
    },
    true,
  );

const phoneObserver = new MutationObserver(() => {
  restoreRememberedPhone();
  maybeRequestAutomaticBiometrics();
});
phoneObserver.observe(document.documentElement, { childList: true, subtree: true });
restoreRememberedPhone();
window.addEventListener("pageshow", restoreRememberedPhone);

const request = async (path, options = {}) => {
  const response = await fetch(`/api/test${path}`, {
    credentials: "same-origin",
    headers: { "content-type": "application/json", ...options.headers },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "No se pudo completar la solicitud");
    error.status = response.status;
    throw error;
  }
  return data;
};

const requestWithTimeout = async (path, options = {}, timeoutMs = 4_000) => {
  const controller = new AbortController();
  let timeoutId;
  try {
    return await Promise.race([
      request(path, { ...options, signal: controller.signal }),
      new Promise((_, reject) => {
        timeoutId = setTimeout(() => {
          controller.abort();
          reject(new Error("No se pudo consultar la seguridad de la cuenta."));
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timeoutId);
  }
};

const toBuffer = (value) => {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0)).buffer;
};
const toBase64Url = (value) => {
  let binary = "";
  for (const byte of new Uint8Array(value)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};
const publicKeyBuffers = (options) => ({
  ...options,
  challenge: toBuffer(options.challenge),
  ...(options.user ? { user: { ...options.user, id: toBuffer(options.user.id) } } : {}),
  ...(options.excludeCredentials
    ? { excludeCredentials: options.excludeCredentials.map((item) => ({ ...item, id: toBuffer(item.id) })) }
    : {}),
  ...(options.allowCredentials
    ? { allowCredentials: options.allowCredentials.map((item) => ({ ...item, id: toBuffer(item.id) })) }
    : {}),
});
const serializeCredential = (credential, create = false) => ({
  id: credential.id,
  rawId: toBase64Url(credential.rawId),
  type: credential.type,
  response: {
    clientDataJSON: toBase64Url(credential.response.clientDataJSON),
    ...(create
      ? {
          attestationObject: toBase64Url(credential.response.attestationObject),
          transports: credential.response.getTransports?.() || [],
        }
      : {
          authenticatorData: toBase64Url(credential.response.authenticatorData),
          signature: toBase64Url(credential.response.signature),
          userHandle: credential.response.userHandle ? toBase64Url(credential.response.userHandle) : null,
        }),
  },
});

let preparedBiometricLogin = null;
let biometricLoginBusy = false;
const promptedPinScreens = new WeakSet();
const loginPhone = () => {
  const input = document.querySelector(loginPhoneSelector);
  let value = input?.value || "";
  if (!value) {
    try { value = localStorage.getItem(rememberedPhoneKey) || ""; } catch {}
  }
  return String(value).replace(/\D/g, "").slice(0, 10);
};

function prepareBiometricLogin(phone = loginPhone()) {
  if (!/^3\d{9}$/.test(phone)) return null;
  const now = Date.now();
  if (preparedBiometricLogin?.phone === phone) {
    if (preparedBiometricLogin.promise && !preparedBiometricLogin.checkedAt) return preparedBiometricLogin;
    const cacheLifetime = preparedBiometricLogin.options ? 90_000 : 5_000;
    if (preparedBiometricLogin.checkedAt && now - preparedBiometricLogin.checkedAt < cacheLifetime) {
      return preparedBiometricLogin;
    }
  }

  const state = { phone, options: null, checkedAt: 0, promise: null };
  preparedBiometricLogin = state;
  state.promise = request("/webauthn/login/options", {
    method: "POST",
    body: JSON.stringify({ phone }),
  }).then((result) => {
    state.options = result.available ? result.options : null;
    state.checkedAt = Date.now();
    return state.options;
  }).catch(() => {
    state.checkedAt = Date.now();
    return null;
  });
  return state;
}

async function registerDeviceBiometrics({ notify = true } = {}) {
  if (!window.isSecureContext || !navigator.credentials || !window.PublicKeyCredential) {
    throw new Error("La huella requiere la APK WebView actualizada y una conexión HTTPS.");
  }
  const options = await request("/webauthn/register/options", { method: "POST", body: "{}" });
  const credential = await navigator.credentials.create({ publicKey: publicKeyBuffers(options) });
  if (!credential) throw new Error("El teléfono canceló el registro de la huella.");
  await request("/webauthn/register/verify", {
    method: "POST",
    body: JSON.stringify({ credential: serializeCredential(credential, true) }),
  });
  rememberPhone(options.user?.name);
  preparedBiometricLogin = null;
  if (notify) window.alert("Huella activada en este teléfono.");
}

async function signInWithDeviceBiometrics(phone = loginPhone(), preparedOptions = null) {
  if (biometricLoginBusy) return;
  biometricLoginBusy = true;
  try {
  if (!window.isSecureContext || !navigator.credentials || !window.PublicKeyCredential) {
    throw new Error("Actualiza la APK WebView y abre la app con conexión HTTPS para usar la huella.");
  }
  let options = preparedOptions;
  const state = prepareBiometricLogin(phone);
  if (!options && state) {
    if (state.options && Date.now() - state.checkedAt < 90_000) options = state.options;
    else options = await state.promise;
  }
  if (!options) {
    throw new Error("Esta cuenta todavía no tiene huella registrada. Entra con tu PIN y actívala en Perfil > Ajustes.");
  }
  const credential = await navigator.credentials.get({
    publicKey: { ...publicKeyBuffers(options), hints: ["client-device"] },
  });
  if (!credential) throw new Error("El teléfono canceló la verificación de huella.");
  await request("/webauthn/login/verify", {
    method: "POST",
    body: JSON.stringify({ credential: serializeCredential(credential) }),
  });
  rememberPhone(phone);
  continueSessionNavigation("/inicio");
  } finally {
    biometricLoginBusy = false;
    preparedBiometricLogin = null;
  }
}

function maybeRequestAutomaticBiometrics() {
  if (window.location.pathname.replace(/\/+$/, "") !== "/pin") return;
  const fingerprint = document.querySelector('[data-testid="tecla-huella"]');
  if (!fingerprint || promptedPinScreens.has(fingerprint)) return;
  const phone = loginPhone();
  if (!/^3\d{9}$/.test(phone)) return;
  promptedPinScreens.add(fingerprint);
  const state = prepareBiometricLogin(phone);
  state?.promise?.then((options) => {
    if (!options || !fingerprint.isConnected || window.location.pathname !== "/pin") return;
    return signInWithDeviceBiometrics(phone, options);
  }).catch((error) => {
    // Cancellation leaves the normal PIN screen available; never repeat the
    // native prompt on every React render.
    if (error?.name !== "NotAllowedError" && error?.name !== "AbortError") showBiometricError(error);
  });
}

function showBiometricError(error) {
  if (error?.name === "NotAllowedError") {
    window.alert("No se pudo verificar. Cancela el aviso del teléfono o activa primero la huella en Perfil > Ajustes > Huella digital.");
    return;
  }
  window.alert(error?.message || "No se pudo completar la verificación biométrica.");
}

const styles = `
  #nequi-send-layer {
    position: fixed; inset: 0; z-index: 2147483000; width: 100%; height: 100dvh;
    max-width: 430px; margin: 0 auto; left: 50%; transform: translateX(-50%);
    background: #fff; opacity: 1; color: #200020; font-family: Manrope, Arial, sans-serif;
    -webkit-backdrop-filter: none; backdrop-filter: none;
    overflow: hidden; -webkit-tap-highlight-color: transparent;
  }
  #nequi-send-layer * { box-sizing: border-box; }
  body.nequi-send-open > #root { visibility: hidden; }
  body.nequi-send-open { background: #fff; }
  #nequi-send-layer .ns-screen { height: 100%; display: flex; flex-direction: column; padding-top: env(safe-area-inset-top); }
  #nequi-send-layer .ns-scroll { flex: 1; overflow-y: auto; overscroll-behavior: contain; }
  #nequi-send-layer .ns-back-row { height: clamp(58px, 16.5vw, 66px); padding: 10px clamp(14px, 4.8vw, 19px) 0; display: flex; align-items: flex-start; }
  #nequi-send-layer button { font: inherit; color: inherit; cursor: pointer; }
  #nequi-send-layer .ns-back, #nequi-send-layer .ns-help {
    border: 0; background: transparent; padding: 0; width: 34px; height: 34px; display: grid; place-items: center;
  }
  #nequi-send-layer .ns-back svg { width: 28px; height: 28px; }
  #nequi-send-layer .ns-title { margin: 8px clamp(15px, 5vw, 20px) clamp(14px, 5vw, 20px); font-size: clamp(20px, 6.7vw, 27px); line-height: 1.2; font-weight: 700; letter-spacing: -.5px; }
  #nequi-send-layer .ns-cards { display: grid; gap: clamp(6px, 2vw, 8px); margin: 0 clamp(14px, 4.5vw, 18px); }
  #nequi-send-layer .ns-option {
    min-height: clamp(64px, 18vw, 72px); border: 1px solid #e9e6e8; background: #fff; box-shadow: 0 2px 5px #2000201c;
    display: flex; align-items: center; padding: 8px clamp(12px, 5vw, 20px) 8px clamp(14px, 6.2vw, 25px); text-align: left; width: 100%;
  }
  #nequi-send-layer .ns-option-icon { width: clamp(36px, 12vw, 48px); height: 40px; display: grid; place-items: center; margin-right: clamp(10px, 4.5vw, 18px); }
  #nequi-send-layer .ns-option-icon img, #nequi-send-layer .ns-option-icon svg { width: clamp(24px, 6.7vw, 27px); height: clamp(24px, 6.7vw, 27px); object-fit: contain; }
  #nequi-send-layer .ns-option-text { flex: 1; min-width: 0; }
  #nequi-send-layer .ns-option-name { display: block; font-size: clamp(15px, 4.2vw, 17px); line-height: 1.35; font-weight: 600; }
  #nequi-send-layer .ns-option-sub { display: block; color: #666; font-size: clamp(13px, 3.8vw, 15px); line-height: 1.35; }
  #nequi-send-layer .ns-chevron { width: 22px; height: 22px; flex: none; }
  #nequi-send-layer .ns-frequent { margin-top: auto; padding: 0 0 calc(env(safe-area-inset-bottom) + 14px); }
  #nequi-send-layer .ns-frequent-title { height: clamp(40px, 10.7vw, 43px); display: flex; align-items: center; gap: 10px; padding: 0 clamp(18px, 6.7vw, 27px); font-size: clamp(14px, 4vw, 16px); }
  #nequi-send-layer .ns-frequent-title svg { width: 24px; height: 24px; flex: none; }
  #nequi-send-layer .ns-contact-list { display: flex; gap: 14px; overflow-x: auto; padding: 8px 18px 0; scrollbar-width: none; }
  #nequi-send-layer .ns-contact-list::-webkit-scrollbar { display: none; }
  #nequi-send-layer .ns-contact { flex: 0 0 62px; border: 0; background: transparent; padding: 0; text-align: center; }
  #nequi-send-layer .ns-phone-icon { width: 54px; height: 56px; margin: 0 auto 4px; border: 1.5px solid #200020; border-radius: 14px; display: grid; place-items: center; }
  #nequi-send-layer .ns-phone-icon svg { width: 21px; height: 28px; }
  #nequi-send-layer .ns-contact-name { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; text-transform: uppercase; }
  #nequi-send-layer .ns-empty { margin: 0 21px; color: #666; font-size: 13px; }
  #nequi-send-layer .ns-empty button { border: 0; background: none; color: #c8277d; text-decoration: underline; padding: 0; }
  #nequi-send-layer .ns-form { display: flex; flex-direction: column; min-height: 0; flex: 1; }
  #nequi-send-layer .ns-top { display: flex; justify-content: space-between; align-items: flex-start; padding-right: 20px; }
  #nequi-send-layer .ns-top .ns-title { margin-top: 8px; margin-bottom: 21px; }
  #nequi-send-layer .ns-help { border: 1.5px solid #200020; border-radius: 50%; width: 26px; height: 26px; margin-top: 5px; font-size: 17px; font-weight: 600; }
  #nequi-send-layer .ns-bank-top { padding-right: 18px; }
  #nequi-send-layer .ns-bank-header-actions { display: flex; align-items: center; gap: 18px; padding-top: 8px; }
  #nequi-send-layer .ns-bank-header-actions button { width: 28px; height: 30px; padding: 0; border: 0; background: transparent; font-size: 26px; line-height: 1; }
  #nequi-send-layer .ns-bank-header-actions .ns-bank-down { display: grid; place-items: center; }
  #nequi-send-layer .ns-bank-header-actions .ns-bank-down svg { width: 19px; height: 19px; transform: rotate(90deg); }
  #nequi-send-layer .ns-bank-info { display: flex; align-items: center; gap: 12px; margin: 0 18px 12px; padding: 14px 16px; border-radius: 4px; background: #e1f8fa; color: #153f49; font-size: 15px; line-height: 1.35; }
  #nequi-send-layer .ns-bank-info svg { flex: none; width: 25px; height: 25px; color: #267b84; }
  #nequi-send-layer .ns-bank-account-type { position: relative; display: block; height: 64px; margin: 0 18px 10px; }
  #nequi-send-layer .ns-bank-account-type select { appearance: none; width: 100%; height: 100%; padding: 0 44px 0 22px; border: 0; border-radius: 3px; outline-color: #ca2480; background: #f8f5f8; color: #200020; font: 17px Manrope, Arial, sans-serif; }
  #nequi-send-layer .ns-bank-account-type select:invalid { color: #200020; }
  #nequi-send-layer .ns-bank-account-type svg { position: absolute; right: 20px; top: 22px; width: 20px; height: 20px; pointer-events: none; }
  #nequi-send-layer .ns-bank-screen .ns-recipient { padding-right: 22px; }
  #nequi-send-layer .ns-bank-favorite { min-height: 56px; display: flex; align-items: center; gap: 12px; margin: 0 24px 14px; padding: 0 14px; border: 1px solid #f1edf1; border-radius: 7px; }
  #nequi-send-layer .ns-bank-favorite .ns-favorite-star { width: 28px; height: 28px; flex: none; color: #200020; }
  #nequi-send-layer .ns-bank-favorite-label { flex: 1; font-size: 16px; }
  #nequi-send-layer .ns-bank-switch { width: 62px; height: 32px; padding: 3px; border-radius: 18px; background: #686868; display: flex; align-items: center; }
  #nequi-send-layer .ns-bank-switch span { width: 24px; height: 24px; border-radius: 50%; background: #fff; }
  #nequi-send-layer .ns-bank-warning { display: flex; gap: 12px; align-items: flex-start; margin: 0 0 15px; padding: 13px 14px; border-radius: 7px; background: #48cbdc; color: #123b4a; font-size: 15px; line-height: 1.4; }
  #nequi-send-layer .ns-bank-warning svg { width: 24px; height: 24px; flex: none; }
  #nequi-send-layer .ns-review-warning-toast {
    position: fixed !important; top: calc(env(safe-area-inset-top, 0px) + 8px); left: 50%; z-index: 100;
    width: min(430px, calc(100vw - 24px)); margin: 0 !important; border-radius: 5px !important;
    box-shadow: 0 8px 24px #20002030; pointer-events: none; opacity: 0; transform: translate(-50%, -12px);
    transition: opacity .22s ease, transform .22s ease;
  }
  #nequi-send-layer .ns-review-warning-toast.is-visible { opacity: 1; transform: translate(-50%, 0); }
  #nequi-send-layer .ns-review-warning-toast.is-dismissing { opacity: 0; transform: translate(-50%, -10px); }
  #nequi-send-layer .ns-field { position: relative; min-height: clamp(56px, 16vw, 64px); margin: 0 clamp(14px, 4.5vw, 18px) 10px; padding: 0 clamp(14px, 5.5vw, 22px); background: #f8f5f8; border-radius: 3px; display: flex; align-items: center; }
  #nequi-send-layer .ns-field input, #nequi-send-layer .ns-field textarea {
    width: 100%; border: 0; outline: 0; background: transparent; color: #200020; font: clamp(16px, 4vw, 17px) Manrope, Arial, sans-serif;
  }
  #nequi-send-layer .ns-field input::placeholder, #nequi-send-layer .ns-field textarea::placeholder { color: #200020; opacity: 1; }
  #nequi-send-layer .ns-field .ns-add-contact { position: absolute; right: 20px; width: 30px; height: 30px; border: 0; padding: 0; background: transparent; }
  #nequi-send-layer .ns-field .ns-add-contact img { width: 100%; height: 100%; }
  #nequi-send-layer .ns-recipient { padding-right: 60px; }
  #nequi-send-layer .ns-hint { margin: -1px 18px 10px; color: #777; font-size: 13px; min-height: 16px; }
  #nequi-send-layer .ns-hint.ns-error { color: #a30045; }
  #nequi-send-layer .ns-message { height: 122px; align-items: flex-start; padding-top: 27px; }
  #nequi-send-layer .ns-message textarea { height: 84px; resize: none; }
  #nequi-send-layer .ns-source-title { margin: 11px 18px 9px; font-size: 18px; font-weight: 600; }
  #nequi-send-layer .ns-source { height: 64px; display: flex; align-items: center; margin: 0 18px; background: #fff; border-radius: 8px; box-shadow: 0 1px 5px #20002030; padding: 0 10px; }
  #nequi-send-layer .ns-source img { width: 48px; height: 48px; object-fit: contain; }
  #nequi-send-layer .ns-source-name { margin-left: 12px; font-size: 17px; flex: 1; }
  #nequi-send-layer .ns-breb-header { height: 58px; display: grid; grid-template-columns: 44px 1fr 44px; align-items: center; padding: 0 16px; }
  #nequi-send-layer .ns-breb-header .ns-back { justify-self: start; }
  #nequi-send-layer .ns-breb-brand { text-align: center; font-size: 23px; font-weight: 700; }
  #nequi-send-layer .ns-breb-qr-screen .ns-breb-brand { font-size: 26px; }
  #nequi-send-layer .ns-breb-title { margin: 5px 20px 16px; font-size: 22px; font-weight: 500; }
  #nequi-send-layer .ns-breb-key-screen .ns-breb-title { margin: 8px 22px 10px; font-size: 23px; line-height: 1.27; }
  #nequi-send-layer .ns-breb-qr-screen .ns-breb-title { margin: 16px 20px 18px; font-size: clamp(23px, 6.4vw, 27px); line-height: 1.2; font-weight: 600; }
  #nequi-send-layer .ns-breb-qr-recipient-details { margin: 0 18px 10px; }
  #nequi-send-layer .ns-breb-qr-recipient-details[hidden], #nequi-send-layer .ns-breb-qr-status[hidden] { display: none; }
  #nequi-send-layer .ns-breb-qr-data-card {
    min-height: 66px; display: flex; flex-direction: column; justify-content: center; gap: 3px;
    margin-bottom: 8px; padding: 9px 22px; border-radius: 5px; background: #f8f5f8;
  }
  #nequi-send-layer .ns-breb-qr-screen .ns-breb-qr-data-card { margin-bottom: 5px; }
  #nequi-send-layer .ns-breb-qr-screen .ns-breb-qr-data-card:last-child { margin-bottom: 0; }
  #nequi-send-layer .ns-breb-qr-data-card span, #nequi-send-layer .ns-breb-qr-tip-card span { color: #706a72; font-size: 14px; line-height: 20px; }
  #nequi-send-layer .ns-breb-qr-data-card strong, #nequi-send-layer .ns-breb-qr-tip-card strong { color: #200020; font-size: 17px; line-height: 22px; font-weight: 500; }
  #nequi-send-layer .ns-breb-qr-status { margin: 0 22px 13px; color: #706a72; font-size: 13px; line-height: 19px; }
  #nequi-send-layer .ns-breb-qr-amount { min-height: 66px; margin: 0 18px 18px; padding: 0 22px; border-radius: 5px; background: #f8f5f8; }
  #nequi-send-layer .ns-breb-qr-screen .ns-breb-qr-amount { margin-bottom: 19px; }
  #nequi-send-layer .ns-breb-qr-amount input { font-size: 17px; }
  #nequi-send-layer .ns-breb-qr-tip-card {
    min-height: 66px; display: flex; flex-direction: column; justify-content: center; gap: 3px;
    margin: 0 18px 17px; padding: 9px 22px; border-radius: 5px; background: #f8f5f8;
  }
  #nequi-send-layer .ns-breb-qr-screen .ns-breb-qr-tip-card { margin-bottom: 21px; }
  #nequi-send-layer .ns-breb-qr-screen .ns-source-title { margin: 0 18px 14px; font-size: 18px; line-height: 24px; font-weight: 700; }
  #nequi-send-layer .ns-breb-qr-screen .ns-source { height: 64px; border: 1px solid #e7e4e8; border-radius: 5px; box-shadow: none; padding: 0 6px; }
  #nequi-send-layer .ns-breb-qr-screen .ns-source img { width: 54px; height: 54px; }
  #nequi-send-layer .ns-breb-qr-screen .ns-source-name { font-size: 18px; }
  #nequi-send-layer .ns-breb-qr-screen .ns-footer { padding: 21px 20px calc(env(safe-area-inset-bottom) + 47px); box-shadow: 0 -2px 8px #2000200d; }
  #nequi-send-layer .ns-breb-qr-screen .ns-footer-note { display: none; }
  #nequi-send-layer .ns-breb-qr-screen .ns-breb-total { margin-bottom: 8px; font-size: 18px; font-weight: 600; }
  #nequi-send-layer .ns-breb-qr-screen .ns-breb-total strong { font-size: 22px; }
  #nequi-send-layer .ns-breb-qr-screen .ns-continue { height: 55px; font-size: 18px; }
  #nequi-send-layer .ns-breb-qr-exit { display: block; width: 100%; height: 44px; margin-top: 6px; border: 0; background: transparent; color: #b32377 !important; font-size: 18px; }
  #nequi-send-layer .ns-breb-key-tagline { margin: 0 22px 23px; font-size: 16px; line-height: 1.35; font-weight: 700; }
  #nequi-send-layer .ns-breb-key-field-label { display: block; margin: 0 20px 7px; font-size: 14px; line-height: 19px; font-weight: 600; }
  #nequi-send-layer .ns-breb-key-helper { margin: 0 20px 13px; color: #6f6670; font-size: 12px; line-height: 17px; }
  #nequi-send-layer .ns-breb-key-screen .ns-breb-amount-label { margin-top: 3px; }
  #nequi-send-layer .ns-breb-key-screen .ns-message { height: 86px; align-items: center; padding-top: 0; }
  #nequi-send-layer .ns-breb-key-screen .ns-message textarea { height: 62px; }
  #nequi-send-layer .ns-breb-key-screen .ns-source-title { margin-top: 8px; font-size: 15px; }
  #nequi-send-layer .ns-breb-key-exit { display: block; width: 100%; height: 38px; border: 0; background: transparent; color: #b32377 !important; font-size: 14px; }
  #nequi-send-layer .ns-breb-key-screen .ns-footer { padding-top: 9px; }
  #nequi-send-layer .ns-breb-recipient { margin: 0 28px 12px; display: grid; gap: 3px; }
  #nequi-send-layer .ns-breb-recipient span, #nequi-send-layer .ns-breb-destination span, #nequi-send-layer .ns-breb-destination label { color: #6f6670; font-size: 12px; }
  #nequi-send-layer .ns-breb-recipient strong { font-size: 16px; font-weight: 500; }
  #nequi-send-layer .ns-breb-destination { margin: 0 28px 14px; display: grid; gap: 3px; }
  #nequi-send-layer .ns-breb-destination strong { font-size: 16px; font-weight: 500; letter-spacing: .15px; }
  #nequi-send-layer .ns-breb-bank-edit input { width: 100%; min-height: 34px; padding: 0; border: 0; border-bottom: 1px solid #d8d1d8; border-radius: 0; outline: 0; background: transparent; color: #200020; font: 16px Manrope, Arial, sans-serif; }
  #nequi-send-layer .ns-breb-bank-edit input::placeholder { color: #8a818b; opacity: 1; }
  #nequi-send-layer .ns-breb-amount-label { margin: 0 28px 3px; color: #6f6670; font-size: 13px; }
  #nequi-send-layer .ns-breb-amount { min-height: 47px; margin: 0 28px 10px; padding: 0; background: transparent; border-bottom: 1px solid #d8d1d8; border-radius: 0; }
  #nequi-send-layer .ns-breb-amount .ns-currency { font-size: 18px; }
  #nequi-send-layer .ns-breb-amount input { padding-left: 8px; font-size: 18px; }
  #nequi-send-layer .ns-breb-tip { margin: 3px 28px 12px; }
  #nequi-send-layer .ns-breb-tip h2 { margin: 0 0 2px; font-size: 14px; font-weight: 600; }
  #nequi-send-layer .ns-breb-tip p { margin: 0 0 9px; color: #777; font-size: 12px; }
  #nequi-send-layer .ns-breb-tip-options { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  #nequi-send-layer .ns-breb-tip-option { min-height: 52px; padding: 5px 3px; border: 1px solid transparent; border-radius: 5px; background: #fff; color: #5c5660; text-align: left; font-size: 11px !important; line-height: 1.3; }
  #nequi-send-layer .ns-breb-tip-option span { display: block; }
  #nequi-send-layer .ns-breb-tip-option[aria-pressed="true"] { border-color: #da0081; background: #fff5fb; color: #200020; }
  #nequi-send-layer .ns-breb-tip-custom { margin-top: 8px; }
  #nequi-send-layer .ns-breb-tip-custom[hidden] { display: none; }
  #nequi-send-layer .ns-breb-tip-custom input { width: 100%; height: 40px; padding: 0 10px; border: 1px solid #d8d1d8; border-radius: 4px; background: #fff; color: #200020; font: 14px Manrope, Arial, sans-serif; }
  #nequi-send-layer .ns-breb-account-type { margin: -5px 28px 14px; color: #777; font-size: 12px; }
  #nequi-send-layer .ns-qr-recipient-name { margin: 0 18px 12px; display: grid; gap: 3px; }
  #nequi-send-layer .ns-qr-recipient-name span { color: #777; font-size: 12px; }
  #nequi-send-layer .ns-qr-recipient-name strong { font-size: 14px; font-weight: 500; }
  #nequi-send-layer .ns-breb-total { display: flex; justify-content: space-between; align-items: center; margin: 0 0 9px; font-size: 14px; }
  #nequi-send-layer .ns-breb-total strong { font-size: 16px; font-weight: 600; }
  #nequi-send-layer .ns-review-background { position: absolute; inset: 0; z-index: 0; opacity: .45; pointer-events: none; }
  #nequi-send-layer .ns-review-backdrop { position: absolute; inset: 0; z-index: 1; background: #20002042; }
  #nequi-send-layer .ns-review-sheet { position: absolute; z-index: 2; left: 0; right: 0; bottom: 0; max-height: 88%; overflow: auto; padding: 22px 18px calc(env(safe-area-inset-bottom) + 14px); border-radius: 23px 23px 0 0; background: #fff; box-shadow: 0 -5px 22px #20002025; animation: ns-breb-sheet-in 260ms cubic-bezier(.22,.72,.2,1) both; }
  #nequi-send-layer .ns-review-close { position: absolute; right: 16px; top: 12px; width: 32px; height: 32px; border: 0; background: transparent; font-size: 23px; }
  #nequi-send-layer .ns-review-sheet h2 { margin: 16px 28px 16px 0; font-size: 19px; line-height: 1.25; font-weight: 700; }
  #nequi-send-layer .ns-review-sheet .ns-review-row { min-height: 42px; display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; padding: 5px 0; border-bottom: 1px solid #eee9ee; font-size: 12px; }
  #nequi-send-layer .ns-review-sheet .ns-review-row strong { max-width: 58%; text-align: right; font-weight: 500; }
  #nequi-send-layer .ns-review-sheet .ns-review-source { margin: 13px 0 4px; color: #555; font-size: 12px; }
  #nequi-send-layer .ns-review-sheet .ns-review-total { display: flex; justify-content: space-between; padding: 8px 0 12px; font-size: 14px; }
  #nequi-send-layer .ns-review-sheet .ns-continue { height: 48px; }
  #nequi-send-layer .ns-review-sheet .ns-correct { width: 100%; height: 38px; margin-top: 8px; border: 1px solid #d8d1d8; border-radius: 4px; background: #fff; font-size: 13px; }
  #nequi-send-layer .ns-review-backdrop.ns-breb-key-review-backdrop { background: rgba(0, 0, 0, .4); }
  #nequi-send-layer .ns-review-sheet.ns-breb-key-review {
    min-height: 73.4dvh;
    max-height: 88dvh;
    padding:
      clamp(56px, 16.667vw, 72px)
      clamp(14px, 4.167vw, 18px)
      calc(env(safe-area-inset-bottom) + clamp(4px, 1.111vw, 5px));
    border-radius: clamp(21px, 6.667vw, 28px) clamp(21px, 6.667vw, 28px) 0 0;
    box-shadow: 0 -3px 14px #20002018;
  }
  #nequi-send-layer .ns-breb-key-review .ns-review-close {
    top: clamp(17px, 5.278vw, 23px); right: clamp(10px, 3.333vw, 14px);
    width: clamp(25px, 7.778vw, 33px); height: clamp(25px, 7.778vw, 33px);
    color: #200020; font-size: clamp(20px, 6.111vw, 26px);
    line-height: clamp(25px, 7.778vw, 33px); font-weight: 300;
  }
  #nequi-send-layer .ns-breb-key-review h2 {
    margin: 0 clamp(16px, 5vw, 21px) clamp(10px, 3.333vw, 14px) 0;
    font-size: clamp(22px, 6.667vw, 28px);
    line-height: clamp(26px, 8.056vw, 34px);
    font-weight: 600; letter-spacing: -.45px;
  }
  #nequi-send-layer .ns-breb-key-review .ns-review-summary { margin: 0; }
  #nequi-send-layer .ns-breb-key-review .ns-review-row {
    display: block; min-height: 0;
    margin: 0 clamp(7px, 2.222vw, 9px) clamp(14px, 4.444vw, 18px);
    padding: 0; border: 0;
    font-size: clamp(12px, 3.889vw, 16px);
    line-height: clamp(15px, 4.722vw, 19px);
  }
  #nequi-send-layer .ns-breb-key-review .ns-review-row span {
    display: block; color: #c82a7f;
    font-size: clamp(12px, 3.889vw, 16px);
    line-height: clamp(15px, 4.722vw, 19px);
  }
  #nequi-send-layer .ns-breb-key-review .ns-review-row strong {
    display: block; max-width: none; margin-top: 1px; text-align: left;
    color: #200020; font-size: clamp(14px, 4.444vw, 18px);
    line-height: clamp(18px, 5.556vw, 22px); font-weight: 400;
  }
  #nequi-send-layer .ns-breb-key-review .ns-review-source {
    display: block; width: auto; height: auto; min-height: 0;
    margin: 0 clamp(7px, 2.222vw, 9px) clamp(11px, 3.611vw, 15px);
    padding: 0; border: 0; border-radius: 0;
    background: transparent; box-shadow: none; color: #696469;
    font-size: clamp(14px, 4.444vw, 18px);
    line-height: clamp(17px, 5.556vw, 22px);
  }
  #nequi-send-layer .ns-breb-key-review .ns-source {
    height: clamp(50px, 15.278vw, 63px);
    min-height: clamp(50px, 15.278vw, 63px);
    margin: 0 0 clamp(26px, 8.333vw, 36px);
    padding: clamp(7px, 2.222vw, 9px);
    border: 1px solid #e5e1e5; border-radius: 4px; box-shadow: none;
  }
  #nequi-send-layer .ns-breb-key-review .ns-source img {
    width: clamp(34px, 10.556vw, 43px); height: clamp(34px, 10.556vw, 43px);
  }
  #nequi-send-layer .ns-breb-key-review .ns-source-name {
    margin-left: clamp(7px, 2.5vw, 11px);
    font-size: clamp(14px, 4.444vw, 18px);
  }
  #nequi-send-layer .ns-breb-key-review .ns-continue {
    width: calc(100% - 12px); height: clamp(42px, 13.333vw, 56px);
    margin: 0 6px; border-radius: 4px; background: #c82a7f;
    font-size: clamp(14px, 4.444vw, 18px);
  }
  #nequi-send-layer .ns-breb-key-review .ns-correct {
    width: calc(100% - 12px); height: clamp(42px, 13.333vw, 56px);
    margin: clamp(12px, 4.167vw, 16px) 6px 0;
    border: 1px solid #200020; border-radius: 4px; background: #fff;
    font-size: clamp(14px, 4.444vw, 18px);
  }
  #nequi-send-layer .ns-breb-key-review .ns-review-error:empty { display: none; }
  @keyframes ns-breb-sheet-in { from { transform: translateY(22px); opacity: .7; } to { transform: translateY(0); opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { #nequi-send-layer .ns-review-sheet { animation: none; } }
  #nequi-send-layer .ns-account-types { margin: 0 18px 12px; padding: 0; border: 0; }
  #nequi-send-layer .ns-account-types legend { margin-bottom: 8px; font-size: 14px; font-weight: 600; }
  #nequi-send-layer .ns-account-type-options { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  #nequi-send-layer .ns-account-type-choice {
    min-height: 46px; display: flex; align-items: center; gap: 8px; padding: 8px 12px;
    border: 1px solid #d8d1d8; border-radius: 8px; background: #fff; font-size: 14px;
  }
  #nequi-send-layer .ns-account-type-choice input { width: 17px; height: 17px; margin: 0; accent-color: #da0081; }
  #nequi-send-layer .ns-account-type-choice:has(input:checked) { border-color: #da0081; background: #fff5fb; }
  #nequi-send-layer .ns-footer { padding: 12px 24px calc(env(safe-area-inset-bottom) + 20px); background: #fff; }
  #nequi-send-layer .ns-footer-note { min-height: 15px; text-align: center; color: #777; font-size: 11px; margin-bottom: 7px; }
  #nequi-send-layer .ns-continue {
    height: clamp(50px, 13.5vw, 54px); width: 100%; border: 0; border-radius: 4px; color: #fff; background: #da0081;
    font-size: clamp(16px, 4.5vw, 18px); font-weight: 500;
  }
  #nequi-send-layer .ns-continue.ns-loading { display: flex; align-items: center; justify-content: center; gap: 10px; }
  @keyframes ns-continue-spin { to { transform: rotate(360deg); } }
  #nequi-send-layer .ns-continue-spinner {
    width: 18px; height: 18px; flex: 0 0 18px; border: 2px solid #ffffff80;
    border-top-color: #fff; border-radius: 50%; animation: ns-continue-spin .75s linear infinite;
  }
  #nequi-send-layer .ns-continue-loader {
    position:relative; width:34px; height:30px; flex:0 0 34px; overflow:visible;
  }
  #nequi-send-layer .ns-continue-loader .nq-square-loader {
    position:absolute; left:50%; top:50%; transform:translate(-50%,-50%) scale(.5); transform-origin:center;
  }
  @media (prefers-reduced-motion: reduce) { #nequi-send-layer .ns-continue-spinner { animation-duration: 1.5s; } }
  #nequi-send-layer .ns-continue:disabled { background: #e77cbd; cursor: not-allowed; }
  #nequi-send-layer .ns-review-screen .ns-top { height: 54px; flex: none; }
  #nequi-send-layer .ns-review-screen.ns-bancolombia-account-review {
    display: flex; flex-direction: column; min-height: 100%; height: 100%;
    background: #fff; color: #200020;
  }
  #nequi-send-layer .ns-bancolombia-account-review .ns-scroll {
    flex: 1; min-height: 0; overflow-y: auto; padding-bottom: 20px;
  }
  #nequi-send-layer .ns-bancolombia-account-review .ns-top {
    height: 54px; flex: none; padding: 0 18px;
  }
  #nequi-send-layer .ns-bancolombia-review-title {
    margin: 16px 28px 16px; font-size: 23px; line-height: 29px; font-weight: 700;
  }
  #nequi-send-layer .ns-bancolombia-review-warning {
    display: flex; align-items: flex-start; gap: 10px;
    margin: 0 28px 32px; padding: 13px 15px;
    border-radius: 4px; background: #e1f7fb; color: #32102e;
    font-size: 13px; line-height: 18px;
  }
  #nequi-send-layer .ns-bancolombia-review-warning svg {
    width: 19px; height: 19px; flex: 0 0 19px; margin-top: 1px;
    color: #34838e;
  }
  #nequi-send-layer .ns-bancolombia-review-warning p { margin: 0; }
  #nequi-send-layer .ns-bancolombia-review-warning strong { font-weight: 700; }
  #nequi-send-layer .ns-bancolombia-review-fields { margin: 0 28px; }
  #nequi-send-layer .ns-bancolombia-review-field {
    display: block; margin: 0 0 14px; font-size: 14px; line-height: 19px;
  }
  #nequi-send-layer .ns-bancolombia-review-field span,
  #nequi-send-layer .ns-bancolombia-review-field strong { display: block; }
  #nequi-send-layer .ns-bancolombia-review-field strong {
    margin-top: 2px; font-size: 16px; line-height: 21px; font-weight: 400;
  }
  #nequi-send-layer .ns-bancolombia-review-footer {
    flex: none; padding: 8px 20px calc(env(safe-area-inset-bottom) + 18px);
    background: #fff;
  }
  #nequi-send-layer .ns-bancolombia-review-footer .ns-review-error { margin-bottom: 4px; }
  #nequi-send-layer .ns-bancolombia-review-send {
    width: 100%; height: 52px; border: 0; border-radius: 4px;
    background: #d90080; color: #fff; font: 500 17px Manrope, sans-serif;
  }
  #nequi-send-layer .ns-bancolombia-review-correct {
    display: block; min-height: 35px; margin: 8px auto 0; padding: 0 8px;
    border: 0; background: transparent; color: #200020;
    font: 500 14px Manrope, sans-serif; text-decoration: underline;
  }
  #nequi-send-layer .ns-review-title {
    margin: 8px 16px 22px; font-size: 24px; line-height: 1.25; font-weight: 700; letter-spacing: -.35px;
  }
  #nequi-send-layer .ns-review-subtitle {
    margin: 0 16px 18px; font-size: 18px; line-height: 24px; font-weight: 700;
  }
  #nequi-send-layer .ns-review-summary { margin: 0 16px; }
  #nequi-send-layer .ns-review-row {
    min-height: 47px; display: flex; align-items: center; justify-content: space-between; gap: 14px;
    border-bottom: 1px solid #e7e3e7; font-size: 15px; line-height: 21px;
  }
  #nequi-send-layer .ns-review-row strong {
    text-align: right; font-size: 18px; line-height: 22px; font-weight: 700; color: #200020;
  }
  #nequi-send-layer .ns-review-row .ns-review-name { color: #c2267d; font-size: 20px; }
  #nequi-send-layer .ns-review-source-title {
    margin: 22px 16px 17px; font-size: 17px; line-height: 23px; font-weight: 700;
  }
  #nequi-send-layer .ns-review-source {
    height: 56px; margin: 0 16px; padding: 5px 9px; border: 1px solid #dedade;
    border-radius: 4px; display: flex; align-items: center; gap: 9px;
  }
  #nequi-send-layer .ns-review-source img { width: 42px; height: 42px; object-fit: contain; }
  #nequi-send-layer .ns-review-source span { font-size: 17px; color: #49434a; }
  #nequi-send-layer .ns-review-footer {
    flex: none; padding: 0 28px calc(env(safe-area-inset-bottom) + 22px); background: #fff;
  }
  #nequi-send-layer .ns-review-total {
    min-height: 45px; margin-bottom: 17px; display: flex; align-items: center; justify-content: space-between;
    font-size: 16px; font-weight: 700;
  }
  #nequi-send-layer .ns-review-total strong { color: #c2267d; font-size: 28px; line-height: 34px; }
  #nequi-send-layer .ns-review-footer .ns-continue,
  #nequi-send-layer .ns-correct {
    width: 100%; height: 50px; border-radius: 4px; font-size: 17px; font-weight: 500;
  }
  #nequi-send-layer .ns-review-footer .ns-continue { margin-bottom: 10px; }
  #nequi-send-layer .ns-correct { border: 1px solid #200020; background: #fff; }
  #nequi-send-layer .ns-review-error { min-height: 15px; margin: 0 0 5px; text-align: center; color: #a30045; font-size: 12px; }
  #nequi-send-layer .ns-review-error:empty { display: none; }
  @media (max-height: 720px) {
    #nequi-send-layer .ns-frequent { margin-top: 24px; }
    #nequi-send-layer .ns-message { height: 88px; padding-top: 19px; }
  }
`;

const channels = [
  { id: "nequi", name: "Nequi", sub: "A otro número de Nequi", icon: "/orig/user_image.svg" },
  { id: "bancolombia", name: "Bancolombia", sub: "Cuenta ahorro o corriente", icon: "/orig/send_out.svg" },
  { id: "key", name: "Enviar con llaves de Bre-B", sub: "A otros bancos gratis y de una", icon: "/orig/key.svg" },
  { id: "other", name: "Otros bancos", sub: "Montos altos, puede tardar más", icon: "/orig/bre_b.svg" },
];
let layer;
let contacts = [];
let wallet = { balanceCents: 0 };
let channel = "nequi";
let selectedContact = null;
let transferDraft = null;
let pendingRoute = false;
let dataPromise = null;
const digits = (value) => (value || "").replace(/\D/g, "");
const formatCop = (cents) => `$ ${(cents / 100).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const responsiveViewStyles = `
  :root {
    --nequi-fluid-body: clamp(14px, 4vw, 16px);
    --nequi-fluid-label: clamp(12px, 3.5vw, 14px);
  }
  #root { font-size: var(--nequi-fluid-body); }
  [data-testid="vista-servicios"] { max-width: 100vw; overflow-x: hidden; }
  [data-testid="vista-servicios"] h1 { font-size: clamp(20px, 6.2vw, 25px) !important; line-height: 1.18 !important; }
  [data-testid="vista-servicios"] [data-testid="grid-categorias"] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  [data-testid="vista-servicios"] [data-testid="grid-categorias"] > button {
    min-width: 0; height: auto !important; min-height: clamp(60px, 18vw, 72px); padding: 8px clamp(8px, 2.7vw, 11px) !important;
    gap: clamp(6px, 2vw, 8px); font-size: clamp(13px, 3.5vw, 14px) !important; line-height: 1.25 !important; overflow-wrap: anywhere;
  }
  [data-testid="vista-servicios"] [data-testid="grid-categorias"] > button svg { width: clamp(24px, 7vw, 28px); height: clamp(24px, 7vw, 28px); flex: 0 0 clamp(24px, 7vw, 28px); }
  [data-testid="vista-servicios"] button span, [data-testid="vista-categoria"] button span,
  [data-testid="resultados-servicios"] button span { min-width: 0; overflow-wrap: anywhere; word-break: normal; }
  [data-testid="vista-categoria"] h1 { font-size: clamp(20px, 6vw, 24px) !important; line-height: 1.2 !important; }
  [data-testid="vista-categoria"] button, [data-testid="resultados-servicios"] button {
    min-width: 0; height: auto !important; min-height: clamp(54px, 14.5vw, 58px); padding: 8px clamp(9px, 3vw, 12px) !important;
    gap: clamp(7px, 2.5vw, 10px); font-size: clamp(13px, 3.75vw, 15px) !important; line-height: 1.25 !important;
  }
  body.nequi-compact-movements #root h1 { font-size: clamp(19px, 5.5vw, 22px) !important; line-height: 1.2 !important; }
  body.nequi-compact-movements #root input[data-testid="input-buscar"] { font-size: clamp(13px, 3.5vw, 14px) !important; }
  body.nequi-compact-movements #root label:has(> input[data-testid="input-buscar"]) { height: clamp(40px, 10.5vw, 42px) !important; }
  body.nequi-compact-movements #root [data-testid="button-hoy"],
  body.nequi-compact-movements #root [data-testid="button-mas-movimientos"] {
    height: clamp(40px, 10.5vw, 42px) !important; padding: 0 clamp(8px, 2.5vw, 10px) !important; font-size: clamp(13px, 3.5vw, 14px) !important;
  }
  body.nequi-compact-movements #root [data-testid^="row-movimiento-"] {
    margin-bottom: clamp(6px, 2vw, 8px) !important;
  }
  body.nequi-compact-movements #root [data-testid^="row-movimiento-"] h2 { font-size: clamp(14px, 4vw, 16px) !important; }
  body.nequi-compact-movements #root a[data-testid^="link-movimiento-"] {
    min-height: clamp(64px, 18vw, 72px) !important; padding: clamp(7px, 2vw, 8px) clamp(8px, 2.5vw, 10px) !important;
  }
  body.nequi-compact-movements #root a[data-testid^="link-movimiento-"] > svg:first-child {
    width: clamp(17px, 4.5vw, 18px) !important; height: clamp(17px, 4.5vw, 18px) !important;
  }
  body.nequi-compact-movements #root a[data-testid^="link-movimiento-"] > span:first-of-type > span {
    font-size: clamp(12px, 3.25vw, 13px) !important; line-height: clamp(16px, 4.2vw, 17px) !important;
  }
  body.nequi-compact-movements #root a[data-testid^="link-movimiento-"] > span:last-child {
    font-size: clamp(13px, 3.5vw, 14px) !important;
  }
  body.nequi-compact-movements #root a[data-testid^="link-movimiento-"] > span:last-child > span {
    font-size: clamp(10px, 2.75vw, 11px) !important;
  }
  [data-testid="menu-enviar"] > div > div.absolute.right-4 {
    gap: clamp(8px, 2.5vw, 10px) !important;
    bottom: calc(env(safe-area-inset-bottom) + 57px + 16px + 20px) !important;
  }
  [data-testid="menu-enviar"] [data-testid^="opcion-"] > span:first-child {
    margin-right: clamp(6px, 2vw, 8px) !important; font-size: clamp(14px, 3.75vw, 15px) !important; line-height: 1.25 !important;
  }
  [data-testid="menu-enviar"] [data-testid^="opcion-"] > span:last-child {
    width: 58px !important; height: 58px !important; padding: 11px !important;
  }
  [data-testid="menu-enviar"] > div > button[data-testid="button-cerrar-menu"] {
    bottom: calc(env(safe-area-inset-bottom) + 16px) !important;
  }
  body.nequi-compact-profile #root .stage h1 { font-size: clamp(20px, 5.5vw, 22px) !important; line-height: 1.2 !important; }
  body.nequi-compact-profile #root .stage h2 { font-size: clamp(17px, 4.5vw, 18px) !important; line-height: 1.3 !important; }
  body.nequi-compact-profile #root .stage p,
  body.nequi-compact-profile #root .stage button,
  body.nequi-compact-profile #root .stage label { font-size: var(--nequi-fluid-label) !important; line-height: 1.35 !important; }
  body.nequi-compact-profile #root .stage p,
  body.nequi-compact-profile #root .stage button,
  body.nequi-compact-profile #root .stage label { overflow-wrap: anywhere; }
  #root [data-account-style="savings"] > span:first-child {
    border: 1px solid rgba(125, 222, 255, .78); border-radius: 999px; padding: 3px 9px;
    background: rgba(20, 149, 210, .2); color: #e5f8ff;
  }
`;
if (document.head && !document.getElementById("nequi-responsive-view-styles")) {
  const responsiveStyle = document.createElement("style");
  responsiveStyle.id = "nequi-responsive-view-styles";
  responsiveStyle.textContent = responsiveViewStyles;
  document.head.append(responsiveStyle);
}
function normalizeBalanceMasks() {
  for (const selector of ['[data-testid="text-saldo"]', '[data-testid="text-total"]']) {
    const element = document.querySelector(selector);
    if (!element) continue;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const masked = node.nodeValue.replace(/[＊*•·]{6,}/g, "*****");
      if (masked !== node.nodeValue) node.nodeValue = masked;
    }
  }
}
let movementLabelLookup = null;
let movementLabelSyncQueued = false;
let movementListWasVisible = false;

function movementListIsBreb(movement) {
  const channel = String(movement?.channel || "").toLowerCase();
  const network = String(movement?.qrNetwork || "").toLowerCase();
  const bank = String(movement?.bank || "").trim().toUpperCase();
  return channel === "key" ||
    (channel === "qr" && (network === "breb" || (!network && (!bank || bank === "BRE-B" || bank === "BREB"))));
}

function movementListLabel(movement) {
  if (!movement || movement.kind !== "outgoing") return "";
  const channel = String(movement.channel || "").toLowerCase();
  if (channel === "nequi") return "Para";
  if (movementListIsBreb(movement)) return channel === "qr" ? "PAGO EN QR BRE-B" : "ENVÍO BRE-B";
  if (movementListIsBancolombiaSend(movement)) return "Envío a Bancolombia";
  if (channel === "qr") return "Para";
  return "";
}

function movementListIsBancolombiaSend(movement) {
  return movement?.kind === "outgoing" &&
    String(movement.channel || "").toLowerCase() === "bank" &&
    /bancolombia/i.test(String(movement.bank || ""));
}

function movementListRecipientName(movement) {
  if (!movement || movement.kind !== "outgoing" || movementListIsBreb(movement)) return "";
  const name = String(movement.recipientName || movement.counterpart || "").trim();
  return movementListIsBancolombiaSend(movement)
    ? maskReceiptName(name).toLocaleUpperCase("es-CO")
    : name;
}

async function syncMovementListLabels() {
  const links = Array.from(document.querySelectorAll('#root a[data-testid^="link-movimiento-"]'));
  if (!links.length) return;
  if (!movementLabelLookup) {
    movementLabelLookup = request("/wallet")
      .then((data) => new Map((Array.isArray(data?.movements) ? data.movements : [])
        .map((movement) => [String(movement.id), movement])))
      .catch(() => new Map());
  }
  const movements = await movementLabelLookup;
  if (!movements.size) {
    document.querySelectorAll('#root [data-testid^="row-movimiento-"]').forEach((row) => {
      row.hidden = false;
    });
    return;
  }
  for (const link of links) {
    const id = link.dataset.testid?.slice("link-movimiento-".length);
    const movement = movements.get(id);
    const row = link.closest('[data-testid^="row-movimiento-"]');
    if (!movement) {
      if (row) row.hidden = false;
      continue;
    }
    const name = movementListRecipientName(movement);
    const nameNode = link.querySelector(":scope > span:first-of-type > span:first-of-type");
    if (name && nameNode && nameNode.textContent !== name) nameNode.textContent = name;
    const label = movementListLabel(movement);
    const labelNode = link.querySelector(":scope > span:first-of-type > span:nth-of-type(2)");
    if (label && labelNode && labelNode.textContent !== label) labelNode.textContent = label;
  }
}

function scheduleMovementListLabelSync() {
  if (movementLabelSyncQueued) return;
  movementLabelSyncQueued = true;
  queueMicrotask(() => {
    movementLabelSyncQueued = false;
    void syncMovementListLabels();
  });
}

function syncResponsiveViewStyles() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  document.body.classList.toggle("nequi-compact-profile", path === "/perfil");
  const movementListVisible = path === "/movimientos" ||
    !!document.querySelector('#root [data-testid="button-hoy"]');
  document.body.classList.toggle("nequi-compact-movements", movementListVisible);
  if (movementListVisible) {
    if (!movementListWasVisible) movementLabelLookup = null;
    movementListWasVisible = true;
    scheduleMovementListLabelSync();
  } else if (movementListWasVisible) {
    movementListWasVisible = false;
    movementLabelLookup = null;
    document.querySelectorAll('#root [data-testid^="row-movimiento-"]').forEach((row) => {
      row.hidden = false;
    });
  }
  const visibilityButton = document.querySelector('[data-testid="button-ver-saldo"]');
  const accountRow = visibilityButton?.parentElement;
  if (accountRow) {
    const type = visibilityButton.previousElementSibling?.textContent?.trim();
    const mode = type === "Cuenta de Ahorros" ? "savings" : "deposit";
    if (accountRow.dataset.accountStyle !== mode) accountRow.dataset.accountStyle = mode;
  }
  normalizeBalanceMasks();
}
syncResponsiveViewStyles();
const responsiveViewObserver = new MutationObserver(syncResponsiveViewStyles);
responsiveViewObserver.observe(document.getElementById("root") || document.documentElement, {
  childList: true, subtree: true, characterData: true,
});
window.addEventListener("popstate", syncResponsiveViewStyles);
const backSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="#200020" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>';
const chevron = '<svg class="ns-chevron" viewBox="0 0 24 24" fill="none" stroke="#200020" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
const phoneSvg = '<svg viewBox="0 0 20 28" fill="none" stroke="#200020" stroke-width="1.7"><rect x="3" y="1.5" width="14" height="25" rx="2.2"/><path d="M8 4h4M9 23h2"/></svg>';
const peopleSvg = '<svg viewBox="0 0 28 24" fill="none" stroke="#200020" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="7" r="3"/><path d="M3.5 20v-2a6.5 6.5 0 0 1 13 0v2zM19 5.5a3 3 0 0 1 0 5.8M20 14a5.5 5.5 0 0 1 4.5 5.4v.6"/></svg>';
const channelIcons = {
  nequi: peopleSvg,
  bancolombia: '<svg viewBox="0 0 24 24" fill="none" stroke="#200020" stroke-width="1.6" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4 20-7zM22 2 11 13"/></svg>',
  key: '<svg viewBox="0 0 24 24" fill="none" stroke="#200020" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3a6 6 0 0 0-5 9L2 19v3h4v-3h3v-3l3-3a6 6 0 1 0 2-10z"/><circle cx="16" cy="7" r="1.3"/></svg>',
  other: '<svg viewBox="0 0 24 24" fill="none" stroke="#200020" stroke-width="1.6" stroke-linejoin="round"><path d="M4 6V4l15-2v4M3 6h18v15H3z"/><circle cx="17" cy="13" r=".8" fill="#200020"/></svg>',
};

function closeLayer() {
  layer?.remove();
  layer = null;
  selectedContact = null;
  transferDraft = null;
  document.body.classList.remove("nequi-send-open");
  const root = document.getElementById("root");
  if (root) root.inert = false;
  if (pendingRoute) {
    pendingRoute = false;
    continueSessionNavigation("/inicio");
  }
}

async function getFreshData() {
  const [contactData, walletData] = await Promise.all([
    request("/contacts"),
    request("/wallet"),
  ]);
  contacts = Array.isArray(contactData) ? contactData : [];
  wallet = walletData || wallet;
}

function createLayer() {
  if (layer) return layer;
  const style = document.createElement("style");
  style.id = "nequi-send-styles";
  style.textContent = styles;
   document.head.prepend(style);
  layer = document.createElement("div");
  layer.id = "nequi-send-layer";
  layer.style.backgroundColor = "#fff";
  layer.style.opacity = "1";
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-modal", "true");
  document.body.classList.add("nequi-send-open");
  const root = document.getElementById("root");
  if (root) root.inert = true;
  document.body.appendChild(layer);
  layer.addEventListener("click", async (event) => {
    const tipOption = event.target.closest("[data-tip-option]");
    if (tipOption && layer.dataset.screen === "form") {
      layer.dataset.tipMode = tipOption.dataset.tipOption || "none";
      layer.querySelectorAll("[data-tip-option]").forEach((option) =>
        option.setAttribute("aria-pressed", String(option === tipOption)),
      );
      const customTip = layer.querySelector(".ns-breb-tip-custom");
      if (customTip) customTip.hidden = layer.dataset.tipMode !== "custom";
      if (layer.dataset.tipMode === "custom") layer.querySelector("#ns-tip-custom")?.focus();
      layer.querySelector("#ns-amount")?.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (action === "back") {
      if (layer.dataset.screen === "review") correctTransfer();
      else if (layer.dataset.screen === "form") {
        if (selectedContact?.qrRecipient || selectedContact?.qrBankRecipient) {
          closeLayer();
          return;
        }
        selectedContact = null;
        transferDraft = null;
        renderOptions();
      }
      else closeLayer();
    }
    if (action === "channel") {
      event.preventDefault();
      event.stopPropagation();
      channel = button.dataset.channel;
      selectedContact = null;
      transferDraft = null;
      renderForm();
      return;
    }
    if (action === "bank-favorite-focus") {
      layer.querySelector(".ns-bank-favorite")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (action === "bank-account-focus") {
      layer.querySelector("#ns-account-type")?.focus();
      return;
    }
    if (action === "contact") {
      if (dataPromise && !(await dataPromise)) return;
      const contact = contacts.find((item) => item.id === button.dataset.contact);
      if (contact) {
        selectedContact = contact;
        channel = "nequi";
        renderForm(contact);
      }
    }
    if (action === "sample-contact") {
      const name = button.dataset.contactName;
      if (window.confirm(`La captura solo contiene el nombre ${name}, no su celular. ¿Quieres abrir Ajustes para registrar sus datos?`)) {
        pendingRoute = false;
        closeLayer();
        continueSessionNavigation("/ajustes/usuarios");
      }
    }
    if (action === "help") window.alert("Revisa el número antes de continuar. Este simulador no mueve dinero real.");
    if (action === "add-contact") {
      void (async () => {
        try {
          const profile = await request("/profile");
          if (profile.securitySettings?.recipientPinRequired &&
              !(await askSensitivePin("Escribe tu clave para añadir destinatarios", "recipient"))) return;
          pendingRoute = false;
          closeLayer();
          continueSessionNavigation("/ajustes/usuarios");
        } catch (error) {
          window.alert(error?.message || "No se pudo validar la clave.");
        }
      })();
    }
    if (action === "continue") {
      if (layer.dataset.screen === "review") confirmTransfer();
      else showTransferReview();
    }
    if (action === "correct") correctTransfer();
    if (action === "exit") closeLayer();
  });
  return layer;
}

function renderOptions() {
  const host = createLayer();
  host.dataset.screen = "options";
  const frequent = contacts.filter((contact) => (contact.type || "nequi") === "nequi");
  const screenshotSamples = ["RAUL", "YADIRA", "ADRIAN", "ANGEL", "DANN"];
  const findScreenshotContact = (name) => frequent.find((contact) =>
    String(contact.displayName || contact.name || "").trim().toLocaleUpperCase("es-CO") === name,
  );
  const referenceContacts = screenshotSamples.map((name) =>
    findScreenshotContact(name) || { id: `reference-only-${name}`, displayName: name, name, referenceOnly: true },
  );
  const savedReferenceIds = new Set(referenceContacts.filter((contact) => !contact.referenceOnly).map((contact) => contact.id));
  const displayedContacts = [
    ...referenceContacts,
    ...frequent.filter((contact) => !savedReferenceIds.has(contact.id)),
  ];
  const cards = channels.map((item) => `
    <button class="ns-option" data-action="channel" data-channel="${item.id}" aria-label="${item.name}, ${item.sub}">
      <span class="ns-option-icon" aria-hidden="true">${channelIcons[item.id]}</span>
      <span class="ns-option-text"><span class="ns-option-name">${item.name}</span><span class="ns-option-sub">${item.sub}</span></span>
      ${chevron}
    </button>`).join("");
  const contactCards = displayedContacts.map((contact) => `
        <button class="ns-contact" data-action="${contact.referenceOnly ? "sample-contact" : "contact"}"
          data-contact="${escapeHtml(contact.id)}" data-contact-name="${escapeHtml(contact.name || contact.displayName)}"
          aria-label="${contact.referenceOnly ? "Registrar el celular de " : "Enviar a "}${escapeHtml(contact.displayName || contact.name)}">
          <span class="ns-phone-icon">${phoneSvg}</span>
          <span class="ns-contact-name">${escapeHtml(contact.displayName || contact.name || "Contacto")}</span>
        </button>`).join("");
  host.innerHTML = `
    <section class="ns-screen">
      <div class="ns-scroll">
        <div class="ns-back-row"><button class="ns-back" data-action="back" aria-label="Volver">${backSvg}</button></div>
        <h1 class="ns-title">Opciones para enviar</h1>
        <div class="ns-cards">${cards}</div>
      </div>
      <section class="ns-frequent" aria-label="Contactos frecuentes de Nequi">
        <div class="ns-frequent-title">${peopleSvg}Contactos frecuentes de Nequi</div>
        <div class="ns-contact-list">${contactCards}</div>
      </section>
    </section>`;
}

function matchingContact(value) {
  const normalized = digits(value);
  if (!normalized) return null;
  if (channel === "nequi") {
    return contacts.find((item) => (item.type || "nequi") === "nequi" && digits(item.phone) === normalized) || null;
  }
  if (channel === "key") {
    const normalizedKey = String(value || "").trim().toLocaleLowerCase("es-CO");
    return contacts.find((item) =>
      item.type === "key" && String(item.key || "").trim().toLocaleLowerCase("es-CO") === normalizedKey,
    ) || null;
  }
  if (channel === "bancolombia") {
    return contacts.find((item) => item.type === "bank" && digits(item.accountNumber) === normalized) || null;
  }
  const normalizedText = String(value || "").trim().toLocaleLowerCase("es-CO");
  return contacts.find((item) => {
    const numericMatch = normalized && (
      digits(item.phone) === normalized ||
      digits(item.accountNumber) === normalized ||
      digits(item.key) === normalized
    );
    const keyMatch = normalizedText && String(item.key || "").trim().toLocaleLowerCase("es-CO") === normalizedText;
    return numericMatch || keyMatch;
  }) || null;
}

function renderForm(contact = selectedContact, draft = null) {
  selectedContact = contact || null;
  const host = createLayer();
  host.dataset.screen = "form";
  const activeChannel = channels.find((item) => item.id === channel) || channels[0];
  const qrRecipient = contact?.qrRecipient === true;
  const qrBankRecipient = contact?.qrBankRecipient === true;
  const qrManual = contact?.qrManual === true;
  const isBrebQrPayment = qrBankRecipient && contact.qrBreb === true;
  const isBrebKeySend = channel === "key" && !qrBankRecipient;
  const qrReadOnly = (qrRecipient && !!contact.phone) || qrBankRecipient;
  const isNequi = channel === "nequi";
  const isBancolombiaSend = channel === "bancolombia" && !qrBankRecipient;
  const fieldLabel = qrRecipient
    ? "Número Nequi"
    : qrBankRecipient
      ? contact.qrBreb ? "Llave BRE-B" : contact.accountNumber ? `Cuenta ${contact.bank || contact.qrTypeLabel || "destino"}` : contact.qrId ? `Identificador QR ${contact.bank || ""}`.trim() : `Celular ${contact.bank || "bancario"}`
      : isBrebKeySend ? "Escribe la llave para enviar" : isNequi ? "Cel" : channel === "key" ? "Llave" : isBancolombiaSend ? "Número de cuenta" : "Cel o cuenta";
  const defaultValue = qrRecipient
    ? (contact.phone || "")
    : qrBankRecipient
      ? (contact.key || contact.accountNumber || contact.qrId || contact.phone || "")
      : isNequi ? (contact?.phone || "") : channel === "key" ? (contact?.key || "") : channel === "bancolombia" ? (contact?.accountNumber || "") : (contact?.phone || contact?.accountNumber || contact?.key || "");
  const startValue = draft?.recipientValue ?? defaultValue;
  const placeholder = qrReadOnly ? "" : isNequi ? "Cel" : fieldLabel;
  const accountType = isBancolombiaSend
    ? draft?.accountType === "checking" || contact?.accountType === "checking" ? "checking"
      : draft?.accountType === "savings" || contact?.accountType === "savings" ? "savings" : ""
    : draft?.accountType === "checking" ? "checking" : "savings";
  const formTitle = qrRecipient || (qrManual && isNequi) ? "Envía a Nequi" : isBrebQrPayment ? "Paga" : isBrebKeySend ? "¿A quién le vas a enviar plata?" : qrBankRecipient
    ? contact.qrTypeLabel === "Redeban" ? "Paga con QR Redeban" : `Envía a ${contact.bank || "tu banco"}`
    : isBancolombiaSend ? "Envía a Bancolombia" : "Envía plata";
  const recipientHint = qrRecipient
    ? contact.phone ? "Datos del destinatario leídos del QR" : "El QR no incluye celular; escríbelo para completar el destino."
    : qrBankRecipient
      ? contact.qrBreb ? "Datos incluidos en el QR BRE-B" : contact.qrTypeLabel === "Redeban"
        ? "El QR identifica Redeban, pero no incluye el banco destino. Confírmalo antes de enviar."
        : `Datos incluidos en el QR ${contact.bank || "bancario"}`
      : isBrebKeySend
        ? "Escribe la llave donde enviarás: celular, correo, documento o usuario alfanumérico."
      : isNequi ? "" : "Revisa bien el número para enviarlo a la persona correcta";
  const brebDestinationLabel = contact?.key ? "Vas a enviar a la llave" : "Vas a enviar a la cuenta";
  const brebDestinationValue = contact?.key || contact?.accountNumber || contact?.qrId || contact?.phone || "";
  const brebAccountTypeLabel = contact?.accountType === "checking" ? "Cuenta corriente" : "Cuenta de ahorros";
  host.dataset.tipMode = isBrebQrPayment ? "none" : draft?.tipMode || "none";
  host.innerHTML = `
    <section class="ns-screen ${isBrebQrPayment ? "ns-breb-screen ns-breb-qr-screen" : isBrebKeySend ? "ns-breb-key-screen" : isBancolombiaSend ? "ns-bank-screen" : ""}">
      <div class="ns-scroll">
        ${isBrebQrPayment || isBrebKeySend ? `
        <div class="ns-breb-header">
          <button class="ns-back" data-action="back" aria-label="Volver">${backSvg}</button>
          <strong class="ns-breb-brand">Bre-B</strong><span></span>
        </div>` : isBancolombiaSend ? `<div class="ns-top ns-bank-top">
          <div class="ns-back-row"><button class="ns-back" data-action="back" aria-label="Volver">${backSvg}</button></div>
          <div class="ns-bank-header-actions">
            <button type="button" data-action="bank-favorite-focus" aria-label="Ir a recordar en favoritos">☆</button>
            <button type="button" class="ns-bank-down" data-action="bank-account-focus" aria-label="Elegir tipo de cuenta">${chevron}</button>
          </div>
        </div>` : `<div class="ns-top">
          <div class="ns-back-row"><button class="ns-back" data-action="back" aria-label="Volver">${backSvg}</button></div>
          <button class="ns-help" data-action="help" aria-label="Ayuda">?</button>
        </div>`}
        <h1 class="${isBrebQrPayment || isBrebKeySend ? "ns-breb-title" : "ns-title"}">${formTitle}</h1>
        ${isBancolombiaSend ? '<div class="ns-bank-info"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"></circle><path d="M12 10.5v6M12 7.2h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg><span>¡Los envíos a Bancolombia <strong>no tienen costo y llegan de una!</strong></span></div>' : ""}
        ${isBrebKeySend ? '<p class="ns-breb-key-tagline">Con llaves de Bre-B, tu plata llega inmediatamente.</p>' : ""}
        <form class="ns-form" autocomplete="off">
          ${isBrebQrPayment ? `
          <div class="ns-breb-qr-recipient-details" hidden>
            <div class="ns-breb-qr-data-card"><span>Para</span><strong id="ns-breb-qr-name"></strong></div>
            <div class="ns-breb-qr-data-card"><span>${brebDestinationLabel}</span><strong>${escapeHtml(brebDestinationValue)}</strong></div>
          </div>
          <p id="ns-breb-qr-status" class="ns-breb-qr-status" role="status">Consultando nombre y banco…</p>
          <div class="ns-breb-destination ns-breb-bank-edit ns-breb-qr-name-fallback" hidden>
            <label for="ns-qr-name">Nombre del destinatario</label>
            <input id="ns-qr-name" type="text" maxlength="120" autocomplete="off" value="${escapeHtml(contact.displayName || contact.name || "")}" placeholder="Escribe el nombre confirmado" aria-label="Nombre del destinatario">
          </div>
          <div class="ns-breb-destination ns-breb-bank-edit ns-breb-qr-bank-fallback" hidden>
            <label for="ns-qr-bank">Banco destino</label>
            <input id="ns-qr-bank" type="text" maxlength="60" autocomplete="off" value="${escapeHtml(contact.bank || "")}" placeholder="Escribe el banco confirmado" aria-label="Banco destino">
          </div>
          <input id="ns-recipient" type="hidden" value="${escapeHtml(startValue)}">
          <p id="ns-recipient-hint" class="ns-hint" hidden>${recipientHint}</p>` : `
          ${qrRecipient || qrBankRecipient || (qrManual && (contact.displayName || contact.name)) ? `<div class="ns-qr-recipient-name"><span>Para</span><strong>${escapeHtml(contact.displayName || contact.name || "Nombre no incluido en el QR")}</strong></div>` : ""}
          ${qrManual && !(contact.displayName || contact.name) ? `<div class="ns-breb-destination ns-breb-bank-edit"><label for="ns-qr-name">Nombre del destinatario</label><input id="ns-qr-name" type="text" maxlength="120" autocomplete="off" value="" placeholder="Escribe el nombre" aria-label="Nombre del destinatario"></div>` : ""}
          ${(qrBankRecipient && !isBrebQrPayment) || (qrManual && !isNequi) ? `<div class="ns-breb-destination ns-breb-bank-edit"><label for="ns-qr-bank">Banco destino</label><input id="ns-qr-bank" type="text" maxlength="60" autocomplete="off" value="${escapeHtml(contact.bank || "")}" placeholder="Escribe o corrige el banco" aria-label="Banco destino"></div>` : ""}
          ${isBancolombiaSend ? `<label class="ns-bank-account-type">
            <select id="ns-account-type" name="ns-account-type" aria-label="Tipo de cuenta" required>
              <option value="" disabled ${accountType ? "" : "selected"}>Tipo de cuenta</option>
              <option value="savings" ${accountType === "savings" ? "selected" : ""}>Ahorros</option>
              <option value="checking" ${accountType === "checking" ? "selected" : ""}>Corriente</option>
            </select>${chevron}
          </label>` : ""}
          <div class="ns-field ns-recipient">
            <input id="ns-recipient" inputmode="${qrReadOnly ? "text" : isNequi ? "tel" : isBancolombiaSend ? "numeric" : "text"}" maxlength="80" placeholder="${placeholder}" aria-label="${fieldLabel}" ${qrReadOnly ? "readonly" : ""} value="${escapeHtml(startValue)}">
            ${qrReadOnly || isBancolombiaSend ? "" : '<button type="button" class="ns-add-contact" data-action="add-contact" aria-label="Agregar destinatario"><img src="/orig/add_contact.svg" alt=""></button>'}
          </div>
          <p id="ns-recipient-hint" class="ns-hint ${isBrebKeySend ? "ns-breb-key-helper" : ""}" ${isBancolombiaSend || !recipientHint ? "hidden" : ""}>${recipientHint}</p>`}
          ${channel === "bancolombia" && !isBancolombiaSend ? `<fieldset class="ns-account-types">
            <legend>Tipo de cuenta</legend>
            <div class="ns-account-type-options">
              <label class="ns-account-type-choice"><input type="radio" name="ns-account-type" value="savings" ${accountType === "savings" ? "checked" : ""}><span>Ahorros</span></label>
              <label class="ns-account-type-choice"><input type="radio" name="ns-account-type" value="checking" ${accountType === "checking" ? "checked" : ""}><span>Corriente</span></label>
            </div>
          </fieldset>` : ""}
          ${isBrebKeySend ? '<label class="ns-breb-amount-label" for="ns-amount">¿Cuánto?</label>' : ""}
          <div class="ns-field ${isBrebQrPayment ? "ns-breb-qr-amount" : isBrebKeySend ? "ns-breb-amount" : ""}">${isBrebKeySend ? '<span class="ns-currency">$</span>' : ""}<input id="ns-amount" inputmode="numeric" maxlength="12" placeholder="${isBrebQrPayment || isBrebKeySend || isBancolombiaSend ? "¿Cuánto?" : "¿Cuánto vas a enviar?"}" aria-label="${isBrebQrPayment || isBrebKeySend || isBancolombiaSend ? "¿Cuánto?" : "¿Cuánto vas a enviar?"}" value="${escapeHtml(draft?.amountValue || "")}"></div>
          ${isBancolombiaSend ? '<div class="ns-bank-favorite" tabindex="-1"><svg class="ns-favorite-star" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 2.8 2.83 5.74 6.34.92-4.59 4.47 1.08 6.31L12 17.26l-5.66 2.98 1.08-6.31L2.83 9.46l6.34-.92L12 2.8Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"></path></svg><span class="ns-bank-favorite-label">Recordar en favoritos</span><span class="ns-bank-switch" aria-hidden="true"><span></span></span></div>' : ""}
          ${isBrebQrPayment ? `
          <div class="ns-breb-qr-tip-card"><span>Propina</span><strong>0% • $0</strong></div>` : ""}
          ${isBrebKeySend ? '<label class="ns-breb-key-field-label" for="ns-message">Mensaje</label>' : ""}
          ${isBrebQrPayment || (isBancolombiaSend && !qrBankRecipient) ? "" : `<div class="ns-field ns-message"><textarea id="ns-message" maxlength="120" placeholder="Mensaje (Opcional)" aria-label="Mensaje (Opcional)">${escapeHtml(draft?.message || "")}</textarea></div>`}
          <h2 class="ns-source-title">¿De dónde saldrá la plata?</h2>
          <div class="ns-source">
            <img src="/orig/ic_disponible_new.svg" alt="">
            <span class="ns-source-name">Disponible</span>
            ${chevron}
          </div>
        </form>
      </div>
      <footer class="ns-footer">
        <p id="ns-footer-note" class="ns-footer-note"></p>
        ${isBrebQrPayment ? `<div class="ns-breb-total"><span>Total:</span><strong id="ns-total">${escapeHtml(Number(digits(draft?.amountValue || "")) > 0 ? formatCop(Number(digits(draft?.amountValue || "")) * 100).replace(/^\$\s*/, "$") : "$0")}</strong></div>` : ""}
        <button class="ns-continue" data-action="continue" disabled>Continuar</button>
        ${isBrebQrPayment ? '<button class="ns-breb-qr-exit" type="button" data-action="exit">Salir</button>' : ""}
        ${isBrebKeySend ? '<button class="ns-breb-key-exit" type="button" data-action="exit">Salir</button>' : ""}
      </footer>
    </section>`;

  const recipient = host.querySelector("#ns-recipient");
  const amount = host.querySelector("#ns-amount");
  const qrBankField = host.querySelector("#ns-qr-bank");
  const hint = host.querySelector("#ns-recipient-hint");
  const button = host.querySelector(".ns-continue");
  const footerNote = host.querySelector("#ns-footer-note");
  const nameLookup = { timer: null, sequence: 0, phone: "", error: false, errorMessage: "", pending: false, contact: null };
  const keyLookup = { sequence: 0, key: "", errorMessage: "", pending: false, contact: null };
  let continueWaitingForName = false;
  let allowContinueClickOnce = false;
  let continueWaitingForKey = false;
  let allowKeyContinueClickOnce = false;
  const setContinueLoading = (loading, preserveKeySpinner = false) => {
    button.classList.toggle("ns-loading", loading);
    button.setAttribute("aria-busy", String(loading));
    button.setAttribute("aria-label", loading ? "Buscando destinatario" : "Continuar");
    if (!loading) {
      button.innerHTML = "Continuar";
      return;
    }
    if (preserveKeySpinner) {
      button.innerHTML = '<span class="ns-continue-spinner" aria-hidden="true"></span>';
      return;
    }
    ensureNequiSquareLoaderStyles();
    button.innerHTML = `<span class="ns-continue-loader" aria-hidden="true">${nequiSquareLoaderMarkup()}</span>`;
  };
  const normalizeLookupKey = (value) => String(value || "").normalize("NFC").trim().slice(0, 80);
  const currentLookupKey = () => normalizeLookupKey(recipient.value);
  if (isBrebQrPayment && contact?.key && contact?.name && contact?.bank) {
    keyLookup.key = normalizeLookupKey(contact.key);
    keyLookup.contact = {
      key: keyLookup.key,
      name: String(contact.name).trim(),
      bank: String(contact.bank).trim(),
    };
  }
  const isKeyLookupFlow = () =>
    (channel === "key" && !qrRecipient) || (qrBankRecipient && Boolean(contact?.key));
  const matchingKeyContact = () => {
    const key = currentLookupKey();
    if (!key) return null;
    if (normalizeLookupKey(selectedContact?.key) === key) return selectedContact;
    if (normalizeLookupKey(contact?.key) === key) return contact;
    return contacts.find((item) => item.type === "key" && normalizeLookupKey(item.key) === key) || null;
  };
  const hasCompleteKeyFallback = () => {
    const candidate = matchingKeyContact();
    return Boolean(
      String(candidate?.displayName || candidate?.name || "").trim() &&
      String(qrBankField?.value || candidate?.bank || "").trim(),
    );
  };
  const hasResolvedKey = () =>
    keyLookup.contact?.key === currentLookupKey() &&
    Boolean(keyLookup.contact?.name && keyLookup.contact?.bank) &&
    !keyLookup.pending;
  const needsKeyLookup = () => {
    const key = currentLookupKey();
    return isKeyLookupFlow() && key.length >= 3 && !hasResolvedKey() &&
      !(keyLookup.key === key && keyLookup.errorMessage && hasCompleteKeyFallback());
  };
  const needsNequiNameLookup = () => isNequi && !qrRecipient && !qrBankRecipient && !qrManual &&
    /^3\d{9}$/.test(digits(recipient.value)) && !matchingContact(recipient.value);
  const hasResolvedNequiName = () =>
    nameLookup.contact?.phone === digits(recipient.value) && !nameLookup.pending && !nameLookup.error;
  if (startValue) selectedContact = qrReadOnly || qrManual ? contact || null : matchingContact(startValue) || contact || null;

  const update = () => {
    if (qrManual) {
      const destinationValue = String(recipient.value || "").trim().slice(0, 80);
      const nameValue = String(host.querySelector("#ns-qr-name")?.value || contact.displayName || contact.name || "").trim().slice(0, 120);
      contact.name = nameValue;
      contact.displayName = nameValue;
      contact.bank = String(qrBankField?.value || contact.bank || "").trim().slice(0, 60);
      if (channel === "key") {
        contact.key = destinationValue;
      } else if (normalizeQrRecipientPhone(destinationValue)) {
        contact.phone = normalizeQrRecipientPhone(destinationValue);
        contact.accountNumber = "";
      } else {
        contact.phone = "";
        contact.accountNumber = destinationValue;
      }
      selectedContact = contact;
    } else if (qrRecipient && !contact.phone) {
      const scannedPhone = normalizeQrRecipientPhone(recipient.value);
      selectedContact = scannedPhone ? { ...contact, phone: scannedPhone } : null;
    } else if (qrReadOnly) {
      selectedContact = contact;
    } else {
      const match = matchingContact(recipient.value);
      if (channel === "key" && keyLookup.contact?.key === normalizeLookupKey(recipient.value)) {
        selectedContact = keyLookup.contact;
      } else if (match) selectedContact = match;
      else if (isNequi && nameLookup.contact?.phone === digits(recipient.value)) selectedContact = nameLookup.contact;
      else {
        const normalize = (value) => channel === "key"
          ? String(value || "").trim().toLocaleLowerCase("es-CO")
          : digits(value);
        if (normalize(recipient.value) !== normalize(startValue)) selectedContact = null;
      }
    }
    const amountDigits = digits(amount.value);
    const amountValue = Number(amountDigits || 0);
    const baseAmountCents = amountValue * 100;
    const tipMode = "none";
    const customTip = host.querySelector("#ns-tip-custom");
    const tipCents = !isBrebQrPayment
      ? 0
      : tipMode === "ten"
        ? Math.round(baseAmountCents / 10)
        : tipMode === "custom" ? Number(digits(customTip?.value || "")) * 100 : 0;
    const totalCents = baseAmountCents + tipCents;
    const brebQrNameField = host.querySelector("#ns-qr-name");
    const manualBrebName = String(brebQrNameField?.value || "").trim();
    if (isBrebQrPayment && manualBrebName && !keyLookup.contact?.name) {
      contact.name = manualBrebName;
      contact.displayName = manualBrebName;
      selectedContact = contact;
    }
    const brebQrName = keyLookup.contact?.name || contact?.displayName || contact?.name || manualBrebName;
    const brebQrBank = keyLookup.contact?.bank || contact?.bank || "";
    const manualBrebBankReady = Boolean(
      String(contact.bank || "").trim() &&
      (keyLookup.errorMessage || !contact.key),
    );
    const brebQrReady = isBrebQrPayment && Boolean(String(brebQrName).trim() && String(brebQrBank).trim()) &&
      (!contact.key || hasResolvedKey() || manualBrebBankReady);
    const brebQrDetails = host.querySelector(".ns-breb-qr-recipient-details");
    const brebQrNameLabel = host.querySelector("#ns-breb-qr-name");
    const brebQrStatus = host.querySelector("#ns-breb-qr-status");
    const brebQrNameFallback = host.querySelector(".ns-breb-qr-name-fallback");
    const brebQrBankFallback = host.querySelector(".ns-breb-qr-bank-fallback");
    if (brebQrNameFallback) {
      brebQrNameFallback.hidden = !(
        isBrebQrPayment &&
        !String(keyLookup.contact?.name || contact.name || "").trim() &&
        !keyLookup.pending &&
        (Boolean(keyLookup.errorMessage) || !contact.key)
      );
    }
    if (brebQrBankFallback) {
      brebQrBankFallback.hidden = !(
        isBrebQrPayment &&
        !String(keyLookup.contact?.bank || "").trim() &&
        !keyLookup.pending &&
        (Boolean(keyLookup.errorMessage) || !contact.key)
      );
    }
    if (brebQrDetails) brebQrDetails.hidden = !brebQrReady;
    if (brebQrNameLabel && brebQrReady) brebQrNameLabel.textContent = maskRecipientName(brebQrName);
    if (brebQrStatus) {
      brebQrStatus.hidden = brebQrReady;
      if (!brebQrReady) {
        brebQrStatus.textContent = contact.key
          ? keyLookup.pending ? "Consultando nombre y banco…" : keyLookup.errorMessage
            ? "No se pudo consultar el nombre y el banco. Completa los datos manualmente."
            : "No se pudo reconocer el nombre y banco. Intenta escanear el QR de nuevo."
          : "El QR no incluye nombre ni banco. Completa esos datos para continuar.";
      }
    }
    const manualDestination = String(recipient.value || "").trim();
    const manualQrComplete = qrManual &&
      (isNequi ? /^3\d{9}$/.test(normalizeQrRecipientPhone(manualDestination)) : !!manualDestination) &&
      !!String(contact.displayName || contact.name || "").trim() &&
      (isNequi || !!String(qrBankField?.value || contact.bank || "").trim());
    const saved = qrManual ? manualQrComplete : !!selectedContact;
    const manualBank = isBancolombiaSend && digits(recipient.value).length >= 5 &&
      !!host.querySelector('select[name="ns-account-type"]')?.value;
    const validAmount = amountValue > 0 && totalCents <= (wallet.balanceCents || 0);
    const validQrBank = isBrebQrPayment
      ? brebQrReady
      : !(qrBankRecipient || (qrManual && !isNequi)) ||
        !!String(qrBankField?.value || "").trim() || needsKeyLookup() || keyLookup.pending;
    if (isKeyLookupFlow() && hasResolvedKey() && !qrBankRecipient && !qrManual) {
      hint.hidden = false;
      hint.textContent = `${keyLookup.contact.name} · ${keyLookup.contact.bank}`;
    } else {
      hint.textContent = recipientHint;
    }
    hint.classList.toggle("ns-error", false);
    hint.setAttribute("aria-live", "polite");
    if (amount.value && totalCents > (wallet.balanceCents || 0)) {
      footerNote.textContent = "El monto supera el saldo disponible.";
    } else if (nameLookup.phone === digits(recipient.value) && nameLookup.errorMessage) {
      footerNote.textContent = nameLookup.errorMessage;
    } else if (!isBrebQrPayment && keyLookup.key === currentLookupKey() && keyLookup.errorMessage) {
      footerNote.textContent = keyLookup.errorMessage;
    } else {
      footerNote.textContent = "";
    }
    const total = host.querySelector("#ns-total");
    if (total) total.textContent = isBrebQrPayment
      ? (totalCents > 0 ? formatCop(totalCents).replace(/^\$\s*/, "$") : "$0")
      : formatCop(totalCents);
    const tipTen = host.querySelector("#ns-tip-ten-value");
    if (tipTen) tipTen.textContent = formatCop(Math.round(baseAmountCents / 10));
    const customTipLabel = host.querySelector("#ns-tip-custom-value");
    if (customTipLabel && tipMode === "custom") customTipLabel.textContent = formatCop(tipCents);
    button.disabled = continueWaitingForName || continueWaitingForKey ||
      !((saved || manualBank || needsNequiNameLookup() || needsKeyLookup()) && validAmount && validQrBank);
  };
  const scheduleNequiNameLookup = () => {
    if (nameLookup.timer) clearTimeout(nameLookup.timer);
    const phone = digits(recipient.value);
    const eligible = isNequi && !qrRecipient && !qrBankRecipient && !qrManual &&
      /^3\d{9}$/.test(phone) && !matchingContact(recipient.value);
    if (!eligible) {
      nameLookup.sequence += 1;
      nameLookup.phone = "";
      nameLookup.error = false;
      nameLookup.errorMessage = "";
      nameLookup.pending = false;
      nameLookup.contact = null;
      return;
    }
    if (nameLookup.phone === phone && (nameLookup.pending || nameLookup.contact)) return;

    const sequence = ++nameLookup.sequence;
    nameLookup.phone = phone;
    nameLookup.error = false;
    nameLookup.errorMessage = "";
    nameLookup.pending = true;
    nameLookup.contact = null;
    update();
    nameLookup.timer = setTimeout(async () => {
      if (!host.isConnected) return;
      try {
        const result = await request("/recipient-name-lookup", {
          method: "POST",
          body: JSON.stringify({ phone }),
        });
        if (sequence !== nameLookup.sequence || digits(recipient.value) !== phone || !host.isConnected) return;
        const name = String(result?.name || "").trim().slice(0, 120);
        if (!name) throw new Error("No se encontró un nombre para ese número.");
        const displayName = firstAndFirstSurname(name);
        nameLookup.contact = { name: displayName, displayName, phone, type: "nequi" };
        selectedContact = nameLookup.contact;
      } catch (error) {
        if (sequence !== nameLookup.sequence || digits(recipient.value) !== phone || !host.isConnected) return;
        nameLookup.contact = null;
        nameLookup.errorMessage = error?.message || "No se pudo consultar el nombre.";
        nameLookup.error = true;
      } finally {
        if (sequence === nameLookup.sequence && digits(recipient.value) === phone && host.isConnected) {
          nameLookup.pending = false;
          const resumeContinue = continueWaitingForName && hasResolvedNequiName();
          if (continueWaitingForName) {
            continueWaitingForName = false;
            setContinueLoading(false);
          }
          update();
          if (resumeContinue && host.isConnected) {
            allowContinueClickOnce = true;
            button.click();
            allowContinueClickOnce = false;
          }
        }
      }
    }, 450);
  };
  const runKeyRecipientLookup = async () => {
    const key = currentLookupKey();
    if (!isKeyLookupFlow() || key.length < 3 || hasResolvedKey()) return;
    if (keyLookup.key === key && keyLookup.pending) return;

    const sequence = ++keyLookup.sequence;
    keyLookup.key = key;
    keyLookup.errorMessage = "";
    keyLookup.pending = true;
    keyLookup.contact = null;
    update();
    try {
      const result = await request("/key-recipient-lookup", {
        method: "POST",
        body: JSON.stringify({ key }),
      });
      if (sequence !== keyLookup.sequence || currentLookupKey() !== key || !host.isConnected) return;
      const name = String(result?.name || "").trim().slice(0, 120);
      const bank = String(result?.bank || "").trim().slice(0, 80);
      if (!name || !bank) throw new Error("La consulta no devolvió el nombre y banco de la llave.");

      const existing = matchingKeyContact();
      const resolvedContact = {
        ...(existing || {}),
        type: "key",
        key,
        name,
        displayName: name,
        bank,
      };
      if (qrBankRecipient || qrManual) Object.assign(contact, { name, displayName: name, bank });
      keyLookup.contact = resolvedContact;
      selectedContact = resolvedContact;
      const nameInput = host.querySelector("#ns-qr-name");
      if (nameInput) nameInput.value = name;
      const bankInput = host.querySelector("#ns-qr-bank");
      if (bankInput) bankInput.value = bank;
      const nameLabel = host.querySelector(".ns-breb-recipient strong, .ns-qr-recipient-name strong");
      if (nameLabel) nameLabel.textContent = name;
    } catch (error) {
      if (sequence !== keyLookup.sequence || currentLookupKey() !== key || !host.isConnected) return;
      keyLookup.contact = null;
      keyLookup.errorMessage = error?.message || "No se pudo consultar el nombre y banco de la llave.";
    } finally {
      if (sequence === keyLookup.sequence && currentLookupKey() === key && host.isConnected) {
        keyLookup.pending = false;
        const resumeContinue = continueWaitingForKey && (hasResolvedKey() || hasCompleteKeyFallback());
        if (continueWaitingForKey) {
          continueWaitingForKey = false;
          setContinueLoading(false);
        }
        update();
        if (resumeContinue && host.isConnected) {
          allowKeyContinueClickOnce = true;
          button.click();
          allowKeyContinueClickOnce = false;
        }
      }
    }
  };
  button.addEventListener("click", (event) => {
    if (allowContinueClickOnce || !needsNequiNameLookup() || hasResolvedNequiName()) return;
    event.preventDefault();
    event.stopPropagation();
    if (continueWaitingForName) return;
    continueWaitingForName = true;
    setContinueLoading(true);
    update();
    scheduleNequiNameLookup();
  });
  button.addEventListener("click", (event) => {
    if (allowKeyContinueClickOnce || !needsKeyLookup()) return;
    event.preventDefault();
    event.stopPropagation();
    if (continueWaitingForKey) return;
    continueWaitingForKey = true;
    setContinueLoading(true, true);
    update();
    void runKeyRecipientLookup();
  });
  recipient.addEventListener("input", () => {
    if (continueWaitingForName && digits(recipient.value) !== nameLookup.phone) {
      continueWaitingForName = false;
      setContinueLoading(false);
    }
    if (digits(recipient.value) !== nameLookup.phone) {
      if (nameLookup.timer) clearTimeout(nameLookup.timer);
      nameLookup.sequence += 1;
      nameLookup.phone = "";
      nameLookup.error = false;
      nameLookup.errorMessage = "";
      nameLookup.pending = false;
      nameLookup.contact = null;
    }
    update();
  });
  recipient.addEventListener("input", () => {
    const key = currentLookupKey();
    if (key === keyLookup.key) return;
    if (continueWaitingForKey) {
      continueWaitingForKey = false;
      setContinueLoading(false);
    }
    keyLookup.sequence += 1;
    keyLookup.key = "";
    keyLookup.errorMessage = "";
    keyLookup.pending = false;
    keyLookup.contact = null;
    update();
  });
  amount.addEventListener("input", update);
  qrBankField?.addEventListener("input", () => {
    contact.bank = String(qrBankField.value || "").trim().slice(0, 60);
    selectedContact = contact;
    update();
  });
  host.querySelector("#ns-qr-name")?.addEventListener("input", () => {
    const name = String(host.querySelector("#ns-qr-name")?.value || "").trim().slice(0, 120);
    if (isBrebQrPayment && !keyLookup.contact?.name) {
      contact.name = name;
      contact.displayName = name;
      selectedContact = contact;
    }
    update();
  });
  host.querySelector('select[name="ns-account-type"]')?.addEventListener("change", update);
  host.querySelector("#ns-tip-custom")?.addEventListener("input", update);
  if (startValue || isBrebQrPayment) {
    update();
  }
  if ((qrBankRecipient || qrManual) && isKeyLookupFlow() && currentLookupKey().length >= 3) {
    void runKeyRecipientLookup();
  }
  host.querySelector(".ns-form").addEventListener("submit", (event) => event.preventDefault());
}

function maskRecipientName(value) {
  return String(value || "").trim().split(/\s+/).filter(Boolean).map((word) =>
    word.length > 3 ? `${word.slice(0, 3)}${"*".repeat(word.length - 3)}` : word,
  ).join(" ");
}

function firstAndFirstSurname(value) {
  const words = String(value || "").trim().split(/\s+/).filter(Boolean);
  if (words.length <= 2) return words.join(" ");
  const surnameIndex = words.length >= 4 ? words.length - 2 : 1;
  return `${words[0]} ${words[surnameIndex]}`;
}

function formatRecipientNumber(value) {
  const valueDigits = digits(value);
  if (valueDigits.length === 10) return `${valueDigits.slice(0, 3)} ${valueDigits.slice(3, 6)} ${valueDigits.slice(6)}`;
  return String(value || "");
}

function showTransferReview() {
  const host = layer;
  if (!host || host.dataset.screen !== "form") return;
  void requestWithTimeout("/profile", {}, 4_000)
    .then((profile) => rememberTransactionPinRequirement(profile.securitySettings?.transactionPinRequired === true))
    .catch(() => {});
  const recipientField = host.querySelector("#ns-recipient");
  const amountField = host.querySelector("#ns-amount");
  const matchedContact = selectedContact?.qrRecipient || selectedContact?.qrBankRecipient || (channel === "key" && selectedContact)
    ? selectedContact
    : matchingContact(recipientField.value) || selectedContact;
  const selectedAccountType = host.querySelector('select[name="ns-account-type"], input[name="ns-account-type"]:checked')?.value || "";
  const manualBankAccount = channel === "bancolombia" && digits(recipientField.value).length >= 5
    ? {
      type: "bank",
      bank: "Bancolombia",
      accountNumber: digits(recipientField.value),
      accountType: selectedAccountType,
      name: "Cuenta Bancolombia",
      displayName: "Cuenta Bancolombia",
    }
    : null;
  const contact = matchedContact || manualBankAccount;
  const baseAmountCents = Number(digits(amountField.value)) * 100;
  const isBrebQrPayment = contact?.qrBankRecipient === true && contact.qrBreb === true;
  const tipMode = isBrebQrPayment ? host.dataset.tipMode || "none" : "none";
  const customTipValue = host.querySelector("#ns-tip-custom")?.value || "";
  const tipCents = tipMode === "ten"
    ? Math.round(baseAmountCents / 10)
    : tipMode === "custom" ? Number(digits(customTipValue)) * 100 : 0;
  const amountCents = baseAmountCents + tipCents;
  if (!contact || !Number.isSafeInteger(amountCents) || amountCents <= 0 || amountCents > wallet.balanceCents) return;
  if (channel === "key" && contact.type === "key" &&
      (!String(contact.displayName || contact.name || "").trim() || !String(contact.bank || "").trim())) {
    const hint = host.querySelector("#ns-recipient-hint");
    if (hint) {
      hint.hidden = false;
      hint.textContent = !String(contact.bank || "").trim()
        ? "No se pudo confirmar el banco de esta llave. Revisa la llave o activa Premium para consultarla."
        : "No se pudo confirmar el nombre de esta llave. Activa Premium para consultarlo.";
    }
    return;
  }
  const accountType = channel === "bancolombia"
    ? selectedAccountType || contact.accountType || undefined
    : contact.qrBankRecipient || contact.qrManual ? contact.accountType : undefined;
  const qrFormMarkup = host.innerHTML;
  transferDraft = {
    contact,
    channel,
    accountType,
    tipMode,
    customTipValue,
    baseAmountCents,
    tipCents,
    totalCents: amountCents,
    recipientValue: recipientField.value,
    amountValue: amountField.value,
    amountCents,
    message: host.querySelector("#ns-message")?.value.trim() || "",
    recipientName: contact.displayName || contact.name ||
      (contact.qrRecipient ? contact.phone : contact.qrBankRecipient || contact.qrManual ? "" : contact.phone || recipientField.value),
    recipientNumber: contact.qrRecipient
      ? contact.phone || ""
      : contact.qrBankRecipient
        ? contact.key || contact.accountNumber || contact.qrId || contact.phone || ""
        : contact.phone || contact.accountNumber || contact.key || recipientField.value,
  };
  const isBancolombiaAccountSend =
    transferDraft.channel === "bancolombia" && !contact.qrBankRecipient && !contact.qrManual;
  if (isBancolombiaAccountSend) {
    const recipientName = maskRecipientName(
      transferDraft.recipientName || contact.displayName || contact.name || "Destinatario",
    );
    const accountNumber = String(contact.accountNumber || transferDraft.recipientNumber || "").trim();
    const accountTypeLabel = transferDraft.accountType === "checking" ? "Corriente" : "Ahorros";
    host.dataset.screen = "review";
    host.innerHTML = `
      <section class="ns-screen ns-review-screen ns-bancolombia-account-review" data-testid="bancolombia-account-review">
        <div class="ns-scroll">
          <div class="ns-top">
            <div class="ns-back-row"><button class="ns-back" data-action="back" aria-label="Volver">${backSvg}</button></div>
          </div>
          <h1 class="ns-bancolombia-review-title">Verifica la info</h1>
          <div class="ns-bancolombia-review-warning" role="note">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"></circle><path d="M12 10.5v6M12 7.2h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>
            <p><strong>Revisa bien esta información.</strong> Si envías la plata a la persona equivocada, no podremos recuperarla.</p>
          </div>
          <div class="ns-bancolombia-review-fields">
            <div class="ns-bancolombia-review-field"><span>Vas a enviar a:</span><strong>${escapeHtml(recipientName)}</strong></div>
            <div class="ns-bancolombia-review-field"><span>¿Cuánto?</span><strong>${escapeHtml(formatCop(baseAmountCents))}</strong></div>
            <div class="ns-bancolombia-review-field"><span>Banco</span><strong>Bancolombia</strong></div>
            <div class="ns-bancolombia-review-field"><span>Tipo de cuenta</span><strong>${accountTypeLabel}</strong></div>
            <div class="ns-bancolombia-review-field"><span>Número de cuenta</span><strong>${escapeHtml(accountNumber)}</strong></div>
            <div class="ns-bancolombia-review-field"><span>¿De dónde saldrá la plata?</span><strong>Disponible</strong></div>
          </div>
        </div>
        <footer class="ns-bancolombia-review-footer">
          <p class="ns-review-error" aria-live="polite"></p>
          <button class="ns-bancolombia-review-send" data-testid="bancolombia-account-send" data-action="continue">Enviar</button>
          <button class="ns-bancolombia-review-correct" data-testid="bancolombia-account-correct" data-action="correct">Corrige la info</button>
        </footer>
      </section>`;
    return;
  }
  const isBrebKeySend = transferDraft.channel === "key" && contact?.qrBankRecipient !== true;
  if (isBrebKeySend) {
    const displayedKey = formatRecipientNumber(contact.key || transferDraft.recipientValue);
    host.dataset.screen = "review";
    host.innerHTML = `
      <div class="ns-review-background" aria-hidden="true" inert>${qrFormMarkup}</div>
      <div class="ns-review-backdrop ns-breb-key-review-backdrop"></div>
      <section class="ns-review-sheet ns-breb-key-review" role="dialog" aria-modal="true" aria-labelledby="ns-review-key-title">
        <button class="ns-review-close" data-action="correct" aria-label="Volver a corregir">×</button>
        <h2 id="ns-review-key-title">Confirma el envío</h2>
        <div class="ns-review-summary">
          <div class="ns-review-row"><span>Vas a enviar a:</span><strong>${escapeHtml(maskRecipientName(transferDraft.recipientName))}</strong></div>
          <div class="ns-review-row"><span>A la llave</span><strong>${escapeHtml(displayedKey)}</strong></div>
          <div class="ns-review-row"><span>Banco destino</span><strong>${escapeHtml(maskReceiptBankName(contact.bank || ""))}</strong></div>
          <div class="ns-review-row"><span>¿Cuánto?</span><strong>${escapeHtml(formatCop(baseAmountCents))}</strong></div>
        </div>
        <p class="ns-review-source">La plata saldrá de:</p>
        <div class="ns-source"><img src="/orig/ic_disponible_new.svg" alt=""><span class="ns-source-name">Disponible</span></div>
        <p class="ns-review-error" aria-live="polite"></p>
        <button class="ns-continue" data-action="continue">Enviar</button>
        <button class="ns-correct" data-action="correct">Corregir</button>
      </section>`;
    return;
  }
  if (isBrebQrPayment) {
    const displayedBrebName = maskRecipientName(transferDraft.recipientName || "Nombre no incluido en el QR");
    const recipientNumberLabel = contact.key ? "A la llave" : contact.qrId ? "Identificador QR" : "N° de cuenta";
    const destinationNumber = contact.key || contact.accountNumber || contact.qrId || contact.phone || "";
    const accountTypeLabel = accountType === "checking" ? "Corriente" : accountType === "savings" ? "Ahorros" : "";
    const tipSummary = tipCents > 0
      ? `<div class="ns-review-row"><span>Propina</span><strong>${escapeHtml(formatCop(tipCents))}</strong></div>`
      : "";
    host.dataset.screen = "review";
    host.innerHTML = `
      <div class="ns-review-background" aria-hidden="true" inert>${qrFormMarkup}</div>
      <div class="ns-review-backdrop"></div>
      <section class="ns-review-sheet" role="dialog" aria-modal="true" aria-labelledby="ns-review-breb-title">
        <button class="ns-review-close" data-action="correct" aria-label="Volver a corregir">×</button>
        <div class="ns-bank-warning" role="note"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"></circle><path d="M12 10.5v6M12 7.2h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg><span>Revisa bien esta info, porque si le envías la plata a la persona incorrecta en Nequi no podremos recuperarla.</span></div>
        <h2 id="ns-review-breb-title">Confirma el envío</h2>
        <div class="ns-review-summary">
          <div class="ns-review-row"><span>Vas a enviar a:</span><strong>${escapeHtml(displayedBrebName)}</strong></div>
          <div class="ns-review-row"><span>${recipientNumberLabel}</span><strong>${escapeHtml(destinationNumber)}</strong></div>
           <div class="ns-review-row"><span>Banco destino</span><strong>${escapeHtml(maskReceiptBankName(contact.bank || "No incluido en el QR"))}</strong></div>
          ${accountTypeLabel ? `<div class="ns-review-row"><span>Tipo de cuenta</span><strong>${accountTypeLabel}</strong></div>` : ""}
          <div class="ns-review-row"><span>¿Cuánto?</span><strong>${escapeHtml(formatCop(baseAmountCents))}</strong></div>
          ${tipSummary}
        </div>
        <p class="ns-review-source">La plata saldrá de:</p>
        <div class="ns-source"><img src="/orig/ic_disponible_new.svg" alt=""><span class="ns-source-name">Disponible</span></div>
        <p class="ns-review-error" aria-live="polite"></p>
        <div class="ns-review-total"><span>Total</span><strong>${escapeHtml(formatCop(amountCents))}</strong></div>
        <button class="ns-continue" data-action="continue">Continuar</button>
        <button class="ns-correct" data-action="correct">Corregir</button>
      </section>`;
    return;
  }
  const isNequi = transferDraft.channel === "nequi";
  const numberLabel = isNequi
    ? "N° de celular"
    : transferDraft.channel === "key"
      ? "Llave BRE-B"
      : contact.qrBankRecipient && contact.qrId && !contact.accountNumber && !contact.key
        ? "Identificador QR"
        : contact.qrBankRecipient && contact.phone && !contact.accountNumber && !contact.key && !contact.qrId
          ? "Celular"
        : "N° de cuenta";
  const displayedNumber = isNequi ? formatRecipientNumber(transferDraft.recipientNumber) : transferDraft.recipientNumber;
  const numberSummary = contact.qrRecipient && !contact.phone ? "" : `<div class="ns-review-row"><span>${numberLabel}</span><strong>${escapeHtml(displayedNumber)}</strong></div>`;
  const qrAccountSummary = contact.qrBankRecipient && contact.key && contact.accountNumber
    ? `<div class="ns-review-row"><span>N° de cuenta</span><strong>${escapeHtml(contact.accountNumber)}</strong></div>`
    : "";
  const bankSummary = contact.qrBankRecipient || contact.qrManual
    ? `<div class="ns-review-row"><span>Banco</span><strong>${escapeHtml(formatReceiptBankName(contact.bank || "No incluido en el QR"))}</strong></div>${qrAccountSummary}`
    : transferDraft.channel === "bancolombia"
      ? `<div class="ns-review-row"><span>Banco</span><strong>Bancolombia</strong></div><div class="ns-review-row"><span>Tipo de cuenta</span><strong>${transferDraft.accountType === "checking" ? "Corriente" : "Ahorros"}</strong></div>`
      : transferDraft.channel === "key" && contact.bank
        ? `<div class="ns-review-row"><span>Banco destino</span><strong>${escapeHtml(formatReceiptBankName(contact.bank))}</strong></div>`
      : "";
  const displayedName = transferDraft.channel === "nequi"
    ? maskRecipientName(firstAndFirstSurname(transferDraft.recipientName))
    : maskRecipientName(transferDraft.recipientName);
  host.dataset.screen = "review";
  host.innerHTML = `
    <section class="ns-screen ns-review-screen">
      <div class="ns-scroll">
        <div class="ns-top">
          <div class="ns-back-row"><button class="ns-back" data-action="back" aria-label="Volver">${backSvg}</button></div>
          <button class="ns-help" data-action="help" aria-label="Ayuda">?</button>
        </div>
        <div class="ns-bank-warning" role="note"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"></circle><path d="M12 10.5v6M12 7.2h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg><span>Revisa bien esta info, porque si le envías la plata a la persona incorrecta en Nequi no podremos recuperarla.</span></div>
        <h1 class="ns-review-title">Revisa los datos antes de enviar la plata</h1>
        <h2 class="ns-review-subtitle">Resumen del envío</h2>
        <div class="ns-review-summary">
          <div class="ns-review-row"><span>Vas a enviar a:</span><strong class="ns-review-name">${escapeHtml(displayedName)}</strong></div>
          ${numberSummary}
          ${bankSummary}
        </div>
        <h2 class="ns-review-source-title">¿De dónde saldrá la plata?</h2>
        <div class="ns-review-source">
          <img src="/orig/ic_disponible_new.svg" alt="">
          <span>Disponible</span>
        </div>
      </div>
      <footer class="ns-review-footer">
        <p class="ns-review-error" aria-live="polite"></p>
        <div class="ns-review-total"><span>Total a enviar</span><strong>${escapeHtml(formatCop(amountCents))}</strong></div>
        <button class="ns-continue" data-action="continue">Enviar</button>
        <button class="ns-correct" data-action="correct">Corregir datos</button>
      </footer>
    </section>`;
  const warningToast = host.querySelector(".ns-review-screen .ns-bank-warning");
  if (warningToast) {
    warningToast.setAttribute("role", "status");
    warningToast.setAttribute("aria-live", "polite");
    warningToast.classList.add("ns-review-warning-toast");
    requestAnimationFrame(() => warningToast.classList.add("is-visible"));
    setTimeout(() => {
      warningToast.classList.remove("is-visible");
      warningToast.classList.add("is-dismissing");
      setTimeout(() => warningToast.remove(), 240);
    }, 6_500);
  }
}

function correctTransfer() {
  if (!transferDraft) {
    renderOptions();
    return;
  }
  const draft = transferDraft;
  channel = draft.channel;
  selectedContact = draft.contact;
  renderForm(draft.contact, draft);
}

async function requestTransferNotificationPermission() {
  if (typeof Notification === "undefined") return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission !== "default" || typeof Notification.requestPermission !== "function") return false;
  try {
    return await Notification.requestPermission() === "granted";
  } catch {
    return false;
  }
}

async function showTransferSystemNotification(movement, amountCents, receiptPath, permitted, isBrebTransfer = false) {
  if (!permitted || typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const title = isBrebTransfer ? "Envío de plata exitoso" : "Tu plata llegó con éxito 💜";
  const brebAmount = Math.round(Number(amountCents || 0) / 100).toLocaleString("es-CO");
  const body = isBrebTransfer
    ? `Te contamos que el envío de plata por $${brebAmount} fue exitoso...`
    : "Envío exitoso, la plata ya está en el Nequi destino.✈ Recuerda que no se puede cancelar. Avísale a tu amigo que ya le llegó. ✨";
  const options = {
    body,
    icon: isBrebTransfer ? "/notification-icon-breb.png" : "/icon-192.png",
    badge: "/notification-badge.png",
    tag: `nequi-transfer-${movement.id}`,
    renotify: false,
    requireInteraction: true,
    vibrate: [120, 60, 120],
    lang: "es",
    data: { url: receiptPath },
  };
  try {
    const serviceWorker = typeof navigator !== "undefined" ? navigator.serviceWorker : null;
    if (!serviceWorker) return;
    const registrationPromise = (async () => {
      let registration = null;
      if (typeof serviceWorker.getRegistration === "function") {
        try {
          registration = await serviceWorker.getRegistration();
        } catch {}
      }
      return registration || serviceWorker.ready;
    })();
    let timeoutId;
    const registration = await Promise.race([
      registrationPromise,
      new Promise((resolve) => { timeoutId = setTimeout(() => resolve(null), 2_000); }),
    ]);
    if (timeoutId) clearTimeout(timeoutId);
    if (typeof registration?.showNotification !== "function") return;
    await registration.showNotification(title, options);
  } catch {
    // Use the service-worker notification only, so Android keeps the PWA's manifest name.
  }
}

let receiptReadyAudioContext = null;
let receiptReadyAudioBufferPromise = null;
let receiptReadyAudioElement = null;
const receiptReadyAudioUrl = "/assets/receipt-ready.mp3?v=receipt-ready-1";

function primeReceiptReadySound() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      receiptReadyAudioContext ||= new AudioContextClass();
      if (receiptReadyAudioContext.state !== "running") {
        void receiptReadyAudioContext.resume().catch(() => {});
      }
      receiptReadyAudioBufferPromise ||= fetch(receiptReadyAudioUrl, {
        credentials: "same-origin",
        cache: "force-cache",
      })
        .then((response) => {
          if (!response.ok) throw new Error("No se pudo cargar el sonido del comprobante.");
          return response.arrayBuffer();
        })
        .then((bytes) => receiptReadyAudioContext.decodeAudioData(bytes))
        .catch(() => null);
    }
  } catch {}

  try {
    receiptReadyAudioElement ||= new Audio(receiptReadyAudioUrl);
    receiptReadyAudioElement.preload = "auto";
    receiptReadyAudioElement.muted = true;
    const priming = receiptReadyAudioElement.play();
    priming?.then(() => {
      receiptReadyAudioElement.pause();
      receiptReadyAudioElement.currentTime = 0;
      receiptReadyAudioElement.muted = false;
    }).catch(() => {
      receiptReadyAudioElement.muted = false;
    });
  } catch {}
}

async function playReceiptReadySound() {
  try {
    if (receiptReadyAudioContext && receiptReadyAudioBufferPromise) {
      const buffer = await receiptReadyAudioBufferPromise;
      if (buffer) {
        if (receiptReadyAudioContext.state !== "running") {
          await receiptReadyAudioContext.resume();
        }
        const source = receiptReadyAudioContext.createBufferSource();
        source.buffer = buffer;
        source.connect(receiptReadyAudioContext.destination);
        source.start();
        return;
      }
    }
  } catch {}

  try {
    receiptReadyAudioElement ||= new Audio(receiptReadyAudioUrl);
    receiptReadyAudioElement.muted = false;
    receiptReadyAudioElement.currentTime = 0;
    await receiptReadyAudioElement.play();
  } catch {}
}

async function confirmTransfer() {
  const host = layer;
  const draft = transferDraft;
  if (!host || host.dataset.screen !== "review" || !draft) return;
  const { contact, amountCents } = draft;
  const brebQrPayment = contact?.qrBankRecipient === true && contact.qrBreb === true;
  const brebKeySend = draft.channel === "key" && contact?.qrBankRecipient !== true;
  const receiptSoundApplies = brebQrPayment || brebKeySend || draft.channel === "nequi" ||
    contact?.qrRecipient === true || contact?.qrBankRecipient === true || contact?.qrManual === true;
  const button = brebQrPayment
    ? host.querySelector(".ns-review-sheet [data-action='continue']")
    : host.querySelector('[data-action="continue"]');
  if (!contact || !Number.isSafeInteger(amountCents) || amountCents <= 0 || amountCents > wallet.balanceCents) return;
  button.disabled = true;
  if (receiptSoundApplies) primeReceiptReadySound();
  try {
    const transactionPinRequired = transactionPinRequiredCache !== false;
    if (transactionPinRequired &&
        !(await askSensitivePin("Escribe tu clave para confirmar el envío", "transaction"))) {
      button.disabled = false;
      button.textContent = brebQrPayment ? "Continuar" : "Enviar";
      return;
    }
  } catch (error) {
    button.disabled = false;
    button.textContent = brebQrPayment ? "Continuar" : "Enviar";
    host.querySelector(".ns-review-error").textContent = error?.message || "No se pudo validar la clave.";
    return;
  }
  button.textContent = "Enviando...";
  const channelCode = draft.channel === "bancolombia" || draft.channel === "other" ? "bank" : draft.channel;
  const isNequiTransfer = draft.channel === "nequi";
  const transferBank = isNequiTransfer
    ? ""
    : draft.channel === "bancolombia"
    ? "Bancolombia"
    : contact.qrBankRecipient || contact.qrManual || draft.channel === "key" ? contact.bank : "";
  const brebProgress = brebQrPayment ? showBrebPaymentProgress() : null;
  const brebKeyProgress = brebKeySend ? showBrebKeyTransferProgress() : null;
  const nequiTransferProgress = !brebQrPayment && draft.channel === "nequi"
    ? showStandardNequiTransferProgress(1_333)
    : null;
  const loading = brebQrPayment || brebKeyProgress || nequiTransferProgress ? null : showNequiLoader(1_050);
  try {
    const transferOptions = {
      method: "POST",
      body: JSON.stringify({
        contactId: contact.qrRecipient || contact.qrBankRecipient || contact.qrManual || draft.channel === "key" ? undefined : contact.id,
        recipientPhone: contact.phone || "",
        recipientName: contact.qrRecipient || contact.qrBankRecipient || contact.qrManual || draft.channel === "key" || !contact.id ? draft.recipientName : undefined,
        recipientKey: isNequiTransfer ? undefined : contact.key || undefined,
        recipientAccountNumber: isNequiTransfer ? undefined : contact.accountNumber || undefined,
        recipientQrId: isNequiTransfer ? undefined : contact.qrId || undefined,
        qrNetwork: isNequiTransfer ? undefined : contact.qrNetwork || (draft.channel === "key" ? "breb" : undefined),
        amountCents,
        baseAmountCents: draft.baseAmountCents ?? amountCents,
        tipCents: draft.tipCents || 0,
        description: draft.message || undefined,
        channel: channelCode,
        ...(transferBank ? { bank: transferBank } : {}),
        ...(draft.accountType ? { accountType: draft.accountType } : {}),
        requestId: globalThis.crypto?.randomUUID?.() || `pwa-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      }),
    };
    const sendTransfer = () => request("/transfers", transferOptions);
    let movement;
    try {
      movement = await sendTransfer();
    } catch (error) {
      if (error.status !== 403 || error.message !== "Confirma el envío con tu clave.") throw error;
      if (!(await askSensitivePin("Escribe tu clave para confirmar el envío", "transaction"))) {
        brebProgress?.remove();
        brebKeyProgress?.remove();
        nequiTransferProgress?.remove();
        loading?.remove();
        button.disabled = false;
        button.textContent = brebQrPayment ? "Continuar" : "Enviar";
        return;
      }
      movement = await sendTransfer();
    }
    if (!movement?.id) throw new Error("El envío quedó guardado, pero no llegó el identificador del comprobante.");
    const receiptPath = `/movimientos/${encodeURIComponent(movement.id)}?receipt=send`;
    const receiptUrl = draft.channel === "nequi" ? `${receiptPath}&flow=nequi` : receiptPath;
    let receiptNavigationHandled = false;
    const openReceiptAndPlaySound = async () => {
      receiptNavigationHandled = true;
      if (!navigateTransferReceipt(receiptUrl)) {
        continueSessionNavigation(receiptUrl);
        return;
      }
      await waitForMovementReceiptReady(movement.id);
      if (receiptSoundApplies) void playReceiptReadySound();
    };
    pendingRoute = false;
    closeLayer();
    if (brebProgress) await brebProgress.complete(openReceiptAndPlaySound);
    else if (brebKeyProgress) await brebKeyProgress.complete(openReceiptAndPlaySound);
    else {
      await (nequiTransferProgress || loading).finish();
      await openReceiptAndPlaySound();
    }
    if (!receiptNavigationHandled) await openReceiptAndPlaySound();
    void requestTransferNotificationPermission()
      .then((permitted) => showTransferSystemNotification(
        movement,
        amountCents,
        receiptUrl,
        permitted,
        brebQrPayment || brebKeySend,
      ))
      .catch(() => {});
  } catch (error) {
    brebProgress?.remove();
    brebKeyProgress?.remove();
    nequiTransferProgress?.remove();
    loading?.remove();
    button.disabled = false;
    button.textContent = brebQrPayment ? "Continuar" : "Enviar";
    host.querySelector(".ns-review-error").textContent = error.message || "No se pudo completar el envío.";
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function openSendOptions() {
  renderOptions();
  dataPromise = getFreshData()
    .then(() => {
      if (layer?.dataset.screen === "options") renderOptions();
      return true;
    })
    .catch((error) => {
      if (error.message.includes("No autorizado")) {
        markSendForResumeAfterAuth();
        window.location.assign("/");
        return false;
      }
      window.alert(error.message || "No se pudieron cargar los destinatarios.");
      return false;
    });
}

document.addEventListener("input", (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || !input.matches(loginPhoneSelector)) return;
  const phone = String(input.value || "").replace(/\D/g, "").slice(0, 10);
  if (/^3\d{9}$/.test(phone)) prepareBiometricLogin(phone);
}, true);

if (window.location.pathname === "/" || window.location.pathname === "/index.html") {
  window.setTimeout(() => prepareBiometricLogin(loginPhone()), 0);
}
request("/session").then(({ user }) => rememberPhone(user?.phone)).catch(() => {});
queueMicrotask(maybeRequestAutomaticBiometrics);

document.addEventListener("click", (event) => {
  const enterButton = event.target.closest?.('[data-testid="button-entra"]');
  if (enterButton) {
    const phone = loginPhone();
    rememberPhone(phone);
    prepareBiometricLogin(phone);
  }

  const biometricButton = event.target.closest?.('[data-testid="tecla-huella"]');
  if (biometricButton) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    signInWithDeviceBiometrics().catch(showBiometricError);
    return;
  }
  const biometricSetting = event.target.closest?.('#ajuste-huella, [data-testid="ajuste-huella"]');
  if (biometricSetting) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    registerDeviceBiometrics().catch(showBiometricError);
    return;
  }
}, true);

const restyledMovementIds = new WeakMap();
const pendingMovementReceipts = new Set();
const movementReceiptRetryCounts = new Map();

const loadingTransitionKey = "nequi-pruebas:loading-transition";

function ensureNequiSquareLoaderStyles() {
  if (document.getElementById("nequi-square-loader-style")) return;
  const style = document.createElement("style");
  style.id = "nequi-square-loader-style";
  style.textContent = `
    @keyframes nequi-square-loader-down {
      0% { transform:rotate(0deg) translate(0,0); }
      50% { transform:rotate(-180deg) translate(-15px,10px); }
      100% { transform:rotate(-180deg) translate(0,0); }
    }
    @keyframes nequi-square-loader-up {
      0% { transform:rotate(0deg) translate(0,0); }
      50% { transform:rotate(-180deg) translate(13px,-14px); }
      100% { transform:rotate(-180deg) translate(2px,0); }
    }
    .nq-square-loader { position:relative; width:62px; height:56px; }
    .nq-square-loader span {
      position:absolute; width:32px; height:29px; border-radius:5px;
      background:#da0081; transform-origin:52% 48%;
    }
    .nq-square-loader span:first-child {
      left:0; top:26px; animation:nequi-square-loader-down 1.5s ease-in-out infinite;
    }
    .nq-square-loader span:last-child {
      left:29px; top:1px; animation:nequi-square-loader-up 1.5s ease-in-out infinite;
    }
    @media (prefers-reduced-motion: reduce) { .nq-square-loader span { animation:none; } }
  `;
  document.head.appendChild(style);
}

function nequiSquareLoaderMarkup(className = "") {
  return `<div class="nq-square-loader ${className}" aria-hidden="true"><span></span><span></span></div>`;
}

function showNequiLoader(minimumVisibleMs = 720) {
  if (!document.body) return { finish: async () => {}, remove: () => {} };
  ensureNequiSquareLoaderStyles();
  let style = document.getElementById("nequi-loading-style-v2");
  if (!style) {
    style = document.createElement("style");
    style.id = "nequi-loading-style-v2";
    style.textContent = `
      #nequi-loading-screen { position:fixed; inset:0; z-index:2147483647; display:grid; place-items:center; background:#fff; opacity:1; transition:opacity 150ms ease; }
      #nequi-loading-screen.is-leaving { opacity:0; }
    `;
    document.head.appendChild(style);
  }
  document.getElementById("nequi-loading-screen")?.remove();
  const overlay = document.createElement("div");
  overlay.id = "nequi-loading-screen";
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-label", "Cargando");
  overlay.innerHTML = nequiSquareLoaderMarkup();
  document.body.appendChild(overlay);
  const startedAt = performance.now();
  try { sessionStorage.setItem(loadingTransitionKey, String(Date.now())); } catch {}
  let finished = false;
  return {
    async finish() {
      if (finished) return;
      finished = true;
      const remaining = Math.max(0, minimumVisibleMs - (performance.now() - startedAt));
      if (remaining) await new Promise((resolve) => setTimeout(resolve, remaining));
      overlay.classList.add("is-leaving");
      await new Promise((resolve) => setTimeout(resolve, 160));
      overlay.remove();
    },
    remove() {
      finished = true;
      overlay.remove();
    },
  };
}

function showStandardNequiTransferProgress(minimumVisibleMs = 1_333) {
  if (!document.body) return { finish: async () => {}, remove: () => {} };
  ensureNequiSquareLoaderStyles();
  let style = document.getElementById("nequi-transfer-progress-style-v2");
  if (!style) {
    style = document.createElement("style");
    style.id = "nequi-transfer-progress-style-v2";
    style.textContent = `
      #nequi-transfer-progress { position:fixed; inset:0; z-index:2147483647; display:grid; place-items:center; background:#fff; opacity:1; transition:opacity 160ms ease; }
      #nequi-transfer-progress.is-leaving { opacity:0; }
      @media (prefers-reduced-motion: reduce) { #nequi-transfer-progress { transition:none; } }
    `;
    document.head.appendChild(style);
  }
  document.getElementById("nequi-transfer-progress")?.remove();
  const overlay = document.createElement("div");
  overlay.id = "nequi-transfer-progress";
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-label", "Enviando plata a Nequi");
  overlay.innerHTML = nequiSquareLoaderMarkup();
  document.body.appendChild(overlay);
  const startedAt = performance.now();
  try { sessionStorage.setItem(loadingTransitionKey, String(Date.now())); } catch {}
  let finished = false;
  return {
    async finish() {
      if (finished) return;
      finished = true;
      const remaining = Math.max(0, minimumVisibleMs - (performance.now() - startedAt));
      if (remaining) await new Promise((resolve) => setTimeout(resolve, remaining));
      overlay.classList.add("is-leaving");
      await new Promise((resolve) => setTimeout(resolve, 170));
      overlay.remove();
    },
    remove() {
      finished = true;
      overlay.remove();
    },
  };
}

function showNequiTransferProgress(minimumVisibleMs = 1_333) {
  if (!document.body) return { finish: async () => {}, remove: () => {} };
  let style = document.getElementById("nequi-transfer-progress-style");
  if (!style) {
    style = document.createElement("style");
    style.id = "nequi-transfer-progress-style";
    style.textContent = `
      @keyframes nequi-transfer-overlay-in { from { opacity:0 } to { opacity:1 } }
      #nequi-transfer-progress { position:fixed; inset:0; z-index:2147483647; display:grid; place-items:center; background:#fff; opacity:1; animation:nequi-transfer-overlay-in 120ms ease-out both; transition:opacity 160ms ease; }
      #nequi-transfer-progress.is-leaving { opacity:0; }
      #nequi-transfer-progress .nq-transfer-animation { display:block; width:80px; height:80px; object-fit:contain; }
      #nequi-transfer-progress .nq-transfer-static { display:none; position:relative; width:44px; height:44px; }
      #nequi-transfer-progress .nq-transfer-static i { position:absolute; width:24px; height:24px; border-radius:4px; background:#d50080; font-style:normal; }
      #nequi-transfer-progress .nq-transfer-static i:first-child { left:0; top:20px; }
      #nequi-transfer-progress .nq-transfer-static i:last-child { left:20px; top:0; }
      @media (prefers-reduced-motion: reduce) {
        #nequi-transfer-progress { animation:none; transition:none; }
        #nequi-transfer-progress .nq-transfer-animation { display:none; }
        #nequi-transfer-progress .nq-transfer-static { display:block; }
      }
    `;
    document.head.appendChild(style);
  }
  document.getElementById("nequi-transfer-progress")?.remove();
  const overlay = document.createElement("div");
  overlay.id = "nequi-transfer-progress";
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-label", "Enviando plata a Nequi");
  overlay.innerHTML = `<img class="nq-transfer-animation" src="${receiptTemplateUrl("nequi-transfer-loader.png")}" alt=""><span class="nq-transfer-static" aria-hidden="true"><i></i><i></i></span>`;
  const animation = overlay.querySelector(".nq-transfer-animation");
  const staticLoader = overlay.querySelector(".nq-transfer-static");
  if (staticLoader) staticLoader.style.display = "block";
  if (animation) {
    animation.style.opacity = "0";
    animation.addEventListener("load", () => {
      if (staticLoader) staticLoader.style.display = "none";
      animation.style.opacity = "1";
    }, { once:true });
    animation.addEventListener("error", () => {
      animation.style.display = "none";
      if (staticLoader) staticLoader.style.display = "block";
    }, { once:true });
  }
  document.body.appendChild(overlay);
  if (animation?.complete && animation.naturalWidth > 0) {
    if (staticLoader) staticLoader.style.display = "none";
    animation.style.opacity = "1";
  }
  const startedAt = performance.now();
  try { sessionStorage.setItem(loadingTransitionKey, String(Date.now())); } catch {}
  let finished = false;
  return {
    async finish() {
      if (finished) return;
      finished = true;
      const remaining = Math.max(0, minimumVisibleMs - (performance.now() - startedAt));
      if (remaining) await new Promise((resolve) => setTimeout(resolve, remaining));
      overlay.classList.add("is-leaving");
      await new Promise((resolve) => setTimeout(resolve, 170));
      overlay.remove();
    },
    remove() {
      finished = true;
      overlay.remove();
    },
  };
}

function showBrebPaymentProgress(ariaLabel = "Pago QR Bre-B") {
  ensureNequiSquareLoaderStyles();
  let style = document.getElementById("nequi-breb-payment-progress-style");
  if (!style) {
    style = document.createElement("style");
    style.id = "nequi-breb-payment-progress-style";
    style.textContent = `
      @keyframes breb-payment-listo-enter {
        0% { opacity:.68; transform:translate(-50%,-50%) scale(.64); }
        60% { opacity:.92; transform:translate(-50%,-50%) scale(.925); }
        100% { opacity:1; transform:translate(-50%,-50%) scale(1); }
      }
      #nequi-breb-payment-progress { position:fixed; inset:0; z-index:2147483647; overflow:hidden; background:#fff; color:#200020; font-family:Manrope,Arial,sans-serif; opacity:1; transition:opacity 180ms ease; }
      #nequi-breb-payment-progress.is-leaving { opacity:0; }
      #nequi-breb-payment-progress .breb-progress-heading { position:absolute; top:calc(env(safe-area-inset-top) + 19px); left:24px; right:16px; margin:0; color:#200020; font-size:22px; line-height:29px; font-weight:400; opacity:0; transition:opacity 180ms ease; }
      #nequi-breb-payment-progress .breb-progress-initial { position:absolute; left:50%; top:50.4%; width:62px; height:56px; transform:translate(-50%,-50%); opacity:1; transition:opacity 180ms ease; }
      #nequi-breb-payment-progress .breb-progress-initial .nq-square-loader { width:62px; height:56px; }
      #nequi-breb-payment-progress .breb-progress-content { position:absolute; left:50%; top:38%; transform:translate(-50%,-50%); width:min(310px,84vw); display:flex; flex-direction:column; align-items:center; text-align:center; opacity:0; visibility:hidden; transition:opacity 220ms ease,transform 220ms ease; }
      #nequi-breb-payment-progress.is-processing .breb-progress-heading { opacity:1; }
      #nequi-breb-payment-progress.is-processing .breb-progress-initial { opacity:0; }
      #nequi-breb-payment-progress.is-processing .breb-progress-content { opacity:1; visibility:visible; }
      #nequi-breb-payment-progress .breb-progress-steps { width:190px; display:flex; align-items:center; justify-content:space-between; position:relative; z-index:1; }
      #nequi-breb-payment-progress .breb-progress-step { width:20px; height:20px; display:grid; place-items:center; color:#716b70; background:#fff; }
      #nequi-breb-payment-progress .breb-progress-step svg { display:block; width:19px; height:19px; fill:none; stroke:currentColor; stroke-width:1.65; stroke-linecap:round; stroke-linejoin:round; }
      #nequi-breb-payment-progress .breb-progress-step-current svg { width:23px; height:23px; }
      #nequi-breb-payment-progress .breb-progress-step-finished, #nequi-breb-payment-progress .breb-progress-step-thumb { display:none; }
      #nequi-breb-payment-progress .breb-progress-track { width:190px; height:3px; margin-top:-7px; margin-bottom:13px; background:#e6e3e6; position:relative; }
      #nequi-breb-payment-progress .breb-progress-fill { position:absolute; inset:0 auto 0 0; width:31%; background:#da0081; transition:width 900ms cubic-bezier(.2,.7,.2,1); }
      #nequi-breb-payment-progress .breb-progress-marker { position:absolute; z-index:2; top:50%; width:5px; height:5px; background:#fff; transform:translate(-50%,-50%); }
      #nequi-breb-payment-progress .breb-progress-marker-start { left:4px; }
      #nequi-breb-payment-progress .breb-progress-marker-middle { left:50%; }
      #nequi-breb-payment-progress .breb-progress-marker-end { left:calc(100% - 4px); }
      #nequi-breb-payment-progress .breb-progress-title { width:220px; min-height:42px; margin:0; color:#200020; font-size:27px; line-height:34px; font-weight:500; }
      #nequi-breb-payment-progress .breb-progress-hint { position:absolute; top:calc(100% + 53px); width:min(360px,90vw); margin:0; color:#200020; font-size:20px; line-height:27px; }
      #nequi-breb-payment-progress .breb-progress-success { position:absolute; left:50%; top:50.4%; width:min(46.44vw,274px); aspect-ratio:274 / 248; visibility:hidden; opacity:0; pointer-events:none; transform:translate(-50%,-50%) scale(.64); }
      #nequi-breb-payment-progress .breb-progress-success-mark { position:absolute; inset:0; overflow:hidden; border-radius:11%; background:#48d4e7; }
      #nequi-breb-payment-progress .breb-progress-success-mark img { position:absolute; inset:0; display:block; width:100%; height:100%; object-fit:fill; }
      #nequi-breb-payment-progress.is-finished .breb-progress-fill { width:72%; }
      #nequi-breb-payment-progress.is-finished .breb-progress-step-current { display:none; }
      #nequi-breb-payment-progress.is-finished .breb-progress-step-finished, #nequi-breb-payment-progress.is-finished .breb-progress-step-thumb { display:grid; }
      #nequi-breb-payment-progress.is-finished .breb-progress-title { color:#655d63; }
      #nequi-breb-payment-progress.is-success .breb-progress-heading, #nequi-breb-payment-progress.is-success .breb-progress-initial, #nequi-breb-payment-progress.is-success .breb-progress-content { opacity:0; visibility:hidden; }
      #nequi-breb-payment-progress.is-success .breb-progress-success { visibility:visible; animation:breb-payment-listo-enter 260ms cubic-bezier(.2,.8,.2,1) both; }
      @media (prefers-reduced-motion: reduce) {
        #nequi-breb-payment-progress, #nequi-breb-payment-progress * { animation:none !important; transition:none !important; }
        #nequi-breb-payment-progress.is-success .breb-progress-success { opacity:1; transform:translate(-50%,-50%) scale(1); }
      }
    `;
    document.head.appendChild(style);
  }
  document.getElementById("nequi-breb-payment-progress")?.remove();
  const overlay = document.createElement("div");
  overlay.id = "nequi-breb-payment-progress";
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-live", "polite");
  overlay.setAttribute("aria-label", ariaLabel);
  overlay.innerHTML = `
    <div class="breb-progress-initial" aria-hidden="true">${nequiSquareLoaderMarkup()}</div>
    <p class="breb-progress-heading">Procesando tu envío...</p>
    <div class="breb-progress-content">
      <div class="breb-progress-steps" aria-hidden="true">
        <span class="breb-progress-step"><svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg></span>
        <span class="breb-progress-step breb-progress-step-current"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="11"/><path d="M16 22V10m-5 5 5-5 5 5"/></svg></span>
        <span class="breb-progress-step breb-progress-step-finished"><svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg></span>
        <span class="breb-progress-step breb-progress-step-thumb"><svg viewBox="0 0 36 36"><path d="M9 16v15H5V16h4Zm0 14h14.2c1.5 0 2.8-1 3.2-2.5l2.8-10.1c.5-1.9-.9-3.8-2.9-3.8h-6.1l1.3-5.2c.5-2.1-.9-4.1-3-4.5L11 16H9"/><path d="m12 5-.6-2m8-1 .1 3m8 1 1.8-2m3.2 8 2.4-.8"/></svg></span>
      </div>
      <div class="breb-progress-track" aria-hidden="true"><span class="breb-progress-fill"></span><i class="breb-progress-marker breb-progress-marker-start"></i><i class="breb-progress-marker breb-progress-marker-middle"></i><i class="breb-progress-marker breb-progress-marker-end"></i></div>
      <p class="breb-progress-title">Enviando plata</p>
      <p class="breb-progress-hint">Quédate hasta que se complete el envío</p>
    </div>
    <div class="breb-progress-success" aria-hidden="true">
      <div class="breb-progress-success-mark"><img src="${receiptTemplateUrl("breb-listo-symbols.png")}" alt=""></div>
    </div>`;
  document.body.appendChild(overlay);
  const title = overlay.querySelector(".breb-progress-title");
  let removed = false;
  let completing = false;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const processingTimer = setTimeout(() => overlay.classList.add("is-processing"), 350);
  return {
    async complete(beforeRemove) {
      if (removed || completing) return;
      completing = true;
      await wait(1_500);
      if (removed) return;
      clearTimeout(processingTimer);
      overlay.classList.add("is-processing");
      title.textContent = "¡Terminado!";
      overlay.classList.add("is-finished");
      await wait(900);
      if (removed) return;
      overlay.classList.add("is-success");
      title.textContent = "¡Listo!";
      overlay.setAttribute("aria-label", "Envío terminado");
      await wait(900);
      if (removed) return;
      if (typeof beforeRemove === "function") await beforeRemove();
      if (removed) return;
      overlay.classList.add("is-leaving");
      await wait(170);
      overlay.remove();
      removed = true;
    },
    remove() {
      if (removed) return;
      removed = true;
      clearTimeout(processingTimer);
      overlay.remove();
    },
  };
}

function showBrebKeyTransferProgress() {
  return showBrebPaymentProgress("Envío por llave Bre-B");
}

function startDocumentLoader() {
  const query = new URLSearchParams(window.location.search);
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/" || path === "/ingresar" || path === "/pin") return;
  if (query.get("receipt") === "send") {
    try { sessionStorage.removeItem(loadingTransitionKey); } catch {}
    return;
  }
  try {
    const lastTransition = Number(sessionStorage.getItem(loadingTransitionKey) || 0);
    if (lastTransition && Date.now() - lastTransition < 2_200) {
      sessionStorage.removeItem(loadingTransitionKey);
      return;
    }
  } catch {}
  document.documentElement.classList.add("nq-boot"); showNequiLoader(1_050).finish().finally(() => document.documentElement.classList.remove("nq-boot"));
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startDocumentLoader, { once: true });
} else {
  startDocumentLoader();
}

function receiptText(context, text, x, y, maxWidth, baseSize, scaleX, scaleY, color = "#200021") {
  const value = String(text ?? "");
  if (!value) return;
  let size = baseSize;
  context.fillStyle = color;
  context.textAlign = "left";
  context.font = `500 ${size * scaleX}px Manrope, sans-serif`;
  while (context.measureText(value).width > maxWidth * scaleX && size > 9) {
    size -= 0.5;
    context.font = `500 ${size * scaleX}px Manrope, sans-serif`;
  }
  context.fillText(value, x * scaleX, y * scaleY);
}

function receiptConversationLines(context, message, width, scaleX) {
  const value = String(message || "").trim();
  if (!value) return [];
  context.font = `500 ${15 * scaleX}px Manrope, sans-serif`;
  const maxWidth = Math.max(1, (width - 24) * scaleX);
  const lines = [];
  let line = "";
  value.split(/\s+/).forEach((word) => {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  });
  if (line) lines.push(line);
  if (lines.length > 4) {
    lines.length = 4;
    let lastLine = lines[3];
    while (lastLine && context.measureText(`${lastLine}…`).width > maxWidth) {
      lastLine = lastLine.slice(0, -1);
    }
    lines[3] = `${lastLine.trimEnd()}…`;
  }
  return lines;
}

function drawReceiptConversation(context, message, x, labelY, width, scaleX, scaleY) {
  const lines = receiptConversationLines(context, message, width, scaleX);
  if (!lines.length) return labelY;
  receiptText(context, "Conversación", x, labelY, width, 16, scaleX, scaleY, "#4a4a4a");
  const lineHeight = 19;
  const boxTop = (labelY + 9) * scaleY;
  const boxHeight = (18 + lines.length * lineHeight) * scaleY;
  const boxLeft = x * scaleX;
  const boxWidth = width * scaleX;
  context.fillStyle = "#f4edf6";
  if (typeof context.roundRect === "function") {
    context.beginPath();
    context.roundRect(boxLeft, boxTop, boxWidth, boxHeight, 8 * scaleX);
    context.fill();
  } else {
    context.fillRect(boxLeft, boxTop, boxWidth, boxHeight);
  }
  context.fillStyle = "#200020";
  context.font = `500 ${15 * scaleX}px Manrope, sans-serif`;
  context.textAlign = "left";
  lines.forEach((text, index) => {
    context.fillText(text, (x + 12) * scaleX, (labelY + 31 + index * lineHeight) * scaleY);
  });
  return labelY + 78 + (lines.length - 1) * lineHeight;
}

function receiptDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const day = new Intl.DateTimeFormat("es-CO", {
    day: "numeric", month: "long", year: "numeric", timeZone: "America/Bogota",
  }).format(date);
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "America/Bogota",
  }).formatToParts(date);
  const hour = time.find((part) => part.type === "hour")?.value || "12";
  const minute = time.find((part) => part.type === "minute")?.value || "00";
  const isAfternoon = time.find((part) => part.type === "dayPeriod")?.value === "PM";
  return `${day} a las ${hour}:${minute} ${isAfternoon ? "p. m." : "a. m."}`;
}

function maskReceiptName(value) {
  return String(value || "").trim().split(/\s+/).filter(Boolean)
    .map((part) => part.length <= 3 ? part : `${part.slice(0, 3)}${"*".repeat(Math.max(part.length - 3, 1))}`)
    .join(" ");
}

function formatReceiptBankName(value) {
  const bank = String(value || "").trim();
  if (!bank || /^(?:no especificado|no incluido) en el qr$/i.test(bank)) return bank;
  if (/^bold$/i.test(bank)) return "Bold";
  const normalized = bank.toLocaleLowerCase("es-CO");
  return normalized.charAt(0).toLocaleUpperCase("es-CO") + normalized.slice(1);
}

function maskReceiptBankName(value) {
  const bank = String(value || "").trim();
  if (!bank || /^(?:no especificado|no incluido) en el qr$/i.test(bank)) return bank;
  return maskReceiptName(formatReceiptBankName(bank));
}

function receiptBankDisplay(value, { brebReceipt = false, movementDetail = false } = {}) {
  const bank = String(value || "").trim();
  if (!brebReceipt) return bank;
  return movementDetail ? formatReceiptBankName(bank) : maskReceiptBankName(bank);
}

function clearReceiptText(context, x, y, width, height, scaleX, scaleY, options = {}) {
  const left = Math.round(x * scaleX);
  const top = Math.round(y * scaleY);
  const sampleWidth = Math.max(1, Math.round(width * scaleX));
  const sampleHeight = Math.max(1, Math.round(height * scaleY));
  const targetThreshold = options.targetThreshold ?? 165;
  const sampleThreshold = options.sampleThreshold ?? 195;
  const searchRadius = options.searchRadius ?? 9;
  if (typeof context.putImageData !== "function") return;
  let imageData;
  try {
    imageData = context.getImageData(left, top, sampleWidth, sampleHeight);
  } catch {
    return;
  }
  const pixels = imageData.data;
  const original = pixels.slice();
  const luminance = (index) => original[index] * 0.299 + original[index + 1] * 0.587 + original[index + 2] * 0.114;
  for (let y = 0; y < sampleHeight; y += 1) {
    for (let x = 0; x < sampleWidth; x += 1) {
      const index = (y * sampleWidth + x) * 4;
      if (luminance(index) >= targetThreshold) continue;
      const samples = [];
      for (let distance = 1; distance <= searchRadius; distance += 1) {
        for (const direction of [-1, 1]) {
          const sampleY = y + distance * direction;
          if (sampleY < 0 || sampleY >= sampleHeight) continue;
          const sampleIndex = (sampleY * sampleWidth + x) * 4;
          if (luminance(sampleIndex) >= sampleThreshold) {
            samples.push(sampleIndex);
            break;
          }
        }
        if (samples.length >= 2) break;
      }
      if (samples.length === 0) {
        for (let distance = 1; distance <= Math.min(8, searchRadius) && samples.length < 2; distance += 1) {
          for (const direction of [-1, 1]) {
            const sampleX = x + distance * direction;
            if (sampleX < 0 || sampleX >= sampleWidth) continue;
            const sampleIndex = (y * sampleWidth + sampleX) * 4;
            if (luminance(sampleIndex) >= sampleThreshold) {
              samples.push(sampleIndex);
              break;
            }
          }
        }
      }
      if (samples.length === 0) continue;
      for (let channel = 0; channel < 3; channel += 1) {
        pixels[index + channel] = samples.reduce((sum, sampleIndex) => sum + original[sampleIndex + channel], 0) / samples.length;
      }
    }
  }
  context.putImageData(imageData, left, top);
}

function clearReceiptFieldText(context, x, y, width, height, scaleX, scaleY) {
  clearReceiptText(context, x, y, width, height, scaleX, scaleY, {
    targetThreshold: 238,
    sampleThreshold: 245,
    searchRadius: 22,
  });
}

function receiptTemplateUrl(filename = "incoming.webp") {
  const script = [...document.scripts].find((item) => item.src.includes("pwa-enhancements.js"));
  const scriptPath = script ? new URL(script.src, document.baseURI).pathname : "/assets/pwa-enhancements.js";
  const base = scriptPath.replace(/\/assets\/pwa-enhancements\.js$/, "").replace(/\/$/, "");
  return `${base}/orig/receipts/${filename}` || `/orig/receipts/${filename}`;
}

let simulationQrImagePromise;
let referenceSimulationQrImagePromise;
let existingNequiReceiptQrImagePromise;

async function drawSimulationQrContent(context, canvas, channel, layout = "") {
  const isReferenceKeyReceipt = layout === "breb-key-immediate-reference";
  const isReferenceBrebMovement = layout === "breb-key-movement-reference";
  const isReferenceNequiReceipt = layout === "nequi-send-reference" || layout === "nequi-movement-reference";
  const isReferenceStyleReceipt = isReferenceNequiReceipt || isReferenceKeyReceipt || isReferenceBrebMovement;
  let imagePromise = isReferenceStyleReceipt ? referenceSimulationQrImagePromise : simulationQrImagePromise;
  if (!imagePromise) {
    const image = new Image();
    image.src = receiptTemplateUrl(isReferenceStyleReceipt ? "simulation-qr-reference.svg" : "simulation-qr-v1.svg");
    imagePromise = image.decode()
      .then(() => image)
      .catch((error) => {
        if (isReferenceStyleReceipt) referenceSimulationQrImagePromise = undefined;
        else simulationQrImagePromise = undefined;
        throw error;
      });
    if (isReferenceStyleReceipt) referenceSimulationQrImagePromise = imagePromise;
    else simulationQrImagePromise = imagePromise;
  }
  const image = await imagePromise;
  const scaleX = canvas.width / 512;
  const scaleY = Number(canvas.dataset?.receiptBaseScaleY) || canvas.height / 1024;
  const center = isReferenceKeyReceipt || isReferenceBrebMovement
    ? [263.5, 317.5]
    : isReferenceNequiReceipt
    ? [263, 307]
    : channel === "qr" ? [259.5, 237.5] : [263, 280];
  const side = isReferenceKeyReceipt || isReferenceBrebMovement ? 171 : isReferenceNequiReceipt ? 172 : channel === "qr" ? 115 : 146;
  const left = center[0] - side / 2;
  const top = center[1] - side / 2;
  context.fillStyle = "#fff";
  context.fillRect(left * scaleX, top * scaleY, side * scaleX, side * scaleY);
  context.drawImage(image, left * scaleX, top * scaleY, side * scaleX, side * scaleY);
}

async function drawExistingNequiReceiptQr(context, canvas) {
  if (!existingNequiReceiptQrImagePromise) {
    const image = new Image();
    image.src = receiptTemplateUrl("nequi.webp");
    existingNequiReceiptQrImagePromise = image.decode()
      .then(() => image)
      .catch((error) => {
        existingNequiReceiptQrImagePromise = undefined;
        throw error;
      });
  }
  const image = await existingNequiReceiptQrImagePromise;
  const scaleX = canvas.width / 512;
  const scaleY = Number(canvas.dataset?.receiptBaseScaleY) || canvas.height / 1024;
  const side = 172;
  const left = 263 - side / 2;
  const top = 307 - side / 2;

  // Copy only the already-rendered QR and N; the destination template supplies
  // the single mint frame, so never paste the source frame over it.
  context.drawImage(
    image,
    518, 564, 442, 442,
    left * scaleX, top * scaleY, side * scaleX, side * scaleY,
  );
}

function drawSimulationQrCaption(context, scaleX, scaleY, compact = false) {
  const top = compact ? 320 : 374;
  const baseline = compact ? 350 : 400;
  clearReceiptText(context, 82, top, 416, 42, scaleX, scaleY, {
    targetThreshold: 225,
    sampleThreshold: 235,
    searchRadius: 16,
  });
  receiptText(context, "Escanea este QR con Nequi para verificar tu envío al instante!", 88, baseline, 395, 14, scaleX, scaleY);
}

function clearReceiptDemoFooter(context, scaleX, scaleY, extraLogical = 0) {
  clearReceiptText(context, 10, 968 + extraLogical, 492, 40, scaleX, scaleY, {
    targetThreshold: 225,
    sampleThreshold: 235,
    searchRadius: 18,
  });
}

function drawReceiptIssueLink(context, scaleX, scaleY, baselineY) {
  const issue = "¿Algún problema con este movimiento?";
  context.fillStyle = "#c8277d";
  context.font = `500 ${15 * scaleX}px Manrope, sans-serif`;
  context.textAlign = "center";
  context.fillText(issue, 256 * scaleX, baselineY * scaleY);
}

async function repaintMovementReceipt(container, canvas, movement) {
  if (movement.kind !== "incoming" && (
    movement.channel === "nequi" ||
    movement.channel === "key" ||
    (movement.channel === "qr" && movement.qrNetwork === "breb")
  )) {
    await repaintImmediateNequiReceipt(container, canvas, movement, {
      movementDetail: true,
      brebReceipt: movement.channel === "key" || (movement.channel === "qr" && movement.qrNetwork === "breb"),
    });
    return;
  }
  const image = new Image();
  image.src = receiptTemplateUrl();
  await image.decode();
  await Promise.all([
    document.fonts.load("500 20px Manrope"),
    document.fonts.load("700 20px Manrope"),
  ]);
  const width = canvas.width || image.naturalWidth;
  const height = canvas.height || image.naturalHeight;
  const scaleX = width / 512;
  const scaleY = height / 1024;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);

  const incoming = movement.kind === "incoming";
  const isBrebKeySend = !incoming && movement.channel === "key";
  const isBrebQrPayment = !incoming && movement.channel === "qr" && movement.qrNetwork === "breb";
  const isBrebTransfer = isBrebKeySend || isBrebQrPayment;
  const conversation = String(movement.description || "").trim();
  const clear = (x, y, w, h) => clearReceiptText(context, x, y, w, h, scaleX, scaleY);
  clear(64, 114, 110, 32);
  [210, 276, 341, 407, 474].forEach((y) => clear(30, y - 14, 220, 28));
  clear(38, 486, 404, 84);

  receiptText(context, incoming ? "Envío recibido" : isBrebKeySend ? "Envío realizado" : isBrebQrPayment ? "Pago en QR BRE-B" : "Envío realizado", 66, 136, 430, 19, scaleX, scaleY, "#4fbf86");
  const counterpart = incoming
    ? movement.senderName || movement.counterpart
    : movement.recipientName || movement.counterpart;
  const bank = incoming
    ? movement.bank
    : movement.channel === "nequi" ? "Nequi" : movement.bank;
  const displayBank = !incoming && movement.channel === "qr"
    ? formatReceiptBankName(bank)
    : bank;
  const displayedBank = movement.qrNetwork === "breb" && /^bre-b$/i.test(String(bank || "").trim())
    ? ""
    : displayBank;
  const rows = incoming
    ? [
      ["De", maskReceiptName(counterpart)],
      ...(conversation ? [["Conversación", conversation]] : []),
      ...(bank ? [["¿De qué banco te enviaron?", bank]] : []),
      ["¿Cuánto?", formatCop(movement.amountCents)],
      ["Fecha", receiptDate(movement.createdAt)],
      ...(movement.reference ? [["Referencia", movement.reference]] : []),
      ...(movement.recipientKey ? [["Llave a la que te enviaron", movement.recipientKey]] : []),
    ]
    : isBrebTransfer
      ? [
        ["Para", maskReceiptName(counterpart)],
        ...(conversation ? [["Conversación", conversation]] : []),
        ...(movement.recipientKey
          ? [["Llave", movement.recipientKey]]
          : movement.recipientAccountNumber ? [["N° de cuenta", movement.recipientAccountNumber]] : []),
        ["Banco destino", formatReceiptBankName(displayedBank || "No especificado en el QR")],
        ...(movement.accountType
          ? [["Tipo de cuenta", movement.accountType === "checking" ? "Corriente" : "Ahorros"]]
          : []),
        ["Fecha", receiptDate(movement.createdAt)],
        ["¿Cuánto?", formatCop(movement.baseAmountCents || movement.amountCents)],
        ...(movement.tipCents > 0 ? [["Propina", formatCop(movement.tipCents)]] : []),
        ["Referencia", movement.reference || movement.id],
        ...(movement.senderPhone ? [["¿Desde dónde se hizo el envío?", formatRecipientNumber(movement.senderPhone)]] : []),
        ["¿De dónde salió la plata?", "Disponible"],
      ]
      : [
      ["Para", counterpart],
      ...(conversation ? [["Conversación", conversation]] : []),
       ...(bank ? [["¿A qué banco enviaste?", displayBank]] : []),
      ...(movement.channel === "bank" && movement.accountType
        ? [["Tipo de cuenta", movement.accountType === "checking" ? "Corriente" : "Ahorros"]]
        : []),
      ["¿Cuánto?", formatCop(movement.amountCents)],
      ["Fecha", receiptDate(movement.createdAt)],
      ["Referencia", movement.reference || movement.id],
      ...(movement.recipientKey ? [["Llave a la que enviaste", movement.recipientKey]] : []),
      ...(movement.recipientAccountNumber ? [["N° de cuenta Bancolombia", movement.recipientAccountNumber]] : []),
      ...(movement.recipientQrId ? [["Identificador QR Bancolombia", movement.recipientQrId]] : []),
      ...(!movement.recipientKey && !movement.recipientAccountNumber && !movement.recipientQrId && movement.recipientPhone
        ? [["Celular al que enviaste", movement.recipientPhone]]
        : []),
    ].filter(([, value]) => Boolean(value));
  if (!conversation) {
    rows.forEach(([label, value], index) => {
      const rowGap = isBrebTransfer ? (rows.length > 8 ? 38 : 43) : 64;
      const top = isBrebTransfer ? 190 + index * rowGap : 200 + index * rowGap;
      receiptText(context, label, 38, top, 430, 16, scaleX, scaleY, "#4a4a4a");
      receiptText(context, value, 38, top + 26, 430, 18, scaleX, scaleY);
    });
  } else {
    let top = isBrebTransfer ? 190 : 200;
    const rowGap = isBrebTransfer ? 30 : 43;
    rows.forEach(([label, value]) => {
      if (label === "Conversación") {
        top = drawReceiptConversation(context, value, 38, top, 430, scaleX, scaleY);
      } else {
        receiptText(context, label, 38, top, 430, 16, scaleX, scaleY, "#4a4a4a");
        receiptText(context, value, 38, top + 26, 430, 18, scaleX, scaleY);
        top += rowGap;
      }
    });
  }
  drawReceiptIssueLink(context, scaleX, scaleY, 586);
  clearReceiptDemoFooter(context, scaleX, scaleY);
  canvas.setAttribute("aria-label", `${incoming ? "Envío recibido" : isBrebQrPayment ? "Pago en QR BRE-B" : "Envío realizado"}. Comprobante simulado, sin valor financiero. ${counterpart || ""}. ${conversation ? `Conversación: ${conversation}. ` : ""}${formatCop(movement.amountCents)}. Referencia ${movement.reference || movement.id}.`);
}

function isBancolombiaAccountTransfer(movement) {
  const accountType = String(movement.accountType || "").toLowerCase();
  return (movement.channel === "bank" || movement.channel === "bancolombia") &&
    /bancolombia/i.test(String(movement.bank || "")) &&
    Boolean(String(movement.recipientAccountNumber || "").trim()) &&
    (accountType === "savings" || accountType === "checking") &&
    !movement.recipientKey &&
    !movement.recipientQrId &&
    !movement.qrNetwork;
}

function drawBancolombiaSuccessIndicator(context, scaleX, scaleY) {
  const left = 177 * scaleX;
  const top = 132 * scaleY;
  const width = 23 * scaleX;
  const height = 23 * scaleY;
  const radius = 2.5 * scaleX;

  context.save();
  context.beginPath();
  context.moveTo(left + radius, top);
  context.lineTo(left + width - radius, top);
  context.quadraticCurveTo(left + width, top, left + width, top + radius);
  context.lineTo(left + width, top + height - radius);
  context.quadraticCurveTo(left + width, top + height, left + width - radius, top + height);
  context.lineTo(left + radius, top + height);
  context.quadraticCurveTo(left, top + height, left, top + height - radius);
  context.lineTo(left, top + radius);
  context.quadraticCurveTo(left, top, left + radius, top);
  context.closePath();
  context.fillStyle = "#0cdd77";
  context.fill();

  context.beginPath();
  context.moveTo(182 * scaleX, 143 * scaleY);
  context.lineTo(186.5 * scaleX, 147.5 * scaleY);
  context.lineTo(195 * scaleX, 139.5 * scaleY);
  context.strokeStyle = "#fff";
  context.lineWidth = 2.5 * scaleX;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.stroke();
  context.restore();
}

async function repaintBancolombiaReceipt(container, canvas, movement, movementDetail = false) {
  if (isBancolombiaAccountTransfer(movement)) {
    return repaintImmediateNequiReceipt(container, canvas, movement, {
      movementDetail,
      bancolombiaAccount: true,
    });
  }

  const image = new Image();
  image.src = receiptTemplateUrl("qr.webp");
  await Promise.all([
    image.decode(),
    document.fonts.load("500 20px Manrope"),
    document.fonts.load("700 20px Manrope"),
  ]);
  const width = canvas.width || image.naturalWidth;
  const height = canvas.height || image.naturalHeight;
  const scaleX = width / 512;
  const scaleY = height / 1024;
  const context = canvas.getContext("2d");
  if (!context) return;
  const sourceQr = [186, 206, 152, 152];
  const targetQr = [197, 175, 125, 125];
  const qrSide = Math.round(sourceQr[2] * scaleX);
  const qr = document.createElement("canvas");
  qr.width = qrSide;
  qr.height = qrSide;
  const qrContext = qr.getContext("2d");
  if (!qrContext) return;
  qrContext.drawImage(
    canvas,
    Math.round(sourceQr[0] * scaleX),
    Math.round(sourceQr[1] * scaleY),
    qrSide,
    qrSide,
    0,
    0,
    qrSide,
    qrSide,
  );

  context.clearRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  context.fillStyle = "#fff";
  context.fillRect(
    Math.round(targetQr[0] * scaleX),
    Math.round(targetQr[1] * scaleY),
    Math.round(targetQr[2] * scaleX),
    Math.round(targetQr[3] * scaleY),
  );
  const inset = 5;
  const displaySide = Math.round((targetQr[2] - inset * 2) * scaleX);
  context.drawImage(
    qr,
    0,
    0,
    qrSide,
    qrSide,
    Math.round((targetQr[0] + inset) * scaleX),
    Math.round((targetQr[1] + inset) * scaleY),
    displaySide,
    displaySide,
  );
  await restoreOutgoingQrMark(canvas, { ...movement, channel: "qr" });
  drawSimulationQrCaption(context, scaleX, scaleY, true);

  clearReceiptText(context, 34, 90, 320, 64, scaleX, scaleY);
  drawBancolombiaSuccessIndicator(context, scaleX, scaleY);
  context.fillStyle = "#200020";
  context.font = `500 ${18 * scaleX}px Manrope, sans-serif`;
  context.textAlign = "left";
  context.fillText("¡Pago exitoso!", 207 * scaleX, 137 * scaleY);

  const recipient = maskReceiptName(movement.recipientName || movement.counterpart);
  const conversation = String(movement.description || "").trim();
  if (!conversation) {
    const rows = [
      ["Para", recipient, 384],
      ["¿Cuánto?", formatCop(movement.amountCents), 441],
      ["Fecha", receiptDate(movement.createdAt), 497],
      ["Banco", movement.bank || "Bancolombia", 552],
      ["Número de cuenta", movement.recipientAccountNumber || "", 608],
      ["Referencia", movement.reference || movement.id, 664],
      ["¿De dónde salió la plata?", "Disponible", 719],
    ];
    rows.forEach(([label, value, row]) => {
      clearReceiptFieldText(context, 32, row - 17, 452, 26, scaleX, scaleY);
      clearReceiptFieldText(context, 32, row + 4, 452, 34, scaleX, scaleY);
      receiptText(context, label, 36, row, 450, 16, scaleX, scaleY, "#4a4a4a");
      if (value) receiptText(context, value, 36, row + 29, 464, 17, scaleX, scaleY);
    });
  } else {
    [384, 441, 497, 552, 608, 664, 719].forEach((row) => {
      clearReceiptFieldText(context, 32, row - 17, 452, 26, scaleX, scaleY);
      clearReceiptFieldText(context, 32, row + 4, 452, 34, scaleX, scaleY);
    });
    receiptText(context, "Para", 36, 384, 450, 16, scaleX, scaleY, "#4a4a4a");
    receiptText(context, recipient, 36, 413, 464, 17, scaleX, scaleY);
    let top = drawReceiptConversation(context, conversation, 36, 441, 440, scaleX, scaleY);
    [
      ["¿Cuánto?", formatCop(movement.amountCents)],
      ["Fecha", receiptDate(movement.createdAt)],
      ["Banco", movement.bank || "Bancolombia"],
      ["Número de cuenta", movement.recipientAccountNumber || ""],
      ["Referencia", movement.reference || movement.id],
      ["¿De dónde salió la plata?", "Disponible"],
    ].forEach(([label, value]) => {
      receiptText(context, label, 36, top, 450, 16, scaleX, scaleY, "#4a4a4a");
      if (value) receiptText(context, value, 36, top + 26, 464, 17, scaleX, scaleY);
      top += 40;
    });
    clearReceiptText(context, 30, 808, 450, 24, scaleX, scaleY);
  }

  // Shorten the lower part of the receipt to match the Bancolombia success
  // layout. The functional "Listo" button remains the page's real button.
  context.fillStyle = "#f0ecf8";
  context.fillRect(0, 910 * scaleY, width, height - 910 * scaleY);
  context.beginPath();
  context.moveTo(20 * scaleX, 810 * scaleY);
  context.lineTo(492 * scaleX, 810 * scaleY);
  context.lineTo(492 * scaleX, 910 * scaleY);
  for (let x = 492; x > 20; x -= 14) {
    context.lineTo((x - 7) * scaleX, 920 * scaleY);
    context.lineTo((x - 14) * scaleX, 910 * scaleY);
  }
  context.closePath();
  context.fillStyle = "#fff";
  context.fill();

  const button = container.parentElement?.querySelector('[data-testid="button-comprobante-listo"]');
  if (button) {
    const canvasHeight = canvas.getBoundingClientRect().height;
    const wrapper = container.parentElement;
    if (wrapper) wrapper.style.position = "relative";
    button.style.setProperty("position", "absolute", "important");
    button.style.setProperty("top", `${canvasHeight * 0.84}px`, "important");
    button.style.setProperty("left", "11%", "important");
    button.style.setProperty("width", "78%", "important");
    button.style.setProperty("height", "56px", "important");
    button.style.setProperty("margin", "0", "important");
    button.style.setProperty("z-index", "5", "important");
    button.style.setProperty("pointer-events", "auto", "important");
    button.style.setProperty("background-color", "#d90080", "important");
  }
  canvas.setAttribute(
    "aria-label",
    `¡Pago exitoso! Envío a Bancolombia para ${recipient}. ${conversation ? `Conversación: ${conversation}. ` : ""}${formatCop(movement.amountCents)}. Número de cuenta ${movement.recipientAccountNumber || ""}. Referencia ${movement.reference || movement.id}.`,
  );
}

async function repaintBrebQrReceipt(container, canvas, movement) {
  const image = new Image();
  image.src = receiptTemplateUrl("qr.webp");
  await Promise.all([
    image.decode(),
    document.fonts.load("500 20px Manrope"),
    document.fonts.load("700 20px Manrope"),
  ]);
  const width = canvas.width || image.naturalWidth;
  const height = canvas.height || image.naturalHeight;
  const scaleX = width / 512;
  const scaleY = height / 1024;
  const context = canvas.getContext("2d");
  if (!context) return;
  const [innerX, innerY, innerWidth, innerHeight] = [197, 175, 125, 125];
  const inset = 5;
  const qrWidth = Math.round((innerWidth - inset * 2) * scaleX);
  const qrHeight = qrWidth;
  const qr = document.createElement("canvas");
  qr.width = qrWidth;
  qr.height = qrHeight;
  const qrContext = qr.getContext("2d");
  if (!qrContext) return;
  qrContext.drawImage(
    canvas,
    Math.round((innerX + inset) * scaleX),
    Math.round((innerY + inset) * scaleY),
    qrWidth,
    qrHeight,
    0,
    0,
    qrWidth,
    qrHeight,
  );

  context.clearRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  context.fillStyle = "#fff";
  context.fillRect(
    Math.round(innerX * scaleX),
    Math.round(innerY * scaleY),
    Math.round(innerWidth * scaleX),
    Math.round(innerHeight * scaleY),
  );
  context.drawImage(
    qr,
    Math.round((innerX + inset) * scaleX),
    Math.round((innerY + inset) * scaleY),
    qrWidth,
    qrHeight,
  );
  await restoreOutgoingQrMark(canvas, movement);
  drawSimulationQrCaption(context, scaleX, scaleY, true);
  clearReceiptText(context, 58, 90, 340, 46, scaleX, scaleY);
  receiptText(context, "Envío realizado", 66, 118, 430, 19, scaleX, scaleY, "#b76879");
  const destinationLabel = movement.recipientKey
    ? "Llave"
    : movement.recipientAccountNumber
      ? "N° de cuenta"
      : movement.recipientQrId
        ? "Identificador QR"
        : "Celular";
  const conversation = String(movement.description || "").trim();

  const destination = movement.recipientKey ||
    movement.recipientAccountNumber ||
    movement.recipientQrId ||
    movement.recipientPhone ||
    "";
  const recipient = maskReceiptName(movement.recipientName || movement.counterpart);
  const encodedBank = normalizeEncodedQrValue(movement.bank, 60);
  const receiptBank = movement.qrNetwork === "breb" && /^bre-b$/i.test(encodedBank)
    ? ""
    : maskReceiptBankName(encodedBank);
  if (!conversation) {
    const rows = [
      ["Para", recipient, 384],
      [destinationLabel, destination, 441],
      ["Banco destino", receiptBank || "No especificado en el QR", 497],
      ["Fecha", receiptDate(movement.createdAt), 552],
      ["¿Cuánto?", formatCop(movement.amountCents), 608],
      ["Referencia", movement.reference || movement.id, 664],
      ...(movement.senderPhone ? [["¿Desde dónde se hizo el envío?", formatRecipientNumber(movement.senderPhone), 719]] : []),
      ["¿De dónde salió la plata?", "Disponible", 775],
    ];
    rows.forEach(([label, value, row]) => {
      clearReceiptFieldText(context, 30, row - 17, 452, 24, scaleX, scaleY);
      clearReceiptFieldText(context, 30, row + 4, 452, 34, scaleX, scaleY);
      receiptText(context, label, 36, row, 450, 16, scaleX, scaleY, "#4a4a4a");
      if (value) receiptText(context, value, 36, row + 29, 464, 17, scaleX, scaleY);
    });
  } else {
    [384, 441, 497, 552, 608, 664, 719, 775].forEach((row) => {
      clearReceiptFieldText(context, 30, row - 17, 452, 24, scaleX, scaleY);
      clearReceiptFieldText(context, 30, row + 4, 452, 34, scaleX, scaleY);
    });
    receiptText(context, "Para", 36, 384, 430, 16, scaleX, scaleY, "#4a4a4a");
    receiptText(context, recipient, 36, 413, 464, 17, scaleX, scaleY);
    let top = drawReceiptConversation(context, conversation, 36, 441, 450, scaleX, scaleY);
    const conversationRows = [
      [destinationLabel, destination],
      ["Banco destino", receiptBank || "No especificado en el QR"],
      ["Fecha", receiptDate(movement.createdAt)],
      ["¿Cuánto?", formatCop(movement.amountCents)],
      ["Referencia", movement.reference || movement.id],
      ...(movement.senderPhone ? [["¿Desde dónde se hizo el envío?", formatRecipientNumber(movement.senderPhone)]] : []),
      ["¿De dónde salió la plata?", "Disponible"],
    ];
    conversationRows.forEach(([label, value]) => {
      receiptText(context, label, 36, top, 450, 16, scaleX, scaleY, "#4a4a4a");
      if (value) receiptText(context, value, 36, top + 26, 464, 17, scaleX, scaleY);
      top += 49;
    });
  }
  const readyButton = container.querySelector('[data-testid="button-comprobante-listo"]') ||
    container.parentElement?.querySelector('[data-testid="button-comprobante-listo"]');
  clearReceiptDemoFooter(context, scaleX, scaleY);
  if (readyButton?.style?.setProperty) {
    if (readyButton.parentElement && readyButton.parentElement !== container) container.appendChild?.(readyButton);
    if (container.style) container.style.position = "relative";
    readyButton.style.setProperty("position", "absolute", "important");
    readyButton.style.setProperty("top", `${(898 / 1024) * 100}%`, "important");
    readyButton.style.setProperty("left", "8.5%", "important");
    readyButton.style.setProperty("width", "83%", "important");
    readyButton.style.setProperty("height", `${(50 / 1024) * 100}%`, "important");
    readyButton.style.setProperty("opacity", "0", "important");
    readyButton.style.setProperty("z-index", "10", "important");
    readyButton.style.setProperty("pointer-events", "auto", "important");
  }
  canvas.setAttribute(
    "aria-label",
    `Envío realizado. Para ${recipient}. ${conversation ? `Conversación: ${conversation}. ` : ""}${destinationLabel} ${destination}. Banco destino ${receiptBank || "no especificado en el QR"}. Desde ${movement.senderPhone ? formatRecipientNumber(movement.senderPhone) : ""}. ${formatCop(movement.amountCents)}. Referencia ${movement.reference || movement.id}.`,
  );
}

function setReceiptReadyButton(container, canvas, visible, topLogical, logicalHeight, options = {}) {
  const button = container.querySelector('[data-testid="button-comprobante-listo"]') ||
    container.parentElement?.querySelector('[data-testid="button-comprobante-listo"]');
  if (!button?.style?.setProperty) return;
  if (!visible) {
    button.style.setProperty("display", "none", "important");
    button.style.setProperty("pointer-events", "none", "important");
    button.setAttribute?.("aria-hidden", "true");
    return;
  }

  const insideReceipt = button.parentElement === container || !button.parentElement;
  const positioningRoot = insideReceipt ? container : container.parentElement;
  if (positioningRoot?.style) positioningRoot.style.position = "relative";
  const renderedHeight = canvas.getBoundingClientRect?.().height;
  const renderedScale = renderedHeight && logicalHeight ? renderedHeight / logicalHeight : 1;
  const leftPercent = options.leftPercent ?? 10;
  const widthPercent = options.widthPercent ?? 80;
  const heightLogical = options.heightLogical ?? 59;
  button.textContent = "Listo";
  button.style.setProperty("position", "absolute", "important");
  button.style.setProperty(
    "top",
    insideReceipt ? `${(topLogical / logicalHeight) * 100}%` : `${topLogical * renderedScale}px`,
    "important",
  );
  button.style.setProperty("left", `${leftPercent}%`, "important");
  button.style.setProperty("width", `${widthPercent}%`, "important");
  button.style.setProperty("height", `${heightLogical * renderedScale}px`, "important");
  button.style.setProperty("margin", "0", "important");
  button.style.setProperty("display", "flex", "important");
  button.style.setProperty("align-items", "center", "important");
  button.style.setProperty("justify-content", "center", "important");
  const imageBacked = options.imageBacked === true;
  button.style.setProperty("background-color", imageBacked ? "transparent" : "#d90080", "important");
  button.style.setProperty("color", imageBacked ? "transparent" : "#fff", "important");
  button.style.setProperty("border", "0", "important");
  button.style.setProperty("border-radius", imageBacked ? "0" : "4px", "important");
  button.style.setProperty("font-family", "Manrope, sans-serif", "important");
  button.style.setProperty("font-size", "16px", "important");
  button.style.setProperty("font-weight", "500", "important");
  button.style.setProperty("opacity", "1", "important");
  button.style.setProperty("z-index", "10", "important");
  button.style.setProperty("pointer-events", "auto", "important");
  button.setAttribute?.("aria-label", "Listo");
  button.removeAttribute?.("aria-hidden");
}

async function repaintImmediateNequiReceipt(container, canvas, movement, options = {}) {
  const movementDetail = options.movementDetail === true;
  const brebReceipt = options.brebReceipt === true;
  const bancolombiaAccount = options.bancolombiaAccount === true;
  const conversation = String(movement.description || "").trim();
  const isBrebKeyOrQrFlow = movement.channel === "key" || (movement.channel === "qr" && movement.qrNetwork === "breb");
  const referenceNequiSend = !movementDetail && !brebReceipt && (movement.channel !== "bank" || bancolombiaAccount);
  const referenceMovement = movementDetail && !brebReceipt && (movement.channel === "nequi" || bancolombiaAccount);
  const referenceNequiReceipt = referenceNequiSend || referenceMovement;
  const referenceBrebMovement = movementDetail && brebReceipt && isBrebKeyOrQrFlow && !conversation;
  const referenceBrebKeySend = !movementDetail && brebReceipt && isBrebKeyOrQrFlow && !conversation;
  const readyButtonOptions = referenceNequiSend || referenceBrebKeySend
    ? {
      leftPercent: 11.7,
      widthPercent: 76.6,
      heightLogical: referenceBrebKeySend ? 68 : 66,
      imageBacked: referenceBrebKeySend,
    }
    : undefined;
  const templateName = referenceBrebMovement
    ? "breb-key-immediate-reference.webp"
    : referenceBrebKeySend
    ? "breb-key-immediate-reference.webp"
    : referenceNequiSend
      ? "nequi-send-reference.webp"
      : referenceMovement
        ? "nequi-movement-reference.webp"
        : movementDetail || brebReceipt ? "nequi-movement.webp" : "nequi.webp";
  const image = new Image();
  image.src = receiptTemplateUrl(templateName);
  await Promise.all([
    image.decode(),
    document.fonts.load("500 20px Manrope"),
    document.fonts.load("700 20px Manrope"),
  ]);

  const sourceCanvasWidth = canvas.width || image.naturalWidth;
  const sourceCanvasHeight = canvas.height || image.naturalHeight;
  const naturalPixelRatio = Math.min(3, Math.max(1, Number(globalThis.devicePixelRatio) || 1));
  const sameTemplate = canvas.dataset?.receiptTemplateName === templateName;
  const templateLogicalHeight = 512 * (image.naturalHeight / image.naturalWidth);
  const baseWidth = Math.max(
    sameTemplate ? Number(canvas.dataset?.receiptBaseWidth) || sourceCanvasWidth : sourceCanvasWidth,
    image.naturalWidth,
    Math.round(512 * naturalPixelRatio),
  );
  const baseHeight = Math.max(
    sameTemplate
      ? Number(canvas.dataset?.receiptBaseHeight) || sourceCanvasHeight
      : canvas.dataset?.receiptTemplateName ? 0 : sourceCanvasHeight,
    image.naturalHeight,
    Math.round(baseWidth * (image.naturalHeight / image.naturalWidth)),
  );
  const scaleX = baseWidth / 512;
  const scaleY = baseHeight / templateLogicalHeight;
  const targetInner = referenceBrebKeySend || referenceBrebMovement
    ? [178, 232, 171, 171]
    : referenceNequiReceipt ? [177, 221, 172, 172] : [187, 204, 152, 152];
  const [x, y, qrWidth] = targetInner.slice(0, 3).map((value, index) =>
    Math.round(value * (index === 0 || index === 2 ? scaleX : scaleY)),
  );
  const qrHeight = qrWidth;
  const qr = document.createElement("canvas");
  qr.width = qrWidth;
  qr.height = qrHeight;
  const originalContext = canvas.getContext("2d");
  if (!originalContext) return;

  // Never carry a QR payload from a real receipt into this simulator template.
  // This transparent slot is replaced by the simulator QR after the template draws.

  const destinationValue = movement.channel === "nequi"
    ? movement.recipientPhone || movement.recipientQrId || movement.recipientKey || movement.recipientAccountNumber || ""
    : movement.recipientKey || movement.recipientAccountNumber || movement.recipientPhone || movement.recipientQrId || "";
  const recipientName = String(movement.recipientName || movement.counterpart || "").trim();
  const values = {
    name: brebReceipt || bancolombiaAccount
      ? maskReceiptName(recipientName)
      : movementDetail ? recipientName : firstAndFirstSurname(recipientName),
    amount: formatCop(movement.amountCents),
    phone: destinationValue
      ? bancolombiaAccount
        ? String(destinationValue).trim()
        : movement.channel === "nequi" || !movement.recipientKey
          ? formatRecipientNumber(destinationValue)
          : String(destinationValue).trim()
      : "",
    bank: receiptBankDisplay(movement.bank, { brebReceipt, movementDetail }),
    sender: movement.senderPhone ? formatRecipientNumber(movement.senderPhone) : "",
    date: receiptDate(movement.createdAt),
    reference: movement.reference || movement.id,
    origin: "Disponible",
  };
  const destinationLabel = movement.channel === "nequi"
    ? "Número Nequi"
    : bancolombiaAccount
      ? "Número de cuenta"
    : movement.recipientKey
    ? "Llave"
    : movement.recipientAccountNumber
      ? "Número de cuenta"
      : "Número Nequi";
  const brebRows = movementDetail
    ? [
      [destinationLabel, "phone"],
      ...(values.bank ? [["Banco destino", "bank"]] : []),
      ["Fecha", "date"],
      ["¿Cuánto?", "amount"],
      ["Referencia", "reference"],
      ...(values.sender ? [["¿Desde dónde se hizo el envío?", "sender"]] : []),
      ["¿De dónde salió la plata?", "origin"],
    ]
    : referenceBrebKeySend
      ? [
        ["Llave", "phone"],
        ["Banco destino", "bank"],
        ["Fecha", "date"],
        ["¿Cuánto?", "amount"],
        ["Referencia", "reference"],
        ["¿Desde dónde se hizo el envío?", "sender"],
        ["¿De dónde salió la plata?", "origin"],
      ]
      : [
      ["¿Cuánto?", "amount"],
      [destinationLabel, "phone"],
      ...(values.bank ? [["Banco destino", "bank"]] : []),
      ["Fecha", "date"],
      ["Referencia", "reference"],
      ...(values.sender ? [["¿Desde dónde se hizo el envío?", "sender"]] : []),
      ["¿De dónde salió la plata?", "origin"],
    ];
  const bancolombiaRows = movementDetail
    ? [
      ["Para", "name", 509, 540],
      ["¿Cuánto?", "amount", 586, 610],
      ["Fecha", "date", 652, 676],
      ["Banco", "bank", 718, 742],
      ["Número de cuenta", "phone", 784, 808],
      ["Referencia", "reference", 850, 874],
      ["¿De dónde salió la plata?", "origin", 916, 940],
    ]
    : [
      ["Para", "name", 509, 540],
      ["¿Cuánto?", "amount", 570, 594],
      ["Fecha", "date", 624, 648],
      ["Banco destino", "bank", 678, 702],
      ["Número de cuenta", "phone", 732, 756],
      ["Referencia", "reference", 786, 810],
      ["¿De dónde salió la plata?", "origin", 840, 864],
    ];
  const additionalRows = brebReceipt ? Math.max(0, brebRows.length - 5) : 0;
  const lineCount = conversation
    ? receiptConversationLines(originalContext, conversation, 430, scaleX).length
    : 0;
  const finalValueBaseline = lineCount
    ? (referenceNequiReceipt ? 961 + (bancolombiaAccount && movementDetail ? 55 : 0) : 895) + (lineCount - 1) * 19 + additionalRows * 67
    : 0;
  const noMessageLastValue = bancolombiaAccount
    ? movementDetail ? 940 : 864
    : referenceBrebKeySend || referenceBrebMovement
    ? 1086
    : brebReceipt
    ? 520 + (brebRows.length - 1) * 67 + 29
    : referenceNequiReceipt ? 906 : 785 + 29;
  const visibleLastValue = lineCount ? finalValueBaseline : noMessageLastValue;
  const baseButtonTop = referenceBrebKeySend || referenceBrebMovement ? 1214 : referenceNequiSend ? 947 : 857;
  const extraLogical = lineCount
    ? Math.max(0, finalValueBaseline + 100 - baseButtonTop)
    : referenceBrebMovement
      ? 0
    : brebReceipt && !referenceBrebKeySend ? Math.max(0, noMessageLastValue + 100 - 857) : 0;
  const issueBaseline = movementDetail ? visibleLastValue + 63 : 942 + extraLogical;
  const targetLogicalHeight = movementDetail
    ? referenceBrebMovement
      ? baseButtonTop
      : Math.max(1024 + extraLogical, brebReceipt ? issueBaseline + 55 : lineCount ? issueBaseline + 50 : 1024)
    : referenceBrebKeySend
      ? Math.max(templateLogicalHeight, baseButtonTop + 68 + 66)
      : 1024 + extraLogical;
  const targetHeight = Math.ceil(targetLogicalHeight * scaleY);
  const extraPixels = Math.max(0, targetHeight - baseHeight);
  const actualExtraLogical = extraPixels / scaleY;
  if (canvas.width !== baseWidth) canvas.width = baseWidth;
  if (canvas.height !== baseHeight) canvas.height = baseHeight;
  if (canvas.dataset) {
    canvas.dataset.receiptBaseWidth = String(baseWidth);
    canvas.dataset.receiptBaseHeight = String(baseHeight);
    canvas.dataset.receiptBaseScaleY = String(scaleY);
    canvas.dataset.receiptExtraLogical = String(actualExtraLogical);
    canvas.dataset.receiptTemplateName = templateName;
    canvas.dataset.receiptShareCropLogical = String(
      referenceBrebKeySend ? 1040
        : referenceBrebMovement ? 1130
          : Math.max(930, visibleLastValue + 32),
    );
  }
  if (canvas.height !== targetHeight) canvas.height = targetHeight;
  if (canvas.style) {
    canvas.style.aspectRatio = `${baseWidth} / ${targetHeight}`;
    canvas.style.height = "auto";
  }

  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, baseWidth, targetHeight);
  if (extraPixels > 0) {
    const hasReferenceMovementFooter = referenceNequiReceipt || referenceBrebMovement;
    const footerStart = Math.round((hasReferenceMovementFooter ? 920 : 830) * scaleY);
    const footerHeight = baseHeight - footerStart;
    const patternHeight = Math.round((hasReferenceMovementFooter ? 20 : 27) * scaleY);
    context.drawImage(image, 0, 0, image.naturalWidth, footerStart, 0, 0, baseWidth, footerStart);
    context.drawImage(
      image,
      0, footerStart, image.naturalWidth, patternHeight,
      0, footerStart, baseWidth, extraPixels,
    );
    context.drawImage(
      image,
      0, footerStart, image.naturalWidth, image.naturalHeight - footerStart,
      0, footerStart + extraPixels, baseWidth, footerHeight,
    );
  } else {
    context.drawImage(image, 0, 0, baseWidth, baseHeight);
  }
  const clearEmbeddedButton = (top) => clearReceiptText(
    context,
    referenceNequiSend ? 60 : 52,
    top,
    referenceNequiSend ? 392 : 408,
    referenceNequiSend ? 66 : 60,
    scaleX,
    scaleY,
    { targetThreshold: 245, sampleThreshold: 245, searchRadius: 58 },
  );
  if (!movementDetail && !brebReceipt) {
    clearEmbeddedButton(baseButtonTop);
    if (extraPixels > 0) clearEmbeddedButton(baseButtonTop + actualExtraLogical);
  }
  context.drawImage(qr, x, y, qrWidth, qrHeight);
  await restoreOutgoingQrMark(
    canvas,
    { ...movement, channel: "nequi" },
    referenceNequiSend
      ? { layout: "nequi-send-reference", reuseExistingNequiQr: bancolombiaAccount }
      : referenceMovement
        ? { layout: "nequi-movement-reference", reuseExistingNequiQr: bancolombiaAccount }
        : referenceBrebKeySend
          ? { layout: "breb-key-immediate-reference" }
          : referenceBrebMovement ? { layout: "breb-key-movement-reference" } : {},
  );
  if (!referenceNequiReceipt && !brebReceipt) drawSimulationQrCaption(context, scaleX, scaleY);
  if (bancolombiaAccount) {
    if (movementDetail) {
      // The source title is rose-colored on a flat white band. Pixel sampling
      // leaves antialiased remnants, so clear the whole text area directly.
      context.fillStyle = "#fff";
      context.fillRect(70 * scaleX, 108 * scaleY, 315 * scaleX, 54 * scaleY);
      receiptText(context, "Envío a Banco", 66, 149, 430, 19, scaleX, scaleY, "#bd737a");
    } else {
      context.fillStyle = "#fdfaff";
      context.fillRect(55 * scaleX, 0, 388 * scaleX, 53 * scaleY);
      context.fillStyle = "#fff";
      context.fillRect(36 * scaleX, 108 * scaleY, 360 * scaleX, 58 * scaleY);
      drawBancolombiaSuccessIndicator(context, scaleX, scaleY);
      context.fillStyle = "#200020";
      context.font = `500 ${18 * scaleX}px Manrope, sans-serif`;
      context.textAlign = "left";
      context.fillText("¡Pago exitoso!", 207 * scaleX, 150 * scaleY);
    }
  }

  const originalRows = [454, 520, 587, 653, 719, 785];
  if (conversation) {
    if (!referenceNequiReceipt) {
      originalRows.forEach((row) => {
        clearReceiptFieldText(context, 32, row - 17, 452, 24, scaleX, scaleY);
        clearReceiptFieldText(context, 32, row + 4, 452, 34, scaleX, scaleY);
      });
    }
    receiptText(context, "Para", 38, referenceNequiReceipt ? 509 : 454, 430, 16, scaleX, scaleY, "#4a4a4a");
    receiptText(context, values.name, 39, referenceNequiReceipt ? 540 : 483, 461, 18.5, scaleX, scaleY);
    const amountRow = drawReceiptConversation(
      context,
      conversation,
      38,
      referenceNequiReceipt ? 586 : 520,
      430,
      scaleX,
      scaleY,
    );
    const rows = bancolombiaAccount
      ? bancolombiaRows.slice(1).map(([label, field]) => [label, field])
      : brebReceipt ? brebRows : [
      ["¿Cuánto?", "amount"],
      ["Número Nequi", "phone"],
      ["Fecha", "date"],
      ["Referencia", "reference"],
      ["¿De dónde salió la plata?", "origin"],
    ];
    const rowGap = bancolombiaAccount ? 55 : 67;
    rows.forEach(([label, field], index) => {
      const row = amountRow + index * rowGap;
      receiptText(context, label, 38, row, 430, 16, scaleX, scaleY, "#4a4a4a");
      if (values[field]) receiptText(context, values[field], 39, row + 29, 461, 18.5, scaleX, scaleY);
    });
  } else if (referenceBrebKeySend || referenceBrebMovement) {
    const keyReceiptValues = [
      ["phone", 630],
      ["bank", 706],
      ["date", 782],
      ["amount", 858],
      ["reference", 934],
      ["sender", 1010],
      ["origin", 1086],
    ];
    if (values.name) receiptText(context, values.name, 39, 554, 461, 18.5, scaleX, scaleY);
    keyReceiptValues.forEach(([field, baseline]) => {
      if (values[field]) receiptText(context, values[field], 39, baseline, 461, 18.5, scaleX, scaleY);
    });
  } else if (brebReceipt) {
    originalRows.forEach((row) => {
      clearReceiptFieldText(context, 32, row - 17, 452, 24, scaleX, scaleY);
      clearReceiptFieldText(context, 32, row + 4, 452, 34, scaleX, scaleY);
    });
    receiptText(context, "Para", 38, 454, 430, 16, scaleX, scaleY, "#4a4a4a");
    receiptText(context, values.name, 39, 483, 461, 18.5, scaleX, scaleY);
    brebRows.forEach(([label, field], index) => {
      const row = 520 + index * 67;
      receiptText(context, label, 38, row, 430, 16, scaleX, scaleY, "#4a4a4a");
      if (values[field]) receiptText(context, values[field], 39, row + 29, 461, 18.5, scaleX, scaleY);
    });
  } else {
    const rows = bancolombiaAccount
      ? bancolombiaRows
      : referenceNequiReceipt
      ? [
        ["Para", "name", 509, 540],
        ["¿Cuánto?", "amount", 586, 610],
        ["Número Nequi", "phone", 655, 682],
        ["Fecha", "date", 729, 760],
        ["Referencia", "reference", 802, 828],
        ["¿De dónde salió la plata?", "origin", 879, 906],
      ]
      : [
        ["Para", "name", 454],
        ["¿Cuánto?", "amount", 520],
        ["Número Nequi", "phone", 587],
        ["Fecha", "date", 653],
        ["Referencia", "reference", 719],
        ["¿De dónde salió la plata?", "origin", 785],
      ];
    rows.forEach(([label, field, row, valueRow]) => {
      if (!referenceNequiReceipt) {
        clearReceiptFieldText(context, 32, row - 17, 452, 24, scaleX, scaleY);
        clearReceiptFieldText(context, 32, row + 4, 452, 34, scaleX, scaleY);
      }
      receiptText(context, label, 38, row, 430, 16, scaleX, scaleY, "#4a4a4a");
      if (values[field]) receiptText(context, values[field], 39, valueRow ?? row + 29, 461, 18.5, scaleX, scaleY);
    });
  }

  if (movementDetail) {
    setReceiptReadyButton(container, canvas, false, 857 + actualExtraLogical, targetHeight / scaleY);
    if (!referenceMovement && !referenceBrebMovement) drawReceiptIssueLink(context, scaleX, scaleY, issueBaseline);
  } else if (lineCount) {
    const logicalHeight = targetHeight / scaleY;
    setReceiptReadyButton(container, canvas, true, visibleLastValue + 100, logicalHeight, readyButtonOptions);
  } else if (referenceBrebKeySend) {
    const logicalHeight = targetHeight / scaleY;
    setReceiptReadyButton(container, canvas, true, baseButtonTop, logicalHeight, readyButtonOptions);
  } else if (brebReceipt) {
    const logicalHeight = targetHeight / scaleY;
    setReceiptReadyButton(container, canvas, true, visibleLastValue + 100, logicalHeight);
  } else {
    const logicalHeight = targetHeight / scaleY;
    setReceiptReadyButton(container, canvas, true, baseButtonTop + actualExtraLogical, logicalHeight, readyButtonOptions);
  }

  if (!referenceNequiReceipt && !referenceBrebKeySend && !referenceBrebMovement) clearReceiptDemoFooter(context, scaleX, scaleY, actualExtraLogical);
  const counterpart = movement.recipientName || movement.counterpart || "";
  canvas.setAttribute("aria-label", `${bancolombiaAccount ? "Envío simulado a Bancolombia" : "Envío realizado"}. Comprobante de prueba, sin valor financiero. ${counterpart}. ${conversation ? `Conversación: ${conversation}. ` : ""}${formatCop(movement.amountCents)}. Referencia ${movement.reference || movement.id}.`);
}

async function restoreOutgoingQrMark(canvas, movement, options = {}) {
  if (movement.kind === "incoming") return;
  const context = canvas.getContext("2d");
  if (!context) return;
  const isReferenceNequiSend = options.layout === "nequi-send-reference";
  const isReferenceMovement = options.layout === "nequi-movement-reference";
  const isReferenceKeyReceipt = options.layout === "breb-key-immediate-reference";
  const isReferenceBrebMovement = options.layout === "breb-key-movement-reference";
  const isReferenceNequiReceipt = isReferenceNequiSend || isReferenceMovement;
  const usesReferenceQrMark = isReferenceNequiReceipt || isReferenceKeyReceipt || isReferenceBrebMovement;
  const channel = movement.channel === "bank"
    ? "bank"
    : movement.channel === "key" || movement.channel === "qr"
      ? "qr"
      : "nequi";
  if (options.reuseExistingNequiQr && isReferenceNequiReceipt) {
    await drawExistingNequiReceiptQr(context, canvas);
    return;
  }
  await drawSimulationQrContent(context, canvas, channel, options.layout);
  const logo = new Image();
  logo.src = receiptTemplateUrl("nequi-n-mark.svg");
  await logo.decode();

  // Retain the same mint frame and N mark over the QR that identifies this as
  // a Nequi-Usa simulation when scanned.
  const center = isReferenceKeyReceipt || isReferenceBrebMovement
    ? [263.5, 317.5]
    : isReferenceNequiReceipt
    ? [263, 307]
    : channel === "bank"
      ? [262, 282]
      : channel === "qr"
        ? [259.5, 237.5]
        : [263, 280];
  const scaleX = canvas.width / 512;
  const scaleY = Number(canvas.dataset?.receiptBaseScaleY) || canvas.height / 1024;
  const x = center[0] * scaleX;
  const y = center[1] * scaleY;

  context.save();
  context.beginPath();
  context.arc(x, y, (usesReferenceQrMark ? 23 : 10) * scaleX, 0, Math.PI * 2);
  context.fillStyle = "#fff";
  context.fill();
  const markWidth = (usesReferenceQrMark ? 32 : 14) * scaleX;
  const markHeight = usesReferenceQrMark
    ? 32 * scaleY * (26.55 / 32.56)
    : markWidth * (26.55 / 32.56);
  context.drawImage(
    logo,
    x - markWidth / 2,
    y - markHeight / 2,
    markWidth,
    markHeight,
  );
  context.restore();
}

let latestQrScan = null;
let lastCameraFallbackScanAt = 0;

function normalizeEncodedQrValue(value, maxLength = 120) {
  const text = String(value || "").trim().slice(0, maxLength);
  return !text || /^(?:0+|n\/a|na|none|null|undefined)$/i.test(text) ? "" : text;
}

function parseNequiQrFacts(payload) {
  const raw = String(payload || "").trim();
  if (!raw || raw.length > 4096) return { name: "", phone: "", isNequi: false };

  const parseTlvFields = (source) => {
    const bytes = new TextEncoder().encode(String(source || ""));
    const decoder = new TextDecoder("utf-8", { fatal: false });
    const fields = new Map();
    let cursor = 0;
    while (cursor + 4 <= bytes.length) {
      const tag = decoder.decode(bytes.slice(cursor, cursor + 2));
      const lengthText = decoder.decode(bytes.slice(cursor + 2, cursor + 4));
      if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lengthText)) break;
      const end = cursor + 4 + Number(lengthText);
      if (end > bytes.length) break;
      fields.set(tag, decoder.decode(bytes.slice(cursor + 4, end)).trim());
      cursor = end;
    }
    return fields;
  };
  if (raw.startsWith("000201")) {
    const fields = parseTlvFields(raw);
    const additionalData = parseTlvFields(fields.get("62"));
    const providerFields = [...fields.entries()]
      .filter(([tag]) => (Number(tag) >= 26 && Number(tag) <= 51) || tag === "62" || tag === "64" || tag === "92")
      .map(([, value]) => value)
      .join(" ");
    return {
      name: normalizeEncodedQrValue(fields.get("59")),
      phone: normalizeQrRecipientPhone(additionalData.get("02")),
      isNequi: /co\.com\.nequi|p2p\.nequi/i.test(`${providerFields} ${raw}`),
    };
  }

  if (/^[{[]/.test(raw)) {
    try {
      const root = JSON.parse(raw);
      let name = "";
      let phone = "";
      let isNequi = false;
      const visit = (value, depth = 0) => {
        if (!value || typeof value !== "object" || depth > 4) return;
        for (const [key, item] of Object.entries(value).slice(0, 50)) {
          const normalizedKey = key.toLocaleLowerCase("es-CO").replace(/[^a-z]/g, "");
           if (!name && ["merchantname", "recipientname", "name", "nombre", "payee"].includes(normalizedKey)) {
             if (typeof item === "string") name = normalizeEncodedQrValue(item);
          }
          if (!phone && ["phone", "recipientphone", "mobile", "mobilephone", "msisdn", "cel", "celular", "telefono"].includes(normalizedKey)) {
            phone = normalizeQrRecipientPhone(item);
          }
          if (/nequi/i.test(`${key}:${typeof item === "string" ? item : ""}`)) isNequi = true;
          if (item && typeof item === "object") visit(item, depth + 1);
        }
      };
      visit(root);
      return { name, phone, isNequi };
    } catch {
      return { name: "", phone: "", isNequi: false };
    }
  }

  if (/^(?:https?|nequi|breb):/i.test(raw)) {
    try {
      const url = new URL(raw);
      let name = "";
      let phone = "";
      for (const [key, value] of url.searchParams) {
        if (!name && /^(?:pn|name|merchantname|recipient|recipientname|nombre)$/i.test(key)) {
          name = normalizeEncodedQrValue(value);
        }
        if (!phone && /^(?:phone|recipientphone|mobile|msisdn|cel|celular|telefono)$/i.test(key)) {
          phone = normalizeQrRecipientPhone(value);
        }
      }
      return { name, phone, isNequi: /nequi/i.test(`${url.protocol} ${url.host} ${url.pathname} ${raw}`) };
    } catch {
      return { name: "", phone: "", isNequi: false };
    }
  }
  return { name: "", phone: "", isNequi: false };
}

function normalizeQrRecipientPhone(value) {
  let phone = String(value || "").replace(/\D/g, "");
  if (phone.startsWith("0057") && phone.length === 14) phone = phone.slice(4);
  else if (phone.startsWith("57") && phone.length === 12) phone = phone.slice(2);
  return /^3\d{9}$/.test(phone) ? phone : "";
}

function parseTransferQrFacts(payload) {
  const raw = String(payload || "").trim();
  const empty = {
    kind: "unknown", bank: "", network: "", name: "", phone: "",
    key: "", accountNumber: "", accountType: "", qrId: "", isNequi: false,
  };
  if (!raw || raw.length > 4096) return empty;
  const bankNameFromCode = (value) => {
    const code = normalizeEncodedQrValue(value, 60).toUpperCase();
    if (code === "007") return "Bancolombia";
    return "";
  };

  const nequiFacts = parseNequiQrFacts(raw);
  if (nequiFacts.isNequi) {
    return {
      ...empty,
      kind: "nequi",
      bank: "Nequi",
      network: "nequi",
      name: nequiFacts.name,
      phone: nequiFacts.phone,
      isNequi: true,
    };
  }

  if (/^[{[]/.test(raw)) {
    try {
      const root = JSON.parse(raw);
      const findJsonValue = (aliases) => {
        const wanted = new Set(aliases.map((key) => key.toLocaleLowerCase("es-CO").replace(/[^a-z]/g, "")));
        let found = "";
        const visit = (value, depth = 0) => {
          if (!value || typeof value !== "object" || depth > 5 || found) return;
          for (const [key, item] of Object.entries(value).slice(0, 80)) {
            const normalizedKey = key.toLocaleLowerCase("es-CO").replace(/[^a-z]/g, "");
            if (wanted.has(normalizedKey) && (typeof item === "string" || typeof item === "number")) {
              found = normalizeEncodedQrValue(item, 120);
              if (found) return;
            }
            if (item && typeof item === "object") visit(item, depth + 1);
            if (found) return;
          }
        };
        visit(root);
        return found;
      };
      const bankId = findJsonValue(["bankIdQR", "bankId", "bankCode", "institutionCode"]);
      const encodedBank = findJsonValue(["bankNameQR", "bankName", "bank", "financialInstitution", "institutionName", "nombreBanco"]);
      const bank = bankNameFromCode(encodedBank || bankId) || normalizeEncodedQrValue(encodedBank, 60);
      const name = findJsonValue(["creatorNameQR", "merchantName", "recipientName", "name", "nombre", "payee", "beneficiary"]);
      const qrId = findJsonValue(["idQR", "qrId", "qr_id", "paymentId", "paymentReference"]);
      const phone = normalizeQrRecipientPhone(findJsonValue(["phone", "recipientPhone", "mobile", "mobilePhone", "msisdn", "cel", "celular", "telefono"]));
      const key = findJsonValue(["recipientKeyQR", "recipientKey", "key", "llave", "brebKey", "alias"]);
      const accountNumber = findJsonValue(["accountNumberQR", "accountNumber", "recipientAccountNumber", "numeroCuenta", "cuenta"]);
      const accountType = findJsonValue(["accountTypeQR", "accountType", "tipoCuenta"]);
      const declaredNetwork = findJsonValue(["qrNetwork", "network", "networkName", "rail", "scheme", "qrType"]);
      const isBreb = /^bre-?b$/i.test(declaredNetwork) || /CO\.COM\.RBM\./i.test(raw);
      const isNequiNetwork = /nequi/i.test(declaredNetwork) || /co\.com\.nequi|p2p\.nequi/i.test(raw);
      if (isNequiNetwork && (name || phone)) {
        return { ...empty, kind: "nequi", bank: "Nequi", network: "nequi", name, phone, isNequi: true };
      }
      const network = isBreb ? "breb" : /bancolombia/i.test(bank) ? "bancolombia" : "";
      if (network === "breb" && (key || accountNumber || qrId || phone)) {
        return {
          ...empty,
          kind: "breb",
          bank,
          network,
          name,
          key,
          phone,
          accountNumber,
          accountType,
          qrId,
        };
      }
      if (bank && (qrId || accountNumber || phone || key)) {
        return {
          ...empty,
          kind: "bank-qr",
          bank,
          network,
          name,
          phone,
          key,
          accountNumber,
          accountType,
          qrId,
        };
      }
    } catch {
      return empty;
    }
  }

  if (/^(?:https?|nequi|breb):/i.test(raw)) {
    try {
      const url = new URL(raw);
      const params = new Map([...url.searchParams].map(([key, value]) => [
        key.toLocaleLowerCase("es-CO").replace(/[^a-z]/g, ""),
        normalizeEncodedQrValue(value, 120),
      ]));
      const readParam = (aliases) => aliases.map((key) =>
        params.get(key.toLocaleLowerCase("es-CO").replace(/[^a-z]/g, "")),
      ).find(Boolean) || "";
      const name = readParam(["pn", "name", "merchantName", "recipient", "recipientName", "nombre", "payee"]);
      const phone = normalizeQrRecipientPhone(readParam(["phone", "recipientPhone", "mobile", "msisdn", "cel", "celular", "telefono"]));
      const key = readParam(["key", "recipientKey", "llave", "brebKey", "alias"]);
      const accountNumber = readParam(["accountNumber", "account", "cuenta", "numeroCuenta"]);
      const accountType = readParam(["accountType", "tipoCuenta"]);
      const qrId = readParam(["idQR", "qrId", "paymentId", "reference"]);
      const encodedBank = readParam(["bank", "bankName", "bankNameQR", "institution"]);
      const bank = bankNameFromCode(encodedBank) || normalizeEncodedQrValue(encodedBank, 60);
      const descriptor = `${url.protocol} ${url.host} ${url.pathname} ${raw}`;
      const isBreb = /bre-?b|co\.com\.rbm/i.test(descriptor);
      const isNequi = /nequi/i.test(descriptor);
      if (isNequi && (name || phone)) {
        return { ...empty, kind: "nequi", bank: "Nequi", network: "nequi", name, phone, isNequi: true };
      }
      if (isBreb && (key || accountNumber || qrId || phone)) {
        return { ...empty, kind: "breb", bank, network: "breb", name, phone, key, accountNumber, accountType, qrId };
      }
      if ((bank || /bancolombia/i.test(descriptor)) && (key || accountNumber || qrId || phone)) {
        const bankName = bank || "Bancolombia";
        return { ...empty, kind: "bank-qr", bank: bankName, network: /bancolombia/i.test(bankName) ? "bancolombia" : "", name, phone, key, accountNumber, accountType, qrId };
      }
    } catch {
      return empty;
    }
  }

  const readNestedTlvValue = (marker, fieldTag) => {
    const markerIndex = raw.toLowerCase().indexOf(marker.toLowerCase());
    if (markerIndex < 0) return "";
    const bytes = new TextEncoder().encode(raw.slice(markerIndex + marker.length));
    const decoder = new TextDecoder("utf-8", { fatal: false });
    const fields = new Map();
    let cursor = 0;
    while (cursor + 4 <= bytes.length) {
      const tag = decoder.decode(bytes.slice(cursor, cursor + 2));
      const lengthText = decoder.decode(bytes.slice(cursor + 2, cursor + 4));
      if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lengthText)) break;
      const end = cursor + 4 + Number(lengthText);
      if (end > bytes.length) break;
      fields.set(tag, decoder.decode(bytes.slice(cursor + 4, end)).trim());
      cursor = end;
    }
    return fields.get(fieldTag) || "";
  };
  const parseTlvFields = (source) => {
    const bytes = new TextEncoder().encode(String(source || ""));
    const decoder = new TextDecoder("utf-8", { fatal: false });
    const fields = new Map();
    let cursor = 0;
    while (cursor + 4 <= bytes.length) {
      const tag = decoder.decode(bytes.slice(cursor, cursor + 2));
      const lengthText = decoder.decode(bytes.slice(cursor + 2, cursor + 4));
      if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lengthText)) break;
      const end = cursor + 4 + Number(lengthText);
      if (end > bytes.length) break;
      fields.set(tag, decoder.decode(bytes.slice(cursor + 4, end)));
      cursor = end;
    }
    return fields;
  };
  const readTlvTagAnywhere = (fieldTag) => {
    const bytes = new TextEncoder().encode(raw);
    const decoder = new TextDecoder("utf-8", { fatal: false });
    for (let cursor = 0; cursor + 4 <= bytes.length; cursor += 1) {
      if (decoder.decode(bytes.slice(cursor, cursor + 2)) !== fieldTag) continue;
      const lengthText = decoder.decode(bytes.slice(cursor + 2, cursor + 4));
      if (!/^\d{2}$/.test(lengthText)) continue;
      const end = cursor + 4 + Number(lengthText);
      if (end > bytes.length) continue;
      const value = decoder.decode(bytes.slice(cursor + 4, end)).trim();
      if (value && /^[\p{L}\p{N}\s.,'&()/-]+$/u.test(value)) return value.slice(0, 120);
    }
    return "";
  };

  if (/CO\.COM\.RBM\.(?:LLA|CU|RED|CANAL)/i.test(raw)) {
    const rootFields = parseTlvFields(raw);
    const readRbmField = (marker, fieldTag) => {
      for (const templateValue of rootFields.values()) {
        const templateFields = parseTlvFields(templateValue);
        if ([...templateFields.values()].some((value) => value.toUpperCase() === marker)) {
          const value = templateFields.get(fieldTag);
          if (value) return value;
        }
      }
      return readNestedTlvValue(marker, fieldTag);
    };
  const keyFieldTag = ["04", "05", "02", "01"].find((tag) =>
      normalizeEncodedQrValue(readRbmField("CO.COM.RBM.LLA", tag), 80),
    ) || "";
    const key = normalizeEncodedQrValue(keyFieldTag ? readRbmField("CO.COM.RBM.LLA", keyFieldTag) : "", 80);
    const accountNumber = normalizeEncodedQrValue(readRbmField("CO.COM.RBM.CU", "01"), 40);
    const accountTypeCode = parseTlvFields(rootFields.get("62") || "").get("09") || "";
    const accountTypeText = String(accountTypeCode).trim().toUpperCase();
    const accountType = ["A", "AHORROS"].includes(accountTypeText)
      ? "Ahorros"
      : ["C", "CORRIENTE"].includes(accountTypeText) ? "Corriente" : "";
  const brebProviderText = [...rootFields.entries()]
    .filter(([tag]) => Number(tag) >= 26 && Number(tag) <= 51)
    .map(([, value]) => value)
    .join(" ");
    const brebBankPatterns = [
      ["Bancolombia", /\bbancolombia\b/i],
      ["Daviplata", /\bdaviplata\b/i],
      ["Davivienda", /\bdavivienda\b/i],
      ["Nequi", /\bnequi\b/i],
      ["Bold", /\bbold\b/i],
      ["Movii", /\bmovii\b/i],
      ["NU", /\b(?:nu|nubank)\b/i],
      ["BBVA", /\bbbva\b/i],
      ["Banco de Bogotá", /\bbanco\s+de\s+bogot[aá]\b/i],
      ["Banco de Occidente", /\bbanco\s+de\s+occidente\b/i],
      ["Banco Caja Social", /\bbanco\s+caja\s+social\b/i],
      ["Banco Agrario", /\bbanco\s+agrario\b/i],
      ["Banco Popular", /\bbanco\s+popular\b/i],
      ["Banco AV Villas", /\bbanco\s+av\s+villas\b/i],
      ["Itaú", /\bita[uú]\b/i],
      ["Scotiabank Colpatria", /\bscotiabank(?:\s+colpatria)?\b/i],
      ["RappiPay", /\brappipay\b/i],
    ];
  const hasRbmProfile = (marker) => [...rootFields.values()].some((templateValue) =>
    parseTlvFields(templateValue).get("00")?.toUpperCase() === marker,
  );
  const hasBrebKeyProfile = hasRbmProfile("CO.COM.RBM.LLA");
  const hasRedebanProfile = hasRbmProfile("CO.COM.RBM.RED");
  const brebBank = brebBankPatterns.find(([, pattern]) => pattern.test(brebProviderText))?.[0] || "";
    const name = normalizeEncodedQrValue(rootFields.get("59")) ||
      parseNequiQrFacts(raw).name || normalizeEncodedQrValue(readTlvTagAnywhere("59"));
  if (key || accountNumber) {
    const isBrebQr = hasBrebKeyProfile;
      return {
        ...empty,
      kind: isBrebQr ? "breb" : "bank-qr",
        bank: brebBank,
      network: isBrebQr ? "breb" : hasRedebanProfile ? "redeban" : "",
        name,
        key,
        accountNumber,
        accountType,
      };
    }
  }

  if (/^000201/.test(raw)) {
    const fields = parseTlvFields(raw);
    const merchantAccountEntries = [...fields.entries()]
      .filter(([tag]) => Number(tag) >= 26 && Number(tag) <= 51)
      .map(([, value]) => value);
    const providerText = merchantAccountEntries.join(" ");
    const bank = /bancolombia/i.test(providerText) ? "Bancolombia" : "";
    const additionalData = parseTlvFields(fields.get("62") || "");
    const name = normalizeEncodedQrValue(fields.get("59"));
    const phone = normalizeQrRecipientPhone(additionalData.get("02") || "");
    const accountTypeValue = additionalData.get("09") || "";
    const accountType = /^(?:A|AHORROS)$/i.test(accountTypeValue)
      ? "Ahorros"
      : /^(?:C|CORRIENTE)$/i.test(accountTypeValue) ? "Corriente" : "";
    const qrId = normalizeEncodedQrValue(additionalData.get("05") || "", 80);
    if (bank && (phone || qrId)) {
      return { ...empty, kind: "bank-qr", bank, network: "bancolombia", name, phone, accountType, qrId };
    }
  }
  return empty;
}

function getScannedQrTransferFlow(facts) {
  if (facts?.kind === "nequi" && (facts.name || facts.phone)) return "nequi";
  if (facts?.kind === "breb" && (facts.key || facts.accountNumber || facts.phone || facts.qrId)) return "breb";
  if (
    facts?.kind === "bank-qr" &&
    (facts.bank || facts.network === "redeban") &&
    (facts.key || facts.accountNumber || facts.qrId || facts.phone)
  ) return "bank";
  return "";
}

function showRecognizedQrName(scan) {
  return scan?.payload ? parseTransferQrFacts(scan.payload) : null;
}

let liveCameraQrDetectorPromise = null;
let liveCameraQrScanBusy = false;
let lastLiveCameraQrPayload = "";
let lastLiveWasmQrScanAt = 0;
let lastAutoOpenedScannedQrPayload = "";
let qrTransferOpened = false;

async function getLiveCameraQrDetector() {
  if (!("BarcodeDetector" in window)) return null;
  if (!liveCameraQrDetectorPromise) {
    liveCameraQrDetectorPromise = (async () => {
      const formats = await window.BarcodeDetector.getSupportedFormats();
      return formats.includes("qr_code")
        ? new window.BarcodeDetector({ formats: ["qr_code"] })
        : null;
    })().catch(() => null);
  }
  return liveCameraQrDetectorPromise;
}

let wasmQrReaderPromise = null;

async function getWasmQrReader() {
  if (window.ZXingWASM?.readBarcodes) return window.ZXingWASM;
  if (!wasmQrReaderPromise) {
    wasmQrReaderPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/assets/qr-wasm-reader.js?v=qr-wasm-1";
      script.async = true;
      script.onload = () => {
        const reader = window.ZXingWASM;
        if (!reader?.readBarcodes) {
          reject(new Error("No se pudo iniciar el lector QR local."));
          return;
        }
        reader.setZXingModuleOverrides?.({
          locateFile: (filename) => filename.endsWith(".wasm")
            ? new URL("/assets/zxing_reader.wasm", window.location.href).href
            : filename,
        });
        resolve(reader);
      };
      script.onerror = () => reject(new Error("No se pudo cargar el lector QR local."));
      document.head.append(script);
    }).catch((error) => {
      wasmQrReaderPromise = null;
      throw error;
    });
  }
  return wasmQrReaderPromise;
}

async function decodeQrWithWasm(file) {
  const reader = await getWasmQrReader();
  const results = await reader.readBarcodes(file, {
    formats: ["QRCode"],
    tryHarder: true,
    maxNumberOfSymbols: 1,
  });
  return results.find((item) => typeof item.text === "string" && item.text.trim())?.text?.trim() || "";
}

async function decodeQrFromImageFile(file) {
  const readNativePayload = (results) =>
    results.find((item) => typeof item.rawValue === "string" && item.rawValue.trim())?.rawValue?.trim() || "";
  try {
    const detector = await getLiveCameraQrDetector();
    if (!detector || typeof createImageBitmap !== "function") {
      throw new Error("El lector QR nativo no está disponible.");
    }
    const bitmap = await createImageBitmap(file);
    try {
      const directPayload = readNativePayload(await detector.detect(bitmap).catch(() => []));
      if (directPayload) return directPayload;

      const scale = Math.min(2, 2048 / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (context) {
        context.imageSmoothingEnabled = false;
        context.filter = "grayscale(1) contrast(1.35) brightness(1.04)";
        context.drawImage(bitmap, 0, 0, width, height);
        const baseline = context.getImageData(0, 0, width, height);
        let payload = readNativePayload(await detector.detect(canvas).catch(() => []));
        if (payload) return payload;

        for (const threshold of [96, 128, 160, 192, 224]) {
          const processed = context.createImageData(width, height);
          for (let index = 0; index < baseline.data.length; index += 4) {
            const gray = baseline.data[index] * 0.299 +
              baseline.data[index + 1] * 0.587 +
              baseline.data[index + 2] * 0.114;
            const value = gray >= threshold ? 255 : 0;
            processed.data[index] = value;
            processed.data[index + 1] = value;
            processed.data[index + 2] = value;
            processed.data[index + 3] = 255;
          }
          context.putImageData(processed, 0, 0);
          payload = readNativePayload(await detector.detect(canvas).catch(() => []));
          if (payload) return payload;
        }
      }
    } finally {
      bitmap.close?.();
    }
  } catch {
    // If the browser decoder is unavailable or fails, use the local ZXing-WASM reader.
  }

  const payload = await decodeQrWithWasm(file);
  if (!payload) throw new Error("No se pudo leer el código QR de la imagen.");
  return payload;
}

if (typeof window !== "undefined") window.__nequiDecodeQrImage = decodeQrFromImageFile;

async function scanLiveCameraQrFrame() {
  if (window.location.pathname.replace(/\/+$/, "") !== "/escanear") {
    qrTransferOpened = false;
    lastLiveCameraQrPayload = "";
    lastLiveWasmQrScanAt = 0;
    return;
  }
  if (qrTransferOpened || document.visibilityState === "hidden" || liveCameraQrScanBusy) return;
  const deliver = window.__nequiQrDeliver;
  const video = [...document.querySelectorAll("video")].find((element) =>
    element.srcObject && element.readyState >= 2 && element.videoWidth > 0 && element.videoHeight > 0,
  );
  if (!deliver || !video) return;

  liveCameraQrScanBusy = true;
  try {
    const detector = await getLiveCameraQrDetector();
    if (!detector) {
      if (Date.now() - lastCameraFallbackScanAt < 850) return;
      lastCameraFallbackScanAt = Date.now();
      const canvas = document.createElement("canvas");
      const width = Math.min(1600, video.videoWidth);
      const scale = width / video.videoWidth;
      canvas.width = width;
      canvas.height = Math.round(video.videoHeight * scale);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      context.imageSmoothingEnabled = false;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) return;
      let payload = await decodeQrFromImageFile(blob).catch(() => "");
      if (!payload) {
        const cropWidth = Math.floor(video.videoWidth * 0.82);
        const cropHeight = Math.floor(video.videoHeight * 0.74);
        const cropX = Math.floor((video.videoWidth - cropWidth) / 2);
        const cropY = Math.floor((video.videoHeight - cropHeight) / 2);
        const enhancedCanvas = document.createElement("canvas");
        const scale = Math.min(2, 2048 / cropWidth, 2048 / cropHeight);
        enhancedCanvas.width = Math.floor(cropWidth * scale);
        enhancedCanvas.height = Math.floor(cropHeight * scale);
        const enhancedContext = enhancedCanvas.getContext("2d", { willReadFrequently: true });
        if (enhancedContext) {
          enhancedContext.imageSmoothingEnabled = false;
          enhancedContext.filter = "grayscale(1) contrast(1.4) brightness(1.08)";
          enhancedContext.drawImage(
            video,
            cropX,
            cropY,
            cropWidth,
            cropHeight,
            0,
            0,
            enhancedCanvas.width,
            enhancedCanvas.height,
          );
          const enhancedBlob = await new Promise((resolve) => enhancedCanvas.toBlob(resolve, "image/png"));
          if (enhancedBlob) payload = await decodeQrFromImageFile(enhancedBlob).catch(() => "");
        }
      }
      if (payload && payload !== lastLiveCameraQrPayload) {
        lastLiveCameraQrPayload = payload;
        deliver(payload);
      }
      return;
    }
    let detections = await detector.detect(video).catch(() => []);
    let payload = detections.find((item) => typeof item.rawValue === "string" && item.rawValue.trim())?.rawValue?.trim() || "";
    let wasmFrameCanvas = null;
    if (!payload) {
      const cropWidth = Math.floor(video.videoWidth * 0.82);
      const cropHeight = Math.floor(video.videoHeight * 0.74);
      const cropX = Math.floor((video.videoWidth - cropWidth) / 2);
      const cropY = Math.floor((video.videoHeight - cropHeight) / 2);
      const canvas = document.createElement("canvas");
      wasmFrameCanvas = canvas;
      canvas.width = cropWidth * 2;
      canvas.height = cropHeight * 2;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (context) {
        context.imageSmoothingEnabled = false;
        context.filter = "grayscale(1) contrast(1.4) brightness(1.08)";
        context.drawImage(video, cropX, cropY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
        detections = await detector.detect(canvas).catch(() => []);
        payload = detections.find((item) => typeof item.rawValue === "string" && item.rawValue.trim())?.rawValue?.trim() || "";
      } else {
        wasmFrameCanvas = null;
      }
    }
    if (!payload && Date.now() - lastLiveWasmQrScanAt >= 850) {
      lastLiveWasmQrScanAt = Date.now();
      if (!wasmFrameCanvas) {
        const width = Math.min(1600, video.videoWidth);
        const scale = width / video.videoWidth;
        wasmFrameCanvas = document.createElement("canvas");
        wasmFrameCanvas.width = width;
        wasmFrameCanvas.height = Math.round(video.videoHeight * scale);
        const context = wasmFrameCanvas.getContext("2d", { willReadFrequently: true });
        if (context) {
          context.imageSmoothingEnabled = false;
          context.filter = "grayscale(1) contrast(1.25) brightness(1.04)";
          context.drawImage(video, 0, 0, wasmFrameCanvas.width, wasmFrameCanvas.height);
        } else {
          wasmFrameCanvas = null;
        }
      }
      if (wasmFrameCanvas) {
        const blob = await new Promise((resolve) => wasmFrameCanvas.toBlob(resolve, "image/png"));
        if (blob) payload = await decodeQrWithWasm(blob).catch(() => "");
      }
    }
    if (!payload || payload === lastLiveCameraQrPayload) return;
    lastLiveCameraQrPayload = payload;
    deliver(payload);
  } catch {
    // The original ZXing camera reader remains active if the native detector is unavailable.
  } finally {
    liveCameraQrScanBusy = false;
  }
}

async function openQrNequiTransfer(name, phone = "") {
  const recipientName = String(name || "").trim().slice(0, 80);
  const recipientPhone = normalizeQrRecipientPhone(phone);
  if (!recipientName && !recipientPhone) return;
  try {
    await getFreshData();
    channel = "nequi";
    selectedContact = {
      id: `qr-name-${Date.now()}`,
      name: recipientName,
      displayName: recipientName,
      phone: /^3\d{9}$/.test(recipientPhone) ? recipientPhone : "",
      type: "nequi",
      qrRecipient: true,
    };
    transferDraft = null;
    renderForm(selectedContact);
    document.querySelector("#ns-amount")?.focus({ preventScroll: true });
  } catch (error) {
    window.alert(error.message || "No se pudo abrir el envío Nequi.");
  }
}

async function openQrBancolombiaTransfer(facts = {}) {
  const recipientName = String(facts.name || "").trim().slice(0, 120);
  const recipientKey = String(facts.key || "").trim().slice(0, 80);
  const accountNumber = String(facts.accountNumber || "").trim().slice(0, 40);
  const qrId = String(facts.qrId || "").trim().slice(0, 80);
  const recipientPhone = normalizeQrRecipientPhone(facts.phone);
  const qrNetwork = facts.network === "breb" || facts.network === "bancolombia" ? facts.network : "";
  const accountTypeText = String(facts.accountType || "").trim().toLowerCase();
  const accountType = /^(?:checking|corriente|c)$/.test(accountTypeText)
    ? "checking"
    : /^(?:savings|ahorros|a)$/.test(accountTypeText) ? "savings" : "";
  if (!(recipientKey || accountNumber || qrId || recipientPhone)) return;
  const isBreb = qrNetwork === "breb";
  try {
    await getFreshData();
    channel = isBreb ? "qr" : /bancolombia/i.test(String(facts.bank || "")) ? "bancolombia" : "bank";
    selectedContact = {
      id: `qr-recipient-${Date.now()}`,
      name: recipientName,
      displayName: recipientName,
      phone: recipientPhone,
      type: isBreb && recipientKey ? "key" : "bank",
      bank: normalizeEncodedQrValue(facts.bank, 60),
      key: recipientKey,
      accountNumber,
      accountType,
      qrId,
      qrNetwork: qrNetwork || (/bancolombia/i.test(String(facts.bank || "")) ? "bancolombia" : ""),
      qrTypeLabel: facts.network === "redeban" ? "Redeban" : "",
      qrBreb: isBreb,
      qrBankRecipient: true,
    };
    transferDraft = null;
    renderForm(selectedContact);
    document.querySelector("#ns-amount")?.focus({ preventScroll: true });
    return true;
  } catch (error) {
    window.alert(error.message || "No se pudo abrir el envío Bancolombia.");
    return false;
  }
}

async function openResolvedBrebQrPayment(facts = {}) {
  const key = String(facts.key || "").normalize("NFC").trim().slice(0, 80);
  const accountNumber = String(facts.accountNumber || "").trim().slice(0, 40);
  if (!key && !accountNumber) return false;
  const name = String(facts.name || facts.displayName || "").trim().slice(0, 120);
  const bank = String(facts.bank || "").trim().slice(0, 80);
  return openQrBancolombiaTransfer({
    ...facts,
    key,
    accountNumber,
    name,
    displayName: name,
    bank,
    network: "breb",
  });
}

async function openQrManualTransfer(facts = {}, network = "") {
  const recipientName = String(facts.name || "").trim().slice(0, 120);
  const recipientKey = String(facts.key || facts.accountNumber || facts.phone || "").trim().slice(0, 80);
  const isNequi = network === "nequi" || facts.kind === "nequi";
  const qrNetwork = network === "breb" || facts.network === "breb" || facts.kind === "breb" ? "breb" : "";
  const isBreb = qrNetwork === "breb";
  try {
    await getFreshData();
    channel = isNequi ? "nequi" : isBreb ? "key" : "other";
    selectedContact = {
      id: `qr-manual-${Date.now()}`,
      name: recipientName,
      displayName: recipientName,
      phone: isBreb ? "" : normalizeQrRecipientPhone(facts.phone),
      type: isNequi ? "nequi" : isBreb ? "key" : "bank",
      key: isBreb ? recipientKey : "",
      accountNumber: isNequi ? "" : isBreb ? String(facts.accountNumber || "").trim() : String(facts.accountNumber || facts.key || "").trim(),
      bank: String(facts.bank || "").trim().slice(0, 60),
      accountType: facts.accountType || "",
      qrNetwork,
      qrManual: true,
    };
    transferDraft = null;
    renderForm(selectedContact);
    document.querySelector(recipientName ? (recipientKey ? "#ns-amount" : "#ns-recipient") : "#ns-qr-name")?.focus({ preventScroll: true });
  } catch (error) {
    window.alert(error.message || "No se pudo abrir el envío desde el QR.");
  }
}

async function syncMovementReceipt() {
  const match = window.location.pathname.match(/^\/movimientos\/([^/]+)\/?$/);
  if (!match) return;
  const container = document.querySelector('[data-testid="comprobante-original"]');
  if (!container) return;
  const movementId = decodeURIComponent(match[1]);
  const canvas = container?.querySelector("canvas");
  if (!canvas) return;
  if (canvas.classList.contains("opacity-0")) {
    restyledMovementIds.delete(canvas);
    return;
  }
  const routeQuery = new URLSearchParams(window.location.search);
  const immediateSendReceipt = routeQuery.get("receipt") === "send";
  if (restyledMovementIds.get(canvas) === movementId || pendingMovementReceipts.has(movementId)) return;
  const originalVisibility = canvas.style.visibility;
  const hideStaleReceipt = true;
  if (hideStaleReceipt) canvas.style.visibility = "hidden";
  pendingMovementReceipts.add(movementId);
  try {
    const movement = await request(`/movements/${encodeURIComponent(movementId)}`);
    if (window.location.pathname.includes(encodeURIComponent(movementId)) && canvas.isConnected) {
      if (movement.kind === "incoming") {
        await repaintMovementReceipt(container, canvas, movement);
      } else if (movement.channel === "key" || (movement.channel === "qr" && movement.qrNetwork === "breb")) {
        await repaintImmediateNequiReceipt(container, canvas, movement, {
          movementDetail: !immediateSendReceipt,
          brebReceipt: true,
        });
      } else if (movement.channel === "bank" && /bancolombia/i.test(String(movement.bank || ""))) {
        await repaintBancolombiaReceipt(container, canvas, movement, !immediateSendReceipt);
      } else if (!immediateSendReceipt) {
        await repaintMovementReceipt(container, canvas, movement);
      } else if (movement.channel === "nequi") {
        await repaintImmediateNequiReceipt(container, canvas, movement);
      } else {
        // Keep the original outgoing QR receipt only for the immediate send
        // confirmation; opening the movement later uses the movement template.
        await restoreOutgoingQrMark(canvas, movement);
      }
      restyledMovementIds.set(canvas, movementId);
      movementReceiptRetryCounts.delete(movementId);
    }
  } catch {
    const retries = (movementReceiptRetryCounts.get(movementId) || 0) + 1;
    movementReceiptRetryCounts.set(movementId, retries);
    if (retries <= 4) {
      window.setTimeout(() => {
        if (window.location.pathname.includes(encodeURIComponent(movementId))) {
          void syncMovementReceipt();
        }
      }, retries * 500);
    } else {
      console.warn("No se pudo aplicar la plantilla del comprobante de movimiento.");
    }
  } finally {
    if (hideStaleReceipt) canvas.style.visibility = originalVisibility;
    pendingMovementReceipts.delete(movementId);
  }
}

function waitForMovementReceiptReady(movementId, timeoutMs = 1_800) {
  return new Promise((resolve) => {
    let settled = false;
    let timeout;
    let observer;
    const finish = () => {
      if (settled) return;
      settled = true;
      observer?.disconnect();
      if (timeout) window.clearTimeout(timeout);
      resolve();
    };
    const check = () => {
      const match = window.location.pathname.match(/^\/movimientos\/([^/]+)\/?$/);
      if (!match || decodeURIComponent(match[1]) !== movementId) return;
      const canvas = document.querySelector('[data-testid="comprobante-original"] canvas');
      if (
        canvas &&
        canvas.style.visibility !== "hidden" &&
        !canvas.classList.contains("opacity-0") &&
        restyledMovementIds.get(canvas) === movementId
      ) finish();
    };
    observer = new MutationObserver(check);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style"],
    });
    timeout = window.setTimeout(finish, timeoutMs);
    check();
  });
}

async function deleteMovementFromList(movementId) {
  if (!movementId) return;
  const confirmed = window.confirm(
    "¿Eliminar este movimiento de prueba? Se ajustará el saldo y, si existe, también el movimiento relacionado de otra cuenta de prueba. Esta acción no se puede deshacer.",
  );
  if (!confirmed) return;
  try {
    await request(`/movements/${encodeURIComponent(movementId)}`, { method: "DELETE" });
    sessionStorage.setItem("nequi-pruebas:return-to-movements-after-delete", "1");
    continueSessionNavigation("/inicio");
  } catch (error) {
    window.alert(error.message || "No se pudo eliminar el movimiento.");
  }
}

const longPressMovementRows = new WeakSet();

function bindMovementLongPressDelete() {
  document.querySelectorAll('[data-testid^="row-movimiento-"]').forEach((row) => {
    const movementId = row.getAttribute("data-testid")?.slice("row-movimiento-".length);
    if (!movementId || longPressMovementRows.has(row)) return;
    longPressMovementRows.add(row);
    let timer = 0;
    let startX = 0;
    let startY = 0;
    let longPressActivated = false;
    let confirmationOpen = false;
    const stopTimer = () => {
      if (timer) window.clearTimeout(timer);
      timer = 0;
    };
    const askToDelete = () => {
      if (confirmationOpen) return;
      confirmationOpen = true;
      longPressActivated = true;
      try {
        if (navigator.vibrate) navigator.vibrate(24);
      } catch {}
      void deleteMovementFromList(movementId).finally(() => {
        confirmationOpen = false;
      });
    };

    row.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      stopTimer();
      longPressActivated = false;
      startX = event.clientX;
      startY = event.clientY;
      timer = window.setTimeout(askToDelete, 650);
    }, { passive: true });
    row.addEventListener("pointermove", (event) => {
      if (Math.abs(event.clientX - startX) > 12 || Math.abs(event.clientY - startY) > 12) stopTimer();
    }, { passive: true });
    row.addEventListener("pointerup", stopTimer, { passive: true });
    row.addEventListener("pointercancel", stopTimer, { passive: true });
    row.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      stopTimer();
      askToDelete();
    });
    row.addEventListener("click", (event) => {
      if (!longPressActivated) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      longPressActivated = false;
    }, true);
  });
}

function removeMovementTestBadge() {
  document.querySelectorAll("h1").forEach((heading) => {
    if (heading.textContent.trim() !== "Movimientos") return;
    heading.parentElement?.querySelectorAll("span").forEach((badge) => {
      if (badge.textContent.trim() === "Prueba") badge.remove();
    });
  });
}

function restoreMovementListAfterDelete() {
  const key = "nequi-pruebas:return-to-movements-after-delete";
  if (sessionStorage.getItem(key) !== "1") return false;
  const tab = document.querySelector('[data-testid="tab-movimientos"]');
  if (!tab) return false;
  sessionStorage.removeItem(key);
  tab.click();
  return true;
}

if (sessionStorage.getItem("nequi-pruebas:return-to-movements-after-delete") === "1") {
  let attempts = 0;
  const restoreObserver = new MutationObserver(() => {
    if (restoreMovementListAfterDelete()) {
      restoreObserver.disconnect();
      clearInterval(restoreInterval);
    }
  });
  restoreObserver.observe(document.documentElement, { childList: true, subtree: true });
  const restoreInterval = window.setInterval(() => {
    attempts += 1;
    if (restoreMovementListAfterDelete() || attempts >= 40) {
      restoreObserver.disconnect();
      clearInterval(restoreInterval);
      sessionStorage.removeItem("nequi-pruebas:return-to-movements-after-delete");
    }
  }, 250);
}

const movementReceiptObserver = new MutationObserver(() => {
  void syncMovementReceipt();
  bindMovementLongPressDelete();
  removeMovementTestBadge();
});
movementReceiptObserver.observe(document.documentElement, {
  childList: true,
  subtree: true,
  characterData: true,
  attributes: true,
  attributeFilter: ["class"],
});
window.addEventListener("popstate", () => void syncMovementReceipt());
window.addEventListener("nequi-pruebas:qr-decodificado", (event) => {
  const detail = event.detail;
  latestQrScan = {
    payload: typeof detail?.payload === "string" ? detail.payload.slice(0, 4096) : "",
    result: detail?.result && typeof detail.result === "object" ? detail.result : null,
  };
  const scan = latestQrScan;
  const facts = parseTransferQrFacts(scan.payload);
  const merchantName = normalizeEncodedQrValue(scan.result?.merchantName, 120);
  const matchedContact = scan.result?.status === "matched" && scan.result.contact && typeof scan.result.contact === "object"
    ? scan.result.contact
    : null;
  const matchedBankContact = Boolean(matchedContact && (
    matchedContact.qrBankRecipient ||
    matchedContact.type === "bank" ||
    matchedContact.type === "key" ||
    matchedContact.bank
  ));
  const matchedNequiContact = Boolean(matchedContact && (
    matchedContact.qrRecipient ||
    matchedContact.type === "nequi"
  ));
  const routedFacts = {
    ...matchedContact,
    ...facts,
    kind: facts.kind || (matchedBankContact ? "bank-qr" : matchedNequiContact ? "nequi" : ""),
    name: facts.name || merchantName ||
      normalizeEncodedQrValue(matchedContact?.displayName || matchedContact?.name, 120),
    phone: facts.phone || normalizeEncodedQrValue(matchedContact?.phone, 32),
    key: facts.key || normalizeEncodedQrValue(matchedContact?.key, 80),
    accountNumber: facts.accountNumber || normalizeEncodedQrValue(matchedContact?.accountNumber, 40),
    accountType: facts.accountType || matchedContact?.accountType || "",
    qrId: facts.qrId || normalizeEncodedQrValue(matchedContact?.qrId, 80),
    bank: facts.bank || normalizeEncodedQrValue(matchedContact?.bank || scan.result?.bank, 60),
    network: facts.network || matchedContact?.qrNetwork || (matchedContact?.qrBreb ? "breb" : ""),
  };
  const transferFlow = getScannedQrTransferFlow(routedFacts) ||
    (matchedBankContact ? "bank" : matchedNequiContact ? "nequi" : "");
  const unmatchedQr = scan.result?.status === "unmatched";
  if (!scan.payload || (!transferFlow && !unmatchedQr && !matchedContact)) return;
  event.preventDefault();
  qrTransferOpened = true;
  if (scan.payload === lastAutoOpenedScannedQrPayload) return;
  lastAutoOpenedScannedQrPayload = scan.payload;
  const nequiQr = transferFlow === "nequi" ||
    matchedNequiContact ||
    routedFacts.kind === "nequi" ||
    routedFacts.isNequi ||
    /co\.com\.nequi|p2p\.nequi/i.test(scan.payload);
  if (nequiQr) {
    if (routedFacts.name && routedFacts.phone) void openQrNequiTransfer(routedFacts.name, routedFacts.phone);
    else void openQrManualTransfer(routedFacts, "nequi");
    return;
  }
  const hasDestination = Boolean(routedFacts.key || routedFacts.accountNumber || routedFacts.qrId || routedFacts.phone);
  if (hasDestination) {
    const network = routedFacts.network ||
      (/CO\.COM\.RBM|bre-?b/i.test(scan.payload) ? "breb" : "");
    if (network === "breb" && (routedFacts.key || routedFacts.accountNumber)) {
      void openResolvedBrebQrPayment({ ...routedFacts, network });
      return;
    }
    void openQrBancolombiaTransfer({ ...routedFacts, network });
    return;
  }
  const network = routedFacts.network ||
    (/CO\.COM\.RBM|bre-?b/i.test(scan.payload) ? "breb" : "");
  void openQrManualTransfer(routedFacts, network);
});
window.setInterval(() => void scanLiveCameraQrFrame(), 300);
void syncMovementReceipt();
bindMovementLongPressDelete();
removeMovementTestBadge();

document.addEventListener("click", (event) => {
  if (event.target.closest?.('[data-testid="button-escanear-otro"]')) {
    latestQrScan = null;
    lastLiveCameraQrPayload = "";
    lastAutoOpenedScannedQrPayload = "";
    qrTransferOpened = false;
    return;
  }
  const bankButton = event.target.closest?.('[data-testid="button-continuar-qr-bancolombia"]');
  if (bankButton) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    void openQrBancolombiaTransfer({
      name: bankButton.dataset.qrName,
      phone: bankButton.dataset.qrPhone,
      key: bankButton.dataset.qrKey,
      accountNumber: bankButton.dataset.qrAccount,
      accountType: bankButton.dataset.qrAccountType,
      qrId: bankButton.dataset.qrId,
      network: bankButton.dataset.qrNetwork,
      bank: bankButton.dataset.qrBank,
    });
    return;
  }
  const button = event.target.closest?.('[data-testid="button-continuar-qr-nequi"]');
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
  void openQrNequiTransfer(button.dataset.qrName, button.dataset.qrPhone);
}, true);

const moneyBalanceLimitCents = 1_102_472_700;
const moneyGmfLimitCents = 340_431_000;
let moneyScreenLayer = null;
let moneyScreenWallet = null;
let moneyScreenError = "";
let moneyScreenMode = "overview";
let moneyScreenDisplayEdit = false;
let moneyScreenDisplayDraft = "";
let moneyScreenDisplayError = "";
const moneyScreenReturnPathKey = "nequi-pruebas:money-return-path";
let moneyScreenReturnPath = (() => {
  const saved = sessionStorage.getItem(moneyScreenReturnPathKey);
  return saved === "/ajustes/info" ? saved : "/inicio";
})();
let accountInfoLayer = null;
let accountInfoProfile = null;
let accountInfoError = "";
let accountInfoReturnPath = "/ajustes";
let tuNequiLayer = null;
let tuNequiProfile = null;
let tuNequiError = "";
let tuNequiNotice = "";
let securityLayer = null;
let securityProfile = null;
const transactionPinRequiredCacheKey = "nequi-pruebas:transaction-pin-required";
let transactionPinRequiredCache = (() => {
  try {
    const saved = sessionStorage.getItem(transactionPinRequiredCacheKey);
    return saved === "1" ? true : saved === "0" ? false : null;
  } catch {
    return null;
  }
})();
function rememberTransactionPinRequirement(required) {
  transactionPinRequiredCache = required === true;
  try {
    sessionStorage.setItem(transactionPinRequiredCacheKey, transactionPinRequiredCache ? "1" : "0");
  } catch {
    // Keep the in-memory value for the current page if session storage is unavailable.
  }
}
let securityPin = "";
let securityError = "";
let securityBusy = false;
let securityUnlocked = false;
let securityReturnPath = "/ajustes";
let securityChangePinOpen = false;
let securityChangePinError = "";
let recipientsLayer = null;
let recipientContacts = [];
let recipientScreenError = "";
let recipientFormOpen = false;
let recipientScreenBusy = false;
const recipientReturnPathKey = "nequi-pruebas:recipients-return-path";
const securityReturnUnlockedKey = "nequi-pruebas:security-return-unlocked";

const moneyScreenStyles = `
  body.nequi-money-screen-open { overflow: hidden; }
  body.nequi-money-screen-open > #root { visibility: hidden; }
  #nequi-money-screen { position: fixed; inset: 0; z-index: 2147483001; left: 50%; width: min(100vw, 430px); height: 100dvh; transform: translateX(-50%); overflow: hidden; background: #fff; color: #200020; font-family: Manrope, Arial, sans-serif; -webkit-tap-highlight-color: transparent; }
  #nequi-money-screen * { box-sizing: border-box; }
  #nequi-money-screen button { font: inherit; color: inherit; cursor: pointer; }
  #nequi-money-screen button:focus-visible { outline: 2px solid #da0081; outline-offset: 3px; }
  #nequi-money-screen .money-overview { display: flex; flex-direction: column; width: 100%; height: 100%; background: #200020; color: #fff; }
  #nequi-money-screen .money-overview-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: env(safe-area-inset-top) 18px 12px; }
  #nequi-money-screen .money-header { height: 68px; display: flex; align-items: center; }
  #nequi-money-screen .money-back { display: grid; place-items: center; width: 42px; height: 42px; border: 0; background: transparent; }
  #nequi-money-screen .money-back svg { width: 29px; height: 29px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  #nequi-money-screen .money-title { margin: 7px 0 0; font-size: 23px; line-height: 1.25; font-weight: 700; }
  #nequi-money-screen .money-total { margin: 29px 0 27px; text-align: center; }
  #nequi-money-screen .money-total-label { margin: 0 0 1px; font-size: 18px; line-height: 25px; }
  #nequi-money-screen .money-total-value { margin: 0; font-size: 31px; line-height: 38px; font-weight: 500; }
  #nequi-money-screen .money-cards { display: grid; gap: 11px; padding: 0 18px; }
  #nequi-money-screen .money-card { min-height: 88px; display: flex; align-items: center; gap: 17px; width: 100%; padding: 13px 19px; border: 0; border-radius: 10px; background: #523651; color: #fff; text-align: left; }
  #nequi-money-screen .money-card.money-card-goal { background: #310b33; }
  #nequi-money-screen .money-card-icon { width: 40px; height: 40px; flex: 0 0 40px; display: grid; place-items: center; }
  #nequi-money-screen .money-card-icon svg { width: 34px; height: 34px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
  #nequi-money-screen .money-card-copy { min-width: 0; flex: 1; }
  #nequi-money-screen .money-card-title { display: block; font-size: 18px; line-height: 25px; font-weight: 400; }
  #nequi-money-screen .money-card-value { display: block; font-size: 16px; line-height: 22px; }
  #nequi-money-screen .money-card-chevron { width: 22px; height: 22px; flex: 0 0 22px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  #nequi-money-screen .money-card-subtitle { display: block; font-size: 15px; line-height: 21px; }
  #nequi-money-screen .money-limit-entry { flex: none; min-height: 57px; display: flex; align-items: center; justify-content: space-between; margin: 0 18px; padding: 0 26px; border: 0; border-radius: 7px 7px 0 0; background: #f0e6f4; color: #200020; text-align: left; font-size: 18px; }
  #nequi-money-screen .money-limit-entry svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
  #nequi-money-screen .money-limits { display: flex; flex-direction: column; height: 100%; background: #fff; color: #200020; }
  #nequi-money-screen .money-limits-header { flex: none; height: calc(68px + env(safe-area-inset-top)); padding: env(safe-area-inset-top) 18px 0; display: flex; align-items: center; background: #fff; }
  #nequi-money-screen .money-limits-scroll { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 23px 18px 150px; }
  #nequi-money-screen .money-limits-title { margin: 4px 0 22px; font-size: 27px; line-height: 34px; font-weight: 700; }
  #nequi-money-screen .money-limits-intro { margin: 0; font-size: 18px; line-height: 26px; }
  #nequi-money-screen .money-limit-card { position: relative; min-height: 230px; margin: 73px 5px 0; padding: 27px 22px 22px; border: 2px solid #c9227a; border-radius: 15px; box-shadow: 0 4px 8px #20002018; }
  #nequi-money-screen .money-limit-badge { position: absolute; top: -13px; right: 12px; max-width: calc(100% - 24px); padding: 7px 15px; border: 0; border-radius: 18px; background: #c9227a; color: #fff; font: 600 14px/19px Manrope, Arial, sans-serif; white-space: nowrap; cursor: pointer; }
  #nequi-money-screen .money-limit-card h2 { margin: 0 0 9px; font-size: 20px; line-height: 27px; font-weight: 700; }
  #nequi-money-screen .money-limit-card p { margin: 0; font-size: 16px; line-height: 22px; }
  #nequi-money-screen .money-limit-track { height: 9px; margin: 31px 0 12px; overflow: hidden; border-radius: 999px; background: #e6e6e6; }
  #nequi-money-screen .money-limit-fill { height: 100%; border-radius: inherit; background: #c9227a; }
  #nequi-money-screen .money-limit-values { display: flex; justify-content: space-between; gap: 12px; font-size: 17px; line-height: 22px; }
  #nequi-money-screen .money-limit-values > span:last-child { text-align: right; }
  #nequi-money-screen .money-limit-dots { display: flex; justify-content: center; align-items: center; gap: 9px; margin: 17px 0 0; }
  #nequi-money-screen .money-limit-dots span:first-child { width: 27px; height: 11px; border-radius: 999px; background: #c9227a; }
  #nequi-money-screen .money-limit-dots span:last-child { width: 11px; height: 11px; border-radius: 999px; background: #efc3dc; }
  #nequi-money-screen .money-limit-note { margin: 37px 0 25px; padding: 15px 19px; border-radius: 11px; background: #dff8fa; color: #4f8188; font-size: 16px; line-height: 24px; }
  #nequi-money-screen .money-gmf-title { margin: 0 0 22px; font-size: 21px; line-height: 28px; font-weight: 500; }
  #nequi-money-screen .money-gmf-description { margin: 0 0 19px; color: #261d27; font-size: 17px; line-height: 25px; }
  #nequi-money-screen .money-gmf-values { display: flex; justify-content: space-between; gap: 14px; margin-bottom: 20px; font-size: 17px; line-height: 22px; }
  #nequi-money-screen .money-gmf-values > span:last-child { text-align: right; }
  #nequi-money-screen .money-gmf-track { height: 9px; margin: 0 0 8px; overflow: hidden; border-radius: 999px; background: #e6e6e6; }
  #nequi-money-screen .money-gmf-fill { height: 100%; border-radius: inherit; background: #c9227a; }
  #nequi-money-screen .money-limits-footer { position: absolute; inset: auto 0 0; padding: 13px 22px calc(env(safe-area-inset-bottom) + 13px); background: linear-gradient(180deg, #ffffff00 0%, #fff 15%); text-align: center; }
  #nequi-money-screen .money-savings-button { width: 100%; min-height: 54px; border: 0; border-radius: 4px; background: #da0081; color: #fff !important; font-size: 17px; font-weight: 500; }
  #nequi-money-screen .money-more-info { margin-top: 13px; border: 0; background: transparent; color: #b32377 !important; font-size: 16px; text-decoration: underline; }
  #nequi-money-screen .money-error { margin: 14px 18px; color: #8b1d45; font-size: 14px; line-height: 20px; }
  #nequi-money-screen .money-retry { margin: 0 18px 14px; padding: 10px 17px; border: 1px solid #c9227a; border-radius: 5px; background: #fff; color: #200020; }
  #nequi-money-screen .money-display-panel { margin: 18px 20px 20px; padding: 16px; border: 1px solid #e7e1e7; border-radius: 10px; background: #fff; box-shadow: 0 2px 8px #20002010; }
  #nequi-money-screen .money-display-heading { margin: 0; color: #200020; font-size: 16px; line-height: 22px; font-weight: 700; }
  #nequi-money-screen .money-display-current { display: flex; justify-content: space-between; gap: 12px; margin-top: 9px; font-size: 15px; line-height: 21px; }
  #nequi-money-screen .money-display-current strong { color: #c9227a; font-weight: 700; text-align: right; }
  #nequi-money-screen .money-display-note { margin: 8px 0 0; color: #68616a; font-size: 13px; line-height: 19px; }
  #nequi-money-screen .money-display-real { margin: 8px 0 0; color: #68616a; font-size: 13px; line-height: 18px; }
  #nequi-money-screen .money-display-actions { display: flex; gap: 9px; margin-top: 13px; }
  #nequi-money-screen .money-display-actions button { flex: 1; min-height: 42px; padding: 7px 9px; border: 1px solid #c9227a; border-radius: 5px; background: #fff; color: #a90068; font-size: 14px; font-weight: 600; }
  #nequi-money-screen .money-display-actions button:first-child { background: #d90080; color: #fff; }
  #nequi-money-screen .money-display-actions button:disabled { border-color: #d7d1d7; color: #888; background: #f7f5f7; }
  #nequi-money-screen .money-display-editor { margin-top: 14px; }
  #nequi-money-screen .money-display-editor label { display: block; margin-bottom: 6px; color: #39313a; font-size: 14px; }
  #nequi-money-screen .money-display-editor input { width: 100%; height: 48px; padding: 0 12px; border: 1px solid #c8c1c8; border-radius: 5px; background: #fff; color: #200020; font-size: 17px; }
  #nequi-money-screen .money-display-save { width: 100%; min-height: 46px; margin-top: 10px; border: 0; border-radius: 5px; background: #d90080; color: #fff; font-size: 16px; font-weight: 600; }
  #nequi-money-screen .money-display-error { margin: 8px 0 0; color: #a21b45; font-size: 13px; line-height: 18px; }
  #nequi-money-screen .money-info-backdrop { position: absolute; inset: 0; z-index: 2; display: grid; place-items: center; padding: 22px; background: #20002080; }
  #nequi-money-screen .money-info-dialog { width: min(100%, 350px); padding: 22px; border-radius: 15px; background: #fff; box-shadow: 0 8px 28px #20002030; }
  #nequi-money-screen .money-info-dialog h2 { margin: 0 0 10px; font-size: 20px; }
  #nequi-money-screen .money-info-dialog p { margin: 0; font-size: 15px; line-height: 23px; }
  #nequi-money-screen .money-info-dialog button { width: 100%; height: 46px; margin-top: 18px; border: 0; border-radius: 4px; background: #da0081; color: #fff; }
  @media (max-height: 740px) {
    #nequi-money-screen .money-limit-card { margin-top: 45px; min-height: 215px; }
    #nequi-money-screen .money-limit-note { margin-top: 28px; }
    #nequi-money-screen .money-limits-scroll { padding-top: 14px; }
  }
`;

function moneyScreenIcon(type) {
  const icons = {
    banknote: '<svg viewBox="0 0 36 36" aria-hidden="true"><rect x="3" y="8" width="30" height="20" rx="1"/><path d="M8 12c0 2-1 3-3 3m23-3c0 2 1 3 3 3M8 24c0-2-1-3-3-3m23 3c0-2 1-3 3-3"/><circle cx="18" cy="18" r="5"/><path d="M5 32h26"/></svg>',
    card: '<svg viewBox="0 0 36 36" aria-hidden="true"><rect x="8" y="3" width="20" height="30" rx="2"/><path d="M16 7h4m-3 21h2"/></svg>',
    pockets: '<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M13 8V5a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v3"/><path d="M11 8h14v6h2a3 3 0 0 1 3 3v12a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V17a3 3 0 0 1 3-3h2z"/><path d="M11 14h14v5a7 7 0 0 1-14 0zM16 4h4m-4 7h4"/></svg>',
    mattress: '<svg viewBox="0 0 36 36" aria-hidden="true"><rect x="7" y="2" width="22" height="32" rx="2"/><path d="M12 7v2m6-2v2m6-2v2M12 14v2m6-2v2m6-2v2M12 21v2m6-2v2m6-2v2M12 28v2m6-2v2m6-2v2"/></svg>',
    goal: '<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M6 17a11 11 0 0 1 20-6l4-1-1 5a11 11 0 0 1-10 16H9l-4 3v-8a11 11 0 0 1 1-9z"/><circle cx="14" cy="18" r="1"/><circle cx="22" cy="18" r="1"/><path d="M16 23c1 1 3 1 4 0M4 13l-2-1m29-4 2-2M27 4V2"/></svg>',
  };
  return icons[type] || "";
}

function moneyScreenBack() {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>';
}

function moneyScreenChevron() {
  return '<svg class="money-card-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
}

function moneyScreenAmount(cents) {
  return Number.isFinite(Number(cents)) ? formatCop(Number(cents)) : "...";
}

function moneyScreenInputValue(cents) {
  if (!Number.isSafeInteger(Number(cents))) return "";
  return new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 }).format(Number(cents) / 100);
}

function parseMoneyScreenInput(value) {
  let normalized = String(value || "").trim().replace(/[^\d,.-]/g, "");
  if (!normalized) return null;
  if (normalized.includes(",")) normalized = normalized.replace(/\./g, "").replace(",", ".");
  else normalized = normalized.replace(/\./g, "");
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount < 0) return null;
  const cents = Math.round(amount * 100);
  return Number.isSafeInteger(cents) ? cents : null;
}

async function saveMoneyScreenBalanceDisplay() {
  const targetCents = parseMoneyScreenInput(moneyScreenDisplayDraft);
  const actualBalance = Number(moneyScreenWallet?.realBalanceCents ?? moneyScreenWallet?.balanceCents);
  if (targetCents === null) {
    moneyScreenDisplayError = "Escribe un monto válido.";
    renderMoneyScreen("overview");
    return;
  }
  if (!Number.isSafeInteger(actualBalance) || targetCents > actualBalance) {
    moneyScreenDisplayError = "El monto no puede superar tu saldo disponible real.";
    renderMoneyScreen("overview");
    return;
  }
  try {
    await request("/profile", {
      method: "PATCH",
      body: JSON.stringify({ homeBalanceCents: targetCents }),
    });
    moneyScreenDisplayEdit = false;
    moneyScreenDisplayDraft = "";
    moneyScreenDisplayError = "";
    await reloadMoneyScreenData();
  } catch (error) {
    moneyScreenDisplayError = error?.message || "No se pudo guardar el monto.";
    renderMoneyScreen("overview");
  }
}

async function resetMoneyScreenBalanceDisplay() {
  try {
    await request("/profile", {
      method: "PATCH",
      body: JSON.stringify({ homeBalanceCents: null }),
    });
    moneyScreenDisplayEdit = false;
    moneyScreenDisplayDraft = "";
    moneyScreenDisplayError = "";
    await reloadMoneyScreenData();
  } catch (error) {
    moneyScreenDisplayError = error?.message || "No se pudo restablecer el saldo.";
    renderMoneyScreen("overview");
  }
}

function moneyScreenMovementTotal(walletData) {
  const now = new Date();
  return (Array.isArray(walletData?.movements) ? walletData.movements : []).reduce((total, movement) => {
    if (movement.kind !== "outgoing") return total;
    const createdAt = new Date(movement.createdAt);
    if (Number.isNaN(createdAt.getTime()) || createdAt.getFullYear() !== now.getFullYear() || createdAt.getMonth() !== now.getMonth()) return total;
    return total + Math.max(0, Number(movement.amountCents) || 0);
  }, 0);
}

function ensureMoneyScreenStyles() {
  if (document.getElementById("nequi-money-screen-style")) return;
  const style = document.createElement("style");
  style.id = "nequi-money-screen-style";
  style.textContent = moneyScreenStyles;
  document.head.appendChild(style);
}

function closeMoneyScreen() {
  moneyScreenLayer?.remove();
  moneyScreenLayer = null;
  moneyScreenMode = "overview";
  document.body?.classList.remove("nequi-money-screen-open");
  const root = document.getElementById("root");
  if (root) root.inert = false;
}

function showMoneyScreenInfo(title, body) {
  if (!moneyScreenLayer) return;
  moneyScreenLayer.querySelector(".money-info-backdrop")?.remove();
  const dialog = document.createElement("div");
  dialog.className = "money-info-backdrop";
  dialog.innerHTML = `<section class="money-info-dialog" role="dialog" aria-modal="true" aria-labelledby="money-info-title"><h2 id="money-info-title">${escapeHtml(title)}</h2><p>${escapeHtml(body)}</p><button type="button" data-money-action="close-info">Entendido</button></section>`;
  moneyScreenLayer.appendChild(dialog);
  dialog.querySelector("button")?.focus();
}

function renderMoneyScreen(mode = moneyScreenMode) {
  if (!moneyScreenLayer) return;
  moneyScreenMode = mode;
  const walletData = moneyScreenWallet;
  const available = walletData?.balanceCents;
  const realAvailable = walletData?.realBalanceCents ?? available;
  const savings = walletData?.savingsCents ?? 0;
  const total = walletData?.totalCents ?? (available === undefined ? undefined : available + savings);
  const hasCustomDisplay = walletData?.hasCustomBalanceDisplay === true;
  const showDisplayControls = moneyScreenReturnPath === "/ajustes/info";
  const visibleTotal = hasCustomDisplay ? available : total;
  const usedThisMonth = moneyScreenMovementTotal(walletData);
  const balanceProgress = Math.min(100, (Math.max(0, Number(visibleTotal) || 0) / moneyBalanceLimitCents) * 100);
  const gmfProgress = Math.min(100, (usedThisMonth / moneyGmfLimitCents) * 100);
  const issue = moneyScreenError
    ? `<p class="money-error" role="alert">${escapeHtml(moneyScreenError)}</p><button class="money-retry" type="button" data-money-action="retry">Reintentar</button>`
    : "";

  if (mode === "overview") {
    moneyScreenLayer.innerHTML = `
      <main class="money-overview">
        <div class="money-overview-scroll">
          <header class="money-header"><button class="money-back" type="button" data-money-action="home-back" aria-label="Volver">${moneyScreenBack()}</button></header>
          ${issue}
          <h1 class="money-title">Así está tu plata</h1>
          <section class="money-total" aria-label="Total de tu plata">
            <p class="money-total-label">Toda tu plata suma</p>
             <p class="money-total-value">${moneyScreenAmount(visibleTotal)}</p>
          </section>
            ${showDisplayControls ? `<section class="money-display-panel" aria-labelledby="money-display-heading">
             <h2 class="money-display-heading" id="money-display-heading">Saldo disponible en Inicio</h2>
             <p class="money-display-current"><span>Disponible para enviar</span><strong>${moneyScreenAmount(available)}</strong></p>
             <p class="money-display-note">El monto que elijas también será el máximo que podrás enviar. Cada envío exitoso lo descuenta; Restablecer vuelve al saldo real.</p>
             <div class="money-display-actions">
               <button type="button" data-money-action="edit-display">¿Cuánto quieres mostrar?</button>
               <button type="button" data-money-action="reset-display" ${hasCustomDisplay ? "" : "disabled"}>Restablecer</button>
             </div>
             ${moneyScreenDisplayEdit ? `<div class="money-display-editor"><label for="money-display-input">¿Cuánto quieres mostrar?</label><input id="money-display-input" type="text" inputmode="decimal" autocomplete="off" value="${escapeHtml(moneyScreenDisplayDraft)}" placeholder="Ej.: 500.000"><button class="money-display-save" type="button" data-money-action="save-display">Guardar</button></div>` : ""}
             ${moneyScreenDisplayError ? `<p class="money-display-error" role="alert">${escapeHtml(moneyScreenDisplayError)}</p>` : ""}
           </section>` : ""}
          <div class="money-cards">
            <div class="money-card"><span class="money-card-icon">${moneyScreenIcon("banknote")}</span><span class="money-card-copy"><span class="money-card-title">Disponible</span><span class="money-card-value">${moneyScreenAmount(available)}</span></span></div>
            <button class="money-card" type="button" data-money-action="card-info"><span class="money-card-icon">${moneyScreenIcon("card")}</span><span class="money-card-copy"><span class="money-card-title">Tarjeta</span><span class="money-card-value">${moneyScreenAmount(0)}</span></span>${moneyScreenChevron()}</button>
            <button class="money-card" type="button" data-money-action="pockets-info"><span class="money-card-icon">${moneyScreenIcon("pockets")}</span><span class="money-card-copy"><span class="money-card-title">Bolsillos</span><span class="money-card-value">${moneyScreenAmount(0)}</span></span>${moneyScreenChevron()}</button>
            <button class="money-card" type="button" data-money-action="savings"><span class="money-card-icon">${moneyScreenIcon("mattress")}</span><span class="money-card-copy"><span class="money-card-title">Colchón</span><span class="money-card-value">${moneyScreenAmount(savings)}</span></span>${moneyScreenChevron()}</button>
            <button class="money-card money-card-goal" type="button" data-money-action="goals-info"><span class="money-card-icon">${moneyScreenIcon("goal")}</span><span class="money-card-copy"><span class="money-card-title">Metas</span><span class="money-card-subtitle">Ahorra para un sueño acá</span></span>${moneyScreenChevron()}</button>
          </div>
        </div>
        <button class="money-limit-entry" type="button" data-money-action="topes"><span>Tus topes</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg></button>
      </main>`;
    return;
  }

  moneyScreenLayer.innerHTML = `
    <main class="money-limits">
      <header class="money-limits-header"><button class="money-back" type="button" data-money-action="limits-back" aria-label="Volver">${moneyScreenBack()}</button></header>
      <div class="money-limits-scroll">
        <h1 class="money-limits-title">Tus topes en Nequi</h1>
        <p class="money-limits-intro">Tu Nequi es un depósito de bajo monto. Aquí puedes ver los topes que le aplican:</p>
        ${issue}
        <section class="money-limit-card" aria-labelledby="money-balance-cap-title">
          <button class="money-limit-badge" type="button" data-money-action="switch-savings">¡Abre tu cuenta de ahorros!</button>
          <h2 id="money-balance-cap-title">Topes de saldo</h2>
          <p>Puedes tener en tu Nequi hasta<br>${moneyScreenAmount(moneyBalanceLimitCents)}.</p>
          <div class="money-limit-track" role="progressbar" aria-label="Saldo actual frente al tope" aria-valuemin="0" aria-valuemax="${moneyBalanceLimitCents}" aria-valuenow="${Math.max(0, Number(total) || 0)}"><div class="money-limit-fill" style="width:${balanceProgress}%"></div></div>
          <div class="money-limit-values"><span>Actual<br>${moneyScreenAmount(total)}</span><span>Máximo<br>${moneyScreenAmount(moneyBalanceLimitCents)}</span></div>
        </section>
        <div class="money-limit-dots" aria-hidden="true"><span></span><span></span></div>
        <p class="money-limit-note">Solo los envíos, retiros y pagos suman a tu tope de movimientos; mover plata dentro de Nequi (como a Bolsillos o Metas) no cuenta.</p>
        <h2 class="money-gmf-title">Tope 4x1000</h2>
        <p class="money-gmf-description">Si llegas al tope mensual, el gobierno cobrará el impuesto 4x$1.000 (GMF) sobre la plata que muevas desde tu Nequi.</p>
        <div class="money-gmf-values"><span>Has usado<br>${moneyScreenAmount(usedThisMonth)}</span><span>Máximo uso sin 4x$1.000<br>${moneyScreenAmount(moneyGmfLimitCents)}</span></div>
        <div class="money-gmf-track" role="progressbar" aria-label="Uso mensual del tope 4x1000" aria-valuemin="0" aria-valuemax="${moneyGmfLimitCents}" aria-valuenow="${usedThisMonth}"><div class="money-gmf-fill" style="width:${gmfProgress}%"></div></div>
      </div>
      <footer class="money-limits-footer">
        <button class="money-savings-button" type="button" data-money-action="switch-savings">Cambiar a cuenta de ahorros</button>
        <button class="money-more-info" type="button" data-money-action="more-info">¿Más info?</button>
      </footer>
    </main>`;
}

async function reloadMoneyScreenData() {
  if (!moneyScreenLayer) return;
  moneyScreenError = "";
  try {
    moneyScreenWallet = await request("/wallet");
  } catch (error) {
    moneyScreenError = error?.message || "No pudimos cargar los datos de tu cuenta.";
  }
  renderMoneyScreen(moneyScreenMode);
}

function openMoneyScreen() {
  if (window.location.pathname.replace(/\/+$/, "") !== "/tu-plata") return;
  ensureMoneyScreenStyles();
  if (!moneyScreenLayer) {
    moneyScreenMode = "overview";
    moneyScreenWallet = null;
    moneyScreenError = "";
    moneyScreenDisplayEdit = false;
    moneyScreenDisplayDraft = "";
    moneyScreenDisplayError = "";
    moneyScreenLayer = document.createElement("div");
    moneyScreenLayer.id = "nequi-money-screen";
    moneyScreenLayer.addEventListener("click", (event) => {
      const button = event.target.closest?.("[data-money-action]");
      if (!button) return;
      const action = button.dataset.moneyAction;
      if (action === "home-back") {
        const destination = moneyScreenReturnPath || "/inicio";
        sessionStorage.removeItem(moneyScreenReturnPathKey);
        moneyScreenReturnPath = "/inicio";
        if (!navigateBackInApp(destination)) {
          closeMoneyScreen();
          continueSessionNavigation(destination);
        }
      } else if (action === "topes") {
        renderMoneyScreen("limits");
      } else if (action === "limits-back") {
        renderMoneyScreen("overview");
      } else if (action === "retry") {
        void reloadMoneyScreenData();
      } else if (action === "edit-display") {
        moneyScreenDisplayEdit = true;
        moneyScreenDisplayDraft = moneyScreenInputValue(moneyScreenWallet?.balanceCents);
        moneyScreenDisplayError = "";
        renderMoneyScreen("overview");
        moneyScreenLayer.querySelector("#money-display-input")?.focus();
      } else if (action === "save-display") {
        const input = moneyScreenLayer.querySelector("#money-display-input");
        if (input) moneyScreenDisplayDraft = input.value;
        void saveMoneyScreenBalanceDisplay();
      } else if (action === "reset-display") {
        void resetMoneyScreenBalanceDisplay();
      } else if (action === "savings") {
        closeMoneyScreen();
        continueSessionNavigation("/colchon");
      } else if (action === "switch-savings") {
        closeMoneyScreen();
        continueSessionNavigation("/ajustes/info");
      } else if (action === "card-info") {
        return;
      } else if (action === "pockets-info") {
        showMoneyScreenInfo("Bolsillos", "Los bolsillos permiten separar saldo dentro de Nequi. En este simulador todavía no tienen saldo propio.");
      } else if (action === "goals-info") {
        showMoneyScreenInfo("Metas", "Puedes organizar un objetivo de ahorro desde la opción de Metas cuando esté habilitada.");
      } else if (action === "more-info") {
        showMoneyScreenInfo("Sobre tus topes", "El tope de saldo aplica a los depósitos de bajo monto. El valor usado en 4x1000 suma los movimientos de salida registrados durante este mes.");
      } else if (action === "close-info") {
        moneyScreenLayer.querySelector(".money-info-backdrop")?.remove();
      }
    });
    moneyScreenLayer.addEventListener("input", (event) => {
      if (event.target?.id === "money-display-input") moneyScreenDisplayDraft = event.target.value;
    });
    document.body.classList.add("nequi-money-screen-open");
    const root = document.getElementById("root");
    if (root) root.inert = true;
    document.body.appendChild(moneyScreenLayer);
    renderMoneyScreen("overview");
    void reloadMoneyScreenData();
  }
}

const accountInfoStyles = `
  body.nequi-account-info-open { overflow: hidden; background: #fff; }
  body.nequi-account-info-open > #root { visibility: hidden; }
  #nequi-account-info { position: fixed; inset: 0; z-index: 2147483000; overflow-y: auto; background: #fff; color: #200020; font-family: Manrope,Arial,sans-serif; padding: calc(env(safe-area-inset-top) + 8px) 20px calc(env(safe-area-inset-bottom) + 24px); }
  #nequi-account-info .account-info-back { display: grid; place-items: center; width: 42px; height: 42px; margin-left: -7px; border: 0; background: transparent; color: #200020; }
  #nequi-account-info .account-info-back svg { width: 28px; height: 28px; }
  #nequi-account-info h1 { margin: 28px 0 24px; color: #200020; font-size: 30px; line-height: 38px; font-weight: 700; }
  #nequi-account-info .account-info-cards { display: grid; gap: 11px; padding: 0 7px; }
  #nequi-account-info .account-info-card { display: grid; grid-template-columns: 40px minmax(0,1fr) 28px; align-items: center; gap: 10px; min-height: 83px; padding: 12px 13px; border: 1px solid #f0edf0; border-radius: 5px; background: #fff; box-shadow: 0 3px 11px #20002020; text-align: left; }
  #nequi-account-info .account-info-icon { width: 27px; height: 30px; justify-self: center; fill: none; stroke: #200020; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  #nequi-account-info .account-info-copy { min-width: 0; display: grid; gap: 3px; }
  #nequi-account-info .account-info-value { color: #200020; font-size: 16px; line-height: 21px; overflow-wrap: anywhere; }
  #nequi-account-info .account-info-subtitle { color: #6b656b; font-size: 15px; line-height: 21px; }
  #nequi-account-info .account-info-check { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: #28c982; color: #fff; font-size: 18px; line-height: 1; font-weight: 700; }
  #nequi-account-info .account-info-chevron { width: 25px; height: 25px; fill: none; stroke: #200020; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  #nequi-account-info .account-info-money { width: 100%; cursor: pointer; font: inherit; }
  #nequi-account-info .account-info-incomplete .account-info-value,
  #nequi-account-info .account-info-incomplete .account-info-subtitle { color: #777; }
  #nequi-account-info .account-info-loading,
  #nequi-account-info .account-info-error { margin: 18px 7px; color: #6b656b; font-size: 15px; line-height: 22px; }
  @media (max-width: 360px) {
    #nequi-account-info { padding-left: 14px; padding-right: 14px; }
    #nequi-account-info .account-info-cards { padding: 0 3px; }
    #nequi-account-info .account-info-value { font-size: 15px; }
  }
`;

function ensureAccountInfoStyles() {
  if (document.getElementById("nequi-account-info-style")) return;
  const style = document.createElement("style");
  style.id = "nequi-account-info-style";
  style.textContent = accountInfoStyles;
  document.head.appendChild(style);
}

function accountInfoHash(value) {
  let hash = 2166136261;
  for (const character of String(value || "")) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function accountInfoMockValues(profile) {
  const name = String(profile?.name || "Usuario Nequi").trim();
  const phone = String(profile?.phone || "").replace(/\D/g, "");
  const seed = `${phone}|${name.toLocaleLowerCase("es-CO")}`;
  const hash = accountInfoHash(seed);
  const parts = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .split(/[^a-z0-9]+/).filter(Boolean);
  const first = (parts[0] || "usuario").slice(0, 14);
  const last = (parts.slice(1).join("") || "nequi").slice(0, 16);
  const suffix = String(1000 + (hash % 9000));
  const domains = ["gmail.com", "outlook.com", "hotmail.com"];
  const generatedEmail = `${first}${last}${suffix}@${domains[hash % domains.length]}`;
  const generatedDocument = String(1_000_000_000 + (hash % 8_999_999_999));
  return {
    name,
    phone,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(profile?.email || ""))
      ? String(profile.email)
      : generatedEmail,
    document: String(profile?.documentNumber || profile?.document || generatedDocument),
  };
}

function accountInfoIcon(kind) {
  const paths = {
    phone: '<rect x="7" y="2.5" width="14" height="27" rx="2.5"/><path d="M11 6h6M12 25.5h4"/>',
    email: '<path d="M3 7 12 15l9-8M4 5h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>',
    person: '<circle cx="12" cy="8" r="3.5"/><path d="M4 21a8 8 0 0 1 16 0z"/>',
    home: '<path d="m3 11 9-8 9 8v10H5V11M9 21v-7h6v7"/>',
    work: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/>',
    money: '<rect x="2.5" y="6" width="19" height="13" rx="1"/><circle cx="12" cy="12.5" r="3"/><path d="M6 9a2 2 0 0 1-2 2m14-2a2 2 0 0 0 2 2M6 16a2 2 0 0 0-2-2m14 2a2 2 0 0 1 2-2M5 22h14"/>',
    fiscal: '<rect x="5" y="9" width="14" height="13" rx="2"/><path d="M8 9V6a4 4 0 0 1 8 0v3M9 14h6"/>',
  };
  return `<svg class="account-info-icon" viewBox="0 0 24 32" aria-hidden="true">${paths[kind] || ""}</svg>`;
}

function accountInfoBackIcon() {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>';
}

function renderAccountInfoScreen() {
  if (!accountInfoLayer) return;
  if (!accountInfoProfile) {
    accountInfoLayer.innerHTML = `<button class="account-info-back" type="button" data-account-info-action="back" aria-label="Volver">${accountInfoBackIcon()}</button><h1>Tu info</h1><p class="${accountInfoError ? "account-info-error" : "account-info-loading"}">${escapeHtml(accountInfoError || "Cargando tu información…")}</p>`;
    return;
  }
  const info = accountInfoMockValues(accountInfoProfile);
  const phone = info.phone ? formatRecipientNumber(info.phone) : "Número no disponible";
  const check = '<span class="account-info-check" aria-label="Verificado">✓</span>';
  const row = (icon, value, subtitle, extra = check, className = "") =>
    `<article class="account-info-card ${className}">${accountInfoIcon(icon)}<span class="account-info-copy"><span class="account-info-value">${escapeHtml(value)}</span><span class="account-info-subtitle">${escapeHtml(subtitle)}</span></span>${extra}</article>`;
  accountInfoLayer.innerHTML = `
    <button class="account-info-back" type="button" data-account-info-action="back" aria-label="Volver">${accountInfoBackIcon()}</button>
    <h1>Tu info</h1>
    <div class="account-info-cards">
      ${row("phone", phone, "Este es tu # de tu dispositivo")}
      ${row("email", info.email, "Este es tu correo registrado")}
      ${row("person", info.name.toLocaleUpperCase("es-CO"), `CC ${info.document}`)}
      ${row("home", "BOGOTA - BOGOTA, D.C.", "Info de tu ubicación")}
      ${row("work", "Empleado", "Info sobre lo que haces")}
      <button class="account-info-card account-info-money" type="button" data-account-info-action="money">${accountInfoIcon("money")}<span class="account-info-copy"><span class="account-info-value">Tu plata</span><span class="account-info-subtitle">¿Cómo la usas?</span></span><svg class="account-info-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
      ${row("fiscal", "Residencia fiscal", "Completa tu info fiscal", "", "account-info-incomplete")}
    </div>`;
}

function closeAccountInfoScreen() {
  accountInfoLayer?.remove();
  accountInfoLayer = null;
  accountInfoProfile = null;
  accountInfoError = "";
  document.body?.classList.remove("nequi-account-info-open");
  const root = document.getElementById("root");
  if (root && !moneyScreenLayer) root.inert = false;
}

function openAccountInfoScreen() {
  if (window.location.pathname.replace(/\/+$/, "") !== "/ajustes/info") return;
  ensureAccountInfoStyles();
  if (accountInfoLayer) return;
  accountInfoProfile = null;
  accountInfoError = "";
  accountInfoLayer = document.createElement("main");
  accountInfoLayer.id = "nequi-account-info";
  accountInfoLayer.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-account-info-action]");
    if (!button) return;
    if (button.dataset.accountInfoAction === "back") {
      const backPath = accountInfoReturnPath || "/ajustes";
      if (!navigateBackInApp(backPath)) {
        closeAccountInfoScreen();
        continueSessionNavigation(backPath);
      }
    } else if (button.dataset.accountInfoAction === "money") {
      closeAccountInfoScreen();
      window.history.pushState({}, "", "/tu-plata");
    }
  });
  document.body.classList.add("nequi-account-info-open");
  const root = document.getElementById("root");
  if (root) root.inert = true;
  document.body.appendChild(accountInfoLayer);
  renderAccountInfoScreen();
  void request("/profile").then((profile) => {
    if (!accountInfoLayer) return;
    accountInfoProfile = profile;
    renderAccountInfoScreen();
  }).catch((error) => {
    if (!accountInfoLayer) return;
    accountInfoError = error?.message || "No pudimos cargar la información de esta cuenta.";
    renderAccountInfoScreen();
  });
}

const settingsOptionsStyles = `
  body.nequi-settings-overlay-open { overflow:hidden; background:#fff; }
  body.nequi-settings-overlay-open > #root { visibility:hidden; }
  #nequi-tu-nequi,#nequi-security { position:fixed; inset:0; z-index:2147483002; overflow:auto; background:#fff; color:#200020; font-family:Manrope,Arial,sans-serif; padding:calc(env(safe-area-inset-top) + 8px) 20px calc(env(safe-area-inset-bottom) + 24px); }
  #nequi-tu-nequi *,#nequi-security * { box-sizing:border-box; }
  #nequi-tu-nequi button,#nequi-security button { font:inherit; color:inherit; }
  .settings-overlay-back { display:grid; place-items:center; width:42px; height:42px; margin-left:-7px; border:0; background:transparent; }
  .settings-overlay-back svg { width:28px; height:28px; }
  .settings-overlay-title { margin:28px 0 25px; font-size:29px; line-height:37px; font-weight:700; }
  .tu-nequi-section { margin:0 0 20px; }
  .tu-nequi-section h2 { margin:0 0 4px; color:#c32479; font-size:17px; line-height:23px; font-weight:500; }
  .tu-nequi-row { width:100%; min-height:62px; display:flex; align-items:center; justify-content:space-between; gap:12px; padding:9px 8px; border:0; border-bottom:1px solid #eee9ee; background:#fff; text-align:left; }
  .tu-nequi-copy { display:grid; gap:3px; min-width:0; }
  .tu-nequi-label { font-size:16px; line-height:22px; }
  .tu-nequi-sub { color:#746c74; font-size:12px; line-height:17px; }
  .settings-row-chevron { width:22px; height:22px; flex:0 0 22px; fill:none; stroke:#200020; stroke-width:2.2; }
  .tu-nequi-switch { flex:none; position:relative; width:56px; height:32px; border:0; border-radius:18px; background:#6e6e6e; }
  .tu-nequi-switch::after { content:""; position:absolute; top:4px; left:4px; width:24px; height:24px; border-radius:50%; background:#fff; transition:transform 180ms ease; }
  .tu-nequi-switch[aria-checked="true"] { background:#d90080; }
  .tu-nequi-switch[aria-checked="true"]::after { transform:translateX(24px); }
  .tu-nequi-switch[aria-disabled="true"] { opacity:.45; cursor:pointer; }
  .tu-nequi-switch:focus-visible { outline:2px solid #200020; outline-offset:3px; }
  .tu-nequi-notice { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; margin:0 0 16px; padding:12px 14px; border-left:4px solid #c32479; border-radius:7px; background:#fcf7fb; color:#200020; box-shadow:0 2px 10px rgba(32,0,32,.12); font-size:14px; line-height:20px; }
  .tu-nequi-notice button { flex:none; border:0; background:transparent; color:#200020; font-weight:700; }
  .tu-nequi-loading,.security-error { margin:12px 0; color:#a21b45; font-size:14px; line-height:20px; }
  #nequi-security.security-pin,#nequi-action-pin.security-pin { display:flex; flex-direction:column; overflow:hidden; background:#200020; color:#fff; padding:calc(env(safe-area-inset-top) + 10px) 20px calc(env(safe-area-inset-bottom) + 18px); }
  #nequi-action-pin.security-pin { position:fixed; inset:0; z-index:2147483647; font-family:Manrope,Arial,sans-serif; }
  #nequi-security .security-pin-title,#nequi-action-pin .security-pin-title { margin:30px 0 55px; font-size:27px; line-height:34px; font-weight:700; }
  #nequi-security .security-pin-boxes,#nequi-action-pin .security-pin-boxes { display:flex; justify-content:center; gap:16px; }
  #nequi-security .security-pin-box,#nequi-action-pin .security-pin-box { width:min(15vw,58px); height:min(15vw,58px); border-radius:5px; background:#f1eaf4; color:#200020; display:grid; place-items:center; font-size:27px; }
  #nequi-security .security-pin-hint,#nequi-action-pin .security-pin-hint { max-width:270px; margin:38px auto 18px; text-align:center; font-size:16px; line-height:23px; }
  #nequi-security .security-keypad,#nequi-action-pin .security-keypad { width:min(300px,88vw); margin:auto auto 18px; display:grid; grid-template-columns:repeat(3,1fr); gap:4px 18px; }
  #nequi-security .security-key,#nequi-action-pin .security-key { height:64px; border:0; background:transparent; color:#fff; font-size:31px; font-weight:300; }
  #nequi-security .security-key-delete,#nequi-action-pin .security-key-delete { font-size:25px; }
  #nequi-security .security-forgot,#nequi-action-pin .security-forgot { align-self:center; min-height:48px; padding:0 18px; border:1px solid #fff; border-radius:4px; background:transparent; color:#fff; font-size:15px; }
  #nequi-security .security-pin-error,#nequi-action-pin .security-pin-error { min-height:20px; margin:0 0 8px; color:#ffc4dd; text-align:center; font-size:14px; }
  .security-toggle-row { display:flex; align-items:center; justify-content:space-between; gap:12px; min-height:64px; padding:10px 4px 10px 10px; border-bottom:1px solid #eee9ee; font-size:16px; }
  .security-toggle-row input { position:absolute; opacity:0; pointer-events:none; }
  .security-toggle { width:56px; height:32px; position:relative; flex:none; border-radius:18px; background:#6e6e6e; }
  .security-toggle::after { content:""; position:absolute; top:4px; left:4px; width:24px; height:24px; border-radius:50%; background:#fff; transition:transform 180ms ease; }
  .security-toggle-row input:checked + .security-toggle { background:#d90080; }
  .security-toggle-row input:checked + .security-toggle::after { transform:translateX(24px); }
  .security-toggle-row input:focus-visible + .security-toggle { outline:2px solid #200020; outline-offset:3px; }
  .security-change-pin { position:fixed; inset:0; z-index:2147483004; display:grid; place-items:center; padding:20px; background:rgba(32,0,32,.62); }
  .security-change-pin form { width:min(390px,100%); display:grid; gap:12px; padding:24px; border-radius:16px; background:#fff; box-shadow:0 12px 40px #20002033; }
  .security-change-pin h2 { margin:0 0 4px; font-size:21px; }
  .security-change-pin input { width:100%; height:48px; padding:0 12px; border:1px solid #c9c0c9; border-radius:6px; color:#200020; background:#fff; font:inherit; }
  .security-change-pin button { min-height:44px; border:0; border-radius:6px; background:#d90080; color:#fff; }
  .security-change-pin button[data-cancel] { border:1px solid #200020; background:#fff; color:#200020; }
  @media(max-width:360px){#nequi-tu-nequi,#nequi-security{padding-left:14px;padding-right:14px}.settings-overlay-title{font-size:26px}}
`;

function ensureSettingsOptionsStyles() {
  if (document.getElementById("nequi-settings-options-style")) return;
  const style = document.createElement("style");
  style.id = "nequi-settings-options-style";
  style.textContent = settingsOptionsStyles;
  document.head.appendChild(style);
}

function settingsBackSvg() {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>';
}

function tuNequiOptionRow(key, title, detail, enabled, available) {
  const ready = tuNequiProfile !== null;
  return `<div class="tu-nequi-row"><span class="tu-nequi-copy"><span class="tu-nequi-label">${title}</span><span class="tu-nequi-sub">${escapeHtml(detail)}</span></span><button class="tu-nequi-switch" type="button" role="switch" aria-label="${title}" aria-checked="${available && enabled ? "true" : "false"}" aria-disabled="${available ? "false" : "true"}" data-tu-nequi-toggle="${key}" data-tu-nequi-ready="${ready ? "true" : "false"}" data-tu-nequi-available="${available ? "true" : "false"}"></button></div>`;
}

function renderTuNequiScreen() {
  if (!tuNequiLayer) return;
  const options = tuNequiProfile?.nequiOptions || {};
  const staticRow = (title) => `<div class="tu-nequi-row"><span class="tu-nequi-label">${title}</span><svg class="settings-row-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 4 8 8-8 8"/></svg></div>`;
  tuNequiLayer.innerHTML = `
    <button class="settings-overlay-back" type="button" data-tu-nequi-action="back" aria-label="Volver">${settingsBackSvg()}</button>
    <h1 class="settings-overlay-title">Tu Nequi</h1>
    ${tuNequiError ? `<p class="tu-nequi-loading" role="alert">${escapeHtml(tuNequiError)}</p>` : ""}
    ${tuNequiNotice ? `<div class="tu-nequi-notice" role="alert" aria-live="assertive"><span>${escapeHtml(tuNequiNotice)}</span><button type="button" data-tu-nequi-action="dismiss-notice" aria-label="Cerrar aviso">×</button></div>` : ""}
    <section class="tu-nequi-section"><h2>Comercios favoritos</h2>${staticRow("Administra tus comercios favoritos")}</section>
    <section class="tu-nequi-section"><h2>Remesas</h2>${staticRow("Administra tus remesas")}</section>
    <section class="tu-nequi-section"><h2>Pagos automáticos</h2>${staticRow("Gestiona tus pagos")}</section>
    <section class="tu-nequi-section"><h2>Tus comercios vinculados</h2>${staticRow("Gestiona comercios")}</section>
    <section class="tu-nequi-section"><h2>Autorizaciones</h2>${staticRow("Compartir información")}${staticRow("Experiencias con terceros")}</section>
    <section class="tu-nequi-section"><h2>Préstamos</h2>${staticRow("Gestiona tus canales de contacto")}</section>
    <section class="tu-nequi-section"><h2>Opciones de cuenta</h2>
      ${tuNequiOptionRow("premiumEnabled","Premium",options.premiumAvailable ? `Disponible por ${options.premiumMonthsRemaining} mes(es)` : "No habilitado por administración",options.premiumEnabled,options.premiumAvailable)}
      ${tuNequiOptionRow("boldEnabled","BOLD",options.boldAvailable ? `Disponible por ${options.boldMonthsRemaining} mes(es)` : "No habilitado por administración",options.boldEnabled,options.boldAvailable)}
      ${tuNequiOptionRow("smsEnabled","SMS",options.smsAvailable ? `${options.smsQuota} mensaje(s) habilitados` : "No habilitado por administración",options.smsEnabled,options.smsAvailable)}
    </section>`;
}

async function saveTuNequiOption(key, enabled) {
  try {
    await request("/profile", { method:"PATCH", body:JSON.stringify({ nequiOptions:{ [key]:enabled } }) });
    tuNequiProfile = await request("/profile");
    tuNequiError = "";
    tuNequiNotice = "";
  } catch (error) {
    tuNequiError = error?.message || "No se pudo guardar la opción.";
  }
  renderTuNequiScreen();
}

function handleTuNequiToggle(toggle) {
  if (!toggle || toggle.dataset.tuNequiReady !== "true") return;
  if (toggle.dataset.tuNequiAvailable !== "true") {
    tuNequiNotice = "Aún no has sido autorizado por el administrador, escribe a @satananticristos para la activación.";
    renderTuNequiScreen();
    return;
  }
  tuNequiNotice = "";
  void saveTuNequiOption(toggle.dataset.tuNequiToggle, toggle.getAttribute("aria-checked") !== "true");
}

function closeTuNequiScreen() {
  tuNequiLayer?.remove();
  tuNequiLayer = null;
  tuNequiProfile = null;
  tuNequiError = "";
  tuNequiNotice = "";
  document.body?.classList.remove("nequi-settings-overlay-open");
  const root = document.getElementById("root");
  if (root && !securityLayer) root.inert = false;
}

function openTuNequiScreen() {
  if (window.location.pathname.replace(/\/+$/, "") !== "/ajustes/tu-nequi") return;
  ensureSettingsOptionsStyles();
  if (tuNequiLayer) return;
  tuNequiLayer = document.createElement("main");
  tuNequiLayer.id = "nequi-tu-nequi";
  tuNequiLayer.addEventListener("click", (event) => {
    const back = event.target.closest?.('[data-tu-nequi-action="back"]');
    if (back) {
      closeTuNequiScreen();
      if (!navigateBackInApp("/ajustes")) continueSessionNavigation("/ajustes");
      return;
    }
    const dismissNotice = event.target.closest?.('[data-tu-nequi-action="dismiss-notice"]');
    if (dismissNotice) {
      tuNequiNotice = "";
      renderTuNequiScreen();
      return;
    }
    const toggle = event.target.closest?.("[data-tu-nequi-toggle]");
    if (toggle) handleTuNequiToggle(toggle);
  });
  document.body.classList.add("nequi-settings-overlay-open");
  const root = document.getElementById("root");
  if (root) root.inert = true;
  document.body.appendChild(tuNequiLayer);
  renderTuNequiScreen();
  void request("/profile").then((profile) => {
    if (!tuNequiLayer) return;
    tuNequiProfile = profile;
    renderTuNequiScreen();
  }).catch((error) => {
    if (!tuNequiLayer) return;
    tuNequiError = error?.message || "No pudimos cargar las opciones.";
    renderTuNequiScreen();
  });
}

function securityToggleRow(key, label, checked) {
  return `<label class="security-toggle-row">${label}<input type="checkbox" data-security-toggle="${key}" ${checked ? "checked" : ""}><span class="security-toggle" aria-hidden="true"></span></label>`;
}

function renderSecurityScreen() {
  if (!securityLayer) return;
  if (!securityUnlocked) {
    const boxes = [0,1,2,3].map((index) => `<span class="security-pin-box">${securityPin.length > index ? "●" : ""}</span>`).join("");
    const numbers = ["1","2","3","4","5","6","7","8","9","","0","⌫"].map((digit) =>
      digit ? `<button class="security-key ${digit === "⌫" ? "security-key-delete" : ""}" type="button" data-security-digit="${digit === "⌫" ? "delete" : digit}" aria-label="${digit === "⌫" ? "Borrar" : digit}">${digit}</button>` : "<span></span>",
    ).join("");
    securityLayer.className = "security-pin";
    securityLayer.innerHTML = `<button class="settings-overlay-back" type="button" data-security-action="back" aria-label="Volver">${settingsBackSvg()}</button><h1 class="security-pin-title">Escribe tu clave</h1><div class="security-pin-boxes">${boxes}</div><p class="security-pin-hint">No dudamos que seas tú…<br>Pero es mejor confirmar ;)</p><div class="security-keypad">${numbers}</div><p class="security-pin-error" role="alert">${escapeHtml(securityError)}</p><button class="security-forgot" type="button" data-security-action="forgot">Olvidé mi clave</button>`;
    return;
  }
  const settings = securityProfile?.securitySettings || {};
  const biometricEnabled = settings.biometricEnabled === true;
  securityLayer.className = "";
  securityLayer.innerHTML = `
    <button class="settings-overlay-back" type="button" data-security-action="back" aria-label="Volver">${settingsBackSvg()}</button>
    <h1 class="settings-overlay-title">Seguridad</h1>
    ${securityError ? `<p class="security-error" role="alert">${escapeHtml(securityError)}</p>` : ""}
    <section class="tu-nequi-section"><h2>Tu clave</h2>
      <button class="tu-nequi-row" type="button" data-security-action="change-pin"><span class="tu-nequi-label">Cambia tu clave</span><svg class="settings-row-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 4 8 8-8 8"/></svg></button>
      ${securityToggleRow("transactionPinRequired","Clave en transacciones",settings.transactionPinRequired)}
      ${securityToggleRow("recipientPinRequired","Clave al añadir destinatarios",settings.recipientPinRequired)}
    </section>
    <section class="tu-nequi-section"><h2>Llave para entrar a Nequi</h2>${securityToggleRow("biometricEnabled","Huella / Face ID",biometricEnabled)}</section>
    <section class="tu-nequi-section"><h2>Tus datos</h2><div class="tu-nequi-row">Tratamiento de datos personales<svg class="settings-row-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 4 8 8-8 8"/></svg></div></section>
    <section class="tu-nequi-section"><h2>Administra tus montos</h2><div class="tu-nequi-row">Montos transaccionales<svg class="settings-row-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 4 8 8-8 8"/></svg></div></section>
    <section class="tu-nequi-section"><h2>Tus destinatarios</h2><button class="tu-nequi-row" type="button" data-security-action="recipients"><span class="tu-nequi-label">Añadir a destinatarios</span><svg class="settings-row-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 4 8 8-8 8"/></svg></button></section>`;
  if (securityChangePinOpen) {
    securityLayer.insertAdjacentHTML("beforeend", `<div class="security-change-pin"><form data-security-change-pin><h2>Cambia tu clave</h2><input name="currentPin" type="password" inputmode="numeric" maxlength="4" autocomplete="current-password" placeholder="Clave actual" required><input name="newPin" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" placeholder="Nueva clave (4 dígitos)" required><input name="confirmPin" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" placeholder="Confirma la nueva clave" required><p class="security-error" role="alert">${escapeHtml(securityChangePinError)}</p><button type="submit">Guardar clave</button><button type="button" data-cancel>Cancelar</button></form></div>`);
  }
}

async function verifySecurityPin() {
  if (securityBusy || securityPin.length !== 4) return;
  securityBusy = true;
  try {
    await request("/verify-pin", { method:"POST", body:JSON.stringify({ pin:securityPin }) });
    securityProfile = await request("/profile");
    rememberTransactionPinRequirement(securityProfile.securitySettings?.transactionPinRequired === true);
    securityUnlocked = true;
    securityError = "";
  } catch (error) {
    securityPin = "";
    securityError = error?.message || "La clave no coincide.";
  } finally {
    securityBusy = false;
    renderSecurityScreen();
  }
}

async function saveSecurityToggle(key, enabled) {
  try {
    if (key === "biometricEnabled" && enabled) {
      await registerDeviceBiometrics({ notify:false });
      securityProfile = await request("/profile");
    } else {
      securityProfile = await request("/profile", {
        method:"PATCH",
        body:JSON.stringify(key === "biometricEnabled" ? { biometricEnabled:false } : { securitySettings:{ [key]:enabled } }),
      });
    }
    rememberTransactionPinRequirement(securityProfile?.securitySettings?.transactionPinRequired === true);
    securityError = "";
  } catch (error) {
    securityError = error?.message || "No se pudo guardar el ajuste.";
  }
  renderSecurityScreen();
}

function askSensitivePin(title, purpose) {
  ensureSettingsOptionsStyles();
  return new Promise((resolve) => {
    const overlay = document.createElement("main");
    overlay.id = "nequi-action-pin";
    overlay.className = "security-pin";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "nequi-action-pin-title");
    const root = document.getElementById("root");
    const previousRootInert = root?.inert === true;
    const previousLayerInert = layer?.inert === true;
    if (root) root.inert = true;
    if (layer) layer.inert = true;
    let settled = false;
    let pin = "";
    let busy = false;
    let errorText = "";
    const finish = (accepted) => {
      if (settled) return;
      settled = true;
      overlay.remove();
      if (root) root.inert = previousRootInert;
      if (layer) layer.inert = previousLayerInert;
      resolve(accepted);
    };
    const render = () => {
      const boxes = [0,1,2,3].map((index) => `<span class="security-pin-box">${pin.length > index ? "●" : ""}</span>`).join("");
      const keypad = ["1","2","3","4","5","6","7","8","9","","0","⌫"].map((digit) =>
        digit
          ? `<button class="security-key ${digit === "⌫" ? "security-key-delete" : ""}" type="button" data-pin-digit="${digit === "⌫" ? "delete" : digit}" aria-label="${digit === "⌫" ? "Borrar" : digit}" ${busy ? "disabled" : ""}>${digit}</button>`
          : "<span></span>",
      ).join("");
      overlay.innerHTML = `<button class="settings-overlay-back" type="button" data-pin-cancel aria-label="Volver al envío" ${busy ? "disabled" : ""}>${settingsBackSvg()}</button><h1 id="nequi-action-pin-title" class="security-pin-title">Escribe tu clave</h1><div class="security-pin-boxes">${boxes}</div><p class="security-pin-hint">${busy ? "Verificando..." : escapeHtml(title)}</p><div class="security-keypad">${keypad}</div><p class="security-pin-error" role="alert">${escapeHtml(errorText)}</p><button class="security-forgot" type="button" data-pin-cancel ${busy ? "disabled" : ""}>Volver al envío</button>`;
    };
    const verify = async () => {
      if (busy || pin.length !== 4) return;
      busy = true;
      errorText = "";
      render();
      try {
        const result = await requestWithTimeout("/verify-pin", {
          method:"POST",
          body:JSON.stringify({ pin, purpose }),
        }, 12_000);
        if (purpose === "transaction" && typeof result.transactionPinRequired === "boolean") {
          rememberTransactionPinRequirement(result.transactionPinRequired);
        }
        finish(true);
      } catch (reason) {
        pin = "";
        busy = false;
        errorText = reason?.message || "La clave no coincide.";
        render();
      }
    };
    overlay.addEventListener("click", (event) => {
      if (event.target.closest?.("[data-pin-cancel]")) {
        if (!busy) finish(false);
        return;
      }
      const key = event.target.closest?.("[data-pin-digit]");
      if (!key || busy) return;
      pin = key.dataset.pinDigit === "delete" ? pin.slice(0, -1) : pin.length < 4 ? pin + key.dataset.pinDigit : pin;
      errorText = "";
      render();
      if (pin.length === 4) void verify();
    });
    document.body.appendChild(overlay);
    render();
    overlay.querySelector('[data-pin-digit="1"]')?.focus();
  });
}

function ensureRecipientsScreenStyles() {
  if (document.getElementById("nequi-recipients-style")) return;
  const style = document.createElement("style");
  style.id = "nequi-recipients-style";
  style.textContent = `
    #nequi-recipients{position:fixed;inset:0;z-index:9998;display:flex;flex-direction:column;padding:calc(env(safe-area-inset-top,0px) + 18px) 20px calc(env(safe-area-inset-bottom,0px) + 20px);overflow:auto;background:#fff;color:#200020;font-family:Manrope,Arial,sans-serif}
    #nequi-recipients .recipient-back{width:42px;height:42px;border:0;background:transparent;color:#200020;padding:6px}
    #nequi-recipients .recipient-back svg{width:28px;height:28px}
    #nequi-recipients h1{margin:30px 0 20px;font-size:28px;line-height:1.2}
    #nequi-recipients .recipient-subtitle{margin:0 0 20px;color:#656066}
    #nequi-recipients .recipient-list{display:grid;gap:10px}
    #nequi-recipients .recipient-card{display:flex;justify-content:space-between;gap:12px;padding:16px;border:1px solid #e8e2e8;border-radius:7px;background:#fff}
    #nequi-recipients .recipient-card strong,#nequi-recipients .recipient-card span{display:block;overflow-wrap:anywhere}
    #nequi-recipients .recipient-card span{margin-top:4px;color:#666;font-size:14px}
    #nequi-recipients button.recipient-primary{min-height:48px;border:0;border-radius:5px;background:#d90080;color:#fff;font:600 16px Manrope,Arial,sans-serif}
    #nequi-recipients button.recipient-secondary{min-height:42px;border:1px solid #200020;border-radius:5px;background:#fff;color:#200020;font:16px Manrope,Arial,sans-serif}
    #nequi-recipients button.recipient-remove{align-self:center;border:0;background:transparent;color:#b3266e;font:14px Manrope,Arial,sans-serif}
    #nequi-recipients .recipient-add{display:grid;gap:12px;margin-top:22px}
    #nequi-recipients label{display:grid;gap:6px;font-size:15px}
    #nequi-recipients input,#nequi-recipients select{width:100%;min-height:48px;padding:0 12px;border:1px solid #ded8de;border-radius:5px;background:#f9f7f9;color:#200020;font:16px Manrope,Arial,sans-serif}
    #nequi-recipients .recipient-error{color:#b42318}
  `;
  document.head.appendChild(style);
}

function recipientSafeReturnPath() {
  const saved = sessionStorage.getItem(recipientReturnPathKey);
  return ["/ajustes/seguridad", "/ajustes", "/inicio"].includes(saved) ? saved : "/ajustes";
}

function renderRecipientsScreen() {
  if (!recipientsLayer) return;
  const items = recipientContacts.map((contact) => {
    const identifier = contact.key || contact.accountNumber || contact.phone || contact.qrId || "";
    const bank = contact.bank ? ` · ${contact.bank}` : "";
    const id = contact.id == null ? "" : String(contact.id);
    return `<article class="recipient-card"><div><strong>${escapeHtml(contact.displayName || contact.name || "Destinatario")}</strong><span>${escapeHtml(identifier || "Sin llave o número")}${escapeHtml(bank)}</span></div>${id ? `<button class="recipient-remove" type="button" data-recipient-remove="${escapeHtml(id)}">Eliminar</button>` : ""}</article>`;
  }).join("");
  recipientsLayer.innerHTML = `
    <button class="recipient-back" type="button" data-recipient-action="back" aria-label="Volver">${settingsBackSvg()}</button>
    <h1>Mis destinatarios</h1>
    <p class="recipient-subtitle">Guarda y administra las personas a las que envías plata.</p>
    ${recipientScreenError ? `<p class="recipient-error" role="alert">${escapeHtml(recipientScreenError)}</p>` : ""}
    <div class="recipient-list">${items || "<p>Aún no tienes destinatarios guardados.</p>"}</div>
    ${recipientFormOpen ? `<form class="recipient-add" data-recipient-form>
      <label>Nombre<input name="name" maxlength="80" autocomplete="name" required></label>
      <label>Tipo de destinatario<select name="type"><option value="nequi">Nequi</option><option value="key">Llave Bre-B</option><option value="bank">Cuenta bancaria</option></select></label>
      <label data-recipient-field="phone">Celular<input name="phone" inputmode="numeric" maxlength="10" placeholder="3XX XXX XXXX"></label>
      <label data-recipient-field="key" hidden>Llave Bre-B<input name="key" maxlength="160" placeholder="Celular, correo, documento o llave alfanumérica"></label>
      <label data-recipient-field="bank" hidden>Banco<select name="bank"><option value="">Selecciona el banco</option><option>Bancolombia</option><option>Davivienda</option><option>Daviplata</option><option>Nequi</option><option>Movii</option><option>Nu</option><option>Nubank</option><option>BOLD</option><option>BBVA</option><option>Banco de Bogotá</option><option>Banco de Occidente</option><option>Banco Caja Social</option><option>Banco Popular</option><option>Banco Agrario</option><option>Banco Falabella</option><option>AV Villas</option><option>Scotiabank Colpatria</option><option>Dale!</option><option>Otro</option></select></label>
      <label data-recipient-field="account" hidden>Número de cuenta<input name="accountNumber" inputmode="numeric" maxlength="40"></label>
      <label data-recipient-field="accountType" hidden>Tipo de cuenta<select name="accountType"><option value="savings">Ahorros</option><option value="checking">Corriente</option></select></label>
      <button class="recipient-primary" type="submit" ${recipientScreenBusy ? "disabled" : ""}>Guardar destinatario</button>
      <button class="recipient-secondary" type="button" data-recipient-action="cancel">Cancelar</button>
    </form>` : '<button class="recipient-primary" type="button" data-recipient-action="add">Añadir destinatario</button>'}
  `;
  updateRecipientFormFields();
}

function updateRecipientFormFields() {
  const form = recipientsLayer?.querySelector("[data-recipient-form]");
  if (!form) return;
  const type = form.elements.namedItem("type")?.value;
  for (const field of form.querySelectorAll("[data-recipient-field]")) {
    const fieldType = field.dataset.recipientField;
    const visible = fieldType === "phone" ? type === "nequi"
      : fieldType === "key" ? type === "key"
        : fieldType === "bank" ? type !== "nequi"
          : type === "bank";
    field.hidden = !visible;
    const input = field.querySelector("input,select");
    if (input) input.required = visible && ["bank", "key"].includes(fieldType);
  }
  const phone = form.elements.namedItem("phone");
  if (phone) phone.required = type === "nequi";
}

async function loadRecipientsScreen() {
  recipientScreenError = "";
  recipientScreenBusy = true;
  renderRecipientsScreen();
  try {
    const data = await request("/contacts");
    recipientContacts = Array.isArray(data) ? data : [];
  } catch (error) {
    recipientScreenError = error?.message || "No pudimos cargar tus destinatarios.";
  } finally {
    recipientScreenBusy = false;
    renderRecipientsScreen();
  }
}

function closeRecipientsScreen() {
  recipientsLayer?.remove();
  recipientsLayer = null;
  recipientContacts = [];
  recipientFormOpen = false;
  recipientScreenError = "";
  recipientScreenBusy = false;
  document.body?.classList.remove("nequi-settings-overlay-open");
  const root = document.getElementById("root");
  if (root) root.inert = false;
}

function openRecipientsScreen() {
  if (window.location.pathname.replace(/\/+$/, "") !== "/ajustes/usuarios") return;
  ensureRecipientsScreenStyles();
  if (recipientsLayer) return;
  recipientFormOpen = false;
  recipientsLayer = document.createElement("main");
  recipientsLayer.id = "nequi-recipients";
  recipientsLayer.addEventListener("click", async (event) => {
    const action = event.target.closest?.("[data-recipient-action]")?.dataset.recipientAction;
    if (action === "back") {
      const destination = recipientSafeReturnPath();
      closeRecipientsScreen();
      continueSessionNavigation(destination);
      return;
    }
    if (action === "add") {
      recipientFormOpen = true;
      recipientScreenError = "";
      renderRecipientsScreen();
      recipientsLayer.querySelector('[name="name"]')?.focus();
    } else if (action === "cancel") {
      recipientFormOpen = false;
      recipientScreenError = "";
      renderRecipientsScreen();
    } else {
      const remove = event.target.closest?.("[data-recipient-remove]");
      if (!remove || recipientScreenBusy) return;
      if (!confirm("¿Eliminar este destinatario?")) return;
      try {
        const profile = await request("/profile");
        if (profile.securitySettings?.recipientPinRequired &&
            !(await askSensitivePin("Escribe tu clave para eliminar destinatarios", "recipient"))) return;
        await request(`/contacts/${encodeURIComponent(remove.dataset.recipientRemove)}`, { method: "DELETE" });
        await loadRecipientsScreen();
      } catch (error) {
        recipientScreenError = error?.message || "No se pudo eliminar el destinatario.";
        renderRecipientsScreen();
      }
    }
  });
  recipientsLayer.addEventListener("change", (event) => {
    if (event.target.matches?.('[name="type"]')) updateRecipientFormFields();
  });
  recipientsLayer.addEventListener("submit", async (event) => {
    const form = event.target.closest?.("[data-recipient-form]");
    if (!form) return;
    event.preventDefault();
    if (recipientScreenBusy) return;
    const values = new FormData(form);
    const type = String(values.get("type") || "nequi");
    const name = String(values.get("name") || "").trim();
    const payload = type === "key"
      ? { name, displayName: name, type, key: String(values.get("key") || "").trim(), bank: String(values.get("bank") || "").trim() }
      : type === "bank"
        ? { name, displayName: name, type, accountNumber: String(values.get("accountNumber") || "").trim(), accountType: String(values.get("accountType") || "savings"), bank: String(values.get("bank") || "").trim() }
        : { name, displayName: name, type: "nequi", phone: String(values.get("phone") || "").replace(/\D/g, "") };
    if (!name || (type === "key" && (!payload.key || !payload.bank)) ||
        (type === "bank" && (!payload.accountNumber || !payload.bank)) ||
        (type === "nequi" && !/^3\d{9}$/.test(payload.phone))) {
      recipientScreenError = "Completa los datos del destinatario.";
      renderRecipientsScreen();
      return;
    }
    recipientScreenBusy = true;
    recipientScreenError = "";
    renderRecipientsScreen();
    try {
      const profile = await request("/profile");
      if (profile.securitySettings?.recipientPinRequired &&
          !(await askSensitivePin("Escribe tu clave para añadir destinatarios", "recipient"))) return;
      await request("/contacts", { method: "POST", body: JSON.stringify(payload) });
      recipientFormOpen = false;
      await loadRecipientsScreen();
    } catch (error) {
      recipientScreenError = error?.message || "No se pudo guardar el destinatario.";
    } finally {
      recipientScreenBusy = false;
      renderRecipientsScreen();
    }
  });
  document.body.classList.add("nequi-settings-overlay-open");
  const root = document.getElementById("root");
  if (root) root.inert = true;
  document.body.appendChild(recipientsLayer);
  void loadRecipientsScreen();
}

function closeSecurityScreen() {
  securityLayer?.remove();
  securityLayer = null;
  securityProfile = null;
  securityPin = "";
  securityError = "";
  securityBusy = false;
  securityUnlocked = false;
  securityChangePinOpen = false;
  securityChangePinError = "";
  document.body?.classList.remove("nequi-settings-overlay-open");
  const root = document.getElementById("root");
  if (root && !tuNequiLayer) root.inert = false;
}

function openSecurityScreen() {
  if (window.location.pathname.replace(/\/+$/, "") !== "/ajustes/seguridad") return;
  ensureSettingsOptionsStyles();
  if (securityLayer) return;
  securityPin = "";
  securityError = "";
  securityUnlocked = sessionStorage.getItem(securityReturnUnlockedKey) === "1";
  sessionStorage.removeItem(securityReturnUnlockedKey);
  securityLayer = document.createElement("main");
  securityLayer.id = "nequi-security";
  securityLayer.addEventListener("click", (event) => {
    const back = event.target.closest?.('[data-security-action="back"]');
    if (back) {
      const destination = securityReturnPath || "/ajustes";
      if (!navigateBackInApp(destination)) {
        closeSecurityScreen();
        continueSessionNavigation(destination);
      }
      return;
    }
    const digit = event.target.closest?.("[data-security-digit]");
    if (digit && !securityBusy) {
      securityPin = digit.dataset.securityDigit === "delete" ? securityPin.slice(0,-1) : (securityPin.length < 4 ? securityPin + digit.dataset.securityDigit : securityPin);
      securityError = "";
      renderSecurityScreen();
      if (securityPin.length === 4) void verifySecurityPin();
      return;
    }
    const action = event.target.closest?.("[data-security-action]")?.dataset.securityAction;
    if (action === "forgot") securityError = "Para recuperar la clave, solicita el restablecimiento desde el panel de administración.";
    else if (action === "recipients") {
      if (securityUnlocked) sessionStorage.setItem(securityReturnUnlockedKey, "1");
      closeSecurityScreen();
      continueSessionNavigation("/ajustes/usuarios");
      return;
    } else if (action === "change-pin") {
      securityChangePinOpen = true;
      securityChangePinError = "";
    }
    if (action) renderSecurityScreen();
  });
  securityLayer.addEventListener("click", (event) => {
    if (event.target.closest?.("[data-cancel]")) {
      securityChangePinOpen = false;
      securityChangePinError = "";
      renderSecurityScreen();
    }
  });
  securityLayer.addEventListener("submit", async (event) => {
    const form = event.target.closest?.("[data-security-change-pin]");
    if (!form) return;
    event.preventDefault();
    const data = new FormData(form);
    const newPin = String(data.get("newPin") || "");
    if (newPin !== String(data.get("confirmPin") || "")) {
      securityChangePinError = "Las claves nuevas no coinciden.";
      renderSecurityScreen();
      return;
    }
    try {
      await request("/profile/pin", {
        method:"PATCH",
        body:JSON.stringify({ currentPin:data.get("currentPin"), newPin }),
      });
      securityChangePinOpen = false;
      securityChangePinError = "";
      securityError = "Tu clave se actualizó.";
    } catch (error) {
      securityChangePinError = error?.message || "No se pudo cambiar la clave.";
    }
    renderSecurityScreen();
  });
  securityLayer.addEventListener("change", (event) => {
    const input = event.target.closest?.("[data-security-toggle]");
    if (input) void saveSecurityToggle(input.dataset.securityToggle, input.checked);
  });
  document.body.classList.add("nequi-settings-overlay-open");
  const root = document.getElementById("root");
  if (root) root.inert = true;
  document.body.appendChild(securityLayer);
  renderSecurityScreen();
}

function installHomeTileStyles() {
  if (document.getElementById("nequi-home-tile-style")) return;
  const style = document.createElement("style");
  style.id = "nequi-home-tile-style";
  style.textContent = `
    #root [data-testid="button-usuario"] {
      border-radius: 8px !important;
      overflow: hidden !important;
    }
    #root [data-testid="button-usuario"] img {
      border-radius: 8px !important;
    }
    #root [data-testid^="sugerido-"] > span:first-child,
    #root [data-testid^="favorito-"] > span:first-child {
      display: grid !important;
      place-items: center !important;
      width: 69px !important;
      height: 69px !important;
      flex: 0 0 69px !important;
      box-sizing: border-box !important;
      border: 1px solid #e3dde3 !important;
      border-radius: 4px !important;
      background: #fff !important;
    }
    #root [data-testid^="sugerido-"] > span:first-child > img,
    #root [data-testid^="favorito-"] > span:first-child > img {
      display: block !important;
      width: 56px !important;
      height: 56px !important;
      object-fit: contain !important;
    }
  `;
  document.head.appendChild(style);
  installHomeReferenceTileAssets();
}

function installHomeReferenceTileAssets() {
  const root = document.getElementById("root");
  if (!root || root.dataset.referenceTileObserver === "installed") return;
  root.dataset.referenceTileObserver = "installed";
  const suggestions = [
    ["PayPal", "/orig/paypal.svg"],
    ["Wenia", "/orig/wenia.svg"],
    ["Pinbus", "/orig/pinbus.svg"],
    ["WOM", "/orig/wom.svg"],
    ["Bre-B", "/orig/bre_b.svg"],
  ];
  const sync = () => {
    const tiles = root.querySelectorAll('[data-testid^="sugerido-"]');
    suggestions.forEach(([label, icon], index) => {
      const tile = tiles[index];
      if (!tile) return;
      const image = tile.querySelector(":scope > span:first-child img");
      const caption = tile.querySelector(":scope > span:last-child");
      if (caption && caption.textContent !== label) caption.textContent = label;
      if (image && image.getAttribute("src") !== icon) image.setAttribute("src", icon);
    });
    const extraIcons = [
      [/tigo|movistar/i, "/orig/tigo.png"],
      [/cr[eé]ditos?/i, "/orig/creditos.svg"],
      [/negocios|mi negocio/i, "/orig/ic_mi_negocio.svg"],
    ];
    root.querySelectorAll('[data-testid^="sugerido-"], [data-testid^="favorito-"]').forEach((tile) => {
      const label = tile.querySelector(":scope > span:last-child")?.textContent || tile.textContent || "";
      const match = extraIcons.find(([pattern]) => pattern.test(label));
      const image = tile.querySelector(":scope > span:first-child img");
      if (match && image && image.getAttribute("src") !== match[1]) image.setAttribute("src", match[1]);
    });
    const cardTile = root.querySelector('[data-testid="favorito-tarjeta"]');
    const cardImage = cardTile?.querySelector(":scope > span:first-child img");
    if (cardImage && cardImage.getAttribute("src") !== "/tarjeta.svg") {
      cardImage.setAttribute("src", "/tarjeta.svg");
    }
  };
  new MutationObserver(sync).observe(root, { childList: true, subtree: true });
  sync();
}

function normalizeAppRoute(pathname, search = "", hash = "") {
  return `${pathname.replace(/\/+$/, "") || "/"}${search || ""}${hash || ""}`;
}

function getCurrentAppRoute() {
  return normalizeAppRoute(window.location.pathname, window.location.search, window.location.hash);
}

let appRouteHistory = [getCurrentAppRoute()];

function rememberAppRoute(target) {
  if (!target || target.origin !== window.location.origin) return;
  const nextRoute = normalizeAppRoute(target.pathname, target.search, target.hash);
  if (appRouteHistory.at(-1) === nextRoute) return;
  appRouteHistory.push(nextRoute);
  if (appRouteHistory.length > 32) appRouteHistory.shift();
}

function previousInAppRoute(history, currentRoute) {
  const index = history.lastIndexOf(currentRoute);
  return index > 0 ? history[index - 1] : null;
}

function settingsBackFallback(path) {
  if (path === "/perfil" || path === "/ajustes") return "/inicio";
  if (path === "/ajustes/info") return accountInfoReturnPath !== path ? accountInfoReturnPath : "/ajustes";
  if (path === "/ajustes/seguridad") return securityReturnPath !== path ? securityReturnPath : "/ajustes";
  if (path === "/ajustes/usuarios") {
    const recipientReturn = recipientSafeReturnPath();
    return recipientReturn !== path ? recipientReturn : "/ajustes/seguridad";
  }
  if (path === "/ajustes/tu-nequi") return "/ajustes";
  if (path.startsWith("/ajustes/")) {
    const parent = path.slice(0, path.lastIndexOf("/"));
    return parent && parent !== path ? parent : "/ajustes";
  }
  return "/inicio";
}

function syncAppRouteHistory() {
  const currentRoute = getCurrentAppRoute();
  const index = appRouteHistory.lastIndexOf(currentRoute);
  if (index >= 0) appRouteHistory = appRouteHistory.slice(0, index + 1);
  else rememberAppRoute(new URL(currentRoute, window.location.href));
}

function handleSettingsBack(event) {
  const button = event.target.closest?.('#root [data-testid="button-volver"], #root button[aria-label="Volver"]');
  if (!button) return;
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path !== "/perfil" && !path.startsWith("/ajustes")) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation?.();
  const fallback = settingsBackFallback(path);
  const destination = fallback === path ? "/inicio" : fallback;
  if (!navigateBackInApp(destination)) continueSessionNavigation(destination);
}

function handleReceiptReady(event) {
  const button = event.target.closest?.('[data-testid="button-comprobante-listo"]');
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation?.();
  if (!navigateBackInApp("/inicio")) continueSessionNavigation("/inicio");
}

function downloadReceiptBlob(blob, filename) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

async function handleReceiptShare(event) {
  const button = event.target.closest?.('[data-testid="button-comprobante-compartir"]');
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation?.();

  const receipt = button.closest('[data-testid="comprobante-original"]');
  const source = receipt?.querySelector("canvas");
  if (!source?.width || !source?.height) return;

  const scaleX = source.width / 512;
  const scaleY = Number(source.dataset?.receiptBaseScaleY) || scaleX;
  const cropLogical = Number(source.dataset?.receiptShareCropLogical) || source.height / scaleY;
  const shareCanvas = document.createElement("canvas");
  shareCanvas.width = source.width;
  shareCanvas.height = Math.min(source.height, Math.ceil(cropLogical * scaleY));
  const context = shareCanvas.getContext("2d");
  if (!context) return;
  context.drawImage(source, 0, 0);

  const toolbarHeight = Math.min(shareCanvas.height, Math.round(72 * scaleY));
  context.fillStyle = "#fcf7fb";
  context.fillRect(0, 0, shareCanvas.width, toolbarHeight);
  context.strokeStyle = "#200021";
  context.lineWidth = 2.4 * scaleX;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(42 * scaleX, 28 * scaleY);
  context.lineTo(29 * scaleX, 40 * scaleY);
  context.lineTo(42 * scaleX, 52 * scaleY);
  context.moveTo(30 * scaleX, 40 * scaleY);
  context.lineTo(53 * scaleX, 40 * scaleY);
  context.stroke();
  context.fillStyle = "#200021";
  context.font = `500 ${17 * scaleX}px Manrope, sans-serif`;
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  context.fillText("Comprobante de pago", 98 * scaleX, 47 * scaleY);

  const blob = await new Promise((resolve) => shareCanvas.toBlob(resolve, "image/png"));
  if (!blob) return;
  const filename = "comprobante-de-pago.png";
  const file = new File([blob], filename, { type: "image/png" });
  try {
    if (typeof navigator.share === "function" &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      await navigator.share({ files: [file], title: "Comprobante de pago" });
      return;
    }
  } catch (error) {
    if (error?.name === "AbortError") return;
  }
  downloadReceiptBlob(blob, filename);
}

function handleUnavailableHomeAction(event) {
  const tile = event.target.closest?.(
    '#root [data-testid^="sugerido-"], #root [data-testid^="favorito-"], #root [data-testid="promo-card"] button',
  );
  if (!tile) return;
  if (window.nequiHomeServiceFlows?.handleHomeTile?.(event, tile)) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation?.();
}

function syncReceiptResponsiveWidth() {
  const receiptCanvas = document.querySelector('#root [data-testid="comprobante-original"]');
  const receiptFrame = receiptCanvas?.parentElement;
  if (!receiptFrame) return;
  const isPhone = window.matchMedia?.("(max-width: 600px)").matches ?? window.innerWidth <= 600;
  receiptFrame.style.width = "100%";
  receiptFrame.style.maxWidth = isPhone ? "none" : "";
}

function installReceiptResponsiveWidth() {
  const root = document.querySelector("#root");
  if (!root || root.dataset.receiptResponsiveWidth === "true" || typeof MutationObserver !== "function") return;
  root.dataset.receiptResponsiveWidth = "true";
  const observer = new MutationObserver(syncReceiptResponsiveWidth);
  observer.observe(root, { childList: true, subtree: true });
  window.addEventListener("resize", syncReceiptResponsiveWidth, { passive: true });
  syncReceiptResponsiveWidth();
}

function handleTuNequiNavigation(event) {
  const button = event.target.closest?.('#root [data-testid="ajuste-tu-nequi"]');
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation?.();
  window.history.pushState({}, "", "/ajustes/tu-nequi");
}

if (typeof document !== "undefined" && document.head) installHomeTileStyles();
if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  installReceiptResponsiveWidth();
  document.addEventListener("click", handleTuNequiNavigation, true);
  document.addEventListener("click", handleSettingsBack, true);
  document.addEventListener("click", handleReceiptShare, true);
  document.addEventListener("click", handleReceiptReady, true);
  document.addEventListener("click", handleUnavailableHomeAction, true);
}

const registerablePushState = window.history.pushState.bind(window.history);
window.history.pushState = function (state, title, url) {
  const target = typeof url === "string" ? new URL(url, window.location.href) : null;
  if (target?.pathname.replace(/\/+$/, "") === "/escanear") {
    latestQrScan = null;
    lastLiveCameraQrPayload = "";
    lastAutoOpenedScannedQrPayload = "";
    qrTransferOpened = false;
    void showNequiLoader(650).finish();
  }
  if (target?.pathname.replace(/\/+$/, "") === "/enviar") {
    pendingRoute = false;
    queueMicrotask(() => openSendOptions());
    return;
  }
  const currentPath = window.location.pathname.replace(/\/+$/, "") || "/inicio";
  if (target?.pathname.replace(/\/+$/, "") === "/ajustes/seguridad") {
    securityReturnPath = currentPath === "/ajustes/seguridad" ? "/ajustes" : currentPath;
    closeMoneyScreen();
    closeAccountInfoScreen();
    closeTuNequiScreen();
    rememberAppRoute(target);
    const result = registerablePushState(state, title, url);
    queueMicrotask(() => openSecurityScreen());
    return result;
  }
  if (target?.pathname.replace(/\/+$/, "") === "/ajustes/tu-nequi") {
    closeMoneyScreen();
    closeAccountInfoScreen();
    closeSecurityScreen();
    rememberAppRoute(target);
    const result = registerablePushState(state, title, url);
    queueMicrotask(() => openTuNequiScreen());
    return result;
  }
  if (target?.pathname.replace(/\/+$/, "") === "/ajustes/info") {
    closeMoneyScreen();
    accountInfoReturnPath = window.location.pathname.replace(/\/+$/, "") || "/ajustes";
    const result = registerablePushState(state, title, url);
    queueMicrotask(() => openAccountInfoScreen());
    return result;
  }
  if (target?.pathname.replace(/\/+$/, "") === "/ajustes/usuarios") {
    closeMoneyScreen();
    closeAccountInfoScreen();
    closeTuNequiScreen();
    closeSecurityScreen();
    rememberAppRoute(target);
    const result = registerablePushState(state, title, url);
    queueMicrotask(() => openRecipientsScreen());
    return result;
  }
  if (target?.pathname.replace(/\/+$/, "") === "/tu-plata") {
    if (currentPath !== "/tu-plata") {
      moneyScreenReturnPath = currentPath;
      sessionStorage.setItem(moneyScreenReturnPathKey, currentPath === "/ajustes/info" ? currentPath : "/inicio");
    }
    closeAccountInfoScreen();
    closeTuNequiScreen();
    closeSecurityScreen();
    rememberAppRoute(target);
    const result = registerablePushState(state, title, url);
    queueMicrotask(() => openMoneyScreen());
    return result;
  }
  if (target && target.pathname.replace(/\/+$/, "") !== "/ajustes/usuarios") closeRecipientsScreen();
  if (target && target.pathname.replace(/\/+$/, "") !== "/tu-plata") closeMoneyScreen();
  if (target && target.pathname.replace(/\/+$/, "") !== "/ajustes/info") closeAccountInfoScreen();
  if (target && target.pathname.replace(/\/+$/, "") !== "/ajustes/tu-nequi") closeTuNequiScreen();
  if (target && target.pathname.replace(/\/+$/, "") !== "/ajustes/seguridad") closeSecurityScreen();
  const resumeSendAfterAuth = target
    ? consumePendingSendResume(target.pathname)
    : false;
  rememberAppRoute(target);
  const result = registerablePushState(state, title, url);
  if (resumeSendAfterAuth) {
    pendingRoute = false;
    queueMicrotask(() => openSendOptions());
  }
  return result;
};

const initialPath = window.location.pathname.replace(/\/+$/, "");
if (initialPath === "/enviar") {
  window.history.replaceState(window.history.state, "", "/inicio");
  appRouteHistory = [getCurrentAppRoute()];
  pendingRoute = false;
  queueMicrotask(() => openSendOptions());
} else if (consumePendingSendResume(initialPath)) {
  pendingRoute = false;
  queueMicrotask(() => openSendOptions());
} else if (initialPath === "/tu-plata") {
  queueMicrotask(() => openMoneyScreen());
} else if (initialPath === "/ajustes/usuarios") {
  queueMicrotask(() => openRecipientsScreen());
} else if (initialPath === "/ajustes/info") {
  queueMicrotask(() => openAccountInfoScreen());
} else if (initialPath === "/ajustes/tu-nequi") {
  queueMicrotask(() => openTuNequiScreen());
} else if (initialPath === "/ajustes/seguridad") {
  queueMicrotask(() => openSecurityScreen());
}
if (typeof window.addEventListener === "function") {
  window.addEventListener("popstate", syncAppRouteHistory);
  window.addEventListener("popstate", () => {
    const path = window.location.pathname.replace(/\/+$/, "");
    if (path === "/tu-plata") void openMoneyScreen();
    else closeMoneyScreen();
    if (path === "/ajustes/usuarios") void openRecipientsScreen();
    else closeRecipientsScreen();
    if (path === "/ajustes/info") void openAccountInfoScreen();
    else closeAccountInfoScreen();
    if (path === "/ajustes/tu-nequi") void openTuNequiScreen();
    else closeTuNequiScreen();
    if (path === "/ajustes/seguridad") void openSecurityScreen();
    else closeSecurityScreen();
  });
}

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("/service-worker.js", {
    scope: "/", updateViaCache: "none",
  }).then((registration) => registration.update()).catch(() => {});
}
