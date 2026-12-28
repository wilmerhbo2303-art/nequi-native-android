const homeFlowStyle = `
  body.nequi-home-flow-open { overflow: hidden !important; }
  #nequi-home-service-flow {
    position: fixed; inset: 0; z-index: 10020; overflow: hidden;
    background: #fff; color: #200020; font-family: Manrope, Arial, sans-serif;
  }
  #nequi-home-service-flow * { box-sizing: border-box; }
  #nequi-home-service-flow button { font: inherit; }
  #nequi-home-service-flow .hs-page { position: absolute; inset: 0; overflow: auto; background: #fff; }
  #nequi-home-service-flow .hs-back {
    position: absolute; z-index: 2; top: max(18px, env(safe-area-inset-top)); left: 16px;
    width: 42px; height: 42px; padding: 5px; border: 0; background: transparent; color: #200020;
  }
  #nequi-home-service-flow .hs-back svg { width: 30px; height: 30px; }
  #nequi-home-service-flow .hs-pink-button,
  #nequi-home-service-flow .hs-blue-button {
    width: 100%; min-height: 62px; border: 0; border-radius: 4px;
    color: #fff; font-size: 18px; font-weight: 500;
  }
  #nequi-home-service-flow .hs-pink-button { background: #d90080; }
  #nequi-home-service-flow .hs-blue-button { background: #5b9bec; color: #200020; }
  #nequi-home-service-flow .hs-loading {
    position: absolute; inset: 0; display: grid; place-items: center;
    background: rgba(255,255,255,.94);
  }
  #nequi-home-service-flow .hs-loader-square {
    width: 38px; height: 38px; border-radius: 5px; background: #d90080;
    animation: hs-loader-pulse .72s ease-in-out infinite alternate;
  }
  #nequi-home-service-flow .hs-loading-blue .hs-loader-square { background: #5b9bec; }
  @keyframes hs-loader-pulse { from { transform: scale(.86); opacity:.75 } to { transform: scale(1); opacity:1 } }
  #nequi-home-service-flow .hs-square-loader { position:relative; width:62px; height:56px; }
  #nequi-home-service-flow .hs-square-loader i { position:absolute; width:32px; height:29px; border-radius:5px; background:#da0081; transform-origin:52% 48%; }
  #nequi-home-service-flow .hs-square-loader i:first-child { left:0; top:26px; animation:hs-square-loader-down 1.5s ease-in-out infinite; }
  #nequi-home-service-flow .hs-square-loader i:last-child { left:29px; top:1px; animation:hs-square-loader-up 1.5s ease-in-out infinite; }
  @keyframes hs-square-loader-down { 0% { transform:rotate(0deg) translate(0,0); } 50% { transform:rotate(-180deg) translate(-15px,10px); } 100% { transform:rotate(-180deg) translate(0,0); } }
  @keyframes hs-square-loader-up { 0% { transform:rotate(0deg) translate(0,0); } 50% { transform:rotate(-180deg) translate(13px,-14px); } 100% { transform:rotate(-180deg) translate(2px,0); } }
  @media (prefers-reduced-motion: reduce) { #nequi-home-service-flow .hs-square-loader i { animation:none; } }
  #nequi-home-service-flow .hs-paypal-backdrop {
    position: absolute; inset: 0; display: flex; align-items: flex-end;
    background: rgba(0,0,0,.58);
  }
  #nequi-home-service-flow .hs-paypal-sheet {
    position: relative; width: 100%; max-height: 88dvh; overflow: auto;
    padding: 74px 29px max(24px, env(safe-area-inset-bottom));
    border-radius: 34px 34px 0 0; background:#fff; text-align:center;
  }
  #nequi-home-service-flow .hs-sheet-close {
    position:absolute; top:20px; right:29px; width:34px; height:34px;
    border:0; background:transparent; color:#200020; font-size:28px; line-height:1;
  }
  #nequi-home-service-flow .hs-sheet-handle { position:absolute; top:20px; left:calc(50% - 24px); width:48px; height:4px; border-radius:5px; background:#888; }
  #nequi-home-service-flow .hs-paypal-logo { display:block; width:min(240px,75%); height:60px; margin:0 auto 22px; object-fit:contain; }
  #nequi-home-service-flow .hs-paypal-sheet h1 { margin:0 0 18px; font-size:22px; line-height:1.3; font-weight:500; }
  #nequi-home-service-flow .hs-paypal-sheet .hs-paypal-copy { margin:0 0 18px; color:#696469; font-size:18px; line-height:1.4; }
  #nequi-home-service-flow .hs-cost { margin:0 0 16px; border-top:1px solid #888; border-bottom:1px solid #888; text-align:left; }
  #nequi-home-service-flow .hs-cost summary { min-height:70px; display:flex; align-items:center; justify-content:space-between; color:#b32377; font-size:18px; list-style:none; cursor:pointer; }
  #nequi-home-service-flow .hs-cost summary::-webkit-details-marker { display:none; }
  #nequi-home-service-flow .hs-cost summary::after { content:"⌄"; color:#200020; font-size:28px; }
  #nequi-home-service-flow .hs-cost p { margin:0 0 16px; color:#6f6670; font-size:14px; line-height:1.4; }
  #nequi-home-service-flow .hs-terms { display:flex; gap:14px; align-items:flex-start; margin:0 8px 28px; text-align:left; color:#454047; font-size:16px; line-height:1.45; }
  #nequi-home-service-flow .hs-terms input { width:21px; height:21px; flex:0 0 21px; accent-color:#d90080; margin:4px 0 0; }
  #nequi-home-service-flow .hs-terms a { color:#b32377; text-decoration:underline; }
  #nequi-home-service-flow .hs-consent { min-height:100dvh; padding:96px 30px 150px; }
  #nequi-home-service-flow .hs-brand-logo { display:block; width:min(250px,75vw); height:78px; object-fit:contain; margin:0 auto 42px; }
  #nequi-home-service-flow .hs-tigo-brand { width:228px; height:94px; display:grid; place-items:center; margin:0 auto 42px; border:1px solid #e5e1e5; border-radius:18px; background:#fff; }
  #nequi-home-service-flow .hs-tigo-brand img { width:190px; height:72px; object-fit:contain; }
  #nequi-home-service-flow .hs-consent-intro { margin:0 0 10px; font-size:18px; line-height:1.5; }
  #nequi-home-service-flow .hs-consent-highlight { margin:0 0 14px; color:#c82a7f; font-size:18px; line-height:1.35; font-weight:700; }
  #nequi-home-service-flow .hs-accordions { margin-top:18px; }
  #nequi-home-service-flow .hs-accordions details { border-bottom:1px solid #e4e1e4; }
  #nequi-home-service-flow .hs-accordions summary { min-height:92px; display:flex; justify-content:space-between; align-items:center; gap:12px; list-style:none; font-size:18px; cursor:pointer; }
  #nequi-home-service-flow .hs-accordions summary::-webkit-details-marker { display:none; }
  #nequi-home-service-flow .hs-accordions summary::after { content:""; width:11px; height:11px; flex:none; border-right:3px solid #200020; border-bottom:3px solid #200020; transform:rotate(45deg) translateY(-3px); }
  #nequi-home-service-flow .hs-accordions details[open] summary::after { transform:rotate(225deg) translate(-2px,-2px); }
  #nequi-home-service-flow .hs-accordions p { margin:0 0 18px; color:#625b64; font-size:14px; line-height:1.45; }
  #nequi-home-service-flow .hs-consent-footer {
    position:fixed; left:8px; right:8px; bottom:max(5px,env(safe-area-inset-bottom));
    display:grid; gap:6px; background:#fff;
  }
  #nequi-home-service-flow .hs-outline-button { min-height:62px; border:1px solid #200020; border-radius:4px; background:#fff; color:#200020; font-size:18px; }
  #nequi-home-service-flow .hs-wenia { height:100dvh; overflow:auto; }
  #nequi-home-service-flow .hs-wenia-hero { position:relative; height:56vh; min-height:380px; overflow:hidden; background:#faf4f8; }
  #nequi-home-service-flow .hs-wenia-orbit { position:absolute; top:13%; left:8%; width:84vw; aspect-ratio:1; border:1px solid #d9b6ce; border-radius:50%; }
  #nequi-home-service-flow .hs-wenia-orbit::before,#nequi-home-service-flow .hs-wenia-orbit::after { content:""; position:absolute; inset:8%; border:1px solid #d9b6ce; border-radius:50%; }
  #nequi-home-service-flow .hs-wenia-orbit::after { inset:17%; background:rgba(212,76,157,.12); }
  #nequi-home-service-flow .hs-wenia-badge { position:absolute; z-index:1; width:30px; height:30px; display:grid; place-items:center; border-radius:6px; background:#fff; color:#200020; font-weight:700; box-shadow:0 1px 4px #20002030; }
  #nequi-home-service-flow .hs-wenia-badge.blue { background:#102db2; color:#fff; }
  #nequi-home-service-flow .hs-phone { position:absolute; z-index:1; left:25%; top:18%; width:50%; height:72%; padding:12px 9px; border:5px solid #555; border-radius:28px 28px 0 0; background:#fff; box-shadow:0 3px 5px #2224; }
  #nequi-home-service-flow .hs-phone-top { font-size:8px; border-bottom:1px solid #eee; padding:3px; }
  #nequi-home-service-flow .hs-phone-brand { margin:20px 5px 12px; font-size:11px; font-weight:700; }
  #nequi-home-service-flow .hs-phone-balance { padding:13px 8px; border-radius:6px; background:#11126b; color:#fff; text-align:center; font-size:11px; }
  #nequi-home-service-flow .hs-phone-balance strong { display:block; margin-top:8px; font-size:19px; }
  #nequi-home-service-flow .hs-phone-row { margin:12px 5px; padding:7px; border:1px solid #eee; color:#38313a; font-size:9px; }
  #nequi-home-service-flow .hs-wenia-copy { padding:18px 30px 14px; }
  #nequi-home-service-flow .hs-wenia-copy h1 { margin:0 0 14px; font-size:36px; line-height:1.18; font-weight:600; }
  #nequi-home-service-flow .hs-wenia-copy p { margin:0; font-size:21px; line-height:1.35; }
  #nequi-home-service-flow .hs-wenia-controls { display:flex; align-items:center; justify-content:space-between; padding:8px 36px 22px; }
  #nequi-home-service-flow .hs-wenia-dots { display:flex; gap:9px; }
  #nequi-home-service-flow .hs-wenia-dots i { width:10px; height:10px; border-radius:50%; background:#d1c8d0; }
  #nequi-home-service-flow .hs-wenia-dots i.active { width:30px; border-radius:10px; background:#b9a9b5; }
  #nequi-home-service-flow .hs-next { width:74px; height:74px; border:0; border-radius:5px; background:#d90080; color:#fff; font-size:34px; box-shadow:0 6px 12px #20002025; }
  #nequi-home-service-flow .hs-wenia-coins { position:absolute; z-index:2; left:16%; right:16%; bottom:7%; display:flex; justify-content:space-between; }
  #nequi-home-service-flow .hs-coin { width:54px; height:54px; display:grid; place-items:center; border-radius:50%; background:#f0a51c; color:white; font-size:28px; box-shadow:0 2px 6px #0003; }
  #nequi-home-service-flow .hs-coin.blue { background:#2378d1; }
  #nequi-home-service-flow .hs-key-page { min-height:100dvh; padding:74px 21px 28px; background:#fff; }
  #nequi-home-service-flow .hs-key-brand { width:100%; text-align:center; }
  #nequi-home-service-flow .hs-key-brand img { width:116px; height:44px; object-fit:contain; }
  #nequi-home-service-flow .hs-key-title { margin:20px 0 18px; font-size:20px; font-weight:700; }
  #nequi-home-service-flow .hs-key-tabs { display:flex; overflow:auto; border-top:1px solid #e5e1e5; border-bottom:1px solid #e5e1e5; }
  #nequi-home-service-flow .hs-key-tabs button { min-width:145px; height:76px; display:flex; align-items:center; justify-content:center; gap:10px; border:0; border-right:1px solid #e5e1e5; background:#fff; color:#3e3441; font-size:16px; }
  #nequi-home-service-flow .hs-key-tabs img { width:26px; height:26px; object-fit:contain; }
  #nequi-home-service-flow .hs-key-tabs button[aria-current="page"] { color:#c82a7f; }
  #nequi-home-service-flow .hs-key-section-title { margin:32px 0 22px; font-size:20px; font-weight:700; }
  #nequi-home-service-flow .hs-key-switch { display:flex; padding:5px; border-radius:12px; background:#eee; }
  #nequi-home-service-flow .hs-key-switch button { flex:1; min-height:53px; border:0; border-radius:7px; background:transparent; color:#3c303d; font-size:18px; font-weight:700; }
  #nequi-home-service-flow .hs-key-switch button[aria-pressed="true"] { background:#fff; color:#c82a7f; }
  #nequi-home-service-flow .hs-key-card { position:relative; padding:31px 10px 25px; border-bottom:1px solid #dedade; }
  #nequi-home-service-flow .hs-active { width:max-content; margin-bottom:8px; padding:5px 12px; border-radius:20px; background:#eee; color:#342d35; font-size:14px; }
  #nequi-home-service-flow .hs-active::before { content:""; display:inline-block; width:10px; height:10px; margin-right:6px; border-radius:50%; background:#31ce82; }
  #nequi-home-service-flow .hs-key-value { margin-bottom:5px; color:#200020; font-size:19px; }
  #nequi-home-service-flow .hs-key-sub { margin-bottom:6px; font-size:17px; }
  #nequi-home-service-flow .hs-key-date { color:#686168; font-size:14px; }
  #nequi-home-service-flow .hs-key-copy { position:absolute; right:28px; top:52px; border:0; background:transparent; font-size:23px; }
  #nequi-home-service-flow .hs-key-dots { position:absolute; right:4px; top:49px; border:0; background:transparent; font-size:24px; }
  #nequi-home-service-flow .hs-register { position:fixed; left:26px; right:26px; bottom:max(16px,env(safe-area-inset-bottom)); width:calc(100% - 52px); }
  #nequi-home-service-flow .hs-business { min-height:100dvh; overflow:auto; background:#fff; }
  #nequi-home-service-flow .hs-business-hero { padding:74px 21px 20px; background:#eaf5ff; }
  #nequi-home-service-flow .hs-business-brand { display:flex; gap:12px; align-items:center; color:#5b9bec; font-size:31px; line-height:1.12; font-weight:700; }
  #nequi-home-service-flow .hs-business-brand img { width:64px; height:64px; object-fit:contain; }
  #nequi-home-service-flow .hs-business-intro { margin:14px 0 8px; font-size:19px; line-height:1.4; }
  #nequi-home-service-flow .hs-business-carousel { display:flex; gap:16px; overflow:auto; padding:0 20px; margin-top:-2px; scroll-snap-type:x mandatory; }
  #nequi-home-service-flow .hs-business-card { flex:0 0 72%; min-height:355px; padding:15px; border-radius:12px; background:#fff; box-shadow:0 2px 12px #20002018; scroll-snap-align:center; }
  #nequi-home-service-flow .hs-business-art { height:220px; display:grid; place-items:center; overflow:hidden; border-radius:8px; background:linear-gradient(135deg,#d9eafa,#f4edf2); }
  #nequi-home-service-flow .hs-business-art .card-art { width:100px; height:62px; transform:rotate(-12deg); border-radius:8px; background:#54a5df; box-shadow:0 9px 14px #2225; }
  #nequi-home-service-flow .hs-business-card p { margin:12px 0 0; font-size:16px; line-height:1.35; }
  #nequi-home-service-flow .hs-business-dots { display:flex; justify-content:center; gap:10px; margin:16px; }
  #nequi-home-service-flow .hs-business-dots i { width:9px; height:9px; border-radius:50%; background:#ddd; }
  #nequi-home-service-flow .hs-business-dots i.active { background:#5b9bec; }
  #nequi-home-service-flow .hs-business-action { margin:0 23px; width:calc(100% - 46px); }
  #nequi-home-service-flow .hs-wompi { margin:25px 20px; text-align:center; font-size:17px; }
  #nequi-home-service-flow .hs-products { margin:24px 21px; padding-top:20px; border-top:1px solid #ddd; }
  #nequi-home-service-flow .hs-products h2 { color:#375677; font-size:20px; font-weight:500; }
  #nequi-home-service-flow .hs-product-icons { display:flex; justify-content:space-between; gap:10px; }
  #nequi-home-service-flow .hs-product-icons span { width:58px; height:58px; display:grid; place-items:center; border:1px solid #eee; border-radius:12px; font-size:26px; }
  #nequi-home-service-flow .hs-credits { min-height:100dvh; padding:94px 25px 24px; display:flex; flex-direction:column; justify-content:space-between; background:#300029; color:#fff; text-align:center; }
  #nequi-home-service-flow .hs-credits h1 { margin:10px 0 0; font-size:29px; line-height:1.18; }
  #nequi-home-service-flow .hs-credit-art { width:min(100%,370px); height:390px; margin:0 auto; }
  #nequi-home-service-flow .hs-credits p { margin:0 0 20px; font-size:18px; line-height:1.25; }
  #nequi-home-service-flow .hs-credits-footer { display:grid; gap:12px; }
  #nequi-home-service-flow .hs-credits-exit { border:0; background:transparent; color:#d22a8d; font-size:18px; padding:12px; }
  @media (max-height:720px) {
    #nequi-home-service-flow .hs-consent { padding-top:78px; }
    #nequi-home-service-flow .hs-accordions summary { min-height:68px; }
    #nequi-home-service-flow .hs-paypal-sheet { padding-top:60px; }
    #nequi-home-service-flow .hs-wenia-copy h1 { font-size:30px; }
    #nequi-home-service-flow .hs-business-art { height:170px; }
  }
`;

