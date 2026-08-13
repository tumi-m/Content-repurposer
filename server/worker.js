import path from "path";
import fs from "fs/promises";
import { fileURLToPath } from "url";
import db, { queries } from "./db.js";
import { downloadSource, transcribe } from "./services/transcriber.js";
import { processContent } from "./services/processor.js";
import { generateAssets } from "./services/assets.js";
import { deliverJob } from "./services/delivery.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "..", "data");
const JOBS_DIR = path.join(DATA_DIR, "jobs");
const POLL_INTERVAL_MS = 5000;

let isProcessing = false;
let pollTimer = null;

export function startWorker() {
  console.log("Background worker started, polling every 5s...");

  fs.mkdir(JOBS_DIR, { recursive: true }).catch((err) => {
    console.error("Failed to create jobs directory:", err.message);
  });

  pollTimer = setInterval(async () => {
    if (isProcessing) return;

    try {
      await pollForJobs();
    } catch (err) {
      console.error("Worker poll error:", err.message);
    }
  }, POLL_INTERVAL_MS);
}

export function stopWorker() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

async function pollForJobs() {
  // Pick up jobs that are 'submitted' (new) or 'processing' (raw_text with transcript ready)
  const job = db
    .prepare(
      `SELECT * FROM jobs WHERE status IN ('submitted', 'processing')
       ORDER BY created_at ASC LIMIT 1`
    )
    .get();

  if (!job) return;

  isProcessing = true;
  try {
    await processJob(job.id);
  } finally {
    isProcessing = false;
  }
}

export async function processJob(jobId) {
  const job = queries.getJob.get(jobId);
  if (!job) {
    console.error(`Job ${jobId} not found`);
    return;
  }

  const workDir = path.join(JOBS_DIR, jobId);

  try {
    await fs.mkdir(workDir, { recursive: true });
    console.log(`Processing job ${jobId} (${job.content_type})...`);

    let jobWithTranscript = job;

    // If transcript already exists (raw_text jobs), skip download/transcribe
    if (job.transcript && job.word_count > 0) {
      console.log(
        `  [${jobId}] Transcript already available (${job.word_count} words)`
      );
      jobWithTranscript = job;
    } else {
      // Stage 1: Download source content
      queries.updateJobStatus.run("downloading", jobId);
      console.log(`  [${jobId}] Downloading source...`);
      const downloadedFile = await downloadSource(job, workDir);

      // Stage 2: Transcribe
      queries.updateJobStatus.run("transcribing", jobId);
      console.log(`  [${jobId}] Transcribing...`);
      const result = await transcribe(job, workDir, downloadedFile);

      if (result) {
        queries.updateJobTranscript.run(
          result.transcript,
          result.wordCount,
          result.title || job.source_title,
          jobId
        );
      }

      jobWithTranscript = queries.getJob.get(jobId);
    }

    // Stage 3: Process through Claude API
    queries.updateJobStatus.run("processing", jobId);
    console.log(
      `  [${jobId}] Generating content with Claude (${jobWithTranscript.word_count} words)...`
    );
    const content = await processContent(jobWithTranscript);

    queries.updateJobContent.run(JSON.stringify(content), jobId);

    // Stage 4: Generate assets
    queries.updateJobStatus.run("generating_assets", jobId);
    console.log(`  [${jobId}] Generating assets...`);
    const assets = await generateAssets(jobWithTranscript, content, workDir);

    for (const asset of assets) {
      queries.addAsset.run(
        jobId,
        asset.assetType,
        asset.filename,
        asset.filePath,
        asset.mimeType
      );
    }

    // Stage 5: Deliver
    queries.updateJobStatus.run("delivering", jobId);
    console.log(`  [${jobId}] Delivering...`);
    const { assetsPath, deliveryUrl } = await deliverJob(
      jobWithTranscript,
      content,
      assets,
      workDir
    );

    queries.updateJobComplete.run(assetsPath, deliveryUrl, jobId);
    console.log(
      `  [${jobId}] Completed! ${assets.length} assets generated.`
    );
  } catch (err) {
    console.error(`  [${jobId}] Failed: ${err.message}`);
    queries.updateJobError.run(err.message.slice(0, 1000), jobId);

    try {
      await fs.writeFile(
        path.join(workDir, "error.log"),
        `${new Date().toISOString()}\n${err.stack || err.message}\n`,
        "utf-8"
      );
    } catch {
      // ignore
    }
  }
}
