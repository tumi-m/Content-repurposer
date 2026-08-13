import { Link } from "react-router-dom";
import StatusBadge from "./StatusBadge";

function timeAgo(dateString) {
  const now = new Date();
  const date = new Date(dateString);
  const seconds = Math.floor((now - date) / 1000);

  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

const CONTENT_TYPE_ICONS = {
  youtube: (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  podcast: (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
    </svg>
  ),
  blog: (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  ),
  raw_text: (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h12" />
    </svg>
  ),
};

function contentTypeLabel(type) {
  const labels = {
    youtube: "YouTube",
    podcast: "Podcast",
    blog: "Blog",
    raw_text: "Raw Text",
  };
  return labels[type] || type || "Unknown";
}

function truncateUrl(url, max = 40) {
  if (!url) return null;
  try {
    const u = new URL(url);
    const display = u.hostname + u.pathname;
    return display.length > max ? display.slice(0, max) + "..." : display;
  } catch {
    return url.length > max ? url.slice(0, max) + "..." : url;
  }
}

export default function JobCard({ job }) {
  return (
    <Link
      to={`/jobs/${job.id}`}
      className="block rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all hover:shadow-md hover:border-gray-300 animate-fade-in"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <StatusBadge status={job.status} />
        <span className="text-xs text-gray-400 whitespace-nowrap">
          {timeAgo(job.created_at)}
        </span>
      </div>

      <h3 className="text-sm font-semibold text-gray-900 mb-1 truncate">
        {job.client_name || "Unnamed Client"}
      </h3>

      <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-2">
        <span className="text-gray-400">
          {CONTENT_TYPE_ICONS[job.content_type] || CONTENT_TYPE_ICONS.raw_text}
        </span>
        {contentTypeLabel(job.content_type)}
      </div>

      {job.source_url && (
        <p className="text-xs text-gray-400 truncate" title={job.source_url}>
          {truncateUrl(job.source_url)}
        </p>
      )}
    </Link>
  );
}
