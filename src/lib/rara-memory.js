// RARA AI - MULTI DEVICE, AIZAT, MADE IN INDONESIA
// ============================================================
// 🔹 MEMORY ENGINE — otak yang beneran inget user (request owner 12 Sep 2026)
// 🔹 Ekstraksi otomatis fakta user dari percakapan AI (.raraai) —
//   fire-and-forget, gak nge-block jawaban
// 🔹 Inject balik ke system prompt pas obrolan berikutnya —
//   bot inget nama, hobi, pekerjaan, cerita user antar sesi/command
// 🔹 Persist di db.setting("raraMemory") per user — selamat restart
// ============================================================

import { containsSensitiveAuthInfo } from "./rara-memory-safety.js";
import { clearAgentHistoryForUser } from "./rara-agent-history.js";
import { clearAgentSessionsForUser } from "./rara-ai-session.js";

const SETTING_KEY = "raraMemory";
const MAX_FACTS = 30; // cap per user — kalau lewat, buang yang paling lama
const MAX_EXTRACT_PER_TURN = 2; // maksimal fakta baru per percakapan
const MEMORY_CATEGORIES = new Set(["profile", "preference", "project", "activity", "other"]);
const STOP_WORDS = new Set([
  "aku", "saya", "gue", "gua", "kamu", "anda", "user", "yang", "dan", "atau",
  "ini", "itu", "dari", "untuk", "dengan", "pada", "di", "ke", "adalah",
  "suka", "punya", "ingin", "lagi", "the", "and", "you", "your", "for", "with",
  "from", "this", "that", "have", "has", "want", "like",
]);
const CORRECTION_CUE = /\b(?:sebenarnya|ralat|koreksi|maksudku|maksudnya|bukan(?:\s+lagi)?|sekarang|sudah\s+pindah|udah\s+pindah|i\s+meant|actually|correction|instead|no\s+longer|not\s+anymore|anymore|now\s+i)\b/i;
const MEMORY_RECALL_QUERY = /\b(?:what|which|tell me|show me)\b.{0,40}\b(?:remember|know|memories|facts)\b|\b(?:apa|hal apa|info apa)\b.{0,40}\b(?:ingat|tersimpan|memori)\b|\b(?:apa yang kamu ingat|apa saja yang kamu ingat|tampilkan memori|show my memories)\b/i;
let _memoryAiForTest = null;

