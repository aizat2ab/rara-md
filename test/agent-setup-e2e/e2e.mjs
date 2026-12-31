import assert from "node:assert/strict";
import {
  _setProviderDbForTest, callAgentProvider, getAgentProviderKey, getAllProviders,
  listCustomProviders, removeCustomProvider, resolveApiKeyForProvider, resolveProvider,
  saveCustomProvider, setAgentProviderKey,
} from "../../src/lib/rara-ai-service.js";
import {
  _setSkillsDatabaseForTest, listCustomSkills, removeCustomSkill,
  skillsBlock,
} from "../../src/lib/rara-askills.js";
import { handleAgentSetupCommand } from "../../src/lib/rara-agent-setup.js";
import { _setOllamaRunnerForTest } from "../../src/lib/rara-local-llm.js";

const settings = {};
const db = {
  setting(key, value) {
    if (value !== undefined) settings[key] = value;
    return settings[key];
  },
};
_setProviderDbForTest(db);
_setSkillsDatabaseForTest(db);

const local = saveCustomProvider({
  name: "ollama-local",
  endpoint: "http://127.0.0.1:11434/v1/chat/completions",
  model: "llama3.1",
});
assert.equal(local.hasApiKey, false);
assert.equal(resolveProvider("ollama-local").chatEndpoint, local.endpoint);
assert.equal(resolveProvider("ollama-local").buildBody({ model: "llama3.1", messages: [] }).model, "llama3.1");
assert.throws(() => saveCustomProvider({
  name: "public-http",
  endpoint: "http://example.com/v1/chat/completions",
  model: "model",
}), /localhost atau jaringan private/);

saveCustomProvider({
  name: "custom-cloud",
  endpoint: "https://api.example.test/v1/chat/completions",
  model: "custom-model",
  apiKey: "test-secret",
});
assert.equal(resolveApiKeyForProvider("custom-cloud"), "test-secret");
assert.equal(getAllProviders()["custom-cloud"].apiKey, undefined);
assert.equal(getAllProviders()["custom-cloud"].hasApiKey, true);
setAgentProviderKey("custom-cloud");
assert.equal(getAgentProviderKey(), "custom-cloud");

const oldFetch = globalThis.fetch;
let captured;
globalThis.fetch = async (url, options) => {
  captured = { url: String(url), options };
  return { ok: true, json: async () => ({ choices: [{ message: { content: "OK" } }] }) };
};
assert.equal(await callAgentProvider("custom-cloud", "test", { systemPrompt: "reply OK" }), "OK");
assert.equal(captured.url, "https://api.example.test/v1/chat/completions");
assert.match(captured.options.headers.Authorization, /test-secret/);
globalThis.fetch = async () => {
  captured = { attempts: (captured?.attempts || 0) + 1 };
  throw new Error("custom endpoint down");
};
captured = null;
await assert.rejects(() => callAgentProvider("custom-cloud", "private prompt"), /custom endpoint down/);
assert.equal(captured.attempts, 1);
globalThis.fetch = async () => ({
  ok: false,
  status: 401,
  text: async () => "rejected test-secret",
});
await assert.rejects(
  () => callAgentProvider("custom-cloud", "private prompt"),
  (error) => !error.message.includes("test-secret"),
);
globalThis.fetch = oldFetch;

const owner = { isOwner: true };
const catalog = await handleAgentSetupCommand(owner, "llm models");
assert.match(catalog, /deepseek-coder-6-7b/);
assert.match(catalog, /deepseek-coder:6\.7b/);
let ollamaArgs;
let progressUpdates = 0;
_setOllamaRunnerForTest(async (args, onProgress) => {
  ollamaArgs = args;
  await onProgress("download running");
});
const localModelReply = await handleAgentSetupCommand(owner, "llm pull deepseek-coder-6-7b", {
  onProgress: async () => { progressUpdates += 1; },
});
assert.deepEqual(ollamaArgs, ["pull", "deepseek-coder:6.7b"]);
assert.equal(progressUpdates, 2);
assert.match(localModelReply, /berhasil diunduh dan didaftarkan/);
assert.match(localModelReply, /llm use ollama-deepseek-coder-6-7b/);
assert.equal(getAgentProviderKey(), "custom-cloud");
assert.equal(resolveProvider("ollama-deepseek-coder-6-7b").chatEndpoint,
  "http://127.0.0.1:11434/v1/chat/completions");
assert.match(await handleAgentSetupCommand(owner, "llm use builtin"), /konfigurasi bawaan/);
assert.equal(getAgentProviderKey(), "");
await handleAgentSetupCommand(owner, "llm use custom-cloud");
await assert.rejects(
  () => handleAgentSetupCommand(owner, "llm pull https://example.test/model"),
  /ID model tidak ada di katalog aman/,
);
assert.match(await handleAgentSetupCommand({ isOwner: false }, "llm pull deepseek-r1-7b"),
  /hanya bisa dilakukan owner/);
assert.equal(removeCustomProvider("ollama-deepseek-coder-6-7b"), true);
_setOllamaRunnerForTest(null);

const installed = await handleAgentSetupCommand(
  owner,
  "llm add agent-local http://localhost:11434/v1/chat/completions qwen3 test-api-secret",
);
assert.match(installed, /API key tersimpan/);
assert.doesNotMatch(installed, /test-api-secret/);
const providerList = await handleAgentSetupCommand(owner, "llm list");
assert.match(providerList, /ollama-local/);
assert.doesNotMatch(providerList, /test-api-secret/);
assert.match(await handleAgentSetupCommand(
  { isOwner: true, isGroup: true },
  "llm add group-secret https://api.example.test/v1/chat/completions model test-secret",
), /chat pribadi/);
assert.match(await handleAgentSetupCommand({ isOwner: false }, "llm off"), /hanya bisa dilakukan owner/);

const skillReply = await handleAgentSetupCommand(
  owner,
  "skill add custom-research-notes :: collectible research workflow :: Gather relevant facts, compare sources, and summarize the findings clearly.",
);
assert.match(skillReply, /terpasang sebagai panduan teks/);
const skill = listCustomSkills()[0];
assert.equal(skill.name, "custom-research-notes");
assert.match(skillsBlock("custom research"), /Gather relevant facts/);
assert.equal(listCustomSkills().length, 1);
assert.equal(removeCustomSkill("custom-research-notes"), true);
assert.equal(listCustomSkills().length, 0);

assert.equal(removeCustomProvider("custom-cloud"), true);
assert.equal(getAgentProviderKey(), "");
assert.deepEqual(listCustomProviders().map((provider) => provider.key), ["ollama-local", "agent-local"]);
_setProviderDbForTest(null);
_setSkillsDatabaseForTest(null);
console.log("Agent setup E2E passed.");
