import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const execFileAsync = promisify(execFile);
const SCRIPTS_DIR = path.join(__dirname, "..", "..", "scripts");
const TEMPLATES_DIR = path.join(__dirname, "..", "..", "templates");

/**
 * Generate all visual and text assets from processed content.
 * Returns an array of { assetType, filename, filePath, mimeType } objects.
 */
export async function generateAssets(job, content, workDir) {
  const assetsDir = path.join(workDir, "assets");
  await fs.mkdir(assetsDir, { recursive: true });

  // Create subdirectories for each asset type
  const subDirs = [
    "social",
    "images",
    "carousel",
    "audiograms",
    "text",
    "email",
    "seo",
  ];
  for (const dir of subDirs) {
    await fs.mkdir(path.join(assetsDir, dir), { recursive: true });
  }

  const assets = [];
  const errors = [];

  // Generate text-based assets (always succeeds - no external deps)
  const textAssets = await generateTextAssets(content, assetsDir);
  assets.push(...textAssets);

  // Generate JSON data files for each content format
  const jsonAssets = await generateJsonFiles(content, assetsDir);
  assets.push(...jsonAssets);

  // Generate quote images via shell script (graceful failure)
  try {
    const quoteAssets = await generateQuoteImages(content, assetsDir);
    assets.push(...quoteAssets);
  } catch (err) {
    errors.push(`Quote images: ${err.message}`);
  }

  // Generate carousel images via shell script (graceful failure)
  try {
    const carouselAssets = await generateCarouselImages(content, assetsDir);
    assets.push(...carouselAssets);
  } catch (err) {
    errors.push(`Carousel images: ${err.message}`);
  }

  // Generate audiogram assets via shell script (graceful failure)
  try {
    const audioAssets = await generateAudiogramAssets(
      job,
      content,
      workDir,
      assetsDir
    );
    assets.push(...audioAssets);
  } catch (err) {
    errors.push(`Audiograms: ${err.message}`);
  }

  if (errors.length > 0) {
    console.warn(
      `Asset generation warnings for job ${job.id}:\n  - ${errors.join("\n  - ")}`
    );
  }

  return assets;
}

/**
 * Write plain text files for social posts, email, etc.
 */