const homeFlowArrow = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 12H5m7 7-7-7 7-7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
let homeFlowLayer = null;
let homeFlowTimer = 0;
let homeBusinessSlide = 0;
let homeKeyTab = "personal";

function installHomeFlowStyles() {
  if (document.getElementById("nequi-home-service-style")) return;
  const style = document.createElement("style");
  style.id = "nequi-home-service-style";
  style.textContent = homeFlowStyle;
  document.head.appendChild(style);
}

function escapeHomeFlowText(value) {
  return String(value || "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function homeAccountPhone() {
  try {
    return String(localStorage.getItem("nequi-pruebas:login-phone") || "").replace(/\D/g, "").slice(0, 10);
  } catch {
    return "";
  }
}

function homeFormatPhone(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 10);
  return digits.length === 10 ? `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}` : digits;
}

function ensureHomeFlowLayer() {
  installHomeFlowStyles();
  if (homeFlowLayer?.isConnected) return homeFlowLayer;
  homeFlowLayer = document.createElement("div");
  homeFlowLayer.id = "nequi-home-service-flow";
  homeFlowLayer.addEventListener("click", handleHomeFlowClick);
  document.body.appendChild(homeFlowLayer);
  document.body.classList.add("nequi-home-flow-open");
  const root = document.getElementById("root");
  if (root) root.inert = true;
  return homeFlowLayer;
}

