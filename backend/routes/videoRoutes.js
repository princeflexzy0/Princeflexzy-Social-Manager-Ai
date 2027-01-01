"use strict";
/**
 * /video — full MoneyPrinterTurbo capability inside Social Manager.
 * Script -> terms -> voice -> subtitles -> music -> render -> cross-post,
 * plus task management, music/material libraries and artifact streaming.
 * Mounted behind internalAuth in server.js. Upstream MIT: harry0703.
 */
const express = require("express");
const { createClient } = require("../services/video/moneyPrinterTurboClient");

const router = express.Router();
let client = null;
const getClient = () => (client ||= createClient());

const wrap = (fn) => async (req, res) => {
  try { res.json(await fn(req)); }
  catch (e) { res.status(e.status || 502).json({ error: e.message, detail: e.data || null }); }
};

router.get("/health", wrap(async () => ({ service: "moneyprinterturbo", url: getClient().baseUrl, ping: await getClient().ping() })));
router.get("/capabilities", (req, res) => res.json({
  engine: "MoneyPrinterTurbo (harry0703, MIT) via princeflexzy0 fork",
  pipeline: ["script", "material terms", "stock/local/AI materials", "TTS voice", "subtitles", "background music", "render 9:16/16:9/1:1", "batch", "cross-post TikTok/Instagram/YouTube Shorts"],
  endpoints: ["POST /video/generate", "POST /video/scripts", "POST /video/terms", "POST /video/social-metadata",
    "POST /video/videos", "POST /video/subtitle", "POST /video/audio", "GET /video/tasks",
    "GET /video/tasks/:id", "DELETE /video/tasks/:id", "GET /video/musics", "GET /video/materials",
    "GET /video/stream/*", "GET /video/download/*"],
}));

/** One-call topic -> short video with Social Manager defaults. */
router.post("/generate", wrap(async (req) => {
  const b = req.body || {};
  if (!b.video_subject && !b.video_script) {
    const e = new Error("video_subject or video_script is required"); e.status = 400; throw e;
  }
  return getClient().createVideo({
    video_aspect: "9:16", video_source: "pexels", subtitle_enabled: true,
    bgm_type: "random", video_count: 1, ...b,
  });
}));

router.post("/scripts", wrap((req) => getClient().createScript(req.body)));
router.post("/terms", wrap((req) => getClient().createTerms(req.body)));
router.post("/social-metadata", wrap((req) => getClient().createSocialMetadata(req.body)));
router.post("/videos", wrap((req) => getClient().createVideo(req.body)));
router.post("/subtitle", wrap((req) => getClient().createSubtitle(req.body)));
router.post("/audio", wrap((req) => getClient().createAudio(req.body)));
router.get("/tasks", wrap((req) => getClient().listTasks(req.query.page, req.query.page_size)));
router.get("/tasks/:id", wrap((req) => getClient().getTask(req.params.id)));
router.delete("/tasks/:id", wrap((req) => getClient().deleteTask(req.params.id)));
router.get("/musics", wrap(() => getClient().listMusics()));
router.get("/materials", wrap(() => getClient().listMaterials()));

async function proxyFile(req, res, kind) {
  try {
    const filePath = [].concat(req.params.filePath || []).join("/");
    const upstream = kind === "stream"
      ? await getClient().streamFile(filePath, req.headers.range ? { range: req.headers.range } : {})
      : await getClient().downloadFile(filePath);
    res.status(upstream.status);
    for (const h of ["content-type", "content-length", "content-range", "accept-ranges", "content-disposition"]) {
      const v = upstream.headers.get(h); if (v) res.setHeader(h, v);
    }
    if (!upstream.body) return res.end();
    const { Readable } = require("stream");
    Readable.fromWeb(upstream.body).pipe(res);
  } catch (e) { res.status(e.status || 502).json({ error: e.message }); }
}
router.get("/stream/*filePath", (req, res) => proxyFile(req, res, "stream"));
router.get("/download/*filePath", (req, res) => proxyFile(req, res, "download"));

module.exports = router;
