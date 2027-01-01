"use strict";
/**
 * MoneyPrinterTurbo client — full upstream API surface.
 * Upstream: harry0703/MoneyPrinterTurbo (MIT License).
 * Fork: princeflexzy0/MoneyPrinterTurbo.
 * Runs as its own service (see docker-compose.video.yml); this client is
 * the only place Social Manager talks to it. No upstream code is copied.
 */
const DEFAULT_BASE = "http://localhost:8080";

function createClient(opts = {}) {
  const baseUrl = (opts.baseUrl || process.env.MONEYPRINTERTURBO_URL || DEFAULT_BASE).replace(/\/$/, "");
  const apiKey = opts.apiKey || process.env.MONEYPRINTERTURBO_API_KEY || "";
  const timeoutMs = opts.timeoutMs || Number(process.env.MONEYPRINTERTURBO_TIMEOUT_MS || 30000);
  const fetchImpl = opts.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== "function") throw new Error("fetch is required (Node 18+)");

  async function request(method, path, { body, formData, raw = false, headers = {} } = {}) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(`${baseUrl}${path}`, {
        method,
        signal: ctrl.signal,
        headers: {
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(apiKey ? { "x-api-key": apiKey } : {}),
          ...headers,
        },
        body: formData || (body !== undefined ? JSON.stringify(body) : undefined),
      });
      if (raw) return res;
      const text = await res.text();
      let data; try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
      if (!res.ok) {
        const err = new Error(`MoneyPrinterTurbo ${method} ${path} failed (${res.status})`);
        err.status = res.status; err.data = data; throw err;
      }
      return data;
    } finally { clearTimeout(timer); }
  }
  const enc = encodeURIComponent;
  return {
    baseUrl,
    ping: () => request("GET", "/ping"),
    // LLM: script, material search terms, social metadata (title/description/tags)
    createScript: (body) => request("POST", "/api/v1/scripts", { body }),
    createTerms: (body) => request("POST", "/api/v1/terms", { body }),
    createSocialMetadata: (body) => request("POST", "/api/v1/social-metadata", { body }),
    // Generation pipeline: full video, subtitle-only, audio-only.
    // Body is passed through untouched so every upstream option works:
    // subject/script/language, materials (stock/local/AI-generated),
    // voice/TTS provider, subtitles, BGM, aspect 9:16|16:9|1:1,
    // batch count, cross-post to TikTok/Instagram/YouTube Shorts.
    createVideo: (body) => request("POST", "/api/v1/videos", { body }),
    createSubtitle: (body) => request("POST", "/api/v1/subtitle", { body }),
    createAudio: (body) => request("POST", "/api/v1/audio", { body }),
    // Tasks
    listTasks: (page = 1, pageSize = 10) => request("GET", `/api/v1/tasks?page=${page}&page_size=${pageSize}`),
    getTask: (id) => request("GET", `/api/v1/tasks/${enc(id)}`),
    deleteTask: (id) => request("DELETE", `/api/v1/tasks/${enc(id)}`),
    // Background music library
    listMusics: () => request("GET", "/api/v1/musics"),
    uploadMusic: (formData) => request("POST", "/api/v1/musics", { formData }),
    // Local video/image materials
    listMaterials: () => request("GET", "/api/v1/video_materials"),
    uploadMaterial: (formData) => request("POST", "/api/v1/video_materials", { formData }),
    // Artifacts (raw Response so routes can stream through)
    streamFile: (filePath, headers) => request("GET", `/api/v1/stream/${filePath.split("/").map(enc).join("/")}`, { raw: true, headers }),
    downloadFile: (filePath) => request("GET", `/api/v1/download/${filePath.split("/").map(enc).join("/")}`, { raw: true }),
    /** Poll a task until complete/failed or timeout. */
    async waitForTask(id, { intervalMs = 3000, timeoutMs: waitMs = 15 * 60 * 1000 } = {}) {
      const start = Date.now();
      for (;;) {
        const res = await this.getTask(id);
        const task = res && res.data ? res.data : res;
        const state = task && (task.state ?? task.status);
        if (state === 1 || state === "complete" || state === "completed") return task;
        if (state === -1 || state === "failed") throw new Error(`Video task ${id} failed`);
        if (Date.now() - start > waitMs) throw new Error(`Video task ${id} timed out`);
        await new Promise((r) => setTimeout(r, intervalMs));
      }
    },
  };
}
module.exports = { createClient, DEFAULT_BASE };
