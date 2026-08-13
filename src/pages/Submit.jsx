import { useState } from "react";
import { Link } from "react-router-dom";
import { createJob } from "../lib/api";

export default function Submit() {
  const [mode, setMode] = useState("url"); // "url" or "text"
  const [formData, setFormData] = useState({
    source_url: "",
    raw_text: "",
    client_name: "",
    client_email: "",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  function handleChange(e) {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setResult(null);

    const payload = {
      client_name: formData.client_name,
      client_email: formData.client_email || undefined,
      notes: formData.notes || undefined,
    };

    if (mode === "url") {
      payload.source_url = formData.source_url;
    } else {
      payload.raw_text = formData.raw_text;
    }

    try {
      const data = await createJob(payload);
      setResult(data);
      setFormData({
        source_url: "",
        raw_text: "",
        client_name: "",
        client_email: "",
        notes: "",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Submit Content</h1>
        <p className="text-sm text-gray-500 mt-1">
          Provide a URL or paste raw text to generate 15-20 derivative content assets.
        </p>
      </div>

      {/* Success message */}
      {result && (
        <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-5 animate-fade-in">
          <div className="flex items-start gap-3">
            <svg className="h-5 w-5 text-green-600 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h3 className="text-sm font-semibold text-green-800">
                {result.message || "Job submitted successfully!"}
              </h3>
              <p className="text-sm text-green-700 mt-1">
                Job ID: <code className="font-mono text-xs bg-green-100 px-1.5 py-0.5 rounded">{result.job?.id}</code>
              </p>
              <Link
                to={`/jobs/${result.job?.id}`}
                className="inline-flex items-center gap-1 mt-3 text-sm font-medium text-green-700 hover:text-green-800 underline underline-offset-2"
              >
                View job progress
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-5 animate-fade-in">
          <div className="flex items-start gap-3">
            <svg className="h-5 w-5 text-red-600 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h-14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
            <div>
              <h3 className="text-sm font-semibold text-red-800">Submission failed</h3>
              <p className="text-sm text-red-700 mt-1">{error}</p>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100">
        {/* Source input section */}
        <div className="p-6">
          <label className="block text-sm font-semibold text-gray-900 mb-3">
            Content Source
          </label>

          {/* Mode toggle */}
          <div className="inline-flex rounded-lg border border-gray-200 p-0.5 mb-4">
            <button
              type="button"
              onClick={() => setMode("url")}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                mode === "url"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              URL
            </button>
            <button
              type="button"
              onClick={() => setMode("text")}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                mode === "text"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Raw Text
            </button>
          </div>

          {mode === "url" ? (
            <input
              type="url"
              name="source_url"
              value={formData.source_url}
              onChange={handleChange}
              placeholder="YouTube URL, podcast link, or blog URL"
              required
              className="block w-full rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-colors"
            />
          ) : (
            <textarea
              name="raw_text"
              value={formData.raw_text}
              onChange={handleChange}
              placeholder="Paste your long-form content here (article, transcript, notes, etc.)"
              required
              rows={8}
              className="block w-full rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-colors resize-y"
            />
          )}
        </div>

        {/* Client details section */}
        <div className="p-6 space-y-4">
          <h3 className="text-sm font-semibold text-gray-900">Client Details</h3>

          <div>
            <label htmlFor="client_name" className="block text-sm font-medium text-gray-700 mb-1">
              Client Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="client_name"
              name="client_name"
              value={formData.client_name}
              onChange={handleChange}
              required
              placeholder="e.g. Acme Corp"
              className="block w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label htmlFor="client_email" className="block text-sm font-medium text-gray-700 mb-1">
              Client Email
            </label>
            <input
              type="email"
              id="client_email"
              name="client_email"
              value={formData.client_email}
              onChange={handleChange}
              placeholder="client@example.com"
              className="block w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1">
              Notes <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              id="notes"
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              rows={3}
              placeholder="Any special instructions, brand voice guidelines, target audience info..."
              className="block w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-colors resize-y"
            />
          </div>
        </div>

        {/* Submit button */}
        <div className="px-6 py-4 bg-gray-50 rounded-b-xl">
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? (
              <>
                <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Submitting...
              </>
            ) : (
              <>
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                </svg>
                Submit for Repurposing
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