function closeHomeFlow() {
  window.clearTimeout(homeFlowTimer);
  homeFlowTimer = 0;
  homeFlowLayer?.remove();
  homeFlowLayer = null;
  document.body.classList.remove("nequi-home-flow-open");
  const root = document.getElementById("root");
  if (root) root.inert = false;
}

function showHomeFlowLoader(color, then) {
  const host = ensureHomeFlowLayer();
  const loader = color === "blue"
    ? '<span class="hs-loader-square"></span>'
    : '<span class="hs-square-loader" aria-hidden="true"><i></i><i></i></span>';
  host.innerHTML = `<div class="hs-loading ${color === "blue" ? "hs-loading-blue" : ""}" role="status" aria-label="Cargando">${loader}</div>`;
  window.clearTimeout(homeFlowTimer);
  homeFlowTimer = window.setTimeout(then, 760);
}

function homeBackButton() {
  return `<button type="button" class="hs-back" data-home-action="home" aria-label="Volver">${homeFlowArrow}</button>`;
}

function paypalMarkup() {
  return `
    <div class="hs-paypal-backdrop">
      <section class="hs-paypal-sheet" role="dialog" aria-modal="true" aria-label="PayPal">
        <span class="hs-sheet-handle"></span>
        <button type="button" class="hs-sheet-close" data-home-action="home" aria-label="Cerrar">×</button>
        <img class="hs-paypal-logo" src="/orig/paypal.svg" alt="PayPal">
        <h1>¡Recibe tus dólares en Nequi!</h1>
        <p class="hs-paypal-copy">La tasa de cambio puede variar y la cantidad a traer dependerá de los topes que tengas con Nequi para la venta de divisas.</p>
        <details class="hs-cost"><summary>¿Cuánto te cuesta?</summary><p>La tasa y el monto se confirman antes de cualquier operación. Esta pantalla es demostrativa y no conecta con PayPal.</p></details>
        <label class="hs-terms"><input type="checkbox" checked><span>Aceptas los <a href="#" data-home-action="terms">Términos y Condiciones</a> para traer tu plata de PayPal en Nequi.</span></label>
        <button type="button" class="hs-pink-button" data-home-action="paypal-continue">Continuar</button>
      </section>
    </div>`;
}

