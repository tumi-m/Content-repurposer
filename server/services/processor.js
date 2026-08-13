import { queries } from "../db.js";

const CLAUDE_API_URL = "https://api.anthropic.com/v1/messages";
const CLAUDE_MODEL = "claude-haiku-4-5-20251001";
const MAX_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 2000;

/**
 * Process a transcript through Claude to generate repurposed content.
 * Produces 10 output formats in a single API call.
 * Returns the parsed content object.
 */
export async function processContent(job) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY environment variable is not set"
    );
  }

  const prompt = buildPrompt(job);
  const response = await callClaudeWithRetry(apiKey, prompt);

  // Parse the JSON response from Claude
  const content = parseClaudeResponse(response);
  validateContent(content);

  return content;
}

/**
 * Build the prompt that instructs Claude to generate all 10 content formats.
 */
function buildPrompt(job) {
  const { transcript, source_title, client_name, notes } = job;

  return `You are a content repurposing expert. Given the following transcript from a ${job.content_type} source, generate derivative content for multiple platforms.

SOURCE TITLE: ${source_title || "Untitled"}
CLIENT: ${client_name}
${notes ? `ADDITIONAL NOTES: ${notes}` : ""}

TRANSCRIPT:
${transcript}

Generate the following 10 content formats as a single JSON object. Follow the character limits STRICTLY - content that exceeds limits is unusable.

{
  "twitter_thread": {
    "description": "A Twitter/X thread of 5-10 tweets",
    "tweets": ["tweet1", "tweet2", ...],
    "constraints": "Each tweet MUST be 280 characters or fewer. Include relevant hashtags."
  },
  "linkedin_post": {
    "description": "A professional LinkedIn post",
    "text": "...",
    "constraints": "MUST be 3000 characters or fewer. Professional tone, include line breaks for readability."
  },
  "instagram_caption": {
    "description": "An engaging Instagram caption",
    "text": "...",
    "constraints": "MUST be 2200 characters or fewer. Include relevant hashtags at the end."
  },
  "facebook_post": {
    "description": "A Facebook post optimized for engagement",
    "text": "...",
    "constraints": "MUST be 2000 characters or fewer. Conversational tone."
  },
  "pinterest_pins": {
    "description": "3-5 Pinterest pin descriptions",
    "pins": [{"title": "...", "description": "..."}],
    "constraints": "Each description MUST be 500 characters or fewer. Titles under 100 characters."
  },
  "blog_summary": {
    "description": "A concise blog post summary/abstract",
    "title": "...",
    "text": "...",
    "constraints": "Summary should be 200-400 words."
  },
  "email_newsletter": {
    "description": "An email newsletter section",
    "subject_line": "...",
    "preview_text": "...",
    "body": "...",
    "constraints": "Subject under 60 characters. Body 300-500 words."
  },
  "key_quotes": {
    "description": "8-12 standout quotes from the content",
    "quotes": ["quote1", "quote2", ...],
    "constraints": "Each quote should be impactful, 1-3 sentences. Suitable for quote graphics."
  },
  "seo_metadata": {
    "description": "SEO-optimized metadata",
    "meta_title": "...",
    "meta_description": "...",
    "keywords": ["kw1", "kw2", ...],
    "constraints": "Title under 60 chars. Description under 160 chars. 5-10 keywords."
  },
  "content_outline": {
    "description": "A structured outline for repurposing into a long-form article",
    "title": "...",
    "sections": [{"heading": "...", "bullet_points": ["...", "..."]}],
    "constraints": "5-8 sections with 3-5 bullet points each."
  }
}

IMPORTANT RULES:
1. Return ONLY valid JSON - no markdown code fences, no extra text before or after.
2. The response must be a single JSON object with exactly the 10 keys listed above.
3. STRICTLY enforce all character limits. Truncate and rephrase rather than exceed limits.
4. Every tweet in twitter_thread MUST be under 280 characters.
5. LinkedIn post MUST be under 3000 characters.
6. Each Pinterest pin description MUST be under 500 characters.
7. Maintain the original voice and key messages from the source content.
8. Make content platform-native - what works on Twitter is different from LinkedIn.`;
}

/**
 * Call Claude API with retry logic for 429 (rate limit) and 5xx errors.
 * Uses exponential backoff: 2s, 4s, 8s.
 */
