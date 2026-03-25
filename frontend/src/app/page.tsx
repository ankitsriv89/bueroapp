'use client';

import { useState, useEffect, useCallback } from 'react';
import NetworkGraph from '@/components/NetworkGraph';
import StatsCard from '@/components/StatsCard';
import PersonCard from '@/components/PersonCard';
import ResearchPanel from '@/components/ResearchPanel';
import { getGraphOverview, getGraphStats, getPersons, getPersonNetwork, researchPerson, researchFromUrls } from '@/lib/api';

interface Node {
  id: string;
  name: string;
  cadre?: string;
  designation?: string;
  current_designation?: string;
  state?: string;
}

interface Edge {
  source: string;
  target: string;
  type: string;
  strength: number;
  description?: string;
}

interface ResearchResult {
  status: string;
  person_name: string;
  person_id?: string;
  articles_found: number;
  articles_scraped: number;
  articles_processed: number;
  persons_found: number;
  relationships_found: number;
  allegations_found: number;
  steps: { step: string; detail: string }[];
  profile?: any;
}

export default function Home() {
  const [graphData, setGraphData] = useState<{ nodes: Node[]; edges: Edge[] }>({ nodes: [], edges: [] });
  const [stats, setStats] = useState<any>(null);
  const [persons, setPersons] = useState<any[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<Node | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'graph' | 'list'>('graph');

  // Research state
  const [researching, setResearching] = useState(false);
  const [researchResult, setResearchResult] = useState<ResearchResult | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const [graphRes, statsRes, personsRes] = await Promise.all([
        getGraphOverview(50).catch(() => ({ nodes: [], edges: [] })),
        getGraphStats().catch(() => null),
        getPersons({ page: 1 }).catch(() => ({ persons: [], total: 0 })),
      ]);
      setGraphData(graphRes);
      setStats(statsRes);
      setPersons(personsRes.persons || []);
      setError(null);
    } catch (e: any) {
      setError('Failed to load data. Is the API running?');
    } finally {
      setLoading(false);
    }
  }

  const handleSearch = useCallback(async (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) {
      setResearchResult(null);
      loadData();
      return;
    }
    try {
      setLoading(true);
      const res = await getPersons({ q: query });
      setPersons(res.persons || []);
      setView('list');
      setLoading(false);
    } catch {
      setError('Search failed');
      setLoading(false);
    }
  }, []);

  const handleResearch = useCallback(async (name: string) => {
    if (!name.trim()) return;
    setResearching(true);
    setResearchResult(null);
    setError(null);
    try {
      const result = await researchPerson(name);
      setResearchResult(result);
      // Report is ephemeral — just displayed, not saved to DB
    } catch (e: any) {
      setError(`Research failed: ${e.message || 'Unknown error'}`);
    } finally {
      setResearching(false);
    }
  }, []);

  const handleUrlResearch = useCallback(async (urls: string[], label: string) => {
    setResearching(true);
    setResearchResult(null);
    setError(null);
    try {
      const result = await researchFromUrls(urls, label);
      setResearchResult(result);
    } catch (e: any) {
      setError(`URL analysis failed: ${e.message || 'Unknown error'}`);
    } finally {
      setResearching(false);
    }
  }, []);

  const handleNodeClick = useCallback(async (node: Node) => {
    setSelectedPerson(node);
    try {
      const network = await getPersonNetwork(node.id, 2);
      setGraphData(network);
    } catch {
      // Keep current graph on error
    }
  }, []);

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-gray-800 bg-[#0d1117]">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-white">BueroApp</h1>
              <p className="text-xs text-gray-500 mt-0.5">Public Official Accountability Tracker</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setView('graph')}
                className={`px-3 py-1.5 rounded text-sm ${view === 'graph' ? 'bg-primary-600 text-white' : 'bg-[#1a2035] text-gray-400 hover:text-white'}`}
              >
                Graph
              </button>
              <button
                onClick={() => setView('list')}
                className={`px-3 py-1.5 rounded text-sm ${view === 'list' ? 'bg-primary-600 text-white' : 'bg-[#1a2035] text-gray-400 hover:text-white'}`}
              >
                List
              </button>
              <a
                href="/admin"
                className="px-3 py-1.5 rounded text-sm bg-[#1a2035] text-gray-500 hover:text-white transition-colors"
              >
                Admin
              </a>
            </div>
          </div>

          {/* Search + Research Bar */}
          <div className="mt-4">
            <SearchResearchBar
              onSearch={handleSearch}
              onResearch={handleResearch}
              onUrlResearch={handleUrlResearch}
              researching={researching}
            />
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Research Progress / Results (ephemeral — not saved to DB) */}
        {(researching || researchResult) && (
          <ResearchPanel
            researching={researching}
            result={researchResult}
            onViewPerson={(personId) => {
              getPersonNetwork(personId, 2)
                .then(network => {
                  setGraphData(network);
                  setView('graph');
                  setResearchResult(null);
                })
                .catch(() => {});
            }}
            onDismiss={() => setResearchResult(null)}
          />
        )}

        {/* Stats Row */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <StatsCard title="Officials Tracked" value={stats.persons || 0} color="#4c6ef5" />
            <StatsCard title="Connections" value={stats.relationships || 0} color="#f08c00" />
            <StatsCard
              title="Cadre Breakdown"
              value={Object.keys(stats.by_cadre || {}).length}
              subtitle={Object.entries(stats.by_cadre || {}).slice(0, 3).map(([k, v]) => `${k}: ${v}`).join(', ')}
              color="#2f9e44"
            />
            <StatsCard
              title="Connection Types"
              value={Object.keys(stats.by_relationship_type || {}).length}
              subtitle="Active relationship categories"
              color="#e03131"
            />
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-6 text-red-400 text-sm">
            {error}
            <button onClick={loadData} className="ml-2 underline">Retry</button>
          </div>
        )}

        {/* Loading */}
        {loading && !researching && (
          <div className="flex items-center justify-center py-20 text-gray-500">
            <svg className="animate-spin h-6 w-6 mr-3" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Loading data...
          </div>
        )}

        {!loading && view === 'graph' && (
          <div className="flex flex-col lg:flex-row gap-6">
            <div className="flex-1">
              {graphData.nodes.length > 0 ? (
                <NetworkGraph
                  data={graphData}
                  onNodeClick={handleNodeClick}
                  width={900}
                  height={600}
                />
              ) : (
                <div className="bg-[#0d1117] rounded-lg border border-gray-800 flex flex-col items-center justify-center h-[600px] text-gray-500">
                  <p className="text-lg mb-2">No network data yet</p>
                  <p className="text-sm">Search for a name above and click &quot;Research&quot; to build a profile</p>
                </div>
              )}
            </div>

            {selectedPerson && (
              <div className="lg:w-80 bg-[#1a2035] rounded-lg border border-gray-800 p-4">
                <h3 className="font-bold text-white text-lg">{selectedPerson.name}</h3>
                {selectedPerson.cadre && (
                  <span className="text-xs px-2 py-0.5 bg-primary-500/20 text-primary-400 rounded mt-1 inline-block">
                    {selectedPerson.cadre}
                  </span>
                )}
                {(selectedPerson.designation || selectedPerson.current_designation) && (
                  <p className="text-sm text-gray-400 mt-2">{selectedPerson.designation || selectedPerson.current_designation}</p>
                )}
                {selectedPerson.state && (
                  <p className="text-xs text-gray-500 mt-1">{selectedPerson.state}</p>
                )}
                <a
                  href={`/person/${selectedPerson.id}`}
                  className="mt-4 block text-center px-3 py-2 bg-primary-600 text-white text-sm rounded hover:bg-primary-700 transition-colors"
                >
                  View Full Profile
                </a>
              </div>
            )}
          </div>
        )}

        {!loading && view === 'list' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {persons.length > 0 ? (
              persons.map((p) => (
                <PersonCard
                  key={p.id}
                  person={p}
                  onClick={() => {
                    setSelectedPerson(p);
                    setView('graph');
                    getPersonNetwork(p.id, 2).then(setGraphData).catch(() => {});
                  }}
                />
              ))
            ) : (
              <div className="col-span-full text-center py-20 text-gray-500">
                {searchQuery
                  ? `No officials found for "${searchQuery}". Try clicking "Research" to search the web.`
                  : 'No officials found. Search for a name to get started.'
                }
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-800 mt-12 py-6">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-gray-600">
          All data is aggregated from publicly available sources.
          No editorial opinion — only sourced facts.
        </div>
      </footer>
    </div>
  );
}


/** Combined search + research + URL paste bar */
function SearchResearchBar({
  onSearch,
  onResearch,
  onUrlResearch,
  researching,
}: {
  onSearch: (query: string) => void;
  onResearch: (name: string) => void;
  onUrlResearch: (urls: string[], label: string) => void;
  researching: boolean;
}) {
  const [query, setQuery] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlText, setUrlText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(query);
  };

  const handleUrlSubmit = () => {
    const urls = urlText.split('\n').map(u => u.trim()).filter(u => u.startsWith('http'));
    if (urls.length === 0) return;
    onUrlResearch(urls, query || 'URL analysis');
    setShowUrlInput(false);
    setUrlText('');
  };

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit}>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter a name... e.g. Ashok Khemka, Rajnath Singh"
              className="w-full bg-[#1a2035] border border-gray-700 rounded-lg pl-10 pr-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-primary-500 transition-colors"
              disabled={researching}
            />
          </div>
          <button
            type="submit"
            className="px-4 py-3 bg-[#1a2035] border border-gray-700 text-gray-300 rounded-lg hover:bg-[#232d45] hover:text-white transition-colors text-sm whitespace-nowrap"
            disabled={researching}
          >
            Search DB
          </button>
          <button
            type="button"
            onClick={() => query.trim() && onResearch(query.trim())}
            disabled={researching || !query.trim()}
            className="px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors text-sm whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {researching ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Researching...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                </svg>
                Research (AI)
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowUrlInput(!showUrlInput)}
            disabled={researching}
            className="px-3 py-3 bg-[#1a2035] border border-gray-700 text-gray-400 rounded-lg hover:text-white hover:bg-[#232d45] transition-colors text-sm disabled:opacity-50"
            title="Paste article URLs for AI analysis"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          </button>
        </div>
      </form>

      {/* URL paste panel */}
      {showUrlInput && (
        <div className="mt-3 bg-[#1a2035] border border-gray-700 rounded-lg p-4">
          <h4 className="text-white text-sm font-medium mb-2">Paste Article URLs</h4>
          <p className="text-xs text-gray-500 mb-2">
            One URL per line. AI will scrape, extract entities, and generate a report.
            Report is displayed here — not saved to database.
          </p>
          <textarea
            value={urlText}
            onChange={(e) => setUrlText(e.target.value)}
            placeholder={"https://www.thehindu.com/news/...\nhttps://indianexpress.com/article/..."}
            className="w-full bg-[#0d1117] border border-gray-700 rounded px-3 py-2 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-primary-500"
            rows={4}
            disabled={researching}
          />
          <div className="flex gap-2 mt-2">
            <button
              onClick={handleUrlSubmit}
              disabled={researching || !urlText.trim()}
              className="px-3 py-1.5 bg-primary-600 text-white text-sm rounded hover:bg-primary-700 disabled:opacity-50 transition-colors"
            >
              Analyze URLs
            </button>
            <button
              onClick={() => { setShowUrlInput(false); setUrlText(''); }}
              className="px-3 py-1.5 bg-[#0d1117] text-gray-400 text-sm rounded hover:text-white transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <p className="text-xs text-gray-600 mt-2">
        &quot;Search DB&quot; checks existing data. &quot;Research (AI)&quot; searches the web and builds a temporary report.
        Use the link icon to paste article URLs directly. Reports are view-only — admin approval required to save.
      </p>
    </div>
  );
}
