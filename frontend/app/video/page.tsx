"use client";
import { useState } from "react";

/** Video studio: topic -> MoneyPrinterTurbo short video via Social Manager /video. */
export default function VideoPage() {
  const [subject, setSubject] = useState("");
  const [aspect, setAspect] = useState("9:16");
  const [status, setStatus] = useState("");
  const [videoUrl, setVideoUrl] = useState("");

  async function generate() {
    setStatus("Creating task…"); setVideoUrl("");
    const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001";
    const headers = { "Content-Type": "application/json" };
    const res = await fetch(`${base}/video/generate`, {
      method: "POST", headers,
      body: JSON.stringify({ video_subject: subject, video_aspect: aspect }),
    });
    const data = await res.json();
    const taskId = data?.data?.task_id;
    if (!taskId) { setStatus(`Failed: ${JSON.stringify(data)}`); return; }
    setStatus(`Rendering task ${taskId}…`);
    for (let i = 0; i < 200; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const t = await (await fetch(`${base}/video/tasks/${taskId}`, { headers })).json();
      const task = t?.data || t;
      if (task?.state === 1 && task?.videos?.length) {
        setVideoUrl(`${base}/video/download/${taskId}/${String(task.videos[0]).split("/").pop()}`);
        setStatus("Done"); return;
      }
      if (task?.state === -1) { setStatus("Render failed"); return; }
    }
    setStatus("Still rendering — check tasks later");
  }

  return (
    <main style={{ maxWidth: 640, margin: "40px auto", padding: 16 }}>
      <h1>Video Studio</h1>
      <p>Topic in, HD short video out — script, voice, subtitles, music and render included.</p>
      <input value={subject} onChange={(e) => setSubject(e.target.value)}
        placeholder="Video topic, e.g. How AI changes daily life"
        style={{ width: "100%", padding: 12, marginBottom: 12 }} />
      <select value={aspect} onChange={(e) => setAspect(e.target.value)} style={{ padding: 12, marginRight: 12 }}>
        <option value="9:16">Vertical 9:16 (Shorts/Reels/TikTok)</option>
        <option value="16:9">Horizontal 16:9</option>
        <option value="1:1">Square 1:1</option>
      </select>
      <button onClick={generate} disabled={!subject} style={{ padding: "12px 20px" }}>Generate video</button>
      {status && <p>{status}</p>}
      {videoUrl && <video src={videoUrl} controls style={{ width: "100%", marginTop: 16 }} />}
    </main>
  );
}
