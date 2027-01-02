function normalizeJid(value) {
  return String(value || "").replace(/:\d+(?=@)/, "");
}

function isBotJid(value, botJids, botNumber) {
  const jid = String(value || "");
  return botJids.has(jid) ||
    botJids.has(normalizeJid(jid)) ||
    (!!botNumber && normalizeJid(jid).split("@")[0] === botNumber);
}

export function getMentionedAgentTask(m, sock) {
  if (!m?.isGroup || m.isCommand || m.fromMe) return null;

  const botId = sock?.user?.id || "";
  const botNumber = String(botId).split(":")[0].split("@")[0];
  const botJids = new Set([
    botId,
    normalizeJid(botId),
    sock?.user?.lid,
  ].filter(Boolean));
  const mentioned = Array.isArray(m.mentionedJid) ? m.mentionedJid : [];
  const isMentioned = mentioned.some((jid) => isBotJid(jid, botJids, botNumber));

  const quotedSender = m.quoted?.sender || m.quoted?.key?.participant || "";
  const isBotQuoted = !!m.quoted && (
    m.quoted.key?.fromMe === true ||
    isBotJid(quotedSender, botJids, botNumber)
  );
  if (!isMentioned && !isBotQuoted) return null;

  let task = String(m.body || m.text || "");
  if (botNumber) {
    task = task.replace(new RegExp(`@${botNumber}\\b`, "g"), " ");
  }
  task = task.replace(/\s+/g, " ").trim();
  return task || null;
}
