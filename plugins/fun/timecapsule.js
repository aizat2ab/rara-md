// RARA AI - MULTI DEVICE, AIZAT, MADE IN INDONESIA

import { raraError, raraWrap } from "../../src/lib/rara-menu-style.js";
import {
  armReminder,
  cancelReminder,
  listActiveReminders,
  persistReminders,
} from "../../src/lib/rara-reminder-engine.js";

const pluginConfig = {
  name: "timecapsule",
  alias: ["timecapsule"],
  category: "fun",
  description: "Buat pesan time capsule terbuka di masa depan",
  usage: ".timecapsule <hari>|<pesan>",
  example: ".timecapsule 7|Semoga grup ini terus rame",
  isOwner: false,
  isPremium: false,
  isGroup: true,
  isPrivate: true,
  cooldown: 10,
  energi: 0,
  isEnabled: true,
};

const PRESETS = [
  "🍰 Ultah grup / anggota",
  "🎯 Capai goal bareng",
  "📅 Tahun baru grup",
  "💬 Reviewing momen lucu",
  "🏆 Keep track promises",
];

function buildMenu(prefix) {
  return (
    raraWrap("Time Capsule", [
      "🔮 Segel pesan untuk dibuka otomatis di masa depan.",
      "Kapsul tetap tersimpan setelah restart; jika bot offline saat jadwalnya, kapsul terbuka saat bot kembali.",
      "",
      `${prefix}timecapsule <hari>|<pesan>`,
      `${prefix}timecapsule list`,
      `${prefix}timecapsule del <id>`,
      "",
      "Rentang 1–365 hari · maksimal 5 kapsul aktif · isi maks. 500 karakter.",
      "Di grup, kapsul terbuka di grup; di chat pribadi hanya di chat itu.",
      "Isi disimpan tanpa enkripsi di database bot.",
    ].join("\n")) +
    "\n" +
    raraWrap("Ide Kapsul", PRESETS) +
    "\n" +
    raraWrap("Contoh", `${prefix}timecapsule 30|Surat untuk diriku 30 hari lagi`)
  );
}

async function handler(m, { sock, config: botConfig }) {
  const prefix = botConfig.command?.prefix || ".";
  try {
    const raw = m.text?.trim() ?? "";
    const args = raw.split(/\s+/).filter(Boolean);
    const sub = (args[0] || "").toLowerCase();
    const sender = m.sender || m.key?.participant || "";
    const chat = m.chat || m.key?.remoteJid || sender;
    const active = () => listActiveReminders(sender).filter((item) => item.kind === "timecapsule");

    if (!raw || ["help", "bantuan"].includes(sub)) {
      await m.reply(buildMenu(prefix));
      return { handled: true };
    }

    if (["list", "daftar"].includes(sub)) {
      const capsules = active();
      if (!capsules.length) {
        await m.reply(raraWrap("Time Capsule", `Belum ada kapsul aktif. Buat satu dengan ${prefix}timecapsule <hari>|<pesan>.`));
        return { handled: true };
      }
      const lines = capsules.map((capsule, i) => {
        const opensAt = new Date(capsule.fireAt).toLocaleString("id-ID", {
          timeZone: "Asia/Jakarta",
          dateStyle: "medium",
          timeStyle: "short",
        });
        const remainingDays = Math.max(1, Math.ceil((capsule.fireAt - Date.now()) / 86400000));
        return `${i + 1}. ${capsule.id} · terbuka ${opensAt} WIB (±${remainingDays} hari) · ${capsule.message.length} karakter`;
      });
      await m.reply(raraWrap("Kapsul Aktif", lines));
      return { handled: true };
    }

    if (["del", "hapus", "batal", "cancel"].includes(sub)) {
      const id = (args[1] || "").toUpperCase();
      const capsule = active().find((item) => item.id === id);
      if (!capsule) {
        await m.reply(raraWrap("Time Capsule", id ? `Kapsul ${id} tidak ditemukan atau sudah dibuka.` : `Format: ${prefix}timecapsule del <id>`));
        return { handled: true };
      }
      cancelReminder(id, sender);
      await m.reply(raraWrap("Kapsul Dibatalkan", `${id} dibatalkan. Isi kapsul tidak dibuka.`));
      return { handled: true };
    }

    const parts = raw.split("|");
    const days = Number(parts[0]);
    const message = parts.slice(1).join("|").trim();

    if (!Number.isInteger(days) || days < 1 || days > 365 || !message || message.length > 500) {
      const text =
        raraWrap("Time Capsule", [
          "Format atau isi kapsul tidak valid.",
          `Contoh: ${prefix}timecapsule 7|Semoga grup rame terus`,
          "Pilih 1–365 hari dan pesan maksimal 500 karakter.",
          `Gunakan ${prefix}timecapsule help untuk bantuan.`,
        ].join("\n"));
      await m.reply(text);
      return { handled: true };
    }

    if (active().length >= 5) {
      await m.reply(raraWrap("Time Capsule", `Maksimal 5 kapsul aktif per pengguna. Cek atau batalkan dengan ${prefix}timecapsule list.`));
      return { handled: true };
    }

    let id;
    do {
      id = `TC-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    } while (global.raraReminders.some((item) => item.id === id));
    const createdAt = Date.now();
    const fireAt = createdAt + days * 86400000;
    const capsule = {
      id,
      kind: "timecapsule",
      jid: chat,
      sender,
      senderName: m.pushName || sender.split("@")[0],
      message,
      fireAt,
      createdAt,
      fired: false,
      timerId: null,
    };

    await m.react("🐣");
    global.raraReminders.push(capsule);
    persistReminders();
    armReminder(sock, capsule);
    const openDate = new Date(fireAt).toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      dateStyle: "medium",
      timeStyle: "short",
    });
    await m.reply(raraWrap("Kapsul Waktu Disegel", [
      `ID: ${id}`,
      `Terbuka: ${openDate} WIB (±${days} hari)`,
      `Tujuan: ${chat.endsWith("@g.us") ? "grup ini" : "chat ini"}`,
      "",
      "Pesan disimpan tertutup dan tidak ditampilkan di daftar.",
      `Kelola: ${prefix}timecapsule list · ${prefix}timecapsule del ${id}`,
    ].join("\n")));
  } catch (error) {
    console.error("[timecapsule] handler error:", error?.message || error);
    await m.react("❌");
    await m.reply(raraError("TimeCapsule", "Kapsul gagal dibuat. Coba lagi ya."));
  }

  return { handled: true };
}

export { pluginConfig as config, handler }
