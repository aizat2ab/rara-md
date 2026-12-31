import {
  callAgentProvider, DEFAULT_PROVIDERS, getAgentProviderKey, listCustomProviders, removeCustomProvider,
  saveCustomProvider, setAgentProviderKey,
} from "./rara-ai-service.js";
import { formatLocalModelCatalog, installLocalOllamaModel } from "./rara-local-llm.js";
import { installCustomSkill, listCustomSkills, removeCustomSkill } from "./rara-askills.js";

const HELP = [
  "Pengaturan agent (khusus owner):",
  ".aiagent/.raraaiagent llm list",
  ".aiagent/.raraaiagent llm models | llm pull <id-model>",
  ".aiagent/.raraaiagent llm add <nama> <endpoint> <model> [api_key]",
  ".aiagent/.raraaiagent llm use <nama> | llm off | llm test <nama> | llm remove <nama>",
  ".aiagent/.raraaiagent skill list",
  ".aiagent/.raraaiagent skill add <slug> :: <deskripsi> :: <instruksi>",
  ".aiagent/.raraaiagent skill remove <slug>",
  "Backend tersedia: AI bawaan, provider API custom, dan model lokal Ollama.",
  "llm pull mengunduh model katalog dan mendaftarkannya otomatis; Ollama CLI dan server harus tersedia.",
  "Provider Ollama memakai endpoint OpenAI-compatible http://127.0.0.1:11434/v1/chat/completions.",
].join("\n");

export async function handleAgentSetupCommand(m, rawText, { onProgress } = {}) {
  const text = String(rawText || "").trim();
  const match = text.match(/^(llm|provider|skill)\b([\s\S]*)$/i);
  if (!match) return null;
  if (!m?.isOwner) return "Pengaturan LLM dan pemasangan skill hanya bisa dilakukan owner bot.";

  const category = match[1].toLowerCase() === "provider" ? "llm" : match[1].toLowerCase();
  const tail = match[2].trim();
  const action = (tail.split(/\s+/, 1)[0] || "").toLowerCase();
  const args = tail.slice(action.length).trim();

  if (!action || action === "help") return HELP;

  if (category === "llm") {
    if (action === "models" || action === "catalog") {
      return `Model lokal yang bisa diunduh (ukuran perkiraan):\n${formatLocalModelCatalog()}\n\nPasang dengan: llm pull <id-model>`;
    }

    if (action === "list") {
      const providers = listCustomProviders();
      const active = getAgentProviderKey();
      const builtins = Object.entries(DEFAULT_PROVIDERS).map(([key, provider]) =>
        `${key}${active === key ? " [AKTIF]" : ""} — ${provider.defaultModel}`
      );
      if (!active) builtins.push("builtin [AKTIF] — konfigurasi bawaan agent");
      const customLines = providers.map((provider) =>
        `${provider.key}${active === provider.key ? " [AKTIF]" : ""} — ${provider.model} — ${provider.endpoint} — API key ${provider.hasApiKey ? "tersimpan" : "kosong"}`
      );
      const lines = [...builtins, ...customLines];
      return [...lines, `Backend agent aktif: ${active || "default bawaan"}`].join("\n");
    }

    if (action === "pull" || action === "download" || action === "install-model") {
      const modelId = args.split(/\s+/, 1)[0];
      if (!modelId || args.split(/\s+/).filter(Boolean).length !== 1) {
        return "Format: llm pull <id-model>\nGunakan llm models untuk melihat pilihan.";
      }
      const localModel = await installLocalOllamaModel(modelId, { onProgress });
      const installed = saveCustomProvider({
        name: localModel.key,
        endpoint: "http://127.0.0.1:11434/v1/chat/completions",
        model: localModel.tag,
      });
      return `Model ${localModel.tag} berhasil diunduh dan didaftarkan sebagai provider "${installed.key}". Backend aktif tidak diubah; pilih dengan "llm use ${installed.key}".`;
    }

    if (action === "add" || action === "install") {
      const [name, endpoint, model, apiKey, ...extra] = args.split(/\s+/).filter(Boolean);
      if (!name || !endpoint || !model || extra.length) return "Format: llm add <nama> <endpoint> <model> [api_key]\n" + HELP;
      if (apiKey && m.isGroup) return "Untuk melindungi API key, tambahkan provider ber-API key hanya lewat chat pribadi dengan bot.";
      const saved = saveCustomProvider({ name, endpoint, model, apiKey: apiKey || "" });
      return `Provider ${saved.name} tersimpan untuk model ${saved.model}; API key ${saved.hasApiKey ? "tersimpan" : "tidak digunakan"}. Pakai "llm use ${saved.key}" untuk menjadikannya backend agent.`;
    }

    if (action === "use" || action === "select") {
      const key = args.toLowerCase();
      if (!key) return "Sebutkan nama provider. Gunakan llm list untuk melihat provider.";
      if (key === "builtin" || key === "default") {
        setAgentProviderKey("");
        return "Backend agent sekarang memakai konfigurasi bawaan.";
      }
      setAgentProviderKey(key);
      return `Backend agent sekarang memakai ${key}.`;
    }

    if (action === "off" || action === "default") {
      setAgentProviderKey("");
      return "Backend agent kembali memakai konfigurasi bawaan.";
    }

    if (action === "remove" || action === "delete") {
      const key = args.toLowerCase();
      if (!key) return "Sebutkan provider yang mau dihapus.";
      if (!removeCustomProvider(key)) return `Provider custom "${key}" tidak ditemukan.`;
      return `Provider ${key} dihapus.`;
    }

    if (action === "test") {
      const key = args.toLowerCase();
      if (!key) return "Sebutkan provider yang mau dites.";
      const reply = await callAgentProvider(key, "Balas hanya: OK", {
        systemPrompt: "Ini tes koneksi. Balas hanya OK.",
      });
      return `Tes ${key} berhasil: ${String(reply || "").trim().slice(0, 300) || "(respons kosong)"}`;
    }

    return HELP;
  }

  if (action === "list") {
    const skills = listCustomSkills();
    return skills.length
      ? skills.map((skill) => `${skill.name} — ${skill.description}`).join("\n")
      : "Belum ada custom skill terpasang.";
  }

  if (action === "add" || action === "install") {
    const parsed = args.match(/^([a-z0-9-]+)\s*::\s*([^:]+)\s*::\s*([\s\S]+)$/i);
    if (!parsed) return "Format: skill add <slug> :: <deskripsi> :: <instruksi>\n" + HELP;
    const skill = installCustomSkill({ name: parsed[1], description: parsed[2], body: parsed[3] });
    return `Skill "${skill.name}" terpasang sebagai panduan teks. Skill tidak menjalankan kode.`;
  }

  if (action === "remove" || action === "delete") {
    const name = args.toLowerCase();
    if (!name) return "Sebutkan slug skill yang mau dihapus.";
    return removeCustomSkill(name) ? `Skill "${name}" dihapus.` : `Custom skill "${name}" tidak ditemukan.`;
  }

  return HELP;
}
