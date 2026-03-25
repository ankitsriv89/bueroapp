'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import NetworkGraph from '@/components/NetworkGraph';
import { getPerson, getPersonNetwork, getPersonAllegations } from '@/lib/api';

const CADRE_BADGES: Record<string, string> = {
  IAS: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  IPS: 'bg-red-500/20 text-red-400 border-red-500/30',
  IRS: 'bg-green-500/20 text-green-400 border-green-500/30',
  Judge: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  Politician: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
};

const STATUS_COLORS: Record<string, string> = {
  alleged: 'bg-yellow-500/20 text-yellow-400',
  fir_filed: 'bg-orange-500/20 text-orange-400',
  chargesheeted: 'bg-red-500/20 text-red-400',
  trial_ongoing: 'bg-red-500/30 text-red-300',
  convicted: 'bg-red-600/30 text-red-200',
  acquitted: 'bg-green-500/20 text-green-400',
  appeal_pending: 'bg-yellow-600/20 text-yellow-300',
};

interface PersonDetail {
  id: string;
  name: string;
  name_variants?: string[];
  cadre?: string;
  service?: string;
  batch_year?: number;
  current_designation?: string;
  current_department?: string;
  state?: string;
  bio?: string;
  photo_url?: string;
  postings?: {
    id: string;
    designation?: string;
    department?: string;
    location?: string;
    state?: string;
    start_date?: string;
    end_date?: string;
  }[];
  allegations?: {
    id: string;
    type: string;
    status: string;
    description?: string;
  }[];
}

interface Allegation {
  id: string;
  type: string;
  status: string;
  description?: string;
  case_number?: string;
  court?: string;
  sections?: string;
  reported_date?: string;
}

