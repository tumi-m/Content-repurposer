import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const execFileAsync = promisify(execFile);
const SCRIPTS_DIR = path.join(__dirname, "..", "..", "scripts");

export async function downloadSource(job, workDir) {
  const { content_type, source_url } = job;
  const downloadDir = path.join(workDir, "downloads");
  await fs.mkdir(downloadDir, { recursive: true });

  if (content_type === "raw_text") {
    return null;
  }

  if (!source_url) {
    throw new Error(
      `Source URL is required for content type: ${content_type}`
    );
  }

  switch (content_type) {
    case "youtube": {
      const outputPath = path.join(downloadDir, "audio.mp3");
      await execFileAsync(
        "yt-dlp",
        [
          "--extract-audio",
          "--audio-format",
          "mp3",
          "--audio-quality",
          "0",
          "-o",
          path.join(downloadDir, "audio.%(ext)s"),
          source_url,
        ],
        { timeout: 300_000 }
      );
      await assertFileExists(outputPath);
      return outputPath;
    }

    case "podcast": {
      const outputPath = path.join(downloadDir, "episode.mp3");
      const response = await fetch(source_url);
      if (!response.ok) {
        throw new Error(
          `Failed to download podcast: ${response.status} ${response.statusText}`
        );
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      await fs.writeFile(outputPath, buffer);
      await assertFileExists(outputPath);
      return outputPath;
    }

    case "blog": {
      const outputPath = path.join(downloadDir, "article.html");
      const response = await fetch(source_url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; ContentRepurposer/1.0)",
        },
      });
      if (!response.ok) {
        throw new Error(
          `Failed to fetch blog: ${response.status} ${response.statusText}`
        );
      }
      const html = await response.text();
      await fs.writeFile(outputPath, html, "utf-8");
      return outputPath;
    }

    default:
      throw new Error(
        `Unsupported content type for download: ${content_type}`
      );
  }
}

export async function transcribe(job, workDir, downloadedFile) {
  const { content_type } = job;

  if (content_type === "raw_text") {
    return null;
  }

  if (content_type === "blog") {
    return transcribeBlog(downloadedFile);
  }

  return transcribeAudio(downloadedFile, workDir);
}

async function transcribeAudio(audioPath, workDir) {
  const outputDir = path.join(workDir, "transcription");
  await fs.mkdir(outputDir, { recursive: true });

  const scriptPath = path.join(SCRIPTS_DIR, "transcribe.sh");

  await execFileAsync("bash", [scriptPath, audioPath, outputDir, "base"], {
    timeout: 600_000,
    env: { ...process.env },
  });

  const transcriptPath = path.join(outputDir, "transcript.txt");
  const transcript = await fs.readFile(transcriptPath, "utf-8");
  const wordCount = countWords(transcript);

  if (wordCount < 50) {
    throw new Error(
      `Transcript too short (${wordCount} words) — possible transcription failure`
    );
  }

  return { transcript, wordCount, title: null };
}

async function transcribeBlog(htmlPath) {
  const html = await fs.readFile(htmlPath, "utf-8");

  const titleTagMatch = html.match(/<title[^>]*>(.*?)<\/title>/is);
  const h1Match = html.match(/<h1[^>]*>(.*?)<\/h1>/is);
  const title = (h1Match?.[1] || titleTagMatch?.[1] || "")
    .replace(/<[^>]+>/g, "")
    .trim();

  const text = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, "")
    .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, "")
    .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

  const wordCount = countWords(text);
  return { transcript: text, wordCount, title: title || null };
}

function countWords(text) {
  if (!text) return 0;
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

async function assertFileExists(filePath) {
  try {
    const stats = await fs.stat(filePath);
    if (stats.size === 0) {
      throw new Error(`Downloaded file is empty: ${filePath}`);
    }
  } catch (err) {
    if (err.code === "ENOENT") {
      throw new Error(
        `Expected file not found after download: ${filePath}`
      );
    }
    throw err;
  }
}
