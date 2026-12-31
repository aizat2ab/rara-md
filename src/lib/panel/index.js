// RARA AI - MULTI DEVICE, AIZAT, MADE IN INDONESIA
// src/lib/panel/ — PUSAT KONFIGURASI PANEL PTERODACTYL (v1-v100)
// Semua set/get PTLA (application key) & PTLC (client key) + domain ada di sini.
//
// Sumber nilai (urutan prioritas):
//   1. Override store: src/database/panel/ptero-panels.json (set via .setpanel, highest priority)
//   2. File config: src/lib/panel/config.js (PANELS — daftar domain v1-v100, edit di situ)
//   3. Legacy: misc.json via apikey.js (ptero_serverN_domain/apikey/capikey)
//
// config.js memanggil applyPteroOverrides() saat startup → config.pterodactyl
// sudah termasuk override, jadi plugin lama tetap jalan tanpa perubahan.

import fs from "fs";
import path from "path";

export const MAX_PANELS = 100;
let STORE_PATH = path.join(process.cwd(), "src/database/panel/ptero-panels.json");
// seam test-only: redirect file store biar suite gak nyentuh store asli
export function _setPanelStoreForTest(p) { STORE_PATH = p; }
const VALID_FIELDS = ["domain", "apikey", "capikey", "egg", "nestid", "location"];

// ── store JSON ──
function ensureStore() {
  const dir = path.dirname(STORE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (!fs.existsSync(STORE_PATH)) fs.writeFileSync(STORE_PATH, "{}", { encoding: "utf8", mode: 0o600 });
  else fs.chmodSync(STORE_PATH, 0o600);
}

function loadStore() {
  ensureStore();
  try {
    const data = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new SyntaxError("invalid store shape");
    return data;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Store konfigurasi panel rusak (${STORE_PATH}); data lama tidak ditimpa.`);
    }
    throw error;
  }
}

function saveStore(data) {
  ensureStore();
  const tmpPath = `${STORE_PATH}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: "utf8", mode: 0o600 });
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (error) {
    try { fs.rmSync(tmpPath, { force: true }); } catch {}
    throw error;
  }
}

// ── validasi ──
export function isValidPanelNum(n) {
  if (!/^\d{1,3}$/.test(String(n ?? "").trim())) return false;
  const num = Number(n);
  return Number.isInteger(num) && num >= 1 && num <= MAX_PANELS;
}

export function normalizePanelDomain(value) {
  const input = String(value || "").trim();
  if (!input || input.length > 2048 || /\s/.test(input)) {
    throw new Error("Domain panel wajib berupa URL yang valid.");
  }
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new Error("Domain panel harus URL yang valid, contoh: https://panel.example.com");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("Domain panel harus URL http/https tanpa user, password, query, atau fragment.");
  }
  if (/ptl[ac]_/i.test(url.hostname)) {
    throw new Error("Itu API key, bukan domain panel. Masukkan key pada kolom PTLA.");
  }
  return url.toString().replace(/\/+$/, "");
}

function validatePanelField(field, value) {
  if (!VALID_FIELDS.includes(field)) throw new Error("Field tidak valid: " + field);
  const text = String(value ?? "").trim();
  if (!text || text.length > 4096 || /[\u0000-\u001f\u007f]/.test(text)) {
    throw new Error(`${field} wajib diisi dan maksimal 4096 karakter.`);
  }
  if (field === "domain") return normalizePanelDomain(text);
  if (["egg", "nestid", "location"].includes(field) && !/^[1-9]\d{0,9}$/.test(text)) {
    throw new Error(`${field} harus berupa ID angka positif.`);
  }
  if (["apikey", "capikey"].includes(field) && /\s/.test(text)) {
    throw new Error(`${field} tidak boleh mengandung spasi.`);
  }
  if (field === "apikey" && !/^ptla_[A-Za-z0-9_-]+$/.test(text)) {
    throw new Error("PTLA harus memakai format key Pterodactyl ptla_...");
  }
  if (field === "capikey" && !/^ptlc_[A-Za-z0-9_-]+$/.test(text)) {
    throw new Error("PTLC harus memakai format key Pterodactyl ptlc_...");
  }
  return text;
}

// ── setters used by .setpanel and .server ──
export function setPanelConfig(panelNum, fields) {
  if (!isValidPanelNum(panelNum)) return { success: false, error: "Slot panel harus v1 sampai v100" };
  if (!fields || typeof fields !== "object" || Array.isArray(fields) || !Object.keys(fields).length) {
    return { success: false, error: "Konfigurasi panel kosong atau tidak valid." };
  }
  let validated;
  try {
    validated = Object.fromEntries(
      Object.entries(fields).map(([field, value]) => [field, validatePanelField(field, value)]),
    );
  } catch (error) {
    return { success: false, error: error.message };
  }
  const store = loadStore();
  const key = "server" + parseInt(panelNum, 10);
  if (!store[key] || typeof store[key] !== "object") store[key] = {};
  Object.assign(store[key], validated);
  saveStore(store);
  return { success: true, fields: validated };
}

export function setPanelField(panelNum, field, value) {
  return setPanelConfig(panelNum, { [field]: value });
}