export default function PersonDetailPage() {
  const params = useParams();
  const router = useRouter();
  const personId = params.id as string;

  const [person, setPerson] = useState<PersonDetail | null>(null);
  const [allegations, setAllegations] = useState<Allegation[]>([]);
  const [networkData, setNetworkData] = useState<any>({ nodes: [], edges: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'network' | 'allegations' | 'timeline'>('overview');

  useEffect(() => {
    if (!personId) return;
    loadPerson();
  }, [personId]);

  async function loadPerson() {
    try {
      setLoading(true);
      const [personRes, networkRes, allegationsRes] = await Promise.all([
        getPerson(personId),
        getPersonNetwork(personId, 2).catch(() => ({ nodes: [], edges: [] })),
        getPersonAllegations(personId).catch(() => []),
      ]);
      setPerson(personRes);
      setNetworkData(networkRes);
      setAllegations(allegationsRes);
    } catch (e: any) {
      setError('Failed to load person details.');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex items-center gap-3 text-gray-500">
          <svg className="animate-spin h-6 w-6" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Loading...
        </div>
      </div>
    );
  }

  if (error || !person) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-400 mb-4">{error || 'Person not found'}</p>
          <button onClick={() => router.push('/')} className="text-primary-400 underline">
            Back to dashboard
          </button>
        </div>
      </div>
    );
  }

  const badgeClass = CADRE_BADGES[person.cadre || ''] || 'bg-gray-500/20 text-gray-400 border-gray-500/30';

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-gray-800 bg-[#0d1117]">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <button
            onClick={() => router.push('/')}
            className="text-gray-400 hover:text-white text-sm mb-3 flex items-center gap-1"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Dashboard
          </button>

          <div className="flex items-start gap-4">
            {/* Avatar placeholder */}
            <div className="w-16 h-16 rounded-full bg-[#1a2035] flex items-center justify-center text-2xl font-bold text-gray-500 border border-gray-700 flex-shrink-0">
              {person.name.charAt(0)}
            </div>

            <div className="flex-1">
              <h1 className="text-2xl font-bold text-white">{person.name}</h1>
              <div className="flex items-center gap-2 mt-1">
                {person.cadre && (
                  <span className={`text-xs px-2 py-0.5 rounded border ${badgeClass}`}>
                    {person.cadre}
                    {person.batch_year ? ` (${person.batch_year} batch)` : ''}
                  </span>
                )}
                {person.service && (
                  <span className="text-xs text-gray-500">{person.service}</span>
                )}
              </div>
              {person.current_designation && (
                <p className="text-gray-300 mt-2">{person.current_designation}</p>
              )}
              {person.current_department && (
                <p className="text-gray-400 text-sm">{person.current_department}</p>
              )}
              {person.state && (
                <p className="text-gray-500 text-sm">{person.state}</p>
              )}
              {person.name_variants && person.name_variants.length > 0 && (
                <p className="text-gray-600 text-xs mt-1">
                  Also known as: {person.name_variants.join(', ')}
                </p>
              )}
            </div>

            {/* Quick stats */}
            <div className="flex gap-3 text-center">
              <div className="bg-[#1a2035] rounded-lg px-4 py-2 border border-gray-800">
                <div className="text-xl font-bold text-primary-400">{networkData.nodes?.length || 0}</div>
                <div className="text-xs text-gray-500">Connections</div>
              </div>
              <div className="bg-[#1a2035] rounded-lg px-4 py-2 border border-gray-800">
                <div className="text-xl font-bold text-orange-400">{allegations.length}</div>
                <div className="text-xs text-gray-500">Allegations</div>
              </div>
              <div className="bg-[#1a2035] rounded-lg px-4 py-2 border border-gray-800">
                <div className="text-xl font-bold text-green-400">{person.postings?.length || 0}</div>
                <div className="text-xs text-gray-500">Postings</div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="border-b border-gray-800 bg-[#0d1117]">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex gap-1">
            {(['overview', 'network', 'allegations', 'timeline'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-3 text-sm capitalize border-b-2 transition-colors ${
                  activeTab === tab
                    ? 'border-primary-500 text-white'
                    : 'border-transparent text-gray-500 hover:text-gray-300'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Bio */}
            <div className="lg:col-span-2 space-y-6">
              {person.bio && (
                <div className="bg-[#1a2035] rounded-lg border border-gray-800 p-5">
                  <h3 className="text-white font-semibold mb-3">About</h3>
                  <p className="text-gray-300 leading-relaxed text-sm">{person.bio}</p>
                </div>
              )}

              {/* Recent allegations summary */}
              {allegations.length > 0 && (
                <div className="bg-[#1a2035] rounded-lg border border-gray-800 p-5">
                  <h3 className="text-white font-semibold mb-3">Allegations ({allegations.length})</h3>
                  <div className="space-y-3">
                    {allegations.slice(0, 5).map((a) => (
                      <div key={a.id} className="bg-[#0d1117] rounded-lg p-3">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs px-1.5 py-0.5 rounded bg-red-500/10 text-red-400">
                            {a.type.replace(/_/g, ' ')}
                          </span>
                          <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_COLORS[a.status] || 'bg-gray-500/20 text-gray-400'}`}>
                            {a.status.replace(/_/g, ' ')}
                          </span>
                          {a.reported_date && (
                            <span className="text-xs text-gray-600">{a.reported_date.split('T')[0]}</span>
                          )}
                        </div>
                        {a.description && (
                          <p className="text-gray-400 text-sm">{a.description}</p>
                        )}
                        {a.case_number && (
                          <p className="text-gray-600 text-xs mt-1">Case: {a.case_number}</p>
                        )}
                        {a.court && (
                          <p className="text-gray-600 text-xs">Court: {a.court}</p>
                        )}
                      </div>
                    ))}
                    {allegations.length > 5 && (
                      <button
                        onClick={() => setActiveTab('allegations')}
                        className="text-primary-400 text-sm hover:underline"
                      >
                        View all {allegations.length} allegations
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Sidebar: Postings + mini network */}
            <div className="space-y-6">
              {person.postings && person.postings.length > 0 && (
                <div className="bg-[#1a2035] rounded-lg border border-gray-800 p-5">
                  <h3 className="text-white font-semibold mb-3">Career Timeline</h3>
                  <div className="space-y-2">
                    {person.postings.map((p) => (
                      <div key={p.id} className="border-l-2 border-primary-500/30 pl-3 py-1">
                        <p className="text-gray-300 text-sm font-medium">{p.designation}</p>
                        {p.department && (
                          <p className="text-gray-400 text-xs">{p.department}</p>
                        )}
                        <p className="text-gray-600 text-xs">
                          {p.location}{p.state ? `, ${p.state}` : ''}
                          {' '}
                          ({p.start_date?.split('T')[0] || '?'} — {p.end_date?.split('T')[0] || 'present'})
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Mini network preview */}
              {networkData.nodes.length > 0 && (
                <div className="bg-[#1a2035] rounded-lg border border-gray-800 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-white font-semibold text-sm">Network</h3>
                    <button
                      onClick={() => setActiveTab('network')}
                      className="text-primary-400 text-xs hover:underline"
                    >
                      Expand
                    </button>
                  </div>
                  <NetworkGraph
                    data={networkData}
                    width={350}
                    height={250}
                    onNodeClick={(node) => {
                      if (node.id !== personId) {
                        router.push(`/person/${node.id}`);
                      }
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'network' && (
          <div>
            {networkData.nodes.length > 0 ? (
              <NetworkGraph
                data={networkData}
                width={1100}
                height={700}
                onNodeClick={(node) => {
                  if (node.id !== personId) {
                    router.push(`/person/${node.id}`);
                  }
                }}
              />
            ) : (
              <div className="bg-[#0d1117] rounded-lg border border-gray-800 flex items-center justify-center h-[600px] text-gray-500">
                No network connections found for this person.
              </div>
            )}
          </div>
        )}

        {activeTab === 'allegations' && (
          <div className="space-y-3">
            {allegations.length > 0 ? (
              allegations.map((a) => (
                <div key={a.id} className="bg-[#1a2035] rounded-lg border border-gray-800 p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-red-500/10 text-red-400 font-medium">
                      {a.type.replace(/_/g, ' ')}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded ${STATUS_COLORS[a.status] || 'bg-gray-500/20 text-gray-400'}`}>
                      {a.status.replace(/_/g, ' ')}
                    </span>
                    {a.reported_date && (
                      <span className="text-xs text-gray-500">{a.reported_date.split('T')[0]}</span>
                    )}
                  </div>
                  {a.description && (
                    <p className="text-gray-300 text-sm">{a.description}</p>
                  )}
                  <div className="flex gap-4 mt-2 text-xs text-gray-500">
                    {a.case_number && <span>Case: {a.case_number}</span>}
                    {a.court && <span>Court: {a.court}</span>}
                    {a.sections && <span>Sections: {a.sections}</span>}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-20 text-gray-500">
                No allegations on record.
              </div>
            )}
          </div>
        )}

        {activeTab === 'timeline' && (
          <div>
            {person.postings && person.postings.length > 0 ? (
              <div className="relative">
                {/* Timeline line */}
                <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-800" />

                <div className="space-y-6">
                  {person.postings.map((p, i) => (
                    <div key={p.id} className="relative flex items-start gap-4 pl-10">
                      {/* Timeline dot */}
                      <div className="absolute left-2.5 top-1.5 w-3 h-3 rounded-full bg-primary-500 border-2 border-[#0a0e1a]" />

                      <div className="bg-[#1a2035] rounded-lg border border-gray-800 p-4 flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-white font-medium">{p.designation}</h4>
                          <span className="text-xs text-gray-500">
                            {p.start_date?.split('T')[0] || '?'} — {p.end_date?.split('T')[0] || 'present'}
                          </span>
                        </div>
                        {p.department && (
                          <p className="text-gray-400 text-sm mt-1">{p.department}</p>
                        )}
                        {(p.location || p.state) && (
                          <p className="text-gray-500 text-sm">
                            {[p.location, p.state].filter(Boolean).join(', ')}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center py-20 text-gray-500">
                No posting history available.
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
