import { Router } from "express";
import OpenAI, { toFile } from "openai";

const router = Router();

router.post("/speechToText", async (req, res) => {
  const apiKey = req.headers["x-api-key"] as string;

  if (!apiKey) {
    res.status(401).json({ error: "No API key provided" });
    return;
  }

  const { base64 } = req.body;

  if (!base64) {
    res.status(400).json({ error: "No audio data provided" });
    return;
  }

  try {
    const openai = new OpenAI({ apiKey });
    const audioBuffer = Buffer.from(base64, "base64");
    const transcription = await openai.audio.transcriptions.create({
      file: await toFile(audioBuffer, "audio.wav", { type: "audio/wav" }),
      model: "whisper-1",
    });
    res.json({ text: transcription?.text });
  } catch (err: any) {
    const status = err?.status ?? 500;
    const message = err?.message ?? "Failed to transcribe audio";
    res.status(status).json({ error: message });
  }
});

export default router;
