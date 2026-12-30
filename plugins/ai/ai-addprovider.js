// RARA AI - MULTI DEVICE, AIZAT, MADE IN INDONESIA
import { raraError, raraGuide, raraWrap, raraCaption, tipText } from "../../src/lib/rara-menu-style.js";
import {
  DEFAULT_PROVIDERS, listCustomProviders, removeCustomProvider, saveCustomProvider,
} from "../../src/lib/rara-ai-service.js";


const pluginConfig = {
  name: "ai-addprovider",
  alias: ["ai-addprovider"],
  category: "ai",
  description: "Tambah provider AI custom lewat chat",
  usage: ".ai-addprovider <nama> <endpoint> <model> [apiKey]",
  example: ".ai-addprovider myai https://api.example.com/v1/chat/completions gpt-4o-mini sk-xxx",
  isOwner: true,
  isPremium: false,
  isGroup: true,
  isPrivate: true,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

async function handler(m, { sock, config: botConfig }) {
    const prefix = botConfig.command?.prefix || ".";
  try {
  await m.react("🕒");
    const raw = (m.text || "").trim();
    const parts = raw.split(/[ \t]+/).filter(Boolean);
    const action = (parts[1] || "").toLowerCase();

    if (!action || action === "list" || action === "daftar") {
      const custom = listCustomProviders();
      const builtinLines = Object.entries(DEFAULT_PROVIDERS).map(([key, provider]) => {
        const models = (provider.models || []).slice(0, 3).join(", ");
        return `${provider.name} (${key})\n  Model: ${models}\n  Default: ${provider.defaultModel}`;
      });

      const customLines = Object.keys(custom).length
        ? custom.map((provider) =>
            `${provider.name} (${provider.key})\n  Model: ${provider.model || "-"}\n  API key: ${provider.hasApiKey ? "tersimpan" : "kosong"}`
          )
        : ["(belum ada provider custom)"];

      const text = raraWrap("AI Providers",
        "🤖 BAWAAN:\n" + builtinLines.join("\n") +
        "\n\n➕ CUSTOM:\n" + customLines.join("\n") +
        "\n\n📋 PAKAI:\n" +
        `*${prefix}ai-addprovider list* — lihat semua provider\n` +
        `*${prefix}ai-addprovider <nama> <endpoint> <model> [apiKey]* — tambah provider\n` +
        `Contoh: *${prefix}ai-addprovider myai https://api.example.com/v1/chat/completions gpt-4o-mini sk-xxx*\n` +
        `Untuk hapus: *${prefix}ai-addprovider delete <nama>*`
      );

      await m.react("🐣");
      await m.reply(text);
      return { handled: true };
    }

    if (apiKey && m.isGroup) {
      await m.reply(raraError("AIAddProvider", "Untuk melindungi API key, tambahkan provider ber-API key hanya lewat chat pribadi dengan bot."));
      return { handled: true };
    }

    if (action === "delete" || action === "del" || action === "remove") {
      const key = String(parts[2] || "").trim().toLowerCase();
      if (!key) {
        const text =
          raraWrap("Hapus Provider", [`Nama provider tidak boleh kosong.`,
            `Contoh: *${prefix}ai-addprovider delete myai*`].join("\n")) +
          "\n" +
          tipText(`Ketik ${prefix}menu untuk kembali`);

        await m.reply(text);
        return { handled: true };
      }

      if (!listCustomProviders().some((provider) => provider.key === key)) {
        const text =
          raraWrap("Tidak Ditemukan", [`Provider *${key}* tidak ditemukan.`,
            `Ketik *${prefix}ai-addprovider list* untuk lihat daftar.`].join("\n")) +
          "\n" +
          tipText(`Ketik ${prefix}menu untuk kembali`);

        await m.reply(text);
        return { handled: true };
      }

      removeCustomProvider(key);

      const text =
        raraWrap("AI Providers", [`Provider *${key}* sudah dihapus.`].join("\n")) +
        "\n" +
        tipText(`Ketik ${prefix}ai-addprovider list untuk cek sisa provider`) +
        "\n" +
        tipText(`Ketik ${prefix}menu untuk kembali ke menu utama`);

      await m.reply(text);
      return { handled: true };
    }

    const name = String(action).trim();
    const endpoint = String(parts[2] || "").trim();
    const model = String(parts[3] || "").trim();
    const apiKey = String(parts[4] || "").trim();

    if (!name || !endpoint || !model) {
      const text =
        raraCaption({
  emoji: "🤖",
  name: "ai-addprovider",
  description: "Tambah provider AI custom lewat chat",
  usage: `${prefix}ai-addprovider <nama> <endpoint> <model> [apiKey]`,
  example: `${prefix}ai-addprovider myai https://api.example.com/v1/chat/completions gpt-4o-mini sk-xxx`,
}) +
        "\n" +
        tipText(`Ketik ${prefix}menu untuk kembali`);

      await m.reply(text);
      return { handled: true };
    }

    const saved = saveCustomProvider({ name, endpoint, model, apiKey });

    const text =
      raraWrap("AI Providers", [`Nama: *${saved.name}*`,
        `Endpoint: *${saved.endpoint}*`,
        `Model: *${saved.model}*`,
        `API Key: *${saved.hasApiKey ? "Tersimpan" : "Kosong"}*`].join("\n")) +
      "\n" +
      tipText(`Ketik ${prefix}multi-ai ${name} <pesan> untuk mencoba`) +
      "\n" +
      tipText(`Ketik ${prefix}ai-addprovider list untuk lihat semua provider`) +
      "\n" +
      tipText(`Ketik ${prefix}menu untuk kembali ke menu utama`);

    await m.reply(text);
  } catch (error) {
    const prefix = botConfig.command?.prefix || ".";
    const text = raraError("AIAddProvider", error?.message || "Gagal nih, coba lagi ya");

    await m.reply(text);
  }

  return { handled: true };
}

export { pluginConfig as config, handler }