async function callClaudeWithRetry(apiKey, prompt) {
  let lastError = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(CLAUDE_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: CLAUDE_MODEL,
          max_tokens: 8192,
          messages: [
            {
              role: "user",
              content: prompt,
            },
          ],
        }),
      });

      // Retry on rate limit or server errors
      if (response.status === 429 || response.status >= 500) {
        const retryAfter = response.headers.get("retry-after");
        const delay = retryAfter
          ? parseInt(retryAfter, 10) * 1000
          : RETRY_BASE_DELAY_MS * Math.pow(2, attempt);

        lastError = new Error(
          `Claude API returned ${response.status}: ${response.statusText}`
        );

        if (attempt < MAX_RETRIES) {
          console.log(
            `Claude API ${response.status}, retrying in ${delay}ms (attempt ${attempt + 1}/${MAX_RETRIES})...`
          );
          await sleep(delay);
          continue;
        }
        throw lastError;
      }

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(
          `Claude API error ${response.status}: ${errorBody}`
        );
      }

      const data = await response.json();

      // Extract text content from Claude's response
      const textBlock = data.content?.find((block) => block.type === "text");
      if (!textBlock?.text) {
        throw new Error("Claude API returned no text content");
      }

      return textBlock.text;
    } catch (err) {
      // Network errors are retryable
      if (
        err.name === "TypeError" &&
        err.message.includes("fetch") &&
        attempt < MAX_RETRIES
      ) {
        const delay = RETRY_BASE_DELAY_MS * Math.pow(2, attempt);
        console.log(
          `Network error, retrying in ${delay}ms (attempt ${attempt + 1}/${MAX_RETRIES})...`
        );
        await sleep(delay);
        lastError = err;
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error("Claude API call failed after all retries");
}

/**
 * Parse Claude's response text as JSON.
 * Handles cases where the response might be wrapped in markdown code fences.
 */
function parseClaudeResponse(responseText) {
  let text = responseText.trim();

  // Strip markdown code fences if present
  if (text.startsWith("```")) {
    text = text.replace(/^```(?:json)?\s*\n?/, "").replace(/\n?```\s*$/, "");
  }

  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(
      `Failed to parse Claude response as JSON: ${err.message}\nResponse starts with: ${text.slice(0, 200)}`
    );
  }
}

/**
 * Validate the generated content meets platform constraints.
 * Logs warnings for violations but does not throw (content is still usable).
 */
function validateContent(content) {
  const warnings = [];

  // Validate Twitter thread
  if (content.twitter_thread?.tweets) {
    content.twitter_thread.tweets.forEach((tweet, i) => {
      if (tweet.length > 280) {
        warnings.push(
          `Tweet ${i + 1} exceeds 280 chars (${tweet.length})`
        );
        // Truncate to 280
        content.twitter_thread.tweets[i] = tweet.slice(0, 277) + "...";
      }
    });
  }

  // Validate LinkedIn post
  if (content.linkedin_post?.text?.length > 3000) {
    warnings.push(
      `LinkedIn post exceeds 3000 chars (${content.linkedin_post.text.length})`
    );
    content.linkedin_post.text =
      content.linkedin_post.text.slice(0, 2997) + "...";
  }

  // Validate Instagram caption
  if (content.instagram_caption?.text?.length > 2200) {
    warnings.push(
      `Instagram caption exceeds 2200 chars (${content.instagram_caption.text.length})`
    );
    content.instagram_caption.text =
      content.instagram_caption.text.slice(0, 2197) + "...";
  }

  // Validate Pinterest pins
  if (content.pinterest_pins?.pins) {
    content.pinterest_pins.pins.forEach((pin, i) => {
      if (pin.description?.length > 500) {
        warnings.push(
          `Pinterest pin ${i + 1} description exceeds 500 chars (${pin.description.length})`
        );
        content.pinterest_pins.pins[i].description =
          pin.description.slice(0, 497) + "...";
      }
    });
  }

  // Validate SEO metadata
  if (content.seo_metadata) {
    if (content.seo_metadata.meta_title?.length > 60) {
      warnings.push(
        `SEO title exceeds 60 chars (${content.seo_metadata.meta_title.length})`
      );
      content.seo_metadata.meta_title =
        content.seo_metadata.meta_title.slice(0, 57) + "...";
    }
    if (content.seo_metadata.meta_description?.length > 160) {
      warnings.push(
        `SEO description exceeds 160 chars (${content.seo_metadata.meta_description.length})`
      );
      content.seo_metadata.meta_description =
        content.seo_metadata.meta_description.slice(0, 157) + "...";
    }
  }

  if (warnings.length > 0) {
    console.warn(
      `Content validation warnings:\n  - ${warnings.join("\n  - ")}`
    );
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
