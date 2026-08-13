import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import fs from "fs";
import { queries } from "../db.js";

const router = Router();

// GET /api/jobs — list jobs with pagination
router.get("/", (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 20, 100);
  const offset = parseInt(req.query.offset) || 0;

  const jobs = queries.listJobs.all(limit, offset);
  const { count: total } = queries.countJobs.get();

  res.json({ jobs, total, limit, offset });
});

// GET /api/jobs/stats — dashboard statistics
router.get("/stats", (req, res) => {
  res.json(queries.getStats());
});

// GET /api/jobs/:id — single job with assets
router.get("/:id", (req, res) => {
  const job = queries.getJob.get(req.params.id);
  if (!job) {
    return res.status(404).json({ error: "Job not found" });
  }

  const assets = queries.getJobAssets.all(req.params.id);
  res.json({ job, assets });
});

// POST /api/jobs — create a new job
router.post("/", (req, res) => {
  const { source_url, raw_text, client_name, client_email, notes } = req.body;

  if (!client_name) {
    return res.status(400).json({ error: "client_name is required" });
  }

  if (!source_url && !raw_text) {
    return res
      .status(400)
      .json({ error: "Either source_url or raw_text is required" });
  }

  // Detect content type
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

  // Check for duplicate URL submissions
  if (source_url) {
    const existing = queries.findDuplicate.get(source_url);
    if (existing) {
      return res.status(409).json({
        error: "This URL has already been submitted",
        existing_job_id: existing.id,
        existing_status: existing.status,
      });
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

  // If raw text, store it directly as transcript
  if (contentType === "raw_text" && raw_text) {
    const wordCount = raw_text.trim().split(/\s+/).length;
    queries.updateJobTranscript.run(
      raw_text,
      wordCount,
      "Raw Text Submission",
      id
    );
  }

  const job = queries.getJob.get(id);

  res.status(201).json({
    job,
    message: "Job submitted successfully. Processing will begin shortly.",
  });
});

// GET /api/jobs/:id/assets/:filename — serve an asset file
router.get("/:id/assets/*", (req, res) => {
  const jobId = req.params.id;
  const filename = req.params[0];

  const job = queries.getJob.get(jobId);
  if (!job) {
    return res.status(404).json({ error: "Job not found" });
  }

  const assetPath = path.join(
    process.cwd(),
    "data",
    "jobs",
    jobId,
    filename
  );

  if (!fs.existsSync(assetPath)) {
    return res.status(404).json({ error: "Asset not found" });
  }

  // Prevent directory traversal
  const resolvedPath = path.resolve(assetPath);
  const jobDir = path.resolve(path.join(process.cwd(), "data", "jobs", jobId));
  if (!resolvedPath.startsWith(jobDir)) {
    return res.status(403).json({ error: "Access denied" });
  }

  res.sendFile(resolvedPath);
});

export default router;
