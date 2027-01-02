// RARA AI - MULTI DEVICE, AIZAT, MADE IN INDONESIA
// ============================================================
// 🔹 MEMORY ENGINE COMMAND — .memory (request owner 12 Sep 2026)
// 🔹 Lihat / cari / tambah / hapus kenangan yang bot simpan tentangmu
// 🔹 Toggle on/off buat auto-extract + auto-recall pas ngobrol .raraai
// 🔹 Kenangan persist di database — aman walau bot restart
// ============================================================
import { raraWrap, raraError } from "../../src/lib/rara-menu-style.js";
import {
  listMemories, addMemory, updateMemory, removeMemory, resetMemories, clearUserMemories,
  isMemoryOn, toggleMemory, relevantMemories,
} from "../../src/lib/rara-memory.js";
import { containsSensitiveAuthInfo } from "../../src/lib/rara-memory-safety.js";

const resetConfirmations = new Map();
const RESET_CONFIRM_TTL_MS = 2 * 60 * 1000;

const pluginConfig = {
  name: "memory",
  alias: ["memory"],
  category: "ai",
  description: "Kenangan bot tentangmu — lihat/cari/tambah/hapus + on/off",
  usage: ".memory [cari <q> / add <fakta> / update <no> <fakta> / hapus <no> / reset / resetall confirm / on / off]",
  example: ".memory",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

function fmtAge(ts) {
  const d = Math.floor((Date.now() - Number(ts || 0)) / 86400000);
  if (d <= 0) return "hari ini";
  if (d === 1) return "kemarin";
  if (d < 30) return d + " hari lalu";
  return Math.floor(d / 30) + " bln lalu";
}

function listBox(m, facts, header) {
  const lines = facts.map((f, i) => `${i + 1}. [${f.category || "profile"}] ${f.text} _(${fmtAge(f.updatedAt || f.ts)})_`);
  return raraWrap(header, [
    `📌 Kenangan bot tentang kamu:`,
    ``,
    ...lines,
    ``,
    `💡 Hapus: ${m.prefix}memory hapus <nomor>`,
  ]);
}

async function handler(m, { sock, db } = {}) {
  const args = (m.args || []).map(String);
  const sub = (args[0] || "").toLowerCase();

  // ── on/off ──
  if (sub === "on" || sub === "off") {
    const now = toggleMemory(db, m.sender, sub === "on");
    await m.react("🐣");
    return m.reply(raraWrap("Memory", [
      `✅ Memori ${now ? "diaktifkan" : "dimatikan"}.`,
      now ? `Bot otomatis menyimpan dan memakai fakta relevan serta konteks agent di chat yang sama.` : `Bot berhenti menyimpan dan memakai konteks agent. Memori lama tetap tersimpan sampai kamu menghapusnya.`,
    ]));
  }

  // ── resetall confirm ──
  if (sub === "resetall") {
    const key = String(m.sender || "");
    const now = Date.now();
    for (const [sender, expiresAt] of resetConfirmations) {
      if (expiresAt < now) resetConfirmations.delete(sender);
    }
    const pendingUntil = resetConfirmations.get(key) || 0;
    if (args[1]?.toLowerCase() !== "confirm") {
      if (!key) return m.reply(raraError("Memory", "ID pengirim tidak tersedia; memori tidak bisa dihapus dengan aman."));
      resetConfirmations.set(key, now + RESET_CONFIRM_TTL_MS);
      return m.reply(raraWrap("Memory", [
        `Ini akan menghapus semua memori jangka panjang, histori percakapan agent, dan ringkasan agent milikmu.`,
        `Konfirmasi dalam 2 menit dengan: ${m.prefix}memory resetall confirm`,
        `Hanya data akun pengirim ini yang dihapus.`,
      ]));
    }
    resetConfirmations.delete(key);
    if (!key || pendingUntil < now) {
      return m.reply(raraError("Memory", `Konfirmasi tidak aktif. Jalankan ${m.prefix}memory resetall terlebih dahulu.`));
    }
    clearUserMemories(db, m.sender);
    await m.react("🐣");
    return m.reply(raraWrap("Memory", [`✅ Memori dan histori agent milikmu sudah dihapus.`]));
  }

  // ── reset ──
  if (sub === "reset") {
    resetMemories(db, m.sender);
    await m.react("🐣");
    return m.reply(raraWrap("Memory", [`✅ Semua kenangan tentang kamu udah dihapus.`]));
  }

  // ── hapus <no> ──
  if (sub === "hapus" || sub === "del" || sub === "delete") {
    const idx = Number(args[1]);
    if (!idx) return m.reply(raraError("Memory", `Nomor mana yang mau dihapus? Contoh: ${m.prefix}memory hapus 2`));
    const facts = listMemories(db, m.sender);
    const removed = facts[idx - 1];
    if (!removeMemory(db, m.sender, idx)) {
      await m.react("❌");
      return m.reply(raraError("Memory", `Gak ada kenangan nomor ${idx} — total kamu punya ${facts.length}.`));
    }
    await m.react("🐣");
    return m.reply(raraWrap("Memory", [`✅ Dihapus: "${removed.text}"`]));
  }

  // ── add <fakta> ──
  if (sub === "add" || sub === "tambah") {
    const fact = args.slice(1).join(" ").trim();
    if (!fact) return m.reply(raraError("Memory", `Fakta apa yang mau diinget? Contoh: ${m.prefix}memory add aku suka seblak pedas`));
    if (containsSensitiveAuthInfo(fact)) {
      return m.reply(raraError("Memory", "Jangan simpan password, API key, token, atau informasi autentikasi sebagai memori."));
    }
    if (addMemory(db, m.sender, fact, { source: "manual" })) {
      await m.react("🐣");
      return m.reply(raraWrap("Memory", [`✅ Gue catet: "${fact}"`]));
    }
    await m.react("❌");
    return m.reply(raraError("Memory", `Itu udah gue inget / mirip sama yang udah ada — cek ${m.prefix}memory`));
  }

  // ── update <no> <fakta> ──
  if (sub === "update" || sub === "ubah") {
    const idx = Number(args[1]);
    const fact = args.slice(2).join(" ").trim();
    const facts = listMemories(db, m.sender);
    if (!Number.isInteger(idx) || idx < 1 || idx > facts.length || !fact) {
      return m.reply(raraError("Memory", `Format: ${m.prefix}memory update <nomor> <fakta terbaru>`));
    }
    if (containsSensitiveAuthInfo(fact)) {
      return m.reply(raraError("Memory", "Jangan simpan password, API key, token, atau informasi autentikasi sebagai memori."));
    }
    if (!updateMemory(db, m.sender, idx, fact)) {
      return m.reply(raraError("Memory", `Memori nomor ${idx} tidak berubah — fakta itu mungkin duplikat atau terlalu panjang.`));
    }
    await m.react("🐣");
    return m.reply(raraWrap("Memory", [`✅ Memori diperbarui: "${fact}"`]));
  }

  // ── cari <q> ──
  if (sub === "cari" || sub === "search" || sub === "find") {
    const q = args.slice(1).join(" ").trim();
    if (!q) return m.reply(raraError("Memory", `Cari apa? Contoh: ${m.prefix}memory cari kucing`));
    const facts = listMemories(db, m.sender);
    const rel = relevantMemories(db, m.sender, q, 5);
    if (!rel.length) {
      return m.reply(raraWrap("Memory", [
        `🔍 Gak nemu kenangan tentang "${q}".`,
        facts.length ? `Kamu punya ${facts.length} kenangan lain, tapi tidak ada yang cocok dengan pencarian ini.` : "Dan kamu belum punya kenangan tersimpan.",
      ]));
    }
    return m.reply(raraWrap("Memory", [
      `🔍 Kenangan tentang "${q}":`,
      ``,
      ...rel.map((f) => `• ${f.text} _(${fmtAge(f.ts)})_`),
    ]));
  }

  // ── default: list semua ──
  const facts = listMemories(db, m.sender);
  const on = isMemoryOn(db, m.sender);
  if (!facts.length) {
    return m.reply(raraWrap("Memory", [
      `📌 Belum ada kenangan tentang kamu.`,
      ``,
      `Bot otomatis mencatat fakta penting saat AI agent menjawab. ${on ? "" : "(Memori sedang dimatikan — nyalakan: .memory on)"}`,
      `Tambah manual: ${m.prefix}memory add <fakta>`,
      `Ubah fakta: ${m.prefix}memory update <no> <fakta terbaru>`,
      `Hapus semua memori dan histori agent: ${m.prefix}memory resetall`,
    ]));
  }
  await m.react("🐣");
  return m.reply(listBox(m, facts, "Memory") + `\n_${on ? "✅ Auto-inget AKTIF" : "⏸️ Auto-inget MATI"} — ${on ? "matikan: " + m.prefix + "memory off" : "nyalakan: " + m.prefix + "memory on"}_`);
}

export { pluginConfig as config, handler };