async function generateTextAssets(content, assetsDir) {
  const assets = [];

  // Twitter thread
  if (content.twitter_thread?.tweets) {
    const twitterText = content.twitter_thread.tweets
      .map((tweet, i) => `[${i + 1}/${content.twitter_thread.tweets.length}]\n${tweet}`)
      .join("\n\n---\n\n");
    const filePath = path.join(assetsDir, "social", "twitter_thread.txt");
    await fs.writeFile(filePath, twitterText, "utf-8");
    assets.push({
      assetType: "twitter_thread",
      filename: "twitter_thread.txt",
      filePath,
      mimeType: "text/plain",
    });
  }

  // LinkedIn post
  if (content.linkedin_post?.text) {
    const filePath = path.join(assetsDir, "social", "linkedin_post.txt");
    await fs.writeFile(filePath, content.linkedin_post.text, "utf-8");
    assets.push({
      assetType: "linkedin_post",
      filename: "linkedin_post.txt",
      filePath,
      mimeType: "text/plain",
    });
  }

  // Instagram caption
  if (content.instagram_caption?.text) {
    const filePath = path.join(assetsDir, "social", "instagram_caption.txt");
    await fs.writeFile(filePath, content.instagram_caption.text, "utf-8");
    assets.push({
      assetType: "instagram_caption",
      filename: "instagram_caption.txt",
      filePath,
      mimeType: "text/plain",
    });
  }

  // Facebook post
  if (content.facebook_post?.text) {
    const filePath = path.join(assetsDir, "social", "facebook_post.txt");
    await fs.writeFile(filePath, content.facebook_post.text, "utf-8");
    assets.push({
      assetType: "facebook_post",
      filename: "facebook_post.txt",
      filePath,
      mimeType: "text/plain",
    });
  }

  // Email newsletter
  if (content.email_newsletter) {
    const emailText = [
      `Subject: ${content.email_newsletter.subject_line || ""}`,
      `Preview: ${content.email_newsletter.preview_text || ""}`,
      "",
      content.email_newsletter.body || "",
    ].join("\n");
    const filePath = path.join(assetsDir, "email", "newsletter.txt");
    await fs.writeFile(filePath, emailText, "utf-8");
    assets.push({
      assetType: "email_newsletter",
      filename: "newsletter.txt",
      filePath,
      mimeType: "text/plain",
    });
  }

  // Blog summary
  if (content.blog_summary) {
    const summaryText = [
      `# ${content.blog_summary.title || "Summary"}`,
      "",
      content.blog_summary.text || "",
    ].join("\n");
    const filePath = path.join(assetsDir, "text", "blog_summary.md");
    await fs.writeFile(filePath, summaryText, "utf-8");
    assets.push({
      assetType: "blog_summary",
      filename: "blog_summary.md",
      filePath,
      mimeType: "text/markdown",
    });
  }

  // Content outline
  if (content.content_outline?.sections) {
    let outlineText = `# ${content.content_outline.title || "Content Outline"}\n\n`;
    for (const section of content.content_outline.sections) {
      outlineText += `## ${section.heading}\n`;
      if (section.bullet_points) {
        for (const point of section.bullet_points) {
          outlineText += `- ${point}\n`;
        }
      }
      outlineText += "\n";
    }
    const filePath = path.join(assetsDir, "text", "content_outline.md");
    await fs.writeFile(filePath, outlineText, "utf-8");
    assets.push({
      assetType: "content_outline",
      filename: "content_outline.md",
      filePath,
      mimeType: "text/markdown",
    });
  }

  // SEO metadata
  if (content.seo_metadata) {
    const seoText = [
      `Title: ${content.seo_metadata.meta_title || ""}`,
      `Description: ${content.seo_metadata.meta_description || ""}`,
      `Keywords: ${(content.seo_metadata.keywords || []).join(", ")}`,
    ].join("\n");
    const filePath = path.join(assetsDir, "seo", "metadata.txt");
    await fs.writeFile(filePath, seoText, "utf-8");
    assets.push({
      assetType: "seo_metadata",
      filename: "metadata.txt",
      filePath,
      mimeType: "text/plain",
    });
  }

  // Pinterest pins
  if (content.pinterest_pins?.pins) {
    const pinsText = content.pinterest_pins.pins
      .map(
        (pin, i) =>
          `Pin ${i + 1}:\nTitle: ${pin.title || ""}\nDescription: ${pin.description || ""}`
      )
      .join("\n\n---\n\n");
    const filePath = path.join(assetsDir, "social", "pinterest_pins.txt");
    await fs.writeFile(filePath, pinsText, "utf-8");
    assets.push({
      assetType: "pinterest_pins",
      filename: "pinterest_pins.txt",
      filePath,
      mimeType: "text/plain",
    });
  }

  return assets;
}

/**
 * Write JSON data files for each content format.
 * These can be consumed by external tools, templates, or scripts.
 */
async function generateJsonFiles(content, assetsDir) {
  const assets = [];

  // Write the full generated content as a single JSON file
  const fullPath = path.join(assetsDir, "content.json");
  await fs.writeFile(fullPath, JSON.stringify(content, null, 2), "utf-8");
  assets.push({
    assetType: "full_content",
    filename: "content.json",
    filePath: fullPath,
    mimeType: "application/json",
  });

  // Write key quotes as separate JSON (useful for quote image generation)
  if (content.key_quotes?.quotes) {
    const quotesPath = path.join(assetsDir, "images", "quotes.json");
    await fs.writeFile(
      quotesPath,
      JSON.stringify(content.key_quotes.quotes, null, 2),
      "utf-8"
    );
    assets.push({
      assetType: "key_quotes_data",
      filename: "quotes.json",
      filePath: quotesPath,
      mimeType: "application/json",
    });
  }

  return assets;
}

/**
 * Generate quote images using the external quote-images.sh script.
 */
async function generateQuoteImages(content, assetsDir) {
  if (!content.key_quotes?.quotes || content.key_quotes.quotes.length === 0) {
    return [];
  }

  const quotesJsonPath = path.join(assetsDir, "images", "quotes.json");
  const outputDir = path.join(assetsDir, "images");

  // Ensure the quotes JSON exists
  await fs.writeFile(
    quotesJsonPath,
    JSON.stringify(content.key_quotes.quotes, null, 2),
    "utf-8"
  );

  const scriptPath = path.join(SCRIPTS_DIR, "generate_quote_image.sh");
  await assertScriptExists(scriptPath);

  await execFileAsync(scriptPath, [quotesJsonPath, outputDir], {
    timeout: 120_000,
  });

  // Discover generated image files
  const assets = [];
  const files = await fs.readdir(outputDir);
  for (const file of files) {
    if (file.match(/^quote[-_]\d+\.(png|jpg|svg)$/i)) {
      assets.push({
        assetType: "quote_image",
        filename: file,
        filePath: path.join(outputDir, file),
        mimeType: getMimeType(file),
      });
    }
  }

  return assets;
}

