import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { queries } from "../db.js";

const router = Router();

// POST /api/webhook/intake — external webhook for form submissions (Tally/Typeform/etc.)
router.post("/intake", (req, res) => {
  const { source_url, raw_text, client_name, client_email, notes } = req.body;

  if (!client_name) {
    return res.status(400).json({
      success: false,
      error: "client_name is required",
    });
  }

  if (!source_url && !raw_text) {
    return res.status(400).json({
      success: false,
      error: "Either source_url or raw_text is required",
    });
  }

  let contentType = "raw_text";
  if (source_url) {
    if (/youtube\.com\/watch|youtu\.be\//.test(source_url)) {
      contentType = "youtube";
    } else if (
      /\.(mp3|wav|m4a|ogg|flac)$/i.test(source_url) ||
      /anchor\.fm|podcasts\.apple\.com|spotify\.com/.test(source_url)
    ) {
      contentType = "podcast";
    } else if (/^https?:\/\/.+/.test(source_url)) {
      contentType = "blog";
    }
  }

  const id = `job_${uuidv4().split("-")[0]}`;

  queries.createJob.run(
    id,
    contentType,
    source_url || null,
    client_name,
    client_email || null,
    notes || null
  );

  if (contentType === "raw_text" && raw_text) {
    const wordCount = raw_text.trim().split(/\s+/).length;
    queries.updateJobTranscript.run(
      raw_text,
      wordCount,
      "Raw Text Submission",
      id
    );
  }

  res.status(201).json({
    success: true,
    job_id: id,
    message:
      "Content submitted successfully. You will receive a notification when processing is complete.",
    estimated_turnaround: "30-60 minutes",
  });
});

export default router;