function renderConsentMarkup(service) {
  const data = {
    pinbus: {
      logo: "/orig/pinbus.svg", alt: "Pinbus",
      intro: "Compra tus tiquetes en Pinbus y paga con Nequi desde tu saldo disponible.",
      rows: ["Con quién compartes tus datos", "Los datos que vas a compartir", "Finalidad de tus datos", "Conoce tus derechos", "Canales de atención"],
    },
    wom: {
      logo: "/orig/wom.svg", alt: "WOM",
      intro: "¡Paga tus facturas de Wom!<br>Pagando desde tu Disponible.",
      rows: ["Con quién compartes tus datos", "Los datos que vas a compartir", "Finalidad de tus datos", "Conoce tus derechos", "Canales de atención"],
    },
    tigo: {
      logo: "/orig/tigo.png", alt: "Tigo Movistar",
      intro: "Encuentra facturas, recargas y paquetes para tu casa o teléfono sin enredos.<br>Pagando desde tu Disponible.",
      rows: ["Con quién compartes tus datos", "Los datos que vas a compartir", "Finalidad de tus datos", "Conoce tus derechos"],
    },
  }[service];
  const accordions = data.rows.map((row) => `<details><summary>${row}</summary><p>Esta vista es parte del simulador. No se envían datos personales a ${data.alt}.</p></details>`).join("");
  return `
    <main class="hs-page hs-consent">
      ${homeBackButton()}
      ${service === "tigo"
        ? `<div class="hs-tigo-brand"><img src="${data.logo}" alt="${data.alt}"></div>`
        : `<img class="hs-brand-logo" src="${data.logo}" alt="${data.alt}">`}
      <p class="hs-consent-intro">${data.intro}</p>
      <p class="hs-consent-highlight">Comparte de forma transparente y segura tu información.</p>
      <section class="hs-accordions">${accordions}</section>
      <footer class="hs-consent-footer">
        <button type="button" class="hs-pink-button" data-home-action="consent-authorize">Autorizar</button>
        <button type="button" class="hs-outline-button" data-home-action="consent-reject">Rechazar</button>
      </footer>
    </main>`;
}