/**
 * Generate carousel images using the external carousel.sh script.
 */
async function generateCarouselImages(content, assetsDir) {
  // Build carousel data from content outline or blog summary
  const carouselData = buildCarouselData(content);
  if (!carouselData || carouselData.slides.length === 0) {
    return [];
  }

  const carouselJsonPath = path.join(assetsDir, "carousel", "slides.json");
  const outputDir = path.join(assetsDir, "carousel");

  await fs.writeFile(
    carouselJsonPath,
    JSON.stringify(carouselData, null, 2),
    "utf-8"
  );

  const scriptPath = path.join(SCRIPTS_DIR, "generate_carousel.sh");
  await assertScriptExists(scriptPath);

  await execFileAsync(scriptPath, [carouselJsonPath, outputDir], {
    timeout: 120_000,
  });

  // Discover generated carousel files
  const assets = [];
  const files = await fs.readdir(outputDir);
  for (const file of files) {
    if (file.match(/^slide[-_]\d+\.(png|jpg|svg)$/i)) {
      assets.push({
        assetType: "carousel_slide",
        filename: file,
        filePath: path.join(outputDir, file),
        mimeType: getMimeType(file),
      });
    }
  }

  // Also register the slides JSON
  assets.push({
    assetType: "carousel_data",
    filename: "slides.json",
    filePath: carouselJsonPath,
    mimeType: "application/json",
  });

  return assets;
}

/**
 * Generate audiogram assets using the external audiogram.sh script.
 */
async function generateAudiogramAssets(job, content, workDir, assetsDir) {
  // Audiograms only make sense for audio/video content
  if (job.content_type !== "youtube" && job.content_type !== "podcast") {
    return [];
  }

  const audioFile = path.join(workDir, "downloads",
    job.content_type === "youtube" ? "audio.m4a" : "episode.mp3"
  );

  // Check if audio file exists
  try {
    await fs.access(audioFile);
  } catch {
    return []; // No audio file to work with
  }

  if (!content.key_quotes?.quotes || content.key_quotes.quotes.length === 0) {
    return [];
  }

  // Select top 3 quotes for audiograms
  const selectedQuotes = content.key_quotes.quotes.slice(0, 3);
  const quotesPath = path.join(assetsDir, "audiograms", "audiogram_quotes.json");
  await fs.writeFile(
    quotesPath,
    JSON.stringify(selectedQuotes, null, 2),
    "utf-8"
  );

  const outputDir = path.join(assetsDir, "audiograms");
  const scriptPath = path.join(SCRIPTS_DIR, "cut_audiogram.sh");
  await assertScriptExists(scriptPath);

  await execFileAsync(
    scriptPath,
    [audioFile, quotesPath, outputDir],
    { timeout: 300_000 }
  );

  // Discover generated audiogram files
  const assets = [];
  const files = await fs.readdir(outputDir);
  for (const file of files) {
    if (file.match(/^audiogram[-_]\d+\.(mp4|webm)$/i)) {
      assets.push({
        assetType: "audiogram",
        filename: file,
        filePath: path.join(outputDir, file),
        mimeType: file.endsWith(".mp4") ? "video/mp4" : "video/webm",
      });
    }
  }

  return assets;
}

/**
 * Build carousel data from content sections.
 */
function buildCarouselData(content) {
  const slides = [];

  // Use content outline sections as carousel slides
  if (content.content_outline?.sections) {
    const title = content.content_outline.title || "Key Takeaways";
    slides.push({ type: "title", text: title });

    for (const section of content.content_outline.sections.slice(0, 8)) {
      slides.push({
        type: "content",
        heading: section.heading,
        points: (section.bullet_points || []).slice(0, 3),
      });
    }

    slides.push({ type: "cta", text: "Follow for more insights!" });
  }

  return slides.length > 0 ? { slides } : null;
}

/**
 * Get MIME type from file extension.
 */
function getMimeType(filename) {
  const ext = path.extname(filename).toLowerCase();
  const types = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".json": "application/json",
    ".txt": "text/plain",
    ".md": "text/markdown",
  };
  return types[ext] || "application/octet-stream";
}

/**
 * Check that a shell script exists before trying to run it.
 */
async function assertScriptExists(scriptPath) {
  try {
    await fs.access(scriptPath, fs.constants.X_OK);
  } catch {
    throw new Error(
      `Script not found or not executable: ${scriptPath}`
    );
  }
}
