# Video generation — MoneyPrinterTurbo inside Social Manager

Full capability, not a subset. MoneyPrinterTurbo runs as its own service;
Social Manager talks to it through one client
(`backend/services/video/moneyPrinterTurboClient.js`) and exposes it under
`/video` (`backend/routes/videoRoutes.js`, behind internal auth).

- Upstream: https://github.com/harry0703/MoneyPrinterTurbo — **MIT License**
- Fork: https://github.com/princeflexzy0/MoneyPrinterTurbo
  (was 433 commits behind upstream; sync PR #1 brings it to latest main)
- No upstream code is copied into this repo; attribution stays upstream.

## What it does (all parts)
Topic/keyword → AI script → material search terms → stock (Pexels/Pixabay/
Coverr), local uploads, or AI-generated materials → TTS voice (Edge TTS free,
Azure, ElevenLabs, Gemini, etc.) → styled subtitles → background music
(random/local/AI, upload your own) → render 9:16 1080×1920, 16:9, or 1:1,
batch multiple videos → optional cross-post to TikTok, Instagram and
YouTube Shorts. Also: script-only, terms-only, social-metadata
(title/description/tags), subtitle-only, audio-only, task list/status/delete,
music & material libraries, stream/download of finished artifacts.

## Run it
```bash
docker compose -f docker-compose.video.yml up -d
```
Set provider keys in MoneyPrinterTurbo's own `config.toml` (LLM provider,
Pexels key, TTS, cross-post accounts) — never commit real keys.
Social Manager env: `MONEYPRINTERTURBO_URL` (default http://localhost:8080),
`MONEYPRINTERTURBO_API_KEY` (if the service api_key is set),
`MONEYPRINTERTURBO_TIMEOUT_MS`.

## API (Social Manager, internal-auth protected)
- `POST /video/generate` — one call: `{ "video_subject": "..." }`
  (defaults 9:16, Pexels, subtitles on, random BGM; every upstream field
  can be overridden, including cross-post options)
- `POST /video/scripts` · `POST /video/terms` · `POST /video/social-metadata`
- `POST /video/videos` · `POST /video/subtitle` · `POST /video/audio`
- `GET /video/tasks` · `GET /video/tasks/:id` · `DELETE /video/tasks/:id`
- `GET /video/musics` · `GET /video/materials`
- `GET /video/stream/<task>/<file>` · `GET /video/download/<task>/<file>`
- `GET /video/health` · `GET /video/capabilities`

Bodies pass through untouched, so new upstream options work without
changing Social Manager. Rendering is async: create, then poll the task.
