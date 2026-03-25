'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  getSources, addSource, deleteSource, toggleSource, scrapeSource, scrapeAllSources,
  getReports, getReport, approveReport, rejectReport,
} from '@/lib/api';

// ─── Types ────────────────────────────────────────────────────────────────

interface SourceItem {
  name: string; url: string; type: string; enabled: boolean;
  category: string; language: string; priority: number;
  tags: string[]; notes: string;
}

interface ReportItem {
  id: string; origin: string; status: string; query: string;
  person_name: string; persons_count: number; allegations_count: number;
  postings_count: number; source_urls_count: number;
  admin_notes: string | null; person_id: string | null;
  created_at: string; reviewed_at: string | null;
}

interface ReportDetail {
  id: string; origin: string; status: string; query: string;
  report_data: any; source_urls: any[];
  admin_notes: string | null; person_id: string | null;
  created_at: string; reviewed_at: string | null;
}

const CADRE_BADGES: Record<string, string> = {
  IAS: 'bg-blue-500/20 text-blue-400',
  IPS: 'bg-red-500/20 text-red-400',
  IRS: 'bg-green-500/20 text-green-400',
  Judge: 'bg-orange-500/20 text-orange-400',
  Politician: 'bg-purple-500/20 text-purple-400',
};

// ─── Main Admin Page ──────────────────────────────────────────────────────

export default function AdminPage() {
  const [token, setToken] = useState('');
  const [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState<'sources' | 'reports'>('reports');
  const [tokenInput, setTokenInput] = useState('');

  // Try to restore token from sessionStorage
  useEffect(() => {
    const saved = sessionStorage.getItem('admin_token');
    if (saved) {
      setToken(saved);
      setAuthed(true);
    }
  }, []);

  const handleLogin = () => {
    if (!tokenInput.trim()) return;
    setToken(tokenInput.trim());
    setAuthed(true);
    sessionStorage.setItem('admin_token', tokenInput.trim());
  };

  if (!authed) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="bg-[#1a2035] border border-gray-800 rounded-lg p-8 w-full max-w-md">
          <h1 className="text-xl font-bold text-white mb-2">Admin Login</h1>
          <p className="text-sm text-gray-500 mb-6">Enter your admin token to manage sources and reports.</p>
          <div className="flex gap-2">
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              placeholder="Admin token"
              className="flex-1 bg-[#0d1117] border border-gray-700 rounded px-3 py-2 text-white placeholder-gray-600 focus:outline-none focus:border-primary-500"
            />
            <button
              onClick={handleLogin}
              className="px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700 transition-colors"
            >
              Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-gray-800 bg-[#0d1117]">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <a href="/" className="text-gray-500 hover:text-white transition-colors text-sm">&larr; Dashboard</a>
              <div>
                <h1 className="text-xl font-bold text-white">Admin Panel</h1>
                <p className="text-xs text-gray-500">Manage sources & review reports</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setTab('reports')}
                className={`px-3 py-1.5 rounded text-sm ${tab === 'reports' ? 'bg-primary-600 text-white' : 'bg-[#1a2035] text-gray-400 hover:text-white'}`}
              >
                Reports
              </button>
              <button
                onClick={() => setTab('sources')}
                className={`px-3 py-1.5 rounded text-sm ${tab === 'sources' ? 'bg-primary-600 text-white' : 'bg-[#1a2035] text-gray-400 hover:text-white'}`}
              >
                Sources
              </button>
              <button
                onClick={() => { setAuthed(false); setToken(''); sessionStorage.removeItem('admin_token'); }}
                className="px-3 py-1.5 rounded text-sm bg-[#1a2035] text-red-400 hover:text-red-300"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {tab === 'sources' ? <SourcesTab token={token} /> : <ReportsTab token={token} />}
      </main>
    </div>
  );
}


// ─── Sources Tab ──────────────────────────────────────────────────────────

