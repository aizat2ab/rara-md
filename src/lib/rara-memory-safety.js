const AUTH_LABEL = /\b(?:password|passwd|pwd|passphrase|passcode|pin(?:\s+code)?|kata\s+sandi|api[\s_-]*key|access[\s_-]*token|refresh[\s_-]*token|token|secret|credential|authorization|bearer|private\s+key|recovery\s+code|otp|2fa|mfa)\b/i;
const AUTH_TOKEN = /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|sk-[A-Za-z0-9_-]{20,})\b/i;
const JWT = /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b/;
const PRIVATE_KEY = /-----BEGIN (?:RSA |OPENSSH |EC |DSA )?PRIVATE KEY-----/i;

export function containsSensitiveAuthInfo(value) {
  const text = String(value || "");
  return AUTH_LABEL.test(text) || AUTH_TOKEN.test(text) || JWT.test(text) || PRIVATE_KEY.test(text);
}
