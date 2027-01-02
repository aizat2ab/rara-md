// RARA AI - MULTI DEVICE, AIZAT, MADE IN INDONESIA
// rara-ai-session.js — SESSION PERCAKAPAN AI TERPADU (satu sistem buat semua fitur AI)
//
// Keluarga session (key = "<family>:<sender>"):
//   satuan:<sender>   → fitur AI satuan (.llamav2, .deepseek, .qwen3, .blackboxv2, dll)
//   provider:<sender> → fitur multi-provider (.openai, .grok, .claude, .gemini, dll)
//   agent:<sender>    → obrolan pribadi .raraai
//   agent:<chat>::<sender> → histori grup per chat dan user; .raraai + aichat berbagi hanya di scope yang sama
//
// - Persist di src/database/ai/ai-sessions.json → inget percakapan walau bot restart
// - Idle 30 menit → sesi kedaluwarsa otomatis (mulai baru)
// - Max 24 pesan (12 giliran user+AI) — cukup buat konteks nyambung

import fs from "node:fs";
import path from "node:path";
import { containsSensitiveAuthInfo } from "./rara-memory-safety.js";

let DB = "./src/database/ai/ai-sessions.json";
const MAX_HISTORY = 24;
const TTL_MS = 30 * 60 * 1000; // 30 menit

let _cache = null;
let _dirty = false;
let _saveTimer = null;
let _lastPruneAt = 0;
let _pruneKeys = [];
let _pruneIndex = 0;
const PRUNE_INTERVAL_MS = 60 * 1000;
const PRUNE_BATCH_SIZE = 64;

function load() {
  if (_cache) return _cache;
  try { _cache = JSON.parse(fs.readFileSync(DB, "utf8")); } catch { _cache = {}; }
  return _cache;
}

function save() {
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = null;
  try {
    fs.mkdirSync(path.dirname(DB), { recursive: true });
    fs.writeFileSync(DB, JSON.stringify(_cache || {}, null, 2));
    _dirty = false;
  } catch (e) {
    console.log("[ai-session] gagal simpan:", e.message);
  }
}

function scheduleSave() {
  if (!_dirty) {
    _dirty = true;
    _saveTimer = setTimeout(save, 1500); // debounce biar gak spam I/O
  }
}

function isExpiredSession(arr, now) {
  if (!Array.isArray(arr) || !arr.length) return true;
  const last = arr[arr.length - 1];
  return !!last?.ts && now - last.ts > TTL_MS;
}

function pruneExpired(db, key) {
  const now = Date.now();
  let changed = false;
  if (Object.hasOwn(db, key) && isExpiredSession(db[key], now)) {
    delete db[key];
    changed = true;
  }
  if (now - _lastPruneAt >= PRUNE_INTERVAL_MS) {
    _pruneKeys = Object.keys(db);
    _pruneIndex = 0;
    _lastPruneAt = now;
  }
  let scanned = 0;
  while (_pruneIndex < _pruneKeys.length && scanned < PRUNE_BATCH_SIZE) {
    const candidate = _pruneKeys[_pruneIndex++];
    scanned++;
    if (candidate === key || !Object.hasOwn(db, candidate)) continue;
    if (isExpiredSession(db[candidate], now)) {
      delete db[candidate];
      changed = true;
    }
  }
  if (_pruneIndex >= _pruneKeys.length) {
    _pruneKeys = [];
    _pruneIndex = 0;
  }
  if (changed) scheduleSave();
  return changed;
}

function scrubSession(db, key) {
  const arr = db[key];
  if (!Array.isArray(arr)) return false;
  const clean = arr.filter((entry) =>
    entry &&
    (entry.role === "user" || entry.role === "assistant") &&
    typeof entry.content === "string" &&
    !containsSensitiveAuthInfo(entry.content)
  );
  if (clean.length === arr.length) return false;
  db[key] = clean;
  return true;
}

