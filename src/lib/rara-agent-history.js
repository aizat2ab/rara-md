import { containsSensitiveAuthInfo } from "./rara-memory-safety.js";

const SETTING_KEY = "agentMemory";
const MAX_HISTORY = 20;

function getStore(db) {
  const value = db?.setting?.(SETTING_KEY);
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

export function agentHistoryKey(chat, sender) {
  if (!chat || !sender) return "";
  return `${chat}::${sender}`;
}

function cleanEntries(entries) {
  if (!Array.isArray(entries)) return [];
  return entries.filter((entry) =>
    entry &&
    typeof entry === "object" &&
    typeof entry.task === "string" &&
    typeof entry.summary === "string" &&
    !containsSensitiveAuthInfo(entry.task) &&
    !containsSensitiveAuthInfo(entry.summary)
  ).slice(-MAX_HISTORY);
}

export function getAgentHistoryEntries(db, chat, sender) {
  const key = agentHistoryKey(chat, sender);
  if (!key) return [];
  const store = getStore(db);
  const legacy = chat === sender && Array.isArray(store[chat]) ? store[chat] : [];
  const raw = Array.isArray(store[key]) ? store[key] : legacy;
  const clean = cleanEntries(raw);
  if (clean.length !== raw.length && db?.setting) {
    if (store[key] === raw) store[key] = clean;
    else if (legacy === raw) store[chat] = clean;
    db.setting(SETTING_KEY, store);
  }
  return clean;
}

export function getAgentHistory(db, chat, sender) {
  return getAgentHistoryEntries(db, chat, sender)
    .slice(-5)
    .map((entry) => `- [${entry.mode || "?"}] tugas: ${entry.task} → hasil: ${entry.summary}`);
}

export function saveAgentHistory(db, chat, sender, task, mode, answer) {
  const key = agentHistoryKey(chat, sender);
  const cleanTask = String(task || "").replace(/\s+/g, " ").trim().slice(0, 200);
  const cleanSummary = String(answer || "").replace(/\s+/g, " ").trim().slice(0, 200);
  if (!key || !db?.setting || !cleanTask || !cleanSummary) return false;
  if (containsSensitiveAuthInfo(cleanTask) || containsSensitiveAuthInfo(cleanSummary)) return false;

  const store = getStore(db);
  const history = getAgentHistoryEntries(db, chat, sender);
  if (chat === sender && !store[key] && Array.isArray(store[chat])) {
    delete store[chat];
  }
  history.push({
    t: Date.now(),
    task: cleanTask,
    mode: String(mode || "-").slice(0, 40),
    summary: cleanSummary,
  });
  store[key] = history.slice(-MAX_HISTORY);
  db.setting(SETTING_KEY, store);
  return true;
}

export function clearAgentHistoryForUser(db, sender) {
  if (!sender || !db?.setting) return 0;
  const store = getStore(db);
  let removed = 0;
  for (const key of Object.keys(store)) {
    if (key === sender || key.endsWith(`::${sender}`)) {
      delete store[key];
      removed++;
    }
  }
  if (removed) db.setting(SETTING_KEY, store);
  return removed;
}