function renderWeniaMarkup(slide = 0) {
  const first = slide === 0;
  return `
    <main class="hs-page hs-wenia">
      <section class="hs-wenia-hero">
        ${homeBackButton()}
        <div class="hs-wenia-orbit"></div>
        <span class="hs-wenia-badge" style="left:13%;top:35%">N</span>
        <span class="hs-wenia-badge blue" style="right:14%;top:18%">W</span>
        <span class="hs-wenia-badge" style="left:15%;bottom:13%">N</span>
        <span class="hs-wenia-badge blue" style="right:15%;bottom:13%">W</span>
        <div class="hs-phone">
          <div class="hs-phone-top">12:30　●●●</div>
          <div class="hs-phone-brand"><img src="/orig/wenia.svg" alt="Wenia" width="55"></div>
          ${first
            ? `<div class="hs-phone-balance">Tu saldo es　 USDW<strong>190,00</strong></div><div class="hs-phone-row">Precio del mercado<br>Compra　$3.707,30　 Venta　$3.674,55</div>`
            : `<div class="hs-phone-row">Comprar USDW<br>Pesos colombianos　$100.000</div><div class="hs-phone-row">Dólares digitales　$27,67</div><div class="hs-phone-row">Saldo disponible en Nequi　$450.050</div>`}
        </div>
        ${!first ? `<div class="hs-wenia-coins"><span class="hs-coin">$</span><span class="hs-coin blue">◎</span></div>` : ""}
      </section>
      <section class="hs-wenia-copy">
        <h1>${first ? "Accede a dólares digitales con Nequi y Wenia" : "Compra y vende dólares digitales fácilmente"}</h1>
        <p>${first ? "El dólar digital es un activo digital estable, con un valor equivalente al dólar estadounidense." : "Hazlo de manera sencilla desde la app y accede a los servicios que Wenia ofrece."}</p>
      </section>
      <div class="hs-wenia-controls">
        <div class="hs-wenia-dots"><i class="${first ? "active" : ""}"></i><i class="${first ? "" : "active"}"></i></div>
        <button type="button" class="hs-next" data-home-action="wenia-next" aria-label="${first ? "Siguiente" : "Terminar"}">→</button>
      </div>
    </main>`;
}