// ── util ────────────────────────────────────────────────────
function norm(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function words(text) {
  return norm(text).split(" ").filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

// Kemiripan kata (Jaccard) — buat dedup fakta
function similarity(a, b) {
  const wa = new Set(words(a));
  const wb = new Set(words(b));
  if (!wa.size || !wb.size) return 0;
  let inter = 0;
  for (const w of wa) if (wb.has(w)) inter++;
  return inter / (wa.size + wb.size - inter);
}

function isDuplicate(facts, newText) {
  const n = norm(newText);
  if (!n) return true;
  return facts.some((f) => {
    const fn = norm(f.text);
    if (!fn) return false;
    // persis / saling mengandung (fakta pendek) / Jaccard >= 0.5
    // (0.5 cukup nangkep parafase "pelihara kucing" vs "punya kucing" —
    //  buat fakta beda cuma beda 1-2 kata skor-nya jauh di bawah 0.5)
    return fn === n || fn.includes(n) || n.includes(fn) || similarity(fn, n) >= 0.5;
  });
}

// ── store ───────────────────────────────────────────────────
function getStore(db) {
  const value = db?.setting?.(SETTING_KEY);
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function saveStore(db, all) {
  db?.setting?.(SETTING_KEY, all);
}

function ensureUser(db, sender) {
  if (!sender || typeof sender !== "string") return null;
  const all = getStore(db);
  if (!all[sender] || typeof all[sender] !== "object" || Array.isArray(all[sender])) {
    all[sender] = { on: true, facts: [] };
  }
  if (!Array.isArray(all[sender].facts)) all[sender].facts = [];
  if (typeof all[sender].on !== "boolean") all[sender].on = true;
  const safeFacts = all[sender].facts.filter((fact) =>
    fact &&
    typeof fact === "object" &&
    typeof fact.text === "string" &&
    !containsSensitiveAuthInfo(fact.text)
  ).slice(-MAX_FACTS);
  if (safeFacts.length !== all[sender].facts.length) {
    all[sender].facts = safeFacts;
    saveStore(db, all);
  }
  return all;
}

function normalizeCategory(category) {
  const value = String(category || "").toLowerCase();
  return MEMORY_CATEGORIES.has(value) ? value : "other";
}

// ── API inti ────────────────────────────────────────────────
export function listMemories(db, sender) {
  const all = ensureUser(db, sender);
  return all?.[sender]?.facts || [];
}

export function addMemory(db, sender, text, { source = "manual", category = "other" } = {}) {
  const clean = String(text || "").trim();
  if (!clean || clean.length > 300 || containsSensitiveAuthInfo(clean)) return false;
  const all = ensureUser(db, sender);
  if (!all) return false;
  const user = all[sender];
  if (isDuplicate(user.facts, clean)) return false;
  const now = Date.now();
  user.facts.push({
    text: clean,
    source: source === "auto" ? "auto" : "manual",
    category: normalizeCategory(category),
    ts: now,
    updatedAt: now,
  });
  // cap — buang paling lama
  if (user.facts.length > MAX_FACTS) user.facts = user.facts.slice(-MAX_FACTS);
  saveStore(db, all);
  return true;
}

export function updateMemory(db, sender, idx, text, { source = "manual", category } = {}) {
  const clean = String(text || "").trim();
  if (!clean || clean.length > 300 || containsSensitiveAuthInfo(clean)) return false;
  const all = ensureUser(db, sender);
  if (!all) return false;
  const facts = all[sender].facts;
  const i = Number(idx) - 1;
  if (!Number.isInteger(i) || i < 0 || i >= facts.length) return false;
  if (facts.some((fact, factIndex) => factIndex !== i && isDuplicate([fact], clean))) return false;

  facts[i] = {
    ...facts[i],
    text: clean,
    source: source === "auto" ? "auto" : "manual",
    category: category === undefined ? normalizeCategory(facts[i].category) : normalizeCategory(category),
    updatedAt: Date.now(),
  };
  saveStore(db, all);
  return true;
}

export function removeMemory(db, sender, idx) {
  const all = ensureUser(db, sender);
  if (!all) return false;
  const facts = all[sender].facts;
  const i = Number(idx) - 1; // user-facing 1-based
  if (!Number.isInteger(i) || i < 0 || i >= facts.length) return false;
  facts.splice(i, 1);
  saveStore(db, all);
  return true;
}

export function resetMemories(db, sender) {
  const all = ensureUser(db, sender);
  if (!all) return false;
  all[sender] = { on: all[sender].on, facts: [] };
  saveStore(db, all);
  return true;
}

export function clearUserMemories(db, sender) {
  if (!sender || typeof sender !== "string") return false;
  resetMemories(db, sender);
  clearAgentSessionsForUser(sender);
  clearAgentHistoryForUser(db, sender);
  return true;
}

export function isMemoryOn(db, sender) {
  const all = ensureUser(db, sender);
  return all?.[sender]?.on !== false;
}

export function toggleMemory(db, sender, on) {
  const all = ensureUser(db, sender);
  if (!all) return false;
  all[sender].on = !!on;
  saveStore(db, all);
  return all[sender].on;
}

// ── recall: cari fakta relevan buat inject ke prompt ─────────
export function relevantMemories(db, sender, query, limit = 5) {
  const facts = listMemories(db, sender);
  if (!facts.length) return [];
  if (MEMORY_RECALL_QUERY.test(String(query || ""))) {
    return facts
      .slice()
      .sort((a, b) => Number(b.updatedAt || b.ts || 0) - Number(a.updatedAt || a.ts || 0))
      .slice(0, Math.max(0, Math.min(Number(limit) || 0, MAX_FACTS)));
  }
  const qw = new Set(words(query || ""));
  if (!qw.size) return [];
  const now = Date.now();
  const scored = facts.map((fact, idx) => {
    const fw = new Set(words(fact.text));
    let hits = 0;
    for (const word of fw) if (qw.has(word)) hits++;
    if (!hits) return null;
    const overlap = hits / (qw.size + fw.size - hits);
    const updatedAt = Number(fact.updatedAt || fact.ts || 0);
    const ageDays = updatedAt ? Math.max(0, (now - updatedAt) / 86400000) : 365;
    const recency = Math.max(0, 1 - ageDays / 365);
    return { fact, score: hits * 2 + overlap + recency * 0.05, idx };
  }).filter(Boolean);
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(0, Math.min(Number(limit) || 0, MAX_FACTS)))
    .map((s) => s.fact);
}

// Blok memori buat ditempel ke system prompt — tidak mengklaim fakta yang tidak tersimpan
export function memoryBlock(db, sender, query) {
  try {
    const recallQuery = MEMORY_RECALL_QUERY.test(String(query || ""));
    if (!isMemoryOn(db, sender)) {
      return recallQuery
        ? "\n\n== MEMORI USER ==\nMemori dinonaktifkan. Jangan mengklaim mengingat detail dari memori tersimpan."
        : "";
    }
    const picks = relevantMemories(db, sender, query, 4);
    if (!picks.length) {
      return recallQuery
        ? "\n\n== MEMORI USER ==\nTidak ada fakta yang cocok dalam memori tersimpan. Jangan mengarang ingatan."
        : "";
    }
    const lines = picks.map((fact) => `- [${normalizeCategory(fact.category)}] ${fact.text}`);
    return `\n\n== MEMORI TENTANG USER (yang kamu inget dari obrolan sebelumnya) ==\nGunakan hanya fakta yang tercantum dan hanya jika relevan. Jangan mengarang ingatan jika tidak ada fakta yang cocok:\n${lines.join("\n")}`;
  } catch {
    return "";
  }
}

// ── ekstraksi otomatis (AI) — fire-and-forget ───────────────
// Dipanggil SETELAH jawaban AI terkirim; jangan await di jalur utama:
//   extractMemories(db, sender, userText, aiText).catch(() => {});
const EXTRACT_PROMPT = (userText, aiText, existingFacts = []) => `Tugas: ekstrak FAKTA DURABEL TENTANG USER dari percakapan WhatsApp ini (profil, preferensi, proyek berjalan, aktivitas/rencana penting).

USER: ${userText.slice(0, 600)}
ASISTEN: ${aiText.slice(0, 400)}
${existingFacts.length ? `\nMEMORI YANG SUDAH TERSIMPAN (hanya untuk mengenali koreksi; id dan teks harus cocok persis):\n${existingFacts.map((fact, idx) => `${idx + 1}. ${fact.text}`).join("\n")}\n` : ""}

Aturan:
- Hanya fakta TENTANG USER yang berguna di masa depan (bukan pertanyaan sementara, bukan basa-basi, bukan perintah fitur).
- Tulis dalam bahasa Indonesia, ringkas satu kalimat, subjeknya "user".
- Jangan simpan password, API key, token, credential, kode autentikasi, atau informasi rahasia.
- Kategori wajib salah satu: profile, preference, project, activity, other.
- Untuk koreksi eksplisit atas memori lama, isi "updates" dengan "old" (teks lama persis) dan "text" (fakta terbaru). Jangan mengarang id/teks lama.
- MAKSIMAL ${MAX_EXTRACT_PER_TURN} perubahan keseluruhan (fakta baru + update).
- Balas HANYA JSON object {"facts":[{"text":"...","category":"preference"}],"updates":[{"old":"teks lama persis","text":"teks baru","category":"profile"}]}.
- Jika tidak ada fakta durable atau koreksi, balas {"facts":[],"updates":[]}.

Contoh output:
{"facts":[{"text":"user suka kucing dan memelihara kucing bernama Lucas","category":"preference"},{"text":"user bekerja shift malam di pabrik","category":"profile"}],"updates":[]} `;

function parseJsonValue(raw) {
  const text = String(raw || "").replace(/```(?:json)?/gi, "").trim();
  for (let start = 0; start < text.length; start++) {
    if (text[start] !== "{" && text[start] !== "[") continue;
    const stack = [];
    let inString = false;
    let escaped = false;
    for (let end = start; end < text.length; end++) {
      const char = text[end];
      if (inString) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === "\"") inString = false;
        continue;
      }
      if (char === "\"") { inString = true; continue; }
      if (char === "{" || char === "[") stack.push(char);
      else if (char === "}" || char === "]") {
        const open = stack.pop();
        if ((char === "}" && open !== "{") || (char === "]" && open !== "[")) break;
        if (!stack.length) {
          try { return JSON.parse(text.slice(start, end + 1)); } catch { break; }
        }
      }
    }
  }
  return null;
}

export function _setMemoryAiForTest(fn) {
  _memoryAiForTest = typeof fn === "function" ? fn : null;
}

async function callMemoryAi(prompt) {
  if (_memoryAiForTest) return _memoryAiForTest(prompt);
  const { aiChainChat } = await import("./rara-ai-fallback.js");
  return aiChainChat(prompt);
}

export async function extractMemories(db, sender, userText, aiText) {
  try {
    if (!isMemoryOn(db, sender)) return 0;
    if (!userText || userText.length < 4) return 0;
    const corrections = CORRECTION_CUE.test(userText);
    const existingFacts = corrections ? listMemories(db, sender) : [];
    // TANPA sessionKey — one-shot, jangan nyemarin sesi obrolan user
    const raw = await callMemoryAi(EXTRACT_PROMPT(userText, aiText, existingFacts));
    const parsed = parseJsonValue(raw);
    if (!parsed) return 0;

    const updates = Array.isArray(parsed) ? [] : Array.isArray(parsed.updates) ? parsed.updates : [];
    const facts = Array.isArray(parsed) ? parsed : Array.isArray(parsed.facts) ? parsed.facts : [];
    let changed = 0;
    if (corrections) {
      for (const update of updates) {
        if (changed >= MAX_EXTRACT_PER_TURN) break;
        if (!update || typeof update.old !== "string" || typeof update.text !== "string") continue;
        const oldIndex = existingFacts.findIndex((fact) => fact.text === update.old);
        if (oldIndex < 0) continue;
        if (updateMemory(db, sender, oldIndex + 1, update.text, {
          source: "auto",
          category: update.category || existingFacts[oldIndex].category,
        })) changed++;
      }
    }
    for (const item of facts) {
      if (changed >= MAX_EXTRACT_PER_TURN) break;
      const text = typeof item === "string" ? item : item?.text;
      if (typeof text === "string" && addMemory(db, sender, text, {
        source: "auto",
        category: typeof item === "object" ? item.category : "other",
      })) changed++;
    }
    return changed;
  } catch (error) {
    console.error("[Memory] Gagal mengekstrak fakta:", error?.message || error);
    return 0; // best-effort — gagal ekstrak gak boleh ganggu apapun
  }
}
