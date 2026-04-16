import { Router, type IRouter } from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";

const router: IRouter = Router();

const voiceDir = path.join(process.cwd(), "voice");

// Upload voice audio → save to disk → return URL
router.post("/voice/upload", async (req, res): Promise<void> => {
  const { data, mimeType = "audio/webm" } = req.body;
  if (!data) {
    res.status(400).json({ error: "No audio data" });
    return;
  }

  try {
    fs.mkdirSync(voiceDir, { recursive: true });

    const ext = mimeType.includes("mp4") || mimeType.includes("m4a")
      ? "m4a"
      : mimeType.includes("ogg")
      ? "ogg"
      : "webm";

    const filename = `${crypto.randomUUID()}.${ext}`;
    const filepath = path.join(voiceDir, filename);
    const buffer = Buffer.from(data, "base64");
    fs.writeFileSync(filepath, buffer);

    res.json({ url: `/api/voice/${filename}` });
  } catch (err) {
    res.status(500).json({ error: "Failed to save audio" });
  }
});

// Serve voice files
router.get("/voice/:filename", (req, res): void => {
  const filename = req.params.filename;
  if (!/^[\w\-.]+$/.test(filename)) {
    res.status(400).json({ error: "Invalid filename" });
    return;
  }
  const filepath = path.join(voiceDir, filename);
  if (!fs.existsSync(filepath)) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const ext = path.extname(filename).slice(1);
  const mimeMap: Record<string, string> = {
    webm: "audio/webm",
    ogg: "audio/ogg",
    m4a: "audio/mp4",
    mp3: "audio/mpeg",
  };
  res.setHeader("Content-Type", mimeMap[ext] ?? "audio/webm");
  res.setHeader("Cache-Control", "public, max-age=31536000");
  res.sendFile(filepath);
});

export default router;
