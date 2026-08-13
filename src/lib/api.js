const API_BASE = "/api";

class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const config = {
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    ...options,
  };

  const response = await fetch(url, config);

  if (!response.ok) {
    let data = null;
    try {
      data = await response.json();
    } catch {
      // response body may not be JSON
    }
    const message =
      data?.error || data?.message || `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, data);
  }

  return response.json();
}

export async function fetchStats() {
  return request("/jobs/stats");
}

export async function fetchJobs(limit = 20, offset = 0) {
  return request(`/jobs?limit=${limit}&offset=${offset}`);
}

export async function fetchJob(id) {
  return request(`/jobs/${id}`);
}

export async function createJob(data) {
  return request("/jobs", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function getAssetUrl(jobId, filename) {
  return `${API_BASE}/jobs/${jobId}/assets/${encodeURIComponent(filename)}`;
}
