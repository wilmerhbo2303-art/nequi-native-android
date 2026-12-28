const CONTACTS_PATH = "/api/test/contacts";
const KEY_PHONE_PLACEHOLDER = "3000000000";
const BANKS = [
  "Bancolombia",
  "Nequi",
  "Davivienda",
  "DaviPlata",
  "MOVii",
  "Nu",
  "BOLD",
  "Banco de Bogotá",
  "BBVA",
  "Banco de Occidente",
  "Banco Caja Social",
  "Banco Agrario",
  "Banco Popular",
  "Scotiabank Colpatria",
  "Banco AV Villas",
  "Banco Falabella",
  "Banco Pichincha",
  "Bancoomeva",
  "Finandina",
];

export function resolveRecipientBank(selected, custom = "") {
  const value = String(selected || "").trim();
  return value === "__other__" ? String(custom || "").trim() : value;
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  const contactCache = new Map();
  const nativeFetch = window.fetch.bind(window);
  let editingContactId = "";
  let syntheticPhone = false;

  function contactType(contact) {
    return contact?.type || (contact?.key ? "key" : contact?.accountNumber ? "bank" : "nequi");
  }

  function rememberContacts(value) {
    const records = Array.isArray(value) ? value : value && typeof value === "object" ? [value] : [];
    for (const contact of records) {
      if (!contact?.id) continue;
      if (contactType(contact) === "key" && contact.bank) contactCache.set(contact.id, contact);
      else contactCache.delete(contact.id);
    }
    renderContactBankLabels();
  }

  function bankFieldValue(field) {
    if (!field) return "";
    return resolveRecipientBank(
      field.querySelector('[data-testid="input-contacto-banco-llave"]')?.value,
      field.querySelector('[data-testid="input-contacto-banco-otro"]')?.value,
    );
  }

  function applyBankToPicker(field, bank) {
    if (!field || !bank) return;
    const select = field.querySelector('[data-testid="input-contacto-banco-llave"]');
    const other = field.querySelector('[data-testid="input-contacto-banco-otro"]');
    if (!select || !other) return;
    const isListed = [...select.options].some((option) => option.value === bank);
    select.value = isListed ? bank : "__other__";
    other.value = isListed ? "" : bank;
    other.hidden = isListed;
  }

  function setControlledPhone(input, value) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(input, value);
    input.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      inputType: "insertReplacementText",
      data: value,
    }));
    const propsKey = Object.keys(input).find((key) => key.startsWith("__reactProps$"));
    input[propsKey]?.onChange?.({ target: input, currentTarget: input });
  }

  async function loadEditingContact(sheet, field) {
    if (!editingContactId || !field) return;
    const cached = contactCache.get(editingContactId);
    if (cached?.bank) {
      applyBankToPicker(field, cached.bank);
      sheet.dataset.brebBankLoading = editingContactId;
      return;
    }
    if (sheet.dataset.brebBankLoading === editingContactId) return;
    sheet.dataset.brebBankLoading = editingContactId;
    try {
      const response = await nativeFetch(CONTACTS_PATH, {
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        cache: "no-store",
      });
      if (!response.ok) return;
      const contacts = await response.json();
      rememberContacts(contacts);
      const contact = (Array.isArray(contacts) ? contacts : []).find((item) => item.id === editingContactId);
      if (contact?.bank && sheet.isConnected && field.isConnected) applyBankToPicker(field, contact.bank);
    } catch {
      // Keep the form usable; the user can choose the bank again.
    }
  }

  function createBankPicker() {
    const field = document.createElement("div");
    field.dataset.brebKeyBankField = "true";
    field.style.cssText = "margin:8px 16px 0;padding:10px 16px;border-radius:8px;background:#fcf7fb;color:#200020";

    const label = document.createElement("label");
    label.htmlFor = "input-contacto-banco-llave";
    label.textContent = "Banco de la llave";
    label.style.cssText = "display:block;margin-bottom:4px;color:#da0081;font-size:12px";

    const select = document.createElement("select");
    select.id = "input-contacto-banco-llave";
    select.dataset.testid = "input-contacto-banco-llave";
    select.setAttribute("data-testid", "input-contacto-banco-llave");
    select.setAttribute("aria-label", "Banco de la llave");
    select.required = true;
    select.style.cssText = "display:block;width:100%;height:42px;border:0;background:transparent;color:#200020;font:16px Manrope,Arial,sans-serif;outline:none";

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Elige el banco";
    select.append(placeholder);
    for (const bank of BANKS) {
      const option = document.createElement("option");
      option.value = bank;
      option.textContent = bank;
      select.append(option);
    }
    const otherOption = document.createElement("option");
    otherOption.value = "__other__";
    otherOption.textContent = "Otro";
    select.append(otherOption);

    const other = document.createElement("input");
    other.type = "text";
    other.placeholder = "Escribe el nombre del banco";
    other.setAttribute("aria-label", "Nombre de otro banco");
    other.setAttribute("data-testid", "input-contacto-banco-otro");
    other.maxLength = 80;
    other.hidden = true;
    other.style.cssText = "display:block;width:100%;height:42px;margin-top:6px;padding:0 8px;border:1px solid #d7cdd6;border-radius:6px;background:#fff;color:#200020;font:16px Manrope,Arial,sans-serif";

    const hint = document.createElement("p");
    hint.textContent = "Se mostrará en el comprobante del envío.";
    hint.style.cssText = "margin:3px 0 0;color:#616161;font-size:12px";

    const error = document.createElement("p");
    error.hidden = true;
    error.dataset.brebBankError = "true";
    error.style.cssText = "margin:5px 0 0;color:#ec1350;font-size:12px";

    select.addEventListener("change", () => {
      other.hidden = select.value !== "__other__";
      error.hidden = true;
      if (!other.hidden) other.focus();
    });
    other.addEventListener("input", () => { error.hidden = true; });
    field.append(label, select, other, hint, error);
    return field;
  }

  function syncContactEditor() {
    const sheet = document.querySelector('[data-testid="sheet-contacto"]');
    if (!sheet) {
      syntheticPhone = false;
      return;
    }

    const keyInput = sheet.querySelector('[data-testid="input-contacto-llave"]');
    const phoneInput = sheet.querySelector('[data-testid="input-contacto-cel"]');
    let field = sheet.querySelector("[data-breb-key-bank-field]");
    if (!field) {
      field = createBankPicker();
      const saveButton = sheet.querySelector('[data-testid="button-guardar-contacto"]');
      if (saveButton) saveButton.before(field);
    }

    const isKeyContact = Boolean(keyInput);
    field.hidden = !isKeyContact;
    const phoneWrapper = phoneInput?.closest("div.mx-4.mt-2");
    if (phoneWrapper) phoneWrapper.hidden = isKeyContact;

    if (!isKeyContact) {
      if (syntheticPhone && phoneInput?.value === KEY_PHONE_PLACEHOLDER) {
        setControlledPhone(phoneInput, "");
      }
      syntheticPhone = false;
      return;
    }

    if (phoneInput && !/^3\d{9}$/.test(phoneInput.value.replace(/\D/g, ""))) {
      syntheticPhone = true;
      setControlledPhone(phoneInput, KEY_PHONE_PLACEHOLDER);
    }
    if (editingContactId) void loadEditingContact(sheet, field);
  }

  function renderContactBankLabels() {
    for (const row of document.querySelectorAll('[data-testid^="fila-contacto-"]')) {
      const testId = row.getAttribute("data-testid") || "";
      const contact = contactCache.get(testId.slice("fila-contacto-".length));
      const content = row.querySelector(".min-w-0.flex-1");
      if (!content) continue;
      let label = content.querySelector("[data-key-recipient-bank]");
      if (!contact?.bank) {
        label?.remove();
        continue;
      }
      if (!label) {
        label = document.createElement("p");
        label.dataset.keyRecipientBank = "true";
        label.style.cssText = "color:#616161;font-size:12px;line-height:16px";
        content.append(label);
      }
      label.textContent = `Banco: ${contact.bank}`;
      if (!contact.phone) {
        const phoneLine = [...content.children].find((child) => child.textContent?.includes("· Llaves"));
        if (phoneLine) phoneLine.textContent = "Llaves";
      }
    }
  }

  function isContactsUrl(input) {
    try {
      const pathname = new URL(input instanceof Request ? input.url : String(input), location.href).pathname;
      return pathname === CONTACTS_PATH || pathname.startsWith(`${CONTACTS_PATH}/`);
    } catch {
      return false;
    }
  }

  function updateContactPayload(input, init, method) {
    const rawBody = init?.body;
    if (typeof rawBody !== "string") return init;
    let payload;
    try { payload = JSON.parse(rawBody); } catch { return init; }
    const contact = payload.data && typeof payload.data === "object" ? payload.data : payload;
    if (contact.type !== "key") return init;

    const field = document.querySelector("[data-breb-key-bank-field]");
    const bank = bankFieldValue(field) || String(contact.bank || "").trim();
    if (bank) contact.bank = bank;
    if (syntheticPhone && contact.phone === KEY_PHONE_PLACEHOLDER) contact.phone = "";
    if (payload.data && typeof payload.data === "object") payload.data = contact;
    else payload = contact;
    return { ...init, method, body: JSON.stringify(payload) };
  }

  const wrappedFetch = async (input, init = {}) => {
    const method = String(init.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
    const contactsRequest = isContactsUrl(input);
    let nextInit = init;
    if (contactsRequest && ["POST", "PUT", "PATCH"].includes(method)) {
      if (typeof init.body === "string") {
        nextInit = updateContactPayload(input, init, method);
      } else if (input instanceof Request) {
        try {
          const body = await input.clone().text();
          nextInit = updateContactPayload(input, { ...init, body }, method);
        } catch {}
      }
    }

    const response = await nativeFetch(input, nextInit);
    if (contactsRequest && response.ok) {
      if (method === "DELETE") {
        const id = new URL(input instanceof Request ? input.url : String(input), location.href).pathname.slice(`${CONTACTS_PATH}/`.length);
        contactCache.delete(id);
        renderContactBankLabels();
      } else {
        response.clone().json().then(rememberContacts).catch(() => {});
      }
    }
    return response;
  };
  window.fetch = wrappedFetch;

  document.addEventListener("click", (event) => {
    const editButton = event.target.closest?.('[data-testid^="button-editar-"]');
    if (editButton) {
      editingContactId = (editButton.getAttribute("data-testid") || "").slice("button-editar-".length);
      return;
    }
    if (event.target.closest?.('[data-testid="button-agregar-contacto"]')) {
      editingContactId = "";
      syntheticPhone = false;
      return;
    }

    const saveButton = event.target.closest?.('[data-testid="button-guardar-contacto"]');
    if (!saveButton) {
      if (event.target.closest?.('[data-testid="button-cancelar-contacto"]')) {
        editingContactId = "";
        syntheticPhone = false;
      }
      return;
    }

    syncContactEditor();
    const sheet = saveButton.closest('[data-testid="sheet-contacto"]');
    if (!sheet?.querySelector('[data-testid="input-contacto-llave"]')) return;
    const field = sheet.querySelector("[data-breb-key-bank-field]");
    const bank = bankFieldValue(field);
    if (bank) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const error = field?.querySelector("[data-breb-bank-error]");
    if (error) {
      error.textContent = field.querySelector('[data-testid="input-contacto-banco-llave"]')?.value === "__other__"
        ? "Escribe el nombre del banco."
        : "Elige el banco de la llave.";
      error.hidden = false;
    }
  }, true);

  document.addEventListener("input", (event) => {
    if (event.isTrusted && event.target.matches?.('[data-testid="input-contacto-cel"]')) {
      syntheticPhone = false;
    }
  }, true);

  const observer = new MutationObserver(() => {
    syncContactEditor();
    renderContactBankLabels();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  syncContactEditor();
}