function SourcesTab({ token }: { token: string }) {
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scraping, setScraping] = useState<string | null>(null);
  const [scrapeResult, setScrapeResult] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getSources(token);
      setSources(res.sources || []);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Failed to load sources');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const handleToggle = async (name: string) => {
    try {
      await toggleSource(token, name);
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleDelete = async (name: string) => {
    if (!confirm(`Delete source "${name}"?`)) return;
    try {
      await deleteSource(token, name);
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleScrape = async (name: string) => {
    setScraping(name);
    setScrapeResult(null);
    try {
      const res = await scrapeSource(token, name);
      setScrapeResult(`${name}: ${res.status}${res.report_id ? ` — Report #${res.report_id.slice(0, 8)}` : ''}`);
    } catch (e: any) {
      setScrapeResult(`${name}: Error — ${e.message}`);
    } finally {
      setScraping(null);
    }
  };

  const handleScrapeAll = async () => {
    setScraping('all');
    setScrapeResult(null);
    try {
      const res = await scrapeAllSources(token);
      setScrapeResult(`Scraped ${res.total_sources} sources → ${res.reports_created} reports created`);
    } catch (e: any) {
      setScrapeResult(`Error: ${e.message}`);
    } finally {
      setScraping(null);
    }
  };

  const handleAdd = async (source: SourceItem) => {
    try {
      await addSource(token, source);
      setShowAdd(false);
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const categoryColors: Record<string, string> = {
    news: 'bg-blue-500/10 text-blue-400',
    legal: 'bg-orange-500/10 text-orange-400',
    government: 'bg-green-500/10 text-green-400',
    investigation: 'bg-red-500/10 text-red-400',
  };

  return (
    <div>
      {/* Actions bar */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-white">
          News Sources <span className="text-gray-500 text-sm font-normal">({sources.length} total, {sources.filter(s => s.enabled).length} enabled)</span>
        </h2>
        <div className="flex gap-2">
          <button
            onClick={handleScrapeAll}
            disabled={!!scraping}
            className="px-3 py-1.5 bg-green-600 text-white text-sm rounded hover:bg-green-700 disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {scraping === 'all' ? (
              <><Spinner /> Scraping all...</>
            ) : (
              'Scrape All Sources'
            )}
          </button>
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="px-3 py-1.5 bg-primary-600 text-white text-sm rounded hover:bg-primary-700 transition-colors"
          >
            + Add Source
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {scrapeResult && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3 mb-4 text-green-400 text-sm flex justify-between">
          {scrapeResult}
          <button onClick={() => setScrapeResult(null)} className="text-green-600 hover:text-green-400">&times;</button>
        </div>
      )}

      {/* Add source form */}
      {showAdd && <AddSourceForm onAdd={handleAdd} onCancel={() => setShowAdd(false)} />}

      {loading ? <LoadingSpinner /> : (
        <div className="space-y-2">
          {sources.map((s) => (
            <div key={s.name} className={`bg-[#1a2035] border rounded-lg p-4 flex items-center justify-between ${s.enabled ? 'border-gray-800' : 'border-gray-800/50 opacity-60'}`}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-white font-medium">{s.name}</h3>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${categoryColors[s.category] || 'bg-gray-500/10 text-gray-400'}`}>
                    {s.category}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-500/10 text-gray-500">
                    {s.type}
                  </span>
                  <span className="text-[10px] text-gray-600">P{s.priority}</span>
                </div>
                <p className="text-xs text-gray-500 mt-1 truncate">{s.url}</p>
                {s.tags.length > 0 && (
                  <div className="flex gap-1 mt-1">
                    {s.tags.map(t => (
                      <span key={t} className="text-[10px] px-1 py-0.5 rounded bg-gray-800 text-gray-500">{t}</span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 ml-4">
                <button
                  onClick={() => handleScrape(s.name)}
                  disabled={!!scraping || !s.enabled}
                  className="px-2 py-1 text-xs bg-green-600/20 text-green-400 rounded hover:bg-green-600/30 disabled:opacity-40 transition-colors"
                >
                  {scraping === s.name ? <Spinner /> : 'Scrape'}
                </button>
                <button
                  onClick={() => handleToggle(s.name)}
                  className={`px-2 py-1 text-xs rounded transition-colors ${s.enabled ? 'bg-yellow-600/20 text-yellow-400 hover:bg-yellow-600/30' : 'bg-blue-600/20 text-blue-400 hover:bg-blue-600/30'}`}
                >
                  {s.enabled ? 'Disable' : 'Enable'}
                </button>
                <button
                  onClick={() => handleDelete(s.name)}
                  className="px-2 py-1 text-xs bg-red-600/20 text-red-400 rounded hover:bg-red-600/30 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
          {sources.length === 0 && !loading && (
            <div className="text-center py-12 text-gray-500">No sources configured. Add one to get started.</div>
          )}
        </div>
      )}
    </div>
  );
}


// ─── Reports Tab ──────────────────────────────────────────────────────────

function ReportsTab({ token }: { token: string }) {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('pending');
  const [selectedReport, setSelectedReport] = useState<ReportDetail | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewing, setReviewing] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getReports(token, { status: statusFilter || undefined });
      setReports(res.reports || []);
      setTotal(res.total || 0);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, [token, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const handleViewReport = async (reportId: string) => {
    try {
      const detail = await getReport(token, reportId);
      setSelectedReport(detail);
      setReviewNotes('');
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleApprove = async () => {
    if (!selectedReport) return;
    setReviewing(true);
    try {
      await approveReport(token, selectedReport.id, reviewNotes);
      setSelectedReport(null);
      load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setReviewing(false);
    }
  };

  const handleReject = async () => {
    if (!selectedReport) return;
    setReviewing(true);
    try {
      await rejectReport(token, selectedReport.id, reviewNotes);
      setSelectedReport(null);
      load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setReviewing(false);
    }
  };

  const originLabels: Record<string, string> = {
    name_search: 'Name Search',
    url_submit: 'URL Submit',
    source_scrape: 'Source Scrape',
  };

  const statusColors: Record<string, string> = {
    pending: 'bg-yellow-500/20 text-yellow-400',
    approved: 'bg-green-500/20 text-green-400',
    rejected: 'bg-red-500/20 text-red-400',
  };

  // ─── Report detail modal ────────────────────────────────────────────
  if (selectedReport) {
    const profile = selectedReport.report_data || {};
    const primary = profile.primary_person || {};

    return (
      <div>
        <button onClick={() => setSelectedReport(null)} className="text-gray-500 hover:text-white text-sm mb-4">&larr; Back to reports</button>

        <div className="bg-[#1a2035] border border-gray-800 rounded-lg p-6">
          {/* Report header */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-white">{primary.name || selectedReport.query}</h2>
              <div className="flex gap-2 mt-2">
                <span className={`text-xs px-2 py-0.5 rounded ${statusColors[selectedReport.status] || ''}`}>
                  {selectedReport.status}
                </span>
                <span className="text-xs px-2 py-0.5 rounded bg-gray-500/20 text-gray-400">
                  {originLabels[selectedReport.origin] || selectedReport.origin}
                </span>
                <span className="text-xs text-gray-500">
                  {new Date(selectedReport.created_at).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Primary person */}
          {primary.name && (
            <div className="bg-[#0d1117] rounded-lg p-4 mb-4">
              <h3 className="text-white font-bold text-lg">{primary.name}</h3>
              {primary.cadre && (
                <span className={`text-xs px-2 py-0.5 rounded mt-1 inline-block ${CADRE_BADGES[primary.cadre] || 'bg-gray-500/20 text-gray-400'}`}>
                  {primary.cadre} {primary.batch_year ? `(${primary.batch_year} batch)` : ''}
                </span>
              )}
              {primary.current_designation && <p className="text-gray-300 mt-2">{primary.current_designation}</p>}
              {primary.current_department && <p className="text-gray-400 text-sm">{primary.current_department}</p>}
              {primary.state && <p className="text-gray-500 text-sm">{primary.state}</p>}
              {primary.bio && <p className="text-gray-400 text-sm mt-3 border-t border-gray-800 pt-3">{primary.bio}</p>}
            </div>
          )}

          {/* Postings */}
          {profile.postings?.length > 0 && (
            <div className="mb-4">
              <h4 className="text-gray-300 font-semibold text-sm mb-2">Career / Postings ({profile.postings.length})</h4>
              <div className="space-y-1">
                {profile.postings.map((p: any, i: number) => (
                  <div key={i} className="flex items-center gap-3 text-sm bg-[#0d1117] rounded px-3 py-2">
                    <span className="text-gray-500 text-xs min-w-[80px]">{p.start_year || '?'} - {p.end_year || 'present'}</span>
                    <span className="text-gray-300">{p.designation}</span>
                    {p.department && <span className="text-gray-500">@ {p.department}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Related persons */}
          {profile.related_persons?.length > 0 && (
            <div className="mb-4">
              <h4 className="text-gray-300 font-semibold text-sm mb-2">Connected Persons ({profile.related_persons.length})</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {profile.related_persons.map((rp: any, i: number) => (
                  <div key={i} className="bg-[#0d1117] rounded p-3 text-sm">
                    <span className="text-white font-medium">{rp.name}</span>
                    {rp.cadre && <span className={`text-[10px] px-1.5 py-0.5 rounded ml-2 ${CADRE_BADGES[rp.cadre] || 'bg-gray-500/20 text-gray-400'}`}>{rp.cadre}</span>}
                    {rp.relationship_to_primary && <p className="text-primary-400 text-xs mt-1">{rp.relationship_to_primary.replace(/_/g, ' ')}</p>}
                    {rp.relationship_description && <p className="text-gray-500 text-xs mt-1">{rp.relationship_description}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Allegations */}
          {profile.allegations?.length > 0 && (
            <div className="mb-4">
              <h4 className="text-gray-300 font-semibold text-sm mb-2">Allegations ({profile.allegations.length})</h4>
              <div className="space-y-2">
                {profile.allegations.map((a: any, i: number) => (
                  <div key={i} className="bg-[#0d1117] rounded p-3 text-sm">
                    <div className="flex items-center gap-2">
                      {a.type && <span className="text-xs px-1.5 py-0.5 rounded bg-red-500/10 text-red-400">{a.type.replace(/_/g, ' ')}</span>}
                      {a.status && <span className="text-xs px-1.5 py-0.5 rounded bg-yellow-500/10 text-yellow-400">{a.status.replace(/_/g, ' ')}</span>}
                      {a.year && <span className="text-xs text-gray-500">{a.year}</span>}
                    </div>
                    {a.description && <p className="text-gray-400 text-xs mt-2">{a.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Source URLs */}
          {selectedReport.source_urls?.length > 0 && (
            <div className="mb-4">
              <h4 className="text-gray-300 font-semibold text-sm mb-2">Source Articles ({selectedReport.source_urls.length})</h4>
              <div className="space-y-1">
                {selectedReport.source_urls.map((s: any, i: number) => (
                  <div key={i} className="text-xs text-gray-500 truncate">
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="hover:text-primary-400 transition-colors">
                      {s.title || s.url}
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Approval controls */}
          {selectedReport.status === 'pending' && (
            <div className="border-t border-gray-800 pt-4 mt-4">
              <h4 className="text-gray-300 font-semibold text-sm mb-2">Review Decision</h4>
              <textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Admin notes (optional)..."
                className="w-full bg-[#0d1117] border border-gray-700 rounded px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-primary-500 mb-3"
                rows={2}
              />
              <div className="flex gap-3">
                <button
                  onClick={handleApprove}
                  disabled={reviewing}
                  className="px-4 py-2 bg-green-600 text-white text-sm rounded hover:bg-green-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                >
                  {reviewing ? <Spinner /> : null}
                  Approve & Save to DB
                </button>
                <button
                  onClick={handleReject}
                  disabled={reviewing}
                  className="px-4 py-2 bg-red-600 text-white text-sm rounded hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                >
                  {reviewing ? <Spinner /> : null}
                  Reject
                </button>
              </div>
            </div>
          )}

          {selectedReport.admin_notes && (
            <div className="mt-4 p-3 bg-gray-800/50 rounded text-sm text-gray-400">
              <strong>Admin notes:</strong> {selectedReport.admin_notes}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ─── Reports list ───────────────────────────────────────────────────
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-white">
          Reports <span className="text-gray-500 text-sm font-normal">({total} total)</span>
        </h2>
        <div className="flex gap-1">
          {['pending', 'approved', 'rejected', ''].map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1 rounded text-xs transition-colors ${statusFilter === s ? 'bg-primary-600 text-white' : 'bg-[#1a2035] text-gray-400 hover:text-white'}`}
            >
              {s || 'All'}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

      {loading ? <LoadingSpinner /> : (
        <div className="space-y-2">
          {reports.map(r => (
            <div
              key={r.id}
              onClick={() => handleViewReport(r.id)}
              className="bg-[#1a2035] border border-gray-800 rounded-lg p-4 cursor-pointer hover:border-primary-500/50 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-white font-medium">{r.person_name}</h3>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${statusColors[r.status] || ''}`}>{r.status}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-500/20 text-gray-400">{originLabels[r.origin] || r.origin}</span>
                  </div>
                  <div className="flex gap-3 mt-1 text-xs text-gray-500">
                    <span>{r.persons_count} persons</span>
                    <span>{r.allegations_count} allegations</span>
                    <span>{r.postings_count} postings</span>
                    <span>{r.source_urls_count} sources</span>
                  </div>
                </div>
                <span className="text-xs text-gray-600">{new Date(r.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
          {reports.length === 0 && !loading && (
            <div className="text-center py-12 text-gray-500">
              {statusFilter ? `No ${statusFilter} reports.` : 'No reports yet. Trigger a source scrape or research a person.'}
            </div>
          )}
        </div>
      )}
    </div>
  );
}


// ─── Add Source Form ──────────────────────────────────────────────────────

function AddSourceForm({ onAdd, onCancel }: { onAdd: (s: SourceItem) => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [type, setType] = useState('rss');
  const [category, setCategory] = useState('news');
  const [priority, setPriority] = useState(2);
  const [tags, setTags] = useState('');

  return (
    <div className="bg-[#1a2035] border border-primary-500/30 rounded-lg p-4 mb-4">
      <h3 className="text-white font-semibold mb-3">Add New Source</h3>
      <div className="grid grid-cols-2 gap-3">
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Source name" className="bg-[#0d1117] border border-gray-700 rounded px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-primary-500" />
        <input value={url} onChange={e => setUrl(e.target.value)} placeholder="URL (RSS feed, sitemap, or page)" className="bg-[#0d1117] border border-gray-700 rounded px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-primary-500" />
        <select value={type} onChange={e => setType(e.target.value)} className="bg-[#0d1117] border border-gray-700 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-primary-500">
          <option value="rss">RSS Feed</option>
          <option value="sitemap">Sitemap</option>
          <option value="web">Web Page</option>
        </select>
        <select value={category} onChange={e => setCategory(e.target.value)} className="bg-[#0d1117] border border-gray-700 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-primary-500">
          <option value="news">News</option>
          <option value="legal">Legal</option>
          <option value="government">Government</option>
          <option value="investigation">Investigation</option>
        </select>
        <input value={tags} onChange={e => setTags(e.target.value)} placeholder="Tags (comma-separated)" className="bg-[#0d1117] border border-gray-700 rounded px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-primary-500" />
        <select value={priority} onChange={e => setPriority(Number(e.target.value))} className="bg-[#0d1117] border border-gray-700 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-primary-500">
          <option value={1}>Priority 1 (Highest)</option>
          <option value={2}>Priority 2</option>
          <option value={3}>Priority 3</option>
          <option value={4}>Priority 4</option>
          <option value={5}>Priority 5 (Lowest)</option>
        </select>
      </div>
      <div className="flex gap-2 mt-3">
        <button
          onClick={() => name && url && onAdd({ name, url, type, enabled: true, category, language: 'en', priority, tags: tags.split(',').map(t => t.trim()).filter(Boolean), notes: '' })}
          disabled={!name || !url}
          className="px-3 py-1.5 bg-primary-600 text-white text-sm rounded hover:bg-primary-700 disabled:opacity-50 transition-colors"
        >
          Add Source
        </button>
        <button onClick={onCancel} className="px-3 py-1.5 bg-[#0d1117] text-gray-400 text-sm rounded hover:text-white transition-colors">Cancel</button>
      </div>
    </div>
  );
}


// ─── Shared UI components ─────────────────────────────────────────────────

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-12 text-gray-500">
      <Spinner /> <span className="ml-2">Loading...</span>
    </div>
  );
}

function ErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 mb-4 text-red-400 text-sm flex justify-between">
      {message}
      <button onClick={onDismiss} className="text-red-600 hover:text-red-400">&times;</button>
    </div>
  );
}