export function clearPanelField(panelNum, field) {
  if (!isValidPanelNum(panelNum)) return { success: false, error: "Slot panel harus v1 sampai v100" };
  if (!VALID_FIELDS.includes(field)) return { success: false, error: "Field tidak valid: " + field };
  const store = loadStore();
  const key = "server" + parseInt(panelNum, 10);
  if (store[key]) {
    delete store[key][field];
    if (!Object.keys(store[key]).length) delete store[key];
  }
  saveStore(store);
  return { success: true };
}

// ── sugar: PTLA (application) & PTLC (client) ──
export function setPtla(panelNum, key) { return setPanelField(panelNum, "apikey", key); }
export function setPtlc(panelNum, key) { return setPanelField(panelNum, "capikey", key); }

// ── getter: resolve slot lengkap (override + default) ──
export function getPanel(panelNum) {
  if (!isValidPanelNum(panelNum)) return null;
  const num = parseInt(panelNum, 10);
  const key = "server" + num;
  const override = loadStore()[key] || {};
  // default dari config.pterodactyl (import dinamis → hindari circular saat config.js init)
  // config.pterodactyl sudah di-merge override saat startup, jadi cukup baca config.
  // eslint-disable-next-line no-undef
  let def = {};
  try {
    // resolve via globalThis untuk aman dari circular import (config di-set oleh loader)
    def = (globalThis.__NOVA_PTERO_CONFIG__ || {})[key] || {};
  } catch {
    def = {};
  }
  return {
    num,
    domain: override.domain || def.domain || null,
    apikey: override.apikey || def.apikey || null,   // PTLA
    capikey: override.capikey || def.capikey || null, // PTLC
    egg: override.egg || def.egg || null,
    nestid: override.nestid || def.nestid || null,
    location: override.location || def.location || null,
  };
}

export function getPtla(panelNum) { return getPanel(panelNum)?.apikey || null; }
export function getPtlc(panelNum) { return getPanel(panelNum)?.capikey || null; }

export async function testPanelConnection(panelNum, { fetchImpl = globalThis.fetch, timeoutMs = 10000 } = {}) {
  const panel = getPanel(panelNum);
  if (!panel?.domain || !panel?.apikey) {
    return { ok: false, error: "Panel ini belum memiliki domain dan PTLA." };
  }
  let domain;
  try {
    domain = normalizePanelDomain(panel.domain);
  } catch {
    return { ok: false, error: "Domain panel tidak valid. Periksa konfigurasi domain." };
  }
  if (typeof fetchImpl !== "function") return { ok: false, error: "Fetch tidak tersedia di runtime ini." };

  try {
    const response = await fetchImpl(`${domain}/api/application/servers?per_page=1`, {
      headers: {
        Authorization: `Bearer ${panel.apikey}`,
        Accept: "Application/vnd.pterodactyl.v1+json",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status === 401) return { ok: false, error: "PTLA salah atau sudah dicabut (HTTP 401)." };
    if (response.status === 403) return { ok: false, error: "PTLA valid, tetapi tidak memiliki izin Application API (HTTP 403)." };
    if (!response.ok) return { ok: false, error: `Panel merespons HTTP ${response.status}.` };

    let data;
    try {
      data = await response.json();
    } catch {
      return { ok: false, error: "Respons panel bukan JSON Pterodactyl yang valid." };
    }
    if (!Array.isArray(data?.data)) {
      return { ok: false, error: "Endpoint merespons, tetapi format API Pterodactyl tidak dikenali." };
    }
    return {
      ok: true,
      visibleServers: data.data.length,
      totalServers: Number.isFinite(Number(data?.meta?.pagination?.total))
        ? Number(data.meta.pagination.total)
        : null,
    };
  } catch (error) {
    return {
      ok: false,
      error: error?.name === "TimeoutError" || error?.name === "AbortError"
        ? `Panel tidak merespons dalam ${Math.round(timeoutMs / 1000)} detik.`
        : "Tidak dapat menghubungi panel. Periksa domain, DNS, TLS, dan koneksi server.",
    };
  }
}

// daftar slot terkonfigurasi: ["v1", "v50", ...]
export function listPanels() {
  const out = [];
  const overrides = loadStore();
  // register config global (di-set config.js saat startup)
  const defaults = globalThis.__NOVA_PTERO_CONFIG__ || {};
  for (let i = 1; i <= MAX_PANELS; i++) {
    const key = "server" + i;
    const cfg = { ...(defaults[key] || {}), ...(overrides[key] || {}) };
    if (cfg?.domain && cfg?.apikey) out.push("v" + i);
  }
  return out;
}

// ── merge override ke object pterodactyl (dipanggil config.js saat assemble) ──
export function applyPteroOverrides(pteroConfig) {
  if (!pteroConfig || typeof pteroConfig !== "object") return pteroConfig;
  // register ke global untuk getPanel()/listPanels()
  globalThis.__NOVA_PTERO_CONFIG__ = pteroConfig;
  const store = loadStore();
  for (const [key, fields] of Object.entries(store)) {
    if (!pteroConfig[key] || typeof pteroConfig[key] !== "object") continue;
    for (const [field, value] of Object.entries(fields)) {
      if (typeof value === "string") pteroConfig[key][field] = value;
    }
  }
  return pteroConfig;
}