function renderBrebMarkup(tab = "personal") {
  const phone = homeAccountPhone();
  const formatted = homeFormatPhone(phone);
  const keys = tab === "personal" && phone.length === 10
      ? `<article class="hs-key-card"><div class="hs-active">Activa</div><div class="hs-key-value">${escapeHomeFlowText(formatted)}</div><div class="hs-key-sub">Tu Nequi</div><div class="hs-key-date">Cuenta asociada a este Nequi</div><button class="hs-key-copy" type="button" data-home-action="copy-key" data-key="${escapeHomeFlowText(phone)}" aria-label="Copiar llave">▢</button><button class="hs-key-dots" type="button" aria-label="Más opciones">⋮</button></article>
       <article class="hs-key-card"><div class="hs-active">Activa</div><div class="hs-key-value">@${escapeHomeFlowText(phone)}</div><div class="hs-key-sub">Usuario sugerido Nequi</div><div class="hs-key-date">Cuenta asociada a este Nequi</div><button class="hs-key-copy" type="button" data-home-action="copy-key" data-key="@${escapeHomeFlowText(phone)}" aria-label="Copiar llave">▢</button><button class="hs-key-dots" type="button" aria-label="Más opciones">⋮</button></article>`
    : tab === "personal"
      ? `<p class="hs-key-date">Inicia sesión con tu número Nequi para ver las llaves asociadas.</p>`
      : `<p class="hs-key-date">No hay llaves de negocio asociadas a esta cuenta.</p>`;
  return `
    <main class="hs-page hs-key-page">
      ${homeBackButton()}
      <div class="hs-key-brand"><img src="/orig/bre_b.svg" alt="Bre-B"></div>
      <h1 class="hs-key-title">Envía plata al instante</h1>
      <nav class="hs-key-tabs">
        <button type="button" aria-current="page"><img src="/orig/key.svg" alt=""><span>Envía<br>con llaves</span></button>
        <button type="button" data-home-action="breb-qr"><img src="/orig/qr_scanner.svg" alt=""><span>Código QR</span></button>
        <button type="button" data-home-action="breb-movements"><img src="/orig/movements.svg" alt=""><span>Tus movimientos</span></button>
      </nav>
      <h2 class="hs-key-section-title">Administra tus llaves</h2>
      <div class="hs-key-switch">
        <button type="button" data-home-action="key-personal" aria-pressed="${tab === "personal"}">Personales</button>
        <button type="button" data-home-action="key-business" aria-pressed="${tab === "business"}">Negocio</button>
      </div>
      ${keys}
      <button type="button" class="hs-pink-button hs-register" aria-label="Registrar llaves">Registrar llaves</button>
    </main>`;
}

