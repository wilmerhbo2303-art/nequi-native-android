const scannerCallback = "ee=O.useCallback(ye=>{q(),S(ye),T(lm(ye,he.current))},[q])";
const bridgedCallback =
  'ee=(window.__nequiQrDeliver=O.useCallback(ye=>{q();const qrResult=lm(ye,he.current);const qrEvent=new CustomEvent("nequi-pruebas:qr-decodificado",{cancelable:true,detail:{payload:ye,result:qrResult}});const shouldContinue=window.dispatchEvent(qrEvent);if(shouldContinue){S(ye);T(qrResult)}},[q]))';
const defaultScannerReader = "const lt=new J2;";
const enhancedScannerReader =
  "const lt=new J2(new Map([[3,!0]]),{delayBetweenScanAttempts:120,delayBetweenScanSuccess:400});";
const defaultImageReader = "new J2().decodeFromImageUrl(ke)";
const enhancedImageReader = "new J2(new Map([[3,!0]])).decodeFromImageUrl(ke)";
const defaultImageFailure = 'catch{B("No encontramos un código QR en esa imagen.")}';
const enhancedImageFailure =
  'catch{try{const qrPayload=await window.__nequiDecodeQrImage(ye);if(!qrPayload)throw new Error("QR no encontrado");ee(qrPayload)}catch{B("No encontramos un código QR en esa imagen.")}}';
const defaultCameraConstraints = 'getUserMedia({video:{facingMode:"environment"},audio:!1})';
const enhancedCameraConstraints =
  'getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30},focusMode:{ideal:"continuous"}},audio:!1})';

function replaceExactlyOnce(source, original, replacement, error) {
  const first = source.indexOf(original);
  if (first < 0 || source.indexOf(original, first + original.length) >= 0) {
    throw new Error(error);
  }
  return `${source.slice(0, first)}${replacement}${source.slice(first + original.length)}`;
}

export function bridgeQrDecoderSource(source) {
  if (typeof source !== "string") throw new TypeError("El lector QR no devolvió código válido.");
  let bridged = replaceExactlyOnce(
    source,
    scannerCallback,
    bridgedCallback,
    "No encontramos el punto de lectura QR esperado en la app.",
  );
  bridged = replaceExactlyOnce(
    bridged,
    defaultScannerReader,
    enhancedScannerReader,
    "No encontramos el lector QR esperado en la app.",
  );
  bridged = replaceExactlyOnce(
    bridged,
    defaultImageReader,
    enhancedImageReader,
    "No encontramos el lector de imágenes QR esperado en la app.",
  );
  bridged = replaceExactlyOnce(
    bridged,
    defaultImageFailure,
    enhancedImageFailure,
    "No encontramos el manejo de errores para imágenes QR esperado en la app.",
  );
  return replaceExactlyOnce(
    bridged,
    defaultCameraConstraints,
    enhancedCameraConstraints,
    "No encontramos la configuración de cámara esperada en la app.",
  );
}

export async function importQrBridgedApp() {
  const response = await fetch("/assets/index-DyV2NrnU.js", {
    credentials: "same-origin",
  });
  if (!response.ok) throw new Error("No se pudo cargar el lector QR.");

  const source = await response.text();
  const bridgedSource = bridgeQrDecoderSource(source);
  const moduleUrl = URL.createObjectURL(new Blob([bridgedSource], { type: "text/javascript" }));
  try {
    await import(moduleUrl);
  } finally {
    URL.revokeObjectURL(moduleUrl);
  }
}