/** Riwayat sesi → [{role:"user"|"assistant", content, ts}] */
export function getSession(key) {
  if (!key) return [];
  const db = load();
  const expired = pruneExpired(db, key);
  const scrubbed = Object.hasOwn(db, key) ? scrubSession(db, key) : false;
  if (scrubbed && !expired) scheduleSave();
  return Array.isArray(db[key]) ? db[key] : [];
}

/** Tambah giliran (user+AI sekaligus, atau sendiri-sendiri via role) */
export function appendTurn(key, userText, aiText) {
  if (!key) return [];
  const db = load();
  const existing = Array.isArray(db[key]) ? db[key] : [];
  if (
    (userText && containsSensitiveAuthInfo(userText)) ||
    (aiText && containsSensitiveAuthInfo(aiText))
  ) return existing;
  if (!Array.isArray(db[key])) db[key] = [];
  const arr = db[key];
  if (userText) {
    arr.push({ role: "user", content: String(userText).slice(0, 800), ts: Date.now() });
  }
  if (aiText) {
    arr.push({ role: "assistant", content: String(aiText).slice(0, 800), ts: Date.now() });
  }
  if (!arr.length) {
    delete db[key];
    return [];
  }
  if (arr.length > MAX_HISTORY) db[key] = arr.slice(-MAX_HISTORY);
  scheduleSave();
  return db[key];
}

/** Hapus 1 sesi */
export function clearSession(key) {
  if (!key) return false;
  const db = load();
  if (db[key]) {
    delete db[key];
    scheduleSave();
    return true;
  }
  return false;
}

/** Hapus semua sesi yang key-nya diawali prefix (mis. "agent:628xxx") */
export function clearSessionPrefix(prefix) {
  const db = load();
  let n = 0;
  for (const k of Object.keys(db)) {
    if (k.startsWith(prefix)) { delete db[k]; n++; }
  }
  if (n) scheduleSave();
  return n;
}

export function agentConversationKey(sender, chat, isGroup = false) {
  if (!sender) return "";
  return isGroup && chat ? `agent:${chat}::${sender}` : `agent:${sender}`;
}

export function clearAgentSessionsForUser(sender) {
  if (!sender) return 0;
  const db = load();
  let removed = 0;
  const directKey = `agent:${sender}`;
  const groupSuffix = `::${sender}`;
  for (const key of Object.keys(db)) {
    if (key === directKey || (key.startsWith("agent:") && key.endsWith(groupSuffix))) {
      delete db[key];
      removed++;
    }
  }
  if (removed) scheduleSave();
  return removed;
}

export function _setSessionPathForTest(filePath) {
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = null;
  DB = String(filePath);
  _cache = null;
  _dirty = false;
  _lastPruneAt = 0;
  _pruneKeys = [];
  _pruneIndex = 0;
}

export function _flushSessionsForTest() {
  if (_dirty) save();
}

/**
 * Lipat riwayat jadi BLOK TEKS buat API berbasis 1 param teks (Haidar/Ikyy/Xemoz GET).
 * @param {string} key
 * @param {Object} opts { userName } — nama user buat label riwayat
 * @returns {string} "" kalau gak ada riwayat
 */
export function foldHistory(key, { userName = "User" } = {}) {
  const hist = getSession(key);
  if (!hist.length) return "";
  const lines = hist.map((h) => (h.role === "user" ? `${userName}: ` : "Kamu: ") + h.content);
  return `Riwayat obrolanmu dengan ${userName} sebelumnya (terbaru di bawah — pakai sebagai konteks, jangan ulangi jawaban yang sama):\n${lines.join("\n")}\n\n`;
}

/**
 * Riwayat sesi → format messages array buat API OpenAI-style (callAI)
 * @returns {Array<{role:string,content:string}>}
 */
export function toMessages(key) {
  return getSession(key).map((h) => ({ role: h.role, content: h.content }));
}