function renderBusinessMarkup() {
  const captions = [
    "Recibe pagos con tarjetas débito y crédito ¡No necesitas datáfono!",
    "Haz tus ventas y cobra a través de un link de pago.",
    "Consulta tus movimientos y administra tu negocio.",
  ];
  const caption = captions[homeBusinessSlide % captions.length];
  return `
    <main class="hs-page hs-business">
      <section class="hs-business-hero">
        ${homeBackButton()}
        <div class="hs-business-brand"><img src="/orig/ic_mi_negocio.svg" alt=""><span>Nueva app Nequi<br>Negocios</span></div>
        <p class="hs-business-intro">¡Úsala, cobra sin complicaciones y vende más!</p>
      </section>
      <section class="hs-business-carousel" aria-label="Servicios de Nequi Negocios">
        <article class="hs-business-card"><div class="hs-business-art"><div class="card-art"></div></div><p>${caption}</p></article>
      </section>
      <div class="hs-business-dots"><i class="${homeBusinessSlide === 0 ? "active" : ""}"></i><i class="${homeBusinessSlide === 1 ? "active" : ""}"></i><i class="${homeBusinessSlide === 2 ? "active" : ""}"></i></div>
      <button type="button" class="hs-blue-button hs-business-action" data-home-action="business-more">Conocer Más</button>
      <p class="hs-wompi">Una app creada en alianza con <strong>◀ Wompi</strong></p>
      <section class="hs-products"><h2>Otros productos y servicios</h2><p>Te damos herramientas para gestionar tu Negocio</p><div class="hs-product-icons"><span>▣</span><span>▦</span><span>◁</span><span>＋</span></div></section>
    </main>`;
}

function renderCreditsMarkup() {
  return `
    <main class="hs-page hs-credits">
      ${homeBackButton()}
      <h1>¡Estás a punto de solicitar<br>un crédito con Nequi!</h1>
      <svg class="hs-credit-art" viewBox="0 0 360 390" role="img" aria-label="Ilustración de crédito Nequi">
        <path d="M64 38C82 8 124 11 147 24c22-29 68-14 83 10 35-4 58 23 55 53 32 20 36 63 13 88 7 38-19 68-53 70-17 28-55 33-79 13-28 19-65 10-79-17-36 4-57-24-48-55-25-24-18-64 10-82-5-24 1-49 15-66Z" fill="#df0085"/>
        <path d="M144 112c34-28 80-25 108 1m-114 18c-21 35-16 79 13 105m109-111c24 37 18 80-7 109" fill="none" stroke="#fff" stroke-width="2"/>
        <text x="180" y="195" text-anchor="middle" fill="#fff" font-size="105" font-family="Arial">$</text>
        <path d="M42 304c39-24 74-38 109-30l26 18-22 18-26-12-37 30m226-24c-34-23-71-37-107-30l-25 18 22 18 26-12 37 30" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
        <rect x="140" y="270" width="82" height="62" rx="15" fill="#200020" stroke="#fff" stroke-width="3"/><rect x="150" y="280" width="62" height="42" rx="7" fill="#ed0085" stroke="#fff" stroke-width="2"/><text x="181" y="311" text-anchor="middle" fill="#fff" font-size="34" font-weight="700" font-family="Arial">N</text>
      </svg>
      <p>Ten en cuenta que debes disponer del tiempo necesario para la solicitud y tener tu documento a la mano</p>
      <footer class="hs-credits-footer">
        <button type="button" class="hs-pink-button" data-home-action="credits-continue">Continuar</button>
        <button type="button" class="hs-credits-exit" data-home-action="home">Salir</button>
      </footer>
    </main>`;
}

