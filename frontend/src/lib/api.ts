const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

async function fetchAPI(path: string, options?: RequestInit) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  if (!res.ok) {
    throw new Error(`API error: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

export async function getPersons(params?: {
  q?: string;
  cadre?: string;
  state?: string;
  page?: number;
}) {
  const searchParams = new URLSearchParams();
  if (params?.q) searchParams.set('q', params.q);
  if (params?.cadre) searchParams.set('cadre', params.cadre);
  if (params?.state) searchParams.set('state', params.state);
  if (params?.page) searchParams.set('page', String(params.page));
  return fetchAPI(`/persons?${searchParams}`);
}

export async function getPerson(id: string) {
  return fetchAPI(`/persons/${id}`);
}

export async function getPersonNetwork(id: string, depth: number = 1) {
  return fetchAPI(`/persons/${id}/network?depth=${depth}`);
}

export async function getPersonAllegations(id: string) {
  return fetchAPI(`/persons/${id}/allegations`);
}

export async function getGraphOverview(limit: number = 50) {
  return fetchAPI(`/graph/overview?limit=${limit}`);
}

export async function getGraphStats() {
  return fetchAPI(`/graph/stats`);
}

export async function getArticles(params?: {
  q?: string;
  source?: string;
  page?: number;
}) {
  const searchParams = new URLSearchParams();
  if (params?.q) searchParams.set('q', params.q);
  if (params?.source) searchParams.set('source', params.source);
  if (params?.page) searchParams.set('page', String(params.page));
  return fetchAPI(`/articles?${searchParams}`);
}

export async function getArticleStats() {
  return fetchAPI(`/articles/stats`);
}

export async function researchPerson(name: string) {
  return fetchAPI('/research', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export async function researchFromUrls(urls: string[], label?: string) {
  return fetchAPI('/research/urls', {
    method: 'POST',
    body: JSON.stringify({ urls, label: label || '' }),
  });
}

// ─── Admin: Sources ───────────────────────────────────────────────────────

function adminHeaders(token: string) {
  return { 'x-admin-token': token };
}

export async function getSources(token: string) {
  return fetchAPI('/sources', { headers: adminHeaders(token) });
}

export async function addSource(token: string, source: {
  name: string; url: string; type: string; enabled: boolean;
  category: string; language: string; priority: number;
  tags: string[]; notes: string;
}) {
  return fetchAPI('/sources', {
    method: 'POST',
    headers: adminHeaders(token),
    body: JSON.stringify(source),
  });
}

export async function updateSource(token: string, sourceName: string, source: {
  name: string; url: string; type: string; enabled: boolean;
  category: string; language: string; priority: number;
  tags: string[]; notes: string;
}) {
  return fetchAPI(`/sources/${encodeURIComponent(sourceName)}`, {
    method: 'PUT',
    headers: adminHeaders(token),
    body: JSON.stringify(source),
  });
}

export async function deleteSource(token: string, sourceName: string) {
  return fetchAPI(`/sources/${encodeURIComponent(sourceName)}`, {
    method: 'DELETE',
    headers: adminHeaders(token),
  });
}

export async function toggleSource(token: string, sourceName: string) {
  return fetchAPI(`/sources/${encodeURIComponent(sourceName)}/toggle`, {
    method: 'POST',
    headers: adminHeaders(token),
  });
}

export async function scrapeSource(token: string, sourceName: string) {
  return fetchAPI(`/sources/${encodeURIComponent(sourceName)}/scrape`, {
    method: 'POST',
    headers: adminHeaders(token),
  });
}

export async function scrapeAllSources(token: string) {
  return fetchAPI('/sources/scrape-all', {
    method: 'POST',
    headers: adminHeaders(token),
  });
}

// ─── Admin: Reports ───────────────────────────────────────────────────────

export async function getReports(token: string, params?: {
  status?: string; origin?: string; page?: number;
}) {
  const searchParams = new URLSearchParams();
  if (params?.status) searchParams.set('status', params.status);
  if (params?.origin) searchParams.set('origin', params.origin);
  if (params?.page) searchParams.set('page', String(params.page));
  return fetchAPI(`/reports?${searchParams}`, { headers: adminHeaders(token) });
}

export async function getReport(token: string, reportId: string) {
  return fetchAPI(`/reports/${reportId}`, { headers: adminHeaders(token) });
}

export async function approveReport(token: string, reportId: string, notes?: string) {
  return fetchAPI(`/reports/${reportId}/approve`, {
    method: 'POST',
    headers: adminHeaders(token),
    body: JSON.stringify({ notes: notes || '' }),
  });
}

export async function rejectReport(token: string, reportId: string, notes?: string) {
  return fetchAPI(`/reports/${reportId}/reject`, {
    method: 'POST',
    headers: adminHeaders(token),
    body: JSON.stringify({ notes: notes || '' }),
  });
}

export async function saveReportForReview(token: string, data: {
  name?: string; urls?: string[]; report_data: Record<string, unknown>;
}) {
  return fetchAPI('/reports/save', {
    method: 'POST',
    headers: adminHeaders(token),
    body: JSON.stringify(data),
  });
}
