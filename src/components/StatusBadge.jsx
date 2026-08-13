const STATUS_CONFIG = {
  submitted: {
    label: "Submitted",
    bg: "bg-gray-100",
    text: "text-gray-700",
    dot: "bg-gray-400",
    animate: false,
  },
  downloading: {
    label: "Downloading",
    bg: "bg-blue-50",
    text: "text-blue-700",
    dot: "bg-blue-500",
    animate: true,
  },
  transcribing: {
    label: "Transcribing",
    bg: "bg-blue-50",
    text: "text-blue-700",
    dot: "bg-blue-500",
    animate: true,
  },
  processing: {
    label: "Processing",
    bg: "bg-amber-50",
    text: "text-amber-700",
    dot: "bg-amber-500",
    animate: true,
  },
  generating_assets: {
    label: "Generating",
    bg: "bg-amber-50",
    text: "text-amber-700",
    dot: "bg-amber-500",
    animate: true,
  },
  delivering: {
    label: "Delivering",
    bg: "bg-purple-50",
    text: "text-purple-700",
    dot: "bg-purple-500",
    animate: true,
  },
  completed: {
    label: "Completed",
    bg: "bg-green-50",
    text: "text-green-700",
    dot: "bg-green-500",
    animate: false,
  },
  failed: {
    label: "Failed",
    bg: "bg-red-50",
    text: "text-red-700",
    dot: "bg-red-500",
    animate: false,
  },
};

export default function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.submitted;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${config.bg} ${config.text}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${config.dot} ${
          config.animate ? "animate-pulse-status" : ""
        }`}
      />
      {config.label}
    </span>
  );
}