function renderHomeFlow(action) {
  if (!homeFlowLayer?.isConnected) return;
  if (action === "paypal") homeFlowLayer.innerHTML = paypalMarkup();
  else if (action === "wenia") homeFlowLayer.innerHTML = renderWeniaMarkup(0);
  else if (action === "pinbus" || action === "wom" || action === "tigo") homeFlowLayer.innerHTML = renderConsentMarkup(action);
  else if (action === "breb") homeFlowLayer.innerHTML = renderBrebMarkup("personal");
  else if (action === "business") homeFlowLayer.innerHTML = renderBusinessMarkup();
  else if (action === "credits") homeFlowLayer.innerHTML = renderCreditsMarkup();
}

function routeHomeService(path) {
  closeHomeFlow();
  if (!path) return;
  try {
    window.history.pushState({}, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  } catch {}
}

function handleHomeFlowClick(event) {
  const button = event.target.closest?.("[data-home-action]");
  if (!button) return;
  const action = button.dataset.homeAction;
  event.preventDefault();
  if (action !== "terms") event.stopPropagation();
  if (action === "home") closeHomeFlow();
  else if (action === "paypal-continue" || action === "consent-authorize" || action === "consent-reject" || action === "credits-continue") {
    showHomeFlowLoader("pink", closeHomeFlow);
  } else if (action === "wenia-next") {
    if (homeFlowLayer.querySelector(".hs-wenia-dots i.active")?.nextElementSibling) {
      homeFlowLayer.innerHTML = renderWeniaMarkup(1);
    } else {
      showHomeFlowLoader("pink", closeHomeFlow);
    }
  } else if (action === "business-more") {
    homeBusinessSlide = (homeBusinessSlide + 1) % 3;
    homeFlowLayer.innerHTML = renderBusinessMarkup();
  } else if (action === "key-personal" || action === "key-business") {
    homeKeyTab = action === "key-business" ? "business" : "personal";
    homeFlowLayer.innerHTML = renderBrebMarkup(homeKeyTab);
  } else if (action === "breb-qr") routeHomeService("/escanear");
  else if (action === "breb-movements") closeHomeFlow();
  else if (action === "copy-key") {
    navigator.clipboard?.writeText(button.dataset.key || "").catch(() => {});
  }
  else if (action === "terms") {
    button.closest(".hs-terms")?.querySelector("input")?.click();
  }
}

function homeActionForTile(tile) {
  const raw = `${tile?.dataset?.testid || ""} ${tile?.innerText || tile?.textContent || ""}`;
  const label = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/paypal/.test(label)) return "paypal";
  if (/wenia/.test(label)) return "wenia";
  if (/pinbus/.test(label)) return "pinbus";
  if (/\bwom\b/.test(label)) return "wom";
  if (/bre[\s-]?b|llaves/.test(label)) return "breb";
  if (/tigo|movistar/.test(label)) return "tigo";
  if (/negocios|mi negocio|tu nequi/.test(label)) return "business";
  if (/creditos/.test(label)) return "credits";
  if (/tarjeta/.test(label)) return "card";
  return "";
}

function handleHomeTile(event, tile) {
  const action = homeActionForTile(tile);
  if (!action) return false;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation?.();
  if (action === "card") return true;
  if (action === "business") homeBusinessSlide = 0;
  if (action === "breb") homeKeyTab = "personal";
  showHomeFlowLoader(action === "business" ? "blue" : "pink", () => renderHomeFlow(action));
  return true;
}

window.nequiHomeServiceFlows = { handleHomeTile, homeActionForTile };
