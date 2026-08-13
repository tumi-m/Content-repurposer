import fs from "fs/promises";
import path from "path";

/**
 * Generate the delivery report and optionally send notification email.
 * Returns { assetsPath, deliveryUrl }.
 */
export async function deliverJob(job, content, assets, workDir) {
  // Generate the delivery report
  const reportPath = await generateDeliveryReport(job, content, assets, workDir);

  // Build the delivery URL (relative path for the static file server)
  const assetsPath = path.join("jobs", job.id);
  const deliveryUrl = `/assets/${job.id}/assets`;

  // Optionally send email notification
  if (job.client_email && process.env.RESEND_API_KEY) {
    try {
      await sendNotificationEmail(job, deliveryUrl);
    } catch (err) {
      console.warn(
        `Failed to send notification email for job ${job.id}: ${err.message}`
      );
      // Email failure is non-fatal - the job still completes
    }
  }

  return { assetsPath, deliveryUrl };
}

/**
 * Generate a markdown delivery report summarizing all generated assets.
 */
async function generateDeliveryReport(job, content, assets, workDir) {
  const reportLines = [
    `# Content Repurposing Delivery Report`,
    "",
    `**Job ID:** ${job.id}`,
    `**Client:** ${job.client_name}`,
    `**Source:** ${job.source_title || job.source_url || "Raw text input"}`,
    `**Content Type:** ${job.content_type}`,
    `**Word Count:** ${job.word_count || 0}`,
    `**Generated:** ${new Date().toISOString()}`,
    "",
    "---",
    "",
    "## Generated Assets",
    "",
  ];

  // Group assets by type
  const grouped = {};
  for (const asset of assets) {
    if (!grouped[asset.assetType]) {
      grouped[asset.assetType] = [];
    }
    grouped[asset.assetType].push(asset);
  }

  const typeLabels = {
    twitter_thread: "Twitter/X Thread",
    linkedin_post: "LinkedIn Post",
    instagram_caption: "Instagram Caption",
    facebook_post: "Facebook Post",
    pinterest_pins: "Pinterest Pins",
    blog_summary: "Blog Summary",
    email_newsletter: "Email Newsletter",
    content_outline: "Content Outline",
    seo_metadata: "SEO Metadata",
    full_content: "Full Content (JSON)",
    key_quotes_data: "Key Quotes Data",
    quote_image: "Quote Images",
    carousel_slide: "Carousel Slides",
    carousel_data: "Carousel Data",
    audiogram: "Audiograms",
  };

  for (const [type, typeAssets] of Object.entries(grouped)) {
    const label = typeLabels[type] || type;
    reportLines.push(`### ${label}`);
    reportLines.push("");
    for (const asset of typeAssets) {
      reportLines.push(`- \`${asset.filename}\` (${asset.mimeType})`);
    }
    reportLines.push("");
  }

  // Add content preview section
  reportLines.push("---");
  reportLines.push("");
  reportLines.push("## Content Preview");
  reportLines.push("");

  if (content.twitter_thread?.tweets) {
    reportLines.push("### Twitter Thread");
    reportLines.push("");
    content.twitter_thread.tweets.forEach((tweet, i) => {
      reportLines.push(
        `**${i + 1}.** ${tweet}`
      );
      reportLines.push("");
    });
  }

  if (content.linkedin_post?.text) {
    reportLines.push("### LinkedIn Post");
    reportLines.push("");
    reportLines.push(content.linkedin_post.text.slice(0, 500));
    if (content.linkedin_post.text.length > 500) {
      reportLines.push("...");
    }
    reportLines.push("");
  }

  if (content.key_quotes?.quotes) {
    reportLines.push("### Key Quotes");
    reportLines.push("");
    for (const quote of content.key_quotes.quotes) {
      reportLines.push(`> ${quote}`);
      reportLines.push("");
    }
  }

  const reportText = reportLines.join("\n");
  const reportPath = path.join(workDir, "delivery_report.md");
  await fs.writeFile(reportPath, reportText, "utf-8");

  return reportPath;
}

/**
 * Send a notification email via the Resend API.
 * Requires RESEND_API_KEY and optionally RESEND_FROM_EMAIL env vars.
 */
async function sendNotificationEmail(job, deliveryUrl) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;

  const fromEmail =
    process.env.RESEND_FROM_EMAIL || "noreply@contentrepurposer.com";
  const appUrl = process.env.APP_URL || "http://localhost:3001";
  const fullDeliveryUrl = `${appUrl}${deliveryUrl}`;

  const emailHtml = `
    <h2>Your repurposed content is ready!</h2>
    <p>Hi ${escapeHtml(job.client_name)},</p>
    <p>Your content from <strong>${escapeHtml(job.source_title || job.source_url || "your submission")}</strong> has been repurposed into multiple formats.</p>
    <p><a href="${escapeHtml(fullDeliveryUrl)}" style="display:inline-block;padding:12px 24px;background:#2563eb;color:#fff;text-decoration:none;border-radius:6px;">View Your Assets</a></p>
    <p>Generated assets include:</p>
    <ul>
      <li>Twitter/X thread</li>
      <li>LinkedIn post</li>
      <li>Instagram caption</li>
      <li>Facebook post</li>
      <li>Pinterest pins</li>
      <li>Blog summary</li>
      <li>Email newsletter section</li>
      <li>Quote images</li>
      <li>SEO metadata</li>
      <li>Content outline</li>
    </ul>
    <p style="color:#6b7280;font-size:0.875rem;">Job ID: ${job.id}</p>
  `.trim();

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [job.client_email],
      subject: `Your repurposed content is ready - ${job.source_title || "Content Delivery"}`,
      html: emailHtml,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Resend API error ${response.status}: ${errorBody}`);
  }

  console.log(`Notification email sent to ${job.client_email} for job ${job.id}`);
}

/**
 * Escape HTML special characters for safe email embedding.
 */
function escapeHtml(text) {
  if (!text) return "";
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
