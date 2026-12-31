import { spawn } from "node:child_process";
import { statfs } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const GIB = 1024 ** 3;
const PULL_TIMEOUT_MS = 60 * 60 * 1000;

export const LOCAL_MODEL_CATALOG = Object.freeze({
  "deepseek-coder-6-7b": {
    tag: "deepseek-coder:6.7b",
    sizeGiB: 3.8,
    provider: "ollama-deepseek-coder-6-7b",
  },
  "deepseek-r1-7b": {
    tag: "deepseek-r1:7b",
    sizeGiB: 4.7,
    provider: "ollama-deepseek-r1-7b",
  },
  "deepseek-r1-1-5b": {
    tag: "deepseek-r1:1.5b",
    sizeGiB: 1.1,
    provider: "ollama-deepseek-r1-1-5b",
  },
  "qwen2-5-3b": {
    tag: "qwen2.5:3b",
    sizeGiB: 1.9,
    provider: "ollama-qwen2-5-3b",
  },
});

let runnerForTest = null;
export function _setOllamaRunnerForTest(runner) {
  runnerForTest = runner;
}

function isRemoteOllamaHost() {
  const configured = String(process.env.OLLAMA_HOST || "").trim();
  if (!configured) return false;
  try {
    const url = new URL(configured.includes("://") ? configured : `http://${configured}`);
    return !["localhost", "127.0.0.1", "::1"].includes(url.hostname.replace(/^\[|\]$/g, ""));
  } catch {
    return true;
  }
}

async function checkDiskSpace(model) {
  if (isRemoteOllamaHost()) return;

  let directory = path.resolve(process.env.OLLAMA_MODELS || path.join(os.homedir(), ".ollama", "models"));
  let disk;
  while (true) {
    try {
      disk = await statfs(directory);
      break;
    } catch (error) {
      if (error?.code !== "ENOENT") throw new Error("Ruang disk untuk model Ollama tidak bisa diperiksa.");
      const parent = path.dirname(directory);
      if (parent === directory) throw new Error("Ruang disk untuk model Ollama tidak bisa diperiksa.");
      directory = parent;
    }
  }

  const freeBytes = Number(disk.bavail) * Number(disk.bsize);
  const requiredBytes = Math.ceil(model.sizeGiB * GIB * 1.15);
  if (freeBytes < requiredBytes) {
    const freeGiB = (freeBytes / GIB).toFixed(1);
    throw new Error(`Ruang kosong hanya ${freeGiB} GiB; model ini memerlukan sekitar ${(requiredBytes / GIB).toFixed(1)} GiB.`);
  }
}

function runOllamaPull(tag, onProgress) {
  if (runnerForTest) return runnerForTest(["pull", tag], onProgress);

  const binary = process.env.OLLAMA_BIN || "ollama";
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(binary, ["pull", tag], { stdio: ["ignore", "ignore", "pipe"] });
    } catch {
      reject(new Error("Ollama CLI tidak dapat dijalankan. Pasang Ollama dan coba lagi."));
      return;
    }

    let stderr = "";
    let settled = false;
    let progressTimer;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      clearInterval(progressTimer);
      if (error) reject(error);
      else resolve();
    };
    const timeout = setTimeout(() => {
      child.kill("SIGTERM");
      setTimeout(() => child.kill("SIGKILL"), 10_000).unref();
      finish(new Error("Unduh model melewati batas waktu 60 menit; proses dihentikan."));
    }, PULL_TIMEOUT_MS);
    timeout.unref();

    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => { stderr = (stderr + chunk).slice(-2000); });
    child.once("error", (error) => {
      if (error?.code === "ENOENT") {
        finish(new Error("Ollama CLI belum terpasang atau tidak ada di PATH."));
      } else {
        finish(new Error("Ollama gagal dijalankan."));
      }
    });
    child.once("close", (code) => {
      if (code === 0) return finish();
      const detail = stderr.replace(/\u001b\[[0-9;]*m/g, "").trim().split(/\r?\n/).at(-1)?.slice(0, 300);
      finish(new Error(`Ollama gagal mengunduh model${detail ? `: ${detail}` : ` (exit ${code ?? "tidak diketahui"})`}`));
    });

    let elapsed = 0;
    progressTimer = setInterval(() => {
      elapsed += 20;
      Promise.resolve(onProgress?.(`⬇️ Mengunduh dan memasang ${tag}... (${elapsed} detik)`)).catch(() => {});
    }, 20_000);
    progressTimer.unref();
  });
}

export async function installLocalOllamaModel(modelId, { onProgress } = {}) {
  const id = String(modelId || "").trim().toLowerCase();
  const model = LOCAL_MODEL_CATALOG[id];
  if (!model) throw new Error("ID model tidak ada di katalog aman. Gunakan llm models untuk melihat pilihan.");

  if (!runnerForTest) await checkDiskSpace(model);
  await onProgress?.(`⬇️ Mengunduh ${model.tag} (ukuran perkiraan ${model.sizeGiB} GiB) dari Ollama...`);
  await runOllamaPull(model.tag, onProgress);

  return { key: model.provider, tag: model.tag, sizeGiB: model.sizeGiB };
}

export function formatLocalModelCatalog() {
  return Object.entries(LOCAL_MODEL_CATALOG)
    .map(([id, model]) => `${id} — ${model.tag} (sekitar ${model.sizeGiB} GiB)`)
    .join("\n");
}
