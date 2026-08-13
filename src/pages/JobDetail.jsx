import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { fetchJob, getAssetUrl } from "../lib/api";
import StatusBadge from "../components/StatusBadge";

/* ------------------------------------------------------------------ */
/*  Progress steps                                                     */
/* ------------------------------------------------------------------ */

const PIPELINE_STEPS = [
  { key: "submitted", label: "Submitted" },
  { key: "downloading", label: "Downloading" },
  { key: "transcribing", label: "Transcribing" },
  { key: "processing", label: "Processing" },
  { key: "generating_assets", label: "Assets" },
  { key: "delivering", label: "Delivery" },
  { key: "completed", label: "Complete" },
];

function stepIndex(status) {
  const idx = PIPELINE_STEPS.findIndex((s) => s.key === status);
  return idx === -1 ? 0 : idx;
}

function ProgressTracker({ status }) {
  const current = stepIndex(status);
  const isFailed = status === "failed";

  return (
    <div className="overflow-x-auto">
      <div className="flex items-center min-w-[500px] py-2">
        {PIPELINE_STEPS.map((step, i) => {
          const done = i < current;
          const active = i === current && !isFailed;
          const failed = isFailed && i === current;

          return (
            <div key={step.key} className="flex items-center flex-1 last:flex-none">
              <div className="flex flex-col items-center">
                <div
                  className={`flex items-center justify-center h-8 w-8 rounded-full border-2 text-xs font-bold transition-colors ${
                    done
                      ? "border-green-500 bg-green-500 text-white"
                      : active
                      ? "border-blue-500 bg-blue-50 text-blue-600"
                      : failed
                      ? "border-red-500 bg-red-50 text-red-600"
                      : "border-gray-200 bg-white text-gray-400"
                  }`}
                >
                  {done ? (
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                    </svg>
                  ) : failed ? (
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  ) : (
                    i + 1
                  )}
                </div>
                <span
                  className={`mt-1.5 text-xs font-medium whitespace-nowrap ${
                    done
                      ? "text-green-600"
                      : active
                      ? "text-blue-600"
                      : failed
                      ? "text-red-600"
                      : "text-gray-400"
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {i < PIPELINE_STEPS.length - 1 && (
                <div
                  className={`flex-1 h-0.5 mx-2 mt-[-18px] ${
                    done ? "bg-green-500" : "bg-gray-200"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Content tabs                                                       */
/* ------------------------------------------------------------------ */

const CONTENT_SECTIONS = [
  { key: "twitter_thread", label: "Twitter Thread", icon: "twitter" },
  { key: "linkedin_post", label: "LinkedIn Post", icon: "linkedin" },
  { key: "blog_summary", label: "Blog Summary", icon: "blog" },
  { key: "instagram_carousel", label: "Instagram Carousel", icon: "instagram" },
  { key: "email_newsletter", label: "Email Newsletter", icon: "email" },
  { key: "youtube_shorts_scripts", label: "YouTube Shorts", icon: "video" },
  { key: "tiktok_scripts", label: "TikTok Scripts", icon: "video" },
  { key: "pull_quotes", label: "Pull Quotes", icon: "quote" },
  { key: "seo_meta", label: "SEO Meta", icon: "seo" },
  { key: "key_takeaways", label: "Key Takeaways", icon: "takeaway" },
];

function TwitterThread({ content }) {
  if (!content) return null;
  const tweets = Array.isArray(content) ? content : [content];

  return (
    <div className="space-y-3">
      {tweets.map((tweet, i) => (
        <div key={i} className="flex gap-3">
          <div className="flex flex-col items-center">
            <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 text-xs font-bold shrink-0">
              {i + 1}
            </div>
            {i < tweets.length - 1 && <div className="w-0.5 flex-1 bg-gray-200 mt-1" />}
          </div>
          <div className="flex-1 bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-800 leading-relaxed">
            {typeof tweet === "string" ? tweet : tweet?.text || JSON.stringify(tweet)}
          </div>
        </div>
      ))}
    </div>
  );
}

function LinkedInPost({ content }) {
  if (!content) return null;
  const text = typeof content === "string" ? content : content?.text || JSON.stringify(content, null, 2);

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="h-12 w-12 rounded-full bg-blue-100 flex items-center justify-center">
          <span className="text-blue-600 font-bold text-sm">in</span>
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-900">LinkedIn Post</p>
          <p className="text-xs text-gray-500">Ready to publish</p>
        </div>
      </div>
      <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">{text}</div>
    </div>
  );
}

function BlogSummary({ content }) {
  if (!content) return null;
  const text = typeof content === "string" ? content : content?.text || content?.summary || JSON.stringify(content, null, 2);

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6 prose prose-sm max-w-none">
      <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">{text}</div>
    </div>
  );
}

function InstagramCarousel({ content }) {
  if (!content) return null;
  const slides = Array.isArray(content) ? content : [content];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {slides.map((slide, i) => (
        <div
          key={i}
          className="aspect-square bg-gradient-to-br from-purple-50 to-pink-50 border border-gray-200 rounded-xl p-4 flex flex-col justify-between"
        >
          <span className="text-xs font-semibold text-purple-600">Slide {i + 1}</span>
          <p className="text-xs text-gray-700 leading-relaxed line-clamp-6 mt-2">
            {typeof slide === "string" ? slide : slide?.text || slide?.content || JSON.stringify(slide)}
          </p>
        </div>
      ))}
    </div>
  );
}

function GenericContent({ content }) {
  if (!content) return null;

  if (Array.isArray(content)) {
    return (
      <div className="space-y-2">
        {content.map((item, i) => (
          <div key={i} className="bg-white border border-gray-200 rounded-lg p-4 text-sm text-gray-800">
            {typeof item === "string" ? item : JSON.stringify(item, null, 2)}
          </div>
        ))}
      </div>
    );
  }

  const text = typeof content === "string" ? content : JSON.stringify(content, null, 2);
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6">
      <pre className="text-sm text-gray-800 whitespace-pre-wrap font-sans leading-relaxed">{text}</pre>
    </div>
  );
}

function ContentRenderer({ sectionKey, content }) {
  switch (sectionKey) {
    case "twitter_thread":
      return <TwitterThread content={content} />;
    case "linkedin_post":
      return <LinkedInPost content={content} />;
    case "blog_summary":
      return <BlogSummary content={content} />;
    case "instagram_carousel":
      return <InstagramCarousel content={content} />;
    default:
      return <GenericContent content={content} />;
  }
}

/* ------------------------------------------------------------------ */
/*  Assets grid                                                        */
/* ------------------------------------------------------------------ */

function getFileIcon(mimeType) {
  if (!mimeType) return "file";
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("audio/")) return "audio";
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType.includes("pdf")) return "pdf";
  return "file";
}

const FILE_ICONS = {
  image: (
    <svg className="h-8 w-8 text-pink-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0022.5 18.75V5.25A2.25 2.25 0 0020.25 3H3.75A2.25 2.25 0 001.5 5.25v13.5A2.25 2.25 0 003.75 21z" />
    </svg>
  ),
  audio: (
    <svg className="h-8 w-8 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
    </svg>
  ),
  video: (
    <svg className="h-8 w-8 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 01-1.125-1.125M3.375 19.5h1.5C5.496 19.5 6 18.996 6 18.375m-3.75 0V5.625m0 12.75v-1.5c0-.621.504-1.125 1.125-1.125m18.375 2.625V5.625m0 12.75c0 .621-.504 1.125-1.125 1.125m1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125m0 3.75h-1.5A1.125 1.125 0 0118 18.375M20.625 4.5H3.375m17.25 0c.621 0 1.125.504 1.125 1.125M20.625 4.5h-1.5C18.504 4.5 18 5.004 18 5.625m3.75 0v1.5c0 .621-.504 1.125-1.125 1.125M3.375 4.5c-.621 0-1.125.504-1.125 1.125M3.375 4.5h1.5C5.496 4.5 6 5.004 6 5.625m-3.75 0v1.5c0 .621.504 1.125 1.125 1.125m0 0h1.5m-1.5 0c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m1.5-3.75C5.496 8.25 6 7.746 6 7.125v-1.5M4.875 8.25C5.496 8.25 6 8.754 6 9.375v1.5m0-5.25v5.25m0-5.25C6 5.004 6.504 4.5 7.125 4.5h9.75c.621 0 1.125.504 1.125 1.125m1.125 2.625h1.5m-1.5 0A1.125 1.125 0 0118 7.125v-1.5m1.125 2.625c-.621 0-1.125.504-1.125 1.125v1.5m2.625-2.625c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125M18 5.625v5.25M7.125 12h9.75m-9.75 0A1.125 1.125 0 016 10.875M7.125 12C6.504 12 6 12.504 6 13.125m0-2.25C6 11.496 5.496 12 4.875 12M18 10.875c0 .621-.504 1.125-1.125 1.125M18 10.875c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125m-12 5.25v-5.25m0 5.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125m-12 0v-1.5c0-.621-.504-1.125-1.125-1.125M18 18.375v-5.25m0 5.25v-1.5c0-.621.504-1.125 1.125-1.125M18 13.125v1.5c0 .621.504 1.125 1.125 1.125M18 13.125c0-.621.504-1.125 1.125-1.125M6 13.125v1.5c0 .621-.504 1.125-1.125 1.125M6 13.125C6 12.504 5.496 12 4.875 12m-1.5 0h1.5m-1.5 0c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m1.5-3.75C5.496 12 6 12.504 6 13.125" />
    </svg>
  ),
  pdf: (
    <svg className="h-8 w-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
    </svg>
  ),
  file: (
    <svg className="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
    </svg>
  ),
};

function AssetsGrid({ assets, jobId }) {
  if (!assets || assets.length === 0) return null;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {assets.map((asset) => {
        const iconType = getFileIcon(asset.mime_type);
        return (
          <a
            key={asset.id}
            href={getAssetUrl(jobId, asset.filename)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white p-4 text-center hover:border-blue-300 hover:shadow-sm transition-all"
          >
            {FILE_ICONS[iconType]}
            <span className="text-xs font-medium text-gray-700 truncate w-full">
              {asset.filename}
            </span>
            <span className="text-xs text-gray-400">{asset.asset_type}</span>
          </a>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Collapsible section                                                */
/* ------------------------------------------------------------------ */

function CollapsibleSection({ title, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-3.5 bg-gray-50 hover:bg-gray-100 transition-colors"
      >
        <span className="text-sm font-semibold text-gray-900">{title}</span>
        <svg
          className={`h-4 w-4 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </button>
      {open && <div className="p-5">{children}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Loading skeleton                                                   */
/* ------------------------------------------------------------------ */

function DetailSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <div className="skeleton h-6 w-6 rounded" />
        <div className="skeleton h-6 w-48" />
      </div>
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="skeleton h-7 w-24 rounded-full" />
          <div className="skeleton h-5 w-32" />
          <div className="skeleton h-5 w-20" />
        </div>
        <div className="skeleton h-12 w-full mb-6" />
        <div className="space-y-3">
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-3/4" />
          <div className="skeleton h-4 w-5/6" />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main component                                                     */
/* ------------------------------------------------------------------ */

export default function JobDetail() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchJob(id);
      setJob(data.job);
      setAssets(data.assets || []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Auto-refresh while job is in progress
  useEffect(() => {
    if (!job) return;
    const terminal = ["completed", "failed"];
    if (terminal.includes(job.status)) return;

    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, [job, load]);

  // Parse generated content
  let generatedContent = null;
  if (job?.generated_content) {
    try {
      generatedContent =
        typeof job.generated_content === "string"
          ? JSON.parse(job.generated_content)
          : job.generated_content;
    } catch {
      generatedContent = null;
    }
  }

  // Determine available content tabs
  const availableTabs = generatedContent
    ? CONTENT_SECTIONS.filter((s) => generatedContent[s.key] != null)
    : [];

  // Also include any keys not in our known sections
  const knownKeys = new Set(CONTENT_SECTIONS.map((s) => s.key));
  const extraKeys = generatedContent
    ? Object.keys(generatedContent).filter((k) => !knownKeys.has(k))
    : [];

  // Set default active tab
  useEffect(() => {
    if (availableTabs.length > 0 && !activeTab) {
      setActiveTab(availableTabs[0].key);
    }
  }, [availableTabs, activeTab]);

  if (loading) {
    return <DetailSkeleton />;
  }

  if (error) {
    return (
      <div className="text-center py-16">
        <div className="mx-auto h-12 w-12 text-red-300 mb-4">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h-14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-gray-900 mb-1">Failed to load job</h2>
        <p className="text-sm text-gray-500 mb-4">{error}</p>
        <Link to="/jobs" className="text-sm font-medium text-blue-600 hover:text-blue-700">
          Back to Jobs
        </Link>
      </div>
    );
  }

  if (!job) return null;

  const createdDate = new Date(job.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="animate-fade-in">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link to="/jobs" className="hover:text-gray-700 transition-colors">
          Jobs
        </Link>
        <svg className="h-4 w-4 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
        </svg>
        <span className="text-gray-900 font-medium truncate max-w-[200px]">
          {job.client_name || job.id}
        </span>
      </nav>

      {/* Header card */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-5">
          <StatusBadge status={job.status} />
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-gray-900 truncate">
              {job.client_name || "Unnamed Client"}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-sm text-gray-500">
              {job.content_type && (
                <span className="capitalize">{job.content_type.replace("_", " ")}</span>
              )}
              {job.source_title && <span className="truncate max-w-xs">{job.source_title}</span>}
              <span>{createdDate}</span>
            </div>
          </div>
        </div>

        {/* Progress tracker */}
        <ProgressTracker status={job.status} />

        {/* Meta details */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5 pt-5 border-t border-gray-100">
          {job.client_email && (
            <div>
              <p className="text-xs text-gray-400 mb-0.5">Email</p>
              <p className="text-sm text-gray-700 truncate">{job.client_email}</p>
            </div>
          )}
          {job.source_url && (
            <div className="col-span-2">
              <p className="text-xs text-gray-400 mb-0.5">Source</p>
              <a
                href={job.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-blue-600 hover:text-blue-700 truncate block"
              >
                {job.source_url}
              </a>
            </div>
          )}
          {job.word_count != null && (
            <div>
              <p className="text-xs text-gray-400 mb-0.5">Word Count</p>
              <p className="text-sm text-gray-700">{job.word_count.toLocaleString()}</p>
            </div>
          )}
          {job.completed_at && (
            <div>
              <p className="text-xs text-gray-400 mb-0.5">Completed</p>
              <p className="text-sm text-gray-700">
                {new Date(job.completed_at).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
          )}
        </div>

        {/* Notes */}
        {job.notes && (
          <div className="mt-5 pt-5 border-t border-gray-100">
            <p className="text-xs text-gray-400 mb-1">Notes</p>
            <p className="text-sm text-gray-700">{job.notes}</p>
          </div>
        )}
      </div>

      {/* Failed error message */}
      {job.status === "failed" && job.error_message && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-5">
          <div className="flex items-start gap-3">
            <svg className="h-5 w-5 text-red-500 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
            <div>
              <h3 className="text-sm font-semibold text-red-800">Processing Failed</h3>
              <p className="text-sm text-red-700 mt-1">{job.error_message}</p>
            </div>
          </div>
        </div>
      )}

      {/* Generated content */}
      {generatedContent && availableTabs.length > 0 && (
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Generated Content</h2>

          {/* Tabs */}
          <div className="overflow-x-auto mb-4 -mx-1 px-1">
            <div className="flex gap-1 min-w-max">
              {availableTabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                    activeTab === tab.key
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Active tab content */}
          {activeTab && generatedContent[activeTab] && (
            <div className="animate-fade-in">
              <ContentRenderer
                sectionKey={activeTab}
                content={generatedContent[activeTab]}
              />
            </div>
          )}

          {/* Extra content sections (collapsible) */}
          {extraKeys.length > 0 && (
            <div className="mt-6 space-y-3">
              <h3 className="text-sm font-semibold text-gray-700">Additional Content</h3>
              {extraKeys.map((key) => (
                <CollapsibleSection
                  key={key}
                  title={key
                    .replace(/_/g, " ")
                    .replace(/\b\w/g, (l) => l.toUpperCase())}
                >
                  <GenericContent content={generatedContent[key]} />
                </CollapsibleSection>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Assets */}
      {assets.length > 0 && (
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Assets ({assets.length})
          </h2>
          <AssetsGrid assets={assets} jobId={job.id} />
        </div>
      )}

      {/* Transcript (collapsible) */}
      {job.transcript && (
        <div className="mb-6">
          <CollapsibleSection title="Full Transcript">
            <div className="max-h-96 overflow-y-auto text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
              {job.transcript}
            </div>
          </CollapsibleSection>
        </div>
      )}
    </div>
  );
}
