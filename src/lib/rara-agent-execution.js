export function canRunToolsInParallel(calls, isSafe) {
  return Array.isArray(calls) && calls.length > 1 && calls.every((call) => isSafe(call));
}

export async function runAgentTool(call, exec, context, { signal, timeoutMs, retrySafe } = {}) {
  const attempts = retrySafe ? 2 : 1;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    if (signal?.aborted) return { ok: false, msg: "Tugas dibatalkan sebelum tool dijalankan." };
    const controller = new AbortController();
    const combinedSignal = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
    let timer;
    let abortHandler;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort(new Error("Tool timeout"));
          reject(new Error(`timeout setelah ${Math.ceil(timeoutMs / 1000)} detik`));
        }, Math.max(1, Number(timeoutMs) || 1));
      });
      const aborted = signal ? new Promise((resolve) => {
        abortHandler = () => resolve({ __agentAborted: true });
        if (signal.aborted) abortHandler();
        else signal.addEventListener("abort", abortHandler, { once: true });
      }) : new Promise(() => {});
      const raw = await Promise.race([
        Promise.resolve().then(() => exec(call, context, { signal: combinedSignal, attempt })),
        timeout,
        aborted,
      ]);
      if (raw?.__agentAborted) return { ok: false, msg: "Tugas dibatalkan." };
      if (!raw || typeof raw !== "object" || Array.isArray(raw) || typeof raw.ok !== "boolean") {
        return { ok: false, msg: "Hasil tool tidak valid; tidak dianggap berhasil." };
      }
      const result = {
        ...raw,
        ok: raw.ok,
        msg: String(raw.msg || (raw.ok ? "Tool melaporkan selesai." : "Tool gagal.")),
      };
      if (result.ok || attempt === attempts || raw.retryable === false) return result;
    } catch (error) {
      if (signal?.aborted) return { ok: false, msg: "Tugas dibatalkan." };
      if (attempt === attempts) return { ok: false, msg: `Gagal: ${error?.message || "error eksekusi"}` };
    } finally {
      if (timer) clearTimeout(timer);
      if (abortHandler) signal?.removeEventListener("abort", abortHandler);
    }
  }
  return { ok: false, msg: "Tool gagal setelah percobaan ulang yang aman." };
}
